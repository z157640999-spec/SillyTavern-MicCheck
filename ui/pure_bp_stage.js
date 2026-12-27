import { LoLClientBPApp } from './bp_client_app.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { ROLE_LABELS_CN, commitTurnAction, createBPBoardState, getControllerForSide, getCurrentTurn, isSpectatorCricketMode, resolveMatchPerspective, swapSideChampions, toggleHoverSelection } from '../engine/bp_board_state.js';
import { DraftDirector } from '../engine/draft_director.js';
import { listEligibleBenchSubs, requestAICoachPostLossDecision, requestAICoachSideChoice } from '../engine/ai_coach_client.js';
import { applySeriesTeamSubstitution, buildPublicSeriesContext, chooseSideForGame, createSeriesState, recordGameResult, tossCoin, updateLastGameReview } from '../engine/series_manager.js';
import { escapeHtml as esc, focusDialogInitial, trapDialogTabKey } from './client_util.js';
import { getAudioPlaybackState, getCurrentBpBgmTrack, getImportedAudioPools, isGlobalSoundEnabled, pickUniqueBpBgmTrack, playBanSound, playHoverSound, playNextBpBgmTrack, playPickSound, setGlobalSoundEnabled, startBpBgm, stopBpBgm, subscribeAudioState } from './bp_sound.js';

function bpTrackLabel({ track, status }) {
  if (!track) return status === 'failed' ? '未找到可播放音频' : '';
  if (status === 'blocked') return '等待播放';
  return status === 'pending' ? `载入中：${track.title}` : track.title;
}

export class PureBPStage extends LoLClientBPApp {
  #seriesCalendarSync = new WeakMap();

  constructor(options) {
    super(options);
    this.pureStage = true;
    this.onReturn = options.onReturn;
    this.getCasterPreferences = options.getCasterPreferences ?? this.getCasterPreferences;
    this.onOpenCasterArchive = options.onOpenCasterArchive ?? this.onOpenCasterArchive;
    this.onToggleTacticalBoard = options.onToggleTacticalBoard;
    this.onVisibilityChange = options.onVisibilityChange;
    this.onMatchLifecycleChange = options.onMatchLifecycleChange;
    this.onTacticalContextChange = options.onTacticalContextChange;
    this.onSeriesSideChange = options.onSeriesSideChange;
    this.onSeriesComplete = options.onSeriesComplete;
    this.onSettingsChange = options.onSettingsChange;
    this.director = null;
    this.lastSoundHistoryLen = 0;
    this.seriesUsedBgmIds = new Set();
    this.currentGameBgmTrack = null;
    this.isFullscreen = false;
    this.stageToolsOpen = false;
    this._onStageToolsResize = () => this.#positionStageTools();
    this._onFullscreenChange = () => {
      const fsEl = document?.fullscreenElement || document?.webkitFullscreenElement || null;
      if (fsEl !== this.overlayEl && this.isFullscreen && this._usedNativeFullscreen) {
        this.isFullscreen = false;
        this._usedNativeFullscreen = false;
        this.overlayEl?.classList.remove('is-stage-fullscreen');
        this.render();
      }
    };
    this._usedNativeFullscreen = false;
    this._fsListenerAttached = false;
    this.series = null;
    this.currentStage = null;
    this.sideChoiceController = null;
    this.aiSideBusy = false;
    this.aiSideError = '';
    this.autoPausedByHide = false;
    this.initialSeriesSettings = null;
    this.initialSeriesOptions = null;
    this._renderedSeriesModalPhase = null;
  }

  #emitSeriesSideAssignments() {
    this.onSeriesSideChange?.({
      blueTeam: this.settings.blueTeam,
      redTeam: this.settings.redTeam,
      controllers: this.settings.controllers,
      povConfig: this.settings.povConfig,
    });
  }

  #mountGameBoard(stage, autoPlay = true) {
    this.stop();
    const { controllers, povConfig, blueTeam, redTeam } = this.settings;
    const effectiveStage = stage?.currentDate || !this.settings?.currentDate
      ? stage
      : { ...stage, currentDate: this.settings.currentDate };
    this.board = createBPBoardState({
      stagePool: buildStageChampionPool(this.championsDict, effectiveStage),
      blueTeam,
      redTeam,
      controllers,
      povConfig: resolveMatchPerspective(povConfig, this.settings.customProtagonist, blueTeam, redTeam),
      seriesContext: this.series ? buildPublicSeriesContext(this.series) : null,
    });
    this.activeModal = null;
    this.aiBusy = false;
    this.aiError = '';
    this.inspectedChampId = null;
    this.swapSourceIndex = null;
    this.prepSide = null;
    this.prepSlotIdx = 0;
    this.prepSpellKey = 'D';
    this.filterRole = 'ALL';
    this.filterTag = 'ALL';
    this.searchQuery = '';
    this.searchComposing = false;
    this.pendingCoachRender = false;
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.exportBpNote = '';
    this.exportCommentaryNote = '';
    this.exportBpEndingMode = 'STOP_AT_HANDSHAKE';
    this.exportCommentaryEndingMode = 'STOP_AT_HANDSHAKE';
    this.exportViewMode = this.board.povConfig?.enabled ? 'MATCH' : 'COMMENTARY';
    this.ensureOverlay();
    this.overlayEl.classList.remove('mc-hidden');
    let director;
    director = new DraftDirector({
      board: this.board,
      channels: this.settings.apiChannels,
      enableChannelB: this.settings.enableChannelB,
      thinkingMode: this.settings.thinkingMode,
      pace: this.settings.pace,
      onUpdate: () => {
        if (this.director !== director) return;
        this.aiBusy = director.busy;
        this.aiError = director.error?.message ?? director.error ?? '';
        this.#syncCommitSound();
        this.#syncBpBgm();
        this.renderCoachUpdate();
      },
    });
    this.lastSoundHistoryLen = this.board.history.length;
    if (!this.series || this.series.phase === 'IN_GAME') {
      this.currentGameBgmTrack = pickUniqueBpBgmTrack({
        enabledIds: this.settings?.enabledBpBgmIds,
        excludeIds: this.seriesUsedBgmIds,
      });
      if (this.currentGameBgmTrack?.id) this.seriesUsedBgmIds.add(this.currentGameBgmTrack.id);
    }
    this.director = director;
    this.#attachFullscreenListener();
    this.render();
    this.#syncBpBgm();
    if (autoPlay && (!isSpectatorCricketMode(this.board) || this.settings.pace > 0)) director.play();
  }

  start(saved, stage, seriesOptions = null) {
    this.settings = structuredClone(saved);
    this.initialSeriesSettings = structuredClone(saved);
    this.initialSeriesOptions = seriesOptions ? structuredClone(seriesOptions) : null;
    this.currentStage = stage;
    this.aiSideError = '';
    this.seriesUsedBgmIds = new Set();
    this.currentGameBgmTrack = null;
    setGlobalSoundEnabled(this.settings?.soundEnabled !== false);
    if (seriesOptions && seriesOptions.format) {
      const pov = resolveMatchPerspective(this.settings.povConfig, this.settings.customProtagonist, this.settings.blueTeam, this.settings.redTeam);
      const povTeamKey = pov?.enabled === true ? (pov.side === 'RED' ? 'B' : 'A') : null;
      this.series = createSeriesState({
        matchId: seriesOptions.matchId ?? null,
        roundLabel: seriesOptions.roundLabel ?? '',
        format: seriesOptions.format,
        teamA: this.settings.blueTeam,
        teamB: this.settings.redTeam,
        controllerA: this.settings.controllers.BLUE,
        controllerB: this.settings.controllers.RED,
        povTeamKey,
        startingScore: seriesOptions.startingScore ?? null,
        bracketRef: seriesOptions.bracketRef ?? null,
      });
      // 第 1 局先进入抛硬币与选边阶段，待选边完成后再启动导演推演
      this.#mountGameBoard(stage, false);
      this.#emitSeriesSideAssignments();
    } else {
      this.series = null;
      this.#mountGameBoard(stage, true);
    }
    this.onMatchLifecycleChange?.({ type: 'start', reason: 'match_started' });
    this.onVisibilityChange?.();
  }

  runSeriesCoinToss(rng = Math.random) {
    if (!this.series || this.series.phase !== 'COIN_TOSS') return null;
    const res = tossCoin(this.series, rng);
    this.render();
    return res;
  }

  #sideSelectorApiConfig() {
    const controller = this.series?.controllers?.[this.series.sideSelector] || 'LOCAL_SMART';
    const modePatch = this.settings?.thinkingMode ? { thinkingMode: this.settings.thinkingMode } : {};
    if (controller === 'OPENAI_A') return { ...this.settings.apiChannels?.A, mode: 'openai_compat', ...modePatch };
    if (controller === 'OPENAI_B') return { ...this.settings.apiChannels?.[this.settings.enableChannelB ? 'B' : 'A'], mode: 'openai_compat', ...modePatch };
    if (controller === 'SILLYTAVERN') return { mode: 'sillytavern', ...modePatch };
    if (controller === 'SESSION_BRIDGE') return { mode: 'session_bridge' };
    return { mode: 'local_smart' };
  }

  abortSideSelection() {
    this.sideChoiceController?.abort(new DOMException('选边请求已取消。', 'AbortError'));
    this.sideChoiceController = null;
    this.aiSideBusy = false;
  }

  async runAISideSelection() {
    if (!this.series || this.series.phase !== 'SIDE_SELECT' || this.aiSideBusy) return null;
    const activeSeries = this.series;
    const selectorKey = activeSeries.sideSelector;
    const otherKey = selectorKey === 'A' ? 'B' : 'A';
    const controller = new AbortController();
    this.sideChoiceController = controller;
    this.aiSideBusy = true;
    this.aiSideError = '';
    this.render();
    try {
      const stagePool = this.board?.stagePool || buildStageChampionPool(this.championsDict, this.currentStage);
      const isPostLoss = activeSeries.sideSelectReason === 'LOSER_CHOICE';
      const choice = isPostLoss
        ? await requestAICoachPostLossDecision({
            stagePool,
            ownTeam: activeSeries.teams[selectorKey],
            opponentTeam: activeSeries.teams[otherKey],
            series: activeSeries,
            currentDate: this.settings?.currentDate || '',
            apiConfig: this.#sideSelectorApiConfig(),
            signal: controller.signal,
          })
        : await requestAICoachSideChoice({
            stagePool,
            ownTeam: activeSeries.teams[selectorKey],
            opponentTeam: activeSeries.teams[otherKey],
            series: activeSeries,
            apiConfig: this.#sideSelectorApiConfig(),
            signal: controller.signal,
          });
      if (this.series !== activeSeries || controller.signal.aborted || activeSeries.phase !== 'SIDE_SELECT') return null;
      let substitution = null;
      if (isPostLoss && Number.isInteger(choice.subBenchIndex)) {
        try {
          substitution = applySeriesTeamSubstitution(activeSeries, selectorKey, choice.subBenchIndex, this.settings?.currentDate || '');
        } catch { /* ignore invalid sub */ }
      }
      activeSeries.lastSideReasoning = choice.reasoning;
      this.sideChoiceController = null;
      this.aiSideBusy = false;
      const assignment = this.confirmSeriesSide(choice.side);
      return { ...choice, substitution, assignment };
    } catch (err) {
      if (controller.signal.aborted) return null;
      this.aiSideError = err?.message || 'AI 选边失败，请手动选边或重试。';
      throw err;
    } finally {
      if (this.sideChoiceController === controller) {
        this.sideChoiceController = null;
        this.aiSideBusy = false;
        if (this.series === activeSeries && activeSeries.phase === 'SIDE_SELECT') {
          this.render();
        }
      }
    }
  }

  confirmSeriesSide(chosenSide) {
    if (!this.series || this.series.phase !== 'SIDE_SELECT') return null;
    const assignment = chooseSideForGame(this.series, chosenSide);
    this.settings.blueTeam = assignment.blueTeam;
    this.settings.redTeam = assignment.redTeam;
    this.settings.controllers = assignment.controllers;
    if (this.settings.povConfig?.enabled && assignment.povSide) {
      this.settings.povConfig.side = assignment.povSide;
    }
    this.#mountGameBoard(this.currentStage, true);
    this.onTacticalContextChange?.();
    this.#emitSeriesSideAssignments();
    return assignment;
  }

  finishSeriesGame(winningSide, summaryOverrides = null) {
    if (!this.series || this.series.phase !== 'IN_GAME') return null;
    const tierWeight = { 'T0+': 28, T0: 22, T1: 15, T2: 8, T3: 4 };
    const roleCarryWeight = { Mid: 6, ADC: 6, Top: 5, Jungle: 5, Support: 3 };
    const buildSideLineup = (side) => (this.board?.slots?.[side] || [])
      .filter((s) => s.lockedChampId)
      .map((s) => {
        const c = this.board.stagePool?.byId?.[s.lockedChampId];
        const isSig = Array.isArray(s.signatures) && s.signatures.includes(s.lockedChampId);
        const impactScore = Number(s.ovr || 85)
          + (isSig ? 18 : 0)
          + (tierWeight[c?.best_tier] || 4)
          + (roleCarryWeight[s.assignedRole] || 0);
        return {
          role: s.assignedRole,
          ign: s.ign || '',
          champId: s.lockedChampId,
          champName: c?.name_cn || s.lockedChampId,
          impactScore,
        };
      });
    const blueLineup = buildSideLineup('BLUE');
    const redLineup = buildSideLineup('RED');
    const fmtBans = (side) => (this.board?.bans?.[side] || [])
      .filter(Boolean)
      .map((id) => this.board.stagePool?.byId?.[id]?.name_cn || id);

    const series = this.series;
    const result = recordGameResult(series, winningSide, {
      bluePicks: blueLineup.map((x) => x.champName),
      redPicks: redLineup.map((x) => x.champName),
      blueLineup,
      redLineup,
      blueBans: fmtBans('BLUE'),
      redBans: fmtBans('RED'),
      ...(summaryOverrides && typeof summaryOverrides === 'object' ? summaryOverrides : {}),
    });
    if (result.finished) {
      let receipt;
      try {
        receipt = this.onSeriesComplete?.(series);
      } catch (error) {
        // 日历回调失败不应阻止本地终局显示。
        receipt = { message: error?.message };
      }
      if (series.matchId) {
        const { status, message } = receipt ?? {};
        this.#seriesCalendarSync.set(series, { status, message: typeof message === 'string' ? message.trim() : '' });
      }
    }
    this.onMatchLifecycleChange?.({
      type: 'game_finished',
      finished: Boolean(result.finished),
      reason: result.finished ? 'series_finished' : 'game_finished',
    });
    this.render();
    return result;
  }

  hasActiveMatch() {
    return Boolean(this.director && this.board);
  }

  hide() {
    if (!this.overlayEl || this.overlayEl.classList.contains('mc-hidden')) return;
    this.autoPausedByHide = Boolean(this.director && !this.director.paused && this.board.phase !== 'COMPLETE');
    // pause() synchronously invokes onUpdate; the music guard must already see a hidden stage.
    super.close();
    this.#showStageTools(false);
    this.abortSideSelection();
    if (this.isFullscreen) this.exitFullscreen();
    this.director?.pause();
    stopBpBgm();
    this.onVisibilityChange?.();
  }

  resume() {
    if (!this.hasActiveMatch()) return false;
    this.ensureOverlay();
    this.overlayEl.classList.remove('mc-hidden');
    this.#syncBpBgm();
    this.render();
    this.onVisibilityChange?.();
    if (this.autoPausedByHide && this.board.phase !== 'COMPLETE' && (!this.series || this.series.phase === 'IN_GAME')) {
      this.autoPausedByHide = false;
      this.director.play();
    }
    return true;
  }

  stop() {
    this.#showStageTools(false);
    this.abortSideSelection();
    stopBpBgm();
    const director = this.director;
    this.director = null;
    this.autoPausedByHide = false;
    director?.dispose();
  }

  close() {
    this.stop();
    if (this.isFullscreen) this.exitFullscreen();
    this.#detachFullscreenListener();
    this.series = null;
    super.close();
    this.onMatchLifecycleChange?.({ type: 'close', reason: 'stage_closed' });
    this.onVisibilityChange?.();
  }

  isNativeCleanMode() { return this.settings?.nativeCleanMode === true; }
  isMobileBpMode() { return this.settings?.mobileBpMode === true; }
  getThinkingMode() { return this.settings?.thinkingMode === 'strategic' ? 'strategic' : 'fast'; }
  isSoundEnabled() { return isGlobalSoundEnabled() && this.settings?.soundEnabled !== false; }
  isBgmEnabled() { return this.isSoundEnabled() && this.settings?.bgmEnabled !== false; }

  #canPlayBpBgm() {
    return Boolean(this.overlayEl && !this.overlayEl.classList.contains('mc-hidden')
      && (this.board?.phase === 'DRAFTING' || this.board?.phase === 'SWAP')
      && (!this.series || this.series.phase === 'IN_GAME') && this.isBgmEnabled());
  }

  #syncBpBgm() {
    if (!this.#canPlayBpBgm()) {
      stopBpBgm();
      return;
    }
    const importedBpTracks = getImportedAudioPools().bpTracks;
    const isCurrentImport = (track) => track?.isImportedPool
      && importedBpTracks.some((t) => t.id === track.id && t.url === track.url);
    const live = getCurrentBpBgmTrack();
    if (isCurrentImport(live)) {
      this.currentGameBgmTrack = live;
    } else if ((this.currentGameBgmTrack?.isImportedPool || importedBpTracks.length)
      && !isCurrentImport(this.currentGameBgmTrack)) {
      this.currentGameBgmTrack = pickUniqueBpBgmTrack({
        enabledIds: this.settings?.enabledBpBgmIds,
        excludeIds: this.seriesUsedBgmIds,
      });
    }
    startBpBgm({ track: this.currentGameBgmTrack });
    const activeNow = getCurrentBpBgmTrack();
    if (activeNow && !activeNow.isSynthetic) this.currentGameBgmTrack = activeNow;
    if (this.currentGameBgmTrack?.id) this.seriesUsedBgmIds.add(this.currentGameBgmTrack.id);
  }

  switchNextBpBgm() {
    if (!this.#canPlayBpBgm()) return null;
    const next = playNextBpBgmTrack({
      enabledIds: this.settings?.enabledBpBgmIds,
      force: true,
    });
    if (next) {
      this.currentGameBgmTrack = next;
      if (next.id) this.seriesUsedBgmIds.add(next.id);
      this.render();
    }
    return next;
  }

  #attachFullscreenListener() {
    const doc = globalThis.document;
    if (this._fsListenerAttached || typeof doc?.addEventListener !== 'function') return;
    doc.addEventListener('fullscreenchange', this._onFullscreenChange);
    doc.addEventListener('webkitfullscreenchange', this._onFullscreenChange);
    globalThis.window?.addEventListener?.('resize', this._onStageToolsResize);
    this._fsListenerAttached = true;
  }

  #detachFullscreenListener() {
    const doc = globalThis.document;
    if (!this._fsListenerAttached || typeof doc?.removeEventListener !== 'function') return;
    doc.removeEventListener('fullscreenchange', this._onFullscreenChange);
    doc.removeEventListener('webkitfullscreenchange', this._onFullscreenChange);
    globalThis.window?.removeEventListener?.('resize', this._onStageToolsResize);
    this._fsListenerAttached = false;
  }

  enterFullscreen() {
    this.isFullscreen = true;
    this.overlayEl?.classList.add('is-stage-fullscreen');
    const target = this.overlayEl;
    const fsEl = document?.fullscreenElement || document?.webkitFullscreenElement;
    const req = target?.requestFullscreen || target?.webkitRequestFullscreen;
    if (!fsEl && typeof req === 'function') {
      try {
        const res = req.call(target);
        this._usedNativeFullscreen = true;
        if (res && typeof res.catch === 'function') res.catch(() => { this._usedNativeFullscreen = false; });
      } catch {
        this._usedNativeFullscreen = false;
      }
    }
    this.render();
  }

  exitFullscreen() {
    this.isFullscreen = false;
    this._usedNativeFullscreen = false;
    this.overlayEl?.classList.remove('is-stage-fullscreen');
    const fsEl = document?.fullscreenElement || document?.webkitFullscreenElement;
    const exit = document?.exitFullscreen || document?.webkitExitFullscreen;
    if (fsEl && fsEl === this.overlayEl && typeof exit === 'function') {
      try {
        const res = exit.call(document);
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch { /* ignore */ }
    }
    if (this.overlayEl && !this.overlayEl.classList.contains('mc-hidden')) {
      this.render();
    }
  }

  toggleFullscreen() {
    if (this.isFullscreen) this.exitFullscreen();
    else this.enterFullscreen();
  }

  #syncCommitSound() {
    if (!this.board) return;
    const len = this.board.history.length;
    if (len <= this.lastSoundHistoryLen) {
      this.lastSoundHistoryLen = len;
      return;
    }
    const latest = this.board.history[len - 1];
    this.lastSoundHistoryLen = len;
    if (!this.isSoundEnabled() || !latest) return;
    if (latest.type === 'BAN') playBanSound();
    else if (latest.type === 'PICK') playPickSound();
  }

  toggleNativeCleanMode() {
    if (!this.settings) return;
    this.settings.nativeCleanMode = !this.isNativeCleanMode();
    this.onSettingsChange?.({ nativeCleanMode: this.settings.nativeCleanMode });
    this.render();
  }

  toggleMobileBpMode() {
    if (!this.settings) return;
    this.settings.mobileBpMode = !this.isMobileBpMode();
    this.onSettingsChange?.({ mobileBpMode: this.settings.mobileBpMode });
    this.render();
  }

  toggleThinkingMode() {
    if (!this.settings) return;
    const next = this.getThinkingMode() === 'strategic' ? 'fast' : 'strategic';
    this.settings.thinkingMode = next;
    if (this.director) this.director.thinkingMode = next;
    this.onSettingsChange?.({ thinkingMode: next });
    this.render();
  }

  toggleSoundEnabled() {
    if (!this.settings) return;
    const next = !this.isSoundEnabled();
    this.settings.soundEnabled = next;
    setGlobalSoundEnabled(next);
    this.onSettingsChange?.({ soundEnabled: next });
    if (next) playHoverSound();
    this.#syncBpBgm();
    this.render();
  }

  isTurnHuman(turn) { return Boolean(turn && getControllerForSide(this.board, turn.side) === 'HUMAN'); }
  viewSide() {
    const turn = getCurrentTurn(this.board);
    if (this.isTurnHuman(turn)) return turn.side;
    return this.board.povConfig?.side || 'BLUE';
  }
  isPovSide(side) { return this.board.povConfig?.enabled === true && side === this.board.povConfig.side; }
  canSwapSide(side) { return getControllerForSide(this.board, side) === 'HUMAN'; }
  isSwapSource(side, index) { return this.swapSourceIndex === `${side}:${index}`; }
  revealSideRoles(side) { return this.canSwapSide(side) || this.board.phase === 'COMPLETE' || (this.board.phase === 'SWAP' && this.board.swapResolved?.[side] && !isSpectatorCricketMode(this.board)); }
  canFinishSwap() { return !this.aiBusy && !this.aiError && ['BLUE', 'RED'].every((side) => this.canSwapSide(side) || this.board.swapResolved?.[side]); }
  finishSwapMarkup() {
    if (isSpectatorCricketMode(this.board)) return '<button class="mc-lock-btn" disabled>待双方教练确认最终分路</button>';
    return `<button id="mc-finish-swap-btn" class="mc-lock-btn is-gold-cta" ${this.canFinishSwap() ? '' : 'disabled'}>确认最终分路 · 生成酒馆指令</button>`;
  }
  sideSeatLabel(side) { return getControllerForSide(this.board, side) === 'HUMAN' ? '（玩家）' : '（AI）'; }
  isWaitingForCoach() { return this.aiBusy && this.board.phase !== 'COMPLETE'; }
  coachWaitingMessage() {
    const side = this.director?.actingSide ?? getCurrentTurn(this.board)?.side;
    if (side && getControllerForSide(this.board, side) === 'SESSION_BRIDGE') {
      return this.board.phase === 'SWAP' ? '已交给本机回合桥，等待确认分路' : '已交给本机回合桥，等待回手';
    }
    return this.board.phase === 'SWAP' ? '等待 AI 确认最终分路，可改用本地策略' : '等待 AI 执子，可改用本地策略';
  }

  seriesBadgeMarkup() {
    if (!this.series) return '';
    const s = this.series;
    const tagA = esc(s.teams.A?.team_tag || 'A');
    const tagB = esc(s.teams.B?.team_tag || 'B');
    return `<span class="mc-series-badge" data-series-scoreboard>${esc(s.format)} · 第 ${s.currentGame} 局｜${tagA} <b>${s.score.A}</b> : <b>${s.score.B}</b> ${tagB}</span>`;
  }

  stageControlMarkup() {
    const badge = this.seriesBadgeMarkup();
    const moreSettings = `<button type="button" class="mc-tool-btn mc-bp-options-trigger" id="mc-bp-options-trigger" aria-label="更多设置" title="更多设置" aria-controls="mc-bp-options-panel" aria-expanded="${this.stageToolsOpen}">⋯</button>`;
    if (this.board.phase === 'COMPLETE') {
      if (this.series && this.series.phase === 'IN_GAME') {
        const blueTag = esc(this.board.blueTeam?.team_tag || '蓝方');
        const redTag = esc(this.board.redTeam?.team_tag || '红方');
        return `${badge}${moreSettings}<button type="button" class="mc-tool-btn is-pick-ready" id="mc-series-win-blue">🏆 本局蓝方 ${blueTag} 胜</button><button type="button" class="mc-tool-btn is-pick-ready" id="mc-series-win-red">🏆 本局红方 ${redTag} 胜</button><button type="button" class="mc-tool-btn" id="mc-tool-export">📜 导出正文指令</button>`;
      }
      return `${badge}${moreSettings}<button type="button" class="mc-tool-btn" id="mc-stage-again">🔄 再开一局</button><button type="button" class="mc-tool-btn" id="mc-tool-export">📜 导出正文指令</button>`;
    }
    if (!isSpectatorCricketMode(this.board)) return `${badge}${moreSettings}`;
    return `${badge}${moreSettings}<button type="button" class="mc-tool-btn" id="mc-duel-pause" ${this.director?.paused ? 'disabled' : ''}>⏸ 暂停</button><button type="button" class="mc-tool-btn" id="mc-duel-play" ${!this.director?.paused ? 'disabled' : ''}>▶ 继续</button><button type="button" class="mc-tool-btn" id="mc-duel-step" ${this.director?.busy ? 'disabled' : ''}>⏭ 单步</button>`;
  }

  stageToolsPanelMarkup() {
    const option = (id, label, on, hint) => `<button type="button" class="mc-bp-option" id="${id}" aria-pressed="${on}" title="${esc(hint)}"><span>${label}</span><span class="mc-bp-option-status" aria-hidden="true">${on ? '已开启' : '已关闭'}</span></button>`;
    const canPlay = this.#canPlayBpBgm();
    const track = canPlay ? getCurrentBpBgmTrack()?.title : '';
    const isStrategic = this.getThinkingMode() === 'strategic';
    const tacticalBtn = '<button type="button" class="mc-bp-option" id="mc-stage-tactical-board" title="展开或收起悬浮战术板（也可双击悬浮 LOL 图标）"><span>📋 战术板</span><span class="mc-bp-option-status" aria-hidden="true">展开/收起</span></button>';
    const thinkingBtn = `<button type="button" class="mc-bp-option" id="mc-toggle-thinking-mode" aria-pressed="${isStrategic}" title="${esc(isStrategic ? '当前：战略审视（完整世界书 + 90s 深度推演）；点击切为快速思考' : '当前：快速思考（轻量化世界书 + 50s 限时快答）；点击切为战略审视')}"><span>AI 思考模式</span><span class="mc-bp-option-status" aria-hidden="true">${isStrategic ? '♟️ 战略审视' : '⚡ 快速思考'}</span></button>`;
    const nextBgmBtn = canPlay
      ? `<button type="button" class="mc-bp-option" id="mc-next-bp-bgm" title="${esc(track ? `当前曲目：${track}（点击切换下一首 BP 音乐）` : '切换下一首 BP 背景音乐')}"><span>⏭ 切歌${track ? ` · ${esc(track)}` : ''}</span><span class="mc-bp-option-status" aria-hidden="true">下一首</span></button>`
      : '';
    return `<div class="mc-bp-options-layer" id="mc-bp-options-layer"${this.stageToolsOpen ? '' : ' hidden'}>
      <div class="mc-bp-options-panel" id="mc-bp-options-panel" role="group" aria-labelledby="mc-bp-options-title">
        <h3 class="mc-bp-options-title" id="mc-bp-options-title">棋盘设置</h3>
        ${tacticalBtn}
        ${thinkingBtn}
        ${option('mc-toggle-sound', '音效', this.isSoundEnabled(), track ? `当前曲目：${track}` : '开启或关闭棋盘音效与背景音乐')}
        ${nextBgmBtn}
        ${option('mc-toggle-fullscreen', '全屏', this.isFullscreen, '切换棋盘全屏')}
        ${option('mc-toggle-native-clean', '纯净模式', this.isNativeCleanMode(), '隐藏版本锚点、绝活角标与教练备注')}
        ${option('mc-toggle-mobile-bp', '手机紧凑模式', this.isMobileBpMode(), '手动启用手机端紧凑布局')}
      </div>
    </div>`;
  }

  #positionStageTools() {
    if (!this.stageToolsOpen) return;
    const root = this.overlayEl;
    const layer = root?.querySelector('#mc-bp-options-layer');
    const panel = root?.querySelector('#mc-bp-options-panel');
    const trigger = root?.querySelector('#mc-bp-options-trigger');
    if (!layer?.getBoundingClientRect || !panel?.getBoundingClientRect || !trigger?.getBoundingClientRect) return;
    const bounds = layer.getBoundingClientRect();
    const anchor = trigger.getBoundingClientRect();
    const { width, height } = panel.getBoundingClientRect();
    const gutter = 12, gap = 6;
    const below = anchor.bottom - bounds.top + gap;
    const above = anchor.top - bounds.top - height - gap;
    const preferredTop = below + height <= bounds.height - gutter || above < gutter ? below : above;
    panel.style.left = `${Math.max(gutter, Math.min(anchor.right - bounds.left - width, bounds.width - width - gutter))}px`;
    panel.style.top = `${Math.max(gutter, Math.min(preferredTop, bounds.height - height - gutter))}px`;
  }

  #showStageTools(open, focus = false) {
    this.stageToolsOpen = open;
    const root = this.overlayEl;
    const layer = root?.querySelector('#mc-bp-options-layer');
    const trigger = root?.querySelector('#mc-bp-options-trigger');
    if (!layer || !trigger) return;
    layer.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) {
      this.#positionStageTools();
      if (focus) layer.querySelector('button')?.focus({ preventScroll: true });
    } else if (focus) trigger.focus({ preventScroll: true });
  }

  coachReasoningMarkup(side) {
    if (!this.settings?.revealReasoning || !isSpectatorCricketMode(this.board)) return '';
    const last = this.board.history.findLast((entry) => entry.side === side && entry.hiddenCoachReasoning);
    const ending = this.board.phase === 'COMPLETE' && this.board.swapNotes?.[side];
    return `<small class="mc-hub-coach-bubble">${esc(ending || last?.hiddenCoachReasoning || '教练暗线将在落子后显示。')}</small>`;
  }

  #calendarSyncMarkup(series) {
    if (!series.matchId) return '';
    const { status, message } = this.#seriesCalendarSync.get(series) ?? {};
    if (status === 'committed') {
      return '<p><small>✅ 本场胜负已同步写入日历赛程与对应季后赛/冒泡赛对阵树。</small></p>';
    }
    const outcome = status === 'rejected' ? '被拒绝'
      : status === 'conflict' ? '冲突'
        : status === 'unsaved' ? '未保存' : '未确认';
    return `<p><small>⚠️ 日历同步${outcome}${message ? `：${esc(message)}` : '。'}</small></p>`;
  }

  renderSeriesModalMarkup() {
    const s = this.series;
    if (!s || s.phase === 'IN_GAME') return '';
    const tagA = esc(s.teams.A?.team_tag || 'A');
    const nameA = esc(s.teams.A?.team_name || tagA);
    const tagB = esc(s.teams.B?.team_tag || 'B');
    const nameB = esc(s.teams.B?.team_name || tagB);
    const headerTitle = `${esc(s.format)}${s.roundLabel ? ` · ${esc(s.roundLabel)}` : ''}｜${tagA} ${s.score.A} : ${s.score.B} ${tagB}`;

    if (s.phase === 'COIN_TOSS') {
      return `<div class="mc-submodal mc-series-modal" data-series-modal>
        <div class="mc-submodal-card mc-series-card" role="dialog" aria-modal="true" aria-labelledby="mc-series-toss-title">
          <div class="mc-submodal-head"><span id="mc-series-toss-title">🪙 赛前抛硬币决定优先选边权 · ${headerTitle}</span></div>
          <div class="mc-submodal-body">
            <p>本场赛制为 <strong>${esc(s.format)}</strong>（率先赢下 <strong>${s.winsRequired}</strong> 小局获胜）。第 1 局开赛前由抛硬币决定哪一方优先选择红蓝方，后续小局按官方规则由<strong>上一局败方选边</strong>。</p>
            <div class="mc-series-vs"><span><b>${tagA}</b> <small>${nameA}</small></span><em>VS</em><span><b>${tagB}</b> <small>${nameB}</small></span></div>
          </div>
          <div class="mc-submodal-foot">
            <button type="button" class="mc-lock-btn is-gold-cta" id="mc-series-toss-btn">🪙 抛硬币决定第 1 局选边权</button>
          </div>
        </div>
      </div>`;
    }

    if (s.phase === 'SIDE_SELECT') {
      const selectorTeam = s.teams[s.sideSelector];
      const selectorTag = esc(selectorTeam?.team_tag || s.sideSelector);
      const selectorName = esc(selectorTeam?.team_name || selectorTag);
      const isAiSelector = s.controllers[s.sideSelector] !== 'HUMAN';
      const reasonText = s.sideSelectReason === 'COIN_TOSS'
        ? `🪙 抛硬币结果：<strong>${selectorTag}（${selectorName}）</strong> 赢得第 1 局优先选边权！`
        : `⚔️ 败者选边规则：上一局败方 <strong>${selectorTag}（${selectorName}）</strong> 获得第 ${s.currentGame} 局优先选边权！`;
      const eligibleSubs = s.sideSelectReason === 'LOSER_CHOICE' ? listEligibleBenchSubs(selectorTeam, this.settings?.currentDate || '') : [];
      const subBarHtml = eligibleSubs.length
        ? `<div class="mc-manual-skip-box"><small>🪑 <strong>败方局间同位置换人</strong>（${selectorTag} 替补席有 ${eligibleSubs.length} 名可用替补${isAiSelector ? '，点击 AI 决策时大模型也会自动评估是否启用替补' : ''}）：</small><div class="mc-manual-skip-row">${eligibleSubs.map((sub) => `<button type="button" class="mc-tool-btn" data-series-sub-idx="${sub.benchIndex}" ${this.aiSideBusy ? 'disabled' : ''}>⇅ 换上 ${esc(sub.ign)}（顶替 ${esc(sub.starterIgn)}）</button>`).join('')}</div></div>`
        : '';

      const lastGame = s.sideSelectReason === 'LOSER_CHOICE' && s.games?.length ? s.games[s.games.length - 1] : null;
      const winLineup = lastGame ? (lastGame.winningSide === 'BLUE' ? (lastGame.blueLineup || []) : (lastGame.redLineup || [])) : [];
      const standoutSet = new Set((lastGame?.standoutHeroes || []).map((h) => h.champId || h.champName));
      const fmtLineupRow = (lineup) => (lineup || []).map((item) => `${ROLE_LABELS_CN[item.role] || item.role}:${item.ign ? `${esc(item.ign)}·` : ''}<b>${esc(item.champName || item.champId)}</b>`).join(' / ');
      const reviewBoxHtml = lastGame && winLineup.length
        ? `<div class="mc-manual-skip-box mc-postloss-review-box" data-postloss-review>
            <small>📋 <strong>上局赛后复盘 · 防头铁变阵注入</strong>（已自动提取双方五路阵容、上局 MVP 与亮眼威胁点，可点击微调，将同步注入第 ${s.currentGame} 局 AI 教练与酒馆指令）：</small>
            <div class="mc-postloss-lineups">
              <div>🟦 <span>${esc(lastGame.blueTag)} 上局阵容：</span>${fmtLineupRow(lastGame.blueLineup)}</div>
              <div>🟥 <span>${esc(lastGame.redTag)} 上局阵容：</span>${fmtLineupRow(lastGame.redLineup)}</div>
            </div>
            <div class="mc-postloss-row">
              <small>🏅 上局 MVP（${esc(lastGame.winnerTag)} · 单选，金色高亮为当前选中）：</small>
              <div class="mc-manual-skip-row" role="radiogroup" aria-label="上局 MVP 选择">${winLineup.map((item) => {
                const key = item.champId || item.champName;
                const isMvp = Boolean((lastGame.mvp?.champId && item.champId && lastGame.mvp.champId === item.champId) || (!item.champId && lastGame.mvp?.champName === item.champName) || (lastGame.mvp?.champName && lastGame.mvp.champName === item.champName && !lastGame.mvp?.champId));
                return `<button type="button" class="mc-tool-btn mc-review-chip ${isMvp ? 'is-pick-ready is-mvp-selected' : ''}" data-review-mvp="${esc(key)}" aria-pressed="${isMvp}"><span>${isMvp ? '✓ 🏅' : '🏅'} ${esc(item.ign ? `${item.ign} · ` : '')}${esc(item.champName)}</span></button>`;
              }).join('')}</div>
            </div>
            <div class="mc-postloss-row">
              <small>🔥 对方发挥亮眼英雄（可多选，红色高亮为下局重点封锁/抢断目标）：</small>
              <div class="mc-manual-skip-row" role="group" aria-label="对方发挥亮眼英雄选择">${winLineup.map((item) => {
                const key = item.champId || item.champName;
                const active = Boolean((item.champId && standoutSet.has(item.champId)) || (item.champName && standoutSet.has(item.champName)));
                return `<button type="button" class="mc-tool-btn mc-review-chip ${active ? 'is-ban-alert' : ''}" data-review-standout="${esc(key)}" aria-pressed="${active}"><span>${active ? '✓ 🔥' : '🔥'} ${esc(item.champName)}</span></button>`;
              }).join('')}</div>
            </div>
            <input type="text" class="mc-input" id="mc-series-review-note" maxlength="160" placeholder="可选：补充上局关键败因或针对要求（如：加里奥游走无解，下局必须一轮按死或提速打前中期）" value="${esc(lastGame.reviewNote || '')}" />
          </div>`
        : '';

      const isDecider = s.maxGames > 1 && s.score.A === s.winsRequired - 1 && s.score.B === s.winsRequired - 1;
      const otherKey = s.sideSelector === 'A' ? 'B' : 'A';
      const isFacingElimination = s.maxGames > 1 && s.score[otherKey] === s.winsRequired - 1 && s.score[s.sideSelector] < s.winsRequired - 1;
      const doOrDieHtml = isDecider
        ? `<div class="mc-do-or-die-banner">🔥 <strong>决胜局战歌响起 · 搏至无憾！</strong>当前战至 ${s.score.A}:${s.score.B} 生死决胜局，下一局 BP 将全面解放压箱底绝活、多路摇摆奇兵与破釜沉舟新战术巧思！</div>`
        : isFacingElimination
          ? `<div class="mc-do-or-die-banner">⚡ <strong>绝境生死局 · 搏至无憾！</strong>对手手握赛点，<strong>${selectorTag}</strong> 已退无可退——下一局拒绝保守慢性死亡，支持祭出压箱底绝活与新战术奇招破局！</div>`
          : '';

      return `<div class="mc-submodal mc-series-modal" data-series-modal>
        <div class="mc-submodal-card mc-series-card" role="dialog" aria-modal="true" aria-labelledby="mc-series-side-title">
          <div class="mc-submodal-head"><span id="mc-series-side-title">🎯 第 ${s.currentGame} 局选边${s.sideSelectReason === 'LOSER_CHOICE' ? '与败局复盘变阵' : ''} · ${headerTitle}</span></div>
          <div class="mc-submodal-body">
            <p>${reasonText}</p>
            ${doOrDieHtml}
            ${this.aiSideError ? `<p class="mc-error-strip" role="alert">${esc(this.aiSideError)}</p>` : ''}
            ${s.lastSubstitutionNote ? `<p><small>🔄 最新换人：${esc(s.lastSubstitutionNote)}</small></p>` : ''}
            ${reviewBoxHtml}
            ${subBarHtml}
            <p><small>请为 <strong>${selectorTag}</strong> 选择第 ${s.currentGame} 局所在阵营（另一方自动进入对面阵营并立刻开启 BP）：</small></p>
          </div>
          <div class="mc-submodal-foot">
            <button type="button" class="mc-lock-btn is-pick-ready" id="mc-series-pick-blue">🟦 ${selectorTag} 选蓝色方（先禁先选）</button>
            <button type="button" class="mc-lock-btn" id="mc-series-pick-red">🟥 ${selectorTag} 选红色方（后手 Counter）</button>
            ${isAiSelector ? `<button type="button" class="mc-tool-btn" id="mc-series-ai-side" ${this.aiSideBusy ? 'disabled' : ''}>${this.aiSideBusy ? '🤖 AI 教练思考选边/换人中…' : (eligibleSubs.length ? '🤖 由 AI 教练决策选边与换人' : '🤖 由 AI 教练自动选边')}</button>` : ''}
          </div>
        </div>
      </div>`;
    }

    if (s.phase === 'SERIES_COMPLETE') {
      const historyList = s.games.map((g) => `<li>第 ${g.gameNumber} 局：🟦 ${esc(g.blueTag)} vs 🟥 ${esc(g.redTag)} → <strong>${esc(g.winnerTag)} 胜</strong></li>`).join('');
      return `<div class="mc-submodal mc-series-modal" data-series-modal>
        <div class="mc-submodal-card mc-series-card" role="dialog" aria-modal="true" aria-labelledby="mc-series-complete-title">
          <div class="mc-submodal-head"><span id="mc-series-complete-title">🏆 系列赛已结算 · ${headerTitle}</span></div>
          <div class="mc-submodal-body">
            <h3>🏆 ${esc(s.winnerTag)} 以 ${esc(s.finalScore)} 赢得本场 ${esc(s.format)}！</h3>
            <ol class="mc-series-games">${historyList}</ol>
            ${this.#calendarSyncMarkup(s)}
          </div>
          <div class="mc-submodal-foot">
            <button type="button" class="mc-tool-btn" id="mc-series-restart">🔄 再打一轮 ${esc(s.format)}</button>
            <button type="button" class="mc-lock-btn is-gold-cta" id="mc-series-return-hub">📅 返回大厅 / 日历</button>
          </div>
        </div>
      </div>`;
    }
    return '';
  }

  render() {
    if (this.series && this.series.phase !== 'IN_GAME' && this.stageToolsOpen) {
      this.stageToolsOpen = false;
    }
    const prevModalBody = this.overlayEl?.querySelector?.('[data-series-modal] .mc-submodal-body');
    const savedModalScrollTop = prevModalBody ? prevModalBody.scrollTop : 0;
    const focused = globalThis.document?.activeElement;
    const panel = this.stageToolsOpen && this.overlayEl?.querySelector('#mc-bp-options-panel');
    const focusedOption = panel && panel.contains?.(focused) ? focused.id : null;
    super.render();
    if (!this.overlayEl) return;
    const isSidePending = Boolean(this.series && (this.series.phase === 'COIN_TOSS' || this.series.phase === 'SIDE_SELECT'));
    this.overlayEl.querySelector?.('.mc-client-shell')?.classList?.toggle?.('is-side-pending', isSidePending);
    if (this.stageToolsOpen) {
      this.#positionStageTools();
      const replacement = this.overlayEl.querySelector('#mc-bp-options-panel');
      [...(replacement?.querySelectorAll('button') || [])].find((button) => button.id === focusedOption)?.focus({ preventScroll: true });
    }
    const modalMarkup = this.renderSeriesModalMarkup();
    if (modalMarkup) {
      const wrap = document.createElement('div');
      wrap.innerHTML = modalMarkup;
      if (wrap.firstElementChild) this.overlayEl.append(wrap.firstElementChild);
      else this.overlayEl.insertAdjacentHTML('beforeend', modalMarkup);
      if (savedModalScrollTop > 0) {
        const nextModalBody = this.overlayEl.querySelector?.('[data-series-modal] .mc-submodal-body');
        if (nextModalBody) nextModalBody.scrollTop = savedModalScrollTop;
      }
      this.bindSeriesModalEvents();
      const modalPhaseKey = `${this.series?.phase || ''}:${this.series?.currentGame || 0}`;
      if (this._renderedSeriesModalPhase !== modalPhaseKey) {
        this._renderedSeriesModalPhase = modalPhaseKey;
        const seriesDialog = this.overlayEl.querySelector?.('[data-series-modal] [role="dialog"]')
          || this.overlayEl.querySelector?.('[data-series-modal]');
        const preferredSelector = this.series?.phase === 'COIN_TOSS'
          ? '#mc-series-toss-btn'
          : this.series?.phase === 'SIDE_SELECT'
            ? '#mc-series-pick-blue'
            : this.series?.phase === 'SERIES_COMPLETE'
              ? '#mc-series-return-hub'
              : '';
        focusDialogInitial(seriesDialog, preferredSelector);
      }
    } else {
      this._renderedSeriesModalPhase = null;
    }
  }

  #syncPostLossReviewDom(root) {
    const last = this.series?.games?.at(-1);
    if (!last || !root) return false;
    const mvpBtns = root.querySelectorAll?.('[data-review-mvp]') || [];
    const standoutBtns = root.querySelectorAll?.('[data-review-standout]') || [];
    if (!mvpBtns.length && !standoutBtns.length) return false;
    const standoutSet = new Set((last.standoutHeroes || []).flatMap((h) => [h.champId, h.champName]).filter(Boolean));
    for (const btn of mvpBtns) {
      const key = btn.dataset.reviewMvp;
      const isMvp = Boolean(key && (last.mvp?.champId === key || last.mvp?.champName === key));
      btn.classList?.toggle?.('is-pick-ready', isMvp);
      btn.classList?.toggle?.('is-mvp-selected', isMvp);
      btn.setAttribute?.('aria-pressed', String(isMvp));
      const labelText = (btn.textContent || '').replace(/^(?:✓\s*)?🏅\s*/, '').trim();
      btn.innerHTML = `<span>${isMvp ? '✓ 🏅' : '🏅'} ${esc(labelText)}</span>`;
    }
    for (const btn of standoutBtns) {
      const key = btn.dataset.reviewStandout;
      const active = Boolean(key && standoutSet.has(key));
      btn.classList?.toggle?.('is-ban-alert', active);
      btn.setAttribute?.('aria-pressed', String(active));
      const labelText = (btn.textContent || '').replace(/^(?:✓\s*)?🔥\s*/, '').trim();
      btn.innerHTML = `<span>${active ? '✓ 🔥' : '🔥'} ${esc(labelText)}</span>`;
    }
    return true;
  }

  bindSeriesModalEvents() {
    const root = this.overlayEl;
    if (!root) return;
    const seriesModal = root.querySelector?.('[data-series-modal]');
    const seriesDialog = seriesModal?.querySelector?.('[role="dialog"]') || seriesModal;
    seriesModal?.addEventListener?.('keydown', (event) => {
      // COIN_TOSS / SIDE_SELECT 为强制决策弹窗，禁止 Escape 关闭以防状态机卡死，仅做 Tab 焦点陷阱。
      trapDialogTabKey(event, seriesDialog);
    });
    root.querySelector('#mc-series-toss-btn')?.addEventListener('click', () => this.runSeriesCoinToss());
    root.querySelector('#mc-series-pick-blue')?.addEventListener('click', () => this.confirmSeriesSide('BLUE'));
    root.querySelector('#mc-series-pick-red')?.addEventListener('click', () => this.confirmSeriesSide('RED'));
    root.querySelectorAll('[data-series-sub-idx]').forEach((btn) => btn.addEventListener('click', () => {
      if (!this.series || this.series.phase !== 'SIDE_SELECT' || this.aiSideBusy) return;
      try {
        applySeriesTeamSubstitution(this.series, this.series.sideSelector, Number(btn.dataset.seriesSubIdx), this.settings?.currentDate || '');
        this.render();
      } catch { /* ignore */ }
    }));
    const applyMvpPick = (mvpKey) => {
      if (!mvpKey || !this.series || this.series.phase !== 'SIDE_SELECT') return;
      updateLastGameReview(this.series, { mvpChampId: mvpKey });
      if (!this.#syncPostLossReviewDom(root)) this.render();
    };
    const applyStandoutToggle = (key) => {
      if (!key || !this.series || this.series.phase !== 'SIDE_SELECT') return;
      const last = this.series.games?.at(-1);
      if (!last) return;
      const cur = new Set((last.standoutHeroes || []).map((h) => h.champId || h.champName));
      if (cur.has(key) && cur.size > 1) cur.delete(key);
      else cur.add(key);
      updateLastGameReview(this.series, { standoutChampIds: [...cur] });
      if (!this.#syncPostLossReviewDom(root)) this.render();
    };
    root.querySelectorAll('[data-review-mvp]').forEach((btn) => btn.addEventListener('click', (e) => {
      e?.stopPropagation?.();
      applyMvpPick(btn.dataset.reviewMvp);
    }));
    root.querySelectorAll('[data-review-standout]').forEach((btn) => btn.addEventListener('click', (e) => {
      e?.stopPropagation?.();
      applyStandoutToggle(btn.dataset.reviewStandout);
    }));
    root.querySelector('#mc-series-review-note')?.addEventListener('input', (e) => {
      if (!this.series || this.series.phase !== 'SIDE_SELECT') return;
      updateLastGameReview(this.series, { reviewNote: e.target.value });
    });
    root.querySelector('#mc-series-ai-side')?.addEventListener('click', () => {
      this.runAISideSelection().catch(() => {});
    });
    root.querySelector('#mc-series-restart')?.addEventListener('click', () => {
      const baseSettings = structuredClone(this.initialSeriesSettings || this.settings || {});
      for (const prefKey of ['thinkingMode', 'soundEnabled', 'bgmEnabled', 'nativeCleanMode', 'mobileBpMode', 'revealReasoning', 'pace']) {
        if (this.settings && Object.hasOwn(this.settings, prefKey)) {
          baseSettings[prefKey] = this.settings[prefKey];
        }
      }
      const rawOptions = this.initialSeriesOptions
        ? structuredClone(this.initialSeriesOptions)
        : {
            matchId: this.series?.matchId,
            roundLabel: this.series?.roundLabel,
            format: this.series?.format || 'BO3',
            bracketRef: this.series?.bracketRef,
          };
      const wasCommitted = Boolean(this.series && this.#seriesCalendarSync.get(this.series)?.status === 'committed');
      const baseOptions = wasCommitted
        ? { ...rawOptions, matchId: null, bracketRef: null }
        : rawOptions;
      this.start(baseSettings, this.currentStage, baseOptions);
    });
    root.querySelector('#mc-series-return-hub')?.addEventListener('click', () => {
      this.close();
      this.onReturn?.('calendar');
    });
  }

  maybeRunOpponentTurn() {
    if (!this.director) return;
    return this.director.paused ? this.director.step() : this.director.advance();
  }
  executeEmergencyFallbackTurn() {
    const director = this.director;
    if (!director) return;
    const wasPaused = director.paused;
    director.pause();
    Promise.resolve(director.step({ useLocal: true })).then(() => {
      if (!wasPaused && this.director === director && !director.error) director.play();
    });
  }
  runOpponentSwapResolution() { return this.director?.step(); }
  handleTileClick(championId) {
    this.inspectedChampId = championId;
    if (this.isTurnHuman(getCurrentTurn(this.board)) && !this.aiBusy) {
      toggleHoverSelection(this.board, championId);
      if (this.isSoundEnabled()) playHoverSound();
    }
    this.render();
  }
  handleUserCommit() {
    const turn = getCurrentTurn(this.board);
    if (!this.isTurnHuman(turn) || this.aiBusy || this.board.pendingSelections.length !== turn.slots.length) return;
    commitTurnAction(this.board, { championIds: [...this.board.pendingSelections], publicNote: this.board.pendingNote });
    this.#syncCommitSound();
    this.#syncBpBgm();
    this.render();
    this.director?.advance();
  }
  handleSwapClick(index, side) {
    if (this.board.phase !== 'SWAP' || !this.canSwapSide(side)) return;
    const key = `${side}:${index}`;
    if (key === this.swapSourceIndex) this.swapSourceIndex = null;
    else if (this.swapSourceIndex?.startsWith(`${side}:`)) {
      swapSideChampions(this.board, side, Number(this.swapSourceIndex.split(':')[1]), index);
      this.swapSourceIndex = null;
    } else this.swapSourceIndex = key;
    this.render();
  }
  handleFinishAndOpenExport() {
    if (!this.canFinishSwap() || isSpectatorCricketMode(this.board)) return;
    super.handleFinishAndOpenExport();
    this.#syncBpBgm();
  }

  bindEvents() {
    super.bindEvents();
    const root = this.overlayEl;
    if (!root) return;
    root.querySelector('#mc-back-to-hub')?.addEventListener('click', () => { this.hide(); this.onReturn?.(); });
    root.querySelector('#mc-stage-hide')?.addEventListener('click', () => this.hide());
    root.querySelector('#mc-stage-tactical-board')?.addEventListener('click', () => {
      this.#showStageTools(false);
      this.onToggleTacticalBoard?.();
    });
    const options = root.querySelector('#mc-bp-options-layer');
    root.querySelector('#mc-bp-options-trigger')?.addEventListener('click', () => this.#showStageTools(!this.stageToolsOpen, true));
    options?.addEventListener('click', (event) => {
      if (event.target === options) this.#showStageTools(false, true);
    });
    options?.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      this.#showStageTools(false, true);
    });
    options?.addEventListener('focusout', (event) => {
      if (this.stageToolsOpen && event.relatedTarget && !options.contains(event.relatedTarget)) this.#showStageTools(false);
    });
    root.querySelector('#mc-toggle-thinking-mode')?.addEventListener('click', () => this.toggleThinkingMode());
    root.querySelector('#mc-toggle-fullscreen')?.addEventListener('click', () => this.toggleFullscreen());
    root.querySelector('#mc-toggle-mobile-bp')?.addEventListener('click', () => this.toggleMobileBpMode());
    root.querySelector('#mc-toggle-native-clean')?.addEventListener('click', () => this.toggleNativeCleanMode());
    root.querySelector('#mc-toggle-sound')?.addEventListener('click', () => this.toggleSoundEnabled());
    root.querySelector('#mc-next-bp-bgm')?.addEventListener('click', () => this.switchNextBpBgm());
    root.querySelector('#mc-stage-again')?.addEventListener('click', () => this.start(this.settings, this.board.stagePool.stage));
    root.querySelector('#mc-series-win-blue')?.addEventListener('click', () => this.finishSeriesGame('BLUE'));
    root.querySelector('#mc-series-win-red')?.addEventListener('click', () => this.finishSeriesGame('RED'));
    root.querySelector('#mc-duel-pause')?.addEventListener('click', () => this.director?.pause());
    root.querySelector('#mc-duel-play')?.addEventListener('click', () => this.director?.play());
    root.querySelector('#mc-duel-step')?.addEventListener('click', () => {
      this.director?.pause();
      this.director?.step();
    });
  }
}
