/**
 * 1:1 还原《英雄联盟》客户端的可视化下棋式 BP 主界面控制器
 * 支持：
 * 1. 时间线 24 赛段版本切换（自动联动 6Ban/10Ban、未上线隐藏、赛事禁用、重做形态与阶段T表）
 * 2. 世界书格式的双方教练 BP 风格与五人英雄池查看/编辑
 * 3. 玩家执子 vs 线上大模型 API 专职扮演对手下棋对弈
 * 4. 终局分路交换落位 + 一键生成并发送「酒馆角色卡 BP 画面正文描写指令」
 */

import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { playBanSound, playHoverSound, playPickSound } from './bp_sound.js';
import { groupWorldbookPresets, isPresetAvailable } from '../engine/worldbook_presets.js';
import {
  ROLES,
  ROLE_LABELS_CN,
  createBPBoardState,
  getControllerForSide,
  getCurrentTurn,
  isChampionSelectable,
  toggleHoverSelection,
  syncHoverToSlots,
  commitTurnAction,
  swapSideChampions,
  applyAiFinalAssignment,
  completeBPBoard,
} from '../engine/bp_board_state.js';
import {
  requestOpponentMove,
  requestOpponentFinalSwap,
  computeSmartFallbackMove,
} from '../engine/opponent_ai_client.js';
import { buildTavernBPDirective, buildTavernCommentaryDirective } from '../engine/directive_builder.js';
import { listCommentaryDeskOptions, resolveCommentaryDesk } from '../engine/caster_commentary.js';
import {
  applyTacticalRuneProposal,
  ensureBoardLoadouts,
  getSummonerSpellsForStage,
  resetSlotLoadout,
  resolveLoadoutLabels,
  setSlotSummonerSpell,
  swapSlotSummonerSpells,
  updateSlotRuneConfig,
} from '../engine/loadout_rules.js';
import { requestSessionDecision } from '../engine/session_opponent.js';

import { getStageSignatures, getStageWorldbook } from '../engine/stage_team_profile.js';
import {
  bindCommittedSearch,
  captureDialogTrigger,
  copyText,
  escapeCssUrl,
  escapeHtml,
  focusDialogInitial,
  restoreDialogFocus,
  trapDialogTabKey,
  withoutApiKeys,
} from './client_util.js';
import { renderTeamLogo } from './team_logo.js';
import { prepIcon } from './prep_icons.js';
import { bindKeystonePreview, prepSummary, renderPrepRunes } from './prep_runes.js';

import { bindLegacySetup, renderLegacySetup } from './legacy_setup.js';

const STORAGE_KEY = 'st_miccheck_v2_config';

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export class LoLClientBPApp {
  constructor({ championsDict, timelineStages, worldbookPresets, mountRoot = document.body, sessionOpponentAvailable = false, startSessionOpponent = false, getCasterPreferences = null, onOpenCasterArchive = null }) {
    this.championsDict = championsDict;
    this.timelineStages = timelineStages;
    this.worldbookPresets = worldbookPresets;
    this.mountRoot = mountRoot;
    this.sessionOpponentAvailable = sessionOpponentAvailable;
    this.getCasterPreferences = typeof getCasterPreferences === 'function' ? getCasterPreferences : null;
    this.onOpenCasterArchive = typeof onOpenCasterArchive === 'function' ? onOpenCasterArchive : null;
    this.coachRequest = null;
    this.modelRequest = null;
    this.searchComposing = false;
    this.pendingCoachRender = false;

    // 读取持久化配置（仅存轻量 API 设置与最近摆盘选择）
    const saved = this.loadSavedConfig();
    let mode = saved.api?.mode || 'openai_compat';
    if (sessionOpponentAvailable && startSessionOpponent) mode = 'session_bridge';
    if (!sessionOpponentAvailable && mode === 'session_bridge') mode = 'local_smart';
    this.config = {
      stageId: saved.stageId || 'S7_WORLDS',
      showCrossEraPresets: saved.showCrossEraPresets === true,
      userSide: saved.userSide || 'RED',
      povRole: saved.povRole || 'Mid',
      blueTeam: saved.blueTeam || deepClone(worldbookPresets.find((p) => p.preset_id === 'S7_SKT') || worldbookPresets[0]),
      redTeam: saved.redTeam || deepClone(worldbookPresets.find((p) => p.preset_id === 'S7_RNG') || worldbookPresets[1]),
      api: {
        mode,
        baseUrl: saved.api?.baseUrl || 'https://api.openai.com/v1',
        apiKey: '',
        model: saved.api?.model || 'gpt-4o-mini',
        temperature: saved.api?.temperature ?? 0.6,
      },
    };

    // UI 状态
    this.filterRole = 'ALL';
    this.filterTag = 'ALL'; // 'ALL' | 'META' | 'ENEMY_SIG' | 'MY_SIG'
    this.searchQuery = '';
    this.inspectedChampId = null;
    this.swapSourceIndex = null;
    this.prepSide = null;
    this.prepSlotIdx = 0;
    this.prepSpellKey = 'D';
    this.activeModal = null; // null | 'SETUP' | 'SCOUTING' | 'EXPORT'
    this._lastDialogTrigger = null;
    this._pendingFocusRestore = null;
    this._renderedModalName = null;
    this.setupDraft = null;
    this.aiBusy = false;
    this.aiError = '';
    this.exportStep = 'BP'; // 'BP' | 'COMMENTARY'
    this.exportCommentarySkipped = false;
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.exportBpEndingMode = 'STOP_AT_HANDSHAKE';
    this.exportCommentaryEndingMode = 'STOP_AT_HANDSHAKE';
    this.exportBpNote = '';
    this.exportCommentaryNote = '';
    this.exportViewMode = 'MATCH';
    this.exportCommentaryMode = 'AUTO';
    this.exportCommentaryVariant = 0;
    this.fetchedModels = [];
    this.matchEpoch = 0;

    this.overlayEl = null;
    this.initNewGame(false);
  }

  loadSavedConfig() {
    try {
      const original = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
      const clean = withoutApiKeys(original);
      if (JSON.stringify(original) !== JSON.stringify(clean)) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(clean)); } catch { /* Still never use the old key. */ }
      }
      return clean;
    } catch (_) {
      return {};
    }
  }

  saveConfig() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(withoutApiKeys(this.config)));
    } catch (_) {
      // 忽略无痕窗口存储限制
    }
  }

  abortModelRequest() {
    this.modelRequest?.abort();
    this.modelRequest = null;
  }

  renderCoachUpdate() {
    if (this.activeModal === 'SETUP') return;
    if (this.searchComposing) { this.pendingCoachRender = true; return; }
    this.pendingCoachRender = false;
    const input = this.overlayEl?.querySelector?.('#mc-search-box');
    const selection = input && globalThis.document?.activeElement === input ? [input.selectionStart, input.selectionEnd] : null;
    this.render();
    if (selection) {
      const next = this.overlayEl.querySelector('#mc-search-box');
      next?.focus({ preventScroll: true });
      next?.setSelectionRange(...selection);
    }
  }

  abortCoachRequest() {
    this.coachRequest?.abort();
    this.coachRequest = null;
  }

  // 兼容旧调用：未指定步骤时读写当前步骤的收尾模式/备注，两段正文实际分别保存。
  get exportEndingMode() {
    return this.exportStep === 'COMMENTARY' ? this.exportCommentaryEndingMode : this.exportBpEndingMode;
  }

  set exportEndingMode(value) {
    if (this.exportStep === 'COMMENTARY') this.exportCommentaryEndingMode = value;
    else this.exportBpEndingMode = value;
  }

  get exportExtraNote() {
    return this.exportStep === 'COMMENTARY' ? this.exportCommentaryNote : this.exportBpNote;
  }

  set exportExtraNote(value) {
    if (this.exportStep === 'COMMENTARY') this.exportCommentaryNote = value;
    else this.exportBpNote = value;
  }

  initNewGame(triggerAiIfFirst = true) {
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.exportBpEndingMode = 'STOP_AT_HANDSHAKE';
    this.exportCommentaryEndingMode = 'STOP_AT_HANDSHAKE';
    this.exportBpNote = '';
    this.exportCommentaryNote = '';
    this.exportCommentaryMode = 'AUTO';
    this.exportCommentaryVariant = 0;
    this.abortCoachRequest();
    this.matchEpoch += 1;
    this.aiBusy = false;
    this.aiError = '';
    this.swapSourceIndex = null;
    this.prepSide = null;
    this.prepSlotIdx = 0;
    this.prepSpellKey = 'D';

    const baseStage =
      this.timelineStages.find((s) => s.id === this.config.stageId) || this.timelineStages[0];
    const stageMeta = this.config.currentDate && !baseStage.currentDate
      ? { ...baseStage, currentDate: this.config.currentDate }
      : baseStage;
    const stagePool = buildStageChampionPool(this.championsDict, stageMeta);

    this.board = createBPBoardState({
      stagePool,
      userSide: this.config.userSide,
      blueTeam: deepClone(this.config.blueTeam),
      redTeam: deepClone(this.config.redTeam),
      povRole: this.config.povRole,
    });

    this.render();
    if (triggerAiIfFirst) {
      this.maybeRunOpponentTurn();
    }
  }

  mountLauncherButton() {
    if (document.getElementById('mc-launcher-fab')) return;
    const fab = document.createElement('button');
    fab.id = 'mc-launcher-fab';
    fab.className = 'mc-launcher-fab';
    fab.innerHTML = `<span>⚔️ 赛场 BP 棋盘</span>`;
    fab.addEventListener('click', () => this.open());
    this.mountRoot.appendChild(fab);
  }

  ensureOverlay() {
    if (this.overlayEl) return;
    const el = document.createElement('div');
    el.id = 'mc-client-overlay';
    el.className = 'mc-overlay mc-hidden';
    el.addEventListener?.('error', (event) => {
      const img = event.target;
      if (img && img.classList?.contains('mc-team-logo-img')) {
        img.style.display = 'none';
        if (img.nextElementSibling) img.nextElementSibling.style.display = 'inline-block';
      }
    }, true);
    this.mountRoot.appendChild(el);
    this.overlayEl = el;
  }

  open() {
    this.ensureOverlay();
    this.overlayEl.classList.remove('mc-hidden');
    this.render();
    this.maybeRunOpponentTurn();
  }

  close() {
    if (this.overlayEl) {
      this.overlayEl.classList.add('mc-hidden');
      this.abortModelRequest();
    }
  }

  // ==================== 对手 AI 自动行棋闭环 ====================
  async maybeRunOpponentTurn() {
    if (!this.overlayEl || this.overlayEl.classList.contains('mc-hidden')) return;
    if (this.activeModal === 'SETUP' || this.aiBusy) return;

    const turn = getCurrentTurn(this.board);
    if (!turn || turn.side !== this.board.aiSide) return;

    const currentEpoch = this.matchEpoch;
    const bridge = this.config.api.mode === 'session_bridge';
    const request = new AbortController();
    const { signal } = request;
    this.coachRequest = request;
    const stale = () => currentEpoch !== this.matchEpoch || signal.aborted;
    this.aiBusy = true;
    this.aiError = '';
    this.renderCoachUpdate();

    try {
      // 如果使用线上 API 但尚未填 Key，直接给出清晰引导（允许一键切换离线模拟或打开设置填 Key）
      if (this.config.api.mode === 'openai_compat' && !this.config.api.apiKey.trim()) {
        throw new Error('尚未填写线上大模型 API Key（可点击右上角【对局摆盘 & API】配置，或使用右侧兜底落子）');
      }

      const move = bridge ? await requestSessionDecision(this.board, signal) : await requestOpponentMove(this.board, this.config.api, { signal });
      if (stale()) return;

      // 拟真客户端体验：先在对手槽位短暂预亮 450ms，再正式锁定
      syncHoverToSlots(this.board, turn, move.championIds);
      this.renderCoachUpdate();
      await new Promise((r) => setTimeout(r, 450));
      if (stale()) return;
      this.coachRequest = null;

      const aiCommitType = getCurrentTurn(this.board)?.type;
      commitTurnAction(this.board, {
        championIds: move.championIds,
        hiddenCoachReasoning: move.coachReasoning,
      });
      if (aiCommitType === 'BAN') playBanSound();
      else if (aiCommitType === 'PICK') playPickSound();
      this.aiBusy = false;

      if (this.board.phase === 'SWAP') {
        await this.runOpponentSwapResolution(currentEpoch);
      } else {
        this.renderCoachUpdate();
        this.maybeRunOpponentTurn();
      }
    } catch (err) {
      if (stale()) return;
      this.coachRequest = null;
      this.aiBusy = false;
      this.aiError = err.message || '请求对手失败';
      this.renderCoachUpdate();
    }
  }

  async runOpponentSwapResolution(expectedEpoch, useLocal = false) {
    const bridge = this.config.api.mode === 'session_bridge';
    const request = useLocal ? null : new AbortController();
    const signal = request?.signal;
    this.coachRequest = request;
    const stale = () => expectedEpoch !== this.matchEpoch || signal?.aborted;
    this.aiBusy = true;
    this.renderCoachUpdate();
    let res;
    if (bridge && request) {
      try {
        const move = await requestSessionDecision(this.board, signal);
        res = {
          roleMap: Object.fromEntries(ROLES.map((role, index) => [role, move.championIds[index]])),
          swapExplanation: move.coachReasoning,
        };
      } catch {
        if (stale()) return;
        this.coachRequest = null;
      }
    }
    if (stale()) return;
    if (!res) {
      try {
        res = await requestOpponentFinalSwap(this.board, bridge || useLocal ? { mode: 'local_smart' } : this.config.api, { signal });
      } catch (error) {
        if (stale()) return;
        this.coachRequest = null;
        this.aiBusy = false;
        this.aiError = error.message || '对手未能完成分路';
        this.renderCoachUpdate();
        return;
      }
      if (bridge) res.swapExplanation = `本机策略代为落位：${res.swapExplanation}`;
    }
    if (stale()) return;
    this.coachRequest = null;
    applyAiFinalAssignment(this.board, res.roleMap, res.swapExplanation);
    this.aiBusy = false;
    this.renderCoachUpdate();
  }

  executeEmergencyFallbackTurn() {
    if (this.board.phase === 'SWAP') {
      this.abortCoachRequest();
      this.aiError = '';
      this.runOpponentSwapResolution(this.matchEpoch, true);
      return;
    }
    const turn = getCurrentTurn(this.board);
    if (!turn || turn.side !== this.board.aiSide) return;
    this.abortCoachRequest();
    this.aiBusy = false;
    this.aiError = '';
    const fbCommitType = getCurrentTurn(this.board)?.type;
    const move = computeSmartFallbackMove(this.board);
    commitTurnAction(this.board, {
      championIds: move.championIds,
      hiddenCoachReasoning: this.config.api.mode === 'session_bridge' ? `本机策略代为落子：${move.coachReasoning}` : move.coachReasoning,
    });
    if (fbCommitType === 'BAN') playBanSound();
    else if (fbCommitType === 'PICK') playPickSound();
    if (this.board.phase === 'SWAP') {
      this.runOpponentSwapResolution(this.matchEpoch);
    } else {
      this.render();
      this.maybeRunOpponentTurn();
    }
  }

  // ==================== 玩家交互事件 ====================
  handleTileClick(champId) {
    this.inspectedChampId = champId;
    const turn = getCurrentTurn(this.board);
    if (turn && turn.side === this.board.userSide && !this.aiBusy) {
      toggleHoverSelection(this.board, champId);
      playHoverSound();
    }
    this.render();
  }

  async handleUserCommit() {
    const turn = getCurrentTurn(this.board);
    if (!turn || turn.side !== this.board.userSide || this.aiBusy) return;
    if (this.board.pendingSelections.length !== turn.slots.length) return;

    const commitType = turn.type;
    commitTurnAction(this.board, {
      championIds: [...this.board.pendingSelections],
      publicNote: this.board.pendingNote,
    });
    if (commitType === 'BAN') playBanSound();
    else if (commitType === 'PICK') playPickSound();

    if (this.board.phase === 'SWAP') {
      await this.runOpponentSwapResolution(this.matchEpoch);
    } else {
      this.render();
      this.maybeRunOpponentTurn();
    }
  }

  handleSwapClick(slotIdx) {
    if (this.board.phase !== 'SWAP') return;
    if (this.swapSourceIndex === null) {
      this.swapSourceIndex = slotIdx;
    } else if (this.swapSourceIndex === slotIdx) {
      this.swapSourceIndex = null;
    } else {
      swapSideChampions(this.board, this.board.userSide, this.swapSourceIndex, slotIdx);
      this.swapSourceIndex = null;
      this.onTacticalContextChange?.();
    }
    this.render();
  }

  handleFinishAndOpenExport() {
    this.exportStep = 'BP';
    this.exportCommentarySkipped = false;
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    completeBPBoard(this.board);
    if (!this.activeModal) this._lastDialogTrigger = captureDialogTrigger('#mc-open-export-btn');
    this.activeModal = 'EXPORT';
    this.onTacticalContextChange?.();
    this.render();
  }

  // ==================== 赛前整备台（召唤师技能 & 赛季天赋符文） ====================
  resolvePrepContext() {
    ensureBoardLoadouts(this.board);
    const editableSides = ['BLUE', 'RED'].filter((side) => this.canSwapSide(side));
    let activeSide = 'BLUE';
    let showSideTabs = false;
    let canEdit = false;

    if (editableSides.length === 1) {
      activeSide = editableSides[0];
      showSideTabs = false;
      canEdit = this.board.phase === 'SWAP' && !this.aiBusy;
    } else if (editableSides.length === 2) {
      activeSide = this.prepSide === 'RED' ? 'RED' : 'BLUE';
      showSideTabs = true;
      canEdit = this.board.phase === 'SWAP' && !this.aiBusy;
    } else {
      activeSide = this.prepSide === 'RED' ? 'RED' : 'BLUE';
      showSideTabs = true;
      canEdit = false;
    }

    const slots = this.board.slots[activeSide] || [];
    const slotIdx = Math.max(0, Math.min(Number(this.prepSlotIdx) || 0, Math.max(0, slots.length - 1)));
    const spellKey = this.prepSpellKey === 'F' ? 'F' : 'D';
    return { activeSide, editableSides, showSideTabs, canEdit, slotIdx, spellKey };
  }

  handlePrepSideSwitch(side) {
    if (side !== 'BLUE' && side !== 'RED') return;
    const ctx = this.resolvePrepContext();
    if (!ctx.showSideTabs) return;
    this.prepSide = side;
    this.onTacticalContextChange?.();
    this.render();
  }

  handlePrepSlotSelect(slotIdx) {
    const idx = Number(slotIdx);
    if (!Number.isInteger(idx) || idx < 0 || idx >= ROLES.length) return;
    this.prepSlotIdx = idx;
    this.onTacticalContextChange?.();
    this.render();
  }

  handlePrepSpellKeySelect(key) {
    this.prepSpellKey = String(key || 'D').toUpperCase() === 'F' ? 'F' : 'D';
    this.render();
  }

  handlePrepSpellPick(spellId) {
    const ctx = this.resolvePrepContext();
    if (!ctx.canEdit || !this.canSwapSide(ctx.activeSide)) return;
    if (!setSlotSummonerSpell(this.board, ctx.activeSide, ctx.slotIdx, ctx.spellKey, spellId)) return;
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.onTacticalContextChange?.();
    this.render();
  }

  handlePrepSwapDf() {
    const ctx = this.resolvePrepContext();
    if (!ctx.canEdit || !this.canSwapSide(ctx.activeSide)) return;
    swapSlotSummonerSpells(this.board, ctx.activeSide, ctx.slotIdx);
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.onTacticalContextChange?.();
    this.render();
  }

  handlePrepPrimaryTree(treeId) {
    const ctx = this.resolvePrepContext();
    if (!ctx.canEdit || !this.canSwapSide(ctx.activeSide)) return;
    updateSlotRuneConfig(this.board, ctx.activeSide, ctx.slotIdx, { primaryTreeId: treeId });
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.onTacticalContextChange?.();
    this.render();
  }

  handlePrepKeystone(keystoneId) {
    const ctx = this.resolvePrepContext();
    if (!ctx.canEdit || !this.canSwapSide(ctx.activeSide)) return;
    updateSlotRuneConfig(this.board, ctx.activeSide, ctx.slotIdx, { keystoneId });
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.onTacticalContextChange?.();
    this.render();
  }

  handlePrepSecondaryTree(treeId) {
    const ctx = this.resolvePrepContext();
    if (!ctx.canEdit || !this.canSwapSide(ctx.activeSide)) return;
    updateSlotRuneConfig(this.board, ctx.activeSide, ctx.slotIdx, { secondaryTreeId: treeId });
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.onTacticalContextChange?.();
    this.render();
  }

  handlePrepRunePage(runePageId) {
    const ctx = this.resolvePrepContext();
    if (!ctx.canEdit || !this.canSwapSide(ctx.activeSide)) return;
    updateSlotRuneConfig(this.board, ctx.activeSide, ctx.slotIdx, { runePageId });
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.onTacticalContextChange?.();
    this.render();
  }

  handlePrepPrimaryMinor(rowIdx, runeId) {
    const ctx = this.resolvePrepContext();
    if (!ctx.canEdit || !this.canSwapSide(ctx.activeSide)) return;
    updateSlotRuneConfig(this.board, ctx.activeSide, ctx.slotIdx, {
      primaryMinor: { row: Number(rowIdx), runeId },
    });
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.onTacticalContextChange?.();
    this.render();
  }

  handlePrepSecondaryMinor(rowIdx, runeId) {
    const ctx = this.resolvePrepContext();
    if (!ctx.canEdit || !this.canSwapSide(ctx.activeSide)) return;
    updateSlotRuneConfig(this.board, ctx.activeSide, ctx.slotIdx, {
      secondaryMinor: { row: Number(rowIdx), runeId },
    });
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.onTacticalContextChange?.();
    this.render();
  }

  handlePrepStatShard(rowIdx, shardId) {
    const ctx = this.resolvePrepContext();
    if (!ctx.canEdit || !this.canSwapSide(ctx.activeSide)) return;
    updateSlotRuneConfig(this.board, ctx.activeSide, ctx.slotIdx, {
      statShardRow: Number(rowIdx),
      statShardId: shardId,
    });
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.onTacticalContextChange?.();
    this.render();
  }

  handlePrepResetSlot(slotIdxOverride = null) {
    const ctx = this.resolvePrepContext();
    if (!ctx.canEdit || !this.canSwapSide(ctx.activeSide)) return;
    const idx = Number.isInteger(slotIdxOverride) ? slotIdxOverride : ctx.slotIdx;
    resetSlotLoadout(this.board, ctx.activeSide, idx);
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.onTacticalContextChange?.();
    this.render();
  }

  /**
   * 战术板 AI 只能读取己方五人的当前符文，并只允许调整整备台当前选中的己方选手。
   * 敌方符文配置不会进入这个上下文对象。
   */
  getTacticalLoadoutAccess() {
    if (!this.board?.slots) return null;
    const board = this.board;
    const prep = this.resolvePrepContext();
    const humanSides = ['BLUE', 'RED'].filter((side) => getControllerForSide(board, side) === 'HUMAN');
    // 对 AI 时只有玩家自己的人类队伍可作为“己方”；本地双人模式只认当前整备台正在查看的一侧。
    // 双 AI / 观战模式没有“己方”，不向模型提供任何队伍的符文配置。
    const ownSide = humanSides.length === 1
      ? humanSides[0]
      : (humanSides.length > 1 ? (prep.activeSide || board.userSide) : null);
    if (!ownSide) return { side: null, sideCn: '', ownTeamRunes: [], target: null, scopeKey: '' };
    const sideCn = ownSide === 'BLUE' ? '蓝方' : '红方';
    const stage = board.stagePool?.stage;
    const serializeSlot = (slot, slotIndex) => {
      const champ = slot?.lockedChampId ? board.stagePool?.byId?.[slot.lockedChampId] : null;
      const loadout = slot?.loadout || null;
      const labels = loadout ? resolveLoadoutLabels(loadout, stage) : null;
      if (!labels) {
        return {
          slotIndex,
          role: slot?.assignedRole || ROLES[slotIndex] || '',
          roleCn: ROLE_LABELS_CN[slot?.assignedRole] || slot?.assignedRole || '',
          ign: slot?.ign || '',
          champId: slot?.lockedChampId || '',
          champName: champ?.name_cn || '',
          configured: false,
          runeConfig: null,
          runeLabel: '',
        };
      }
      const reforged = labels.schema.systemType === 'runes_s8' || labels.schema.systemType === 'runes_s9';
      const runeConfig = {
        primaryTreeId: loadout.primaryTreeId || loadout.runes?.primaryTree || '',
        keystoneId: loadout.keystoneId || loadout.runes?.keystone || '',
        secondaryTreeId: loadout.secondaryTreeId || loadout.runes?.secondaryTree || '',
      };
      if (reforged) {
        runeConfig.primaryMinors = [...(loadout.primaryMinors || loadout.runes?.primaryMinors || [])];
        runeConfig.secondaryMinors = [...(loadout.secondaryMinors || loadout.runes?.secondaryMinors || [])];
        if (labels.schema.hasStatShards) {
          runeConfig.statShards = [...(loadout.statShards || loadout.runes?.statShards || [])];
        }
      } else {
        runeConfig.runePageId = loadout.runePageId || '';
      }
      const primaryMinors = labels.primaryMinors.map((rune) => rune.nameCn).filter(Boolean).join('/');
      const secondaryMinors = labels.secondaryMinors.map((rune) => rune.nameCn).filter(Boolean).join('/');
      let runeLabel = reforged
        ? `${labels.primaryTree?.nameCn || ''}·${labels.keystone?.nameCn || ''}${primaryMinors ? `（${primaryMinors}）` : ''} / ${labels.secondaryTree?.nameCn || ''}${secondaryMinors ? `（${secondaryMinors}）` : ''}`
        : `${labels.primaryTree?.nameCn || ''}·${labels.keystone?.nameCn || ''} / ${labels.secondaryTree?.nameCn || ''}${labels.runePage?.nameCn ? ` · ${labels.runePage.nameCn}` : ''}`;
      if (labels.schema.hasStatShards && labels.statShards?.length === 3) {
        runeLabel += ` · 碎片 ${labels.statShards.map((shard) => shard.nameCn).join('/')}`;
      }
      return {
        slotIndex,
        role: slot?.assignedRole || ROLES[slotIndex] || '',
        roleCn: ROLE_LABELS_CN[slot?.assignedRole] || slot?.assignedRole || '',
        ign: slot?.ign || '',
        champId: slot?.lockedChampId || '',
        champName: champ?.name_cn || '',
        configured: true,
        runeConfig,
        runeLabel,
      };
    };
    const ownTeamRunes = (board.slots[ownSide] || []).map(serializeSlot);
    let target = null;
    if (prep.activeSide === ownSide) {
      const slot = board.slots[ownSide]?.[prep.slotIdx];
      const metrics = slot ? serializeSlot(slot, prep.slotIdx) : null;
      let reason = '';
      if (board.phase !== 'SWAP') {
        reason = board.phase === 'COMPLETE' ? 'BP 已确认，整备已锁定' : '只有在分路交换整备阶段可以调整选手天赋';
      } else if (!prep.canEdit) {
        reason = '当前整备台不可编辑（可能正在等待 AI 行动）';
      } else if (!slot) {
        reason = '找不到当前选中的己方选手';
      } else if (!slot.lockedChampId) {
        reason = '当前选手尚未锁定英雄';
      } else if (!metrics?.configured) {
        reason = '当前选手尚未进入整备';
      }
      target = metrics ? {
        side: ownSide,
        sideCn,
        slotIndex: prep.slotIdx,
        role: metrics.role,
        roleCn: metrics.roleCn,
        ign: metrics.ign,
        champId: metrics.champId,
        champName: metrics.champName,
        phase: board.phase,
        editable: !reason,
        reason,
        runeConfig: metrics.runeConfig,
        runeSignature: metrics.configured ? JSON.stringify(metrics.runeConfig) : '',
      } : null;
    }
    return {
      side: ownSide,
      sideCn,
      ownTeamRunes,
      target,
      scopeKey: `${ownSide}:${humanSides.length > 1 ? 'DUAL' : 'HUMAN'}`,
    };
  }

  applyTacticalLoadoutProposal({ target = null, patch = null } = {}) {
    if (!this.board) throw new Error('没有进行中的 BP 对局。');
    const access = this.getTacticalLoadoutAccess();
    const current = access?.target;
    if (!current?.editable) throw new Error(current?.reason || '当前不在可调整的整备阶段。');
    if (
      !target
      || target.side !== current.side
      || target.slotIndex !== current.slotIndex
      || target.role !== current.role
      || target.ign !== current.ign
      || target.champId !== current.champId
      || target.phase !== current.phase
    ) {
      throw new Error('当前选择的己方选手或阶段已变化，请重新让 AI 生成配装建议。');
    }
    if (target.runeSignature !== current.runeSignature) {
      throw new Error('当前选手的符文配置已变化，请重新让 AI 生成配装建议。');
    }
    const result = applyTacticalRuneProposal(this.board, current.side, current.slotIndex, patch);
    if (!result?.ok) throw new Error(result?.error || 'AI 配装建议未能应用。');
    this.exportDirectiveDraft = null;
    this.exportCommentaryDraft = null;
    this.onTacticalContextChange?.();
    this.render();
    return {
      ok: true,
      summary: result.runeSummary || result.summary || '已应用配装建议',
      target: current,
    };
  }

  renderPrepWorkbenchHtml() {
    const stage = this.board.stagePool.stage;
    const ctx = this.resolvePrepContext();
    const { activeSide, showSideTabs, canEdit, slotIdx, spellKey } = ctx;
    const team = activeSide === 'BLUE' ? this.board.blueTeam : this.board.redTeam;
    const slots = this.board.slots[activeSide] || [];
    const activeSlot = slots[slotIdx] || slots[0];
    if (!activeSlot) return '';

    const spells = getSummonerSpellsForStage(stage);
    const activeChamp = activeSlot.lockedChampId ? this.board.stagePool.byId[activeSlot.lockedChampId] : null;
    const labels = resolveLoadoutLabels(activeSlot.loadout, stage);
    const { schema } = labels;
    const spellIcon = (sp) => `<span class="mc-prep-spell-ico" style="--spell:${escapeHtml(sp.color)}">${prepIcon(sp.id)}</span>`;
    const isReadOnly = !canEdit;

    const sideTabsHtml = showSideTabs
      ? `<div class="mc-prep-side-tabs" role="group" aria-label="整备队伍切换">
          <button type="button" class="mc-filter-chip ${activeSide === 'BLUE' ? 'is-active' : ''}" data-prep-side="BLUE" aria-pressed="${activeSide === 'BLUE'}">蓝方 · ${escapeHtml(this.board.blueTeam.team_tag)}</button>
          <button type="button" class="mc-filter-chip ${activeSide === 'RED' ? 'is-active' : ''}" data-prep-side="RED" aria-pressed="${activeSide === 'RED'}">红方 · ${escapeHtml(this.board.redTeam.team_tag)}</button>
        </div>`
      : `<span class="mc-prep-team-pill ${activeSide === 'BLUE' ? 'is-blue' : 'is-red'}">${activeSide === 'BLUE' ? '蓝方' : '红方'} · ${escapeHtml(team.team_tag)}</span>`;

    const slotStripHtml = slots
      .map((s, idx) => {
        const ch = s.lockedChampId ? this.board.stagePool.byId[s.lockedChampId] : null;
        const lb = resolveLoadoutLabels(s.loadout, stage);
        const isSelected = idx === slotIdx;
        return `
          <button type="button" class="mc-prep-slot-tab ${isSelected ? 'is-active' : ''}" data-prep-slot="${idx}" aria-pressed="${isSelected}">
            <span class="mc-prep-slot-ava">
              ${ch ? `<img src="${escapeHtml(ch.icon_url)}" alt="${escapeHtml(ch.name_cn)}" />` : `<span>${idx + 1}</span>`}
            </span>
            <span class="mc-prep-slot-meta">
              <span class="mc-prep-slot-top"><b>${escapeHtml(ROLE_LABELS_CN[s.assignedRole])}</b> · ${escapeHtml(s.ign)}</span>
              <span class="mc-prep-slot-champ">${escapeHtml(ch ? ch.name_cn : '未锁定')}</span>
              <span class="mc-prep-slot-mini">${lb ? spellIcon(lb.spellD) + spellIcon(lb.spellF) : ''} ${escapeHtml(lb?.keystone?.nameCn || '')}</span>
            </span>
          </button>
        `;
      })
      .join('');

    const spellGridHtml = spells
      .map((sp) => {
        const isD = labels?.spellD?.id === sp.id;
        const isF = labels?.spellF?.id === sp.id;
        const keyTag = isD ? 'D' : isF ? 'F' : '';
        return `
          <button type="button" class="mc-prep-spell-btn ${isD || isF ? 'is-equipped' : ''}"
                  data-prep-spell-pick="${escapeHtml(sp.id)}" ${isReadOnly ? 'disabled' : ''}
                  aria-pressed="${Boolean(keyTag)}" title="${escapeHtml(sp.nameCn)}${keyTag ? ` · ${keyTag}` : ''}">
            ${spellIcon(sp)}
            <span class="mc-prep-spell-name">${escapeHtml(sp.nameCn)}</span>
            ${keyTag ? `<span class="mc-prep-key-badge">${keyTag}</span>` : ''}
          </button>
        `;
      })
      .join('');

    const runeSectionHtml = renderPrepRunes(labels, isReadOnly);
    const statusBadge = this.board.phase === 'COMPLETE'
      ? '<span class="mc-prep-status-tag is-done">已锁定 · 终局总览</span>'
      : isReadOnly
        ? '<span class="mc-prep-status-tag is-readonly">观战只读总览</span>'
        : '<span class="mc-prep-status-tag is-live">整备中 · 实时同步指令</span>';
    const playerLoadoutBriefHtml = labels
      ? `<span class="mc-slot-loadout-spells">${spellIcon(labels.spellD)}${spellIcon(labels.spellF)}</span><span class="mc-slot-loadout-sep">·</span><span>${escapeHtml(labels.keystone?.nameCn || '')}</span>`
      : '尚未配置符文';

    return `
      <section class="mc-prep-workbench" data-prep-workbench data-prep-active-side="${activeSide}" data-prep-readonly="${isReadOnly}">
        <div class="mc-prep-head">
          <div class="mc-prep-title-group">
            <h3><span class="mc-prep-brand-mark" aria-hidden="true">✦</span>${isReadOnly ? '赛前整备总览' : '赛前整备'}</h3>
            <small class="mc-prep-system-label">${escapeHtml(schema.systemLabel)}</small>
          </div>
          <div class="mc-prep-head-right">
            ${sideTabsHtml}
            ${statusBadge}
          </div>
        </div>

        <div class="mc-prep-slot-strip" role="group" aria-label="本队五路整备切换">${slotStripHtml}</div>

        <div class="mc-prep-editor">
          <div class="mc-prep-player-bar">
            <div class="mc-prep-player-id">
              ${activeChamp ? `<img class="mc-prep-player-ava" src="${escapeHtml(activeChamp.icon_url)}" alt="${escapeHtml(activeChamp.name_cn)}" />` : ''}
              <div>
                <div class="mc-prep-player-name">[${escapeHtml(ROLE_LABELS_CN[activeSlot.assignedRole])}] ${escapeHtml(activeSlot.ign)} · <strong>${escapeHtml(activeChamp ? activeChamp.name_cn : '未锁定')}</strong></div>
                <div class="mc-prep-player-summary">${playerLoadoutBriefHtml}</div>
              </div>
            </div>
            ${
              !isReadOnly
                ? `<div class="mc-prep-player-actions">
                    <button type="button" class="mc-tool-btn" data-swap-idx="${slotIdx}" data-swap-side="${activeSide}">${this.isSwapSource(activeSide, slotIdx) ? '取消换位' : '⇄ 换位'}</button>
                    <button type="button" class="mc-tool-btn" data-prep-reset-slot="${slotIdx}">恢复推荐</button>
                  </div>`
                : ''
            }
          </div>

          ${runeSectionHtml}

          <div class="mc-prep-spell-dock" data-prep-spells>
            <div class="mc-prep-spell-dock-head">
              <span class="mc-prep-kicker">召唤师技能</span>
              <small>${isReadOnly ? '当前配置' : `正在配置 ${spellKey} 键`}</small>
            </div>
            <div class="mc-prep-df-row">
              <button type="button" class="mc-prep-spell-slot ${spellKey === 'D' ? 'is-active' : ''}" data-prep-spell-slot="D" aria-pressed="${spellKey === 'D'}" ${isReadOnly ? 'disabled' : ''}>
                <span class="mc-prep-slot-key">D</span>
                ${spellIcon(labels.spellD)}
                <span class="mc-prep-slot-label">${escapeHtml(labels?.spellD?.nameCn || '')}</span>
              </button>
              <button type="button" class="mc-tool-btn mc-prep-df-swap" data-prep-swap-df="1" aria-label="互换 D 和 F 技能" title="互换 D 和 F 技能" ${isReadOnly ? 'disabled' : ''}>⇄</button>
              <button type="button" class="mc-prep-spell-slot ${spellKey === 'F' ? 'is-active' : ''}" data-prep-spell-slot="F" aria-pressed="${spellKey === 'F'}" ${isReadOnly ? 'disabled' : ''}>
                <span class="mc-prep-slot-key">F</span>
                ${spellIcon(labels.spellF)}
                <span class="mc-prep-slot-label">${escapeHtml(labels?.spellF?.nameCn || '')}</span>
              </button>
            </div>
            <div class="mc-prep-spell-grid">${spellGridHtml}</div>
          </div>
        </div>
      </section>
    `;
  }

  // ==================== 指令预览与手动导出 ====================
  getCurrentDirectiveText() {
    return this.exportDirectiveDraft ?? buildTavernBPDirective(this.board, {
      endingMode: this.exportBpEndingMode,
      viewMode: this.exportViewMode,
      extraContextNote: this.exportBpNote,
    });
  }

  getActiveCasterPreferences() {
    const raw = this.getCasterPreferences?.() ?? this.settings?.casterPreferences ?? this.config?.casterPreferences ?? null;
    if (!raw || typeof raw !== 'object') {
      return { casterOverrides: {}, preferredPairingId: '', preferredCasterIds: [] };
    }
    return {
      casterOverrides: raw.casterOverrides && typeof raw.casterOverrides === 'object' ? raw.casterOverrides : {},
      preferredPairingId: typeof raw.preferredPairingId === 'string' ? raw.preferredPairingId : '',
      preferredCasterIds: Array.isArray(raw.preferredCasterIds) ? raw.preferredCasterIds : [],
    };
  }

  getCurrentCommentaryDirectiveText() {
    const casterPrefs = this.getActiveCasterPreferences();
    return this.exportCommentaryDraft ?? buildTavernCommentaryDirective(this.board, {
      endingMode: this.exportCommentaryEndingMode,
      previousBpEndingMode: this.exportBpEndingMode,
      commentaryMode: this.exportCommentaryMode,
      commentaryVariant: this.exportCommentaryVariant,
      extraContextNote: this.exportCommentaryNote,
      casterOverrides: casterPrefs.casterOverrides,
      preferredPairingId: casterPrefs.preferredPairingId,
      preferredCasterIds: casterPrefs.preferredCasterIds,
    });
  }

  getActiveExportText() {
    return this.exportStep === 'COMMENTARY'
      ? this.getCurrentCommentaryDirectiveText()
      : this.getCurrentDirectiveText();
  }

  isTurnHuman(turn) { return Boolean(turn && turn.side === this.board.userSide); }
  viewSide() { return this.board.userSide; }
  isPovSide(side) { return side === this.board.userSide; }
  canSwapSide(side) { return side === this.board.userSide && !this.aiBusy; }
  isSwapSource(side, index) { return this.swapSourceIndex === index; }
  finishSwapMarkup() { return `<button id="mc-finish-swap-btn" class="mc-lock-btn is-gold-cta" ${this.aiBusy ? 'disabled' : ''}>确认最终分路 · 生成酒馆指令</button>`; }
  revealSideRoles(side) { return side !== this.board.aiSide || this.board.phase !== 'DRAFTING'; }
  sideSeatLabel(side) { return side === this.board.userSide ? ' (你)' : ' (AI)'; }
  stageControlMarkup() { return ''; }
  stageToolsPanelMarkup() { return ''; }
  coachReasoningMarkup() { return ''; }
  isWaitingForCoach() { return this.coachRequest && this.config.api.mode !== 'local_smart'; }
  coachWaitingMessage() { return this.config.api.mode === 'session_bridge' ? (this.board.phase === 'SWAP' ? '等待大肥龙确认分路' : '当前回合已交给本机回合桥，等待大肥龙落子') : '等待对手响应，可取消并改用本机策略'; }

  renderHeroGridHtml() {
    const blueView = this.viewSide() === 'BLUE';
    const userTeam = blueView ? this.board.blueTeam : this.board.redTeam;
    const enemyTeam = blueView ? this.board.redTeam : this.board.blueTeam;

    const mySignatures = new Set(Object.values(userTeam.players || {}).flatMap((p) => getStageSignatures(this.board.stagePool, p.signatures)));
    const enemySignatures = new Set(Object.values(enemyTeam.players || {}).flatMap((p) => getStageSignatures(this.board.stagePool, p.signatures)));

    // 过滤中央英雄池网格（包含正常可用 + 冷却/官方赛事禁用；未达上线日或锁版本未实装英雄 status === 'NOT_RELEASED' 物理隐藏）
    const displayList = [...this.board.stagePool.available, ...this.board.stagePool.eventDisabled].filter((c) => {
      if (c.status === 'NOT_RELEASED') return false;
      if (this.filterRole !== 'ALL' && !c.roles.includes(this.filterRole)) return false;
      if (this.filterTag === 'META' && !['T0+', 'T0', 'T1'].includes(c.best_tier)) return false;
      if (this.filterTag === 'ENEMY_SIG' && !enemySignatures.has(c.id)) return false;
      if (this.filterTag === 'MY_SIG' && !mySignatures.has(c.id)) return false;
      if (this.searchQuery.trim()) {
        const q = this.searchQuery.trim().toLowerCase();
        const hit =
          c.id.toLowerCase().includes(q) ||
          c.name_cn.toLowerCase().includes(q) ||
          c.epithet_cn.toLowerCase().includes(q) ||
          (c.aliases || []).some((a) => a.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });

    const tierClassMap = { 'T0+': 'mc-tier-T0plus', T0: 'mc-tier-T0', T1: 'mc-tier-T1', T2: 'mc-tier-T2' };

    return displayList
      .map((c) => {
        const isUsed = this.board.usedChampionIds.has(c.id);
        const isEventDis = c.status === 'EVENT_DISABLED';
        const isDisabled = isUsed || isEventDis;
        const isSelected = this.board.pendingSelections.includes(c.id);
        const badgeClass = tierClassMap[c.best_tier] || '';
        const sigFlags = `${enemySignatures.has(c.id) ? '⚠️' : ''}${mySignatures.has(c.id) ? '★' : ''}`;

        const disMaskText = isEventDis
          ? (c.disabled_reason?.includes('冷却') ? '未解禁' : '赛事禁用')
          : '';
        const titleParts = [
          `${c.epithet_cn}·${c.name_cn}`,
          `${c.active_form}${c.active_form_note ? `：${c.active_form_note}` : ''}`,
          isEventDis && c.disabled_reason ? `🚫 ${c.disabled_reason}` : '',
        ].filter(Boolean).join(' | ');

        return `
          <button type="button" class="mc-champ-tile ${isDisabled ? 'is-disabled' : ''} ${isSelected ? 'is-selected' : ''}"
               data-champ-id="${escapeHtml(c.id)}" aria-pressed="${isSelected}" ${isDisabled ? 'disabled' : ''}
               aria-label="${escapeHtml(c.name_cn)}"
               title="${escapeHtml(titleParts)}">
            <span class="mc-champ-icon-wrap">
              <img src="${escapeHtml(c.icon_url)}" loading="lazy" alt="" />
              ${badgeClass ? `<span class="mc-tier-badge ${badgeClass}">${escapeHtml(c.best_tier)}</span>` : ''}
              ${sigFlags ? `<span class="mc-sig-marker">${sigFlags}</span>` : ''}
              ${isUsed ? `<span class="mc-used-mask">已禁选</span>` : ''}
              ${isEventDis ? `<span class="mc-used-mask is-event-ban">${escapeHtml(disMaskText)}</span>` : ''}
            </span>
            <span class="mc-champ-label">${escapeHtml(c.name_cn)}</span>
          </button>
        `;
      })
      .join('');

  }

  refreshHeroGrid() {
    const grid = this.overlayEl?.querySelector('.mc-champ-grid');
    if (grid) grid.innerHTML = this.renderHeroGridHtml();
  }

  // ==================== 界面渲染 ====================
  render() {
    if (!this.overlayEl) return;

    const stage = this.board.stagePool.stage;
    const turn = getCurrentTurn(this.board);
    const isPrepPhase = this.board.phase === 'SWAP' || this.board.phase === 'COMPLETE';
    if (isPrepPhase) ensureBoardLoadouts(this.board);
    // 阶段主标题与进度条颜色
    let phaseHeadline = '';
    let barColorClass = 'is-gold';
    if (this.board.phase === 'DRAFTING' && turn) {
      barColorClass = turn.side === 'BLUE' ? 'is-blue' : 'is-red';
      if (this.isTurnHuman(turn)) {
        phaseHeadline = `${turn.label} · 请你执子 (${this.board.pendingSelections.length}/${turn.slots.length})`;
      } else {
        const aiCoach = (turn.side === 'BLUE' ? this.board.blueTeam : this.board.redTeam).coach_name;
        phaseHeadline = this.aiBusy
          ? `🤖 对手回合 · ${aiCoach} 正在推演 [${turn.label}]...`
          : `等待对手回合 · [${turn.label}]`;
      }
    } else if (this.board.phase === 'SWAP') {
      phaseHeadline = this.aiBusy
        ? '对手正在确认最终五路分路落位...'
        : '最后 20 秒整备与分路 · 调整本队召唤师技能、当季天赋符文与 [⇄] 换位';
    } else {
      phaseHeadline = '赛场 BP 与赛前整备已全部落定 · 可随时导出酒馆正文描写指令';
    }

    // 渲染顶部 Ban 槽函数
    const renderBanSlots = (side) => {
      const bans = this.board.bans[side];
      const is10Ban = bans.length === 5;
      const orderedIndices = side === 'BLUE' ? bans.map((_, i) => i) : bans.map((_, i) => i).reverse();

      const items = [];
      orderedIndices.forEach((idx) => {
        if (is10Ban && ((side === 'BLUE' && idx === 3) || (side === 'RED' && idx === 2))) {
          items.push(`<div class="mc-ban-divider"></div>`);
        }
        const cid = bans[idx];
        const champ = cid ? this.board.stagePool.byId[cid] : null;
        const slotCode = `${side === 'BLUE' ? 'B' : 'R'}_BAN_${idx + 1}`;
        const isActive = turn && turn.type === 'BAN' && turn.slots.includes(slotCode);
        items.push(`
          <div class="mc-ban-slot ${cid ? 'is-banned' : ''} ${isActive ? 'is-active-turn' : ''}" title="${champ ? escapeHtml(champ.name_cn) : `Ban ${idx + 1}`}">
            ${champ ? `<img src="${escapeHtml(champ.icon_url)}" alt="${escapeHtml(champ.name_cn)}" />` : ''}
          </div>
        `);
      });
      return items.join('');
    };

    // 渲染左右两侧 5v5 选人纵列
    const renderSideSlots = (side) => {
      const revealRoles = this.revealSideRoles(side);

      return this.board.slots[side]
        .map((slot, idx) => {
          const isActivePick = turn && turn.type === 'PICK' && turn.slots.includes(slot.pickSlotId);
          const displayCid = slot.lockedChampId || slot.hoverChampId;
          const champ = displayCid ? this.board.stagePool.byId[displayCid] : null;
          const stateClass = slot.lockedChampId ? 'is-locked' : slot.hoverChampId ? 'is-hovering' : '';
          const bgStyle = champ ? `style="background-image:url('${escapeCssUrl(champ.splash_url)}')"` : '';
          const isPov = this.isPovSide(side) && slot.assignedRole === this.board.povRole;
          const canSwap = this.board.phase === 'SWAP' && this.canSwapSide(side);
          const loadoutLabels = isPrepPhase && revealRoles && slot.loadout
            ? resolveLoadoutLabels(slot.loadout, stage)
            : null;
          const renderMiniSpellIcon = (sp) => `<span class="mc-slot-spell-ico" style="--spell:${escapeHtml(sp.color)}" title="${escapeHtml(sp.nameCn)}" aria-label="${escapeHtml(sp.nameCn)}">${prepIcon(sp.id)}</span>`;
          const loadoutMiniHtml = loadoutLabels
            ? `<div class="mc-slot-loadout-mini" title="${escapeHtml(prepSummary(loadoutLabels))}">
                <span class="mc-slot-loadout-spells">${renderMiniSpellIcon(loadoutLabels.spellD)}${renderMiniSpellIcon(loadoutLabels.spellF)}</span>
                <span class="mc-slot-loadout-sep">·</span>
                <span class="mc-slot-loadout-ks">${escapeHtml(loadoutLabels.keystone?.nameCn || '')}</span>
              </div>`
            : '';

          return `
            <div class="mc-pick-slot ${stateClass} ${isActivePick ? 'is-active-pick' : ''}" ${bgStyle}>
              <div class="mc-slot-avatar">
                ${champ ? `<img src="${escapeHtml(champ.icon_url)}" alt="${escapeHtml(champ.name_cn)}" />` : `${side[0]}${idx + 1}`}
              </div>
              <div class="mc-slot-info">
                <div class="mc-slot-champ-name">
                  ${champ ? `${escapeHtml(champ.name_cn)}${slot.hoverChampId && !slot.lockedChampId ? ' (预亮)' : ''}` : isActivePick ? '正在选择...' : '待选'}
                </div>
                <div class="mc-slot-era-sub">
                  ${champ ? escapeHtml(champ.active_form) : '&nbsp;'}
                </div>
                <div class="mc-slot-player-line">
                  ${
                    revealRoles
                      ? `<span>[${ROLE_LABELS_CN[slot.assignedRole]}] ${escapeHtml(slot.ign)} (${slot.ovr})</span>`
                      : `<span>${idx + 1}楼选人位（终局揭晓分路）</span>`
                  }
                  ${isPov ? `<span class="mc-pov-star">★主角</span>` : ''}
                </div>
                ${loadoutMiniHtml}
              </div>
              ${
                canSwap
                  ? `<button class="mc-swap-btn ${this.isSwapSource(side, idx) ? 'is-swap-source' : ''}" data-swap-idx="${idx}" data-swap-side="${side}">
                      ${this.isSwapSource(side, idx) ? '取消' : '⇄ 换位'}
                    </button>`
                  : ''
              }
            </div>
          `;
        })
        .join('');
    };

    // 底部英雄形态详情栏
    const focusId =
      this.board.pendingSelections[this.board.pendingSelections.length - 1] || this.inspectedChampId;
    const focusChamp = focusId ? this.board.stagePool.byId[focusId] : null;
    const inspectorHtml = focusChamp
      ? `<strong>${escapeHtml(focusChamp.epithet_cn)} · ${escapeHtml(focusChamp.name_cn)}</strong>
         <span>[${escapeHtml(focusChamp.active_form)}] ${escapeHtml(focusChamp.active_form_note || `分路: ${focusChamp.roles.map((r) => ROLE_LABELS_CN[r]).join('/')}`)}</span>`
      : `<span>点击中央英雄头像预亮落子（角标说明：<b>T0+/T0</b> 版本强势 | <b>⚠️</b> 对手招牌绝活 | <b>★</b> 我方招牌绝活）</span>`;

    // 底部主按钮渲染
    let actionBtnHtml = '';
    if (this.board.phase === 'DRAFTING' && turn) {
      if (this.isTurnHuman(turn)) {
        const ready = this.board.pendingSelections.length === turn.slots.length;
        const btnCls = turn.type === 'BAN' ? (ready ? 'is-ban-ready' : '') : ready ? 'is-pick-ready' : '';
        const btnText =
          turn.type === 'BAN'
            ? `禁用英雄 (${this.board.pendingSelections.length}/${turn.slots.length})`
            : `锁定英雄 (${this.board.pendingSelections.length}/${turn.slots.length})`;
        actionBtnHtml = `<button id="mc-commit-btn" class="mc-lock-btn ${btnCls}" ${ready ? '' : 'disabled'}>${btnText}</button>`;
      } else {
        actionBtnHtml = `<button class="mc-lock-btn" disabled>${this.aiBusy ? '🤖 对手思考落子中...' : '等待对手行动'}</button>`;
      }
    } else if (this.board.phase === 'SWAP') {
      actionBtnHtml = this.finishSwapMarkup();
    } else {
      actionBtnHtml = `<button id="mc-open-export-btn" class="mc-lock-btn is-gold-cta">📜 查看 / 复制 BP 指令</button>`;
    }

    // 全量渲染会销毁滚动容器；切换底部技能或符文时保持用户的位置。
    const oldPrep = isPrepPhase && this.overlayEl.querySelector?.('[data-prep-workbench]');
    const scrollTop = oldPrep?.scrollTop || 0;
    const focused = globalThis.document?.activeElement;
    const focusKey = oldPrep && !this.activeModal && oldPrep.contains?.(focused)
      ? Object.entries(focused.dataset) : [];
    this.overlayEl.innerHTML = `
      <div class="mc-client-shell ${this.isNativeCleanMode?.() ? 'is-native-clean' : ''} ${this.isMobileBpMode?.() ? 'is-mobile-bp' : ''}">
        <!-- 顶部赛事状态与双方 Ban 位 -->
        <header class="mc-top-bar">
          <div class="mc-team-header mc-blue">
            <div class="mc-team-title-row">
              ${renderTeamLogo(this.board.blueTeam, { date: stage.currentDate, size: 26 })}
              <span class="mc-team-badge">${escapeHtml(this.board.blueTeam.team_tag)} · 蓝色方${this.sideSeatLabel('BLUE')}</span>
              <span class="mc-coach-tag">教练: ${escapeHtml(this.board.blueTeam.coach_name)}</span>
            </div>
            <div class="mc-ban-row">${renderBanSlots('BLUE')}</div>
          </div>

          <div class="mc-center-status">
            <div class="mc-stage-pill" ${this.pureStage ? '' : 'id="mc-btn-open-setup" title="点击切换时间线版本、对阵战队与线上API"'}>
              📅 ${stage.currentDate ? `${escapeHtml(stage.currentDate)} · ` : ''}${escapeHtml(stage.stage_name)} · Patch ${escapeHtml(stage.patch)} · ${stage.draft_rule === '6ban' ? '6-Ban' : '10-Ban'}
            </div>
            <div class="mc-phase-headline">${escapeHtml(phaseHeadline)}</div>
            <div class="mc-turn-bar"><div class="mc-turn-bar-fill ${barColorClass}"></div></div>
            <div class="mc-top-tools">
              ${this.pureStage ? `<button class="mc-tool-btn" id="mc-back-to-hub">↩ 返回大厅</button>${this.stageControlMarkup()}<button class="mc-tool-btn" id="mc-stage-hide">✕ 收起</button>` : `
              <button class="mc-tool-btn" id="mc-tool-setup">⚙️ 对局摆盘 & 线上API</button>
              <button class="mc-tool-btn" id="mc-tool-scout">📖 双方教练&英雄池词条</button>
              <button class="mc-tool-btn" id="mc-tool-restart">🔄 重开本局</button>
              ${this.board.phase === 'COMPLETE' ? `<button class="mc-tool-btn" id="mc-tool-export">📜 导出正文指令</button>` : ''}
              <button class="mc-tool-btn" id="mc-tool-close">✕ 收起</button>`}
            </div>
          </div>

          <div class="mc-team-header mc-red">
            <div class="mc-team-title-row">
              <span class="mc-coach-tag">教练: ${escapeHtml(this.board.redTeam.coach_name)}</span>
              <span class="mc-team-badge">${escapeHtml(this.board.redTeam.team_tag)} · 红色方${this.sideSeatLabel('RED')}</span>
              ${renderTeamLogo(this.board.redTeam, { date: stage.currentDate, size: 26 })}
            </div>
            <div class="mc-ban-row">${renderBanSlots('RED')}</div>
          </div>
        </header>

        ${
          this.aiError
            ? `<div class="mc-error-strip">
                <span>⚠️ 对手提示：${escapeHtml(this.aiError)}</span>
                <div style="display:flex;gap:8px;flex-shrink:0;">
                  <button class="mc-tool-btn" id="mc-retry-ai">重试</button>
                  <button class="mc-tool-btn" id="mc-fallback-ai">本手改用战术兜底落子</button>
                  ${this.pureStage ? '' : '<button class="mc-tool-btn" id="mc-err-open-api">配置对手</button>'}
                </div>
              </div>`
            : this.isWaitingForCoach()
              ? `<div class="mc-error-strip" id="mc-session-wait">
                   <span role="status">🐉 ${escapeHtml(this.coachWaitingMessage())}</span>
                   <button class="mc-tool-btn" id="mc-fallback-ai">跳过等待 · 本手由本机代下</button>
                 </div>`
              : ''
        }

        <!-- 主体三栏棋盘 -->
        <div class="mc-board-body">
          <aside class="mc-side-column mc-blue-col">${renderSideSlots('BLUE')}${this.coachReasoningMarkup('BLUE')}</aside>

          <main class="mc-center-picker">
            ${
              isPrepPhase
                ? this.renderPrepWorkbenchHtml()
                : `
                  <div class="mc-landmark-banner">📌 <b>版本生态锚点：</b>${escapeHtml(stage.landmark_notes)}</div>

                  <div class="mc-filter-bar">
                    <div class="mc-role-tabs">
                      ${['ALL', ...ROLES]
                        .map(
                          (r) =>
                            `<button class="mc-filter-chip ${this.filterRole === r ? 'is-active' : ''}" data-role="${r}">
                              ${r === 'ALL' ? '全部位置' : ROLE_LABELS_CN[r]}
                            </button>`
                        )
                        .join('')}
                    </div>

                    <div class="mc-tag-filters">
                      <button class="mc-filter-chip ${this.filterTag === 'ALL' ? 'is-active' : ''}" data-tag="ALL">全英雄 (${this.board.stagePool.availableCount})</button>
                      <button class="mc-filter-chip ${this.filterTag === 'META' ? 'is-active' : ''}" data-tag="META">版本 T0/T1</button>
                      <button class="mc-filter-chip ${this.filterTag === 'ENEMY_SIG' ? 'is-active' : ''}" data-tag="ENEMY_SIG">⚠️对手绝活</button>
                      <button class="mc-filter-chip ${this.filterTag === 'MY_SIG' ? 'is-active' : ''}" data-tag="MY_SIG">★我方绝活</button>
                    </div>

                    <input id="mc-search-box" class="mc-search-input" type="text" placeholder="搜索英雄 / 外号 (如: 滑板鞋)..." value="${escapeHtml(this.searchQuery)}" />
                  </div>

                  <div class="mc-champ-grid">${this.renderHeroGridHtml()}</div>
                `
            }
          </main>

          <aside class="mc-side-column mc-red-col">${renderSideSlots('RED')}${this.coachReasoningMarkup('RED')}</aside>
        </div>

        <!-- 底部操作台 -->
        <footer class="mc-bottom-bar">
          <div class="mc-champ-inspector">${inspectorHtml}</div>
          ${
            this.isTurnHuman(turn)
              ? `<input id="mc-turn-note" class="mc-note-input" type="text" placeholder="可选：备注本手意图（如：摇摆骗对面二轮Ban）" value="${escapeHtml(this.board.pendingNote)}" />`
              : ''
          }
          ${actionBtnHtml}
        </footer>

        ${this.renderSubmodal()}
      </div>
      ${this.stageToolsPanelMarkup()}
    `;

    this.bindEvents();
    if (this.activeModal) {
      const dialog = this.overlayEl?.querySelector?.('.mc-submodal [role="dialog"]')
        || this.overlayEl?.querySelector?.('.mc-submodal-card');
      if (this._renderedModalName !== this.activeModal) {
        this._renderedModalName = this.activeModal;
        focusDialogInitial(dialog);
      }
    } else {
      this._renderedModalName = null;
      if (this._pendingFocusRestore) {
        const trigger = this._pendingFocusRestore;
        this._pendingFocusRestore = null;
        restoreDialogFocus(trigger, this.overlayEl);
      }
    }
    if (oldPrep) {
      const prep = this.overlayEl.querySelector('[data-prep-workbench]');
      if (prep) {
        prep.scrollTop = scrollTop;
        if (focusKey.length) {
          const next = [...prep.querySelectorAll('button, select')].find(control =>
            focusKey.every(([key, value]) => control.dataset[key] === value));
          next?.focus({ preventScroll: true });
        }
      }
    }
  }

  openSubmodal(modalName, fallbackTriggerSelector = '') {
    if (!this.activeModal) this._lastDialogTrigger = captureDialogTrigger(fallbackTriggerSelector);
    this.activeModal = modalName;
    this.render();
  }

  closeSubmodal({ runOpponent = false } = {}) {
    this.abortModelRequest();
    this.setupDraft = null;
    this.activeModal = null;
    this._pendingFocusRestore = this._lastDialogTrigger;
    this._lastDialogTrigger = null;
    this.render();
    if (runOpponent) this.maybeRunOpponentTurn();
  }

  openSetup(fallbackTriggerSelector = '#mc-tool-setup') {
    if (!this.activeModal) this._lastDialogTrigger = captureDialogTrigger(fallbackTriggerSelector);
    this.setupDraft = deepClone(this.config);
    this.activeModal = 'SETUP';
    this.render();
  }

  setupStage(stageId) {
    return this.timelineStages.find((stage) => stage.id === stageId) || this.timelineStages[0];
  }

  renderPresetOptions(stage, showCrossEra) {
    const groups = groupWorldbookPresets(this.worldbookPresets, stage, showCrossEra);
    return `<option value="">${groups.length ? '— 载入战队预设 —' : '— 此赛段暂无预设 —'}</option>` +
      groups.map(({ label, presets }) => `<optgroup label="${escapeHtml(label)}">${presets.map((p) =>
        `<option value="${escapeHtml(p.preset_id)}">[${escapeHtml(p.season)}] ${escapeHtml(p.team_name)}</option>`,
      ).join('')}</optgroup>`).join('');
  }

  setupPresetWarnings(stage, draft, showCrossEra) {
    return ['blueTeam', 'redTeam'].map((side, i) => {
      const team = draft[side];
      const preset = this.worldbookPresets.find((p) => p.preset_id === team.preset_id) || team;
      if (!preset.season || isPresetAvailable(preset, stage)) return '';
      return `${i === 0 ? '蓝方' : '红方'} ${team.team_tag} 的阵容档案不属于此赛段。` +
        (showCrossEra ? '已开启跨时代摆盘；英雄仍受当前版本限制。' : '请选择当前赛段的预设，或开启跨时代摆盘。');
    });
  }

  // ==================== 二级弹窗渲染（摆盘&API、球探词条、导出正文指令） ====================
  renderSubmodal() {
    if (!this.activeModal) return '';

    if (this.activeModal === 'SCOUTING') {
      return `
        <div class="mc-submodal">
          <div class="mc-submodal-card" role="dialog" aria-modal="true" aria-labelledby="mc-modal-scouting-title">
            <div class="mc-submodal-head">
              <span id="mc-modal-scouting-title">📖 赛前球探情报册（世界书格式词条 · 线上 AI 对手同步读取）</span>
              <button class="mc-tool-btn" data-close-modal="1">✕ 关闭</button>
            </div>
            <div class="mc-submodal-body">
              <div class="mc-grid-2">
                ${['BLUE', 'RED']
                  .map((side) => {
                    const t = side === 'BLUE' ? this.board.blueTeam : this.board.redTeam;
                    return `
                      <div class="mc-field-box">
                        <label>${side === 'BLUE' ? '🟦 蓝色方' : '🟥 红色方'}：${escapeHtml(t.team_name)}（教练：${escapeHtml(t.coach_name)}）</label>
                        <div style="font-size:12px;color:#cbd5e1;white-space:pre-wrap;line-height:1.6;">${escapeHtml(getStageWorldbook(this.board.stagePool, t.worldbook_entry))}</div>
                        <hr style="border-color:rgba(200,170,110,0.2);width:100%;" />
                        <div style="font-size:11.5px;color:var(--mc-gold-main);">
                          ${ROLES.map((r) => {
                            const p = t.players[r];
                            const sigCn = getStageSignatures(this.board.stagePool, p.signatures).map((id) => this.championsDict[id]?.name_cn || id).join(' / ');
                            return `<div><b>${ROLE_LABELS_CN[r]} ${escapeHtml(p.ign)} (${p.ovr})</b>：${escapeHtml(sigCn || '均衡英雄池')}</div>`;
                          }).join('')}
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>
            <div class="mc-submodal-foot">
              <button class="mc-tool-btn" id="mc-scout-to-edit">✏️ 去修改队伍/词条</button>
              <button class="mc-lock-btn is-pick-ready" data-close-modal="1">返回 BP 棋盘</button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'EXPORT') {
      const isCommentaryStep = this.exportStep === 'COMMENTARY';
      const directiveText = this.getActiveExportText();
      const commentaryOptions = listCommentaryDeskOptions(this.board);
      const selectedCommentaryMode = commentaryOptions.some((opt) => opt.id === this.exportCommentaryMode)
        ? this.exportCommentaryMode
        : commentaryOptions[0]?.id || 'AUTO';
      const casterPrefs = this.getActiveCasterPreferences();
      const deskInfo = isCommentaryStep
        ? resolveCommentaryDesk(this.board, {
            commentaryMode: selectedCommentaryMode,
            commentaryVariant: this.exportCommentaryVariant,
            casterOverrides: casterPrefs.casterOverrides,
            preferredPairingId: casterPrefs.preferredPairingId,
            preferredCasterIds: casterPrefs.preferredCasterIds,
          })
        : null;
      const deskHasCustomOverride = Boolean(
        deskInfo && [...(deskInfo.primaryDesk || []), ...(deskInfo.intlDesk || [])].some((c) => c?.isOverridden),
      );
      const casterStatusBannerHtml = deskInfo
        ? `<div class="mc-export-caster-status">
            <div class="mc-export-caster-status-main">
              <span>🎙️ 当前生效席位：<strong>${escapeHtml(deskInfo.deskLabel)}</strong></span>
              ${deskInfo.usedPreferredDesk ? '<span class="mc-casters-star-pill">已应用偏好</span>' : ''}
              ${deskHasCustomOverride ? '<span class="mc-casters-custom-pill">已应用自定义人设</span>' : ''}
              ${!deskInfo.usedPreferredDesk && !deskHasCustomOverride ? '<span class="mc-casters-mini-tag">默认当期合法席位</span>' : ''}
            </div>
            ${this.onOpenCasterArchive ? '<button type="button" id="mc-export-open-casters" class="mc-tool-btn">🎙️ 打开解说档案</button>' : ''}
            ${deskInfo.preferredFallbackReason ? `<small class="mc-export-caster-fallback">⚠️ ${escapeHtml(deskInfo.preferredFallbackReason)}</small>` : ''}
          </div>`
        : '';

      const stepTabsHtml = `
        <div class="mc-export-steps" role="tablist" aria-label="BP 与开局前解说两段正文指令" style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap;">
          <button type="button" role="tab" class="mc-tool-btn ${!isCommentaryStep ? 'is-pick-ready' : ''}" data-export-step="BP" aria-selected="${!isCommentaryStep}">① BP 正文指令</button>
          <span style="color:var(--mc-gold-dim,#94a3b8);font-size:12px;">→</span>
          <button type="button" role="tab" class="mc-tool-btn ${isCommentaryStep ? 'is-pick-ready' : ''}" data-export-step="COMMENTARY" aria-selected="${isCommentaryStep}">② BP 后·开局前解说脚本（接在后面 · 可跳过）</button>
          ${this.exportCommentarySkipped ? '<span style="font-size:11.5px;color:#94a3b8;margin-left:auto;">已跳过解说脚本（点击上方②可随时重新打开）</span>' : ''}
        </div>
      `;

      const controlsHtml = !isCommentaryStep
        ? `
          <div class="mc-grid-2">
            <div class="mc-field-box">
              <label>正文收尾节点控制</label>
              <select id="mc-export-ending" class="mc-select">
                <option value="STOP_AT_HANDSHAKE" ${this.exportBpEndingMode === 'STOP_AT_HANDSHAKE' ? 'selected' : ''}>停在教练握手退场（方便下一轮接解说正文）</option>
                <option value="TRANSITION_TO_GAME_START" ${this.exportBpEndingMode === 'TRANSITION_TO_GAME_START' ? 'selected' : ''}>描写完 BP 全过程后顺势切入比赛开局</option>
              </select>
            </div>
            <div class="mc-field-box">
              <label for="mc-export-note">补充本局剧情情境备注（可选，如“BO5生死局2:2”）</label>
              <input id="mc-export-note" class="mc-input" type="text" placeholder="例如：S7鸟巢半决赛决胜局，全场山呼海啸..." value="${escapeHtml(this.exportBpNote)}" />
            </div>
          </div>

          <div class="mc-field-box">
            <label for="mc-export-view">正文叙事视角</label>
            <select id="mc-export-view" class="mc-select">
              ${[['MATCH', '对局指定视角'], ['AUDIENCE', '台下观众'], ['COMMENTARY', '赛事解说全知']].map(([id, label]) => `<option value="${id}" ${this.exportViewMode === id ? 'selected' : ''}>${label}</option>`).join('')}
            </select>
          </div>
        `
        : `
          <div class="mc-grid-2">
            <div class="mc-field-box">
              <label for="mc-export-commentary-mode">解说席编排（接在 BP 正文后独立发送）</label>
              <div style="display:flex;gap:8px;align-items:center;">
                <select id="mc-export-commentary-mode" class="mc-select" style="flex:1;">
                  ${commentaryOptions.map((opt) => `<option value="${escapeHtml(opt.id)}" ${selectedCommentaryMode === opt.id ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`).join('')}
                </select>
                <button type="button" id="mc-export-reroll-casters" class="mc-tool-btn" style="white-space:nowrap;">🎲 换一组当期解说搭档</button>
              </div>
            </div>
            <div class="mc-field-box">
              <label>解说点评收尾方式</label>
              <select id="mc-export-ending" class="mc-select">
                <option value="STOP_AT_HANDSHAKE" ${this.exportCommentaryEndingMode === 'STOP_AT_HANDSHAKE' ? 'selected' : ''}>解说席总结后留悬念收尾（不推进开局）</option>
                <option value="TRANSITION_TO_GAME_START" ${this.exportCommentaryEndingMode === 'TRANSITION_TO_GAME_START' ? 'selected' : ''}>解说席点评完顺势切入召唤师峡谷开局</option>
              </select>
            </div>
          </div>
          <div class="mc-field-box">
            <label for="mc-export-commentary-note">解说本段补充情境备注（可选，独立于 BP 备注）</label>
            <input id="mc-export-commentary-note" class="mc-input" type="text" placeholder="例如：先点出关键对位，再为决胜局埋下悬念..." value="${escapeHtml(this.exportCommentaryNote)}" />
            <small style="color:#94a3b8;font-size:11.5px;">当前第一步收尾：${this.exportBpEndingMode === 'TRANSITION_TO_GAME_START' ? '已切入开局。本段会自动承接，不会倒回握手' : '停在教练握手退场。本段会紧接握手退场' }。两段收尾设置相互独立，均可预览后修改。</small>
          </div>
          ${casterStatusBannerHtml}
        `;

      const footHtml = !isCommentaryStep
        ? `
          <small role="status" id="mc-export-copy-status">第一步：先复制粘贴 BP 正文指令到酒馆；发完后再点右侧生成解说脚本（或直接跳过）。</small>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <button type="button" class="mc-tool-btn" id="mc-export-skip-commentary">⏭️ 跳过解说</button>
            <button type="button" class="mc-tool-btn" id="mc-export-next-commentary">🎙️ 下一步：解说脚本 →</button>
            <button type="button" class="mc-lock-btn is-gold-cta" id="mc-copy-directive">📋 复制 BP 指令</button>
          </div>
        `
        : `
          <small role="status" id="mc-export-copy-status">第二步（可选）：接在上一轮 BP 正文之后粘贴发送给酒馆；不需要可直接跳过。</small>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <button type="button" class="mc-tool-btn" id="mc-export-back-bp">← 返回 BP 正文</button>
            <button type="button" class="mc-tool-btn" id="mc-export-skip-commentary">⏭️ 跳过解说</button>
            <button type="button" class="mc-lock-btn is-gold-cta" id="mc-copy-directive">📋 复制解说脚本</button>
          </div>
        `;

      return `
        <div class="mc-submodal">
          <div class="mc-submodal-card" role="dialog" aria-modal="true" aria-labelledby="mc-modal-export-title">
            <div class="mc-submodal-head">
              <span id="mc-modal-export-title">${isCommentaryStep ? '🎙️ 第二步：BP 后·开局前解说席点评正文脚本（接在 BP 正文后 · 可跳过）' : '📜 第一步：生成酒馆角色卡「赛场 BP 画面正文描写指令」'}</span>
              <button class="mc-tool-btn" data-close-modal="1">✕ 返回棋盘</button>
            </div>
            <div class="mc-submodal-body">
              ${stepTabsHtml}
              ${controlsHtml}
              <div class="mc-field-box">
                <label for="mc-directive-preview">${isCommentaryStep ? '解说正文脚本预览（独立接在 BP 正文后发送，复制前可编辑）' : 'BP 正文指令预览（复制前可编辑）'}</label>
                <textarea id="mc-directive-preview" class="mc-textarea" style="min-height:290px;">\n${escapeHtml(directiveText)}</textarea>
              </div>
            </div>
            <div class="mc-submodal-foot">
              ${footHtml}
            </div>
          </div>
        </div>
      `;
    }

    return renderLegacySetup.call(this);
  }

  // ==================== DOM 事件绑定 ====================
  bindEvents() {
    const root = this.overlayEl;
    if (!root) return;

    root.querySelector('#mc-tool-close')?.addEventListener('click', () => this.close());
    root.querySelector('#mc-tool-restart')?.addEventListener('click', () => this.initNewGame(true));
    root.querySelector('#mc-tool-setup')?.addEventListener('click', () => this.openSetup('#mc-tool-setup'));
    root.querySelector('#mc-btn-open-setup')?.addEventListener('click', () => this.openSetup('#mc-btn-open-setup'));
    root.querySelector('#mc-tool-scout')?.addEventListener('click', () => this.openSubmodal('SCOUTING', '#mc-tool-scout'));
    root.querySelector('#mc-tool-export')?.addEventListener('click', () => this.openSubmodal('EXPORT', '#mc-tool-export'));

    // AI 异常恢复按钮
    root.querySelector('#mc-retry-ai')?.addEventListener('click', () => {
      if (this.board.phase === 'SWAP') { this.aiError = ''; this.runOpponentSwapResolution(this.matchEpoch); }
      else this.maybeRunOpponentTurn();
    });
    root.querySelector('#mc-fallback-ai')?.addEventListener('click', () => this.executeEmergencyFallbackTurn());
    root.querySelector('#mc-err-open-api')?.addEventListener('click', () => this.openSetup('#mc-err-open-api'));

    // 筛选与搜索
    root.querySelectorAll('[data-role]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.filterRole = btn.dataset.role;
        this.render();
      });
    });
    root.querySelectorAll('[data-tag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.filterTag = btn.dataset.tag;
        this.render();
      });
    });
    const searchInput = root.querySelector('#mc-search-box');
    if (searchInput) {
      bindCommittedSearch(searchInput, (value) => { this.searchQuery = value; this.refreshHeroGrid(); });
      searchInput.addEventListener('compositionstart', () => { this.searchComposing = true; });
      searchInput.addEventListener('compositionend', () => {
        this.searchComposing = false;
        if (this.pendingCoachRender) queueMicrotask(() => this.pendingCoachRender && this.renderCoachUpdate());
      });
    }
    root.querySelector('.mc-champ-grid')?.addEventListener('click', (event) => {
      const tile = event.target.closest('.mc-champ-tile:not(:disabled)');
      if (!tile) return;
      const restoreFocus = document.activeElement === tile;
      const championId = tile.dataset.champId;
      this.handleTileClick(championId);
      if (!restoreFocus) return;
      const buttons = root.querySelectorAll('.mc-champ-tile:not(:disabled)');
      [...buttons].find((button) => button.dataset.champId === championId)?.focus({ preventScroll: true });
    });

    // 本手意图备注与锁定按钮
    root.querySelector('#mc-turn-note')?.addEventListener('input', (e) => {
      this.board.pendingNote = e.target.value;
    });
    root.querySelector('#mc-commit-btn')?.addEventListener('click', () => this.handleUserCommit());

    // 分路互换与终局确认
    root.querySelectorAll('[data-swap-idx]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleSwapClick(Number(btn.dataset.swapIdx), btn.dataset.swapSide));
    });
    root.querySelector('#mc-finish-swap-btn')?.addEventListener('click', () => this.handleFinishAndOpenExport());
    root.querySelector('#mc-open-export-btn')?.addEventListener('click', () => this.openSubmodal('EXPORT', '#mc-open-export-btn'));

    // 赛前整备台事件绑定（全量可选链防御 DOM 桩）
    bindKeystonePreview(root);
    root.querySelectorAll?.('[data-prep-side]').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePrepSideSwitch(btn.dataset.prepSide));
    });
    root.querySelectorAll?.('[data-prep-slot]').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePrepSlotSelect(Number(btn.dataset.prepSlot)));
    });
    root.querySelectorAll?.('[data-prep-spell-slot]').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePrepSpellKeySelect(btn.dataset.prepSpellSlot));
    });
    root.querySelectorAll?.('[data-prep-swap-df]').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePrepSwapDf());
    });
    root.querySelectorAll?.('[data-prep-spell-pick]').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePrepSpellPick(btn.dataset.prepSpellPick));
    });
    root.querySelectorAll?.('[data-prep-primary-tree]').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePrepPrimaryTree(btn.dataset.prepPrimaryTree));
    });
    root.querySelectorAll?.('[data-prep-keystone]').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePrepKeystone(btn.dataset.prepKeystone));
    });
    root.querySelectorAll?.('[data-prep-secondary-tree]').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePrepSecondaryTree(btn.dataset.prepSecondaryTree));
    });
    root.querySelectorAll?.('[data-prep-primary-minor]').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePrepPrimaryMinor(Number(btn.dataset.row), btn.dataset.runeId));
    });
    root.querySelectorAll?.('[data-prep-secondary-minor]').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePrepSecondaryMinor(Number(btn.dataset.row), btn.dataset.runeId));
    });
    root.querySelectorAll?.('[data-prep-stat-shard]').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePrepStatShard(Number(btn.dataset.shardRow), btn.dataset.shardId));
    });
    root.querySelector?.('[data-prep-rune-page]')?.addEventListener('change', (e) => {
      this.handlePrepRunePage(e.target.value);
    });
    root.querySelectorAll?.('[data-prep-reset-slot]').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePrepResetSlot(Number(btn.dataset.prepResetSlot)));
    });

    // 二级弹窗通用关闭与键盘焦点陷阱
    root.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeSubmodal({ runOpponent: true }));
    });
    const submodal = root.querySelector?.('.mc-submodal');
    if (this.activeModal && submodal) {
      const dialog = submodal.querySelector?.('[role="dialog"]') || submodal;
      submodal.addEventListener?.('keydown', (event) => {
        if (event.key === 'Escape' && !event.isComposing) {
          event.preventDefault?.();
          event.stopPropagation?.();
          this.closeSubmodal({ runOpponent: true });
          return;
        }
        trapDialogTabKey(event, dialog);
      });
    }

    root.querySelector('#mc-scout-to-edit')?.addEventListener('click', () => this.openSetup());

    // EXPORT 弹窗事件（两步接续：BP 正文指令 → 可选 BP 后、开局前解说脚本，支持一键跳过）
    const confirmOverwriteActiveDraft = () => {
      const currentDraft = this.exportStep === 'COMMENTARY' ? this.exportCommentaryDraft : this.exportDirectiveDraft;
      return currentDraft == null
        || globalThis.confirm?.('你已手动编辑过当前指令文本，切换选项将重新生成并覆盖修改，是否继续？') === true;
    };
    root.querySelectorAll('[data-export-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextStep = btn.dataset.exportStep === 'COMMENTARY' ? 'COMMENTARY' : 'BP';
        if (nextStep === this.exportStep) return;
        this.exportStep = nextStep;
        if (nextStep === 'COMMENTARY') this.exportCommentarySkipped = false;
        this.render();
      });
    });
    root.querySelector('#mc-export-next-commentary')?.addEventListener('click', () => {
      this.exportStep = 'COMMENTARY';
      this.exportCommentarySkipped = false;
      this.render();
    });
    root.querySelector('#mc-export-back-bp')?.addEventListener('click', () => {
      this.exportStep = 'BP';
      this.render();
    });
    root.querySelector('#mc-export-skip-commentary')?.addEventListener('click', () => {
      this.exportCommentarySkipped = true;
      this.exportStep = 'BP';
      this.closeSubmodal();
    });
    root.querySelector('#mc-export-ending')?.addEventListener('change', (e) => {
      const previous = this.exportEndingMode;
      const next = e.target.value;
      if (next === previous) return;
      if (this.exportStep === 'BP' && this.exportCommentaryDraft != null) {
        // 第一步的收尾模式直接决定第二步的承接语；旧解说草稿不能继续保留不一致的握手/开局描述。
        const hasBpDraft = this.exportDirectiveDraft != null;
        const message = hasBpDraft
          ? '修改 BP 收尾模式会覆盖已手动编辑的 BP 正文和第二步解说草稿，是否继续？'
          : '修改 BP 收尾模式会让已手动编辑的第二步解说草稿失效，是否继续？';
        if (globalThis.confirm?.(message) !== true) { e.target.value = previous; return; }
        this.exportBpEndingMode = next;
        this.exportDirectiveDraft = null;
        this.exportCommentaryDraft = null;
        this.render();
        return;
      }
      if (!confirmOverwriteActiveDraft()) { e.target.value = previous; return; }
      if (this.exportStep === 'COMMENTARY') {
        this.exportCommentaryEndingMode = next;
        this.exportCommentaryDraft = null;
      } else {
        this.exportBpEndingMode = next;
        this.exportDirectiveDraft = null;
      }
      this.render();
    });
    root.querySelector('#mc-export-view')?.addEventListener('change', (event) => {
      if (!confirmOverwriteActiveDraft()) { event.target.value = this.exportViewMode; return; }
      this.exportViewMode = event.target.value;
      this.exportDirectiveDraft = null;
      this.render();
    });
    root.querySelector('#mc-export-commentary-mode')?.addEventListener('change', (event) => {
      if (!confirmOverwriteActiveDraft()) { event.target.value = this.exportCommentaryMode; return; }
      this.exportCommentaryMode = event.target.value;
      this.exportCommentaryDraft = null;
      this.render();
    });
    root.querySelector('#mc-export-reroll-casters')?.addEventListener('click', () => {
      if (!confirmOverwriteActiveDraft()) return;
      this.exportCommentaryVariant = (Number(this.exportCommentaryVariant) || 0) + 1;
      this.exportCommentaryDraft = null;
      this.render();
    });
    root.querySelector('#mc-export-open-casters')?.addEventListener('click', () => {
      if (!confirmOverwriteActiveDraft()) return;
      // 解说偏好可能改变当前席位；关闭弹窗后如再返回，必须按新偏好重新生成解说草稿。
      this.exportCommentaryDraft = null;
      this.activeModal = null;
      if (this.pureStage) this.hide?.();
      else this.close?.();
      this.onOpenCasterArchive?.();
    });
    root.querySelector('#mc-export-note')?.addEventListener('input', (e) => {
      this.exportBpNote = e.target.value;
      const preview = root.querySelector('#mc-directive-preview');
      if (preview && this.exportStep === 'BP' && this.exportDirectiveDraft == null) {
        preview.value = this.getCurrentDirectiveText();
      }
    });
    root.querySelector('#mc-export-commentary-note')?.addEventListener('input', (e) => {
      this.exportCommentaryNote = e.target.value;
      const preview = root.querySelector('#mc-directive-preview');
      if (preview && this.exportStep === 'COMMENTARY' && this.exportCommentaryDraft == null) {
        preview.value = this.getCurrentCommentaryDirectiveText();
      }
    });
    root.querySelector('#mc-directive-preview')?.addEventListener('input', (e) => {
      if (this.exportStep === 'COMMENTARY') this.exportCommentaryDraft = e.target.value;
      else this.exportDirectiveDraft = e.target.value;
    });
    root.querySelector('#mc-copy-directive')?.addEventListener('click', async () => {
      const preview = root.querySelector('#mc-directive-preview');
      const status = root.querySelector('#mc-export-copy-status');
      const copied = await copyText(this.getActiveExportText());
      if (!copied) preview?.select();
      if (status) {
        status.textContent = copied
          ? (this.exportStep === 'COMMENTARY'
              ? '已复制解说脚本，请接在上一轮 BP 正文后手动粘贴。'
              : '已复制，请手动粘贴。')
          : '自动复制失败，已选中文本，请手动复制。';
      }
    });

    bindLegacySetup.call(this, root);
  }
}
