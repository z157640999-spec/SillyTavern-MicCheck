/**
 * 隐藏式后续赛季（S10–S16）日历底座（纯 ESM，零副作用，不依赖 fetch）
 * 默认完全隐藏（FUTURE_SEASONS_VISIBLE = false），未显式传 { includeHidden: true } 时绝不暴露给大厅日历 UI。
 */

import { FUTURE_TIMELINE_META } from './future_calendar_data.js';

export const FUTURE_SEASONS_VISIBLE = false;
export const FUTURE_SEASON_IDS = Object.freeze(['S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16']);
export const FUTURE_DATE_MIN = '2020-01-01';
export const FUTURE_DATE_MAX = '2026-12-31';

const FUTURE_SEASON_SET = new Set(FUTURE_SEASON_IDS);

function normalizeSeasonId(season) {
  const raw = String(season ?? '').trim().toUpperCase();
  const m = raw.match(/^S0?(\d{1,2})$/);
  return m ? `S${Number(m[1])}` : raw;
}

function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** @type {Record<string, any>} */
export const FUTURE_CALENDAR_SEASONS = {};

/**
 * 注册或更新某个后续赛季（S10–S16）的隐藏日历骨架。
 * @param {object} seasonData
 */
export function registerFutureSeasonCalendar(seasonData) {
  if (!seasonData || typeof seasonData !== 'object') {
    throw new Error('registerFutureSeasonCalendar requires a seasonData object');
  }
  const season = normalizeSeasonId(seasonData.season);
  if (!FUTURE_SEASON_SET.has(season)) {
    throw new Error(`Invalid future season id: ${seasonData.season}`);
  }
  const entry = {
    ...seasonData,
    season,
    hidden: seasonData.hidden ?? true,
    visibleInUi: seasonData.visibleInUi ?? false,
    stages: Array.isArray(seasonData.stages) ? seasonData.stages.map((s) => ({ ...s })) : [],
  };
  FUTURE_CALENDAR_SEASONS[season] = entry;
  return entry;
}

// 从同步底座数据初始化（阶段 1 为空对象，后续阶段逐季填入后自动加载）
for (const seasonData of Object.values(FUTURE_TIMELINE_META.seasons || {})) {
  if (seasonData && typeof seasonData === 'object') {
    registerFutureSeasonCalendar(seasonData);
  }
}

/**
 * 判断某赛季是否处于隐藏状态（S10–S16 默认返回 true）。
 * @param {string} season
 * @returns {boolean}
 */
export function isFutureSeasonHidden(season) {
  const id = normalizeSeasonId(season);
  if (!FUTURE_SEASON_SET.has(id)) return false;
  const entry = FUTURE_CALENDAR_SEASONS[id];
  if (!entry) return true;
  if (entry.hidden === false && entry.visibleInUi === true) return false;
  return true;
}

/**
 * 获取已录入的后续赛季日历骨架。
 * 默认返回 []；仅当显式传入 { includeHidden: true } 时才返回隐藏赛季。
 * @param {{ includeHidden?: boolean }} [options]
 */
export function getHiddenFutureSeasons({ includeHidden = FUTURE_SEASONS_VISIBLE } = {}) {
  const out = [];
  for (const id of FUTURE_SEASON_IDS) {
    const entry = FUTURE_CALENDAR_SEASONS[id];
    if (!entry) continue;
    if (!includeHidden && isFutureSeasonHidden(id)) continue;
    out.push(entry);
  }
  return out;
}

/**
 * 获取指定后续赛季的赛段列表。默认隐藏并返回 []。
 * @param {string} season
 * @param {{ includeHidden?: boolean }} [options]
 */
export function getFutureStagesForSeason(season, { includeHidden = FUTURE_SEASONS_VISIBLE } = {}) {
  const id = normalizeSeasonId(season);
  if (!FUTURE_SEASON_SET.has(id)) return [];
  if (!includeHidden && isFutureSeasonHidden(id)) return [];
  const entry = FUTURE_CALENDAR_SEASONS[id];
  return entry && Array.isArray(entry.stages) ? entry.stages : [];
}

/**
 * 按 ISO 日期解析对应的隐藏后续赛季赛段。默认隐藏并返回 null。
 * @param {string} date
 * @param {{ includeHidden?: boolean }} [options]
 */
export function resolveFutureStageByDate(date, { includeHidden = FUTURE_SEASONS_VISIBLE } = {}) {
  if (!isIsoDate(date) || date < FUTURE_DATE_MIN || date > FUTURE_DATE_MAX) return null;
  const seasons = getHiddenFutureSeasons({ includeHidden });
  for (const seasonEntry of seasons) {
    for (const stage of seasonEntry.stages || []) {
      const from = stage.activeFrom || stage.startDate;
      const to = stage.activeTo || stage.endDate;
      if (isIsoDate(from) && isIsoDate(to) && from <= date && date <= to) {
        return { season: seasonEntry.season, ...stage };
      }
    }
  }
  return null;
}
