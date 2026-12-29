import { ROLES, ROLE_LABELS_CN, resolveMatchPerspective } from '../engine/bp_board_state.js';
import { normalizeCasterPreferences } from '../engine/caster_data.js';
import { buildPreMatchDirective } from '../engine/directive_builder.js';
import { getStageSignatures } from '../engine/stage_team_profile.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { isPresetAvailable } from '../engine/worldbook_presets.js';
import { createCalendarMaster, DATE_MIN, DATE_MAX, DEFAULT_DATE, isCalendarDate } from '../engine/calendar_master.js';
import { calibrateTimelineOnDateChange, normalizeTeamProfile, resolveEffectiveTeam, syncSeatedTeams, validateCareerDateAdvance } from '../engine/roster_manager.js';
import {
  apiPresetKeyId,
  captureDialogTrigger,
  copyText,
  createApiKeyStore,
  escapeHtml as esc,
  focusDialogInitial,
  restoreDialogFocus,
  trapDialogTabKey,
  withoutApiKeys,
} from './client_util.js';
import { DEFAULT_ENABLED_ANTHEMS, DEFAULT_ENABLED_BP_BGM, dispose as disposeSoundEngine, playRandomMatchDayAnthem, setGlobalSoundEnabled, stopAnthem, stopBpBgm, subscribeAudioState } from './bp_sound.js';
import { renderTeamLogo } from './team_logo.js';
import { bracketIssue, CalendarTab, isBracketTarget, normalizeCalendarDisplayFilters, seriesStartingScore } from './tab_calendar_draw.js';
import { isCareerLockedMatch, matchPairKey, resolveScheduledMatch, resultForMatch, scheduledMatchKey, teamTagKey } from '../engine/tournament_draw_scripts.js';
import { TeamsTab } from './tab_lpl_teams.js';
import { CONTROLLER_LABELS, SettingsTab, launchIssues } from './tab_settings_launch.js';
import { PureBPStage } from './pure_bp_stage.js';
import { createHubStorage, readHubPreferences } from './hub_storage.js';
import { TacticalBoard, clampFloatingPosition } from './tactical_board.js';
import { buildTacticalContextSnapshot } from '../engine/tactical_board_client.js';

const LOL_LAUNCHER_ICON_URL = new URL('../assets/lol_launcher_icon.png', import.meta.url).href;
const LAUNCHER_DRAG_THRESHOLD_PX = 5;
const LAUNCHER_DEFAULT_SIZE = 54;
const LAUNCHER_CLICK_DEBOUNCE_MS = 220;

const V2 = 'st_miccheck_v2_config';
const V3 = 'st_miccheck_v3_config';
const TABS = { calendar: '赛事中心', teams: '相关人员', settings: '对局设置' };
const clone = (value) => structuredClone(value);
const key = (side) => side === 'BLUE' ? 'blueTeam' : 'redTeam';
const sameSelectedTeam = (left, right) => {
  if (!left || !right) return false;
  const leftPreset = String(left.preset_id || '').toLowerCase();
  const rightPreset = String(right.preset_id || '').toLowerCase();
  if (leftPreset && rightPreset) return leftPreset === rightPreset;
  const leftTag = teamTagKey(left.team_tag);
  return Boolean(leftTag) && leftTag === teamTagKey(right.team_tag);
};
function readSanitized(storage, name) {
  let parsed;
  try { parsed = JSON.parse(storage?.getItem(name) || 'null'); } catch { return null; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const safe = withoutApiKeys(parsed);
  if (JSON.stringify(parsed) !== JSON.stringify(safe)) {
    try { storage.setItem(name, JSON.stringify(safe)); } catch { /* still don't reuse old secrets */ }
  }
  return safe;
}

export function makeHubConfig(options, storage, apiKeyStore = createApiKeyStore(storage)) {
  const { timelineStages, worldbookPresets, sessionOpponentAvailable, startSessionOpponent } = options;
  const v2 = readSanitized(storage, V2);
  const legacy = readSanitized(storage, V3) ?? v2 ?? {};
  const preferences = readHubPreferences(storage);
  const saved = { ...legacy, ...preferences };
  if (preferences.controllers) saved.controllers = { ...legacy.controllers, ...preferences.controllers };
  if (preferences.povConfig) saved.povConfig = { ...legacy.povConfig, ...preferences.povConfig };
  if (preferences.apiChannels) {
    saved.apiChannels = {
      A: { ...(legacy.apiChannels?.A ?? legacy.api), ...preferences.apiChannels.A },
      B: { ...legacy.apiChannels?.B, ...preferences.apiChannels.B },
    };
  }
  const handSide = saved.userSide === 'BLUE' ? 'BLUE' : 'RED';
  const legacyControllers = { BLUE: handSide === 'BLUE' ? 'HUMAN' : 'LOCAL_SMART', RED: handSide === 'RED' ? 'HUMAN' : 'LOCAL_SMART' };
  const migrate = { openai_compat: 'OPENAI_A', sillytavern: 'SILLYTAVERN', session_bridge: 'SESSION_BRIDGE', local_smart: 'LOCAL_SMART' };
  const legacySide = handSide === 'BLUE' ? 'RED' : 'BLUE';
  if (saved.api?.mode) legacyControllers[legacySide] = migrate[saved.api.mode] ?? 'LOCAL_SMART';
  const controllers = { ...(saved.controllers || legacyControllers) };
  for (const side of ['BLUE', 'RED']) {
    if (!Object.hasOwn(CONTROLLER_LABELS, controllers[side]) || (!sessionOpponentAvailable && controllers[side] === 'SESSION_BRIDGE')) controllers[side] = 'LOCAL_SMART';
  }
  if (sessionOpponentAvailable && startSessionOpponent) {
    controllers.BLUE = 'SESSION_BRIDGE'; controllers.RED = 'HUMAN';
  }
  const profile = (presetId, fallback) => clone(worldbookPresets.find((p) => p.preset_id === presetId) ?? worldbookPresets[fallback]);
  const apiPresets = Array.isArray(saved.apiPresets)
    ? saved.apiPresets
        .filter((item) => item && typeof item === 'object' && typeof item.id === 'string' && item.id.trim() && typeof item.name === 'string' && item.name.trim() && typeof item.baseUrl === 'string' && item.baseUrl.trim())
        .map((item) => ({
          id: item.id.trim(),
          name: item.name.trim().slice(0, 48),
          baseUrl: item.baseUrl.trim(),
          model: typeof item.model === 'string' && item.model.trim() ? item.model.trim() : 'gpt-4o-mini',
          temperature: Number.isFinite(Number(item.temperature)) ? Math.max(0, Math.min(2, Number(item.temperature))) : 0.6,
        }))
        .slice(0, 24)
    : [];
  const activeApiPresetIds = {
    A: typeof saved.activeApiPresetIds?.A === 'string' && apiPresets.some((p) => p.id === saved.activeApiPresetIds.A) ? saved.activeApiPresetIds.A : '',
    B: typeof saved.activeApiPresetIds?.B === 'string' && apiPresets.some((p) => p.id === saved.activeApiPresetIds.B) ? saved.activeApiPresetIds.B : '',
  };
  const channel = (id, value) => {
    const baseUrl = typeof value?.baseUrl === 'string' ? value.baseUrl : 'https://api.openai.com/v1';
    const presetId = apiPresetKeyId(apiPresets.find((p) => p.id === activeApiPresetIds[id]), baseUrl);
    const apiKey = presetId ? apiKeyStore.loadPreset?.(presetId, baseUrl) || '' : apiKeyStore.load(id, baseUrl);
    return { baseUrl, apiKey, model: value?.model || 'gpt-4o-mini', temperature: value?.temperature ?? 0.6 };
  };
  const rawTbApi = saved.tacticalBoardApi && typeof saved.tacticalBoardApi === 'object' ? saved.tacticalBoardApi : {};
  const rawTbTemp = Number(rawTbApi.temperature);
  const tacticalBoardApi = {
    channel: typeof rawTbApi.channel === 'string' && rawTbApi.channel.trim() ? rawTbApi.channel.trim() : 'AUTO',
    baseUrl: typeof rawTbApi.baseUrl === 'string' ? rawTbApi.baseUrl : '',
    model: typeof rawTbApi.model === 'string' ? rawTbApi.model : '',
    temperature: Number.isFinite(rawTbTemp) ? Math.max(0, Math.min(1.5, rawTbTemp)) : 0.5,
    systemPromptExtra: typeof rawTbApi.systemPromptExtra === 'string' ? rawTbApi.systemPromptExtra : '',
  };
  const calendar = options.calendar ?? createCalendarMaster(timelineStages, worldbookPresets, options.calendarData, options.championsDict);
  // 日历日期是唯一时间来源；旧存档的 stageId 只用来推算首次进入的日期。
  const currentDate = isCalendarDate(saved.currentDate) ? saved.currentDate : (calendar.dateForStage(saved.stageId) ?? DEFAULT_DATE);
  const stage = calendar.resolve(currentDate).stage;
  return {
    stageId: stage.id, currentDate, blueTeam: saved.blueTeam ?? profile('S7_SKT', 0), redTeam: saved.redTeam ?? profile('S7_RNG', 1),
    controllers, showCrossEraPresets: saved.showCrossEraPresets === true, enableChannelB: saved.enableChannelB === true,
    thinkingMode: saved.thinkingMode === 'strategic' ? 'strategic' : 'fast',
    apiChannels: { A: channel('A', saved.apiChannels?.A ?? saved.api), B: channel('B', saved.apiChannels?.B) },
    tacticalBoardApi,
    apiPresets,
    activeApiPresetIds,
    povConfig: {
      enabled: saved.povConfig?.enabled ?? true,
      side: saved.povConfig?.side === 'BLUE' ? 'BLUE' : saved.povConfig?.side === 'RED' ? 'RED' : handSide,
      role: ROLES.includes(saved.povConfig?.role) ? saved.povConfig.role : ROLES.includes(saved.povRole) ? saved.povRole : 'Mid',
    },
    seriesFormat: ['BO1', 'BO3', 'BO5'].includes(saved.seriesFormat) ? saved.seriesFormat : 'BO3',
    pace: [0, 500, 1200, 2500].includes(saved.pace) ? saved.pace : 1200,
    revealReasoning: saved.revealReasoning === true,
    soundEnabled: saved.soundEnabled !== false,
    bgmEnabled: saved.bgmEnabled !== false,
    enabledBpBgmIds: Array.isArray(saved.enabledBpBgmIds) ? saved.enabledBpBgmIds.filter((id) => DEFAULT_ENABLED_BP_BGM.includes(id)) : [...DEFAULT_ENABLED_BP_BGM],
    matchDayAnthemEnabled: saved.matchDayAnthemEnabled !== false,
    enabledAnthems: Array.isArray(saved.enabledAnthems) ? saved.enabledAnthems.filter((id) => DEFAULT_ENABLED_ANTHEMS.includes(id)) : [...DEFAULT_ENABLED_ANTHEMS],
    customAnthemUrls: saved.customAnthemUrls && typeof saved.customAnthemUrls === 'object' ? saved.customAnthemUrls : {},
    nativeCleanMode: saved.nativeCleanMode === true,
    mobileBpMode: saved.mobileBpMode === true,
    calendarDisplayFilters: normalizeCalendarDisplayFilters(saved.calendarDisplayFilters),
    casterPreferences: normalizeCasterPreferences(saved.casterPreferences),
    teamOverrides: saved.teamOverrides && typeof saved.teamOverrides === 'object' ? saved.teamOverrides : {},
    calendarDrawOverrides: saved.calendarDrawOverrides && typeof saved.calendarDrawOverrides === 'object' ? saved.calendarDrawOverrides : {},
    calendarDerivedDrawKeys: Array.isArray(saved.calendarDerivedDrawKeys) ? saved.calendarDerivedDrawKeys : [],
    calendarBracketBoards: saved.calendarBracketBoards && typeof saved.calendarBracketBoards === 'object' ? saved.calendarBracketBoards : {},
    calendarSeasonPlaces: saved.calendarSeasonPlaces && typeof saved.calendarSeasonPlaces === 'object' ? saved.calendarSeasonPlaces : {},
    calendarBracketWinners: saved.calendarBracketWinners && typeof saved.calendarBracketWinners === 'object' ? saved.calendarBracketWinners : {},
    // null denotes an older save whose original Worlds decisions may need recovery.
    calendarWorldsDecisions: saved.calendarWorldsDecisions && typeof saved.calendarWorldsDecisions === 'object'
      && !Array.isArray(saved.calendarWorldsDecisions) ? saved.calendarWorldsDecisions : null,
    matchResults: saved.matchResults && typeof saved.matchResults === 'object' ? saved.matchResults : {},
    calendarResetEpoch: Number.isSafeInteger(saved.calendarResetEpoch) && saved.calendarResetEpoch >= 0 ? saved.calendarResetEpoch : 0,
    customProtagonist: saved.customProtagonist && typeof saved.customProtagonist === 'object' ? saved.customProtagonist : null,
    timelineLock: saved.timelineLock && typeof saved.timelineLock === 'object' ? saved.timelineLock : null,
    careerMode: saved.careerMode && typeof saved.careerMode === 'object' ? saved.careerMode : null,
    rosterLedger: Array.isArray(saved.rosterLedger) ? saved.rosterLedger : [],
  };
}

export class AppShell {
  constructor(options) {
    const { championsDict, timelineStages, worldbookPresets, mountRoot = document.body, sessionOpponentAvailable = false } = options;
    this.champions = championsDict;
    this.timeline = timelineStages;
    this.presets = worldbookPresets;
    this.mountRoot = mountRoot;
    this.bridgeAvailable = sessionOpponentAvailable;
    try { this.storage = globalThis.localStorage; } catch { this.storage = null; }
    this.calendar = createCalendarMaster(timelineStages, worldbookPresets, options.calendarData, championsDict);
    const apiKeyStore = createApiKeyStore(this.storage);
    this.config = makeHubConfig({ ...options, calendar: this.calendar }, this.storage, apiKeyStore);
    setGlobalSoundEnabled(this.config.soundEnabled !== false);
    this.selection = this.calendar.resolve(this.config.currentDate);
    this.config.stageId = this.selection.stage.id;
    this.syncSeatProfilesToStage();
    this.tab = options.startSessionOpponent ? 'settings' : 'calendar';
    this.notice = options.startSessionOpponent && !this.bridgeAvailable ? '本机回合桥未启用；可改用本地模拟棋手。' : '';
    this.preMatch = null;
    this._lastPreMatchTrigger = null;
    this._pendingPreMatchFocusRestore = null;
    this._preMatchModalOpen = false;
    this.pendingCalendarLaunch = null;
    this.resetSeries = new WeakSet();
    this.tabs = {
      calendar: new CalendarTab({ timelineStages, worldbookPresets, lplSchedule: options.lplSchedule, history: options.tournamentHistory, displayFilters: this.config.calendarDisplayFilters }),
      teams: new TeamsTab(),
      settings: new SettingsTab(apiKeyStore),
    };
    this.tabs.calendar.hydrateState({
      seasonPlaces: this.config.calendarSeasonPlaces,
      bracketWinners: this.config.calendarBracketWinners,
      worldsDecisions: this.config.calendarWorldsDecisions,
    });
    this.reconcileCalendar();
    this.hubStorage = createHubStorage(this.storage, this.config);
    this.saveWarnings = { preferences: '', campaign: '' };
    const [year, month] = this.selection.currentDate.split('-').map(Number);
    this.tabs.calendar.viewYear = year;
    this.tabs.calendar.viewMonth = month;
    this.tabs.calendar.selectedDate = this.selection.currentDate;
    this.tabs.calendar.lastStageId = this.selection.stage.id;
    this.pure = new PureBPStage({
      ...options,
      mountRoot,
      onReturn: (targetTab = 'settings') => this.open(targetTab),
      getCasterPreferences: () => this.config.casterPreferences,
      onOpenCasterArchive: (casterId) => this.openCasterArchive(casterId),
      onToggleTacticalBoard: () => this.toggleTacticalBoard(),
      onVisibilityChange: () => this.syncTacticalBoardVisibility(),
      onMatchLifecycleChange: (event) => this.handleBpLifecycleChange(event),
      onTacticalContextChange: () => this.syncTacticalBoardContext(),
      onSeriesSideChange: (patch) => this.syncSeriesSideAssignments(patch),
      onSettingsChange: (patchObj) => {
        if (patchObj && typeof patchObj === 'object') {
          Object.assign(this.config, patchObj);
          if (Object.hasOwn(patchObj, 'soundEnabled')) setGlobalSoundEnabled(patchObj.soundEnabled !== false);
          this.persist({ preferencesOnly: true });
        }
      },
      onSeriesComplete: (series) => {
        if (!series?.matchId) return;
        if (this.resetSeries.has(series)) return { status: 'rejected', message: '日历已还原，旧对局不能写回赛果。' };
        const { status, message } = this.commitMatchResult(
          { id: series.matchId, blue: series.teams?.A?.team_tag, red: series.teams?.B?.team_tag, bracketRef: series.bracketRef },
          { winner: series.winnerTag, loser: series.loserTag, score: series.finalScore, source: 'PLAYED' },
        );
        return { status, message };
      },
    });
    // 战术板独立 API 密钥严格仅存会话内存，绝不写入 localStorage
    this.tacticalApiKey = '';
    this.tacticalBoard = new TacticalBoard({
      getContextSnapshot: (mode) => buildTacticalContextSnapshot(this, { boardMode: mode }),
      getApiState: () => ({
        apiChannels: this.config.apiChannels,
        enableChannelB: this.config.enableChannelB,
        tacticalApiConfig: {
          ...(this.config.tacticalBoardApi || {}),
          apiKey: this.tacticalApiKey,
        },
      }),
      onTacticalApiChange: (patch) => this.updateTacticalBoardApi(patch),
      applyLoadoutSuggestion: (proposal) => this.pure.applyTacticalLoadoutProposal(proposal),
      initialChannel: this.config.tacticalBoardApi?.channel || 'AUTO',
      storage: this.storage,
      defaultMountRoot: mountRoot,
    });
    this.tacticalBoard.pluginVisible = false;
    this.launcherBtn = null;
    this.launcherPos = null;
    this._launcherClickTimer = null;
    this._launcherDragState = null;
    this._launcherSuppressClickUntil = 0;
    this._launcherListenersAttached = false;
    this._onLauncherFullscreenChange = () => this.#syncLauncherHostContainer();
    this._onLauncherWindowResize = () => this.#clampLauncherPosition();
    this._onLauncherPointerMove = (e) => this.#handleLauncherPointerMove(e);
    this._onLauncherPointerUp = () => this.#handleLauncherPointerUp();
  }

  get board() { return this.pure.board; }
  get stage() { return this.selection.stage; }
  get profiles() { return this.selection.profiles(this.config.showCrossEraPresets); }

  /** 所有进入场上的阵容入口都经此处，按当前赛段解析招牌英雄池并尊重手动覆写。 */
  resolveSeatProfile(profile) {
    if (!profile) return profile;
    if (profile.preset_id) {
      return resolveEffectiveTeam(profile, this.config.teamOverrides, this.selection.stage?.id);
    }
    return normalizeTeamProfile(profile);
  }

  syncSeatProfilesToStage() {
    this.config.blueTeam = this.resolveSeatProfile(this.config.blueTeam);
    this.config.redTeam = this.resolveSeatProfile(this.config.redTeam);
  }
  get careerSchedule() { return this.tabs.calendar.lplSchedule; }

  get careerInspection() {
    const view = this.inspectedCareerDate;
    return this.config.careerMode?.enabled && view?.career === this.config.careerMode
      && view.from === this.selection.currentDate ? view.selection : null;
  }

  browseCalendarDate(date, stageId = null) {
    if (!this.config.careerMode?.enabled) return this.setDate(date, stageId);
    if (!isCalendarDate(date)) {
      this.notify(`请选择 ${DATE_MIN} 至 ${DATE_MAX} 的日期。`);
      return false;
    }
    if (date === this.selection.currentDate) this.inspectedCareerDate = null;
    else {
      try {
        this.inspectedCareerDate = { from: this.selection.currentDate, career: this.config.careerMode, selection: this.calendar.resolve(date) };
      } catch (error) {
        this.notify(error.message);
        return false;
      }
    }
    this.tabs.calendar.subTab = 'calendar';
    this.render();
    return true;
  }

  getCareerDateCheck(date) {
    return validateCareerDateAdvance({
      careerMode: this.config.careerMode,
      currentDate: this.config.currentDate,
      targetDate: date,
      schedule: this.careerSchedule,
      matchResults: this.config.matchResults,
      drawOverrides: this.config.calendarDrawOverrides,
    });
  }

  checkCareerDate(date) {
    const check = this.getCareerDateCheck(date);
    if (!check.ok) this.notify(check.message);
    return check.ok;
  }

  jumpToCareerInspection() {
    const preview = this.careerInspection;
    if (!preview) return false;
    // setDate reconciles and checks again: a result can change after the button was rendered.
    const moved = this.setDate(preview.currentDate);
    if (!moved) this.render();
    return moved;
  }

  canOpenCareerMatchDate(date) {
    if (!this.checkCareerDate(date)) return false;
    if (this.config.careerMode?.enabled && date !== this.config.currentDate) {
      this.notify('请先在日历点击「跳转到这天」，再开启该日比赛。');
      return false;
    }
    return true;
  }

  seatDateIssues(team, side) {
    const label = side === 'BLUE' ? '蓝方' : '红方';
    const canonical = team?.preset_id && this.presets.find((profile) => profile.preset_id === team.preset_id);
    const errors = [];
    if (team?.preset_id && (!canonical || !this.selection.available(canonical, this.config.showCrossEraPresets))) errors.push(`${label}阵容不适用于 ${this.selection.currentDate}，请重新选择或编辑自定义阵容。`);
    const ineligible = this.calendar.ineligiblePlayers(team, this.selection.currentDate);
    if (ineligible.length) errors.push(`${label}选手尚未满足当日的登场资格：${ineligible.join('、')}。`);
    return errors;
  }

  reconcileCalendar(tab = this.tabs.calendar, config = this.config) {
    tab.reconcileSchedule(config);
    const calState = tab.exportState();
    config.calendarSeasonPlaces = calState.seasonPlaces;
    config.calendarBracketWinners = calState.bracketWinners;
  }

  resetCalendarProgress() {
    const oldTab = this.tabs.calendar;
    const nextTab = new CalendarTab({ timelineStages: this.timeline, worldbookPresets: this.presets,
      lplSchedule: oldTab.lplSchedule, history: oldTab.history, displayFilters: this.config.calendarDisplayFilters });
    // Stage the reset off-screen. A failed or stale save must leave this page's
    // existing progress, calendar drafts, and resumable game untouched.
    const nextConfig = { ...this.config, careerMode: null, matchResults: {},
      calendarDrawOverrides: {}, calendarDerivedDrawKeys: [], calendarBracketBoards: {},
      calendarSeasonPlaces: {}, calendarBracketWinners: {}, calendarWorldsDecisions: {},
      // Force a checked campaign write even if the local view already looks empty.
      calendarResetEpoch: this.config.calendarResetEpoch < Number.MAX_SAFE_INTEGER ? this.config.calendarResetEpoch + 1 : 0,
    };
    this.reconcileCalendar(nextTab, nextConfig);
    const { campaign } = this.hubStorage.save(nextConfig, { campaignOnly: true });
    if (campaign !== 'saved' && campaign !== 'unchanged') {
      this.notify(campaign === 'conflict'
        ? '未还原：另一页面已更新生涯存档。请刷新读取最新进度，确认后再试。'
        : '未还原：浏览器无法保存，原有日历进程未改动。');
      return false;
    }

    Object.assign(this.config, nextConfig);
    this.tabs.calendar = nextTab;
    this.preMatch = null;
    this.pendingCalendarLaunch = null;
    this.inspectedCareerDate = null;
    this.practiceSeries = null;
    if (this.pure.series?.matchId) {
      this.resetSeries.add(this.pure.series);
      this.pure.close();
    }
    this.saveWarnings.campaign = '';
    this.notify('日历比赛进程已还原，当前日期、战队配置和其他设置已保留。');
    this.render();
    return true;
  }

  get saveWarning() { return [this.tabs.calendar.bracketError, ...Object.values(this.saveWarnings)].filter(Boolean).join(' '); }

  persist({ preferencesOnly = false, linked = false } = {}) {
    if (!preferencesOnly) this.reconcileCalendar();
    const receipt = linked ? this.hubStorage.saveLinked(this.config) : this.hubStorage.save(this.config, { preferencesOnly });
    const warn = (label, status) => status === 'conflict'
      ? `${label}已在另一页面更改，本页没有覆盖。请记录本页的改动，再刷新以加载新版本。`
      : status === 'unavailable'
        ? `浏览器未能保存${label}；改动目前只在本页有效，刷新可能丢失。`
        : '';
    this.saveWarnings.preferences = warn('设置', receipt.preferences);
    if (!preferencesOnly) this.saveWarnings.campaign = warn('生涯存档（包含赛程和赛果）', receipt.campaign);
    const status = this.overlay?.querySelector('[data-hub-save-warning]');
    if (status) { status.hidden = !this.saveWarning; status.textContent = this.saveWarning; }
    return receipt;
  }

  isPluginVisible() {
    const hubVisible = Boolean(this.overlay && !this.overlay.classList?.contains?.('mc-hidden'));
    const bpVisible = Boolean(this.pure?.overlayEl && !this.pure.overlayEl.classList?.contains?.('mc-hidden'));
    return hubVisible || bpVisible;
  }

  syncTacticalBoardVisibility() {
    const visible = this.isPluginVisible();
    this.tacticalBoard?.setPluginVisible?.(visible);
    return visible;
  }

  updateTacticalBoardApi(patch) {
    if (!patch || typeof patch !== 'object') return;
    const nextPrefs = { ...(this.config.tacticalBoardApi || {}) };
    let prefsChanged = false;
    if (Object.hasOwn(patch, 'channel') && typeof patch.channel === 'string') {
      nextPrefs.channel = patch.channel.trim() || 'AUTO';
      prefsChanged = true;
    }
    if (Object.hasOwn(patch, 'baseUrl') && typeof patch.baseUrl === 'string') {
      const previousUrl = String(nextPrefs.baseUrl || '').trim();
      const nextUrl = patch.baseUrl.trim();
      if (previousUrl && previousUrl !== nextUrl) {
        // 密钥只对原服务地址有效，换地址立即从内存中移除，避免误发给新端点。
        this.tacticalApiKey = '';
      }
      nextPrefs.baseUrl = nextUrl;
      prefsChanged = true;
    }
    if (Object.hasOwn(patch, 'apiKey')) {
      this.tacticalApiKey = typeof patch.apiKey === 'string' ? patch.apiKey : '';
    }
    if (Object.hasOwn(patch, 'model') && typeof patch.model === 'string') {
      nextPrefs.model = patch.model.trim();
      prefsChanged = true;
    }
    if (Object.hasOwn(patch, 'temperature')) {
      const num = Number(patch.temperature);
      nextPrefs.temperature = Number.isFinite(num) ? Math.max(0, Math.min(1.5, num)) : 0.5;
      prefsChanged = true;
    }
    if (Object.hasOwn(patch, 'systemPromptExtra') && typeof patch.systemPromptExtra === 'string') {
      nextPrefs.systemPromptExtra = patch.systemPromptExtra;
      prefsChanged = true;
    }
    if (prefsChanged) {
      this.config.tacticalBoardApi = nextPrefs;
      this.persist({ preferencesOnly: true });
    }
  }

  handleBpLifecycleChange(event) {
    if (!event || !this.tacticalBoard) return;
    if (event.type === 'start') {
      this.tacticalBoard.resetBpSession?.({ reason: event.reason || 'match_started', switchToBp: true });
      this.tacticalBoard.bpScopeKey = this.pure.getTacticalLoadoutAccess?.()?.scopeKey || '';
    } else if (event.type === 'game_finished' || event.type === 'close') {
      this.tacticalBoard.resetBpSession?.({ reason: event.reason || event.type });
    }
  }

  syncTacticalBoardContext() {
    if (!this.tacticalBoard) return;
    const key = this.pure.getTacticalLoadoutAccess?.()?.scopeKey || '';
    const previous = this.tacticalBoard.bpScopeKey || '';
    // 本地双人模式切换正在查看的队伍后，上一队回答中的符文描述不能继续作为另一队的历史发给模型。
    if (previous && key && previous !== key && (this.tacticalBoard.bpMessages?.length || 0) > 0) {
      this.tacticalBoard.resetBpSession?.({ reason: 'tactical_scope_changed', switchToBp: true });
    }
    this.tacticalBoard.bpScopeKey = key || this.tacticalBoard.bpScopeKey || '';
    if (this.tacticalBoard.isOpen) this.tacticalBoard.render?.();
  }

  #getViewportSize() {
    const win = globalThis.window;
    const docEl = globalThis.document?.documentElement;
    return {
      width: Number(win?.innerWidth || docEl?.clientWidth || 1280),
      height: Number(win?.innerHeight || docEl?.clientHeight || 720),
    };
  }

  #applyLauncherPosition() {
    if (!this.launcherBtn?.style || !this.launcherPos) return;
    this.launcherBtn.style.left = `${this.launcherPos.x}px`;
    this.launcherBtn.style.top = `${this.launcherPos.y}px`;
    this.launcherBtn.style.right = 'auto';
    this.launcherBtn.style.bottom = 'auto';
  }

  #clampLauncherPosition() {
    const vp = this.#getViewportSize();
    const rect = this.launcherBtn?.getBoundingClientRect?.();
    const w = rect?.width || LAUNCHER_DEFAULT_SIZE;
    const h = rect?.height || LAUNCHER_DEFAULT_SIZE;
    const rawX = this.launcherPos ? this.launcherPos.x : vp.width - w - 18;
    const rawY = this.launcherPos ? this.launcherPos.y : vp.height - h - 92;
    this.launcherPos = clampFloatingPosition(rawX, rawY, w, h, vp.width, vp.height);
    this.#applyLauncherPosition();
  }

  #syncLauncherHostContainer() {
    if (!this.launcherBtn) return;
    const doc = globalThis.document;
    const fsEl = doc?.fullscreenElement || doc?.webkitFullscreenElement || null;
    const target = fsEl || this.mountRoot || doc?.body || null;
    if (target && this.launcherBtn.parentNode !== target) {
      if (typeof target.append === 'function') target.append(this.launcherBtn);
      else if (typeof target.appendChild === 'function') target.appendChild(this.launcherBtn);
    }
    this.#clampLauncherPosition();
  }

  #startLauncherDrag(event) {
    if (event?.button !== undefined && event.button !== 0) return;
    if (!this.launcherPos) this.#clampLauncherPosition();
    const rect = this.launcherBtn?.getBoundingClientRect?.();
    this._launcherDragState = {
      startX: Number(event?.clientX) || 0,
      startY: Number(event?.clientY) || 0,
      originX: this.launcherPos?.x ?? 0,
      originY: this.launcherPos?.y ?? 0,
      boxWidth: rect?.width || LAUNCHER_DEFAULT_SIZE,
      boxHeight: rect?.height || LAUNCHER_DEFAULT_SIZE,
      moved: false,
    };
    const dragHost = globalThis.window || globalThis.document;
    dragHost?.addEventListener?.('pointermove', this._onLauncherPointerMove);
    dragHost?.addEventListener?.('pointerup', this._onLauncherPointerUp);
    dragHost?.addEventListener?.('pointercancel', this._onLauncherPointerUp);
    dragHost?.addEventListener?.('mousemove', this._onLauncherPointerMove);
    dragHost?.addEventListener?.('mouseup', this._onLauncherPointerUp);
  }

  #handleLauncherPointerMove(event) {
    const drag = this._launcherDragState;
    if (!drag) return;
    const dx = (Number(event?.clientX) || 0) - drag.startX;
    const dy = (Number(event?.clientY) || 0) - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < LAUNCHER_DRAG_THRESHOLD_PX) return;
    drag.moved = true;
    this.launcherBtn?.classList?.add?.('is-dragging');
    const vp = this.#getViewportSize();
    this.launcherPos = clampFloatingPosition(
      drag.originX + dx,
      drag.originY + dy,
      drag.boxWidth,
      drag.boxHeight,
      vp.width,
      vp.height,
    );
    this.#applyLauncherPosition();
  }

  #detachLauncherDragListeners() {
    const dragHost = globalThis.window || globalThis.document;
    dragHost?.removeEventListener?.('pointermove', this._onLauncherPointerMove);
    dragHost?.removeEventListener?.('pointerup', this._onLauncherPointerUp);
    dragHost?.removeEventListener?.('pointercancel', this._onLauncherPointerUp);
    dragHost?.removeEventListener?.('mousemove', this._onLauncherPointerMove);
    dragHost?.removeEventListener?.('mouseup', this._onLauncherPointerUp);
  }

  #handleLauncherPointerUp() {
    const drag = this._launcherDragState;
    if (!drag) return;
    this._launcherDragState = null;
    this.launcherBtn?.classList?.remove?.('is-dragging');
    this.#detachLauncherDragListeners();
    if (drag.moved) {
      if (this._launcherClickTimer) {
        clearTimeout(this._launcherClickTimer);
        this._launcherClickTimer = null;
      }
      this._launcherSuppressClickUntil = Date.now() + 300;
    }
  }

  handleLauncherSingleClick() {
    if (!this.isPluginVisible()) {
      if (this.pure?.hasActiveMatch?.()) this.pure.resume();
      else this.open();
    } else {
      this.syncTacticalBoardVisibility();
    }
  }

  handleLauncherDoubleClick() {
    if (!this.isPluginVisible()) {
      if (this.pure?.hasActiveMatch?.()) this.pure.resume();
      else this.open();
      this.tacticalBoard?.mount?.(this.mountRoot);
      this.syncTacticalBoardVisibility();
      this.tacticalBoard?.openPanel?.();
      return;
    }
    this.tacticalBoard?.mount?.(this.mountRoot);
    this.syncTacticalBoardVisibility();
    this.tacticalBoard?.toggle?.();
  }

  mountLauncherButton() {
    const doc = globalThis.document;
    if (!doc || typeof doc.createElement !== 'function') return;
    if (doc.getElementById?.('mc-launcher-fab')) return;
    const button = doc.createElement('button');
    button.type = 'button';
    button.id = 'mc-launcher-fab';
    button.className = 'mc-launcher-fab';
    const label = '单击打开插件 · 双击打开悬浮战术板 · 按住可拖动';
    button.title = label;
    button.setAttribute?.('aria-label', label);
    button.innerHTML = `<img class="mc-launcher-lol-img" src="${esc(LOL_LAUNCHER_ICON_URL)}" alt="英雄联盟 · 传奇永不灭" draggable="false" />`;

    button.addEventListener?.('pointerdown', (e) => this.#startLauncherDrag(e));
    button.addEventListener?.('click', () => {
      if (Date.now() < this._launcherSuppressClickUntil) return;
      if (this._launcherClickTimer) {
        clearTimeout(this._launcherClickTimer);
        this._launcherClickTimer = null;
      }
      this._launcherClickTimer = setTimeout(() => {
        this._launcherClickTimer = null;
        this.handleLauncherSingleClick();
      }, LAUNCHER_CLICK_DEBOUNCE_MS);
    });
    button.addEventListener?.('dblclick', (e) => {
      e?.preventDefault?.();
      if (this._launcherClickTimer) {
        clearTimeout(this._launcherClickTimer);
        this._launcherClickTimer = null;
      }
      if (Date.now() < this._launcherSuppressClickUntil) return;
      this.handleLauncherDoubleClick();
    });

    this.launcherBtn = button;
    this.#clampLauncherPosition();
    const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement || null;
    const host = fsEl || this.mountRoot || doc.body;
    if (typeof host?.append === 'function') host.append(button);
    else if (typeof host?.appendChild === 'function') host.appendChild(button);

    if (!this._launcherListenersAttached) {
      doc.addEventListener?.('fullscreenchange', this._onLauncherFullscreenChange);
      doc.addEventListener?.('webkitfullscreenchange', this._onLauncherFullscreenChange);
      globalThis.window?.addEventListener?.('resize', this._onLauncherWindowResize);
      this._launcherListenersAttached = true;
    }
  }

  toggleTacticalBoard() {
    this.tacticalBoard?.mount?.(this.mountRoot);
    this.syncTacticalBoardVisibility();
    this.tacticalBoard?.toggle?.();
  }

  open(tab = this.tab) {
    if (this.pure.hasActiveMatch()) this.pure.hide();
    this.tacticalBoard?.mount?.(this.mountRoot);
    if (!this.overlay) {
      this.overlay = document.createElement('div');
      this.overlay.className = 'mc-overlay mc-hub-overlay';
      this.overlay.addEventListener('error', (event) => {
        const img = event.target;
        if (img && img.classList?.contains('mc-team-logo-img')) {
          img.style.display = 'none';
          if (img.nextElementSibling) img.nextElementSibling.style.display = 'inline-block';
        }
      }, true);
      this.mountRoot.append(this.overlay);
    }
    this.overlay.classList.remove('mc-hidden');
    this.audioDisplayUnsubscribe ??= subscribeAudioState((state) => {
      if (!this.overlay || this.overlay.classList.contains('mc-hidden')) return;
      if (this.tab === 'settings') this.tabs.settings.syncAudioDisplay(this.overlay, state);
      if (this.tab === 'calendar') this.tabs.calendar.syncAnthemDisplay(this.overlay, state.anthem);
    });
    const prevTab = this.tab;
    this.tab = tab;
    if (prevTab === 'settings' && tab !== 'settings') stopBpBgm();
    if (tab !== 'calendar') {
      stopAnthem();
      this._lastAnthemDate = '';
    } else {
      this.syncCalendarMatchDayAnthem();
    }
    this.render();
    this.syncTacticalBoardVisibility();
  }

  close() {
    this.tabs.settings.abort();
    this.audioDisplayUnsubscribe?.();
    this.audioDisplayUnsubscribe = null;
    stopBpBgm();
    stopAnthem();
    this._lastAnthemDate = '';
    this.overlay?.classList.add('mc-hidden');
    this.syncTacticalBoardVisibility();
  }

  unmount() {
    if (this._launcherClickTimer) {
      clearTimeout(this._launcherClickTimer);
      this._launcherClickTimer = null;
    }
    this.#detachLauncherDragListeners();
    this._launcherDragState = null;
    if (this._launcherListenersAttached) {
      const doc = globalThis.document;
      doc?.removeEventListener?.('fullscreenchange', this._onLauncherFullscreenChange);
      doc?.removeEventListener?.('webkitfullscreenchange', this._onLauncherFullscreenChange);
      globalThis.window?.removeEventListener?.('resize', this._onLauncherWindowResize);
      this._launcherListenersAttached = false;
    }
    this.close();
    this.tacticalBoard?.unmount?.();
    this.pure?.close?.();
    this.overlay?.remove?.();
    this.overlay = null;
    this.launcherBtn?.remove?.();
    this.launcherBtn = null;
    const fab = globalThis.document?.getElementById?.('mc-launcher-fab');
    fab?.remove?.();
    disposeSoundEngine();
  }

  syncCalendarMatchDayAnthem({ forceNext = false } = {}) {
    const isVisible = Boolean(this.overlay && !this.overlay.classList.contains('mc-hidden'));
    const canPlay = isVisible && this.tab === 'calendar' && this.config.soundEnabled !== false && this.config.matchDayAnthemEnabled !== false;
    const curDate = this.selection?.currentDate || '';
    const hasMatchToday = Boolean(curDate && (this.tabs.calendar.lplSchedule || []).some((m) => m.date === curDate));
    if (!canPlay || !hasMatchToday) {
      stopAnthem();
      this._lastAnthemDate = '';
      return null;
    }
    if (!forceNext && this._lastAnthemDate === curDate) return null;
    this._lastAnthemDate = curDate;
    return playRandomMatchDayAnthem({
      enabledIds: this.config.enabledAnthems,
      customUrls: this.config.customAnthemUrls,
    });
  }

  isSeriesInProgress() {
    const phase = this.pure?.series?.phase;
    return Boolean(phase && ['COIN_TOSS', 'SIDE_SELECT', 'IN_GAME'].includes(phase));
  }

  hasUnfinishedActiveMatch() {
    if (!this.pure?.hasActiveMatch?.()) return false;
    if (this.isSeriesInProgress()) return true;
    const phase = this.pure?.board?.phase;
    return Boolean(phase && phase !== 'COMPLETE');
  }

  resumeActiveMatchIfNeeded() {
    if (!this.hasUnfinishedActiveMatch()) return false;
    this.notify('当前有未完成对局，已返回当前对局；完成或关闭后再开始新比赛。');
    this.close();
    this.pure.resume?.();
    return true;
  }

  saveCasterPreferences(nextPrefs) {
    this.config.casterPreferences = normalizeCasterPreferences(nextPrefs);
    this.persist({ preferencesOnly: true });
    this.render();
  }

  openCasterArchive(casterId = '') {
    this.tabs.teams.openCaster(casterId);
    this.open('teams');
  }

  signTalentPlayer({ player, targetPresetId } = {}) {
    const preset = (this.presets || []).find((p) => p.preset_id === targetPresetId);
    const cleanIgn = String(player?.ign || '').trim();
    if (!preset || !cleanIgn) {
      this.notify('未找到目标战队档案或选手信息，签入失败。');
      return { ok: false, reason: 'not_found' };
    }
    const profile = normalizeTeamProfile(clone(this.config.teamOverrides?.[targetPresetId] ?? preset));
    const ignKey = cleanIgn.toLowerCase();
    const inStarters = ROLES.some((r) => String(profile.players?.[r]?.ign || '').trim().toLowerCase() === ignKey);
    const inBench = (profile.bench || []).some((b) => String(b?.ign || '').trim().toLowerCase() === ignKey);
    if (inStarters || inBench) {
      this.notify(`${cleanIgn} 已在 ${profile.team_tag} ${inStarters ? '首发阵容' : '替补席'}中，无需重复签入。`);
      return { ok: false, reason: 'duplicate' };
    }
    // 同一赛季的其他战队/分期阵容中已存在该选手时，不允许从人才市场重复签入；跨队调整走战队转会流程。
    const seasonTag = String(preset.season || this.selection?.stage?.season || '').toUpperCase();
    const stageId = this.selection?.stage?.id || '';
    const seasonPresets = (this.presets || []).filter((candidate) => candidate?.preset_id
      && (!seasonTag || String(candidate.season || '').toUpperCase() === seasonTag));
    for (const candidate of seasonPresets) {
      if (candidate.preset_id === targetPresetId) continue;
      const effective = resolveEffectiveTeam(candidate, this.config.teamOverrides || {}, stageId);
      if (!effective) continue;
      const elsewhere = ROLES.some((r) => String(effective.players?.[r]?.ign || '').trim().toLowerCase() === ignKey)
        || (effective.bench || []).some((b) => String(b?.ign || '').trim().toLowerCase() === ignKey);
      if (elsewhere) {
        this.notify(`${cleanIgn} 已在 ${effective.team_tag || candidate.preset_id} 本赛季阵容中，不能重复签入；跨队调整请使用战队页转会。`);
        return { ok: false, reason: 'already_rostered' };
      }
    }
    const validResidencies = new Set(['LPL', 'LCK', 'EU', 'NA', 'LMS', 'VCS', 'WILDCARD']);
    const rawRes = String(player.residency || player.subRegion || player.region || profile.region || 'LPL').trim().toUpperCase();
    const residency = validResidencies.has(rawRes) ? rawRes : 'WILDCARD';
    const role = ROLES.includes(player.role) ? player.role : 'Mid';
    const ovrRaw = Number(player.ovr ?? player.ovrEstimate);
    const ovr = Number.isFinite(ovrRaw) ? Math.min(99, Math.max(60, Math.round(ovrRaw))) : 80;
    const signatures = Array.isArray(player.signatures)
      ? [...new Set(player.signatures.map((s) => String(s || '').trim()).filter(Boolean))]
      : [];
    profile.bench = [...(profile.bench || []), { ign: cleanIgn, role, ovr, residency, signatures }];
    const nextProfile = normalizeTeamProfile(profile);
    this.config.teamOverrides[targetPresetId] = clone(nextProfile);
    if (!this.isSeriesInProgress()) {
      syncSeatedTeams(this.config, new Map([[targetPresetId, nextProfile]]));
    }
    this.persist();
    this.notify(`已将 ${cleanIgn}（${ROLE_LABELS_CN[role] || role} · OVR ${ovr}）签入 ${nextProfile.team_tag} 替补席。`);
    this.render();
    return { ok: true, team: nextProfile };
  }

  setTeam(side, profile) {
    if (this.isSeriesInProgress()) {
      return this.notify('当前系列赛进行中，蓝红阵容与执子方已锁定；请先完成或退出系列赛。');
    }
    const resolvedProfile = this.resolveSeatProfile(profile);
    const issues = this.seatDateIssues(resolvedProfile, side);
    if (issues.length) return this.notify(issues.join(' '));
    const otherSide = side === 'BLUE' ? 'RED' : 'BLUE';
    const before = {
      blueTeam: this.config.blueTeam,
      redTeam: this.config.redTeam,
      controllers: { ...this.config.controllers },
      povConfig: this.config.povConfig ? { ...this.config.povConfig } : this.config.povConfig,
    };
    const currentTeam = this.config[key(side)];
    const otherTeam = this.config[key(otherSide)];
    let autoSwapped = false;
    if (currentTeam && sameSelectedTeam(resolvedProfile, otherTeam) && !sameSelectedTeam(resolvedProfile, currentTeam)) {
      // 在设置页把一侧阵容选成另一侧正在使用的队伍，等价于互换蓝红席位；
      // 控制器和叙事视角必须跟着队伍走，不能因为换了边就换了玩家操作的队伍。
      autoSwapped = true;
      this.config[key(side)] = clone(otherTeam);
      this.config[key(otherSide)] = clone(currentTeam);
      [this.config.controllers.BLUE, this.config.controllers.RED] = [this.config.controllers.RED, this.config.controllers.BLUE];
      if (this.config.povConfig?.enabled && ['BLUE', 'RED'].includes(this.config.povConfig.side)) {
        this.config.povConfig.side = this.config.povConfig.side === 'BLUE' ? 'RED' : 'BLUE';
      }
    } else {
      this.config[key(side)] = clone(resolvedProfile);
    }
    const linked = autoSwapped && (
      JSON.stringify(before.controllers) !== JSON.stringify(this.config.controllers)
      || JSON.stringify(before.povConfig) !== JSON.stringify(this.config.povConfig)
    );
    const receipt = this.persist({ linked });
    if (linked && receipt && !['saved', 'unchanged'].includes(receipt.status)) {
      this.config.blueTeam = before.blueTeam;
      this.config.redTeam = before.redTeam;
      this.config.controllers = before.controllers;
      this.config.povConfig = before.povConfig;
      this.notify('换边未保存：另一页面已更改设置，本页未覆盖并已恢复原席位，请刷新后重试。');
    }
    this.render();
  }

  syncSeriesSideAssignments(patch) {
    if (!patch || typeof patch !== 'object') return;
    const next = {
      blueTeam: patch.blueTeam ?? this.config.blueTeam,
      redTeam: patch.redTeam ?? this.config.redTeam,
      controllers: patch.controllers ?? this.config.controllers,
      povConfig: patch.povConfig ?? this.config.povConfig,
    };
    const changed = ['blueTeam', 'redTeam', 'controllers', 'povConfig'].some(
      (field) => JSON.stringify(this.config[field]) !== JSON.stringify(next[field])
    );
    if (!changed) return;
    const sidePreferencesChanged = JSON.stringify(this.config.controllers) !== JSON.stringify(next.controllers)
      || JSON.stringify(this.config.povConfig) !== JSON.stringify(next.povConfig);
    this.config.blueTeam = clone(this.resolveSeatProfile(next.blueTeam));
    this.config.redTeam = clone(this.resolveSeatProfile(next.redTeam));
    this.config.controllers = clone(next.controllers);
    this.config.povConfig = clone(next.povConfig);
    this.persist({ linked: sidePreferencesChanged });
    if (this.overlay && !this.overlay.classList?.contains?.('mc-hidden')) this.render();
  }

  setStage(id) {
    const date = this.calendar.dateForStage(id);
    if (date) this.setDate(date, id);
  }

  setDate(date, stageId = null) {
    if (!isCalendarDate(date)) {
      this.notify(`请选择 ${DATE_MIN} 至 ${DATE_MAX} 的日期。`);
      return false;
    }
    this.tabs.calendar.reconcileSchedule(this.config);
    if (!this.checkCareerDate(date)) return false;
    const previous = this.selection;
    if (this.config.careerMode?.enabled && date !== previous.currentDate) this.preMatch = null;
    this.inspectedCareerDate = null;
    const calibration = calibrateTimelineOnDateChange(this.config, date);
    this.selection = this.calendar.resolve(date);
    this.config.currentDate = date;
    this.config.stageId = this.selection.stage.id;
    // 换日期后让已入座战队按席位谱系跟随当日存续阵容，避免同日出现改名前后两支队伍。
    for (const side of ['BLUE', 'RED']) {
      const team = this.config[key(side)];
      if (!team?.preset_id) continue;
      const active = this.selection.profiles(false);
      const oldLineage = previous.activeLpl.find((row) => row.rosterRef === team.preset_id)?.slotLineageId;
      const next = this.selection.activeLpl.find((row) => oldLineage && row.slotLineageId === oldLineage)?.rosterRef;
      const replacement = active.find((p) => p.preset_id === team.preset_id) ?? active.find((p) => p.preset_id === next) ?? active.find((p) => p.team_tag === team.team_tag && p.region === team.region);
      if (replacement) this.config[key(side)] = this.resolveSeatProfile(replacement);
    }
    this.syncSeatProfilesToStage();
    if (calibration.calibrated) {
      this.notice = calibration.message;
    } else if (stageId && stageId !== this.selection.stage.id && this.timeline.some((s) => s.id === stageId)) {
      this.notice = `所选日期按年月日总控归入「${this.selection.stage.stage_name}」；历史场次以赛段数据为准。`;
    } else {
      this.notice = '';
    }
    const [year, month] = date.split('-').map(Number);
    this.tabs.calendar.viewYear = year;
    this.tabs.calendar.viewMonth = month;
    this.tabs.calendar.selectedDate = date;
    this.tabs.calendar.lastStageId = this.selection.stage.id;
    this.syncCalendarMatchDayAnthem();
    this.persist();
    this.render();
    return true;
  }

  resolvePresetForStage(tag, stage, selection = this.selection) {
    const target = String(tag ?? '').toLowerCase();
    const matchesTag = (p) => p.team_tag.toLowerCase() === target;
    const exact = selection.profiles(false).find(matchesTag);
    if (exact) return exact;
    // 历史赛程不使用跨时代摆盘开关；只能回退到同一赛季、赛段及日期的档案。
    return this.presets.find((p) => matchesTag(p) && p.region !== 'LPL' && isPresetAvailable(p, stage, selection.currentDate));
  }

  alignSideAssignmentsForPair(nextBlue, nextRed) {
    const prevBlueTag = teamTagKey(this.config.blueTeam?.team_tag);
    const prevRedTag = teamTagKey(this.config.redTeam?.team_tag);
    const nextBlueTag = teamTagKey(nextBlue?.team_tag);
    const nextRedTag = teamTagKey(nextRed?.team_tag);
    if (prevBlueTag && prevRedTag && prevBlueTag !== prevRedTag
      && nextBlueTag === prevRedTag && nextRedTag === prevBlueTag) {
      [this.config.controllers.BLUE, this.config.controllers.RED] = [this.config.controllers.RED, this.config.controllers.BLUE];
      if (this.config.povConfig?.enabled && ['BLUE', 'RED'].includes(this.config.povConfig.side)) {
        this.config.povConfig.side = this.config.povConfig.side === 'BLUE' ? 'RED' : 'BLUE';
      }
    }
  }

  loadMatch(blue, red, seriesOptions = null) {
    if (this.resumeActiveMatchIfNeeded()) return;
    const select = this.selection.profiles(false);
    const resolve = (tag) => select.find((p) => p.team_tag.toLowerCase() === String(tag ?? '').toLowerCase());
    const b = resolve(blue), r = resolve(red);
    if (!b || !r) {
      this.notify(`${this.selection.currentDate} 没有 ${[!b && blue, !r && red].filter(Boolean).join('／')} 的可用档案；可调整日期或自定义对阵。`);
      return;
    }
    this.alignSideAssignmentsForPair(b, r);
    this.config.blueTeam = resolveEffectiveTeam(b, this.config.teamOverrides, this.selection.stage?.id);
    this.config.redTeam = resolveEffectiveTeam(r, this.config.teamOverrides, this.selection.stage?.id);
    const pair = { blue: b.team_tag, red: r.team_tag };
    this.pendingCalendarLaunch = null;
    this.practiceSeries = ['BO1', 'BO3', 'BO5'].includes(seriesOptions?.format) ? {
      date: this.selection.currentDate, pair: matchPairKey(pair), options: {
        format: seriesOptions.format, roundLabel: seriesOptions.roundLabel || '',
        startingScore: seriesOptions.format === 'BO5' ? seriesStartingScore(seriesOptions.startingScore, pair) : null,
      },
    } : null;
    this.notice = `已将 ${b.team_tag} vs ${r.team_tag} 装入蓝红席位${this.practiceSeries ? `（${seriesOptions.format} 对练）` : ''}。`;
    this.persist();
    this.open('settings');
  }

  openPreMatch(match) {
    if (this.resumeActiveMatchIfNeeded()) return;
    if (!match || match.pending || !matchPairKey(match)) return;
    this.tabs.calendar.reconcileSchedule(this.config);
    const effective = this.calendarMatch(match.id);
    const matchDate = effective?.date ?? match.date;
    const date = isCalendarDate(matchDate) ? matchDate : this.config.currentDate;
    if (!this.canOpenCareerMatchDate(date)) return;
    if (!effective || effective.pending || matchPairKey(effective) !== matchPairKey(match)) {
      this.notify('当前对阵已变更，请从日历重新打开。');
      return;
    }
    const issue = this.calendarMatchChangeIssue(effective) || this.calendarMatchReplayIssue(effective);
    if (issue) { this.notify(issue); return; }
    const resolved = this.calendar.resolve(date);
    const stage = resolved.stage;
    const b = this.resolvePresetForStage(match.blue, stage, resolved);
    const r = this.resolvePresetForStage(match.red, stage, resolved);
    if (!b || !r) {
      this.notify(`未找到 ${[!b && match.blue, !r && match.red].filter(Boolean).join('／')} 在 ${stage.stage_name} 的可用战队档案。`);
      return;
    }
    if (date !== this.config.currentDate) {
      const calibration = calibrateTimelineOnDateChange(this.config, date);
      if (calibration.calibrated) this.notice = calibration.message;
      const [year, month] = date.split('-').map(Number);
      this.tabs.calendar.viewYear = year;
      this.tabs.calendar.viewMonth = month;
      this.tabs.calendar.selectedDate = date;
      this.tabs.calendar.lastStageId = stage.id;
    }
    this.selection = resolved;
    this.config.currentDate = date;
    this.config.stageId = stage.id;
    this.alignSideAssignmentsForPair(b, r);
    this.config.blueTeam = resolveEffectiveTeam(b, this.config.teamOverrides, stage.id);
    this.config.redTeam = resolveEffectiveTeam(r, this.config.teamOverrides, stage.id);
    this.pendingCalendarLaunch = null;
    this.practiceSeries = null;
    if (!this.preMatch) this._lastPreMatchTrigger = captureDialogTrigger();
    this.preMatch = {
      match,
      stage,
      blueTeam: clone(this.config.blueTeam),
      redTeam: clone(this.config.redTeam),
      controllers: clone(this.config.controllers),
      povConfig: clone(this.config.povConfig),
      viewMode: 'MATCH',
      extraNote: '',
      directiveDraft: null,
    };
    this.persist();
    this.render();
  }

  calendarMatch(matchId) {
    const raw = (this.tabs.calendar.lplSchedule || []).find((m) => m.id === matchId);
    return resolveScheduledMatch(raw, this.config.calendarDrawOverrides, this.config.careerMode, this.config.matchResults?.[matchId]);
  }

  calendarMatchChangeIssue(raw, replacingBoard = false) {
    if (!replacingBoard && this.tabs.calendar.bracketError) return this.tabs.calendar.bracketError;
    if (this.config.matchResults?.[raw?.id]?.locked || isCareerLockedMatch(raw, this.config.careerMode, this.config.matchResults?.[raw?.id])) {
      return '🔒 生涯模式启动前的真实历史赛果已锁定。';
    }
    if (this.config.careerMode?.enabled && raw?.date < this.config.currentDate) {
      return '🔒 生涯模式不能修改已经经过的场次。';
    }
    return '';
  }

  canChangeCalendarMatch(raw) {
    const issue = this.calendarMatchChangeIssue(raw);
    if (issue) this.notify(issue);
    return !issue;
  }

  calendarMatchReplayIssue(match) {
    // Historical fallbacks do not count as an explicit result for this pairing.
    return resultForMatch(match, this.config.matchResults?.[match.id])
      ? '本场已结算；如需重新开赛，请先在日历重置赛果。' : '';
  }

  commitMatchResult(match, { winner, loser = null, score = '', source = 'MANUAL_SKIP' } = {}) {
    const reject = (message) => { this.notify(message); return { status: 'rejected', message }; };
    if (!match?.id || !winner) return reject('没有可结算的场次或胜方。');
    this.tabs.calendar.reconcileSchedule(this.config);
    const effective = this.calendarMatch(match.id);
    if (!effective) return reject('当前赛程中未找到这场比赛。');
    const issue = this.calendarMatchChangeIssue(effective);
    if (issue) return reject(issue);
    if (effective.pending || !resultForMatch(effective, { ...match, winner, loser })) {
      return reject('当前对阵已变更，不能为原对阵结算。');
    }
    if (source === 'PLAYED') {
      const replayIssue = this.calendarMatchReplayIssue(effective);
      if (replayIssue) return reject(replayIssue);
    }
    const tags = [effective.blue, effective.red];
    const winnerTag = tags.find((tag) => teamTagKey(tag) === teamTagKey(winner));
    const entry = { winner: winnerTag, loser: tags.find((tag) => tag !== winnerTag), score: score || '',
      source, blue: effective.blue, red: effective.red, at: Date.now() };
    this.config.matchResults[match.id] = entry;
    const saved = this.persist();
    if (this.config.matchResults[match.id] !== entry) return reject('重新计算赛程后，对阵不再有效。');
    if (saved.campaign === 'conflict') return { status: 'conflict', message: this.saveWarnings.campaign, entry };
    if (saved.campaign === 'unavailable') return { status: 'unsaved', message: this.saveWarnings.campaign, entry };
    return { status: 'committed', entry };
  }

  recordMatchResult(match, options) {
    return this.commitMatchResult(match, options).entry ?? null;
  }

  setCalendarWorldsGroups(stageId, draw) {
    this.tabs.calendar.setWorldsGroups(stageId, draw, this.config);
    return this.persist();
  }

  changeCalendarPairs(stageId, pairs) {
    let changed = false;
    for (const [slot, pair] of Object.entries(pairs || {})) {
      const key = `${stageId}:${slot}`;
      const raw = (this.tabs.calendar.lplSchedule || []).find((m) => scheduledMatchKey(m) === key);
      if (!raw || !matchPairKey(pair) || !this.canChangeCalendarMatch(raw)) continue;
      const startingScore = seriesStartingScore(pair.startingScore, pair);
      this.config.calendarDrawOverrides[key] = { blue: pair.blue, red: pair.red, ...(startingScore ? { startingScore } : {}) };
      this.config.calendarDerivedDrawKeys = this.config.calendarDerivedDrawKeys.filter((entry) => entry !== key);
      changed = true;
    }
    if (changed) this.persist();
    return changed;
  }

  restoreCalendarPair(key) {
    const raw = (this.tabs.calendar.lplSchedule || []).find((m) => scheduledMatchKey(m) === key);
    if (!raw || !this.canChangeCalendarMatch(raw)) return false;
    delete this.config.calendarDrawOverrides[key];
    this.persist();
    return true;
  }

  setCalendarBracket(stageId, board) {
    const issue = bracketIssue({ ...this.config.calendarBracketBoards, [stageId]: board });
    if (issue) { this.notify(issue); return false; }
    const [season, phase] = stageId.split(/_(.+)/);
    const split = phase === 'SPRING_PO' ? 'spring' : phase === 'SUMMER_PO' ? 'summer' : null;
    if (split && this.config.careerMode?.enabled && this.config.careerMode.lockedHistoricalSplits?.[season]?.[split]) {
      this.notify('🔒 生涯模式启动前的季后赛名次已锁定。');
      return false;
    }
    for (const raw of this.tabs.calendar.lplSchedule || []) {
      if (!isBracketTarget(stageId, scheduledMatchKey(raw))) continue;
      const locked = this.calendarMatchChangeIssue(raw, true);
      if (locked) { this.notify(locked); return false; }
    }
    this.config.calendarBracketBoards[stageId] = board;
    if (phase === 'WORLDS' && !board) {
      Object.assign(this.tabs.calendar.getDraft({ id: stageId }), { quarters: null, knockoutConfirmed: false, knockoutSignature: null });
    }
    for (const key of Object.keys(this.config.calendarDrawOverrides)) {
      if (isBracketTarget(stageId, key)) delete this.config.calendarDrawOverrides[key];
    }
    this.persist();
    return true;
  }

  selectCalendarBracketWinner(stageId, slot, pair, winner, board = null) {
    const raw = (this.tabs.calendar.lplSchedule || []).find((m) => scheduledMatchKey(m) === `${stageId}:${slot}`);
    if (raw) {
      if (!winner) return this.resetMatchResult(raw.id);
      return this.recordMatchResult({ ...pair, id: raw.id }, { winner, source: 'MANUAL_BRACKET' });
    }
    const draft = this.tabs.calendar.getDraft({ id: stageId });
    if (board && !this.config.calendarBracketBoards[stageId] && !this.setCalendarBracket(stageId, board)) return;
    if (!winner) delete draft.manualWinners[slot];
    else if (resultForMatch(pair, { ...pair, winner })) draft.manualWinners[slot] = { ...pair, winner };
    this.persist();
  }

  skipMatch(match, manualChoice = null) {
    if (!match?.id) return null;
    const original = (this.tabs.calendar.lplSchedule || []).find((m) => m.id === match.id);
    const historical = original?.historicalResult;
    const isRealHistorical = historical?.winner && matchPairKey(match) === matchPairKey(original);
    if (isRealHistorical && !manualChoice) {
      const entry = this.recordMatchResult(match, {
        winner: historical.winner,
        score: historical.score,
        source: 'HISTORICAL_SKIP',
      });
      if (!entry || entry.locked) return entry;
      this.notify(`已跳过并按真实历史结算：${entry.winner} ${entry.score} 击败 ${entry.loser}。`);
      this.render();
      return entry;
    }
    if (!resultForMatch(match, { ...match, winner: manualChoice?.winner, loser: null })) {
      this.notify('非历史原对阵（如抽签替换场次），请手动选择获胜方后再结算。');
      return null;
    }
    const entry = this.recordMatchResult(match, {
      winner: manualChoice.winner,
      score: manualChoice.score || '',
      source: 'MANUAL_SKIP',
    });
    if (!entry || entry.locked) return entry;
    this.notify(`已跳过并手动结算：${entry.winner}${entry.score ? ` (${entry.score})` : ''} 胜 ${entry.loser}。`);
    this.render();
    return entry;
  }

  resetMatchResult(matchId) {
    if (!matchId || !this.config.matchResults?.[matchId]) return;
    if (!this.canChangeCalendarMatch(this.calendarMatch(matchId))) return;
    delete this.config.matchResults[matchId];
    this.persist();
    this.notify('已重置该场次结算结果，可重新开赛或跳过。');
    this.render();
  }

  startPreMatchBP() {
    if (this.resumeActiveMatchIfNeeded()) return;
    if (!this.preMatch) return;
    const match = this.preMatch.match;
    this.tabs.calendar.reconcileSchedule(this.config);
    const effective = this.calendarMatch(match?.id);
    const seats = { blue: this.preMatch.blueTeam?.team_tag, red: this.preMatch.redTeam?.team_tag };
    const issue = !effective || effective.pending || !matchPairKey(effective) || matchPairKey(effective) !== matchPairKey(seats)
      ? '当前对阵已变更，请从日历重新打开。'
      : this.calendarMatchChangeIssue(effective) || this.calendarMatchReplayIssue(effective);
    if (issue) {
      this.preMatch = null;
      this.notify(issue);
      this.render();
      return;
    }
    const date = isCalendarDate(effective.date) ? effective.date : this.selection.currentDate;
    if (!this.canOpenCareerMatchDate(date)) return;
    this.selection = this.calendar.resolve(date);
    this.config.currentDate = this.selection.currentDate;
    this.config.stageId = this.selection.stage.id;
    this.config.blueTeam = clone(this.preMatch.blueTeam);
    this.config.redTeam = clone(this.preMatch.redTeam);
    if (this.preMatch.controllers) {
      this.config.controllers = clone(this.preMatch.controllers);
    }
    if (this.preMatch.povConfig) {
      this.config.povConfig = clone(this.preMatch.povConfig);
    }
    this.preMatch = null;
    this.persist();
    this.pendingCalendarLaunch = { id: effective.id, date, ...seats,
      bluePreset: this.config.blueTeam.preset_id, redPreset: this.config.redTeam.preset_id };
    this.launch();
  }

  cancelCalendarLaunch(message = '已改为自由对练，不会写入日历。') {
    this.pendingCalendarLaunch = null;
    this.notify(message);
    this.render();
  }

  buildCurrentPreMatchDirective(stagePool) {
    const { match, stage, blueTeam, redTeam, povConfig, viewMode, extraNote } = this.preMatch;
    return buildPreMatchDirective({
      match, stagePool: stagePool ?? buildStageChampionPool(this.champions, stage), blueTeam, redTeam,
      povConfig: resolveMatchPerspective(povConfig ?? this.config.povConfig, this.config.customProtagonist, blueTeam, redTeam),
      viewMode, extraContextNote: extraNote,
    });
  }

  renderPreMatchModal() {
    if (!this.preMatch) return '';
    const { match, stage, blueTeam, redTeam, viewMode, extraNote } = this.preMatch;
    const stagePool = buildStageChampionPool(this.champions, stage);
    const directive = this.preMatch.directiveDraft ?? this.buildCurrentPreMatchDirective(stagePool);
    const renderSideCard = (label, team, cls) => `<div class="mc-field-box mc-prematch-team ${cls}">
      <label class="mc-team-inline mc-prematch-team-head ${cls}">${renderTeamLogo(team, { date: match?.date || stage.currentDate, size: 24 })}<span class="mc-side-pill ${cls}">${label}</span><span class="mc-prematch-team-title">${esc(team.team_name)}（教练：${esc(team.coach_name)}）</span></label>
      <div class="mc-prematch-roster">${ROLES.map((role) => {
        const p = team.players?.[role] || {};
        const sigs = getStageSignatures(stagePool, p.signatures).slice(0, 3).map((id) => stagePool.byId[id]?.name_cn || id).join('/');
        return `<div><b>${ROLE_LABELS_CN[role]}</b> <span>${esc(p.ign || role)}</span> <small>OVR ${Number(p.ovr || 85)}${sigs ? ` · ${esc(sigs)}` : ''}</small></div>`;
      }).join('')}</div>
    </div>`;
    return `<div class="mc-submodal" data-prematch-modal>
      <div class="mc-submodal-card" role="dialog" aria-modal="true" aria-labelledby="mc-prematch-title">
        <div class="mc-submodal-head">
          <span id="mc-prematch-title">📺 赛前开场与首发名单 · ${esc(match.date)} ${esc(match.round)}（严格止步于 BP 开始前）</span>
          <button type="button" class="mc-tool-btn" data-prematch-close>✕ 关闭</button>
        </div>
        <div class="mc-submodal-body">
          <div class="mc-prematch-banner">
            <strong>${esc(match.date)} ${esc(match.time || '')} · ${esc(match.format)} · ${esc(stage.stage_name)}（梯度快照 ${esc(stage.patch)}）</strong>
            <span>${esc(match.venue || '')}</span>
            <button type="button" class="mc-tool-btn" data-prematch-swap>⇄ 互换蓝红选边</button>
          </div>
          <div class="mc-grid-2">${renderSideCard('蓝色方', blueTeam, 'is-blue')}${renderSideCard('红色方', redTeam, 'is-red')}</div>
          <div class="mc-grid-2">
            <div class="mc-field-box">
              <label for="mc-prematch-view">赛前叙事视角</label>
              <select id="mc-prematch-view" class="mc-select">
                ${[['MATCH', '对局指定视角（跟随主角）'], ['COMMENTARY', '官方解说与导播视角'], ['AUDIENCE', '现场观众视角']].map(([id, text]) => `<option value="${id}" ${viewMode === id ? 'selected' : ''}>${text}</option>`).join('')}
              </select>
            </div>
            <div class="mc-field-box">
              <label for="mc-prematch-note">额外赛前剧情备注（可选）</label>
              <input id="mc-prematch-note" class="mc-input" type="text" placeholder="例如：决胜局前夕、老队友首次正赛交手..." value="${esc(extraNote)}" />
            </div>
          </div>
          <div class="mc-field-box">
            <label for="mc-prematch-directive">赛前正文指令（第一手 Ban 前截止，复制前可编辑）</label>
            <textarea id="mc-prematch-directive" class="mc-textarea" style="min-height:240px;">\n${esc(directive)}</textarea>
          </div>
        </div>
        <div class="mc-submodal-foot">
          <small role="status" data-prematch-copy-status>复制后请手动粘贴进酒馆或你的剧情插件。</small>
          <button type="button" class="mc-tool-btn" data-prematch-copy>📋 复制赛前指令</button>
          <button type="button" class="mc-lock-btn is-gold-cta" data-prematch-start-bp>⚔️ 下一步：开始 BP（进入模拟器）</button>
        </div>
      </div>
    </div>`;
  }

  bindPreMatchModal(root) {
    if (!this.preMatch) {
      this._preMatchModalOpen = false;
      if (this._pendingPreMatchFocusRestore) {
        const trigger = this._pendingPreMatchFocusRestore;
        this._pendingPreMatchFocusRestore = null;
        restoreDialogFocus(trigger, root);
      }
      return;
    }
    const modal = root.querySelector('[data-prematch-modal]');
    if (!modal) return;
    const dialog = modal.querySelector?.('[role="dialog"]') || modal;
    const preMatch = this.preMatch;
    const preview = modal.querySelector('#mc-prematch-directive');
    const confirmOverwrite = () => preMatch.directiveDraft == null
      || globalThis.confirm?.('此操作会重新生成赛前指令并覆盖手改内容。继续吗？') === true;
    const close = () => {
      this.preMatch = null;
      this._pendingPreMatchFocusRestore = this._lastPreMatchTrigger;
      this._lastPreMatchTrigger = null;
      this.render();
    };
    modal.querySelector('[data-prematch-close]')?.addEventListener('click', close);
    modal.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !e.isComposing) {
        e.preventDefault?.();
        e.stopPropagation?.();
        close();
        return;
      }
      trapDialogTabKey(e, dialog);
    });
    if (!this._preMatchModalOpen) {
      this._preMatchModalOpen = true;
      focusDialogInitial(dialog, '[data-prematch-close]');
    }
    modal.querySelector('[data-prematch-swap]')?.addEventListener('click', () => {
      if (!confirmOverwrite()) return;
      [preMatch.blueTeam, preMatch.redTeam] = [preMatch.redTeam, preMatch.blueTeam];
      if (preMatch.controllers) {
        [preMatch.controllers.BLUE, preMatch.controllers.RED] = [preMatch.controllers.RED, preMatch.controllers.BLUE];
      }
      if (preMatch.povConfig?.enabled && ['BLUE', 'RED'].includes(preMatch.povConfig.side)) {
        preMatch.povConfig.side = preMatch.povConfig.side === 'BLUE' ? 'RED' : 'BLUE';
      }
      preMatch.directiveDraft = null;
      this.render();
    });
    modal.querySelector('#mc-prematch-view')?.addEventListener('change', (e) => {
      if (!confirmOverwrite()) { e.target.value = preMatch.viewMode; return; }
      preMatch.viewMode = e.target.value;
      preMatch.directiveDraft = null;
      if (preview) preview.value = this.buildCurrentPreMatchDirective();
    });
    modal.querySelector('#mc-prematch-note')?.addEventListener('input', (e) => {
      preMatch.extraNote = e.target.value;
      if (preview && preMatch.directiveDraft == null) preview.value = this.buildCurrentPreMatchDirective();
    });
    preview?.addEventListener('input', (e) => { preMatch.directiveDraft = e.target.value; });
    const status = modal.querySelector('[data-prematch-copy-status]');
    modal.querySelector('[data-prematch-copy]')?.addEventListener('click', async () => {
      if (!preview) return;
      const copied = await copyText(preMatch.directiveDraft ?? this.buildCurrentPreMatchDirective());
      if (!copied) preview.select?.();
      if (status) status.textContent = copied ? '已复制，请手动粘贴。' : '自动复制失败，已选中文本，请手动复制。';
    });
    modal.querySelector('[data-prematch-start-bp]')?.addEventListener('click', () => this.startPreMatchBP());
  }

  summary() {
    const team = (side) => {
      const profile = this.config[key(side)];
      return `${this.seatDateIssues(profile, side).length ? '待重选' : profile?.team_tag || '未选'}（${CONTROLLER_LABELS[this.config.controllers[side]]}）`;
    };
    return `${this.selection.currentDate} · ${this.stage.stage_name} · 梯度快照 ${this.stage.patch}｜${team('BLUE')} vs ${team('RED')}`;
  }

  renderSummaryHtml() {
    const seatInfo = (side) => {
      const profile = this.config[key(side)];
      const tag = this.seatDateIssues(profile, side).length ? '待重选' : profile?.team_tag || '未选';
      const ctrl = CONTROLLER_LABELS[this.config.controllers[side]] || '';
      return { tag, ctrl };
    };
    const blue = seatInfo('BLUE');
    const red = seatInfo('RED');
    return `<span class="mc-hub-meta-pill">${esc(this.selection.currentDate)} · ${esc(this.stage.stage_name)} · 梯度快照 ${esc(this.stage.patch)}</span><span class="mc-hub-vs-pill" aria-label="${esc(blue.tag)} 对阵 ${esc(red.tag)}"><span class="mc-hub-vs-side is-blue"><b>${esc(blue.tag)}</b><small>${esc(blue.ctrl)}</small></span><span class="mc-hub-vs-sep">VS</span><span class="mc-hub-vs-side is-red"><b>${esc(red.tag)}</b><small>${esc(red.ctrl)}</small></span></span>`;
  }

  notify(message) {
    this.notice = message;
    const status = this.overlay?.querySelector('[data-hub-notice]');
    if (status) { status.hidden = !message; status.textContent = message; }
  }

  launch(seriesOptions = null) {
    if (this.resumeActiveMatchIfNeeded()) return false;
    for (const sideKey of ['blueTeam', 'redTeam']) {
      const pid = this.config[sideKey]?.preset_id;
      if (pid && this.config.teamOverrides?.[pid]) {
        this.config[sideKey] = clone(this.config.teamOverrides[pid]);
      }
    }
    this.syncSeatProfilesToStage();
    const pending = this.pendingCalendarLaunch;
    if (pending && !seriesOptions) {
      this.tabs.calendar.reconcileSchedule(this.config);
      const match = this.calendarMatch(pending.id);
      const { blueTeam, redTeam, currentDate } = this.config;
      if (!match || match.pending || match.date !== pending.date || currentDate !== pending.date
        || matchPairKey(match) !== matchPairKey(pending)
        || blueTeam?.team_tag !== pending.blue || redTeam?.team_tag !== pending.red
        || blueTeam?.preset_id !== pending.bluePreset || redTeam?.preset_id !== pending.redPreset) {
        return this.cancelCalendarLaunch('日期、对阵或席位已变更，请从日历重新打开。');
      }
      const issue = this.calendarMatchChangeIssue(match) || this.calendarMatchReplayIssue(match);
      if (issue) return this.cancelCalendarLaunch(issue);
      if (!this.canOpenCareerMatchDate(match.date)) return;
      seriesOptions = { matchId: match.id, roundLabel: match.round ?? '', format: match.format || this.config.seriesFormat || 'BO3',
        startingScore: match.format === 'BO5' ? seriesStartingScore(match.startingScore, pending) : null,
        bracketRef: match.bracketRef ?? null };
    }
    const issues = launchIssues(this.config, this.stage, this.profiles, this.bridgeAvailable, (team, side) => this.seatDateIssues(team, side));
    if (issues.length) { this.open('settings'); this.notify(issues.join(' ')); return; }
    this.close();
    const practice = this.practiceSeries;
    const pair = matchPairKey({ blue: this.config.blueTeam?.team_tag, red: this.config.redTeam?.team_tag });
    const practiceOptions = practice?.date === this.selection.currentDate && practice.pair === pair ? practice.options : null;
    const resolvedSeries = seriesOptions ?? practiceOptions ?? { format: this.config.seriesFormat || 'BO3' };
    this.practiceSeries = null;
    this.tacticalBoard?.mount?.(this.mountRoot);
    this.pure.start(this.config, this.stage, resolvedSeries);
    this.syncTacticalBoardVisibility();
    this.pendingCalendarLaunch = null;
  }

  render() {
    const root = this.overlay;
    if (!root || root.classList.contains('mc-hidden')) return;
    const stage = this.stage;
    const stagePool = buildStageChampionPool(this.champions, stage);
    const options = {
      stage, stagePool, champions: this.champions, saved: this.config, presets: this.profiles, allPresets: this.presets, bridgeAvailable: this.bridgeAvailable,
      activeMatch: this.hasUnfinishedActiveMatch(),
      resume: () => { this.close(); this.pure.resume(); },
      persistLinked: () => this.persist({ linked: true }),
      seatDateIssues: (team, side) => this.seatDateIssues(team, side), profilesResolved: true,
      ineligiblePlayers: (team) => this.calendar.ineligiblePlayers(team, this.selection.currentDate),
      careerScheduleReady: Array.isArray(this.careerSchedule),
      seriesInProgress: this.isSeriesInProgress(),
      casterPreferences: this.config.casterPreferences,
      onSaveCasterPreferences: (nextPrefs) => this.saveCasterPreferences(nextPrefs),
      onJumpToDate: (date) => {
        if (this.browseCalendarDate(date)) {
          this.tabs.calendar.subTab = 'calendar';
          this.open('calendar');
        }
      },
    };
    const tab = this.tabs[this.tab];
    const careerEnabled = Boolean(this.config.careerMode?.enabled);
    const inspection = this.tab === 'calendar' ? this.careerInspection : null;
    const viewed = inspection ?? this.selection;
    const careerView = careerEnabled ? { date: viewed.currentDate, stage: viewed.stage,
      check: inspection ? this.getCareerDateCheck(inspection.currentDate) : null } : null;
    const dateNote = [!viewed.stageDated && '赛段边界使用导航模板', !viewed.patchCovered && '补丁使用赛段基线', !viewed.rosterCovered && 'LPL 使用赛段名单'].filter(Boolean);
    const dateTitle = careerEnabled ? '选择预览日期，不会推进生涯' : '年月日总控：切换任意日期';
    const dateControl = `<label class="mc-date-pill" for="mc-current-date" title="${esc([dateTitle, ...(dateNote.length ? [`${dateNote.join('；')}，非逐日史料。`] : [])].join(' · '))}"><span>${careerEnabled ? '预览日期' : '跳转日期'}</span><input class="mc-date-pill-input" id="mc-current-date" type="date" min="${DATE_MIN}" max="${DATE_MAX}" value="${esc(viewed.currentDate)}"></label>`;
    const content = this.tab === 'calendar'
      ? tab.render(stage, stagePool, this.config.teamOverrides, this.selection.currentDate, this.config.calendarDrawOverrides, this.config.matchResults, this.config.careerMode, dateControl, careerView, { lazyPanels: true, displayFilters: this.config.calendarDisplayFilters, customCasterMilestones: this.config.casterPreferences?.customMilestones || [] })
      : tab.render(options);
    const hasActiveMatch = this.pure.hasActiveMatch();
    const activeSeriesLabel = this.pure.series?.phase === 'IN_GAME' && this.pure.board
      ? `（第 ${this.pure.series.currentGame} 局 · 蓝 ${this.pure.board.blueTeam?.team_tag || ''} vs 红 ${this.pure.board.redTeam?.team_tag || ''}）`
      : '';
    const playIcon = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
    const resumeBtn = hasActiveMatch
      ? `<button type="button" class="mc-hub-gold-btn mc-hub-resume-btn" data-hub-resume title="${esc(`返回比赛${activeSeriesLabel}`)}" aria-label="${esc(`返回比赛${activeSeriesLabel}`)}">${playIcon}<span>返回比赛</span></button>`
      : '';
    const showQuickStart = !hasActiveMatch || Boolean(this.pendingCalendarLaunch);
    const soundOn = this.config.soundEnabled !== false;
    const soundIcon = soundOn
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
    const boardIcon = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="9" x2="17" y2="9"/><line x1="7" y1="13" x2="13" y2="13"/></svg>';
    const swordIcon = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/><path d="M14.5 6.5L18 3h3v3l-3.5 3.5"/><path d="M5 14l4 4"/><path d="M7 17l-3 3"/><path d="M3 19l2 2"/></svg>';
    const closeIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    const mobileNavCalActive = this.tab === 'calendar' && this.tabs.calendar.subTab === 'calendar';
    const mobileNavMetaActive = this.tab === 'calendar' && this.tabs.calendar.subTab !== 'calendar';
    const mobileBottomNav = `<nav class="mc-mobile-bottom-nav" aria-label="移动端主导航">
      <button type="button" class="mc-mobile-nav-item ${mobileNavCalActive ? 'is-active' : ''}" data-mobile-nav-tab="calendar" data-mobile-subtab="calendar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg><span>赛程</span></button>
      <button type="button" class="mc-mobile-nav-item ${this.tab === 'teams' ? 'is-active' : ''}" data-mobile-nav-tab="teams"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg><span>人员</span></button>
      <button type="button" class="mc-mobile-nav-item ${mobileNavMetaActive ? 'is-active' : ''}" data-mobile-nav-tab="calendar" data-mobile-subtab="meta"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg><span>资料</span></button>
      <button type="button" class="mc-mobile-nav-item ${this.tab === 'settings' ? 'is-active' : ''}" data-mobile-nav-tab="settings"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg><span>设置</span></button>
    </nav>`;
    const quickStartBtn = showQuickStart
      ? `<button type="button" class="mc-hub-gold-btn" data-hub-quick-start ${inspection ? 'disabled title="请先返回当前生涯日或跳转到预览日"' : ''}>${swordIcon}<span>${hasActiveMatch ? '新开 BP' : '自由 BP'}</span></button>`
      : '';
    root.innerHTML = `<div class="mc-client-shell mc-hub-shell"><header class="mc-hub-header"><div class="mc-hub-header-main"><span class="mc-hub-brand"><img class="mc-hub-brand-icon" src="${esc(LOL_LAUNCHER_ICON_URL)}" alt="" aria-hidden="true" draggable="false" /><span>传奇永不灭</span></span><nav class="mc-hub-nav" aria-label="大厅">${Object.entries(TABS).map(([id, name]) => `<button class="mc-hub-tab-btn ${this.tab === id ? 'is-active is-pick-ready' : ''}" data-hub-tab="${id}" aria-current="${this.tab === id ? 'page' : 'false'}">${name}</button>`).join('')}</nav><div data-hub-summary class="mc-hub-summary mc-sr-only">${this.renderSummaryHtml()}</div></div><div class="mc-hub-actions">${resumeBtn}<button type="button" class="mc-hub-icon-btn" data-hub-sound-toggle aria-pressed="${soundOn}" title="${soundOn ? '关闭音效' : '开启音效'}" aria-label="${soundOn ? '关闭音效' : '开启音效'}">${soundIcon}</button><button type="button" class="mc-hub-ghost-btn" data-hub-tactical-board title="战术板">${boardIcon}<span>战术板</span></button>${quickStartBtn}<button type="button" class="mc-hub-close-btn" data-hub-close title="收起大厅" aria-label="收起大厅">${closeIcon}</button></div></header>
    <p class="mc-error-strip" data-hub-notice role="status" ${this.notice ? '' : 'hidden'}>${esc(this.notice)}</p><p class="mc-error-strip" data-hub-save-warning role="status" ${this.saveWarning ? '' : 'hidden'}>${esc(this.saveWarning)}</p><main class="mc-hub-body">${content}</main>${mobileBottomNav}${inspection ? '' : this.renderPreMatchModal()}</div>`;
    root.querySelector('[data-hub-close]').onclick = () => this.close();
    root.querySelector('[data-hub-sound-toggle]')?.addEventListener('click', () => {
      this.config.soundEnabled = this.config.soundEnabled === false;
      setGlobalSoundEnabled(this.config.soundEnabled);
      this.persist({ preferencesOnly: true });
      this.render();
    });
    root.querySelectorAll('[data-mobile-nav-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetTab = btn.dataset.mobileNavTab;
        const targetSub = btn.dataset.mobileSubtab;
        if (this.tab === 'settings' && targetTab !== 'settings') this.tabs.settings.abort();
        this.notice = '';
        if (targetTab === 'calendar' && targetSub) this.tabs.calendar.subTab = targetSub;
        this.open(targetTab);
      });
    });
    root.querySelector('[data-hub-tactical-board]')?.addEventListener('click', () => this.toggleTacticalBoard());
    root.querySelector('[data-hub-resume]')?.addEventListener('click', () => { this.close(); this.pure.resume(); });
    const quickStart = root.querySelector('[data-hub-quick-start]');
    if (quickStart) {
      quickStart.onclick = () => this.launch();
      if (this.pendingCalendarLaunch) {
        const { date, blue, red } = this.pendingCalendarLaunch;
        quickStart.textContent = '继续日历比赛';
        const launch = root.querySelector('[data-hub-launch]');
        if (launch) launch.textContent = `继续日历比赛 · ${date} ${blue} vs ${red}`;
        quickStart.insertAdjacentHTML('afterend', '<button class="mc-tool-btn" data-cancel-calendar-launch>改为自由对练</button>');
        const cancelBtn = root.querySelector('[data-cancel-calendar-launch]');
        if (cancelBtn) cancelBtn.onclick = () => this.cancelCalendarLaunch();
      }
    }
    root.querySelectorAll('[data-hub-tab]').forEach((button) => {
      button.onclick = () => {
        if (this.tab === 'settings' && button.dataset.hubTab !== 'settings') this.tabs.settings.abort();
        this.notice = '';
        this.open(button.dataset.hubTab);
      };
    });
    if (this.tab === 'calendar') {
      const dateInput = root.querySelector('#mc-current-date');
      if (dateInput) dateInput.onchange = () => { if (!this.browseCalendarDate(dateInput.value)) dateInput.value = viewed.currentDate; };
      root.querySelector('[data-cal-career-jump]')?.addEventListener('click', () => this.jumpToCareerInspection());
      root.querySelector('[data-cal-career-today]')?.addEventListener('click', () => this.browseCalendarDate(this.selection.currentDate));
      tab.bind(root, {
        onStage: (id) => {
          const date = this.calendar.dateForStage(id);
          if (date) return this.browseCalendarDate(date, id);
        },
        onDate: (date, stageId) => this.browseCalendarDate(date, stageId),
        onGoTeams: () => this.open('teams'),
        onOpenCasterArchive: (casterId) => this.openCasterArchive(casterId),
        onLoadMatch: (b, r, options) => this.loadMatch(b, r, options),
        onOpenMatch: (match) => this.openPreMatch(match),
        onDrawOverride: (stageId, pairs) => {
          if (!this.changeCalendarPairs(stageId, pairs)) return;
          this.notify('已将抽签/对阵结果同步至日历赛程。');
          if (this.tab === 'calendar') this.render();
        },
        onResetDrawOverride: (overrideKey) => {
          if (!this.restoreCalendarPair(overrideKey)) return;
          this.notify('已撤销该场次的手动替换，恢复按当前赛程计算。');
          if (this.tab === 'calendar') this.render();
        },
        onSetBracketBoard: (stageId, board) => this.setCalendarBracket(stageId, board),
        onSetWorldsGroups: (stageId, draw) => this.setCalendarWorldsGroups(stageId, draw),
        onBracketWinner: (stageId, slot, pair, winner, board) => this.selectCalendarBracketWinner(stageId, slot, pair, winner, board),
        onSkipMatch: (match, manualChoice) => this.skipMatch(match, manualChoice),
        onResetMatchResult: (matchId) => this.resetMatchResult(matchId),
        onAnthemNext: () => { this.syncCalendarMatchDayAnthem({ forceNext: true }); this.render(); },
        onAnthemStop: () => { stopAnthem(); this._lastAnthemDate = ''; this.render(); },
        onCalendarDisplayFiltersChange: (next) => {
          this.config.calendarDisplayFilters = normalizeCalendarDisplayFilters(next);
          this.persist({ preferencesOnly: true });
          if (this.tab === 'calendar') this.render();
        },
        onRefresh: ({ persist = true } = {}) => {
          if (this.tabs.calendar !== tab) return;
          if (persist && !(this.tab === 'calendar' && this.careerInspection)) this.persist();
          if (this.tab === 'calendar' || this.tab === 'settings') this.render();
        },
      });
    } else tab.bind(root, {
      ...options, timeline: this.timeline, champions: this.champions, schedule: this.careerSchedule, setDate: (date, stageId) => this.setDate(date, stageId),
      refresh: () => { if (this.tabs[this.tab] === tab) this.render(); },
      persist: () => this.persist(), persistPreferences: () => this.persist({ preferencesOnly: true }),
      notify: (message) => this.notify(message), setTeam: (side, team) => this.setTeam(side, team),
      updateSummary: () => { const el = root.querySelector('[data-hub-summary]'); if (el) el.innerHTML = this.renderSummaryHtml(); },
      customize: (side) => { this.tabs.teams.subTab = 'teams'; this.tabs.teams.editSide = side; this.open('teams'); }, launch: () => this.launch(),
      onSignTalentPlayer: (payload) => this.signTalentPlayer(payload),
      onOpenTeam: (presetId) => {
        const target = this.presets.find((p) => p.preset_id === presetId);
        if (target && !this.profiles.some((p) => p.preset_id === presetId)) {
          const targetDate = target.active_from || this.calendar.dateForStage(target.stage_ids?.[0]) || (target.season === 'S6' ? '2016-10-01' : '');
          if (targetDate && !this.config.careerMode?.enabled) {
            this.setDate(targetDate);
          } else {
            this.config.showCrossEraPresets = true;
            this.persist({ preferencesOnly: true });
          }
        }
        this.tabs.teams.openTeamPreset(presetId);
        this.render();
      },
      resetCalendarProgress: () => this.resetCalendarProgress(),
    });
    this.bindPreMatchModal(root);
  }
}
