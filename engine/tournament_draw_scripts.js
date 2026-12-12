/**
 * S6–S9 真实赛制分组与抽签分类脚本集 (Official Tournament Seeding & Draw Scripts)
 *
 * 设计边界：
 * - 原生时间线下，春/夏季常规赛直接使用当年真实历史分组（无需常规赛分组算法）。
 * - 专门负责以下四大关键淘汰与国际赛事节点的【真实规则分类与抽签】：
 *   1. 春季季后赛 / 夏季季后赛对阵树分类（LPL S6-S7 AB交叉1:0让分、S8 东西部交叉1:0让分、S9 单循环前8双阶梯；LCK 前5冒泡一穿四）
 *   2. MSI 季中冠军赛晋级淘汰分类（S6-S7 固定 #1v#4，S8-S9 小组第一主动挑 #3/#4；前四赛区锁定当年世界赛 Pool 1）
 *   3. 夏季赛后 → 全球总决赛积分结算与冒泡赛（Regional Finals）分类（S6 300分制 / S7-S9 90分制，夏季同分优先）
 *   4. 全球总决赛（Worlds）入围赛分池抽签、16强小组赛【同赛区规避 + 前向防死锁顺延】官方抽签、八强【同小组上下半区强制分离】抽签
 */

export const teamTagKey = (tag) => typeof tag === 'string' ? tag.trim().toLowerCase() : '';
export const scheduledMatchKey = (match) => match?.bracketRef?.stageId && match.bracketRef.matchId
  ? `${match.bracketRef.stageId}:${match.bracketRef.matchId}` : '';
export function matchPairKey(pair) {
  const blue = teamTagKey(pair?.blue), red = teamTagKey(pair?.red);
  return blue && red && blue !== red ? JSON.stringify([blue, red].sort()) : '';
}
export function resultForMatch(match, result) {
  const key = matchPairKey(match);
  if (match?.pending || !key || key !== matchPairKey(result)) return null;
  const winner = teamTagKey(result.winner), loser = teamTagKey(result.loser);
  const sides = [teamTagKey(match.blue), teamTagKey(match.red)];
  return sides.includes(winner) && (!loser || (sides.includes(loser) && winner !== loser)) ? result : null;
}
export function isCareerLockedMatch(match, careerMode, result) {
  return careerMode?.enabled && (result?.locked || (match?.date && careerMode.startedAtDate
    && match.date < careerMode.startedAtDate && match.historicalResult?.winner));
}
export function resolveScheduledMatch(match, drawOverrides = {}, careerMode = null, result = null) {
  if (!match) return match;
  const key = scheduledMatchKey(match);
  const ov = !isCareerLockedMatch(match, careerMode, result) && key && drawOverrides?.[key];
  if (ov?.pending || (matchPairKey(ov) && (ov.blue !== match.blue || ov.red !== match.red))) {
    const pending = Boolean(ov.pending);
    return { ...match, blue: ov.blue || '', red: ov.red || '', pending, replacedByDraw: true,
      overrideKey: key, origBlue: match.blue, origRed: match.red,
      startingScore: pending ? null : (ov.startingScore ?? (matchPairKey(ov) === matchPairKey(match) ? match.startingScore : null)) };
  }
  return { ...match, replacedByDraw: false, overrideKey: key, startingScore: ov?.startingScore ?? match.startingScore };
}

// The calendar is a sparse historical programme, not the synthetic draw order.
// Link its known feeders by the historical advancing team (not QF/SF numbering).
export function historicalMatchFeeders(match, earlier) {
  const key = match.bracketRef?.matchId || '';
  const isThirdPlace = key === 'PO_3RD';
  const prefix = key === 'MSI_FINAL' ? 'MSI_SF'
    : key === 'WORLDS_FINAL' ? 'WORLDS_SF' : key.startsWith('WORLDS_SF') ? 'WORLDS_QF'
    : key === 'REG_FINAL' ? (earlier.some((m) => m.bracketRef?.matchId === 'REG_R2') ? 'REG_R2' : 'REG_R1')
    : key === 'REG_R2' ? 'REG_R1' : (key === 'PO_FINAL' || isThirdPlace) ? 'PO_SF_'
    : key.startsWith('PO_SF_') ? key.replace('PO_SF_', 'PO_QF_')
    : key.startsWith('PO_QF_') ? key.replace('PO_QF_', 'PO_R1_') : '';
  if (!prefix) return {};
  return Object.fromEntries(['blue', 'red'].flatMap((side) => {
    const sideKey = teamTagKey(match[side]);
    const source = earlier.find((row) => {
      if (!row.bracketRef?.matchId?.startsWith(prefix)) return false;
      const winKey = teamTagKey(row.historicalResult?.winner);
      if (isThirdPlace) {
        return winKey && winKey !== sideKey && (teamTagKey(row.blue) === sideKey || teamTagKey(row.red) === sideKey);
      }
      return winKey === sideKey;
    });
    return source ? [[side, source.id]] : [];
  }));
}

/** 确定性可复现伪随机数发生器 (Mulberry32) */
export function createSeededRng(seed = 20181103) {
  let a = seed >>> 0;
  return function nextFloat() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWithRng(items, rng = Math.random) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ============================================================================
// 1. 春季季后赛 & 夏季季后赛 真实对阵树分类脚本 (LPL & LCK)
// ============================================================================

/**
 * 生成 LPL 季后赛真实阶梯对阵结构
 * @param {'S6'|'S7'|'S8'|'S9'} season
 * @param {object} standings
 *   - S6/S7 传入 { groupA: [A1..A6], groupB: [B1..B6] }
 *   - S8 传入 { east: [E1..E7], west: [W1..W7] }
 *   - S9 传入 { table: [T1..T16] }
 * @param {{split?: 'spring'|'summer'}} [options] S6 夏季另有第五/第六名排位赛
 */
export function classifyLPLPlayoffBracket(season, standings, { split } = {}) {
  if (season === 'S6' || season === 'S7' || season === 'S8') {
    const group1 = season === 'S8' ? standings.east : standings.groupA;
    const group2 = season === 'S8' ? standings.west : standings.groupB;
    const g1Label = season === 'S8' ? '东部' : 'A组';
    const g2Label = season === 'S8' ? '西部' : 'B组';

    if (!group1 || !group2 || group1.length < 4 || group2.length < 4) {
      throw new Error(`${season} LPL 季后赛分类需要两组各至少 4 支晋级战队`);
    }

    const [A1, A2, A3, A4] = group1;
    const [B1, B2, B3, B4] = group2;

    return {
      season,
      format: `${season}_CROSS_GAUNTLET_WITH_1_0_HEADSTART`,
      eliminatedRegular: [...group1.slice(4), ...group2.slice(4)],
      upperHalf: {
        round1: {
          matchId: 'PO_R1_UPPER',
          format: 'BO5',
          highSeed: B3,
          lowSeed: A4,
          startingScore: { [B3]: 1, [A4]: 0 }, // 真实历史规则：常规赛第3名开局默认 1:0 领先第4名！
          ruleNote: `${g2Label}第3 (${B3}) 开局自带 1:0 领先对阵 ${g1Label}第4 (${A4})`,
        },
        quarterfinal: {
          matchId: 'PO_QF_UPPER',
          format: 'BO5',
          highSeed: A2,
          lowSeedFrom: 'PO_R1_UPPER',
          startingScore: null,
          ruleNote: `${g1Label}第2 (${A2}) 守擂迎战 R1 胜者`,
        },
        semifinal: {
          matchId: 'PO_SF_UPPER',
          format: 'BO5',
          highSeed: B1,
          lowSeedFrom: 'PO_QF_UPPER',
          startingScore: null,
          ruleNote: `${g2Label}头名 (${B1}) 直通四强，迎战异组第2所在四分之一决赛的胜者`,
        },
      },
      lowerHalf: {
        round1: {
          matchId: 'PO_R1_LOWER',
          format: 'BO5',
          highSeed: A3,
          lowSeed: B4,
          startingScore: { [A3]: 1, [B4]: 0 },
          ruleNote: `${g1Label}第3 (${A3}) 开局自带 1:0 领先对阵 ${g2Label}第4 (${B4})`,
        },
        quarterfinal: {
          matchId: 'PO_QF_LOWER',
          format: 'BO5',
          highSeed: B2,
          lowSeedFrom: 'PO_R1_LOWER',
          startingScore: null,
          ruleNote: `${g2Label}第2 (${B2}) 守擂迎战 R1 胜者`,
        },
        semifinal: {
          matchId: 'PO_SF_LOWER',
          format: 'BO5',
          highSeed: A1,
          lowSeedFrom: 'PO_QF_LOWER',
          startingScore: null,
          ruleNote: `${g1Label}头名 (${A1}) 直通四强，迎战异组第2所在四分之一决赛的胜者`,
        },
      },
      ...(season === 'S6' && split === 'summer' ? {
        seedingMatch: { matchId: 'PO_5TH', format: 'BO3', fromLosers: ['PO_QF_UPPER', 'PO_QF_LOWER'] },
      } : {}),
      thirdPlaceMatch: { matchId: 'PO_3RD', format: 'BO5', fromLosers: ['PO_SF_UPPER', 'PO_SF_LOWER'] },
      grandFinal: { matchId: 'PO_FINAL', format: 'BO5', fromWinners: ['PO_SF_UPPER', 'PO_SF_LOWER'] },
    };
  }

  if (season === 'S9') {
    const table = standings.table;
    if (!table || table.length < 8) {
      throw new Error('S9 LPL 季后赛分类需要常规赛总榜前 8 名战队');
    }
    const [T1, T2, T3, T4, T5, T6, T7, T8] = table;
    return {
      season: 'S9',
      format: 'S9_SINGLE_TABLE_TOP8_DOUBLE_LADDER',
      eliminatedRegular: table.slice(8),
      upperHalf: {
        round1: { matchId: 'PO_R1_UPPER', format: 'BO5', highSeed: T5, lowSeed: T8, startingScore: null, ruleNote: '第5名 vs 第8名（S9起取消1:0默认让分）' },
        quarterfinal: { matchId: 'PO_QF_UPPER', format: 'BO5', highSeed: T4, lowSeedFrom: 'PO_R1_UPPER', startingScore: null, ruleNote: '第4名守擂' },
        semifinal: { matchId: 'PO_SF_UPPER', format: 'BO5', highSeed: T1, lowSeedFrom: 'PO_QF_UPPER', startingScore: null, ruleNote: '常规赛第1直通半决赛' },
      },
      lowerHalf: {
        round1: { matchId: 'PO_R1_LOWER', format: 'BO5', highSeed: T6, lowSeed: T7, startingScore: null, ruleNote: '第6名 vs 第7名' },
        quarterfinal: { matchId: 'PO_QF_LOWER', format: 'BO5', highSeed: T3, lowSeedFrom: 'PO_R1_LOWER', startingScore: null, ruleNote: '第3名守擂' },
        semifinal: { matchId: 'PO_SF_LOWER', format: 'BO5', highSeed: T2, lowSeedFrom: 'PO_QF_LOWER', startingScore: null, ruleNote: '常规赛第2直通半决赛' },
      },
      thirdPlaceMatch: { matchId: 'PO_3RD', format: 'BO5', fromLosers: ['PO_SF_UPPER', 'PO_SF_LOWER'] },
      grandFinal: { matchId: 'PO_FINAL', format: 'BO5', fromWinners: ['PO_SF_UPPER', 'PO_SF_LOWER'] },
    };
  }

  throw new Error(`Unsupported season: ${season}`);
}

/**
 * 生成 LCK 经典前五名一穿四冒泡挑战赛对阵（S6–S9 通用）
 */
export function classifyLCKPlayoffBracket(table) {
  if (!table || table.length < 5) {
    throw new Error('LCK 季后赛分类需要常规赛前 5 名战队');
  }
  const [K1, K2, K3, K4, K5] = table;
  return {
    format: 'LCK_KING_OF_THE_HILL_TOP5',
    wildcard: { matchId: 'LCK_WC', format: 'BO3', highSeed: K4, lowSeed: K5, ruleNote: '外卡战为 BO3（第4 vs 第5）' },
    round1: { matchId: 'LCK_R1', format: 'BO5', highSeed: K3, lowSeedFrom: 'LCK_WC', ruleNote: '挑战者赛第一轮 BO5' },
    semifinal: { matchId: 'LCK_R2', format: 'BO5', highSeed: K2, lowSeedFrom: 'LCK_R1', ruleNote: '挑战者赛第二轮 BO5' },
    grandFinal: { matchId: 'LCK_FINAL', format: 'BO5', highSeed: K1, lowSeedFrom: 'LCK_R2', ruleNote: '常规赛第1名直接保送总决赛守擂' },
  };
}

// ============================================================================
// 2. MSI 季中冠军赛淘汰分类与世界赛一号池资格脚本
// ============================================================================

/**
 * 根据 MSI 6强双循环积分排名生成半决赛对阵，并结算当年全球总决赛 Pool 1 赛区归属
 * @param {'S6'|'S7'|'S8'|'S9'} season
 * @param {Array<{teamId: string, region: string}>} groupStandings 长度6，按小组第1至第6排序
 * @param {string|null} firstPlacePickedTeamId 仅 S8/S9 有效：小组第1主动挑选第3名还是第4名
 */

/**
 * 根据 MSI 正赛小组赛（BO1 双循环）赛程与自定义胜负实时计算 6 队小组积分榜。
 * LPL 赛区席位自动替换为当季春季赛冠军，其余 5 赛区固定为历史出征战队。
 */
export function buildMsiGroupStandings(stageId, lplSchedule, msiHistoryEntry, matchResults = {}, options = {}) {
  const hasSpringChampionOpt = options && Object.prototype.hasOwnProperty.call(options, 'springChampion');
  const { springChampion = null, originalChampion = null } = options || {};
  if (hasSpringChampionOpt && !springChampion) return null;
  const baseTeams = (msiHistoryEntry?.standings || []).map((token, idx) => {
    const [region, rawTeamId] = String(token).split(':');
    const isLpl = region === 'LPL';
    const teamId = isLpl && springChampion ? springChampion : rawTeamId;
    return { region, teamId, originalTeamId: rawTeamId, seedOrder: idx };
  });
  if (baseTeams.length < 6) return null;

  const groupMatches = (lplSchedule || []).filter((m) => m.stageId === stageId && /^MSI_G\d+$/.test(m.bracketRef?.matchId || ''));
  if (!groupMatches.length) return null;

  const sub = (name) => (originalChampion && springChampion && teamTagKey(name) === teamTagKey(originalChampion) ? springChampion : name);
  const stats = new Map(baseTeams.map((t) => [teamTagKey(t.teamId), { ...t, wins: 0, losses: 0, h2h: new Map() }]));
  let settled = 0;
  let overriddenCount = 0;

  for (const m of groupMatches) {
    const blue = sub(m.blue);
    const red = sub(m.red);
    const pair = { blue, red };
    const custom = resultForMatch(pair, matchResults?.[m.id]);
    let winner = null;
    if (custom?.winner) {
      winner = teamTagKey(custom.winner) === teamTagKey(blue) ? blue : red;
      overriddenCount += 1;
    } else if (m.historicalResult?.winner) {
      const histWin = sub(m.historicalResult.winner);
      winner = teamTagKey(histWin) === teamTagKey(blue) ? blue : (teamTagKey(histWin) === teamTagKey(red) ? red : null);
    }
    if (!winner) continue;
    const loser = winner === blue ? red : blue;
    const wRow = stats.get(teamTagKey(winner));
    const lRow = stats.get(teamTagKey(loser));
    if (!wRow || !lRow) continue;
    wRow.wins += 1;
    lRow.losses += 1;
    wRow.h2h.set(teamTagKey(loser), (wRow.h2h.get(teamTagKey(loser)) || 0) + 1);
    settled += 1;
  }

  const rows = [...stats.values()].sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    const aKey = teamTagKey(a.teamId);
    const bKey = teamTagKey(b.teamId);
    const aVsB = a.h2h.get(bKey) || 0;
    const bVsA = b.h2h.get(aKey) || 0;
    if (aVsB !== bVsA) return bVsA - aVsB;
    return a.seedOrder - b.seedOrder;
  });

  return {
    stageId,
    totalMatches: groupMatches.length,
    settledMatches: settled,
    overriddenCount,
    rows,
    standings: rows.map((r) => ({ region: r.region, teamId: r.teamId })),
  };
}

const MAJOR_POOL1_REGIONS = Object.freeze(['LPL', 'LCK', 'EU', 'NA', 'LMS']);
const DEFAULT_MSI_TOP4_REGIONS = Object.freeze({
  S6: Object.freeze(['LCK', 'NA', 'LPL', 'LMS']), // S6上海MSI真实结果：G2第五导致EU失去Pool 1
  S7: Object.freeze(['LCK', 'EU', 'LPL', 'LMS']), // S7巴西MSI真实结果：TSM第五导致NA失去Pool 1
  S8: Object.freeze(['LPL', 'LCK', 'EU', 'LMS']), // S8巴黎MSI真实结果：TL第五导致NA失去Pool 1
  S9: Object.freeze(['EU', 'NA', 'LPL', 'LCK']),  // S9台北MSI真实结果：G2/TL会师决赛，FW第五使LMS失去Pool 1
});

/**
 * 规范化世界赛正赛 Pool 1（一号种子池）的 4 个赛区：
 * - 仅从五大主要赛区（LPL/LCK/EU/NA/LMS）选取，自动过滤外卡赛区（如 VCS/TCL）避免 Pool 1 缺席导致 16 强抽签崩溃
 * - 默认保障 LPL 始终拥有世界赛一号种子池，且严格凑满 4 个唯一赛区
 */
export function resolveWorldsPool1Regions(season, msiTop4Regions = null, { guaranteeLplPool1 = true } = {}) {
  const fallback = DEFAULT_MSI_TOP4_REGIONS[season] || ['LPL', 'LCK', 'EU', 'NA'];
  const raw = Array.isArray(msiTop4Regions) && msiTop4Regions.length ? msiTop4Regions : fallback;
  const majorOnly = [];
  for (const region of raw) {
    if (MAJOR_POOL1_REGIONS.includes(region) && !majorOnly.includes(region)) {
      majorOnly.push(region);
    }
  }
  if (guaranteeLplPool1 && !majorOnly.includes('LPL')) {
    if (majorOnly.length >= 4) majorOnly.splice(3, 1, 'LPL');
    else majorOnly.push('LPL');
  }
  for (const region of fallback) {
    if (majorOnly.length >= 4) break;
    if (MAJOR_POOL1_REGIONS.includes(region) && !majorOnly.includes(region)) {
      majorOnly.push(region);
    }
  }
  for (const region of MAJOR_POOL1_REGIONS) {
    if (majorOnly.length >= 4) break;
    if (!majorOnly.includes(region)) majorOnly.push(region);
  }
  return majorOnly.slice(0, 4);
}

export function classifyMSIKnockoutAndPool1(season, groupStandings, firstPlacePickedTeamId = null) {
  if (!groupStandings || groupStandings.length < 6) {
    throw new Error('MSI 正赛小组榜需要 6 支战队排名');
  }
  const [seed1, seed2, seed3, seed4, seed5, seed6] = groupStandings;
  const canChoose = season === 'S8' || season === 'S9';

  let sf1Opponent = seed4;
  let sf2Opponent = seed3;

  if (canChoose && firstPlacePickedTeamId) {
    if (firstPlacePickedTeamId === seed3.teamId) {
      sf1Opponent = seed3;
      sf2Opponent = seed4;
    } else if (firstPlacePickedTeamId === seed4.teamId) {
      sf1Opponent = seed4;
      sf2Opponent = seed3;
    } else {
      throw new Error(`MSI 小组第一 (${seed1.teamId}) 只能在小组第3 (${seed3.teamId}) 与第4 (${seed4.teamId}) 之间挑选半决赛对手`);
    }
  }

  return {
    season,
    selectionRule: canChoose ? 'SEED1_PICKS_3RD_OR_4TH' : 'FIXED_1V4_2V3',
    eliminatedInGroups: [seed5, seed6],
    semifinal1: { matchId: 'MSI_SF1', format: 'BO5', highSeed: seed1, lowSeed: sf1Opponent },
    semifinal2: { matchId: 'MSI_SF2', format: 'BO5', highSeed: seed2, lowSeed: sf2Opponent },
    grandFinal: { matchId: 'MSI_FINAL', format: 'BO5', fromWinners: ['MSI_SF1', 'MSI_SF2'] },
    // 真实规则：打进 MSI 四强的主要赛区锁定世界赛一号种子池（默认保障 LPL 拥有 Pool 1 且凑满 4 席）
    rawTop4Regions: [seed1.region, seed2.region, seed3.region, seed4.region],
    worldsPool1Regions: resolveWorldsPool1Regions(season, [seed1.region, seed2.region, seed3.region, seed4.region]),
  };
}

// ============================================================================
// 3. 夏季季后赛结束 → 全球总决赛积分结算 & 冒泡赛分类脚本
// ============================================================================

const LPL_POINTS_TABLE = {
  S6: {
    spring: { 1: 300, 2: 200, 3: 100, 4: 80, 5: 60, 6: 60, 7: 40, 8: 40 },
    summer: { 1: 'AQ', 2: 300, 3: 200, 4: 90, 5: 70, 6: 70, 7: 50, 8: 50 },
    gauntletSize: 4,
  },
  S7: {
    spring: { 1: 90, 2: 70, 3: 50, 4: 30, 5: 10, 6: 10, 7: 0, 8: 0 },
    summer: { 1: 'AQ', 2: 90, 3: 70, 4: 40, 5: 20, 6: 20, 7: 0, 8: 0 },
    gauntletSize: 3,
  },
  S8: {
    spring: { 1: 90, 2: 70, 3: 50, 4: 30, 5: 10, 6: 10, 7: 0, 8: 0 },
    summer: { 1: 'AQ', 2: 90, 3: 70, 4: 40, 5: 20, 6: 20, 7: 0, 8: 0 },
    gauntletSize: 3,
  },
  S9: {
    spring: { 1: 90, 2: 70, 3: 50, 4: 30, 5: 10, 6: 10, 7: 0, 8: 0 },
    summer: { 1: 'AQ', 2: 90, 3: 70, 4: 40, 5: 20, 6: 20, 7: 0, 8: 0 },
    gauntletSize: 3,
  },
};

/**
 * 结算 LPL 全年全球总决赛积分，自动分类出 1号种子、2号种子与选拔冒泡赛（Regional Finals）阶梯对阵
 * @param {'S6'|'S7'|'S8'|'S9'} season
 * @param {Record<string, number>} springRanks  例如 { RNG: 1, EDG: 2, WE: 3, ... }（名次 1~8）
 * @param {Record<string, number>} summerRanks  例如 { EDG: 1, RNG: 2, IM: 3, WE: 4, ... }
 */
const LPL_MIDSEASON_REBRANDS = Object.freeze({
  S6: Object.freeze({ qg: 'NB', epa: 'GT', hyg: 'SAT' }),
  S7: Object.freeze({ qg: 'JDG' }),
  S8: Object.freeze({}),
  S9: Object.freeze({ top: 'TES', ss: 'LNG', sdg: 'DMO' }),
});

function normalizeSeasonRanks(season, ranks = {}) {
  const rebrands = LPL_MIDSEASON_REBRANDS[season] || {};
  const out = {};
  for (const [teamId, rank] of Object.entries(ranks || {})) {
    const canonical = rebrands[teamTagKey(teamId)] || teamId;
    const r = Number(rank);
    if (!Number.isFinite(r) || r <= 0) continue;
    out[canonical] = out[canonical] ? Math.min(out[canonical], r) : r;
  }
  return out;
}

export function classifyLPLWorldsQualification(season, springRanks, summerRanks) {
  const cfg = LPL_POINTS_TABLE[season];
  if (!cfg) throw new Error(`Invalid season: ${season}`);
  if ([springRanks, summerRanks].some((ranks) => !ranks || typeof ranks !== 'object' || Array.isArray(ranks))) {
    throw new Error('LPL 世界赛资格分类需要春季、夏季名次表（战队 ID 到名次）');
  }

  const normSpring = normalizeSeasonRanks(season, springRanks);
  const normSummer = normalizeSeasonRanks(season, summerRanks);
  const allTeams = new Set([...Object.keys(normSpring), ...Object.keys(normSummer)]);
  let seed1Team = null;
  const records = [];

  for (const teamId of allTeams) {
    const spRank = normSpring[teamId] || 99;
    const suRank = normSummer[teamId] || 99;
    const spPts = cfg.spring[spRank] || 0;

    if (suRank === 1) {
      seed1Team = teamId;
      continue;
    }

    const suPts = cfg.summer[suRank] || 0;
    const totalPts = spPts + suPts;
    if (totalPts > 0) {
      records.push({ teamId, springRank: spRank, summerRank: suRank, springPoints: spPts, summerPoints: suPts, totalPoints: totalPts });
    }
  }

  if (!seed1Team) {
    throw new Error('夏季赛必须决出第 1 名（夏冠自动锁定一号种子 AQ）');
  }

  const required = 1 + cfg.gauntletSize;
  if (records.length < required) {
    throw new Error(`${season} LPL 世界赛资格至少需要 ${required} 支有积分的非夏冠战队（1 支二号种子、${cfg.gauntletSize} 支冒泡赛队伍），当前仅 ${records.length} 支`);
  }

  // 官方同分排序铁律：总积分高者优先；总积分相同时，夏季赛积分高者优先；仍相同按夏季赛名次优先
  records.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.summerPoints !== a.summerPoints) return b.summerPoints - a.summerPoints;
    return a.summerRank - b.summerRank;
  });

  const seed2Record = records[0];
  const gauntletTeams = records.slice(1, 1 + cfg.gauntletSize);

  const gauntletBracket =
    cfg.gauntletSize === 4
      ? {
          format: 'S6_4TEAM_STEPLADDER_BO5',
          round1: { matchId: 'REG_R1', format: 'BO5', highSeed: gauntletTeams[2]?.teamId, lowSeed: gauntletTeams[3]?.teamId },
          round2: { matchId: 'REG_R2', format: 'BO5', highSeed: gauntletTeams[1]?.teamId, lowSeedFrom: 'REG_R1' },
          final:  { matchId: 'REG_FINAL', format: 'BO5', highSeed: gauntletTeams[0]?.teamId, lowSeedFrom: 'REG_R2', reward: 'LPL_SEED_3' },
        }
      : {
          format: `${season}_3TEAM_STEPLADDER_BO5`,
          round1: { matchId: 'REG_R1', format: 'BO5', highSeed: gauntletTeams[1]?.teamId, lowSeed: gauntletTeams[2]?.teamId },
          final:  { matchId: 'REG_FINAL', format: 'BO5', highSeed: gauntletTeams[0]?.teamId, lowSeedFrom: 'REG_R1', reward: 'LPL_SEED_3' },
        };

  return {
    season,
    seed1: { teamId: seed1Team, qualification: 'SUMMER_CHAMPION_AQ' },
    seed2: { teamId: seed2Record.teamId, qualification: 'CHAMPIONSHIP_POINTS_WINNER', points: seed2Record },
    gauntletContenders: gauntletTeams,
    gauntletBracket,
    fullPointStandings: records,
  };
}

export const LPL_SEASON_MILESTONES = Object.freeze({
  S6: { springFinal: '2016-04-23', summerFinal: '2016-08-26' },
  S7: { springFinal: '2017-04-29', summerFinal: '2017-09-01' },
  S8: { springFinal: '2018-04-28', summerFinal: '2018-09-14' },
  S9: { springFinal: '2019-04-21', summerFinal: '2019-09-06' },
});

/**
 * 按日历时间动态生成 LPL 春/夏季赛全年世界赛总积分榜：
 * - 春决前：春季积分尚未结算（预览季后赛名额规则）
 * - 春决当日及之后、夏决前：展示春季赛已结算积分，并标出春季赛冠军（默认代表 LPL 出征 MSI）
 * - 夏决当日及之后：展示春+夏总积分榜，自动锁定一号种子（夏冠 AQ）、二号种子（全年总积分最高）与冒泡赛顺位
 */
export function buildLplSeasonPointsStandings(season, springRanks = {}, summerRanks = {}, { currentDate = '' } = {}) {
  const cfg = LPL_POINTS_TABLE[season];
  if (!cfg) throw new Error(`Invalid season: ${season}`);
  const milestone = LPL_SEASON_MILESTONES[season] || {};
  const d = String(currentDate || '').trim();
  const hasDate = /^\d{4}-\d{2}-\d{2}$/.test(d);

  const springChampion = Object.entries(springRanks || {}).find(([, rank]) => Number(rank) === 1)?.[0] || null;
  let phase = 'POST_SUMMER';
  if (hasDate && milestone.springFinal && d < milestone.springFinal) phase = 'PRE_SPRING_FINAL';
  else if (hasDate && milestone.summerFinal && d < milestone.summerFinal) phase = 'POST_SPRING';

  if (phase === 'PRE_SPRING_FINAL') {
    return {
      season,
      phase,
      phaseLabel: `春季赛进行中（预计 ${milestone.springFinal} 春决后结算春季积分）`,
      springSettled: false,
      summerSettled: false,
      springChampion: null,
      seed1: null,
      seed2: null,
      gauntletContenders: [],
      gauntletBracket: null,
      rows: [],
      qualification: null,
    };
  }

  if (phase === 'POST_SPRING') {
    const rows = Object.entries(springRanks || {})
      .map(([teamId, rank]) => {
        const spRank = Number(rank);
        const spPts = cfg.spring[spRank] || 0;
        return {
          teamId,
          springRank: spRank,
          summerRank: null,
          springPoints: spPts,
          summerPoints: 0,
          totalPoints: spPts,
          status: spRank === 1 ? 'SPRING_CHAMP' : 'ACTIVE',
          statusLabel: spRank === 1 ? '春季赛冠军 · 默认出征 MSI' : '春季积分已结算',
        };
      })
      .filter((row) => row.springPoints > 0 || row.springRank === 1)
      .sort((a, b) => b.springPoints - a.springPoints || a.springRank - b.springRank);

    return {
      season,
      phase,
      phaseLabel: `春季赛积分已结算（${milestone.springFinal} 春决后 · 待 ${milestone.summerFinal} 夏决结算全年总积分）`,
      springSettled: true,
      summerSettled: false,
      springChampion,
      seed1: null,
      seed2: null,
      gauntletContenders: [],
      gauntletBracket: null,
      rows,
      qualification: null,
    };
  }

  const normSpring = normalizeSeasonRanks(season, springRanks);
  const qualification = classifyLPLWorldsQualification(season, springRanks, summerRanks);
  const seed1Id = qualification.seed1.teamId;
  const seed1SpRank = Number(normSpring?.[seed1Id] || 0) || null;
  const seed1SpPts = seed1SpRank ? (cfg.spring[seed1SpRank] || 0) : 0;
  const gauntletIds = qualification.gauntletContenders.map((item) => item.teamId);

  const rows = [
    {
      teamId: seed1Id,
      springRank: seed1SpRank,
      summerRank: 1,
      springPoints: seed1SpPts,
      summerPoints: 'AQ',
      totalPoints: 'AQ',
      status: 'SEED_1',
      statusLabel: '🥇 一号种子（夏冠直通）',
    },
    ...qualification.fullPointStandings.map((item) => {
      const gIdx = gauntletIds.indexOf(item.teamId);
      let status = 'OUT';
      let statusLabel = '未进冒泡赛';
      if (item.teamId === qualification.seed2.teamId) {
        status = 'SEED_2';
        statusLabel = '🥈 二号种子（全年总积分第 1）';
      } else if (gIdx >= 0) {
        status = 'GAUNTLET';
        statusLabel = `🔥 冒泡赛第 ${gIdx + 1} 顺位${gIdx === 0 ? '（决胜轮守擂）' : ''}`;
      }
      return {
        ...item,
        springRank: item.springRank <= 8 ? item.springRank : null,
        summerRank: item.summerRank <= 8 ? item.summerRank : null,
        status,
        statusLabel,
      };
    }),
  ];

  return {
    season,
    phase,
    phaseLabel: `全年世界赛总积分已结算（${milestone.summerFinal || ''} 夏决后 · 确定二号种子与冒泡赛）`,
    springSettled: true,
    summerSettled: true,
    springChampion,
    seed1: qualification.seed1,
    seed2: qualification.seed2,
    gauntletContenders: qualification.gauntletContenders,
    gauntletBracket: qualification.gauntletBracket,
    rows,
    qualification,
  };
}

// Stable JSON sorts object keys. Resolve all dependencies before any caller mutates results.
export function orderBracketMatches(matches) {
  const byId = new Map(), visiting = new Set(), done = new Set(), ordered = [];
  for (const match of matches) {
    if (!match.matchId || byId.has(match.matchId)) throw new Error('场次 ID 缺失或重复');
    byId.set(match.matchId, match);
  }
  function visit(id) {
    if (done.has(id)) return;
    const match = byId.get(id);
    if (!match) throw new Error('缺少来源场次');
    if (visiting.has(id)) throw new Error('场次存在循环依赖');
    visiting.add(id);
    for (const ref of [match.lowSeedFrom, ...(match.fromWinners ?? []), ...(match.fromLosers ?? [])]) {
      if (ref) visit(ref);
    }
    visiting.delete(id);
    done.add(id);
    ordered.push(match);
  }
  for (const id of byId.keys()) visit(id);
  return ordered;
}

/**
 * 从季后赛对阵树与已选胜者自动反推最终 1~8 名，并回填未决出名次的默认值
 */
export function derivePlayoffFinalRanks(bracket, winners = {}, fallbackRanks = {}) {
  if (!bracket) return { ...(fallbackRanks || {}) };
  const matches = [];
  const collect = (obj) => {
    for (const [k, v] of Object.entries(obj || {})) {
      if (k === 'upperHalf' || k === 'lowerHalf') collect(v);
      else if (v?.matchId) matches.push(v);
    }
  };
  collect(bracket);

  const resolved = new Map();
  for (const m of orderBracketMatches(matches)) {
    const blue = m.highSeed || resolved.get(m.fromWinners?.[0])?.winner || resolved.get(m.fromLosers?.[0])?.loser || null;
    const red = m.lowSeed || resolved.get(m.lowSeedFrom || m.fromWinners?.[1])?.winner || resolved.get(m.fromLosers?.[1])?.loser || null;
    const sel = winners?.[m.matchId];
    const winner = sel && [blue, red].includes(sel) ? sel : null;
    const loser = winner ? (winner === blue ? red : blue) : null;
    resolved.set(m.matchId, { blue, red, winner, loser });
  }

  const derived = {};
  const assign = (team, place) => {
    if (team && !Object.hasOwn(derived, team)) derived[team] = place;
  };
  const fin = resolved.get('PO_FINAL');
  if (fin?.winner) { assign(fin.winner, 1); assign(fin.loser, 2); }
  const third = resolved.get('PO_3RD');
  if (third?.winner) { assign(third.winner, 3); assign(third.loser, 4); }
  const fifth = resolved.get('PO_5TH');
  if (fifth?.winner) {
    assign(fifth.winner, 5);
    assign(fifth.loser, 6);
  } else {
    assign(resolved.get('PO_QF_UPPER')?.loser, 5);
    assign(resolved.get('PO_QF_LOWER')?.loser, 5);
  }
  assign(resolved.get('PO_R1_UPPER')?.loser, 7);
  assign(resolved.get('PO_R1_LOWER')?.loser, 7);

  // 若用户尚未选完季后赛全部胜者，用历史名次补齐缺失的位次（不覆盖已决出的战队，也不允许两个冠军）
  const usedRanks = new Set(Object.values(derived));
  for (const [team, rank] of Object.entries(fallbackRanks || {})) {
    if (Object.hasOwn(derived, team)) continue;
    if (Number(rank) === 1 && usedRanks.has(1)) continue;
    derived[team] = Number(rank);
  }
  return derived;
}

// ============================================================================
// 4. 全球总决赛（Worlds）分池分类、防死锁顺延小组抽签 & 八强同组半区规避抽签脚本
// ============================================================================

/**
 * 按 S6–S9 真实官方规则将各赛区种子分类进【入围赛抽签池】与【正赛 16 强抽签池】
 * 精准还原：
 * - S6：无入围赛，16 队直接进正赛三池（EU #1 若未进 MSI 前四则掉入 Pool 2）
 * - S7 & S8：LCK #3 免打入围赛直通正赛 Pool 2；LPL #3 / EU #3 / NA #3 / LMS #3 进入入围赛 Pool 1
 * - S9：历史顺位反转！LPL #3 免打入围赛直通正赛 Pool 2；LCK #3 掉入入围赛 Pool 1！
 */
export function classifyWorldsPools(season, regionalSeeds, msiTop4Regions = null) {
  const pool1Regions = new Set(resolveWorldsPool1Regions(season, msiTop4Regions));

  if (season === 'S6') {
    const mainPool1 = [];
    const mainPool2 = [];
    const mainPool3 = [];

    for (const region of ['LCK', 'LPL', 'EU', 'NA', 'LMS']) {
      const seeds = regionalSeeds[region] || [];
      // 1号种子：MSI前四进Pool 1，第5赛区掉入Pool 2
      if (seeds[0]) {
        (pool1Regions.has(region) ? mainPool1 : mainPool2).push({ teamId: seeds[0], region, seed: 1 });
      }
      // 2号种子全部在Pool 2
      if (seeds[1]) {
        mainPool2.push({ teamId: seeds[1], region, seed: 2 });
      }
      // 3号种子：LCK #3 与 LPL #3 在 Pool 2；EU #3 与 NA #3 在 Pool 3
      if (seeds[2]) {
        if (region === 'LCK' || region === 'LPL') {
          mainPool2.push({ teamId: seeds[2], region, seed: 3 });
        } else {
          mainPool3.push({ teamId: seeds[2], region, seed: 3 });
        }
      }
    }
    for (const wc of regionalSeeds.IWC || []) {
      mainPool3.push({ teamId: wc.teamId || wc, region: wc.region || 'IWC', seed: 1 });
    }

    return { hasPlayIn: false, playInPools: null, mainPool1, mainPool2, mainPool3 };
  }

  // S7, S8, S9 含 12 队入围赛
  const directThirdSeedRegion = season === 'S9' ? 'LPL' : 'LCK';
  const mainPool1 = [];
  const mainPool2 = [];
  const playInPool1 = [];

  for (const region of ['LCK', 'LPL', 'EU', 'NA', 'LMS']) {
    const seeds = regionalSeeds[region] || [];
    if (seeds[0]) {
      (pool1Regions.has(region) ? mainPool1 : mainPool2).push({ teamId: seeds[0], region, seed: 1 });
    }
    if (seeds[1]) {
      mainPool2.push({ teamId: seeds[1], region, seed: 2 });
    }
    if (seeds[2]) {
      if (region === directThirdSeedRegion) {
        mainPool2.push({ teamId: seeds[2], region, seed: 3 });
      } else {
        playInPool1.push({ teamId: seeds[2], region, seed: 3 });
      }
    }
  }

  // 越南 VCS 在 S8/S9 拥有独立直通正赛 Pool 2 席位（1号种子直通正赛 Pool 2，S9另有2号种子进外卡池）
  if ((season === 'S8' || season === 'S9') && regionalSeeds.VCS?.[0]) {
    mainPool2.push({ teamId: regionalSeeds.VCS[0], region: 'VCS', seed: 1 });
  } else if (season === 'S7' && regionalSeeds.GAM_DIRECT) {
    mainPool2.push({ teamId: regionalSeeds.GAM_DIRECT, region: 'GPL', seed: 1 });
  }

  return {
    hasPlayIn: true,
    directThirdSeedRegion,
    playInPools: {
      pool1: playInPool1,
      pool2: regionalSeeds.PLAYIN_POOL2 || [],
      pool3: regionalSeeds.PLAYIN_POOL3 || [],
    },
    mainPool1,
    mainPool2,
    mainPool3: [], // 由入围赛 BO5 突围的 4 支队伍填充
  };
}

/**
 * 递归前向可满足性校验（Exact Lookahead Satisfiability）：
 * 判断在当前已落位 groups 状态下，剩余未抽出的 orderedRemaining 队伍是否【至少存在一种不撞同赛区的完整合法结局】
 */
const MAX_GROUP_DRAW_LOOKAHEAD_STEPS = 200000;

function canCompleteGroupDraw(
  groups,
  slotCapByGroup,
  orderedRemaining,
  idx = 0,
  budget = { steps: 0, maxSteps: MAX_GROUP_DRAW_LOOKAHEAD_STEPS },
) {
  if (idx >= orderedRemaining.length) return true;
  budget.steps += 1;
  if (budget.steps > budget.maxSteps) return false;
  const team = orderedRemaining[idx];
  const triedSignatures = new Set();

  for (const gName of ['A', 'B', 'C', 'D']) {
    const grp = groups[gName];
    if (grp.length >= slotCapByGroup[idx]) continue;
    if (grp.some((t) => t.region === team.region)) continue;

    // 等价组对称剪枝：长度与已落位赛区分布完全相同的候选组对后续可行性完全等价
    const sig = `${grp.length}:${grp.map((t) => t.region).sort().join(',')}`;
    if (triedSignatures.has(sig)) continue;
    triedSignatures.add(sig);

    grp.push(team);
    if (canCompleteGroupDraw(groups, slotCapByGroup, orderedRemaining, idx + 1, budget)) {
      grp.pop();
      return true;
    }
    grp.pop();
  }
  return false;
}

/**
 * 全球总决赛 16 强正赛官方抽签仪式模拟脚本（含同赛区规避 + 前向防死锁自动顺延 Cascade）
 * @param {Array<{teamId:string, region:string}>} pool1 4支队伍
 * @param {Array<{teamId:string, region:string}>} pool2 8支队伍
 * @param {Array<{teamId:string, region:string}>} pool3 4支队伍（S7-S9为入围赛晋级4队）
 */
export function drawWorldsMainGroups(pool1, pool2, pool3, rng = Math.random) {
  if (pool1.length !== 4 || pool2.length !== 8 || pool3.length !== 4) {
    throw new Error(`世界赛正赛 16 强抽签要求 Pool1=4, Pool2=8, Pool3=4，当前收到 ${pool1.length}/${pool2.length}/${pool3.length}`);
  }

  const regionCounts = new Map();
  for (const team of [...pool1, ...pool2, ...pool3]) {
    const region = typeof team?.region === 'string' ? team.region.trim() : '';
    if (!region) continue;
    const nextCount = (regionCounts.get(region) || 0) + 1;
    regionCounts.set(region, nextCount);
    if (nextCount > 4) {
      throw new Error(`世界赛正赛 16 强抽签无合法解：赛区 ${region} 共有超过 4 支队伍，违反 4 组同赛区规避上限。`);
    }
  }

  const drawOrder = [
    ...shuffleWithRng(pool1, rng),
    ...shuffleWithRng(pool2, rng),
    ...shuffleWithRng(pool3, rng),
  ];

  // 官方分池容量上限：
  // 索引 0..3 (Pool 1)：每组 1 人 (cap=1)
  // 索引 4..11 (Pool 2)：每组最多 1+2=3 人 (cap=3)，且现场优先填第2行(size===1)再填第3行(size===2)
  // 索引 12..15 (Pool 3)：每组最多 4 人 (cap=4)
  const slotCapByStep = drawOrder.map((_, idx) => {
    if (idx < 4) return 1;
    if (idx < 12) return 3;
    return 4;
  });

  const groups = { A: [], B: [], C: [], D: [] };
  const drawLog = [];

  for (let i = 0; i < drawOrder.length; i++) {
    const team = drawOrder[i];
    const cap = slotCapByStep[i];
    const skippedGroups = [];
    let placedGroup = null;

    // 真实抽签台顺序：优先填人数较少的行（即先铺满 A2..D2，若末位同赛区冲突则顺延至 A3 并由下一抽回填 D2）
    const candidateGroups = ['A', 'B', 'C', 'D']
      .filter((g) => groups[g].length < cap)
      .sort((g1, g2) => groups[g1].length - groups[g2].length || g1.localeCompare(g2));

    for (const gName of candidateGroups) {
      if (groups[gName].some((t) => t.region === team.region)) {
        skippedGroups.push({ group: gName, reason: `同赛区规避 (${team.region})` });
        continue;
      }

      groups[gName].push(team);
      const feasible = canCompleteGroupDraw(groups, slotCapByStep, drawOrder, i + 1, {
        steps: 0,
        maxSteps: MAX_GROUP_DRAW_LOOKAHEAD_STEPS,
      });
      if (feasible) {
        placedGroup = gName;
        break;
      } else {
        groups[gName].pop();
        skippedGroups.push({ group: gName, reason: '防后续队伍同赛区死锁顺延 (Cascade)' });
      }
    }

    if (!placedGroup) {
      throw new Error(`抽签无合法解：第 ${i + 1} 抽 ${team.teamId} (${team.region}) 无法落位，请检查分池赛区数量是否超过4支`);
    }

    drawLog.push({
      step: i + 1,
      teamId: team.teamId,
      region: team.region,
      assignedGroup: placedGroup,
      skippedGroups,
    });
  }

  return { groups, drawLog };
}

/**
 * 全球总决赛 12 队入围赛（Play-In）小组抽签 + 第二轮淘汰赛抽签脚本（S7–S9）
 */
export function drawWorldsPlayInGroups(playInPools, rng = Math.random) {
  const { pool1, pool2, pool3 } = playInPools;
  if (pool1.length !== 4 || pool2.length !== 4 || pool3.length !== 4) {
    throw new Error('世界赛 12 队入围赛抽签要求 Pool1=4, Pool2=4, Pool3=4');
  }
  const groups = { A: [], B: [], C: [], D: [] };
  const groupKeys = ['A', 'B', 'C', 'D'];

  for (const pool of [pool1, pool2, pool3]) {
    const shuffled = shuffleWithRng(pool, rng);
    for (let i = 0; i < 4; i++) {
      groups[groupKeys[i]].push(shuffled[i]);
    }
  }
  return groups;
}

/**
 * 入围赛突围淘汰赛抽签：4个小组第1随机抽签对阵【异组】小组第2（含防尾签撞同组预判）
 * @param {Array<{group:'A'|'B'|'C'|'D', first: object, second: object}>} groupResults
 */
export function drawPlayInKnockoutPairs(groupResults, rng = Math.random) {
  if (!Array.isArray(groupResults) || groupResults.length !== 4) {
    throw new Error('入围赛淘汰赛抽签需要恰好 4 个小组（A/B/C/D）的头名与次名');
  }
  const groups = new Set(groupResults.map((result) => result?.group));
  if (!['A', 'B', 'C', 'D'].every((group) => groups.has(group))) {
    throw new Error('入围赛淘汰赛抽签需要 A/B/C/D 四个不同的小组');
  }

  const firsts = shuffleWithRng(groupResults.map((g) => ({ ...g.first, fromGroup: g.group })), rng);
  const seconds = shuffleWithRng(groupResults.map((g) => ({ ...g.second, fromGroup: g.group })), rng);
  const usedSecond = new Array(4).fill(false);
  const pairs = [];

  function canFinish(idx) {
    if (idx >= 4) return true;
    for (let j = 0; j < 4; j++) {
      if (usedSecond[j] || seconds[j].fromGroup === firsts[idx].fromGroup) continue;
      usedSecond[j] = true;
      if (canFinish(idx + 1)) {
        usedSecond[j] = false;
        return true;
      }
      usedSecond[j] = false;
    }
    return false;
  }

  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      if (usedSecond[j] || seconds[j].fromGroup === firsts[i].fromGroup) continue;
      usedSecond[j] = true;
      if (canFinish(i + 1)) {
        pairs.push({ matchId: `PLAYIN_KO_${i + 1}`, format: 'BO5', highSeed: firsts[i], lowSeed: seconds[j] });
        break;
      }
      usedSecond[j] = false;
    }
  }
  return pairs;
}

/**
 * 全球总决赛八强淘汰赛（Quarterfinals）官方抽签脚本
 * 铁律：
 * 1. 小组第 1 抽签对阵小组第 2（同赛区不规避，可内战）；
 * 2. 【同小组上下半区强制分离】：来自同一小组的 #1 与 #2 绝不能分在同一半区（总决赛前绝不可能再次相遇）！
 * @param {Array<{group:'A'|'B'|'C'|'D', first: object, second: object}>} mainGroupResults
 */
export function drawWorldsKnockoutBracket(mainGroupResults, rng = Math.random) {
  if (!Array.isArray(mainGroupResults) || mainGroupResults.length !== 4) {
    throw new Error('八强淘汰赛抽签需要 A/B/C/D 四个小组的头名与次名');
  }
  const groups = new Set(mainGroupResults.map((result) => result?.group));
  if (!['A', 'B', 'C', 'D'].every((group) => groups.has(group))) {
    throw new Error('八强淘汰赛抽签需要 A/B/C/D 四个不同的小组');
  }

  // 先随机抽出 4 个小组第一依次落入 QF1, QF2 (上半区) 与 QF3, QF4 (下半区)
  const firstSeeds = shuffleWithRng(
    mainGroupResults.map((g) => ({ ...g.first, fromGroup: g.group })),
    rng
  );
  const secondSeeds = shuffleWithRng(
    mainGroupResults.map((g) => ({ ...g.second, fromGroup: g.group })),
    rng
  );

  // 记录每个小组的 #1 落在了上半区('UPPER')还是下半区('LOWER')
  const firstSeedHalfByGroup = {
    [firstSeeds[0].fromGroup]: 'UPPER',
    [firstSeeds[1].fromGroup]: 'UPPER',
    [firstSeeds[2].fromGroup]: 'LOWER',
    [firstSeeds[3].fromGroup]: 'LOWER',
  };

  const qfSlots = [
    { matchId: 'WORLDS_QF1', half: 'UPPER', seed1: firstSeeds[0], seed2: null },
    { matchId: 'WORLDS_QF2', half: 'UPPER', seed1: firstSeeds[1], seed2: null },
    { matchId: 'WORLDS_QF3', half: 'LOWER', seed1: firstSeeds[2], seed2: null },
    { matchId: 'WORLDS_QF4', half: 'LOWER', seed1: firstSeeds[3], seed2: null },
  ];

  function canCompleteQF(secondIdx) {
    if (secondIdx >= 4) return true;
    const cand = secondSeeds[secondIdx];
    const forbiddenHalf = firstSeedHalfByGroup[cand.fromGroup];

    for (const slot of qfSlots) {
      if (slot.seed2 !== null) continue;
      if (slot.half === forbiddenHalf) continue;
      slot.seed2 = cand;
      if (canCompleteQF(secondIdx + 1)) {
        slot.seed2 = null;
        return true;
      }
      slot.seed2 = null;
    }
    return false;
  }

  const drawLog = [];
  for (let i = 0; i < 4; i++) {
    const cand = secondSeeds[i];
    const forbiddenHalf = firstSeedHalfByGroup[cand.fromGroup];
    let assignedSlot = null;

    for (const slot of qfSlots) {
      if (slot.seed2 !== null) continue;
      if (slot.half === forbiddenHalf) continue;

      slot.seed2 = cand;
      if (canCompleteQF(i + 1)) {
        assignedSlot = slot.matchId;
        break;
      }
      slot.seed2 = null;
    }

    if (!assignedSlot) {
      throw new Error(`八强抽签异常死锁：${cand.teamId} (来自${cand.fromGroup}组)`);
    }
    drawLog.push({ step: i + 1, teamId: cand.teamId, fromGroup: cand.fromGroup, assignedMatch: assignedSlot });
  }

  return {
    upperHalf: {
      qf1: qfSlots[0],
      qf2: qfSlots[1],
      semifinal: { matchId: 'WORLDS_SF1', format: 'BO5', fromWinners: ['WORLDS_QF1', 'WORLDS_QF2'] },
    },
    lowerHalf: {
      qf3: qfSlots[2],
      qf4: qfSlots[3],
      semifinal: { matchId: 'WORLDS_SF2', format: 'BO5', fromWinners: ['WORLDS_QF3', 'WORLDS_QF4'] },
    },
    grandFinal: { matchId: 'WORLDS_FINAL', format: 'BO5', fromWinners: ['WORLDS_SF1', 'WORLDS_SF2'] },
    drawLog,
  };
}

/**
 * 根据常规赛赛程、历史默认胜负与用户自定义胜负，实时计算 LPL 常规赛积分榜。
 * 常规赛对阵不可自定义，但允许通过 matchResults 覆盖任意场次的胜者与比分；
 * 未覆盖的场次在截至日期（或全赛季模式）内自动采用 historicalResult。
 */
export function buildLplRegularStandings(
  stageId,
  schedule = [],
  historyGroups = null,
  matchResults = {},
  { currentDate = '', includeFutureHistorical = false } = {},
) {
  if (!stageId || !historyGroups || typeof historyGroups !== 'object') return null;
  const stageMatches = (Array.isArray(schedule) ? schedule : []).filter(
    (m) => m && m.stageId === stageId && m.category === 'LPL_REG',
  );
  if (!stageMatches.length) return null;

  const season = String(stageId).slice(0, 2);
  const groupKeys = Object.keys(historyGroups);
  const canonicalByKey = new Map();
  const baseOrder = new Map();
  const stats = new Map();
  const h2h = new Map();

  for (const gKey of groupKeys) {
    (historyGroups[gKey] || []).forEach((teamId, idx) => {
      const tk = teamTagKey(teamId);
      canonicalByKey.set(tk, teamId);
      baseOrder.set(tk, idx);
      stats.set(tk, {
        teamId,
        groupKey: gKey,
        matchWins: 0,
        matchLosses: 0,
        gameWins: 0,
        gameLosses: 0,
        gameDiff: 0,
        played: 0,
      });
    });
  }

  const parseScore = (scoreStr) => {
    const m = /^(\d+)\s*[:：-]\s*(\d+)$/.exec(String(scoreStr || '').trim());
    if (!m) return [2, 0];
    const a = Number(m[1]), b = Number(m[2]);
    return a >= b ? [a, b] : [b, a];
  };

  let settledMatches = 0;
  let overriddenCount = 0;

  for (const match of stageMatches) {
    const blueKey = teamTagKey(match.blue);
    const redKey = teamTagKey(match.red);
    if (!stats.has(blueKey) || !stats.has(redKey)) continue;

    const custom = resultForMatch(match, matchResults?.[match.id]);
    let effective = null;
    if (custom) {
      effective = { winner: custom.winner, score: custom.score || match.historicalResult?.score || '2:0' };
      const histWinner = match.historicalResult?.winner;
      const histScore = match.historicalResult?.score;
      if (
        !histWinner
        || teamTagKey(effective.winner) !== teamTagKey(histWinner)
        || (histScore && effective.score && effective.score !== histScore)
      ) {
        overriddenCount += 1;
      }
    } else if (
      match.historicalResult?.winner
      && (includeFutureHistorical || !currentDate || match.date <= currentDate)
    ) {
      effective = match.historicalResult;
    }

    if (!effective) continue;
    const winKey = teamTagKey(effective.winner);
    if (winKey !== blueKey && winKey !== redKey) continue;
    const loseKey = winKey === blueKey ? redKey : blueKey;
    const [hi, lo] = parseScore(effective.score);

    const wRow = stats.get(winKey);
    const lRow = stats.get(loseKey);
    wRow.matchWins += 1;
    wRow.gameWins += hi;
    wRow.gameLosses += lo;
    wRow.gameDiff = wRow.gameWins - wRow.gameLosses;
    wRow.played += 1;

    lRow.matchLosses += 1;
    lRow.gameWins += lo;
    lRow.gameLosses += hi;
    lRow.gameDiff = lRow.gameWins - lRow.gameLosses;
    lRow.played += 1;

    const pairKey = `${winKey}>${loseKey}`;
    h2h.set(pairKey, (h2h.get(pairKey) || 0) + 1);
    settledMatches += 1;
  }

  const groups = {};
  const computedStandings = {};
  const isSingleTable = groupKeys.length === 1 && groupKeys[0] === 'table';
  const playoffCutoff = isSingleTable ? 8 : 4;
  const hasRelegation = !isSingleTable && (season === 'S6' || season === 'S7');

  for (const gKey of groupKeys) {
    const rows = (historyGroups[gKey] || [])
      .map((teamId) => stats.get(teamTagKey(teamId)))
      .filter(Boolean)
      .sort((a, b) => {
        if (b.matchWins !== a.matchWins) return b.matchWins - a.matchWins;
        if (b.gameDiff !== a.gameDiff) return b.gameDiff - a.gameDiff;
        const ak = teamTagKey(a.teamId);
        const bk = teamTagKey(b.teamId);
        const h2hDiff = (h2h.get(`${bk}>${ak}`) || 0) - (h2h.get(`${ak}>${bk}`) || 0);
        if (h2hDiff !== 0) return h2hDiff;
        if (b.gameWins !== a.gameWins) return b.gameWins - a.gameWins;
        return (baseOrder.get(ak) ?? 99) - (baseOrder.get(bk) ?? 99);
      })
      .map((row, idx) => {
        const rank = idx + 1;
        const qualifyZone = rank <= playoffCutoff
          ? 'PLAYOFFS'
          : (hasRelegation ? 'RELEGATION' : 'OUT');
        const statusLabel = qualifyZone === 'PLAYOFFS'
          ? '晋级季后赛'
          : (qualifyZone === 'RELEGATION' ? '保级赛区' : '无缘季后赛');
        return { ...row, rank, qualifyZone, statusLabel };
      });
    groups[gKey] = rows;
    computedStandings[gKey] = rows.map((r) => r.teamId);
  }

  return {
    stageId,
    season,
    totalMatches: stageMatches.length,
    settledMatches,
    overriddenCount,
    cutoffDate: includeFutureHistorical ? '' : currentDate,
    groups,
    computedStandings,
  };
}

/**
 * 合并同一赛季春季与夏季常规赛实时战绩（支持席位改名继承，如 S6 QG→NB、EPA→GT、HYG→SAT），
 * 生成全年常规赛春夏累计积分榜，与世界赛年度总积分榜并列展示。
 */
export function buildLplAnnualRegularStandings(
  season,
  schedule = [],
  historyLpl = null,
  matchResults = {},
  { currentDate = '' } = {},
) {
  if (!season || !historyLpl) return null;
  const springId = `${season}_SPRING_REG`;
  const summerId = `${season}_SUMMER_REG`;
  if (!historyLpl[springId] || !historyLpl[summerId]) return null;

  const springBoard = buildLplRegularStandings(springId, schedule, historyLpl[springId], matchResults, {
    currentDate,
    includeFutureHistorical: !currentDate,
  });
  const summerBoard = buildLplRegularStandings(summerId, schedule, historyLpl[summerId], matchResults, {
    currentDate,
    includeFutureHistorical: !currentDate,
  });
  if (!springBoard || !summerBoard || springBoard.totalMatches < 10 || summerBoard.totalMatches < 10) return null;

  const rebrands = LPL_MIDSEASON_REBRANDS[season] || {};
  const mapTeam = (teamId) => rebrands[teamTagKey(teamId)] || teamId;
  const combined = new Map();

  const ensure = (teamId, alias = '') => {
    const key = teamTagKey(teamId);
    if (!combined.has(key)) {
      combined.set(key, {
        teamId,
        springAlias: alias && teamTagKey(alias) !== key ? alias : '',
        springMatchWins: 0,
        springMatchLosses: 0,
        springGameWins: 0,
        springGameLosses: 0,
        summerMatchWins: 0,
        summerMatchLosses: 0,
        summerGameWins: 0,
        summerGameLosses: 0,
        totalMatchWins: 0,
        totalMatchLosses: 0,
        totalGameWins: 0,
        totalGameLosses: 0,
        totalGameDiff: 0,
        totalPlayed: 0,
      });
    } else if (alias && teamTagKey(alias) !== key && !combined.get(key).springAlias) {
      combined.get(key).springAlias = alias;
    }
    return combined.get(key);
  };

  for (const row of Object.values(springBoard.groups).flat()) {
    const canonical = mapTeam(row.teamId);
    const entry = ensure(canonical, row.teamId);
    entry.springMatchWins += row.matchWins;
    entry.springMatchLosses += row.matchLosses;
    entry.springGameWins += row.gameWins;
    entry.springGameLosses += row.gameLosses;
  }

  for (const row of Object.values(summerBoard.groups).flat()) {
    const entry = ensure(row.teamId);
    entry.summerMatchWins += row.matchWins;
    entry.summerMatchLosses += row.matchLosses;
    entry.summerGameWins += row.gameWins;
    entry.summerGameLosses += row.gameLosses;
  }

  const rows = [...combined.values()]
    .map((e) => {
      const totalMatchWins = e.springMatchWins + e.summerMatchWins;
      const totalMatchLosses = e.springMatchLosses + e.summerMatchLosses;
      const totalGameWins = e.springGameWins + e.summerGameWins;
      const totalGameLosses = e.springGameLosses + e.summerGameLosses;
      return {
        ...e,
        displayLabel: e.springAlias ? `${e.teamId}（原 ${e.springAlias}）` : e.teamId,
        totalMatchWins,
        totalMatchLosses,
        totalGameWins,
        totalGameLosses,
        totalGameDiff: totalGameWins - totalGameLosses,
        totalPlayed: totalMatchWins + totalMatchLosses,
      };
    })
    .sort((a, b) => (
      b.totalMatchWins - a.totalMatchWins
      || b.totalGameDiff - a.totalGameDiff
      || b.summerMatchWins - a.summerMatchWins
      || b.totalGameWins - a.totalGameWins
      || a.teamId.localeCompare(b.teamId)
    ))
    .map((row, idx) => ({ ...row, rank: idx + 1 }));

  return {
    season,
    springSettled: springBoard.settledMatches,
    springTotal: springBoard.totalMatches,
    summerSettled: summerBoard.settledMatches,
    summerTotal: summerBoard.totalMatches,
    overriddenCount: springBoard.overriddenCount + summerBoard.overriddenCount,
    rows,
  };
}

const WORLDS_HISTORICAL_GROUP_ORDER = Object.freeze({
  S6_WORLDS: Object.freeze({
    A: Object.freeze(['ROX', 'ANX', 'CLG', 'G2']),
    B: Object.freeze(['SKT', 'C9', 'IM', 'FW']),
    C: Object.freeze(['H2K', 'EDG', 'AHQ', 'INTZ']),
    D: Object.freeze(['SSG', 'RNG', 'TSM', 'SPY']),
  }),
  S7_WORLDS: Object.freeze({
    A: Object.freeze(['SKT', 'C9', 'EDG', 'AHQ']),
    B: Object.freeze(['LZ', 'FNC', 'GAM', 'IMT']),
    C: Object.freeze(['RNG', 'SSG', 'G2', 'FB']),
    D: Object.freeze(['WE', 'MSF', 'TSM', 'FW']),
  }),
  S8_WORLDS: Object.freeze({
    A: Object.freeze(['AFS', 'G2', 'FW', 'PVB']),
    B: Object.freeze(['RNG', 'C9', 'VIT', 'GEN']),
    C: Object.freeze(['KT', 'EDG', 'TL', 'MAD']),
    D: Object.freeze(['FNC', 'iG', '100T', 'GRX']),
  }),
  S9_WORLDS: Object.freeze({
    A: Object.freeze(['GRF', 'G2', 'C9', 'HKA']),
    B: Object.freeze(['FPX', 'SPY', 'JT', 'GAM']),
    C: Object.freeze(['SKT', 'FNC', 'RNG', 'CG']),
    D: Object.freeze(['DWG', 'iG', 'TL', 'AHQ']),
  }),
});

/**
 * 将已确认的世界赛 16 强分组（A/B/C/D 每组 4 队）按 groupSlots 一一映射填入日历小组赛 BO1 赛程。
 * 仅作用于小组赛赛程（W_G[A-D]_xx），与淘汰赛八强抽签完全解耦。
 */
export function mapWorldsGroupsToScheduleOverrides(stageId, lplSchedule, drawnGroups) {
  if (!drawnGroups || typeof drawnGroups !== 'object') return {};
  const groupMatches = (lplSchedule || []).filter(
    (m) => m.stageId === stageId && /^W_G([A-D])_\d+$/.test(m.bracketRef?.matchId || ''),
  );
  const out = {};
  for (const m of groupMatches) {
    const g = m.group || m.bracketRef.matchId.match(/^W_G([A-D])_/)?.[1];
    const roster = drawnGroups[g];
    if (!Array.isArray(roster) || roster.length < 4 || !Array.isArray(m.groupSlots)) continue;
    const [bIdx, rIdx] = m.groupSlots;
    const bItem = roster[bIdx];
    const rItem = roster[rIdx];
    const blue = typeof bItem === 'string' ? bItem : bItem?.teamId || '';
    const red = typeof rItem === 'string' ? rItem : rItem?.teamId || '';
    if (!blue || !red) continue;
    const key = scheduledMatchKey(m);
    if (key) out[key] = { blue, red };
  }
  return out;
}

/**
 * 根据世界赛小组赛 BO1 赛程与自定义胜负实时计算 A/B/C/D 四组积分榜与各组前二晋级名单。
 * 支持两种模式：1) 已写入自定义分组（drawnGroups）；2) 沿用历史分组并按实时 LPL 1/2/3 号种子自动替换。
 */
export function buildWorldsGroupStandings(stageId, lplSchedule, matchResults = {}, options = {}) {
  const { drawnGroups = null, lplSeedMap = null } = options || {};
  const groupMatches = (lplSchedule || []).filter(
    (m) => m.stageId === stageId && /^W_G([A-D])_\d+$/.test(m.bracketRef?.matchId || ''),
  );
  if (!groupMatches.length) return null;

  const subTeam = (name) => {
    if (!lplSeedMap || !name) return name;
    return lplSeedMap[teamTagKey(name)] ?? name;
  };
  const overrides = drawnGroups ? mapWorldsGroupsToScheduleOverrides(stageId, groupMatches, drawnGroups) : {};
  const statsByGroup = { A: new Map(), B: new Map(), C: new Map(), D: new Map() };
  const ensure = (g, teamId, slotOrder) => {
    const k = teamTagKey(teamId);
    if (!statsByGroup[g].has(k)) {
      statsByGroup[g].set(k, { teamId, wins: 0, losses: 0, h2h: new Map(), slotOrder });
    }
    return statsByGroup[g].get(k);
  };

  let overriddenCount = 0;
  let settledMatches = 0;
  for (const m of groupMatches) {
    const g = m.group || m.bracketRef.matchId.match(/^W_G([A-D])_/)?.[1];
    if (!statsByGroup[g]) continue;
    const key = scheduledMatchKey(m);
    const ov = overrides[key];
    const blue = ov ? ov.blue : subTeam(m.blue);
    const red = ov ? ov.red : subTeam(m.red);
    if (!blue || !red) continue;
    const [bSlot = 0, rSlot = 1] = m.groupSlots || [0, 1];
    ensure(g, blue, bSlot);
    ensure(g, red, rSlot);

    const pair = { blue, red };
    const custom = resultForMatch(pair, matchResults?.[m.id]);
    let winner = null;
    if (custom?.winner) {
      winner = teamTagKey(custom.winner) === teamTagKey(blue) ? blue : red;
      overriddenCount += 1;
    } else if (!ov && m.historicalResult?.winner) {
      const histWin = subTeam(m.historicalResult.winner);
      winner = teamTagKey(histWin) === teamTagKey(blue) ? blue : (teamTagKey(histWin) === teamTagKey(red) ? red : null);
    }
    if (!winner) continue;
    const loser = winner === blue ? red : blue;
    const wRow = statsByGroup[g].get(teamTagKey(winner));
    const lRow = statsByGroup[g].get(teamTagKey(loser));
    if (!wRow || !lRow) continue;
    wRow.wins += 1;
    lRow.losses += 1;
    wRow.h2h.set(teamTagKey(loser), (wRow.h2h.get(teamTagKey(loser)) || 0) + 1);
    settledMatches += 1;
  }

  const groupsOut = {};
  const advancers = {};
  const histOrderMap = WORLDS_HISTORICAL_GROUP_ORDER[stageId] || {};
  for (const g of ['A', 'B', 'C', 'D']) {
    const histOrder = (histOrderMap[g] || []).map((t) => teamTagKey(subTeam(t)));
    const rows = [...statsByGroup[g].values()].sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      const aKey = teamTagKey(a.teamId);
      const bKey = teamTagKey(b.teamId);
      const aVsB = a.h2h.get(bKey) || 0;
      const bVsA = b.h2h.get(aKey) || 0;
      if (aVsB !== bVsA) return bVsA - aVsB;
      const aHist = histOrder.indexOf(aKey);
      const bHist = histOrder.indexOf(bKey);
      if (aHist >= 0 && bHist >= 0 && aHist !== bHist) return aHist - bHist;
      return a.slotOrder - b.slotOrder;
    });
    groupsOut[g] = rows;
    advancers[g] = rows.slice(0, 2).map((r) => r.teamId);
  }

  const advancersList = ['A', 'B', 'C', 'D'].map((g) => ({
    group: g,
    first: { teamId: advancers[g]?.[0] || '' },
    second: { teamId: advancers[g]?.[1] || '' },
  }));
  const isComplete = groupMatches.length > 0
    && settledMatches === groupMatches.length
    && advancersList.every((item) => item.first.teamId && item.second.teamId);

  return {
    stageId,
    totalMatches: groupMatches.length,
    settledMatches,
    overriddenCount,
    isComplete,
    groups: groupsOut,
    advancers,
    advancersList,
    advancersSignature: isComplete ? JSON.stringify(advancers) : '',
  };
}

/**
 * 仅在小组赛全部完赛且 8 强名额完整时，自动导入四组前二执行八强同组半区分离抽签。
 * 名额不完整时返回 null，绝不启动抽签（日历保持默认历史淘汰赛赛程）。
 */
export function drawConfirmedWorldsKnockout(groupStandings, rng = Math.random) {
  if (!groupStandings || !groupStandings.isComplete) return null;
  return drawWorldsKnockoutBracket(groupStandings.advancersList, rng);
}
