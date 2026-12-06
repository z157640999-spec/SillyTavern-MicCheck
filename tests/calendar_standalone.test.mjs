import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createCalendarMaster, DEFAULT_DATE } from '../engine/calendar_master.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { CalendarTab, resolveScheduledMatch, seriesStartingScore } from '../ui/tab_calendar_draw.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));

test('日历独立模块包：CalendarTab 渲染、赛程对账与主壳导出契约完整可用', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });

  const state = {
    currentDate: DEFAULT_DATE,
    calendarDrawOverrides: {},
    calendarDerivedDrawKeys: [],
    calendarBracketBoards: {},
    calendarSeasonPlaces: {},
    calendarBracketWinners: {},
    matchResults: {},
  };

  tab.reconcileSchedule(state);
  const sel = calendar.resolve(DEFAULT_DATE);
  const stagePool = buildStageChampionPool(champions, sel.stage);
  const html = tab.render(sel.stage, stagePool, {}, sel.currentDate, {}, {}, null, '<input type="date" />');

  assert.ok(html.length > 200);
  assert.equal(typeof seriesStartingScore, 'function');
  assert.equal(typeof resolveScheduledMatch, 'function');
  assert.deepEqual(Object.keys(tab.exportState()).sort(), ['bracketWinners', 'seasonPlaces']);
});

import { buildLplRegularStandings, buildMsiGroupStandings, resolveWorldsPool1Regions, classifyMSIKnockoutAndPool1, classifyWorldsPools, drawWorldsMainGroups, buildWorldsGroupStandings, drawConfirmedWorldsKnockout, mapWorldsGroupsToScheduleOverrides, createSeededRng } from '../engine/tournament_draw_scripts.js';

test('S6 LPL 春季赛常规赛：96 场赛程完整、对阵不可自定义、默认历史胜负 100% 复现官方积分榜且支持自定义胜负联动', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s6Reg = lplSchedule.filter((m) => m.stageId === 'S6_SPRING_REG');
  assert.equal(s6Reg.length, 96);
  for (const m of s6Reg) {
    assert.equal(m.category, 'LPL_REG');
    assert.equal(m.bracketRef, undefined, `${m.id} 不应包含 bracketRef（常规赛不支持自定义对阵）`);
    assert.ok(m.historicalResult?.winner && /^(2:0|2:1)$/.test(m.historicalResult.score), `${m.id} 缺少合法历史胜负`);
  }

  // 全赛季默认历史胜负 -> 精确复现 S6 春季赛 AB 组最终积分榜
  const full = buildLplRegularStandings('S6_SPRING_REG', lplSchedule, tournamentHistory.lpl.S6_SPRING_REG, {}, { currentDate: '2016-04-10' });
  assert.equal(full.totalMatches, 96);
  assert.equal(full.settledMatches, 96);
  assert.equal(full.overriddenCount, 0);
  assert.deepEqual(full.computedStandings.groupA, ['QG', 'WE', 'SS', 'LGD', 'EPA', 'M3']);
  assert.deepEqual(full.computedStandings.groupB, ['RNG', 'EDG', 'VG', 'iG', 'OMG', 'HYG']);

  const byTeam = Object.fromEntries([...full.groups.groupA, ...full.groups.groupB].map((r) => [r.teamId, r]));
  assert.deepEqual([byTeam.RNG.matchWins, byTeam.RNG.matchLosses, byTeam.RNG.gameWins, byTeam.RNG.gameLosses], [13, 3, 28, 10]);
  assert.deepEqual([byTeam.EDG.matchWins, byTeam.EDG.matchLosses, byTeam.EDG.gameWins, byTeam.EDG.gameLosses], [12, 4, 25, 10]);
  assert.deepEqual([byTeam.QG.matchWins, byTeam.QG.matchLosses, byTeam.QG.gameWins, byTeam.QG.gameLosses], [11, 5, 24, 13]);
  assert.deepEqual([byTeam.VG.matchWins, byTeam.VG.matchLosses, byTeam.VG.gameWins, byTeam.VG.gameLosses], [8, 8, 21, 19]);
  assert.deepEqual([byTeam.OMG.matchWins, byTeam.OMG.matchLosses, byTeam.OMG.gameWins, byTeam.OMG.gameLosses], [8, 8, 18, 21]);

  // 自定义改写揭幕战胜负（EDG 2:0 RNG）-> 实时改写积分榜排名
  const customResults = {
    LPL_2016_SP_OPEN_1: { blue: 'EDG', red: 'RNG', winner: 'EDG', loser: 'RNG', score: '2:0', source: 'MANUAL_SKIP' },
  };
  const day1 = buildLplRegularStandings('S6_SPRING_REG', lplSchedule, tournamentHistory.lpl.S6_SPRING_REG, customResults, { currentDate: '2016-01-14' });
  assert.equal(day1.settledMatches, 2);
  assert.equal(day1.overriddenCount, 1);
  assert.equal(day1.groups.groupB[0].teamId, 'EDG');
  assert.equal(day1.groups.groupB[0].matchWins, 1);

  const fullCustom = buildLplRegularStandings('S6_SPRING_REG', lplSchedule, tournamentHistory.lpl.S6_SPRING_REG, customResults, { currentDate: '2016-04-10' });
  assert.equal(fullCustom.overriddenCount, 1);
  assert.equal(fullCustom.computedStandings.groupB[0], 'EDG');
  assert.equal(fullCustom.computedStandings.groupB[1], 'RNG');

  // CalendarTab 渲染校验
  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const sel = calendar.resolve('2016-01-14');
  const stagePool = buildStageChampionPool(champions, sel.stage);
  const html = tab.render(sel.stage, stagePool, {}, '2016-01-14', {}, {}, null, '<input type="date" />');
  assert.match(html, /📊 S6 LPL 春季常规赛积分榜/);
  assert.match(html, /📌 默认胜负：RNG 2:0/);
  assert.match(html, /✍️ 自定义胜负/);
});

import { buildLplAnnualRegularStandings } from '../engine/tournament_draw_scripts.js';

test('S6 LPL 夏季赛常规赛：96 场赛程完整、默认历史胜负 100% 复现官方积分榜，并与春季赛实时累计', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s6Sum = lplSchedule.filter((m) => m.stageId === 'S6_SUMMER_REG');
  assert.equal(s6Sum.length, 96);
  for (const m of s6Sum) {
    assert.equal(m.category, 'LPL_REG');
    assert.equal(m.bracketRef, undefined, `${m.id} 不应包含 bracketRef`);
    assert.ok(m.historicalResult?.winner && /^(2:0|2:1)$/.test(m.historicalResult.score), `${m.id} 缺少合法历史胜负`);
  }

  // 夏季赛全量默认历史胜负 -> 精确复现 S6 夏季赛 AB 组最终积分榜
  const sumFull = buildLplRegularStandings('S6_SUMMER_REG', lplSchedule, tournamentHistory.lpl.S6_SUMMER_REG, {}, { currentDate: '2016-08-07' });
  assert.equal(sumFull.totalMatches, 96);
  assert.equal(sumFull.settledMatches, 96);
  assert.deepEqual(sumFull.computedStandings.groupA, ['EDG', 'SS', 'GT', 'iG', 'NB', 'SAT']);
  assert.deepEqual(sumFull.computedStandings.groupB, ['RNG', 'WE', 'IM', 'VG', 'LGD', 'OMG']);

  const byTeam = Object.fromEntries([...sumFull.groups.groupA, ...sumFull.groups.groupB].map((r) => [r.teamId, r]));
  assert.deepEqual([byTeam.EDG.matchWins, byTeam.EDG.matchLosses, byTeam.EDG.gameWins, byTeam.EDG.gameLosses], [16, 0, 32, 5]);
  assert.deepEqual([byTeam.RNG.matchWins, byTeam.RNG.matchLosses, byTeam.RNG.gameWins, byTeam.RNG.gameLosses], [13, 3, 29, 11]);
  assert.deepEqual([byTeam.IM.matchWins, byTeam.IM.matchLosses, byTeam.IM.gameWins, byTeam.IM.gameLosses], [9, 7, 21, 16]);
  assert.deepEqual([byTeam.VG.matchWins, byTeam.VG.matchLosses, byTeam.VG.gameWins, byTeam.VG.gameLosses], [9, 7, 20, 17]);

  // 春夏累计战绩榜（含 QG→NB、EPA→GT、HYG→SAT 席位继承）
  const annual = buildLplAnnualRegularStandings('S6', lplSchedule, tournamentHistory.lpl, {}, { currentDate: '2016-08-07' });
  assert.equal(annual.springSettled, 96);
  assert.equal(annual.summerSettled, 96);
  assert.equal(annual.rows[0].teamId, 'EDG');
  assert.deepEqual([annual.rows[0].totalMatchWins, annual.rows[0].totalMatchLosses, annual.rows[0].totalGameDiff], [28, 4, 42]);
  assert.equal(annual.rows[1].teamId, 'RNG');
  assert.deepEqual([annual.rows[1].totalMatchWins, annual.rows[1].totalMatchLosses, annual.rows[1].totalGameDiff], [26, 6, 36]);
  const nbRow = annual.rows.find((r) => r.teamId === 'NB');
  assert.equal(nbRow.springAlias, 'QG');
  assert.deepEqual([nbRow.springMatchWins, nbRow.summerMatchWins, nbRow.totalMatchWins], [11, 5, 16]);

  // 同时改写春季揭幕战与夏季揭幕战胜负 -> 夏季积分榜与春夏累计榜同步变动
  const custom = {
    LPL_2016_SP_OPEN_1: { blue: 'EDG', red: 'RNG', winner: 'EDG', loser: 'RNG', score: '2:0', source: 'MANUAL_SKIP' },
    LPL_2016_SU_OPEN_1: { blue: 'EDG', red: 'NB', winner: 'NB', loser: 'EDG', score: '2:0', source: 'MANUAL_SKIP' },
  };
  const annualCustom = buildLplAnnualRegularStandings('S6', lplSchedule, tournamentHistory.lpl, custom, { currentDate: '2016-08-07' });
  assert.equal(annualCustom.overriddenCount, 2);
  const edgCustom = annualCustom.rows.find((r) => r.teamId === 'EDG');
  const nbCustom = annualCustom.rows.find((r) => r.teamId === 'NB');
  assert.equal(edgCustom.springMatchWins, 13);
  assert.equal(edgCustom.summerMatchWins, 15);
  assert.equal(nbCustom.summerMatchWins, 6);
  assert.equal(nbCustom.totalMatchWins, 17);

  // CalendarTab 在 S6_SUMMER_REG 下渲染夏季积分榜 + 春夏累计榜 + 全年世界赛总积分榜
  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const sel = calendar.resolve('2016-08-07');
  const stagePool = buildStageChampionPool(champions, sel.stage);
  const html = tab.render(sel.stage, stagePool, {}, '2016-08-07', {}, {}, null, '<input type="date" />');
  assert.match(html, /📊 S6 LPL 夏季常规赛积分榜/);
  assert.match(html, /📈 S6 LPL 春夏常规赛累计战绩榜/);
  assert.match(html, /🏆 S6 LPL 全年世界赛总积分榜/);
  assert.match(html, /NB（原 QG）/);
});

test('S7 LPL 春季赛常规赛：96 场赛程完整、新赛季积分与战绩从零开始独立计算、不继承 S6 数据', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s7Sp = lplSchedule.filter((m) => m.stageId === 'S7_SPRING_REG');
  assert.equal(s7Sp.length, 96);
  for (const m of s7Sp) {
    assert.equal(m.category, 'LPL_REG');
    assert.equal(m.bracketRef, undefined, `${m.id} 不应包含 bracketRef`);
    assert.ok(m.historicalResult?.winner && /^(2:0|2:1)$/.test(m.historicalResult.score), `${m.id} 缺少合法历史胜负`);
  }

  // 1. 新赛季开赛前（2017-01-18）即使存在 S6 自定义结果，S7 积分榜也完全从 0-0 开始
  const s6Custom = {
    LPL_2016_SP_OPEN_1: { blue: 'EDG', red: 'RNG', winner: 'EDG', loser: 'RNG', score: '2:0', source: 'MANUAL_SKIP' },
    LPL_2016_SU_OPEN_1: { blue: 'EDG', red: 'NB', winner: 'NB', loser: 'EDG', score: '2:0', source: 'MANUAL_SKIP' },
  };
  const preOpen = buildLplRegularStandings('S7_SPRING_REG', lplSchedule, tournamentHistory.lpl.S7_SPRING_REG, s6Custom, { currentDate: '2017-01-18' });
  assert.equal(preOpen.settledMatches, 0);
  assert.equal(preOpen.overriddenCount, 0);
  assert.ok([...preOpen.groups.groupA, ...preOpen.groups.groupB].every((r) => r.matchWins === 0 && r.matchLosses === 0 && r.gameWins === 0 && r.gameLosses === 0));

  // 2. 日历在 2017-04-16 收官日仍正确归属 S7_SPRING_REG（2017-04-18 起为 S7_SPRING_PO）
  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2017-04-16').stage.id, 'S7_SPRING_REG');
  assert.equal(calendar.resolve('2017-04-18').stage.id, 'S7_SPRING_PO');

  // 3. 全量默认历史胜负 -> 精确复现 S7 春季赛 AB 组最终积分榜
  const full = buildLplRegularStandings('S7_SPRING_REG', lplSchedule, tournamentHistory.lpl.S7_SPRING_REG, s6Custom, { currentDate: '2017-04-16' });
  assert.equal(full.totalMatches, 96);
  assert.equal(full.settledMatches, 96);
  assert.equal(full.overriddenCount, 0);
  assert.deepEqual(full.computedStandings.groupA, ['RNG', 'OMG', 'iG', 'IM', 'SS', 'LGD']);
  assert.deepEqual(full.computedStandings.groupB, ['WE', 'EDG', 'QG', 'NB', 'VG', 'GT']);

  const byTeam = Object.fromEntries([...full.groups.groupA, ...full.groups.groupB].map((r) => [r.teamId, r]));
  assert.deepEqual([byTeam.RNG.matchWins, byTeam.RNG.matchLosses, byTeam.RNG.gameWins, byTeam.RNG.gameLosses], [12, 4, 26, 13]);
  assert.deepEqual([byTeam.WE.matchWins, byTeam.WE.matchLosses, byTeam.WE.gameWins, byTeam.WE.gameLosses], [12, 4, 25, 12]);
  assert.deepEqual([byTeam.EDG.matchWins, byTeam.EDG.matchLosses, byTeam.EDG.gameWins, byTeam.EDG.gameLosses], [12, 4, 26, 14]);
  assert.deepEqual([byTeam.QG.matchWins, byTeam.QG.matchLosses, byTeam.QG.gameWins, byTeam.QG.gameLosses], [9, 7, 22, 16]);

  // 4. CalendarTab 渲染 S7 春季赛：展示 S7 春季积分榜，不串入 S6 累计榜，世界赛总积分处于春季待结算状态
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const sel = calendar.resolve('2017-01-19');
  const stagePool = buildStageChampionPool(champions, sel.stage);
  const html = tab.render(sel.stage, stagePool, {}, '2017-01-19', {}, {}, null, '<input type="date" />');
  assert.match(html, /📊 S7 LPL 春季常规赛积分榜/);
  assert.match(html, /data-cal-points-panel="spring" >/);
  assert.match(html, /data-cal-points-panel="summer" hidden/);
  assert.match(html, /data-cal-points-panel="total" hidden/);
  assert.match(html, /尚未开赛（0\/96 场，独立从 0 分起算）/);
  assert.match(html, /当前日期处于春季赛阶段，春决落幕后将自动结算春季赛积分/);
});

test('S7 LPL 夏季赛常规赛：96 场赛程完整、默认历史胜负 100% 复现官方积分榜，并与 S7 春季赛累计（含 QG→JDG 继承）', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s7Sum = lplSchedule.filter((m) => m.stageId === 'S7_SUMMER_REG');
  assert.equal(s7Sum.length, 96);
  for (const m of s7Sum) {
    assert.equal(m.category, 'LPL_REG');
    assert.equal(m.bracketRef, undefined, `${m.id} 不应包含 bracketRef`);
    assert.ok(m.historicalResult?.winner && /^(2:0|2:1)$/.test(m.historicalResult.score), `${m.id} 缺少合法历史胜负`);
  }

  // 收官日 2017-08-20 归属 S7_SUMMER_REG，2017-08-22 起归属 S7_SUMMER_PO
  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2017-08-20').stage.id, 'S7_SUMMER_REG');
  assert.equal(calendar.resolve('2017-08-22').stage.id, 'S7_SUMMER_PO');

  // 夏季赛全量默认历史胜负 -> 精确复现 S7 夏季赛 AB 组最终积分榜
  const sumFull = buildLplRegularStandings('S7_SUMMER_REG', lplSchedule, tournamentHistory.lpl.S7_SUMMER_REG, {}, { currentDate: '2017-08-20' });
  assert.equal(sumFull.totalMatches, 96);
  assert.equal(sumFull.settledMatches, 96);
  assert.deepEqual(sumFull.computedStandings.groupA, ['EDG', 'WE', 'iG', 'SS', 'IM', 'DAN']);
  assert.deepEqual(sumFull.computedStandings.groupB, ['RNG', 'OMG', 'NB', 'SNG', 'JDG', 'LGD']);

  // S7 春夏累计战绩榜（含 QG→JDG 席位继承，不串入 S6 数据）
  const annual = buildLplAnnualRegularStandings('S7', lplSchedule, tournamentHistory.lpl, {}, { currentDate: '2017-08-20' });
  assert.equal(annual.springSettled, 96);
  assert.equal(annual.summerSettled, 96);
  assert.equal(annual.rows[0].teamId, 'RNG');
  assert.deepEqual([annual.rows[0].totalMatchWins, annual.rows[0].totalMatchLosses, annual.rows[0].totalGameDiff], [24, 8, 27]);
  const jdgRow = annual.rows.find((r) => r.teamId === 'JDG');
  assert.equal(jdgRow.springAlias, 'QG');
  assert.deepEqual([jdgRow.springMatchWins, jdgRow.summerMatchWins, jdgRow.totalMatchWins], [9, 6, 15]);

  // CalendarTab 渲染校验
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const sel = calendar.resolve('2017-08-20');
  const stagePool = buildStageChampionPool(champions, sel.stage);
  const html = tab.render(sel.stage, stagePool, {}, '2017-08-20', {}, {}, null, '<input type="date" />');
  assert.match(html, /📊 S7 LPL 夏季常规赛积分榜/);
  assert.match(html, /📈 S7 LPL 春夏常规赛累计战绩榜/);
  assert.match(html, /JDG（原 QG）/);
});

test('S8 LPL 春季赛常规赛：133 场赛程完整、东西部 14 队精确复现、与 S6/S7 彻底隔离且无保级区', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s8Sp = lplSchedule.filter((m) => m.stageId === 'S8_SPRING_REG');
  assert.equal(s8Sp.length, 133);
  for (const m of s8Sp) {
    assert.equal(m.category, 'LPL_REG');
    assert.equal(m.bracketRef, undefined, `${m.id} 不应包含 bracketRef`);
    assert.ok(m.historicalResult?.winner && /^(2:0|2:1)$/.test(m.historicalResult.score), `${m.id} 缺少合法历史胜负`);
  }

  // 1. 与 S6/S7 彻底隔离：即使带有 S6/S7 自定义胜负，S8 开赛前（2018-01-14）全员 0-0
  const priorCustom = {
    LPL_2016_SP_OPEN_1: { blue: 'EDG', red: 'RNG', winner: 'EDG', loser: 'RNG', score: '2:0', source: 'MANUAL_SKIP' },
    LPL_2017_SU_OPEN_1: { blue: 'RNG', red: 'OMG', winner: 'RNG', loser: 'OMG', score: '2:0', source: 'MANUAL_SKIP' },
  };
  const preOpen = buildLplRegularStandings('S8_SPRING_REG', lplSchedule, tournamentHistory.lpl.S8_SPRING_REG, priorCustom, { currentDate: '2018-01-14' });
  assert.equal(preOpen.settledMatches, 0);
  assert.equal(preOpen.overriddenCount, 0);
  assert.ok([...preOpen.groups.east, ...preOpen.groups.west].every((r) => r.matchWins === 0 && r.matchLosses === 0));

  // 2. 日期边界校验
  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2018-04-08').stage.id, 'S8_SPRING_REG');
  assert.equal(calendar.resolve('2018-04-12').stage.id, 'S8_SPRING_PO');

  // 3. 全量默认历史胜负 -> 精确复现 S8 春季赛东西部最终积分榜（联盟化无保级区）
  const full = buildLplRegularStandings('S8_SPRING_REG', lplSchedule, tournamentHistory.lpl.S8_SPRING_REG, priorCustom, { currentDate: '2018-04-08' });
  assert.equal(full.totalMatches, 133);
  assert.equal(full.settledMatches, 133);
  assert.equal(full.overriddenCount, 0);
  assert.deepEqual(full.computedStandings.east, ['iG', 'RW', 'RNG', 'JDG', 'SNG', 'LGD', 'TOP']);
  assert.deepEqual(full.computedStandings.west, ['EDG', 'SS', 'BLG', 'WE', 'FPX', 'OMG', 'VG']);

  const byTeam = Object.fromEntries([...full.groups.east, ...full.groups.west].map((r) => [r.teamId, r]));
  assert.deepEqual([byTeam.iG.matchWins, byTeam.iG.matchLosses, byTeam.iG.gameWins, byTeam.iG.gameLosses], [18, 1, 37, 5]);
  assert.deepEqual([byTeam.EDG.matchWins, byTeam.EDG.matchLosses, byTeam.EDG.gameWins, byTeam.EDG.gameLosses], [14, 5, 30, 18]);
  assert.equal(byTeam.TOP.qualifyZone, 'OUT');
  assert.equal(byTeam.VG.qualifyZone, 'OUT');

  // 4. CalendarTab 渲染校验
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const sel = calendar.resolve('2018-01-15');
  const stagePool = buildStageChampionPool(champions, sel.stage);
  const html = tab.render(sel.stage, stagePool, {}, '2018-01-15', {}, {}, null, '<input type="date" />');
  assert.match(html, /📊 S8 LPL 春季常规赛积分榜/);
  assert.match(html, /data-cal-points-panel="spring" >/);
  assert.match(html, /data-cal-points-panel="summer" hidden/);
  assert.match(html, /data-cal-points-panel="total" hidden/);
  assert.match(html, /尚未开赛（0\/133 场，独立从 0 分起算）/);
  assert.match(html, /当前日期处于春季赛阶段，春决落幕后将自动结算春季赛积分/);
});

test('S8 LPL 夏季赛常规赛：133 场赛程完整、东西部 14 队精确复现，并与 S8 春季赛实时累计（iG 全年 36-2）', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s8Sum = lplSchedule.filter((m) => m.stageId === 'S8_SUMMER_REG');
  assert.equal(s8Sum.length, 133);
  for (const m of s8Sum) {
    assert.equal(m.category, 'LPL_REG');
    assert.equal(m.bracketRef, undefined, `${m.id} 不应包含 bracketRef`);
    assert.ok(m.historicalResult?.winner && /^(2:0|2:1)$/.test(m.historicalResult.score), `${m.id} 缺少合法历史胜负`);
  }

  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2018-09-02').stage.id, 'S8_SUMMER_REG');
  assert.equal(calendar.resolve('2018-09-05').stage.id, 'S8_SUMMER_PO');

  const sumFull = buildLplRegularStandings('S8_SUMMER_REG', lplSchedule, tournamentHistory.lpl.S8_SUMMER_REG, {}, { currentDate: '2018-09-02' });
  assert.equal(sumFull.totalMatches, 133);
  assert.equal(sumFull.settledMatches, 133);
  assert.deepEqual(sumFull.computedStandings.east, ['iG', 'RNG', 'JDG', 'SNG', 'LGD', 'BLG', 'VG']);
  assert.deepEqual(sumFull.computedStandings.west, ['RW', 'EDG', 'TOP', 'FPX', 'SS', 'WE', 'OMG']);

  // S8 春夏累计战绩榜（iG 春 18-1 + 夏 18-1 = 全年 36-2, +57）
  const annual = buildLplAnnualRegularStandings('S8', lplSchedule, tournamentHistory.lpl, {}, { currentDate: '2018-09-02' });
  assert.equal(annual.springSettled, 133);
  assert.equal(annual.summerSettled, 133);
  assert.equal(annual.rows[0].teamId, 'iG');
  assert.deepEqual([annual.rows[0].totalMatchWins, annual.rows[0].totalMatchLosses, annual.rows[0].totalGameDiff], [36, 2, 57]);
  assert.equal(annual.rows[1].teamId, 'RW');
  assert.deepEqual([annual.rows[1].totalMatchWins, annual.rows[1].totalMatchLosses], [27, 11]);

  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const sel = calendar.resolve('2018-09-02');
  const stagePool = buildStageChampionPool(champions, sel.stage);
  const html = tab.render(sel.stage, stagePool, {}, '2018-09-02', {}, {}, null, '<input type="date" />');
  assert.match(html, /📊 S8 LPL 夏季常规赛积分榜/);
  assert.match(html, /📈 S8 LPL 春夏常规赛累计战绩榜/);
});

test('S9 LPL 春季赛常规赛：120 场单循环完整、16 队总榜前 8 晋级精确复现且与 S6–S8 彻底隔离', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s9Sp = lplSchedule.filter((m) => m.stageId === 'S9_SPRING_REG');
  assert.equal(s9Sp.length, 120);
  for (const m of s9Sp) {
    assert.equal(m.category, 'LPL_REG');
    assert.equal(m.bracketRef, undefined, `${m.id} 不应包含 bracketRef`);
    assert.ok(m.historicalResult?.winner && /^(2:0|2:1)$/.test(m.historicalResult.score), `${m.id} 缺少合法历史胜负`);
  }

  // 与 S6–S8 彻底隔离
  const priorCustom = {
    LPL_2018_SU_OPEN_1: { blue: 'iG', red: 'JDG', winner: 'JDG', loser: 'iG', score: '2:0', source: 'MANUAL_SKIP' },
  };
  const preOpen = buildLplRegularStandings('S9_SPRING_REG', lplSchedule, tournamentHistory.lpl.S9_SPRING_REG, priorCustom, { currentDate: '2019-01-13' });
  assert.equal(preOpen.settledMatches, 0);
  assert.equal(preOpen.overriddenCount, 0);
  assert.ok(preOpen.groups.table.every((r) => r.matchWins === 0 && r.matchLosses === 0));

  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2019-03-31').stage.id, 'S9_SPRING_REG');
  assert.equal(calendar.resolve('2019-04-04').stage.id, 'S9_SPRING_PO');

  const full = buildLplRegularStandings('S9_SPRING_REG', lplSchedule, tournamentHistory.lpl.S9_SPRING_REG, priorCustom, { currentDate: '2019-03-31' });
  assert.equal(full.totalMatches, 120);
  assert.equal(full.settledMatches, 120);
  assert.equal(full.overriddenCount, 0);
  assert.deepEqual(full.computedStandings.table, ['FPX', 'iG', 'TOP', 'RNG', 'WE', 'SDG', 'EDG', 'JDG', 'BLG', 'SN', 'LGD', 'SS', 'V5', 'OMG', 'RW', 'VG']);
  assert.equal(full.groups.table[7].qualifyZone, 'PLAYOFFS');
  assert.equal(full.groups.table[8].qualifyZone, 'OUT');

  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const sel = calendar.resolve('2019-01-14');
  const stagePool = buildStageChampionPool(champions, sel.stage);
  const html = tab.render(sel.stage, stagePool, {}, '2019-01-14', {}, {}, null, '<input type="date" />');
  assert.match(html, /📊 S9 LPL 春季常规赛积分榜/);
  assert.match(html, /16 队单榜总榜（前 8 晋级季后赛）/);
  assert.match(html, /data-cal-points-panel="spring" >/);
  assert.match(html, /data-cal-points-panel="summer" hidden/);
  assert.match(html, /data-cal-points-panel="total" hidden/);
  assert.match(html, /尚未开赛（0\/120 场，独立从 0 分起算）/);
});

test('S9 LPL 夏季赛常规赛：120 场单循环完整、16 队总榜精确复现，并与 S9 春季赛累计（含 TOP→TES/SS→LNG/SDG→DMO 继承）', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s9Sum = lplSchedule.filter((m) => m.stageId === 'S9_SUMMER_REG');
  assert.equal(s9Sum.length, 120);
  for (const m of s9Sum) {
    assert.equal(m.category, 'LPL_REG');
    assert.equal(m.bracketRef, undefined, `${m.id} 不应包含 bracketRef`);
    assert.ok(m.historicalResult?.winner && /^(2:0|2:1)$/.test(m.historicalResult.score), `${m.id} 缺少合法历史胜负`);
  }

  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2019-08-18').stage.id, 'S9_SUMMER_REG');
  assert.equal(calendar.resolve('2019-08-22').stage.id, 'S9_SUMMER_PO');

  const sumFull = buildLplRegularStandings('S9_SUMMER_REG', lplSchedule, tournamentHistory.lpl.S9_SUMMER_REG, {}, { currentDate: '2019-08-18' });
  assert.equal(sumFull.totalMatches, 120);
  assert.equal(sumFull.settledMatches, 120);
  assert.deepEqual(sumFull.computedStandings.table, ['FPX', 'TES', 'RNG', 'BLG', 'EDG', 'iG', 'LNG', 'SN', 'WE', 'JDG', 'DMO', 'V5', 'RW', 'LGD', 'VG', 'OMG']);

  // S9 春夏累计战绩榜（FPX 全年 27-3 (+43)，且继承 TOP→TES、SS→LNG、SDG→DMO）
  const annual = buildLplAnnualRegularStandings('S9', lplSchedule, tournamentHistory.lpl, {}, { currentDate: '2019-08-18' });
  assert.equal(annual.springSettled, 120);
  assert.equal(annual.summerSettled, 120);
  assert.equal(annual.rows[0].teamId, 'FPX');
  assert.deepEqual([annual.rows[0].totalMatchWins, annual.rows[0].totalMatchLosses, annual.rows[0].totalGameDiff], [27, 3, 43]);
  const tesRow = annual.rows.find((r) => r.teamId === 'TES');
  const lngRow = annual.rows.find((r) => r.teamId === 'LNG');
  const dmoRow = annual.rows.find((r) => r.teamId === 'DMO');
  assert.equal(tesRow.springAlias, 'TOP');
  assert.deepEqual([tesRow.springMatchWins, tesRow.summerMatchWins, tesRow.totalMatchWins], [11, 12, 23]);
  assert.equal(lngRow.springAlias, 'SS');
  assert.deepEqual([lngRow.springMatchWins, lngRow.summerMatchWins, lngRow.totalMatchWins], [5, 8, 13]);
  assert.equal(dmoRow.springAlias, 'SDG');
  assert.deepEqual([dmoRow.springMatchWins, dmoRow.summerMatchWins, dmoRow.totalMatchWins], [9, 6, 15]);

  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const sel = calendar.resolve('2019-08-18');
  const stagePool = buildStageChampionPool(champions, sel.stage);
  const html = tab.render(sel.stage, stagePool, {}, '2019-08-18', {}, {}, null, '<input type="date" />');
  assert.match(html, /📊 S9 LPL 夏季常规赛积分榜/);
  assert.match(html, /📈 S9 LPL 春夏常规赛累计战绩榜/);
  assert.match(html, /TES（原 TOP）/);
  assert.match(html, /LNG（原 SS）/);
  assert.match(html, /DMO（原 SDG）/);
});

test('S6–S9 三榜切换（春季榜/夏季榜/总积分榜）、分组晋级规则与季后赛实时联动', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');
  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);

  // 1. S6 / S7: A/B 组各前 4 晋级；三榜切换标签齐全
  for (const [season, dateStr] of [['S6', '2016-08-07'], ['S7', '2017-08-20']]) {
    const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
    const sel = calendar.resolve(dateStr);
    const html = tab.render(sel.stage, buildStageChampionPool(champions, sel.stage), {}, dateStr, {}, {}, null, '<input type="date" />');
    assert.match(html, new RegExp(`🌸 ${season} 春季赛积分榜`));
    assert.match(html, new RegExp(`☀️ ${season} 夏季赛积分榜`));
    assert.match(html, new RegExp(`🏆 ${season} 全年总积分榜`));
    assert.match(html, /A 组（前 4 晋级季后赛）/);
    assert.match(html, /B 组（前 4 晋级季后赛）/);
    assert.match(html, /data-cal-points-panel="summer" >/);
    assert.match(html, /data-cal-points-panel="spring" hidden/);
  }

  // 2. S8: 东/西部各前 4 晋级；三榜切换标签齐全
  {
    const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
    const sel = calendar.resolve('2018-09-02');
    const html = tab.render(sel.stage, buildStageChampionPool(champions, sel.stage), {}, '2018-09-02', {}, {}, null, '<input type="date" />');
    assert.match(html, /🌸 S8 春季赛积分榜/);
    assert.match(html, /☀️ S8 夏季赛积分榜/);
    assert.match(html, /🏆 S8 全年总积分榜/);
    assert.match(html, /东部（前 4 晋级季后赛）/);
    assert.match(html, /西部（前 4 晋级季后赛）/);
    assert.match(html, /data-cal-points-panel="summer" >/);
  }

  // 3. S9: 16 队单榜前 8 晋级；世界赛阶段默认激活总积分榜
  {
    const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
    const sel = calendar.resolve('2019-10-26');
    const html = tab.render(sel.stage, buildStageChampionPool(champions, sel.stage), {}, '2019-10-26', {}, {}, null, '<input type="date" />');
    assert.match(html, /🌸 S9 春季赛积分榜/);
    assert.match(html, /☀️ S9 夏季赛积分榜/);
    assert.match(html, /🏆 S9 全年总积分榜/);
    assert.match(html, /16 队单榜总榜（前 8 晋级季后赛）/);
    assert.doesNotMatch(html, /A 组（前 4 晋级季后赛）/);
    assert.match(html, /data-cal-points-panel="total" >/);
  }

  // 4. 春季常规赛自定义胜负只联动春季季后赛对阵，不影响夏季季后赛对阵
  const s9SpMatches = lplSchedule.filter((m) => m.stageId === 'S9_SPRING_REG');
  const blgLosses = s9SpMatches.filter((m) => (m.blue === 'BLG' || m.red === 'BLG') && m.historicalResult.winner !== 'BLG');
  const customSpring = {};
  for (const m of blgLosses.slice(0, 3)) {
    const opp = m.blue === 'BLG' ? m.red : m.blue;
    customSpring[m.id] = { blue: m.blue, red: m.red, winner: 'BLG', loser: opp, score: '2:0', source: 'MANUAL_SKIP' };
  }
  const tabSpPo = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const selSpPo = calendar.resolve('2019-04-04');
  const htmlSpPo = tabSpPo.render(selSpPo.stage, buildStageChampionPool(champions, selSpPo.stage), {}, '2019-04-04', {}, customSpring, null, '<input type="date" />');
  assert.match(htmlSpPo, /BLG/, '改写 S9 春季常规赛让 BLG 多赢 3 场后，BLG 应自动晋级 S9 春季季后赛对阵');

  // 夏季季后赛应独立看夏季常规赛（此时未改写任何 S9 夏季常规赛，仍按夏季真实前 8 排阵）
  const tabSuPo = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const selSuPo = calendar.resolve('2019-08-22');
  const htmlSuPo = tabSuPo.render(selSuPo.stage, buildStageChampionPool(champions, selSuPo.stage), {}, '2019-08-22', {}, customSpring, null, '<input type="date" />');
  assert.match(htmlSuPo, /LNG/, 'S9 夏季季后赛仍独立采用夏季常规赛积分前 8（含 LNG、SN）');
  assert.match(htmlSuPo, /SN/);
});

test('S6 LPL 春季季后赛：8 场 BO5 完整落日历、04-13 阶段边界准确且支持 R1→QF→SF→季军/决赛级联联动', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s6Po = lplSchedule.filter((m) => m.stageId === 'S6_SPRING_PO');
  assert.equal(s6Po.length, 8);
  assert.deepEqual(
    s6Po.map((m) => m.bracketRef?.matchId),
    ['PO_R1_UPPER', 'PO_R1_LOWER', 'PO_QF_UPPER', 'PO_QF_LOWER', 'PO_SF_UPPER', 'PO_SF_LOWER', 'PO_3RD', 'PO_FINAL'],
  );
  assert.deepEqual(s6Po[0].startingScore, { VG: 1, LGD: 0 });
  assert.deepEqual(s6Po[1].startingScore, { SS: 1, iG: 0 });

  // 日期阶段边界：04-10 为常规赛收官，04-13 切入季后赛
  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2016-04-10').stage.id, 'S6_SPRING_REG');
  assert.equal(calendar.resolve('2016-04-13').stage.id, 'S6_SPRING_PO');
  assert.equal(calendar.resolve('2016-04-23').stage.id, 'S6_SPRING_PO');

  // 级联测试：若把首轮 LGD 改写为 3:2 爆冷淘汰 VG，则 QF_UPPER 应自动变成 WE vs LGD；若把半决赛 QG 改写为 3:1 击败 EDG，则 3RD 自动含 EDG、FINAL 自动变为 RNG vs QG
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2016_SP_PO_R1_1: { blue: 'VG', red: 'LGD', winner: 'LGD', loser: 'VG', score: '2:3', source: 'MANUAL_SKIP' },
      LPL_2016_SP_PO_SF_2: { blue: 'QG', red: 'EDG', winner: 'QG', loser: 'EDG', score: '3:1', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  assert.equal(cfg.calendarDrawOverrides['S6_SPRING_PO:PO_QF_UPPER']?.red, 'LGD');
  assert.equal(cfg.calendarDrawOverrides['S6_SPRING_PO:PO_3RD']?.red, 'EDG');
  assert.equal(cfg.calendarDrawOverrides['S6_SPRING_PO:PO_FINAL']?.red, 'QG');
});

test('S6 LPL 夏季季后赛与冒泡赛：8 场季后赛 + 3 场冒泡赛完整落日历、08-10 阶段边界准确且支持级联联动', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s6SuPo = lplSchedule.filter((m) => m.stageId === 'S6_SUMMER_PO' && m.bracketRef?.matchId?.startsWith('PO_'));
  const s6Reg = lplSchedule.filter((m) => m.stageId === 'S6_SUMMER_PO' && m.bracketRef?.matchId?.startsWith('REG_'));
  assert.equal(s6SuPo.length, 8);
  assert.equal(s6Reg.length, 3);
  assert.deepEqual(
    s6SuPo.map((m) => m.bracketRef?.matchId),
    ['PO_R1_LOWER', 'PO_R1_UPPER', 'PO_QF_UPPER', 'PO_QF_LOWER', 'PO_SF_LOWER', 'PO_SF_UPPER', 'PO_3RD', 'PO_FINAL'],
  );

  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2016-08-07').stage.id, 'S6_SUMMER_REG');
  assert.equal(calendar.resolve('2016-08-10').stage.id, 'S6_SUMMER_PO');

  // 级联校验：下半区首轮 GT 3:2 击败 VG -> QF_LOWER 自动变为 WE vs GT；上半区半决赛 IM 3:2 击败 RNG -> 3RD 自动落入 RNG、FINAL 自动变为 IM
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2016_SU_PO_R1_1: { blue: 'GT', red: 'VG', winner: 'GT', loser: 'VG', score: '3:2', source: 'MANUAL_SKIP' },
      LPL_2016_SU_SF2: { blue: 'RNG', red: 'IM', winner: 'IM', loser: 'RNG', score: '2:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  assert.equal(cfg.calendarDrawOverrides['S6_SUMMER_PO:PO_QF_LOWER']?.red, 'GT');
  assert.equal(cfg.calendarDrawOverrides['S6_SUMMER_PO:PO_3RD']?.blue, 'RNG');
  assert.equal(cfg.calendarDrawOverrides['S6_SUMMER_PO:PO_FINAL']?.red, 'IM');
});

test('S7 LPL 春季季后赛：8 场 BO5 完整落日历、04-18 阶段边界准确且支持 R1→QF→SF→季军/决赛级联联动', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s7SpPo = lplSchedule.filter((m) => m.stageId === 'S7_SPRING_PO');
  assert.equal(s7SpPo.length, 8);
  assert.deepEqual(
    s7SpPo.map((m) => m.bracketRef?.matchId),
    ['PO_R1_LOWER', 'PO_R1_UPPER', 'PO_QF_UPPER', 'PO_QF_LOWER', 'PO_SF_UPPER', 'PO_SF_LOWER', 'PO_3RD', 'PO_FINAL'],
  );
  assert.deepEqual(s7SpPo[0].startingScore, { iG: 1, NB: 0 });
  assert.deepEqual(s7SpPo[1].startingScore, { QG: 1, IM: 0 });

  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2017-04-16').stage.id, 'S7_SPRING_REG');
  assert.equal(calendar.resolve('2017-04-18').stage.id, 'S7_SPRING_PO');

  // 级联校验：下半区首轮 iG 3:1 击败 NB -> QF_LOWER 变为 EDG vs iG；上半区半决赛 OMG 3:2 爆冷击败 WE -> 3RD 落入 WE、FINAL 变为 OMG vs RNG
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2017_SP_PO_R1_1: { blue: 'iG', red: 'NB', winner: 'iG', loser: 'NB', score: '3:1', source: 'MANUAL_SKIP' },
      LPL_2017_SP_PO_SF_1: { blue: 'WE', red: 'OMG', winner: 'OMG', loser: 'WE', score: '2:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  assert.equal(cfg.calendarDrawOverrides['S7_SPRING_PO:PO_QF_LOWER']?.red, 'iG');
  assert.equal(cfg.calendarDrawOverrides['S7_SPRING_PO:PO_3RD']?.red, 'WE');
  assert.equal(cfg.calendarDrawOverrides['S7_SPRING_PO:PO_FINAL']?.blue, 'OMG');
});

test('S7 LPL 夏季季后赛与冒泡赛：8 场季后赛 + 2 场冒泡赛完整落日历、08-22 阶段边界准确且支持级联联动', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s7SuPo = lplSchedule.filter((m) => m.stageId === 'S7_SUMMER_PO' && m.bracketRef?.matchId?.startsWith('PO_'));
  const s7Reg = lplSchedule.filter((m) => m.stageId === 'S7_SUMMER_PO' && m.bracketRef?.matchId?.startsWith('REG_'));
  assert.equal(s7SuPo.length, 8);
  assert.equal(s7Reg.length, 2);
  assert.deepEqual(
    s7SuPo.map((m) => m.bracketRef?.matchId),
    ['PO_R1_LOWER', 'PO_R1_UPPER', 'PO_QF_LOWER', 'PO_QF_UPPER', 'PO_SF_LOWER', 'PO_SF_UPPER', 'PO_3RD', 'PO_FINAL'],
  );

  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2017-08-20').stage.id, 'S7_SUMMER_REG');
  assert.equal(calendar.resolve('2017-08-22').stage.id, 'S7_SUMMER_PO');

  // 级联校验：下半区首轮 SNG 3:2 爆冷击败 iG -> QF_LOWER 变为 OMG vs SNG；上半区半决赛 WE 3:1 击败 RNG -> 3RD 落入 RNG、FINAL 变为 EDG vs WE
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2017_SU_PO_R1_1: { blue: 'iG', red: 'SNG', winner: 'SNG', loser: 'iG', score: '2:3', source: 'MANUAL_SKIP' },
      LPL_2017_SU_PO_SF_2: { blue: 'RNG', red: 'WE', winner: 'WE', loser: 'RNG', score: '1:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  assert.equal(cfg.calendarDrawOverrides['S7_SUMMER_PO:PO_QF_LOWER']?.red, 'SNG');
  assert.equal(cfg.calendarDrawOverrides['S7_SUMMER_PO:PO_3RD']?.red, 'RNG');
  assert.equal(cfg.calendarDrawOverrides['S7_SUMMER_PO:PO_FINAL']?.red, 'WE');
});

test('S8 LPL 春季季后赛：8 场 BO5 完整落日历、04-12 阶段边界准确且支持 R1→QF→SF→季军/决赛级联联动', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s8SpPo = lplSchedule.filter((m) => m.stageId === 'S8_SPRING_PO');
  assert.equal(s8SpPo.length, 8);
  assert.deepEqual(
    s8SpPo.map((m) => m.bracketRef?.matchId),
    ['PO_R1_LOWER', 'PO_R1_UPPER', 'PO_QF_LOWER', 'PO_QF_UPPER', 'PO_SF_LOWER', 'PO_SF_UPPER', 'PO_3RD', 'PO_FINAL'],
  );
  assert.deepEqual(s8SpPo[0].startingScore, { RNG: 1, WE: 0 });
  assert.deepEqual(s8SpPo[1].startingScore, { BLG: 1, JDG: 0 });

  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2018-04-08').stage.id, 'S8_SPRING_REG');
  assert.equal(calendar.resolve('2018-04-12').stage.id, 'S8_SPRING_PO');

  // 级联校验：上半区首轮 JDG 3:2 爆冷击败 BLG -> QF_UPPER 变为 RW vs JDG；下半区半决赛 iG 3:1 击败 RNG -> 3RD 落入 RNG、FINAL 变为 iG vs EDG
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2018_SP_PO_R1_2: { blue: 'BLG', red: 'JDG', winner: 'JDG', loser: 'BLG', score: '2:3', source: 'MANUAL_SKIP' },
      LPL_2018_SP_PO_SF_1: { blue: 'iG', red: 'RNG', winner: 'iG', loser: 'RNG', score: '3:1', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  assert.equal(cfg.calendarDrawOverrides['S8_SPRING_PO:PO_QF_UPPER']?.red, 'JDG');
  assert.equal(cfg.calendarDrawOverrides['S8_SPRING_PO:PO_3RD']?.red, 'RNG');
  assert.equal(cfg.calendarDrawOverrides['S8_SPRING_PO:PO_FINAL']?.blue, 'iG');
});

test('S8 LPL 夏季季后赛与冒泡赛：8 场季后赛 + 2 场冒泡赛完整落日历、09-05 阶段边界准确且支持级联联动', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s8SuPo = lplSchedule.filter((m) => m.stageId === 'S8_SUMMER_PO' && m.bracketRef?.matchId?.startsWith('PO_'));
  const s8Reg = lplSchedule.filter((m) => m.stageId === 'S8_SUMMER_PO' && m.bracketRef?.matchId?.startsWith('REG_'));
  assert.equal(s8SuPo.length, 8);
  assert.equal(s8Reg.length, 2);
  assert.deepEqual(
    s8SuPo.map((m) => m.bracketRef?.matchId),
    ['PO_R1_UPPER', 'PO_R1_LOWER', 'PO_QF_UPPER', 'PO_QF_LOWER', 'PO_SF_UPPER', 'PO_SF_LOWER', 'PO_3RD', 'PO_FINAL'],
  );

  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2018-09-02').stage.id, 'S8_SUMMER_REG');
  assert.equal(calendar.resolve('2018-09-05').stage.id, 'S8_SUMMER_PO');

  // 级联校验：上半区首轮 SNG 3:2 爆冷击败 TOP -> QF_UPPER 变为 RNG vs SNG；下半区半决赛 JDG 3:2 击败 iG -> 3RD 落入 iG、FINAL 变为 RNG vs JDG
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2018_SU_PO_R1_1: { blue: 'TOP', red: 'SNG', winner: 'SNG', loser: 'TOP', score: '2:3', source: 'MANUAL_SKIP' },
      LPL_2018_SU_PO_SF_2: { blue: 'iG', red: 'JDG', winner: 'JDG', loser: 'iG', score: '2:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  assert.equal(cfg.calendarDrawOverrides['S8_SUMMER_PO:PO_QF_UPPER']?.red, 'SNG');
  assert.equal(cfg.calendarDrawOverrides['S8_SUMMER_PO:PO_3RD']?.blue, 'iG');
  assert.equal(cfg.calendarDrawOverrides['S8_SUMMER_PO:PO_FINAL']?.red, 'JDG');
});

test('S9 LPL 春季季后赛：8 场单榜前 8 阶梯 BO5 完整落日历（无首轮 1:0 让分）、04-04 边界准确且支持级联联动', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s9SpPo = lplSchedule.filter((m) => m.stageId === 'S9_SPRING_PO');
  assert.equal(s9SpPo.length, 8);
  assert.deepEqual(
    s9SpPo.map((m) => m.bracketRef?.matchId),
    ['PO_R1_UPPER', 'PO_R1_LOWER', 'PO_QF_UPPER', 'PO_QF_LOWER', 'PO_SF_UPPER', 'PO_SF_LOWER', 'PO_3RD', 'PO_FINAL'],
  );
  assert.equal(s9SpPo[0].startingScore, undefined);
  assert.equal(s9SpPo[1].startingScore, undefined);

  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2019-03-31').stage.id, 'S9_SPRING_REG');
  assert.equal(calendar.resolve('2019-04-04').stage.id, 'S9_SPRING_PO');

  // 级联校验：下半区首轮 EDG 3:1 击败 SDG -> QF_LOWER 变为 TOP vs EDG；上半区半决赛 FPX 3:1 击败 JDG -> 3RD 落入 JDG、FINAL 变为 iG vs FPX
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2019_SP_PO_R1_2: { blue: 'SDG', red: 'EDG', winner: 'EDG', loser: 'SDG', score: '1:3', source: 'MANUAL_SKIP' },
      LPL_2019_SP_PO_SF_1: { blue: 'FPX', red: 'JDG', winner: 'FPX', loser: 'JDG', score: '3:1', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  assert.equal(cfg.calendarDrawOverrides['S9_SPRING_PO:PO_QF_LOWER']?.red, 'EDG');
  assert.equal(cfg.calendarDrawOverrides['S9_SPRING_PO:PO_3RD']?.blue, 'JDG');
  assert.equal(cfg.calendarDrawOverrides['S9_SPRING_PO:PO_FINAL']?.red, 'FPX');
});

test('S9 LPL 夏季季后赛与冒泡赛：8 场季后赛 + 2 场冒泡赛完整落日历、08-22 阶段边界准确且支持级联联动', () => {
  const champions = load('champions');
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const calendarData = load('calendar_config');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s9SuPo = lplSchedule.filter((m) => m.stageId === 'S9_SUMMER_PO' && m.bracketRef?.matchId?.startsWith('PO_'));
  const s9Reg = lplSchedule.filter((m) => m.stageId === 'S9_SUMMER_PO' && m.bracketRef?.matchId?.startsWith('REG_'));
  assert.equal(s9SuPo.length, 8);
  assert.equal(s9Reg.length, 2);
  assert.deepEqual(
    s9SuPo.map((m) => m.bracketRef?.matchId),
    ['PO_R1_UPPER', 'PO_R1_LOWER', 'PO_QF_UPPER', 'PO_QF_LOWER', 'PO_SF_UPPER', 'PO_SF_LOWER', 'PO_3RD', 'PO_FINAL'],
  );

  const calendar = createCalendarMaster(timelineStages, worldbookPresets, calendarData, champions);
  assert.equal(calendar.resolve('2019-08-18').stage.id, 'S9_SUMMER_REG');
  assert.equal(calendar.resolve('2019-08-22').stage.id, 'S9_SUMMER_PO');

  // 级联校验：上半区首轮 SN 3:2 爆冷击败 EDG -> QF_UPPER 变为 BLG vs SN；下半区半决赛 TES 3:2 击败 RNG -> 3RD 落入 RNG、FINAL 变为 FPX vs TES
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2019_SU_PO_R1_1: { blue: 'EDG', red: 'SN', winner: 'SN', loser: 'EDG', score: '2:3', source: 'MANUAL_SKIP' },
      LPL_2019_SU_PO_SF_2: { blue: 'TES', red: 'RNG', winner: 'TES', loser: 'RNG', score: '3:2', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  assert.equal(cfg.calendarDrawOverrides['S9_SUMMER_PO:PO_QF_UPPER']?.red, 'SN');
  assert.equal(cfg.calendarDrawOverrides['S9_SUMMER_PO:PO_3RD']?.blue, 'RNG');
  assert.equal(cfg.calendarDrawOverrides['S9_SUMMER_PO:PO_FINAL']?.red, 'TES');
});

test('常规赛积分榜改写实时驱动日历季后赛名额一一替换（S6 A/B 分组 + S9 单榜前 8）', () => {
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });

  // 1. S6 春季赛：给 OMG 多赢 3 场 -> B组第3从 VG 变为 OMG，日历 04-13 PO_R1_UPPER 自动变为 OMG vs LGD 且带 1:0 领先
  const s6Sp = lplSchedule.filter((m) => m.stageId === 'S6_SPRING_REG');
  const omgLosses = s6Sp.filter((m) => (m.blue === 'OMG' || m.red === 'OMG') && m.historicalResult.winner !== 'OMG');
  const s6Res = {};
  for (const m of omgLosses.slice(0, 3)) {
    const opp = m.blue === 'OMG' ? m.red : m.blue;
    s6Res[m.id] = { blue: m.blue, red: m.red, winner: 'OMG', loser: opp, score: '2:0', source: 'MANUAL_SKIP' };
  }
  const cfg6 = { matchResults: s6Res, calendarDrawOverrides: {} };
  tab.reconcileSchedule(cfg6);
  const r1Upper6 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'LPL_2016_SP_PO_R1_1'), cfg6.calendarDrawOverrides, null, null);
  assert.equal(r1Upper6.blue, 'OMG');
  assert.equal(r1Upper6.red, 'LGD');
  assert.deepEqual(r1Upper6.startingScore, { OMG: 1, LGD: 0 });
  const qfUpper6 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'LPL_2016_SP_PO_QF_1'), cfg6.calendarDrawOverrides, null, null);
  assert.equal(qfUpper6.blue, 'WE');
  assert.equal(qfUpper6.pending, true);

  // 2. S9 春季赛：给 BLG 多赢 3 场 -> 闯入总榜第3、挤掉第8名 JDG，日历季后赛对应槽位全部自动替换
  const s9Sp = lplSchedule.filter((m) => m.stageId === 'S9_SPRING_REG');
  const blgLosses = s9Sp.filter((m) => (m.blue === 'BLG' || m.red === 'BLG') && m.historicalResult.winner !== 'BLG');
  const s9Res = {};
  for (const m of blgLosses.slice(0, 3)) {
    const opp = m.blue === 'BLG' ? m.red : m.blue;
    s9Res[m.id] = { blue: m.blue, red: m.red, winner: 'BLG', loser: opp, score: '2:0', source: 'MANUAL_SKIP' };
  }
  const cfg9 = { matchResults: s9Res, calendarDrawOverrides: {} };
  tab.reconcileSchedule(cfg9);
  const r1Upper9 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'LPL_2019_SP_PO_R1_1'), cfg9.calendarDrawOverrides, null, null);
  const qfUpper9 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'LPL_2019_SP_PO_QF_1'), cfg9.calendarDrawOverrides, null, null);
  const qfLower9 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'LPL_2019_SP_PO_QF_2'), cfg9.calendarDrawOverrides, null, null);
  assert.deepEqual([r1Upper9.blue, r1Upper9.red], ['RNG', 'WE']);
  assert.equal(qfUpper9.blue, 'TOP');
  assert.equal(qfLower9.blue, 'BLG');
});

test('S6 MSI：30 场小组赛 BO1 + 3 场淘汰赛 BO5 完整落日历，LPL 席位自动挂钩 S6 春季冠军且外赛区固定', () => {
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s6Msi = lplSchedule.filter((m) => m.stageId === 'S6_MSI');
  const s6Groups = s6Msi.filter((m) => /^MSI_G\d+$/.test(m.bracketRef?.matchId || ''));
  const s6Ko = s6Msi.filter((m) => !/^MSI_G\d+$/.test(m.bracketRef?.matchId || ''));
  assert.equal(s6Groups.length, 30);
  assert.equal(s6Ko.length, 3);

  // 1. 默认历史胜负 100% 复现 2016 MSI 小组赛排名（RNG 8-2, CLG 7-3, FW 6-4 胜负关系压 SKT 6-4, G2 2-8, SUP 1-9）
  const liveHist = buildMsiGroupStandings('S6_MSI', lplSchedule, tournamentHistory.msi.S6, {});
  assert.deepEqual(liveHist.rows.map((r) => [r.teamId, r.wins, r.losses]), [
    ['RNG', 8, 2], ['CLG', 7, 3], ['FW', 6, 4], ['SKT', 6, 4], ['G2', 2, 8], ['SUP', 1, 9],
  ]);

  // 2. 改写 S6 春季总决赛：EDG 3:1 击败 RNG 夺春冠 -> S6 MSI 所有 10 场 LPL 小组赛 + 半决赛自动替换为 EDG，外赛区固定不变
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2016_SP_FINAL: { blue: 'RNG', red: 'EDG', winner: 'EDG', loser: 'RNG', score: '1:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  const g01 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2016_G01'), cfg.calendarDrawOverrides, null, null);
  const g02 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2016_G02'), cfg.calendarDrawOverrides, null, null);
  const sf1 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2016_SF1'), cfg.calendarDrawOverrides, null, null);
  const sf2 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2016_SF2'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([g01.blue, g01.red], ['EDG', 'CLG']);
  assert.deepEqual([g02.blue, g02.red], ['G2', 'FW']);
  assert.deepEqual([sf1.blue, sf1.red], ['EDG', 'SKT']);
  assert.deepEqual([sf2.blue, sf2.red], ['CLG', 'FW']);

  // 3. 在 EDG 代表 LPL 出征的前提下，改写 MSI 小组赛让 G2 多赢 5 场进入前 4 -> 淘汰赛半决赛自动更新出现 G2
  const g2Losses = s6Groups.filter((m) => (m.blue === 'G2' || m.red === 'G2') && m.historicalResult.winner !== 'G2');
  const msiRes = { ...cfg.matchResults };
  for (const m of g2Losses.slice(0, 5)) {
    const blue = m.blue === 'RNG' ? 'EDG' : m.blue;
    const red = m.red === 'RNG' ? 'EDG' : m.red;
    const opp = blue === 'G2' ? red : blue;
    msiRes[m.id] = { blue, red, winner: 'G2', loser: opp, score: '1:0', source: 'MANUAL_SKIP' };
  }
  const cfg2 = { matchResults: msiRes, calendarDrawOverrides: {} };
  tab.reconcileSchedule(cfg2);
  const sf1After = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2016_SF1'), cfg2.calendarDrawOverrides, null, null);
  const sf2After = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2016_SF2'), cfg2.calendarDrawOverrides, null, null);
  const koTeams = [sf1After.blue, sf1After.red, sf2After.blue, sf2After.red];
  assert.ok(koTeams.includes('G2'), `改写小组赛后 G2 应进入 MSI 四强，实际四强: ${koTeams.join(',')}`);
  assert.ok(koTeams.includes('EDG'), `LPL 春冠 EDG 应保留在 MSI 席位中，实际四强: ${koTeams.join(',')}`);
});

test('S7 MSI：30 场小组赛 BO1 + 3 场淘汰赛 BO5 完整落日历，LPL 席位自动挂钩 S7 春季冠军且外赛区固定', () => {
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s7Msi = lplSchedule.filter((m) => m.stageId === 'S7_MSI');
  const s7Groups = s7Msi.filter((m) => /^MSI_G\d+$/.test(m.bracketRef?.matchId || ''));
  const s7Ko = s7Msi.filter((m) => !/^MSI_G\d+$/.test(m.bracketRef?.matchId || ''));
  assert.equal(s7Groups.length, 30);
  assert.equal(s7Ko.length, 3);

  const liveHist = buildMsiGroupStandings('S7_MSI', lplSchedule, tournamentHistory.msi.S7, {});
  assert.deepEqual(liveHist.rows.map((r) => [r.teamId, r.wins, r.losses]), [
    ['SKT', 8, 2], ['WE', 7, 3], ['G2', 4, 6], ['FW', 4, 6], ['TSM', 4, 6], ['GAM', 3, 7],
  ]);

  // 改写 S7 春季总决赛：RNG 3:2 击败 WE 夺春冠 -> S7 MSI 所有 10 场 LPL 小组赛 + 半决赛二自动替换为 RNG，外赛区固定不变
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2017_SP_FINAL: { blue: 'WE', red: 'RNG', winner: 'RNG', loser: 'WE', score: '2:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  const g02 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2017_G02'), cfg.calendarDrawOverrides, null, null);
  const g01 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2017_G01'), cfg.calendarDrawOverrides, null, null);
  const sf1 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2017_SF1'), cfg.calendarDrawOverrides, null, null);
  const sf2 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2017_SF2'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([g02.blue, g02.red], ['RNG', 'FW']);
  assert.deepEqual([g01.blue, g01.red], ['G2', 'SKT']);
  assert.deepEqual([sf1.blue, sf1.red], ['SKT', 'FW']);
  assert.deepEqual([sf2.blue, sf2.red], ['RNG', 'G2']);
});

test('S8 MSI：30 场小组赛 BO1 + 3 场淘汰赛 BO5 完整落日历，LPL 席位自动挂钩 S8 春季冠军且外赛区固定', () => {
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s8Msi = lplSchedule.filter((m) => m.stageId === 'S8_MSI');
  const s8Groups = s8Msi.filter((m) => /^MSI_G\d+$/.test(m.bracketRef?.matchId || ''));
  const s8Ko = s8Msi.filter((m) => !/^MSI_G\d+$/.test(m.bracketRef?.matchId || ''));
  assert.equal(s8Groups.length, 30);
  assert.equal(s8Ko.length, 3);

  const liveHist = buildMsiGroupStandings('S8_MSI', lplSchedule, tournamentHistory.msi.S8, {});
  assert.deepEqual(liveHist.rows.map((r) => [r.teamId, r.wins, r.losses]), [
    ['RNG', 7, 3], ['FW', 7, 3], ['KZ', 6, 4], ['FNC', 4, 6], ['TL', 4, 6], ['EVOS', 2, 8],
  ]);

  // 改写 S8 春季总决赛：EDG 3:2 击败 RNG 夺春冠 -> S8 MSI 所有 10 场 LPL 小组赛 + 半决赛一自动替换为 EDG，外赛区固定不变
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2018_SP_FINAL: { blue: 'RNG', red: 'EDG', winner: 'EDG', loser: 'RNG', score: '2:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  const g01 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2018_G01'), cfg.calendarDrawOverrides, null, null);
  const g02 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2018_G02'), cfg.calendarDrawOverrides, null, null);
  const sf1 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2018_SF1'), cfg.calendarDrawOverrides, null, null);
  const sf2 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2018_SF2'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([g01.blue, g01.red], ['FNC', 'EDG']);
  assert.deepEqual([g02.blue, g02.red], ['EVOS', 'FW']);
  assert.deepEqual([sf1.blue, sf1.red], ['EDG', 'FNC']);
  assert.deepEqual([sf2.blue, sf2.red], ['FW', 'KZ']);
});

test('S9 MSI：30 场小组赛 BO1 + 3 场淘汰赛 BO5 完整落日历，LPL 席位自动挂钩 S9 春季冠军且外赛区固定', () => {
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s9Msi = lplSchedule.filter((m) => m.stageId === 'S9_MSI');
  const s9Groups = s9Msi.filter((m) => /^MSI_G\d+$/.test(m.bracketRef?.matchId || ''));
  const s9Ko = s9Msi.filter((m) => !/^MSI_G\d+$/.test(m.bracketRef?.matchId || ''));
  assert.equal(s9Groups.length, 30);
  assert.equal(s9Ko.length, 3);

  const liveHist = buildMsiGroupStandings('S9_MSI', lplSchedule, tournamentHistory.msi.S9, {});
  assert.deepEqual(liveHist.rows.map((r) => [r.teamId, r.wins, r.losses]), [
    ['iG', 9, 1], ['SKT', 7, 3], ['G2', 5, 5], ['TL', 4, 6], ['FW', 3, 7], ['PVB', 2, 8],
  ]);

  // 改写 S9 春季总决赛：JDG 3:2 击败 iG 夺春冠 -> S9 MSI 所有 10 场 LPL 小组赛 + 半决赛一自动替换为 JDG，外赛区固定不变
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2019_SP_FINAL: { blue: 'iG', red: 'JDG', winner: 'JDG', loser: 'iG', score: '2:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  const g03 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2019_G03'), cfg.calendarDrawOverrides, null, null);
  const g01 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2019_G01'), cfg.calendarDrawOverrides, null, null);
  const sf1 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2019_SF1'), cfg.calendarDrawOverrides, null, null);
  const sf2 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2019_SF2'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([g03.blue, g03.red], ['PVB', 'JDG']);
  assert.deepEqual([g01.blue, g01.red], ['G2', 'SKT']);
  assert.deepEqual([sf1.blue, sf1.red], ['JDG', 'TL']);
  assert.deepEqual([sf2.blue, sf2.red], ['SKT', 'G2']);
});

test('偏离历史防崩溃检修：改名队夺春冠积分合并、春决未定不回流旧春冠、MSI 极端排名下世界赛一号池恒定合法', () => {
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  // 1) S9 TOP 爆冷夺春冠 (90分) + 夏季更名 TES 季军 (70分) -> 全年合并为 TES 160分锁定二号种子
  const tabS9 = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfgS9 = {
    matchResults: {
      LPL_2019_SP_PO_SF_2: { blue: 'iG', red: 'TOP', winner: 'TOP', loser: 'iG', score: '1:3', source: 'MANUAL_SKIP' },
      LPL_2019_SP_FINAL: { blue: 'TOP', red: 'JDG', winner: 'TOP', loser: 'JDG', score: '3:1', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tabS9.reconcileSchedule(cfgS9);
  const s9Qual = tabS9.getDraft({ id: 'S9_SUMMER_PO' }).qualification;
  assert.equal(s9Qual.seed1.teamId, 'FPX');
  assert.equal(s9Qual.seed2.teamId, 'TES');
  assert.equal(s9Qual.seed2.points.totalPoints, 160);

  // 2) S6 RNG 春季半决赛爆冷输给 WE，且春决尚未打 -> buildMsiGroupStandings 不得回退旧春冠 RNG，日历 MSI LPL 席位保持待定
  const tabS6 = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfgS6 = {
    matchResults: {
      LPL_2016_SP_PO_SF_1: { blue: 'RNG', red: 'WE', winner: 'WE', loser: 'RNG', score: '2:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tabS6.reconcileSchedule(cfgS6);
  assert.equal(tabS6.getSpringChampion('S6'), null);
  assert.equal(buildMsiGroupStandings('S6_MSI', lplSchedule, tournamentHistory.msi.S6, cfgS6.matchResults, {
    springChampion: null,
    originalChampion: 'RNG',
  }), null);
  const s6G01 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'MSI_2016_G01'), cfgS6.calendarDrawOverrides, null, null);
  assert.equal(s6G01.blue, '');
  assert.equal(s6G01.pending, true);

  // 3) 一号种子池兜底：即使外卡 (VCS/TCL) 杀进 MSI 前四且 LPL 掉出前四，世界赛一号种子池仍严格锁定 4 个主要赛区且包含 LPL，16 强抽签不崩溃
  const extremeStandings = [
    { region: 'VCS', teamId: 'EVOS' },
    { region: 'LCK', teamId: 'KZ' },
    { region: 'EU', teamId: 'FNC' },
    { region: 'NA', teamId: 'TL' },
    { region: 'LMS', teamId: 'FW' },
    { region: 'LPL', teamId: 'EDG' },
  ];
  const msiExtreme = classifyMSIKnockoutAndPool1('S8', extremeStandings);
  assert.equal(msiExtreme.worldsPool1Regions.length, 4);
  assert.ok(msiExtreme.worldsPool1Regions.includes('LPL'));
  assert.ok(!msiExtreme.worldsPool1Regions.includes('VCS'));

  const s8Pools = classifyWorldsPools('S8', tournamentHistory.worlds.S8.regional, msiExtreme.rawTop4Regions);
  assert.equal(s8Pools.mainPool1.length, 4);
  assert.ok(s8Pools.mainPool1.some((e) => e.region === 'LPL'));
  const mainDraw = drawWorldsMainGroups(s8Pools.mainPool1, s8Pools.mainPool2, tournamentHistory.worlds.S8.main[2], createSeededRng(20181103));
  assert.equal(Object.values(mainDraw.groups).flat().length, 16);
  assert.deepEqual(resolveWorldsPool1Regions('S6', ['TCL', 'NA', 'EU', 'LMS']), ['NA', 'EU', 'LMS', 'LPL']);
});

test('S6 世界赛冒泡赛（三号种子资格赛）：4 队阶梯 BO5 按官方规则结算并实时同步至 S6 世界赛三号种子池', () => {
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s6Reg = lplSchedule.filter((m) => m.stageId === 'S6_SUMMER_PO' && m.category === 'LPL_REGIONAL');
  assert.equal(s6Reg.length, 3);
  assert.deepEqual(s6Reg.map((m) => [m.id, m.date, m.time, m.blue, m.red, m.historicalResult.winner, m.historicalResult.score]), [
    ['LPL_2016_REG_R1', '2016-08-27', '12:00', 'SS', 'VG', 'SS', '3:2'],
    ['LPL_2016_REG_R2', '2016-08-27', '17:00', 'WE', 'SS', 'WE', '3:2'],
    ['LPL_2016_REG_FINAL', '2016-08-28', '12:00', 'IM', 'WE', 'IM', '3:2'],
  ]);

  // 改写 S6 冒泡赛决胜轮：WE 3:2 击败 IM 夺三号种子 -> S6 世界赛 LPL 种子自动同步为 EDG / RNG / WE
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2016_REG_FINAL: { blue: 'IM', red: 'WE', winner: 'WE', loser: 'IM', score: '2:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  assert.deepEqual(tab.getLplWorldsSeeds('S6', tournamentHistory), ['EDG', 'RNG', 'WE']);
  const worldsStage = timelineStages.find((s) => s.id === 'S6_WORLDS');
  const html = tab.renderWorlds(worldsStage, tab.getDraft(worldsStage), tournamentHistory);
  assert.ok(html.includes('LPL=EDG RNG WE'));
  assert.ok(html.includes('LPL:WE'));
});

test('S6 世界赛小组赛：48 场 BO1 落日历、三号种子自动替换、小组分组写入与淘汰赛抽签解耦', () => {
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s6Worlds = lplSchedule.filter((m) => m.stageId === 'S6_WORLDS');
  const s6Groups = s6Worlds.filter((m) => /^W_G[A-D]_\d+$/.test(m.bracketRef?.matchId || ''));
  const s6Ko = s6Worlds.filter((m) => !/^W_G[A-D]_\d+$/.test(m.bracketRef?.matchId || ''));
  assert.equal(s6Groups.length, 48);
  assert.equal(s6Ko.length, 7);

  // 1) 默认历史 48 场小组赛准确复现 A/B/C/D 四组前二
  const histStandings = buildWorldsGroupStandings('S6_WORLDS', lplSchedule, {});
  assert.deepEqual(histStandings.advancers, {
    A: ['ROX', 'ANX'],
    B: ['SKT', 'C9'],
    C: ['H2K', 'EDG'],
    D: ['SSG', 'RNG'],
  });

  // 2a) 平时无改动时：日历展示默认历史真实小组赛（不触发随机分组）
  const tabDefault = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfgDefault = { matchResults: {}, calendarDrawOverrides: {} };
  tabDefault.reconcileSchedule(cfgDefault);
  assert.equal(tabDefault.getDraft({ id: 'S6_WORLDS' }).autoDrawnGroups, null);
  const defGa01 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'WORLDS_2016_GA_01'), cfgDefault.calendarDrawOverrides, null, null);
  assert.deepEqual([defGa01.blue, defGa01.red], ['G2', 'CLG']);

  // 2b) 一/二号种子变化但三号种子尚未确定（如冒泡赛首轮改写导致决胜轮待定）：暂不启动随机分组，日历保持历史真实展示
  const tabPending = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfgPending = {
    matchResults: {
      LPL_2016_SU_FINAL: { blue: 'EDG', red: 'RNG', winner: 'RNG', loser: 'EDG', score: '2:3', source: 'MANUAL_SKIP' },
      LPL_2016_REG_R1: { blue: 'SS', red: 'VG', winner: 'VG', loser: 'SS', score: '2:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tabPending.reconcileSchedule(cfgPending);
  assert.equal(tabPending.getLplWorldsSeedStatus('S6', tournamentHistory).seed3Confirmed, false);
  assert.equal(tabPending.getDraft({ id: 'S6_WORLDS' }).autoDrawnGroups, null);
  const pendGa01 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'WORLDS_2016_GA_01'), cfgPending.calendarDrawOverrides, null, null);
  assert.deepEqual([pendGa01.blue, pendGa01.red], ['G2', 'CLG']);

  // 2c) 一/二/三号种子任一有新队且三号种子已确定（如冒泡赛决胜轮 WE 击败 IM 夺三号种子）-> 自动启动随机分组算法并写入日历 48 场小组赛
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2016_REG_FINAL: { blue: 'IM', red: 'WE', winner: 'WE', loser: 'IM', score: '2:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  const autoGroups = tab.getDraft({ id: 'S6_WORLDS' }).autoDrawnGroups;
  assert.ok(autoGroups && Object.keys(autoGroups).length === 4);
  const allAutoTeams = Object.values(autoGroups).flat().map((x) => x.teamId);
  assert.equal(allAutoTeams.length, 16);
  assert.ok(allAutoTeams.includes('WE') && !allAutoTeams.includes('IM'));
  for (const g of ['A', 'B', 'C', 'D']) {
    const regs = autoGroups[g].map((x) => x.region);
    assert.equal(new Set(regs).size, 4);
  }
  const autoMapped = mapWorldsGroupsToScheduleOverrides('S6_WORLDS', lplSchedule, autoGroups);
  const autoGa01 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'WORLDS_2016_GA_01'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([autoGa01.blue, autoGa01.red], [autoMapped['S6_WORLDS:W_GA_01'].blue, autoMapped['S6_WORLDS:W_GA_01'].red]);
  const koQf1 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'WORLDS_2016_QF1'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([koQf1.blue, koQf1.red], ['SSG', 'C9']);

  // 3) 阶段一：摇签生成新分组并写入日历 48 场小组赛，且完全不改动阶段二淘汰赛（QF1 仍保持原对阵）
  const pools = classifyWorldsPools('S6', { ...tournamentHistory.worlds.S6.regional, LPL: ['EDG', 'RNG', 'WE'] });
  const drawn = drawWorldsMainGroups(pools.mainPool1, pools.mainPool2, pools.mainPool3, createSeededRng(20161001));
  const worldsDraft = tab.getDraft({ id: 'S6_WORLDS' });
  worldsDraft.appliedGroups = drawn.groups;
  tab.reconcileSchedule(cfg);

  const mapped = mapWorldsGroupsToScheduleOverrides('S6_WORLDS', lplSchedule, drawn.groups);
  assert.equal(Object.keys(mapped).length, 48);
  const ga01 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'WORLDS_2016_GA_01'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([ga01.blue, ga01.red], [mapped['S6_WORLDS:W_GA_01'].blue, mapped['S6_WORLDS:W_GA_01'].red]);
  const qf1 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'WORLDS_2016_QF1'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([qf1.blue, qf1.red], ['SSG', 'C9']);
});

test('S6 世界赛淘汰赛抽签：小组赛未打完不启动且展示历史淘汰赛；完赛后自动导入 8 强并确认启动抽签', () => {
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  // 1) 新三号种子 WE 触发自动随机分组，但小组赛 0/48 尚未打完 -> isComplete=false，不启动淘汰赛抽签，日历展示默认历史淘汰赛
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2016_REG_FINAL: { blue: 'IM', red: 'WE', winner: 'WE', loser: 'IM', score: '2:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  const wDraft = tab.getDraft({ id: 'S6_WORLDS' });
  assert.equal(wDraft.groupStandings.isComplete, false);
  assert.equal(wDraft.groupStandings.settledMatches, 0);
  assert.equal(drawConfirmedWorldsKnockout(wDraft.groupStandings, createSeededRng(20161013)), null);
  const qf1Before = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'WORLDS_2016_QF1'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([qf1Before.blue, qf1Before.red], ['SSG', 'C9']);
  const worldsStage = timelineStages.find((s) => s.id === 'S6_WORLDS');
  const pendingHtml = tab.renderWorlds(worldsStage, wDraft, tournamentHistory);
  assert.ok(pendingHtml.includes('等待小组赛完赛锁定 8 强名额'));

  // 2) 打完全部 48 场小组赛 BO1 -> isComplete=true，自动导入 8 强名单（无需手填）；确认前日历仍保持默认历史淘汰赛
  const s6Groups = lplSchedule.filter((m) => m.stageId === 'S6_WORLDS' && /^W_G[A-D]_\d+$/.test(m.bracketRef?.matchId || ''));
  for (const m of s6Groups) {
    const eff = resolveScheduledMatch(m, cfg.calendarDrawOverrides, null, null);
    cfg.matchResults[m.id] = { blue: eff.blue, red: eff.red, winner: eff.blue, loser: eff.red, score: '1:0', source: 'MANUAL_SKIP' };
  }
  tab.reconcileSchedule(cfg);
  assert.equal(wDraft.groupStandings.isComplete, true);
  assert.equal(wDraft.groupStandings.settledMatches, 48);
  const qf1PreConfirm = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'WORLDS_2016_QF1'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([qf1PreConfirm.blue, qf1PreConfirm.red], ['SSG', 'C9']);
  const readyHtml = tab.renderWorlds(worldsStage, wDraft, tournamentHistory);
  assert.ok(readyHtml.includes('确认 8 强名额并启动八强抽签'));

  // 3) 确认 8 强名额并启动抽签 -> 合法同组半区分离对阵写入日历 QF1–QF4
  const koBoard = drawConfirmedWorldsKnockout(wDraft.groupStandings, createSeededRng(20161013));
  assert.ok(koBoard && koBoard.upperHalf?.qf1 && koBoard.lowerHalf?.qf4);
  wDraft.quarters = koBoard;
  wDraft.knockoutConfirmed = true;
  wDraft.knockoutSignature = wDraft.groupStandings.advancersSignature;
  tab.reconcileSchedule(cfg);
  const qf1After = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'WORLDS_2016_QF1'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([qf1After.blue, qf1After.red], [koBoard.lowerHalf.qf3.seed1.teamId, koBoard.lowerHalf.qf3.seed2.teamId]);
  const qf2After = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'WORLDS_2016_QF2'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([qf2After.blue, qf2After.red], [koBoard.upperHalf.qf1.seed1.teamId, koBoard.upperHalf.qf1.seed2.teamId]);
  // 验证同组半区分离：上半区 QF1/QF2 无同组，下半区 QF3/QF4 无同组
  const upperGroups = [koBoard.upperHalf.qf1, koBoard.upperHalf.qf2].flatMap((q) => [q.seed1.fromGroup, q.seed2.fromGroup]);
  const lowerGroups = [koBoard.lowerHalf.qf3, koBoard.lowerHalf.qf4].flatMap((q) => [q.seed1.fromGroup, q.seed2.fromGroup]);
  assert.equal(new Set(upperGroups).size, 4);
  assert.equal(new Set(lowerGroups).size, 4);

  // 4) 若撤回一场小组赛结果（47/48 未打完）-> 自动失效已确认淘汰赛，日历安全回退默认历史淘汰赛
  delete cfg.matchResults[s6Groups[0].id];
  tab.reconcileSchedule(cfg);
  assert.equal(wDraft.knockoutConfirmed, false);
  const qf1Reverted = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'WORLDS_2016_QF1'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([qf1Reverted.blue, qf1Reverted.red], ['SSG', 'C9']);
});

test('S7 世界赛：48 场小组赛 BO1 + 7 场淘汰赛 BO5 完整落日历、三号种子触发随机分组及八强半区对齐', () => {
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s7Worlds = lplSchedule.filter((m) => m.stageId === 'S7_WORLDS');
  const s7Groups = s7Worlds.filter((m) => /^W_G[A-D]_\d+$/.test(m.bracketRef?.matchId || ''));
  const s7Ko = s7Worlds.filter((m) => !/^W_G[A-D]_\d+$/.test(m.bracketRef?.matchId || ''));
  assert.equal(s7Groups.length, 48);
  assert.equal(s7Ko.length, 7);

  const histStandings = buildWorldsGroupStandings('S7_WORLDS', lplSchedule, {});
  assert.deepEqual(histStandings.advancers, {
    A: ['SKT', 'C9'],
    B: ['LZ', 'FNC'],
    C: ['RNG', 'SSG'],
    D: ['WE', 'MSF'],
  });

  // 改写 S7 冒泡赛决胜轮：iG 3:2 击败 WE 成为新三号种子 -> 自动触发 S7 16 强随机分组并写入日历 48 场小组赛
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2017_REG_FINAL: { blue: 'WE', red: 'iG', winner: 'iG', loser: 'WE', score: '2:3', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  const wDraft = tab.getDraft({ id: 'S7_WORLDS' });
  assert.ok(wDraft.autoDrawnGroups);
  const teams = Object.values(wDraft.autoDrawnGroups).flat().map((x) => x.teamId);
  assert.ok(teams.includes('iG') && !teams.includes('WE'));
  assert.equal(wDraft.groupStandings.isComplete, false);
  // 淘汰赛尚未确认前维持历史八强对阵
  const qf1 = resolveScheduledMatch(lplSchedule.find((m) => m.id === 'WORLDS_2017_QF1'), cfg.calendarDrawOverrides, null, null);
  assert.deepEqual([qf1.blue, qf1.red], ['LZ', 'SSG']);
});

test('S8 世界赛：48 场小组赛 BO1 + 7 场淘汰赛 BO5 完整落日历、三号种子触发随机分组及八强半区对齐', () => {
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s8Worlds = lplSchedule.filter((m) => m.stageId === 'S8_WORLDS');
  const s8Groups = s8Worlds.filter((m) => /^W_G[A-D]_\d+$/.test(m.bracketRef?.matchId || ''));
  const s8Ko = s8Worlds.filter((m) => !/^W_G[A-D]_\d+$/.test(m.bracketRef?.matchId || ''));
  assert.equal(s8Groups.length, 48);
  assert.equal(s8Ko.length, 7);

  const histStandings = buildWorldsGroupStandings('S8_WORLDS', lplSchedule, {});
  assert.deepEqual(histStandings.advancers, {
    A: ['AFS', 'G2'],
    B: ['RNG', 'C9'],
    C: ['KT', 'EDG'],
    D: ['FNC', 'iG'],
  });

  // 改写 S8 冒泡赛决胜轮：RW 3:2 击败 EDG 成为新三号种子 -> 自动触发 S8 16 强随机分组
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2018_REG_FINAL: { blue: 'RW', red: 'EDG', winner: 'RW', loser: 'EDG', score: '3:2', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  const wDraft = tab.getDraft({ id: 'S8_WORLDS' });
  assert.ok(wDraft.autoDrawnGroups);
  const teams = Object.values(wDraft.autoDrawnGroups).flat().map((x) => x.teamId);
  assert.ok(teams.includes('RW') && !teams.includes('EDG'));
  assert.equal(wDraft.groupStandings.isComplete, false);
});

test('S9 世界赛：48 场小组赛 BO1 + 7 场淘汰赛 BO5 完整落日历、三号种子触发随机分组及八强半区对齐', () => {
  const timelineStages = load('timeline_meta');
  const worldbookPresets = load('worldbook_presets');
  const lplSchedule = load('lpl_schedule');
  const tournamentHistory = load('tournament_history');

  const s9Worlds = lplSchedule.filter((m) => m.stageId === 'S9_WORLDS');
  const s9Groups = s9Worlds.filter((m) => /^W_G[A-D]_\d+$/.test(m.bracketRef?.matchId || ''));
  const s9Ko = s9Worlds.filter((m) => !/^W_G[A-D]_\d+$/.test(m.bracketRef?.matchId || ''));
  assert.equal(s9Groups.length, 48);
  assert.equal(s9Ko.length, 7);

  const histStandings = buildWorldsGroupStandings('S9_WORLDS', lplSchedule, {});
  assert.deepEqual(histStandings.advancers, {
    A: ['GRF', 'G2'],
    B: ['FPX', 'SPY'],
    C: ['SKT', 'FNC'],
    D: ['DWG', 'iG'],
  });

  // 改写 S9 冒泡赛决胜轮：TES 3:2 击败 iG 成为新三号种子（直通正赛 Pool 2）-> 自动触发 S9 16 强随机分组
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });
  const cfg = {
    matchResults: {
      LPL_2019_REG_FINAL: { blue: 'TES', red: 'iG', winner: 'TES', loser: 'iG', score: '3:2', source: 'MANUAL_SKIP' },
    },
    calendarDrawOverrides: {},
  };
  tab.reconcileSchedule(cfg);
  const wDraft = tab.getDraft({ id: 'S9_WORLDS' });
  assert.ok(wDraft.autoDrawnGroups);
  const teams = Object.values(wDraft.autoDrawnGroups).flat().map((x) => x.teamId);
  assert.ok(teams.includes('TES') && !teams.includes('iG'));
  assert.equal(wDraft.groupStandings.isComplete, false);
});
