/**
 * 解说日历与隐形日历引擎 (Caster Calendar & Hidden Calendar Archive Engine)
 * 纯 ESM、零 DOM/fetch 副作用。
 * 严格区分 S6–S9（2016-01-01 ~ 2019-12-31）主日历可见记录与跨期隐形日历归档（PRE_S6 / FUTURE_S10_PLUS）。
 */

import {
  CASTERS,
  CASTERS_BY_ID,
  CASTER_PAIRINGS,
  CASTER_RETIREMENT_META,
  applyCasterOverrides,
  getCasterCareerStatus,
  isCasterActiveOn,
} from './caster_data.js';
import { CASTER_SEASON_S6 } from './caster_seasons/s06.js';
import { CASTER_SEASON_S7 } from './caster_seasons/s07.js';
import { CASTER_SEASON_S8 } from './caster_seasons/s08.js';
import { CASTER_SEASON_S9 } from './caster_seasons/s09.js';

export const MAIN_CALENDAR_DATE_MIN = '2016-01-01';
export const MAIN_CALENDAR_DATE_MAX = '2019-12-31';

export const CASTER_SEASON_ARCHIVES = Object.freeze({
  S6: CASTER_SEASON_S6,
  S7: CASTER_SEASON_S7,
  S8: CASTER_SEASON_S8,
  S9: CASTER_SEASON_S9,
});

const SEASON_KEYS = Object.freeze(['S6', 'S7', 'S8', 'S9']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const VALID_MILESTONE_TYPES = new Set(['debut', 'milestone', 'farewell']);

function isValidIsoDate(value) {
  const str = String(value || '').trim();
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

/**
 * 判定日期所属的隐形日历分区
 * @param {string} date 'YYYY-MM-DD'
 * @returns {'PRE_S6' | 'FUTURE_S10_PLUS' | null}
 */
export function getHiddenBucketForDate(date) {
  const clean = String(date || '').trim();
  if (!isValidIsoDate(clean)) return null;
  if (clean < MAIN_CALENDAR_DATE_MIN) return 'PRE_S6';
  if (clean > MAIN_CALENDAR_DATE_MAX) return 'FUTURE_S10_PLUS';
  return null;
}

function enrichMilestone(milestone) {
  const caster = milestone?.casterId && !FORBIDDEN_KEYS.has(milestone.casterId)
    ? CASTERS_BY_ID[milestone.casterId]
    : null;
  return {
    ...milestone,
    casterName: caster?.name || milestone?.casterId || '',
    casterNickname: caster?.nickname || caster?.name || '',
    casterRegion: caster?.region || '',
    casterRole: caster?.role || '',
  };
}

function buildAllBaseMilestones() {
  const list = [];
  const seenKeys = new Set();
  for (const season of SEASON_KEYS) {
    const archive = CASTER_SEASON_ARCHIVES[season];
    for (const m of archive?.milestones || []) {
      const bucket = m.hiddenCalendarBucket !== undefined
        ? m.hiddenCalendarBucket
        : getHiddenBucketForDate(m.date);
      const visible = typeof m.visibleInMainCalendar === 'boolean'
        ? m.visibleInMainCalendar
        : bucket === null;
      list.push(Object.freeze({
        ...m,
        season,
        hiddenCalendarBucket: bucket,
        visibleInMainCalendar: visible,
      }));
      seenKeys.add(`${m.casterId}|${m.type}|${m.date}`);
    }
  }
  // 将 CASTER_RETIREMENT_META 中全部退役/离任具体日期统一标注进主控日历隐藏层（与首秀相同的标法，自动去重）
  for (const [casterId, meta] of Object.entries(CASTER_RETIREMENT_META)) {
    const key = `${casterId}|farewell|${meta.retiredDate}`;
    if (seenKeys.has(key)) continue;
    const caster = CASTERS_BY_ID[casterId];
    if (!caster || !isValidIsoDate(meta.retiredDate)) continue;
    const bucket = getHiddenBucketForDate(meta.retiredDate);
    const verb = meta.retiredStatus === 'retired' ? '退役' : '离任';
    list.push(Object.freeze({
      id: `caster_ret_${meta.retiredSeason.toLowerCase()}_${casterId}_farewell`,
      casterId,
      season: meta.retiredSeason,
      date: meta.retiredDate,
      type: 'farewell',
      label: `${caster.name} ${meta.retiredSeason} ${verb}`,
      detail: `${meta.retiredNote}（主控日历隐藏标注）`,
      visibleInMainCalendar: bucket === null,
      hiddenCalendarBucket: bucket,
      approx: false,
    }));
    seenKeys.add(key);
  }
  list.sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
  return Object.freeze(list);
}

export const ALL_CASTER_MILESTONES = buildAllBaseMilestones();
export const VISIBLE_CASTER_MILESTONES = Object.freeze(
  ALL_CASTER_MILESTONES.filter((m) => m.visibleInMainCalendar === true),
);
export const HIDDEN_CASTER_MILESTONES = Object.freeze(
  ALL_CASTER_MILESTONES.filter((m) => m.visibleInMainCalendar === false),
);

/**
 * 安全校验用户新增的自定义首秀/里程碑（允许超出 2016-01-01 ~ 2019-12-31）
 * 自动判定 visibleInMainCalendar 与 hiddenCalendarBucket。
 */
export function normalizeCustomCasterMilestones(raw) {
  if (!Array.isArray(raw)) return [];
  const result = [];
  const seenIds = new Set();

  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const casterId = typeof item.casterId === 'string' ? item.casterId.trim() : '';
    if (!casterId || FORBIDDEN_KEYS.has(casterId) || !Object.prototype.hasOwnProperty.call(CASTERS_BY_ID, casterId)) {
      continue;
    }
    const date = typeof item.date === 'string' ? item.date.trim() : '';
    if (!isValidIsoDate(date)) continue;
    const label = typeof item.label === 'string' ? item.label.trim().slice(0, 120) : '';
    if (!label) continue;
    const rawType = typeof item.type === 'string' ? item.type.trim().toLowerCase() : 'milestone';
    const type = VALID_MILESTONE_TYPES.has(rawType) ? rawType : 'milestone';
    const detail = typeof item.detail === 'string' ? item.detail.trim().slice(0, 600) : '';
    const hiddenCalendarBucket = getHiddenBucketForDate(date);
    const visibleInMainCalendar = hiddenCalendarBucket === null;
    const rawId = typeof item.id === 'string' ? item.id.trim() : '';
    let id = rawId && !FORBIDDEN_KEYS.has(rawId)
      ? rawId
      : `custom_${casterId}_${date}_${type}_${i}`;
    while (seenIds.has(id)) {
      id = `${id}_${seenIds.size}`;
    }
    seenIds.add(id);

    result.push({
      id,
      casterId,
      date,
      type,
      label,
      detail,
      visibleInMainCalendar,
      hiddenCalendarBucket,
      approx: Boolean(item.approx),
      isCustom: true,
    });
  }

  result.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return result;
}

function mergeMilestones(baseMilestones, customMilestones) {
  const custom = normalizeCustomCasterMilestones(customMilestones);
  if (!custom.length) return baseMilestones;
  return [...baseMilestones, ...custom]
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
}

/**
 * 查询指定日期的解说日历事件（默认仅主日历可见记录）
 */
export function getCasterCalendarEventsForDate(date, { includeHidden = false, customMilestones = [] } = {}) {
  const clean = String(date || '').trim();
  if (!isValidIsoDate(clean)) return [];
  const source = mergeMilestones(
    includeHidden ? ALL_CASTER_MILESTONES : VISIBLE_CASTER_MILESTONES,
    customMilestones,
  );
  return source
    .filter((m) => m.date === clean && (includeHidden || m.visibleInMainCalendar === true))
    .map(enrichMilestone);
}

/**
 * 返回隐形日历标注列表（支持按 PRE_S6 / FUTURE_S10_PLUS 或 casterId 过滤）
 */
export function getHiddenCasterCalendarEvents({ bucket = null, casterId = null, customMilestones = [] } = {}) {
  const cleanBucket = bucket ? String(bucket).trim().toUpperCase() : null;
  const cleanCasterId = casterId ? String(casterId).trim() : null;
  const customHidden = normalizeCustomCasterMilestones(customMilestones)
    .filter((m) => m.visibleInMainCalendar === false);
  const source = [...HIDDEN_CASTER_MILESTONES, ...customHidden]
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));

  return source
    .filter((m) => {
      if (cleanBucket && m.hiddenCalendarBucket !== cleanBucket) return false;
      if (cleanCasterId && m.casterId !== cleanCasterId) return false;
      return true;
    })
    .map(enrichMilestone);
}

/**
 * 返回主日历可见事件的日期映射表 { [YYYY-MM-DD]: Array<enrichedMilestone> }
 */
export function getCasterMilestoneDatesMap({ customMilestones = [] } = {}) {
  const map = {};
  const source = mergeMilestones(
    VISIBLE_CASTER_MILESTONES,
    normalizeCustomCasterMilestones(customMilestones).filter((m) => m.visibleInMainCalendar === true),
  );
  for (const m of source) {
    if (!m.visibleInMainCalendar) continue;
    if (!map[m.date]) map[m.date] = [];
    map[m.date].push(enrichMilestone(m));
  }
  return map;
}

/**
 * 返回单个解说的完整档案对象
 */
export function getCasterArchiveEntry(casterId, { season = null, casterOverrides = null, customMilestones = [] } = {}) {
  const cleanId = typeof casterId === 'string' ? casterId.trim() : '';
  if (!cleanId || FORBIDDEN_KEYS.has(cleanId) || !Object.prototype.hasOwnProperty.call(CASTERS_BY_ID, cleanId)) {
    return null;
  }
  const base = CASTERS_BY_ID[cleanId];
  const merged = applyCasterOverrides(base, casterOverrides);
  const isOverridden = Boolean(merged.isOverridden);

  const seasonNotes = {};
  let primaryDebutNote = null;
  for (const s of SEASON_KEYS) {
    const note = CASTER_SEASON_ARCHIVES[s]?.casterNotes?.[cleanId];
    if (note) {
      seasonNotes[s] = { ...note };
      if (!primaryDebutNote && note.debutDate) {
        primaryDebutNote = note;
      }
    }
  }

  const normalizedCustom = normalizeCustomCasterMilestones(customMilestones)
    .filter((m) => m.casterId === cleanId);
  const allForCaster = [
    ...ALL_CASTER_MILESTONES.filter((m) => m.casterId === cleanId),
    ...normalizedCustom,
  ].sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));

  const visibleMilestones = allForCaster.filter((m) => m.visibleInMainCalendar === true).map(enrichMilestone);
  const hiddenMilestones = allForCaster.filter((m) => m.visibleInMainCalendar === false).map(enrichMilestone);

  const fallbackDebutMilestone = allForCaster.find((m) => m.type === 'debut') || null;
  const debutDate = primaryDebutNote?.debutDate || fallbackDebutMilestone?.date || '';
  const debutSeason = primaryDebutNote?.debutSeason || '';
  const debutApprox = Boolean(primaryDebutNote?.debutApprox ?? fallbackDebutMilestone?.approx ?? false);
  const debutLabel = primaryDebutNote?.debutLabel || fallbackDebutMilestone?.label || '';
  const hiddenCalendarBucket = debutDate ? getHiddenBucketForDate(debutDate) : null;
  const debutInMainCalendar = Boolean(debutDate) && hiddenCalendarBucket === null;

  const selectedSeason = season && SEASON_KEYS.includes(String(season).trim().toUpperCase())
    ? String(season).trim().toUpperCase()
    : null;
  const selectedSeasonNote = selectedSeason ? (seasonNotes[selectedSeason] || null) : null;
  const activeInSeason = selectedSeason ? isCasterActiveOn(base, { season: selectedSeason }) : true;

  const pairings = CASTER_PAIRINGS
    .filter((p) => Array.isArray(p.members) && p.members.includes(cleanId))
    .map((p) => ({ ...p, members: [...p.members] }));
  const careerStatus = getCasterCareerStatus(base);

  return {
    ...merged,
    ...(Array.isArray(merged.catchphrases) ? { catchphrases: [...merged.catchphrases] } : {}),
    isOverridden,
    careerStatus,
    isRetired: careerStatus.isRetired,
    retiredSeason: careerStatus.retiredSeason,
    retiredDate: careerStatus.retiredDate,
    retiredStatus: careerStatus.retiredStatus,
    retiredNote: careerStatus.retiredNote,
    seasonNotes,
    selectedSeason,
    selectedSeasonNote,
    activeInSeason,
    debutDate,
    debutSeason,
    debutApprox,
    debutLabel,
    debutInMainCalendar,
    hiddenCalendarBucket,
    visibleMilestones,
    hiddenMilestones,
    pairings,
  };
}

function matchesSearch(entry, query) {
  if (!query) return true;
  const parts = [
    entry.id,
    entry.name,
    entry.nickname,
    entry.displayName,
    entry.intlAlias,
    entry.region,
    entry.styleSummary,
    entry.draftLens,
    entry.innovationReaction,
    ...(Array.isArray(entry.catchphrases) ? entry.catchphrases : []),
    entry.debutDate,
    entry.debutSeason,
    entry.debutLabel,
  ];
  for (const note of Object.values(entry.seasonNotes || {})) {
    parts.push(note.debutLabel, note.signatureEvent, note.voiceTag);
  }
  for (const m of [...(entry.visibleMilestones || []), ...(entry.hiddenMilestones || [])]) {
    parts.push(m.label, m.detail);
  }
  const haystack = parts.filter(Boolean).join('\n').toLowerCase();
  return haystack.includes(query);
}

/**
 * 查询全部解说档案（支持按赛季、赛区、关键词过滤）
 */
export function getAllCasterArchiveEntries({
  season = null,
  region = null,
  search = '',
  casterOverrides = null,
  customMilestones = [],
} = {}) {
  const seasonFilter = season ? String(season).trim().toUpperCase() : 'ALL';
  const regionFilter = region ? String(region).trim().toUpperCase() : 'ALL';
  const query = String(search || '').trim().toLowerCase();

  const entries = CASTERS.map((c) => getCasterArchiveEntry(c.id, {
    season: SEASON_KEYS.includes(seasonFilter) ? seasonFilter : null,
    casterOverrides,
    customMilestones,
  })).filter(Boolean);

  return entries.filter((entry) => {
    if (seasonFilter && seasonFilter !== 'ALL') {
      if (!Array.isArray(entry.seasons) || !entry.seasons.includes(seasonFilter)) return false;
    }
    if (regionFilter && regionFilter !== 'ALL') {
      if (regionFilter === 'INTL' || regionFilter === 'FOREIGN') {
        if (entry.region === 'LPL') return false;
      } else if (entry.region !== regionFilter) {
        return false;
      }
    }
    return matchesSearch(entry, query);
  });
}

/**
 * 生成供 UI 展示或拷贝的解说档案简短摘要
 */
export function buildCasterArchiveExportNote(casterEntry) {
  if (!casterEntry || typeof casterEntry !== 'object') return '';
  const seasonsText = Array.isArray(casterEntry.seasons) && casterEntry.seasons.length
    ? casterEntry.seasons.join(' / ')
    : '未标注';
  const debutParts = [];
  if (casterEntry.debutDate) {
    debutParts.push(`${casterEntry.debutApprox ? '约 ' : ''}${casterEntry.debutDate}`);
  }
  if (casterEntry.debutSeason) debutParts.push(casterEntry.debutSeason);
  if (casterEntry.hiddenCalendarBucket === 'PRE_S6') debutParts.push('隐形日历: PRE_S6');
  else if (casterEntry.hiddenCalendarBucket === 'FUTURE_S10_PLUS') debutParts.push('隐形日历: FUTURE_S10_PLUS');
  const debutLine = [debutParts.join(' · '), casterEntry.debutLabel].filter(Boolean).join('｜') || '未标注';

  const lines = [
    `【解说档案】${casterEntry.displayName || casterEntry.name}${casterEntry.isOverridden ? '（已自定义）' : ''}`,
    `- 称号/外号：${casterEntry.nickname || casterEntry.name}｜赛区：${casterEntry.region || '未知'}｜活跃赛季：${seasonsText}`,
    `- 首秀节点：${debutLine}`,
    `- 解说风格：${casterEntry.styleSummary || '无'}`,
    `- BP 切入视角：${casterEntry.draftLens || '无'}`,
  ];
  if (Array.isArray(casterEntry.catchphrases) && casterEntry.catchphrases.length) {
    lines.push(`- 经典语感：${casterEntry.catchphrases.map((p) => `“${p}”`).join(' / ')}`);
  }
  if (casterEntry.innovationReaction) {
    lines.push(`- 科研反应：${casterEntry.innovationReaction}`);
  }
  if (casterEntry.selectedSeasonNote?.signatureEvent) {
    lines.push(`- ${casterEntry.selectedSeason} 代表事件：${casterEntry.selectedSeasonNote.signatureEvent}`);
  }
  return lines.join('\n');
}
