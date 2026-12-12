/**
 * BO1 / BO3 / BO5 系列赛状态机 (Series Manager)
 * 职责：
 * 1. 按 BO1 / BO3 / BO5（支持让分如 1:0）追踪双方总比分与胜场门槛；
 * 2. 第 1 局前抛硬币决定优先选边权，由获胜方选择蓝色方或红色方；
 * 3. 每小局 BP 结束后登记本局胜负、双方完整五路阵容、本局 MVP 与发挥亮眼英雄，未达胜场门槛则进入下一小局并由上一局【败方选边】；
 * 4. 选边时同步维护双方队伍、执子控制器与主角视角归属，并向下一小局输出防头铁复盘与生死局状态。
 */

import { swapBenchWithStarter } from './roster_manager.js';

const clone = (value) => structuredClone(value);

export function parseSeriesFormat(format = 'BO3') {
  const norm = String(format || 'BO3').trim().toUpperCase();
  if (norm === 'BO1') return { format: 'BO1', maxGames: 1, winsRequired: 1 };
  if (norm === 'BO5') return { format: 'BO5', maxGames: 5, winsRequired: 3 };
  return { format: 'BO3', maxGames: 3, winsRequired: 2 };
}

export function createSeriesState({
  matchId = null,
  roundLabel = '',
  format = 'BO3',
  teamA,
  teamB,
  controllerA = 'HUMAN',
  controllerB = 'LOCAL_SMART',
  povTeamKey = null,
  startingScore = null,
  bracketRef = null,
} = {}) {
  const { format: fmt, maxGames, winsRequired } = parseSeriesFormat(format);
  const tagA = teamA?.team_tag || 'A';
  const tagB = teamB?.team_tag || 'B';
  const startA = Number(startingScore?.[tagA] ?? startingScore?.A ?? 0) || 0;
  const startB = Number(startingScore?.[tagB] ?? startingScore?.B ?? 0) || 0;

  return {
    matchId,
    roundLabel,
    bracketRef: bracketRef ? clone(bracketRef) : null,
    format: fmt,
    maxGames,
    winsRequired,
    teams: { A: clone(teamA), B: clone(teamB) },
    controllers: { A: controllerA, B: controllerB },
    povTeamKey: povTeamKey === 'A' || povTeamKey === 'B' ? povTeamKey : null,
    score: { A: startA, B: startB },
    currentGame: 1,
    phase: 'COIN_TOSS', // 'COIN_TOSS' | 'SIDE_SELECT' | 'IN_GAME' | 'SERIES_COMPLETE'
    coinWinner: null,
    sideSelector: null, // 'A' | 'B'
    sideSelectReason: '',
    currentSides: { BLUE: 'A', RED: 'B' },
    games: [],
    substitutions: [],
    winnerKey: null,
    winnerTag: null,
    loserTag: null,
    finalScore: null,
  };
}

/**
 * 赛前抛硬币：随机决定第 1 局选边权归属（支持注入 rng 以便测试复现）
 */
export function tossCoin(series, rng = Math.random) {
  if (!series || series.phase !== 'COIN_TOSS') {
    throw new Error('当前不在赛前抛硬币阶段');
  }
  const winnerKey = rng() < 0.5 ? 'A' : 'B';
  series.coinWinner = winnerKey;
  series.sideSelector = winnerKey;
  series.sideSelectReason = 'COIN_TOSS';
  series.phase = 'SIDE_SELECT';
  return {
    coinWinner: winnerKey,
    winnerTeam: series.teams[winnerKey],
  };
}

/**
 * 由当前拥有选边权的一方选择蓝色方或红色方，返回本小局对应的双方配置
 */
export function chooseSideForGame(series, chosenSide) {
  if (!series || series.phase !== 'SIDE_SELECT' || !series.sideSelector) {
    throw new Error('当前不在选边阶段');
  }
  const side = String(chosenSide || '').toUpperCase();
  if (side !== 'BLUE' && side !== 'RED') {
    throw new Error('选边必须为 BLUE（蓝色方）或 RED（红色方）');
  }
  const selector = series.sideSelector;
  const other = selector === 'A' ? 'B' : 'A';
  series.currentSides = side === 'BLUE'
    ? { BLUE: selector, RED: other }
    : { BLUE: other, RED: selector };
  series.phase = 'IN_GAME';
  return buildGameSideAssignment(series);
}

/**
 * 根据 series.currentSides 生成本小局的蓝红队伍、控制器与主角视角侧
 */
export function buildGameSideAssignment(series) {
  const blueKey = series.currentSides.BLUE;
  const redKey = series.currentSides.RED;
  const povSide = series.povTeamKey
    ? (series.povTeamKey === blueKey ? 'BLUE' : 'RED')
    : null;
  return {
    blueKey,
    redKey,
    blueTeam: clone(series.teams[blueKey]),
    redTeam: clone(series.teams[redKey]),
    controllers: {
      BLUE: series.controllers[blueKey],
      RED: series.controllers[redKey],
    },
    povSide,
  };
}

function normalizeLineupItems(lineup, fallbackPicks, team, teamTag) {
  if (Array.isArray(lineup) && lineup.length) {
    return lineup.map((entry) => ({
      role: entry.role || '',
      ign: entry.ign || (entry.role && team?.players?.[entry.role]?.ign) || '',
      champId: entry.champId || entry.id || '',
      champName: entry.champName || entry.name_cn || entry.champId || entry.id || '',
      teamTag: entry.teamTag || teamTag || '',
      impactScore: Number(entry.impactScore || 0),
    }));
  }
  if (Array.isArray(fallbackPicks) && fallbackPicks.length) {
    const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];
    return fallbackPicks.map((token, idx) => {
      const role = roles[idx] || '';
      const ign = role ? (team?.players?.[role]?.ign || '') : '';
      return {
        role,
        ign,
        champId: typeof token === 'string' ? token : (token?.champId || ''),
        champName: typeof token === 'string' ? token : (token?.champName || token?.champId || ''),
        teamTag: teamTag || '',
        impactScore: 0,
      };
    });
  }
  return [];
}

function deriveDefaultMvp(rawMvp, winningLineup, winningSide, winnerKey, winnerTag) {
  if (rawMvp && typeof rawMvp === 'object' && (rawMvp.champId || rawMvp.champName || rawMvp.ign)) {
    const matched = winningLineup.find(
      (item) => (rawMvp.champId && item.champId === rawMvp.champId)
        || (rawMvp.champName && item.champName === rawMvp.champName)
        || (rawMvp.role && item.role === rawMvp.role),
    );
    return {
      side: winningSide,
      teamKey: winnerKey,
      teamTag: rawMvp.teamTag || winnerTag,
      role: rawMvp.role || matched?.role || '',
      ign: rawMvp.ign || matched?.ign || '',
      champId: rawMvp.champId || matched?.champId || rawMvp.champName || '',
      champName: rawMvp.champName || matched?.champName || rawMvp.champId || '',
    };
  }
  if (typeof rawMvp === 'string' && rawMvp.trim()) {
    const token = rawMvp.trim();
    const matched = winningLineup.find(
      (item) => item.champId === token || item.champName === token || item.ign === token,
    );
    if (matched) {
      return {
        side: winningSide,
        teamKey: winnerKey,
        teamTag: winnerTag,
        role: matched.role,
        ign: matched.ign,
        champId: matched.champId,
        champName: matched.champName,
      };
    }
    return { side: winningSide, teamKey: winnerKey, teamTag: winnerTag, role: '', ign: '', champId: token, champName: token };
  }
  if (!winningLineup.length) return null;
  const sorted = [...winningLineup].sort((a, b) => (b.impactScore || 0) - (a.impactScore || 0));
  const best = sorted[0];
  return {
    side: winningSide,
    teamKey: winnerKey,
    teamTag: winnerTag,
    role: best.role || '',
    ign: best.ign || '',
    champId: best.champId || best.champName || '',
    champName: best.champName || best.champId || '',
  };
}

function deriveStandoutHeroes(rawStandouts, winningLineup, mvp, winnerTag) {
  if (Array.isArray(rawStandouts) && rawStandouts.length) {
    return rawStandouts.map((entry) => {
      if (typeof entry === 'string') {
        const hit = winningLineup.find((item) => item.champId === entry || item.champName === entry);
        return hit
          ? { champId: hit.champId, champName: hit.champName, role: hit.role, ign: hit.ign, teamTag: winnerTag }
          : { champId: entry, champName: entry, role: '', ign: '', teamTag: winnerTag };
      }
      const hit = winningLineup.find(
        (item) => (entry.champId && item.champId === entry.champId) || (entry.champName && item.champName === entry.champName),
      );
      return {
        champId: entry.champId || hit?.champId || entry.champName || '',
        champName: entry.champName || hit?.champName || entry.champId || '',
        role: entry.role || hit?.role || '',
        ign: entry.ign || hit?.ign || '',
        teamTag: entry.teamTag || winnerTag,
      };
    }).filter((x) => x.champId || x.champName);
  }
  if (!winningLineup.length) return mvp ? [{ champId: mvp.champId, champName: mvp.champName, role: mvp.role, ign: mvp.ign, teamTag: winnerTag }] : [];
  const sorted = [...winningLineup].sort((a, b) => (b.impactScore || 0) - (a.impactScore || 0));
  const picked = [];
  if (mvp) {
    picked.push({ champId: mvp.champId, champName: mvp.champName, role: mvp.role, ign: mvp.ign, teamTag: winnerTag });
  }
  for (const item of sorted) {
    if (picked.length >= 2) break;
    if (!picked.some((p) => (p.champId && p.champId === item.champId) || p.champName === item.champName)) {
      picked.push({ champId: item.champId, champName: item.champName, role: item.role, ign: item.ign, teamTag: winnerTag });
    }
  }
  return picked;
}

/**
 * 登记当前小局胜负：记录双方完整五路阵容、上局 MVP 与发挥亮眼英雄；
 * 未达赛制胜场门槛则切入下一局并由【上一局败方选边】；否则结束系列赛
 */
export function recordGameResult(series, winningSide, gameSummary = null) {
  if (!series || series.phase !== 'IN_GAME') {
    throw new Error('当前不在对局结算阶段');
  }
  const side = String(winningSide || '').toUpperCase();
  if (side !== 'BLUE' && side !== 'RED') {
    throw new Error('获胜方必须为 BLUE 或 RED');
  }
  const winnerKey = series.currentSides[side];
  const loserKey = winnerKey === 'A' ? 'B' : 'A';
  const blueKey = series.currentSides.BLUE;
  const redKey = series.currentSides.RED;
  const blueTeam = series.teams[blueKey];
  const redTeam = series.teams[redKey];
  const blueTag = blueTeam?.team_tag || blueKey;
  const redTag = redTeam?.team_tag || redKey;
  const winnerTag = series.teams[winnerKey]?.team_tag || winnerKey;
  const loserTag = series.teams[loserKey]?.team_tag || loserKey;

  const blueLineup = normalizeLineupItems(gameSummary?.blueLineup, gameSummary?.bluePicks, blueTeam, blueTag);
  const redLineup = normalizeLineupItems(gameSummary?.redLineup, gameSummary?.redPicks, redTeam, redTag);
  const bluePicks = Array.isArray(gameSummary?.bluePicks) && gameSummary.bluePicks.length
    ? [...gameSummary.bluePicks]
    : blueLineup.map((x) => x.champName || x.champId).filter(Boolean);
  const redPicks = Array.isArray(gameSummary?.redPicks) && gameSummary.redPicks.length
    ? [...gameSummary.redPicks]
    : redLineup.map((x) => x.champName || x.champId).filter(Boolean);

  const winningLineup = side === 'BLUE' ? blueLineup : redLineup;
  const mvp = deriveDefaultMvp(gameSummary?.mvp, winningLineup, side, winnerKey, winnerTag);
  const standoutHeroes = deriveStandoutHeroes(gameSummary?.standoutHeroes, winningLineup, mvp, winnerTag);

  series.score[winnerKey] += 1;
  const gameRecord = {
    gameNumber: series.currentGame,
    blueKey,
    redKey,
    blueTag,
    redTag,
    winningSide: side,
    winnerKey,
    winnerTag,
    loserKey,
    loserTag,
    scoreAfter: { A: series.score.A, B: series.score.B },
    bluePicks,
    redPicks,
    blueLineup: blueLineup.map(({ impactScore: _i, ...rest }) => rest),
    redLineup: redLineup.map(({ impactScore: _i, ...rest }) => rest),
    blueBans: Array.isArray(gameSummary?.blueBans) ? [...gameSummary.blueBans] : [],
    redBans: Array.isArray(gameSummary?.redBans) ? [...gameSummary.redBans] : [],
    mvp,
    standoutHeroes,
    reviewNote: String(gameSummary?.reviewNote || '').trim(),
  };
  series.games.push(gameRecord);

  if (series.score[winnerKey] >= series.winsRequired) {
    series.phase = 'SERIES_COMPLETE';
    series.winnerKey = winnerKey;
    series.winnerTag = winnerTag;
    series.loserTag = loserTag;
    series.finalScore = `${series.score[winnerKey]}:${series.score[loserKey]}`;
    series.sideSelector = null;
    series.sideSelectReason = '';
    return {
      finished: true,
      gameRecord,
      winnerKey,
      winnerTag: series.winnerTag,
      loserTag: series.loserTag,
      finalScore: series.finalScore,
    };
  }

  series.currentGame += 1;
  series.sideSelector = loserKey;
  series.sideSelectReason = 'LOSER_CHOICE';
  series.lastSubstitutionNote = '';
  series.phase = 'SIDE_SELECT';
  return {
    finished: false,
    gameRecord,
    winnerKey,
    loserKey,
    nextGame: series.currentGame,
    sideSelector: loserKey,
    sideSelectorTag: loserTag,
  };
}

/**
 * 局间选边阶段修改上一小局的 MVP、发挥亮眼英雄与复盘备注（实时同步进下一小局防头铁上下文）
 */
export function updateLastGameReview(series, { mvpChampId, standoutChampIds, reviewNote } = {}) {
  const lastGame = series?.games?.at(-1);
  if (!lastGame) return null;
  const winLineup = lastGame.winningSide === 'BLUE' ? (lastGame.blueLineup || []) : (lastGame.redLineup || []);

  if (mvpChampId !== undefined && winLineup.length) {
    const matched = winLineup.find((item) => item.champId === mvpChampId || item.champName === mvpChampId);
    if (matched) {
      lastGame.mvp = {
        side: lastGame.winningSide,
        teamKey: lastGame.winnerKey,
        teamTag: lastGame.winnerTag,
        role: matched.role,
        ign: matched.ign,
        champId: matched.champId,
        champName: matched.champName,
      };
      // 确保新选的 MVP 自动包含在亮眼英雄列表中
      const curIds = new Set((lastGame.standoutHeroes || []).map((h) => h.champId || h.champName));
      if (!curIds.has(matched.champId) && !curIds.has(matched.champName)) {
        lastGame.standoutHeroes = [
          { champId: matched.champId, champName: matched.champName, role: matched.role, ign: matched.ign, teamTag: lastGame.winnerTag },
          ...(lastGame.standoutHeroes || []),
        ];
      }
    }
  }

  if (Array.isArray(standoutChampIds) && winLineup.length) {
    const selected = winLineup
      .filter((item) => standoutChampIds.includes(item.champId) || standoutChampIds.includes(item.champName))
      .map((item) => ({
        champId: item.champId,
        champName: item.champName,
        role: item.role,
        ign: item.ign,
        teamTag: lastGame.winnerTag,
      }));
    lastGame.standoutHeroes = selected;
  }

  if (typeof reviewNote === 'string') {
    lastGame.reviewNote = reviewNote.trim();
  }

  return lastGame;
}

export function getPossibleScoresForFormat(format = 'BO3') {
  const { format: fmt } = parseSeriesFormat(format);
  if (fmt === 'BO1') return ['1:0'];
  if (fmt === 'BO5') return ['3:0', '3:1', '3:2'];
  return ['2:0', '2:1'];
}

/**
 * 构造可供双方 AI 教练公开读取的系列赛上下文（严格不含敌方私有思考，不破坏双 AI 战争迷雾）
 */
export function buildPublicSeriesContext(series) {
  if (!series) return null;
  const blueKey = series.currentSides?.BLUE || 'A';
  const redKey = series.currentSides?.RED || 'B';
  const sideSelectorSide = series.sideSelector
    ? (series.sideSelector === blueKey ? 'BLUE' : 'RED')
    : (series.coinWinner ? (series.coinWinner === blueKey ? 'BLUE' : 'RED') : null);
  const selectorKey = series.sideSelector || series.coinWinner;
  const blueScore = series.score?.[blueKey] ?? 0;
  const redScore = series.score?.[redKey] ?? 0;
  const winsRequired = series.winsRequired || 1;
  const isDecider = series.maxGames > 1 && blueScore === winsRequired - 1 && redScore === winsRequired - 1;

  return {
    matchId: series.matchId || null,
    roundLabel: series.roundLabel || '',
    format: series.format,
    maxGames: series.maxGames,
    winsRequired,
    currentGame: series.currentGame,
    isDecider,
    currentSides: { BLUE: blueKey, RED: redKey },
    scoreBySide: {
      BLUE: blueScore,
      RED: redScore,
    },
    sideSelectorSide,
    sideSelectorTag: selectorKey ? (series.teams?.[selectorKey]?.team_tag || selectorKey) : '',
    sideSelectReason: series.sideSelectReason || (series.currentGame === 1 ? 'COIN_TOSS' : 'LOSER_CHOICE'),
    previousGames: (series.games || []).map((g) => ({
      gameNumber: g.gameNumber,
      blueKey: g.blueKey,
      redKey: g.redKey,
      winnerKey: g.winnerKey,
      loserKey: g.loserKey,
      blueTag: g.blueTag,
      redTag: g.redTag,
      winningSide: g.winningSide,
      winnerTag: g.winnerTag,
      loserTag: g.loserTag,
      bluePicks: [...(g.bluePicks || [])],
      redPicks: [...(g.redPicks || [])],
      blueLineup: clone(g.blueLineup || []),
      redLineup: clone(g.redLineup || []),
      blueBans: [...(g.blueBans || [])],
      redBans: [...(g.redBans || [])],
      mvp: g.mvp ? clone(g.mvp) : null,
      standoutHeroes: clone(g.standoutHeroes || []),
      reviewNote: g.reviewNote || '',
    })),
  };
}

/**
 * 局间败方同位置换人（严格校验同位置与拳头 2-Import Rule，替换后立刻生效于下一小局 BP）
 */
export function applySeriesTeamSubstitution(series, teamKey, benchIndex, currentDate = '') {
  if (!series || !series.teams?.[teamKey]) throw new Error('无效的系列赛队伍');
  const team = series.teams[teamKey];
  const sub = team.bench?.[benchIndex];
  if (!sub) throw new Error('无效的替补席序号');
  const res = swapBenchWithStarter(team, benchIndex, sub.role, currentDate);
  series.teams[teamKey] = res.team;
  const record = {
    gameNumber: series.currentGame,
    teamKey,
    teamTag: res.team.team_tag,
    role: sub.role,
    incomingIgn: sub.ign,
    outgoingIgn: res.team.bench?.[benchIndex]?.ign || '',
    summary: res.summary,
  };
  series.substitutions ||= [];
  series.substitutions.push(record);
  series.lastSubstitutionNote = res.summary;
  return { ...res, record };
}
