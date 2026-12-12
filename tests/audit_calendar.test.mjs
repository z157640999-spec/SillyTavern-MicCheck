import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AppShell } from '../ui/app_shell.js';
import { buildLplSeasonPointsStandings, classifyLPLPlayoffBracket, classifyMSIKnockoutAndPool1, derivePlayoffFinalRanks } from '../engine/tournament_draw_scripts.js';
import { lockHistoricalBeforeCareerStart } from '../engine/roster_manager.js';

const data = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const history = data('tournament_history'), schedule = data('lpl_schedule');
const options = { mountRoot: {}, championsDict: data('champions'), timelineStages: data('timeline_meta'),
  worldbookPresets: data('worldbook_presets'), calendarData: data('calendar_config'), lplSchedule: schedule, tournamentHistory: history };
const key = 'st_miccheck_v3_config';
const start = () => new AppShell(options);
function memory(t) {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), mem = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k),
  } });
  t.after(() => old ? Object.defineProperty(globalThis, 'localStorage', old) : delete globalThis.localStorage);
  return mem;
}
function msi(season) {
  return classifyMSIKnockoutAndPool1(season, history.msi[season].standings.map(token => {
    const [region, teamId] = token.split(':'); return { region, teamId };
  }));
}
function action(app, stageId, name) {
  const tab = app.tabs.calendar;
  tab.renderedStage = options.timelineStages.find(s => s.id === stageId);
  const btn = Object.assign(new EventTarget(), { dataset: { calAction: name } });
  tab.bind({ querySelector: () => null, querySelectorAll: s => s === '[data-cal-action]' ? [btn] : [] }, {
    onRefresh: () => app.persist(), onSetBracketBoard: (...args) => app.setCalendarBracket(...args),
  });
  btn.dispatchEvent(new Event('click'));
}

test('MSI 旧档决赛键在半决赛前：非历史比分在切日写回前后均有效', t => {
  const mem = memory(t), id = 'MSI_2017_FINAL';
  const check = app => {
    const m = app.calendarMatch(id), r = app.config.matchResults[id], s = JSON.parse(mem.get(key)).matchResults[id];
    assert.deepEqual([m.blue, m.red, r?.winner, r?.score, s?.winner, s?.score], ['SKT', 'G2', 'G2', '3:2', 'G2', '3:2']);
  };
  const app = start(); app.setDate('2017-05-21'); app.setCalendarBracket('S7_MSI', msi('S7'));
  app.skipMatch(app.calendarMatch(id), { winner: 'G2', score: '3:2' });
  assert.ok(mem.get(key).indexOf('grandFinal') < mem.get(key).indexOf('semifinal1'));
  check(app); const b = start(); check(b); b.setDate('2017-05-22'); check(b); check(start());
});

test('S6–S9 的 16 组签表：逐场比对 104 条成绩和切日后的持久记录', t => {
  const mem = memory(t);
  let count = 0;
  for (const season of ['S6', 'S7', 'S8', 'S9']) for (const phase of ['SPRING_PO', 'SUMMER_PO', 'MSI', 'WORLDS']) {
    mem.clear();
    const app = start(), id = `${season}_${phase}`, rows = schedule.filter(r => r.bracketRef?.stageId === id);
    if (phase === 'WORLDS') {
      for (const m of rows.filter(m => m.groupSlots)) app.config.matchResults[m.id] = { blue: m.blue, red: m.red, ...m.historicalResult };
      app.persist(); action(app, id, 'confirm-worlds-ko');
      assert.ok(app.config.calendarBracketBoards[id]);
    } else app.setCalendarBracket(id, phase === 'MSI' ? msi(season) : classifyLPLPlayoffBracket(season, history.lpl[id.replace('_PO', '_REG')]));
    const knockout = rows.filter(r => /^(?:PO_|MSI_SF|MSI_FINAL|WORLDS_)/.test(r.bracketRef.matchId));
    for (const row of knockout.sort((a,b) => a.date.localeCompare(b.date))) {
      const m = app.calendarMatch(row.id);
      assert.ok(app.skipMatch(m, { winner: m.blue, score: '3:1' }), row.id);
      count++;
    }
    const expected = structuredClone(app.config.matchResults);
    const check = a => {
      assert.deepEqual(Object.keys(a.config.matchResults).sort(), Object.keys(expected).sort(), id);
      assert.deepEqual(a.config.matchResults, expected); assert.deepEqual(JSON.parse(mem.get(key)).matchResults, expected);
    };
    check(app); const b = start(); check(b); b.setDate('2017-05-22'); check(b); check(start());
  }
  assert.equal(count, 104);
});

test('重复、环和悬空依赖不写入；损坏旧档保留原记录并阻止误结算', t => {
  const mem = memory(t), app = start(), id = 'MSI_2017_FINAL';
  app.setCalendarBracket('S7_MSI', msi('S7')); app.skipMatch(app.calendarMatch(id), { winner: 'G2', score: '3:2' });
  const saved = JSON.parse(mem.get(key));
  for (const ref of ['MSI_FINAL', 'missing', null]) {
    const bad = msi('S7');
    if (ref) bad.grandFinal.fromWinners[0] = ref;
    else bad.semifinal2.matchId = 'MSI_SF1';
    assert.equal(app.setCalendarBracket('S7_MSI', bad), false);
    saved.calendarBracketBoards.S7_MSI = bad; mem.set(key, JSON.stringify(saved));
    const b = start(); assert.match(b.saveWarning, /对阵树/);
    assert.equal(b.skipMatch(b.calendarMatch(id)), null); b.setDate('2017-05-22');
    assert.deepEqual(JSON.parse(mem.get(key)).matchResults, saved.matchResults);
  }
});

test('独立名次反推不依赖上下半区和轮次字段顺序', () => {
  const tree = classifyLPLPlayoffBracket('S9', history.lpl.S9_SUMMER_REG);
  const reverse = obj => Object.fromEntries(Object.entries(obj).reverse());
  const shuffled = reverse({ ...tree, upperHalf: reverse(tree.upperHalf), lowerHalf: reverse(tree.lowerHalf) });
  const winners = { PO_R1_UPPER: 'EDG', PO_QF_UPPER: 'EDG', PO_SF_UPPER: 'EDG', PO_R1_LOWER: 'iG', PO_QF_LOWER: 'RNG', PO_SF_LOWER: 'TES', PO_FINAL: 'EDG' };
  assert.deepEqual(derivePlayoffFinalRanks(shuffled, winners), derivePlayoffFinalRanks(tree, winners));
});

test('默认季后赛一侧改写：另一半区、全年积分和冒泡顺序在刷新后保留', t => {
  memory(t);
  const app = start(), r1 = 'LPL_2019_SU_PO_R1_2', qf = 'LPL_2019_SU_PO_QF_2';
  app.setDate('2019-08-23'); app.skipMatch(app.calendarMatch(r1), { winner: 'iG', score: '3:1' });
  const pending = app.tabs.calendar.getSeasonPlaces('S9').summer;
  assert.equal(pending.EDG, 5); assert.equal(pending.LNG, 7); assert.equal(pending.iG, undefined);
  app.setDate('2019-08-25'); app.skipMatch(app.calendarMatch(qf), { winner: 'RNG', score: '3:1' });
  app.setDate('2019-09-06');
  for (const a of [app, start()]) {
    const { spring, summer } = a.tabs.calendar.getSeasonPlaces('S9');
    assert.deepEqual([summer.EDG, summer.iG, summer.SN, summer.LNG], [5, 5, 7, 7]);
    const table = buildLplSeasonPointsStandings('S9', spring, summer, { currentDate: '2019-09-06' });
    assert.equal(table.seed2.teamId, 'iG'); assert.equal(table.rows.find(r => r.teamId === 'iG').totalPoints, 110);
    assert.deepEqual(table.gauntletContenders.map(r => r.teamId), ['RNG', 'TES', 'JDG']);
    assert.equal(Object.keys(a.config.matchResults).length, 2);
  }
  app.resetMatchResult(r1);
  assert.deepEqual(app.tabs.calendar.getSeasonPlaces('S9').summer, history.lplPlaces.S9.summer);
});

test('S6 夏季保留历史第五、第六，手动排位可反转且锁定赛季优先', t => {
  memory(t);
  const app = start(), tab = app.tabs.calendar, stage = 'S6_SUMMER_PO';
  app.skipMatch(app.calendarMatch('LPL_2016_SU_QF1'));
  const places = () => { const { SS, VG } = tab.getSeasonPlaces('S6').summer; return [SS, VG]; };
  assert.deepEqual(places(), [5, 6]);
  app.setCalendarBracket(stage, classifyLPLPlayoffBracket('S6', history.lpl.S6_SUMMER_REG, { split: 'summer' }));
  assert.deepEqual(places(), [5, 6]);
  app.selectCalendarBracketWinner(stage, 'PO_5TH', { blue: 'SS', red: 'VG' }, 'VG');
  assert.deepEqual(places(), [6, 5]);
  app.config.careerMode = { enabled: true, lockedHistoricalSplits: { S6: { summer: true } } };
  app.persist(); assert.deepEqual(places(), [5, 6]);
});

test('生涯 2017 世界赛：只重抽未来淘汰赛，保留锁定小组与既有覆写', t => {
  memory(t);
  const stage = 'S7_WORLDS', day = '2017-10-15';
  // No historical fallback for the last game: the draw must reject 47/48.
  const app = new AppShell({ ...options, lplSchedule: schedule.map(m => m.id === 'WORLDS_2017_GA_12' ? { ...m, historicalResult: null } : m) });
  app.setDate(day); app.config.careerMode = { enabled: true, startedAtDate: day };
  lockHistoricalBeforeCareerStart(app.config, day, schedule);
  const groups = schedule.filter(m => m.bracketRef?.stageId === stage && m.groupSlots);
  const today = groups.filter(m => m.date === day), key = `${stage}:${groups[0].bracketRef.matchId}`;
  app.config.calendarDrawOverrides[key] = { blue: groups[0].red, red: groups[0].blue };
  for (const m of today.slice(0,-1)) app.skipMatch(m, m.id.endsWith('GA_11') ? { winner: 'AHQ' } : null);
  const draft = app.tabs.calendar.getDraft({ id: stage });
  const click = (name = 'confirm-worlds-ko') => action(app, stage, name);
  click(); assert.match(draft.errors['confirm-worlds-ko'], /47\/48/);
  app.skipMatch(today.at(-1), today.at(-1).historicalResult);
  const before = structuredClone(app.config.matchResults), override = structuredClone(app.config.calendarDrawOverrides[key]);
  assert.equal(groups.filter(m => before[m.id]?.winner).length, 48);
  click(); assert.equal(draft.knockoutConfirmed, true);
  const quarters = schedule.filter(m => m.bracketRef?.stageId === stage && m.bracketRef.matchId.startsWith('WORLDS_QF'));
  quarters.sort((a, b) => a.bracketRef.matchId.localeCompare(b.bracketRef.matchId));
  const seeds = quarters.flatMap(r => { const m = app.calendarMatch(r.id); return [m.blue, m.red]; });
  assert.ok(seeds.includes('AHQ') && !seeds.includes('C9'));
  for (const { first, second } of draft.groupStandings.advancersList) assert.notEqual(seeds.indexOf(first.teamId) < 4, seeds.indexOf(second.teamId) < 4);
  click('reset-worlds-ko'); assert.equal(draft.knockoutConfirmed, false); click();
  assert.deepEqual(app.config.matchResults, before); assert.deepEqual(app.config.calendarDrawOverrides[key], override);
  const q = app.calendarMatch(quarters[0].id);
  app.config.matchResults[q.id] = { blue: q.blue, red: q.red, winner: q.blue, locked: true };
  const snapshot = structuredClone(app.config), signature = draft.knockoutSignature;
  click(); click('reset-worlds-ko');
  assert.deepEqual(app.config, snapshot); assert.equal(draft.knockoutSignature, signature);
  assert.deepEqual(draft.quarters, snapshot.calendarBracketBoards[stage]);
});
