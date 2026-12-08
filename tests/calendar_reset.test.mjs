import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createCustomProtagonist } from '../engine/roster_manager.js';
import { createApiKeyStore } from '../ui/client_util.js';
import { AppShell } from '../ui/app_shell.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const options = { championsDict: load('champions'), timelineStages: load('timeline_meta'), worldbookPresets: load('worldbook_presets'),
  calendarData: load('calendar_config'), lplSchedule: load('lpl_schedule'), tournamentHistory: load('tournament_history'), mountRoot: {} };
const CAMPAIGN = 'st_miccheck_v3_config';
const PREFERENCES = 'st_miccheck_v4_preferences';
const REGULAR = 'LPL_2017_SP_FINAL';
const MATCH = 'MSI_2017_SF2';
const matchPair = (m) => [m.blue, m.red];

function setup(t, initial = {}) {
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const oldConfirm = Object.getOwnPropertyDescriptor(globalThis, 'confirm');
  const restore = (key, descriptor) => descriptor ? Object.defineProperty(globalThis, key, descriptor) : delete globalThis[key];
  const map = new Map(Object.entries(initial));
  const storage = { blocked: false, getItem: (key) => map.get(key) ?? null,
    setItem(key, value) {
      if (this.blocked) throw new DOMException('Storage full', 'QuotaExceededError');
      map.set(key, value);
    }, removeItem: (key) => map.delete(key) };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => { restore('localStorage', oldStorage); restore('confirm', oldConfirm); });
  const fresh = (overrides = {}) => new AppShell({ ...options, ...overrides });
  const confirm = (answer, check = () => {}) => Object.defineProperty(globalThis, 'confirm', { configurable: true,
    value: (message) => { check(message); return answer; } });
  return { storage, map, fresh, confirm };
}

function settingsRoot(app) {
  const nodes = new Map(['[data-hub-close]', '[data-hub-quick-start]', '[data-hub-launch]', '[data-hub-notice]',
    '[data-hub-save-warning]', '[data-reset-calendar-progress]'].map((selector) => [selector, {}]));
  const root = { classList: { contains: () => false }, innerHTML: '', querySelector: (s) => nodes.get(s) ?? null, querySelectorAll: () => [] };
  app.tab = 'settings';
  app.overlay = root;
  app.render();
  return { root, click: () => nodes.get('[data-reset-calendar-progress]').onclick() };
}

function seedResult(app, id = MATCH) {
  const match = app.calendarMatch(id);
  assert.ok(match);
  assert.equal(app.commitMatchResult(match, { winner: match.blue, score: '3:1' }).status, 'committed');
  return match;
}

function mountCalendarSeries(app, match) {
  const series = { matchId: match.id, teams: { A: { team_tag: match.blue }, B: { team_tag: match.red } }, winnerTag: match.blue, finalScore: '3:1' };
  app.pure.series = series;
  let disposed = 0;
  app.pure.director = { dispose() { disposed += 1; } };
  return { series, disposals: () => disposed };
}

test('主设置一键还原：取消不修改，确认恢复所有赛程并保留非日历配置', (t) => {
  const { storage, fresh, map, confirm } = setup(t);
  assert.equal(createApiKeyStore(storage).remember('A', 'https://api.openai.com/v1', 'fixture-key'), true);
  const app = fresh();
  const defaultPair = matchPair(app.calendarMatch(MATCH));
  assert.equal(app.setDate('2017-05-01'), true);
  const preset = app.profiles.find((p) => p.team_tag === 'RNG');
  createCustomProtagonist({ presets: options.worldbookPresets, saved: app.config, stage: app.stage, timelineStages: options.timelineStages,
    schedule: options.lplSchedule, currentDate: app.config.currentDate, teamPresetId: preset.preset_id, ign: 'ResetTester' });
  const originalMsi = app.calendarMatch(MATCH);
  assert.equal(app.changeCalendarPairs(originalMsi.bracketRef.stageId, { [originalMsi.bracketRef.matchId]: { blue: 'RNG', red: 'G2' } }), true);
  const played = seedResult(app);
  assert.notDeepEqual(matchPair(played), defaultPair);
  assert.ok(app.config.matchResults[REGULAR]?.locked, '生涯前赛果曾锁定');
  const draw = Object.fromEntries(['A', 'B', 'C', 'D'].map((g) => [g, [1, 2, 3, 4].map((i) => `${g}-reset-fixture-${i}`)]));
  app.setCalendarWorldsGroups('S7_WORLDS', draw);
  app.tabs.calendar.setSeasonPlaces('S9', 'spring', { TEST: 1 });
  app.tabs.calendar.getDraft({ id: 'S7_MSI' }).fields.msi = 'unfinished draft';
  app.config.calendarBracketBoards.FIXTURE_OTHER = { marker: 'old bracket input' };
  app.config.mobileBpMode = true;
  app.persist();
  const savedPreferences = map.get(PREFERENCES);
  const beforeRaw = map.get(CAMPAIGN);
  const before = structuredClone(app.config);
  const oldCalendar = app.tabs.calendar;
  app.preMatch = { match: played, stage: app.stage, blueTeam: before.blueTeam, redTeam: before.redTeam };
  const active = mountCalendarSeries(app, played);
  const { root, click } = settingsRoot(app);
  assert.match(root.innerHTML, /data-reset-calendar-progress[^>]*>↺ 日历一键还原/);
  confirm(false, (message) => assert.match(message, /不能撤销/));
  click();
  assert.equal(map.get(CAMPAIGN), beforeRaw);
  assert.deepEqual(app.config, before);
  assert.equal(app.tabs.calendar, oldCalendar);
  assert.equal(active.disposals(), 0);

  confirm(true);
  click();
  assert.match(app.notice, /比赛进程已还原/);
  assert.notEqual(app.tabs.calendar, oldCalendar);
  assert.equal(app.preMatch, null);
  assert.equal(app.pure.hasActiveMatch(), false);
  assert.equal(active.disposals(), 1);
  assert.equal(app.pure.onSeriesComplete(active.series).status, 'rejected', '旧回合不能重新登记');
  assert.deepEqual(app.config.matchResults, {});
  assert.deepEqual(app.config.calendarWorldsDecisions, {});
  assert.deepEqual(app.config.calendarBracketBoards, {});
  assert.deepEqual(app.config.calendarBracketWinners, {});
  assert.deepEqual(app.config.calendarSeasonPlaces, {});
  assert.equal(app.config.careerMode, null);
  assert.equal(app.tabs.calendar.getDraft({ id: 'S7_MSI' }).fields.msi, undefined);
  assert.deepEqual(matchPair(app.calendarMatch(MATCH)), defaultPair);
  for (const field of ['currentDate', 'stageId', 'blueTeam', 'redTeam', 'teamOverrides', 'customProtagonist', 'timelineLock', 'rosterLedger', 'apiChannels', 'mobileBpMode']) {
    assert.deepEqual(app.config[field], before[field], field);
  }
  assert.equal(map.get(PREFERENCES), savedPreferences);
  const reopened = fresh();
  assert.deepEqual(reopened.config.matchResults, {});
  assert.deepEqual(matchPair(reopened.calendarMatch(MATCH)), defaultPair);
  assert.equal(reopened.config.apiChannels.A.apiKey, 'fixture-key');
  assert.equal(reopened.config.customProtagonist.ign, 'ResetTester');
  assert.equal(reopened.config.calendarResetEpoch, 1);
});

test('还原保存失败不会清当前进度、赛前草稿或在途棋局', (t) => {
  const { storage, map, fresh } = setup(t);
  const app = fresh();
  const match = seedResult(app);
  const oldTab = app.tabs.calendar;
  const before = map.get(CAMPAIGN);
  const active = mountCalendarSeries(app, match);
  const preMatch = app.preMatch = { match };
  storage.blocked = true;
  assert.equal(app.resetCalendarProgress(), false);
  assert.match(app.notice, /未还原.*原有日历进程未改动/);
  assert.ok(app.config.matchResults[MATCH]);
  assert.equal(app.tabs.calendar, oldTab);
  assert.equal(app.preMatch, preMatch);
  assert.equal(active.disposals(), 0);
  assert.equal(map.get(CAMPAIGN), before);
});

test('被另一标签页超越的空日历也不得还原新赛果', (t) => {
  const { fresh } = setup(t);
  const stale = fresh(), active = fresh();
  seedResult(active);
  assert.deepEqual(stale.config.matchResults, {});
  assert.equal(stale.resetCalendarProgress(), false);
  assert.match(stale.notice, /另一页面已更新/);
  assert.ok(fresh().config.matchResults[MATCH]);
  const current = fresh(), otherTab = fresh();
  assert.equal(current.resetCalendarProgress(), true);
  const match = otherTab.calendarMatch(MATCH);
  assert.equal(otherTab.commitMatchResult(match, { winner: match.red }).status, 'conflict');
  assert.deepEqual(fresh().config.matchResults, {});
});

test('缺少赛程资源也能清理旧存档，资源恢复后不复活赛果', (t) => {
  const { fresh } = setup(t);
  seedResult(fresh());
  const partial = fresh({ tournamentHistory: null, lplSchedule: null });
  assert.ok(partial.config.matchResults[MATCH]);
  assert.equal(partial.resetCalendarProgress(), true);
  const reloaded = fresh();
  assert.deepEqual(reloaded.config.matchResults, {});
  assert.equal(reloaded.config.calendarResetEpoch, 1);
  assert.ok(reloaded.calendarMatch(MATCH));
});

test('还原不关闭与日历无关的对练，也不顺手保存未提交的偏好', (t) => {
  const { fresh, map } = setup(t, { [CAMPAIGN]: JSON.stringify({ currentDate: '2017-10-01', mobileBpMode: true }) });
  const app = fresh();
  assert.equal(app.config.mobileBpMode, true);
  app.config.mobileBpMode = false;
  app.pure.series = { matchId: null };
  app.pure.director = { dispose: () => assert.fail('对练应保留') };
  assert.equal(app.resetCalendarProgress(), true);
  assert.equal(app.pure.hasActiveMatch(), true);
  assert.equal(app.config.mobileBpMode, false, '本页原有临时设置保留');
  assert.equal(JSON.parse(map.get(PREFERENCES)).mobileBpMode, true, '只迁移持久基线，不额外保存临时设置');
  assert.equal(fresh().config.mobileBpMode, true);
});
