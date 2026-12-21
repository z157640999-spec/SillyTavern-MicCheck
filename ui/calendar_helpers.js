/**
 * 日历显示筛选常量、归一函数与对阵树纯工具函数
 * 从 ui/tab_calendar_draw.js 拆分，零行为改变。
 */

import {
  matchPairKey,
  orderBracketMatches,
  scheduledMatchKey,
  teamTagKey,
} from '../engine/tournament_draw_scripts.js';

export const DEFAULT_CALENDAR_DISPLAY_FILTERS = Object.freeze({
  matches: true,
  champion: true,
  system: true,
  transfer: true,
  realmPBE: true,
  realmTR: true,
  realmCN: true,
  realmKR: true,
  hotfix: true,
});

export const CALENDAR_DISPLAY_FILTER_ITEMS = Object.freeze([
  Object.freeze({ key: 'matches', icon: '⚔️', label: '比赛日', group: 'events' }),
  Object.freeze({ key: 'champion', icon: '🔓', label: '英雄变动', group: 'events' }),
  Object.freeze({ key: 'system', icon: '🗺️', label: '机制改动', group: 'events' }),
  Object.freeze({ key: 'transfer', icon: '🔁', label: '转会/里程碑', group: 'events' }),
  Object.freeze({ key: 'realmPBE', icon: '🧪', label: '美测服', group: 'patches' }),
  Object.freeze({ key: 'realmTR', icon: '🏆', label: '比赛服', group: 'patches' }),
  Object.freeze({ key: 'realmCN', icon: '🇨🇳', label: '国服', group: 'patches' }),
  Object.freeze({ key: 'realmKR', icon: '🇰🇷', label: '韩服', group: 'patches' }),
  Object.freeze({ key: 'hotfix', icon: '⚡', label: '热修 (*)', group: 'patches' }),
]);

export function normalizeCalendarDisplayFilters(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
  const out = {};
  for (const key of Object.keys(DEFAULT_CALENDAR_DISPLAY_FILTERS)) {
    out[key] = !(src && Object.hasOwn(src, key) && src[key] === false);
  }
  return out;
}

export const CALENDAR_FILTER_PRESETS = Object.freeze({
  all: Object.freeze({ ...DEFAULT_CALENDAR_DISPLAY_FILTERS }),
  minimal: Object.freeze({
    matches: true,
    champion: false,
    system: false,
    transfer: false,
    realmPBE: false,
    realmTR: true,
    realmCN: false,
    realmKR: false,
    hotfix: false,
  }),
  patches: Object.freeze({
    matches: false,
    champion: false,
    system: false,
    transfer: false,
    realmPBE: true,
    realmTR: true,
    realmCN: true,
    realmKR: true,
    hotfix: true,
  }),
});

export const sameDisplayFilters = (a, b) => Object.keys(DEFAULT_CALENDAR_DISPLAY_FILTERS).every((k) => Boolean(a?.[k]) === Boolean(b?.[k]));
export const originalPair = (match) => ({ blue: match.blue, red: match.red });
export const findTeam = (pair, name) => [pair.blue, pair.red].find((side) => side && teamTagKey(side) === teamTagKey(name));

export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const groups = ['A', 'B', 'C', 'D'];
export const worldsGroupOf = (match) => /^W_G([A-D])_\d+$/.exec(match.bracketRef?.matchId || '')?.[1];

export function anthemLabel(state) {
  const track = state?.track;
  if (!track) return state?.status === 'failed' ? '未找到可播放的主题曲' : '';
  const prefix = state.status === 'blocked' ? '等待播放（请点击页面） · ' : state.status === 'pending' ? '载入中 · ' : '';
  return `${prefix}《${track.title}》${track.artist ? ` — ${track.artist}` : ''}`;
}

export function validWorldsGroups(draw) {
  if (!groups.every((group) => Array.isArray(draw?.[group]) && draw[group].length === 4)) return false;
  const teams = groups.flatMap((group) => draw[group]).map((team) => typeof team === 'string' ? team : team?.teamId);
  return teams.every((team) => typeof team === 'string' && teamTagKey(team)) && new Set(teams.map(teamTagKey)).size === 16;
}

// Older saves have no source draw. Recover it only when the stored group slots agree
// and identify all 16 teams; do not infer a draw from partial or conflicting pairs.
export function recoverWorldsGroups(rows, previous, derivedKeys) {
  const recovered = Object.fromEntries(groups.map((group) => [group, Array(4).fill(null)]));
  for (const raw of rows) {
    const key = scheduledMatchKey(raw);
    const pair = derivedKeys.has(key) ? previous[key] : null;
    if (!matchPairKey(pair)) continue;
    const slots = raw.groupSlots;
    if (!Array.isArray(slots) || slots.length !== 2 || !slots.every((slot) => Number.isInteger(slot) && slot >= 0 && slot < 4)) return null;
    const roster = recovered[worldsGroupOf(raw)];
    for (const [slot, team] of [[slots[0], pair.blue], [slots[1], pair.red]]) {
      if (roster[slot] && teamTagKey(roster[slot]) !== teamTagKey(team)) return null;
      roster[slot] = team;
    }
  }
  return validWorldsGroups(recovered) ? recovered : null;
}

export function sameWorldsGroups(a, b) {
  return validWorldsGroups(a) && validWorldsGroups(b)
    && groups.every((group) => a[group].every((team, slot) => teamTagKey(tag(team)) === teamTagKey(tag(b[group][slot]))));
}

export const hashSeed = (text) => {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 20161001;
};

export const phaseLabels = { SPRING_REG: '春季常规赛', SPRING_PO: '春季季后赛', MSI: 'MSI', SUMMER_REG: '夏季常规赛／洲际赛', SUMMER_PO: '夏季季后赛／冒泡赛', WORLDS: '全球总决赛' };
export const champEventMeta = {
  FORM_SHIFT: { icon: '🔧', label: '技能机制', cls: 'is-rework' },
  NEW_RELEASE: { icon: '🆕', label: '新英雄上线', cls: 'is-release' },
  PRO_UNLOCK: { icon: '🔓', label: '赛场解禁', cls: 'is-unlock' },
  REWORK: { icon: '🔧', label: '英雄重做', cls: 'is-rework' },
  EVENT_DISABLED: { icon: '🚫', label: '赛事禁用', cls: 'is-disabled' },
};
export const bracketLabels = { round1: '首轮', quarterfinal: '四分之一决赛', round2: '第二轮', semifinal: '半决赛', wildcard: '外卡赛', seedingMatch: '第五／第六名排位赛', thirdPlaceMatch: '季军赛', grandFinal: '决赛', final: '最终轮', semifinal1: '半决赛一', semifinal2: '半决赛二' };
export const roles = { Top: '上路', Jungle: '打野', Mid: '中路', ADC: '下路', Support: '辅助' };
export const split = (text) => String(text ?? '').trim().split(/[\s,，]+/).filter(Boolean);
export const tag = (value) => typeof value === 'string' ? value : value?.teamId;
export const unique = (values, message = '战队 ID 不可重复') => {
  if (new Set(values.map((value) => value.toLowerCase())).size !== values.length) throw new Error(message);
  return values;
};

export function teamEntries(text) {
  const tokens = split(text);
  const result = tokens.map((token) => {
    const [region, teamId, extra] = token.split(/[:：]/);
    if (!region || !teamId || extra !== undefined) throw new Error('队伍格式应为 赛区:战队，例如 LPL:EDG');
    return { region: region.toUpperCase(), teamId };
  });
  unique(result.map(tag));
  return result;
}
export const showEntries = (teams) => (teams || []).map((team) => typeof team === 'string' ? team : `${team.region}:${team.teamId}`).join(' ');

export function placeEntries(text) {
  const entries = split(text).map((token) => {
    const [name, place, extra] = token.split(/[:：]/);
    if (!name || !/^[1-8]$/.test(place ?? '') || extra !== undefined) throw new Error('名次格式应为 战队:名次（1–8），例如 EDG:1');
    return [name, Number(place)];
  });
  unique(entries.map(([name]) => name));
  if (entries.filter(([, place]) => place === 1).length > 1) throw new Error('每个赛季阶段只能有一支冠军队');
  return Object.fromEntries(entries);
}
export const showPlaces = (places) => Object.entries(places || {}).map(([team, place]) => `${team}:${place}`).join(' ');

export function bracketMatches(object) {
  return Object.entries(object || {}).flatMap(([key, value]) => {
    if (key === 'upperHalf' || key === 'lowerHalf') return bracketMatches(value);
    if (!value?.matchId) return [];
    return [{ ...value, label: bracketLabels[key] || value.matchId }];
  });
}

export function isBracketTarget(stageId, key) {
  if (!key.startsWith(`${stageId}:`)) return false;
  const slot = key.slice(stageId.length + 1);
  return stageId.endsWith('_WORLDS') ? /^WORLDS_(QF[1-4]|SF[12]|FINAL)$/.test(slot) : !slot.startsWith('REG_');
}

export function bracketIssue(boards) {
  for (const [stageId, board] of Object.entries(boards || {})) {
    if (board == null) continue;
    try {
      const matches = bracketMatches(board);
      if (!matches.length) throw new Error('缺少场次');
      orderBracketMatches(matches);
    } catch (error) {
      return `${stageId} 对阵树异常：${error.message}。已暂停赛果推导，请检查存档或重新生成对阵。`;
    }
  }
  return '';
}

export function resolveBracketMap(matches, winners = {}, resolveEntry = null) {
  const resolved = new Map();
  for (const match of orderBracketMatches(matches)) {
    const winnerOf = (id) => resolved.get(id)?.winner;
    const loserOf = (id) => resolved.get(id)?.loser;
    const blue = tag(match.highSeed || match.seed1) || winnerOf(match.fromWinners?.[0]) || loserOf(match.fromLosers?.[0]);
    const red = tag(match.lowSeed || match.seed2) || winnerOf(match.lowSeedFrom || match.fromWinners?.[1]) || loserOf(match.fromLosers?.[1]);
    const entry = resolveEntry?.(match, { blue, red }, resolved) || { blue, red, selected: winners[match.matchId] };
    const winner = matchPairKey(entry) ? findTeam(entry, entry.selected) : null;
    resolved.set(match.matchId, { ...entry, match, winner, loser: winner ? (winner === entry.blue ? entry.red : entry.blue) : null });
  }
  return resolved;
}

export function matchesWorldsAdvancers(board, standings) {
  if (!standings?.isComplete) return false;
  const quarters = bracketMatches(board).filter(({ matchId }) => /^WORLDS_QF[1-4]$/.test(matchId));
  if (new Set(quarters.map(({ matchId }) => matchId)).size !== 4 || quarters.length !== 4) return false;
  return standings.advancersList.every(({ group, first, second }) => {
    const upperSeed = quarters.find(({ seed1 }) => seed1?.fromGroup === group && teamTagKey(seed1.teamId) === teamTagKey(first.teamId));
    const lowerSeed = quarters.find(({ seed2 }) => seed2?.fromGroup === group && teamTagKey(seed2.teamId) === teamTagKey(second.teamId));
    const half = (match) => Number(match.matchId.at(-1)) <= 2 ? 1 : 2;
    return upperSeed && lowerSeed && half(upperSeed) !== half(lowerSeed);
  });
}

export function seriesStartingScore(score, pair) {
  if (!score || !matchPairKey(pair)) return null;
  const forTag = (team) => Object.entries(score).find(([tag]) => teamTagKey(tag) === teamTagKey(team))?.[1];
  const blue = forTag(pair.blue), red = forTag(pair.red);
  if (![blue, red].every((v) => v === 0 || v === 1)) return null;
  return blue || red ? { [pair.blue]: blue, [pair.red]: red } : null;
}

export function groupTopTwo(text, drawnGroups = null) {
  const lines = String(text ?? '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const result = lines.map((line) => {
    const [group, a, b, ...extra] = split(line.replace(/^[A-D][：:]/i, (prefix) => `${prefix[0]} `));
    if (!groups.includes(group?.toUpperCase()) || !a || !b || extra.length) throw new Error('每行填 组别 头名 次名，例如 A SKT G2');
    const name = group.toUpperCase();
    if (drawnGroups && ![a, b].every((teamId) => drawnGroups[name].some((team) => team.teamId === teamId))) {
      throw new Error(`${name} 组只能填写该组刚抽出的战队`);
    }
    return { group: name, first: { teamId: a }, second: { teamId: b } };
  });
  if (result.length !== 4 || new Set(result.map((row) => row.group)).size !== 4) throw new Error('需要 A/B/C/D 四个不同小组的头名、次名');
  unique(result.flatMap((row) => [row.first.teamId, row.second.teamId]));
  return result;
}

export function parseSeeds(text) {
  const result = {};
  for (const line of String(text ?? '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
    const [key, value, extra] = line.split(/[=＝]/).map((s) => s.trim());
    if (!['LCK', 'LPL', 'EU', 'NA', 'LMS', 'VCS', 'IWC', 'GAM_DIRECT', 'PLAYIN_POOL2', 'PLAYIN_POOL3'].includes(key) || !value || extra || Object.hasOwn(result, key)) {
      throw new Error('每个赛区或池单列一行，例如 LPL=EDG RNG IM；外卡池使用 赛区:战队');
    }
    result[key] = key === 'GAM_DIRECT' ? value : /^(IWC|PLAYIN_)/.test(key) ? teamEntries(value) : split(value);
  }
  unique(Object.values(result).flatMap((value) => Array.isArray(value) ? value.map(tag) : [value]));
  return result;
}
export const showSeeds = (seeds) => Object.entries(seeds || {}).map(([key, value]) => `${key}=${Array.isArray(value) ? showEntries(value) : value}`).join('\n');

export const WEEKDAYS_CN = ['一', '二', '三', '四', '五', '六', '日'];
export const STAGE_WINDOWS = {
  SPRING_REG: { defaultMonth: 2, defaultDay: 18, months: [1, 2, 3], color: 'reg', label: '春季常规赛' },
  SPRING_PO:  { defaultMonth: 4, defaultDay: 20, months: [4], color: 'po', label: '春季季后赛' },
  MSI:        { defaultMonth: 5, defaultDay: 14, months: [5], color: 'msi', label: 'MSI 季中赛' },
  SUMMER_REG: { defaultMonth: 7, defaultDay: 8,  months: [6, 7], color: 'reg', label: '夏季常规赛' },
  SUMMER_PO:  { defaultMonth: 8, defaultDay: 25, months: [8, 9], color: 'po', label: '夏季季后赛' },
  WORLDS:     { defaultMonth: 10, defaultDay: 20, months: [10, 11, 12], color: 'worlds', label: '全球总决赛' },
};
export const MILESTONE_DATES = {
  '2016-01-14': 'S6 LPL 春季赛揭幕战 · EDG vs RNG',
  '2016-04-23': 'LPL 春决 · RNG 3:1 EDG',
  '2016-05-04': '2016 上海 MSI 揭幕战 · RNG vs CLG',
  '2016-05-15': '上海 MSI 决赛 · SKT 夺冠',
  '2016-08-26': 'LPL 夏决 · EDG 3:0 RNG',
  '2016-10-29': 'S6 全球总决赛 · 洛杉矶斯台普斯决赛',
  '2017-01-19': 'S7 LPL 春季赛揭幕战 · RNG vs IM',
  '2017-04-29': 'LPL 春决 · WE 3:0 RNG',
  '2017-05-10': '2017 巴西 MSI 正赛揭幕（霞/洛全程禁用）',
  '2017-06-08': 'S7 LPL 夏季赛揭幕战 · RNG vs OMG',
  '2017-10-05': 'S7 全球总决赛正赛揭幕（奥恩默认禁用）',
  '2017-05-21': '巴西 MSI 决赛 · SKT 卫冕',
  '2017-07-09': '高雄亚洲对抗赛 · LPL 夺冠',
  '2017-09-01': 'LPL 夏决 · EDG 让二追三 RNG',
  '2017-11-04': 'S7 全球总决赛 · 北京鸟巢决赛',
  '2018-01-15': 'S8 LPL 春季赛揭幕战 · iG vs RNG',
  '2018-04-28': 'LPL 春决 · RNG 3:1 EDG',
  '2018-05-11': '2018 巴黎 MSI 正赛揭幕 · FNC vs RNG',
  '2018-06-11': 'S8 LPL 夏季赛揭幕战 · iG vs JDG',
  '2018-10-10': 'S8 全球总决赛正赛揭幕 · KT vs TL',
  '2018-05-20': '巴黎 MSI 决赛 · RNG 3:1 KZ 夺冠',
  '2018-07-08': '大连亚洲对抗赛 · LPL 卫冕',
  '2018-09-14': 'LPL 夏决 · RNG 3:2 iG',
  '2018-11-03': 'S8 全球总决赛 · 仁川 iG 登峰造极',
  '2019-01-14': 'S9 LPL 春季赛揭幕战 · iG vs TOP',
  '2019-04-21': 'LPL 春决 · iG 3:0 JDG',
  '2019-05-10': '2019 台北 MSI 正赛揭幕 · G2 vs SKT',
  '2019-06-01': 'S9 LPL 夏季赛揭幕战 · EDG vs DMO',
  '2019-10-12': 'S9 全球总决赛正赛揭幕 · FNC vs SKT',
  '2019-05-19': '台北 MSI 决赛 · G2 3:0 TL',
  '2019-07-07': '首尔亚洲对抗赛',
  '2019-09-06': 'LPL 夏决 · FPX 3:1 RNG',
  '2019-11-10': 'S9 全球总决赛 · 巴黎 FPX 涅槃夺冠',
};
export const pad2 = (n) => String(n).padStart(2, '0');
export const dateKey = (y, m, d) => `${y}-${pad2(m)}-${pad2(d)}`;
export const seasonYear = (season) => 2010 + Number(String(season || 'S7').slice(1));
export const yearSeason = (year) => `S${year - 2010}`;
export function phaseForMonth(month) {
  if (month <= 3) return 'SPRING_REG';
  if (month === 4) return 'SPRING_PO';
  if (month === 5) return 'MSI';
  if (month <= 7) return 'SUMMER_REG';
  if (month <= 9) return 'SUMMER_PO';
  return 'WORLDS';
}
export function buildMonthGrid(year, month) {
  const firstDow = (new Date(year, month - 1, 1).getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month, 0).getDate();
  const prevMonthDate = new Date(year, month - 1, 0);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth() + 1;
  const prevDays = prevMonthDate.getDate();
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const cells = [];
  for (let i = firstDow - 1; i >= 0; i--) {
    cells.push({ year: prevYear, month: prevMonth, day: prevDays - i, outside: true });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ year, month, day: d, outside: false });
  }
  let nextDay = 1;
  while (cells.length < 42) {
    cells.push({ year: nextYear, month: nextMonth, day: nextDay++, outside: true });
  }
  return cells;
}
