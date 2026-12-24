/**
 * S6–S16 战术库统一注册中心（纯 ESM，零副作用）
 * 支持按赛季、日期（防未来剧透）、标签、关键词/英雄/战队检索，以及输出紧凑提示词文本。
 */

import { S06_TACTICS } from './tactics/s06.js';
import { S07_TACTICS } from './tactics/s07.js';
import { S08_TACTICS } from './tactics/s08.js';
import { S09_TACTICS } from './tactics/s09.js';
import { S10_TACTICS } from './tactics/s10.js';
import { S11_TACTICS } from './tactics/s11.js';
import { S12_TACTICS } from './tactics/s12.js';
import { S13_TACTICS } from './tactics/s13.js';
import { S14_TACTICS } from './tactics/s14.js';
import { S15_TACTICS } from './tactics/s15.js';
import { S16_TACTICS } from './tactics/s16.js';

export const TACTICAL_LIBRARY_SEASONS = [
  S06_TACTICS,
  S07_TACTICS,
  S08_TACTICS,
  S09_TACTICS,
  S10_TACTICS,
  S11_TACTICS,
  S12_TACTICS,
  S13_TACTICS,
  S14_TACTICS,
  S15_TACTICS,
  S16_TACTICS,
];

export const TACTIC_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'item_research', label: '出装科研', icon: '🧪', desc: '装备黑科技、版本抢跑出装与非常规合成路径' }),
  Object.freeze({ id: 'rune_research', label: '符文天赋科研', icon: '📜', desc: '非常规基石、小符文、经典符文页与天赋搭配' }),
  Object.freeze({ id: 'macro_research', label: '运营科研', icon: '🗺️', desc: '换线、兵线运营、野区动线、视野与资源置换节奏' }),
  Object.freeze({ id: 'comp_synergy', label: '阵容组合', icon: '⚔️', desc: '经典职业体系、四保一、双核、全球流、冲阵与 Poke' }),
  Object.freeze({ id: 'off_meta_lane', label: '非常规分路', icon: '🔀', desc: '黑科技摇摆位、非常规英雄落位与反常规双人路' }),
]);

export const TACTIC_CATEGORY_LABELS = Object.freeze(
  Object.fromEntries(TACTIC_CATEGORIES.map((c) => [c.id, c.label]))
);

function resolveCategoryId(category) {
  if (category == null) return null;
  const norm = normalizeText(category);
  if (!norm) return null;
  const found = TACTIC_CATEGORIES.find(
    (c) => normalizeText(c.id) === norm || normalizeText(c.label) === norm
  );
  return found ? found.id : '__UNKNOWN_CATEGORY__';
}

function normalizeSeason(season) {
  if (!season) return null;
  const raw = String(season).trim().toUpperCase();
  const m = raw.match(/^S0?(\d{1,2})$/);
  return m ? `S${Number(m[1])}` : raw;
}

function normalizeText(value) {
  return String(value ?? '').normalize('NFKC').trim().toLowerCase();
}

function isSeasonVisible(seasonEntry, includeHidden) {
  if (!seasonEntry) return false;
  if (includeHidden) return true;
  return !seasonEntry.hidden;
}

function isPlaybookVisible(seasonEntry, playbook, includeHidden) {
  if (!isSeasonVisible(seasonEntry, includeHidden)) return false;
  if (!includeHidden && playbook?.hiddenUntilReleased) return false;
  return true;
}

/**
 * 获取指定赛季的战术库模块。
 * @param {string} season
 * @param {{ includeHidden?: boolean }} [options]
 */
export function getTacticalLibraryForSeason(season, { includeHidden = false } = {}) {
  const id = normalizeSeason(season);
  if (!id) return null;
  const found = TACTICAL_LIBRARY_SEASONS.find((entry) => normalizeSeason(entry.season) === id);
  if (!found) return null;
  if (!isSeasonVisible(found, includeHidden)) return null;
  return found;
}

/**
 * 获取全部或按条件过滤后的战术条目。
 * 防剧透原则：
 * - 默认过滤掉 hidden 赛季（S10–S16）与 hiddenUntilReleased 条目，除非 includeHidden === true。
 * - 传入 date（YYYY-MM-DD）时，只返回 availableFrom <= date 的条目。
 * @param {{ season?: string | null, date?: string | null, category?: string | null, tag?: string | null, includeHidden?: boolean }} [options]
 */
export function getAllTacticalPlaybooks({ season = null, date = null, category = null, tag = null, includeHidden = false } = {}) {
  const targetSeason = normalizeSeason(season);
  const targetCategory = resolveCategoryId(category);
  const targetTag = tag ? normalizeText(tag) : null;
  const targetDate = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date.trim()) ? date.trim() : null;

  const result = [];
  for (const seasonEntry of TACTICAL_LIBRARY_SEASONS) {
    if (targetSeason && normalizeSeason(seasonEntry.season) !== targetSeason) continue;
    for (const playbook of seasonEntry.playbooks || []) {
      if (!isPlaybookVisible(seasonEntry, playbook, includeHidden)) continue;
      if (targetDate && playbook.availableFrom && playbook.availableFrom > targetDate) continue;
      if (targetCategory && playbook.category !== targetCategory) continue;
      if (targetTag) {
        const tagMatch = (playbook.tags || []).some((t) => normalizeText(t).includes(targetTag));
        const archMatch = normalizeText(playbook.archetype).includes(targetTag);
        if (!tagMatch && !archMatch) continue;
      }
      result.push(playbook);
    }
  }
  return result;
}

/**
 * 按 5 大固定分类顺序对战术条目分组。
 * @param {Array<object>} [playbooks]
 * @returns {Array<{ category: string, label: string, icon: string, items: Array<object> }>}
 */
export function groupPlaybooksByCategory(playbooks = []) {
  const list = Array.isArray(playbooks) ? playbooks : [];
  return TACTIC_CATEGORIES.map((cat) => ({
    category: cat.id,
    label: cat.label,
    icon: cat.icon,
    items: list.filter((pb) => pb && pb.category === cat.id),
  }));
}

function buildSearchableText(playbook) {
  const categoryLabel = playbook.category ? TACTIC_CATEGORY_LABELS[playbook.category] || '' : '';
  const parts = [
    playbook.id,
    playbook.season,
    playbook.category,
    categoryLabel,
    playbook.name,
    playbook.archetype,
    playbook.patchWindow,
    playbook.winCondition,
    playbook.counterplay,
    playbook.runeOrItemKey,
    ...(playbook.executionSteps || []),
    ...(playbook.representativeTeams || []),
    ...(playbook.tags || []),
  ];
  if (playbook.coreChamps && typeof playbook.coreChamps === 'object') {
    for (const champs of Object.values(playbook.coreChamps)) {
      if (Array.isArray(champs)) parts.push(...champs);
    }
  }
  if (playbook.bpPriority && typeof playbook.bpPriority === 'object') {
    for (const list of Object.values(playbook.bpPriority)) {
      if (Array.isArray(list)) parts.push(...list);
    }
  }
  return normalizeText(parts.join(' '));
}

/**
 * 按战术名、关键词、核心英雄中英文、代表战队、标签检索战术条目。
 * @param {string} query
 * @param {{ season?: string | null, date?: string | null, category?: string | null, tag?: string | null, includeHidden?: boolean }} [options]
 */
export function searchTacticalPlaybooks(query, options = {}) {
  const pool = getAllTacticalPlaybooks(options);
  const normalized = normalizeText(query);
  if (!normalized) return pool;
  const tokens = normalized.split(/\s+/).filter(Boolean);
  return pool.filter((playbook) => {
    const haystack = buildSearchableText(playbook);
    return tokens.every((token) => haystack.includes(token));
  });
}

/**
 * 将单套战术格式化为紧凑、无废话的战术参考文本，方便直接注入战术板对话 Prompt。
 * @param {object} tactic
 * @returns {string}
 */
export function formatTacticForPrompt(tactic) {
  if (!tactic || typeof tactic !== 'object') return '';
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];
  const champsLine = roles
    .map((role) => {
      const list = tactic.coreChamps?.[role];
      return Array.isArray(list) && list.length ? `${role}:${list.join('/')}` : null;
    })
    .filter(Boolean)
    .join(' | ');

  const bp = tactic.bpPriority || {};
  const bpParts = [];
  if (bp.firstPick?.length) bpParts.push(`一抢:${bp.firstPick.join('、')}`);
  if (bp.mustBan?.length) bpParts.push(`必Ban:${bp.mustBan.join('、')}`);
  if (bp.flexBaits?.length) bpParts.push(`摇摆:${bp.flexBaits.join('、')}`);

  const categoryLabel = tactic.category ? TACTIC_CATEGORY_LABELS[tactic.category] || '' : '';
  const categoryPrefix = categoryLabel ? `[${categoryLabel}] ` : '';

  const lines = [
    `${categoryPrefix}【${tactic.season || ''} 战术】${tactic.name || tactic.id || ''}（${tactic.archetype || ''}｜版本 ${tactic.patchWindow || ''}）`,
    champsLine ? `核心英雄：${champsLine}` : null,
    tactic.winCondition ? `致胜条件：${tactic.winCondition}` : null,
    Array.isArray(tactic.executionSteps) && tactic.executionSteps.length
      ? `执行节奏：${tactic.executionSteps.join(' ')}`
      : null,
    bpParts.length ? `BP要点：${bpParts.join('；')}` : null,
    tactic.runeOrItemKey ? `天赋装备：${tactic.runeOrItemKey}` : null,
    tactic.counterplay ? `反制思路：${tactic.counterplay}` : null,
    Array.isArray(tactic.representativeTeams) && tactic.representativeTeams.length
      ? `史实代表：${tactic.representativeTeams.join(' / ')}`
      : null,
  ];
  return lines.filter(Boolean).join('\n');
}
