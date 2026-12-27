import {
  getHiddenFutureSeasons,
  resolveFutureStageByDate,
} from './future_calendar.js';
import {
  ALL_CASTER_MILESTONES,
  getCasterCalendarEventsForDate,
  getHiddenBucketForDate,
  getHiddenCasterCalendarEvents,
  normalizeCustomCasterMilestones,
} from './caster_calendar.js';
import {
  CHAMPION_TIMELINE_EVENTS,
  LOCKED_TOURNAMENT_PATCH_WINDOWS,
  PATCH_REALMS,
  SYSTEM_PATCH_CATEGORIES,
  SYSTEM_PATCH_EVENTS,
  getActiveRealmPatches,
  getPatchScheduleForRealm,
  getRealmDateForPatch,
  getRealmEventsForDate,
  getSystemEventsForDate,
  getSystemEventsForSeason,
  resolveActiveRiftMechanics,
} from './timeline_rules.js';

export {
  CHAMPION_TIMELINE_EVENTS,
  LOCKED_TOURNAMENT_PATCH_WINDOWS,
  PATCH_REALMS,
  SYSTEM_PATCH_CATEGORIES,
  SYSTEM_PATCH_EVENTS,
  getActiveRealmPatches,
  getPatchScheduleForRealm,
  getRealmDateForPatch,
  getRealmEventsForDate,
  getSystemEventsForDate,
  getSystemEventsForSeason,
  resolveActiveRiftMechanics,
};
export const DATE_MIN = '2016-01-01';
export const DATE_MAX = '2019-12-31';
export const DEFAULT_DATE = '2017-10-01';

// UI navigation defaults, not claims about real tournament opening days.
const TEMPLATE = { SPRING_REG: '01-01', SPRING_PO: '04-15', MSI: '05-01', SUMMER_REG: '06-01', SUMMER_PO: '08-15', WORLDS: '09-25' };
const contains = (window, date) => window.activeFrom <= date && date <= window.activeTo;
const norm = (name) => String(name ?? '').normalize('NFKC').trim().toLowerCase();
const seasonYear = (season) => 2010 + Number(season.slice(1));
const overlap = (left, right) => left.activeFrom <= right.activeTo && right.activeFrom <= left.activeTo;

function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export const isCalendarDate = (value) => isIsoDate(value) && value >= DATE_MIN && value <= DATE_MAX;

function validWindows(windows, label, check = () => {}) {
  if (!Array.isArray(windows)) throw new Error(`${label} 必须是数组`);
  for (const window of windows) {
    if (!isCalendarDate(window?.activeFrom) || !isCalendarDate(window?.activeTo) || window.activeTo < window.activeFrom) {
      throw new Error(`${label} 日期区间无效（起止日均包含）`);
    }
    check(window);
  }
  return [...windows].sort((a, b) => a.activeFrom.localeCompare(b.activeFrom));
}
function rejectOverlap(windows, label, relevant = () => true) {
  for (let i = 0; i < windows.length; i++) {
    for (let j = i + 1; j < windows.length && windows[j].activeFrom <= windows[i].activeTo; j++) {
      if (relevant(windows[i], windows[j]) && overlap(windows[i], windows[j])) throw new Error(`${label} 存在重叠区间`);
    }
  }
}

export function createCalendarMaster(timeline, presets, data = {}, champions) {
  const starts = data.stageStarts ?? {};
  for (const id of Object.keys(starts)) if (!timeline.some((stage) => stage.id === id)) throw new Error(`未知赛段 ${id}`);
  const bySeason = new Map();
  for (const stage of timeline) {
    const year = seasonYear(stage.season);
    const suffix = stage.id.slice(stage.season.length + 1);
    const activeFrom = starts[stage.id] ?? `${year}-${TEMPLATE[suffix]}`;
    if (!isCalendarDate(activeFrom) || Number(activeFrom.slice(0, 4)) !== year) throw new Error(`赛段 ${stage.id} 日期无效`);
    if (!bySeason.has(year)) bySeason.set(year, []);
    const season = bySeason.get(year);
    if (season.at(-1)?.activeFrom >= activeFrom) throw new Error(`赛段 ${stage.id} 日期顺序错误`);
    season.push({ stage, activeFrom });
  }
  const dateForStage = (id) => {
    for (const windows of bySeason.values()) {
      const found = windows.find(({ stage }) => stage.id === id);
      if (found) return found.activeFrom;
    }
    return undefined;
  };
  const patches = validWindows(data.patchWindows ?? [], '补丁', (window) => {
    const year = Number(window.activeFrom.slice(0, 4));
    const patch = /^([6-9])\.(0|[1-9]\d?)(?:\.\d+)?$/.exec(window.patch);
    const compatible = patch && Number(patch[1]) === year - 2010 && window.activeFrom.slice(0, 4) === window.activeTo.slice(0, 4);
    if (!compatible) throw new Error('补丁版本必须与当年赛季相符');
    if (window.eventDisabled !== undefined && (!Array.isArray(window.eventDisabled) || window.eventDisabled.some((id) => typeof id !== 'string' || !id || (champions && !Object.hasOwn(champions, id))))) throw new Error('赛事禁用项必须是英雄 ID 数组');
  });
  rejectOverlap(patches, '补丁');
  const byId = new Map(presets.map((preset) => [preset.preset_id, preset]));
  const teams = validWindows(data.lpl?.teams ?? [], 'LPL 战队', (window) => {
    const profile = byId.get(window.rosterRef);
    if (!norm(window.slotLineageId) || !norm(window.teamName) || !norm(window.teamTag) || !profile || profile.region !== 'LPL' || norm(profile.team_tag) !== norm(window.teamTag)) {
      throw new Error(`无效的 LPL 战队或 rosterRef：${window.rosterRef ?? '（空）'}`);
    }
    if ([window.activeFrom, window.activeTo].some((date) => Number(date.slice(0, 4)) !== seasonYear(profile.season))) throw new Error(`${window.rosterRef} 必须引用同年阵容；跨年请拆分`);
  });
  rejectOverlap(teams, '同一 LPL 席位或队标', (a, b) => norm(a.slotLineageId) === norm(b.slotLineageId) || norm(a.teamTag) === norm(b.teamTag));
  const coverage = validWindows(data.lpl?.coverage ?? [], 'LPL 数据覆盖');
  rejectOverlap(coverage, 'LPL 数据覆盖');
  for (const team of teams) {
    if (!coverage.some((window) => contains(window, team.activeFrom) && contains(window, team.activeTo))) throw new Error(`${team.rosterRef} 未落在 LPL 数据覆盖区间内`);
  }
  const eligibility = new Map(Object.entries(data.lpl?.playerEligibility ?? {}).map(([ign, record]) => {
    if (!norm(ign) || !record || typeof record !== 'object' || !['birthDate','eligibleFrom','firstLplAppearance'].some((key) => record[key]) ||
        ['birthDate','eligibleFrom','firstLplAppearance'].some((key) => record[key] !== undefined && !isIsoDate(record[key]))) throw new Error(`选手 ${ign} 的资格日期无效`);
    return [norm(ign), record];
  }));
  const isPlayerEligible = (ign, date, lpl) => {
    const record = eligibility.get(norm(ign));
    if (!record) return true;
    const birthday = record.birthDate && `${Number(record.birthDate.slice(0, 4)) + 17}${record.birthDate.slice(4)}`;
    return [birthday, record.eligibleFrom, lpl && record.firstLplAppearance].filter(Boolean).every((minDate) => date >= minDate);
  };
  const ineligiblePlayers = (profile, date) => Object.values(profile?.players ?? {}).filter((p) => !isPlayerEligible(p.ign, date, profile.region === 'LPL')).map((p) => p.ign);
  function resolve(date) {
    if (!isCalendarDate(date)) throw new RangeError(`日期应在 ${DATE_MIN} 至 ${DATE_MAX}，格式 YYYY-MM-DD`);
    const year = Number(date.slice(0, 4));
    const windows = bySeason.get(year);
    if (!windows?.length) throw new Error(`未安装 ${year} 赛季基线`);
    const selected = windows.findLast((window) => window.activeFrom <= date) ?? windows[0];
    const snapshot = selected.stage;
    const patchWindow = patches.find((window) => contains(window, date));
    const patch = patchWindow?.patch ?? snapshot.patch;
    const [major, minor] = patch.split('.').map(Number);
    const stage = {
      ...snapshot, currentDate: date, patch, patch_ordinal: major * 100 + minor,
      patch_covered: Boolean(patchWindow),
      draft_rule: year === 2016 ? '6ban' : '10ban',
      event_disabled: patchWindow?.eventDisabled ?? snapshot.event_disabled,
    };
    const rosterCovered = coverage.some((window) => contains(window, date));
    // 未录入 lpl.teams 时，用档案自带的存续窗口（active_from/active_to）判定当日阵容；
    // 这样收购改名可以精确到日，不必把同一批历史再抄进 calendar_config。
    const hasWindow = (preset) => Boolean(preset?.active_from || preset?.active_to);
    const inWindow = (preset) => (!preset.active_from || date >= preset.active_from) && (!preset.active_to || date <= preset.active_to);
    const activeLpl = rosterCovered
      ? teams.filter((window) => contains(window, date) && !ineligiblePlayers(byId.get(window.rosterRef), date).length)
      : presets.filter((preset) => preset.region === 'LPL' && preset.season === stage.season && (!hasWindow(preset) || inWindow(preset)) && !ineligiblePlayers(preset, date).length)
        .map((preset) => ({ slotLineageId: preset.slot_lineage_id || preset.preset_id, rosterRef: preset.preset_id, teamTag: preset.team_tag, teamName: preset.team_name }));
    const activeByRef = new Map(activeLpl.map((row) => [row.rosterRef, row]));
    const available = (preset, crossEra = false) => {
      const inStage = preset.season === stage.season && (!preset.stage_ids || preset.stage_ids.includes(stage.id));
      if (preset.region !== 'LPL') {
        if (crossEra) return true;
        // 国际队同样按存续窗口收口（允许跨年改名窗口如 S7_LZ ~ 2018-01-07 正常衔接）。
        return hasWindow(preset) ? inWindow(preset) : inStage;
      }
      if (ineligiblePlayers(preset, date).length) return false;
      if (rosterCovered) return activeByRef.has(preset.preset_id);
      return hasWindow(preset) ? inWindow(preset) : inStage;
    };
    const profiles = (crossEra = false) => presets.filter((preset) => available(preset, crossEra)).map((preset) => {
      const row = activeByRef.get(preset.preset_id);
      return row ? { ...preset, team_name: row.teamName, team_tag: row.teamTag } : preset;
    });
    return { currentDate: date, stage, patchCovered: Boolean(patchWindow), stageDated: Boolean(starts[snapshot.id] && selected.activeFrom <= date), rosterCovered, activeLpl, available, profiles };
  }
  /**
   * 主控日历统一隐藏开关：
   * - S10–S16 未开放赛季默认全部隐藏，仅在显式传 { includeHidden: true } 时返回；
   * - 解说个人首秀/告别/里程碑因信息繁杂，不在主日历 UI 显示，统一挂载在此隐藏层作为总控底座。
   */
  const getHiddenSeasons = ({ includeHidden = false } = {}) => (
    includeHidden ? getHiddenFutureSeasons({ includeHidden: true }) : []
  );
  const resolveHiddenDate = (date, { includeHidden = false } = {}) => (
    includeHidden ? resolveFutureStageByDate(date, { includeHidden: true }) : null
  );
  const getHiddenAnnotationsForDate = (date, { includeHidden = false, customMilestones = [] } = {}) => {
    if (!includeHidden) return [];
    const casterEvents = getCasterCalendarEventsForDate(date, { includeHidden: true, customMilestones });
    const futureStage = resolveFutureStageByDate(date, { includeHidden: true });
    return casterEvents.map((ev) => ({
      ...ev,
      hidden: true,
      hiddenCalendarBucket: ev.hiddenCalendarBucket ?? getHiddenBucketForDate(ev.date) ?? 'MAIN_HIDDEN',
      futureStageId: futureStage?.id ?? null,
    }));
  };
  const getAllHiddenAnnotations = ({ includeHidden = false, bucket = null, casterId = null, customMilestones = [] } = {}) => {
    if (!includeHidden) return [];
    const cleanCustom = normalizeCustomCasterMilestones(customMilestones);
    const merged = [
      ...ALL_CASTER_MILESTONES.map((ev) => ({
        ...ev,
        hidden: true,
        hiddenCalendarBucket: ev.hiddenCalendarBucket ?? 'MAIN_HIDDEN',
      })),
      ...cleanCustom.map((ev) => ({
        ...ev,
        hidden: true,
        hiddenCalendarBucket: ev.hiddenCalendarBucket ?? 'MAIN_HIDDEN',
      })),
    ];
    return merged.filter((ev) => {
      if (bucket && ev.hiddenCalendarBucket !== bucket) return false;
      if (casterId && ev.casterId !== casterId) return false;
      return true;
    }).sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
  };
  return {
    resolve,
    dateForStage,
    ineligiblePlayers,
    getHiddenSeasons,
    resolveHiddenDate,
    getHiddenAnnotationsForDate,
    getAllHiddenAnnotations,
    getHiddenCasterCalendarEvents: (opts = {}) => (opts.includeHidden ? getHiddenCasterCalendarEvents(opts) : []),
  };
}


export function getChampionEventsForDate(date) {
  if (!isCalendarDate(date)) return [];
  return CHAMPION_TIMELINE_EVENTS.filter((ev) => ev.date === date);
}

export function getChampionEventsForSeason(season) {
  return CHAMPION_TIMELINE_EVENTS.filter((ev) => ev.season === season);
}
