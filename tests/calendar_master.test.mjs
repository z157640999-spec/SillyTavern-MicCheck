import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAMPION_TIMELINE_EVENTS, createCalendarMaster, getChampionEventsForDate, getChampionEventsForSeason, isCalendarDate } from '../engine/calendar_master.js';
import { CalendarTab } from '../ui/tab_calendar_draw.js';
import { AppShell, makeHubConfig } from '../ui/app_shell.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const timeline = load('timeline_meta');
const champions = load('champions');
const presets = load('worldbook_presets');
const config = load('calendar_config');
const old = presets.find((p) => p.preset_id === 'S7_EDG_ZET');
const next = presets.find((p) => p.preset_id === 'S7_EDG');
const dates = (activeFrom, activeTo) => ({ activeFrom, activeTo });
// Synthetic fixture boundaries, not research data.
const rosterWindow = (profile, activeFrom, activeTo) => ({
  slotLineageId: 'example-edg', teamTag: profile.team_tag, teamName: profile.team_name,
  ...dates(activeFrom, activeTo), rosterRef: profile.preset_id,
});

const fixture = () => ({ lpl: {
  coverage: [dates('2017-03-01', '2017-03-13')],
  teams: [rosterWindow(old, '2017-03-01', '2017-03-05'), rosterWindow(next, '2017-03-06', '2017-03-11')],
  playerEligibility: { iBoy: { birthDate: '2000-03-07', firstLplAppearance: '2017-03-08' } },
} });

test('有效公历日期与 2016/2017 赛制边界，未录入补丁不假称实际逐日史料', () => {
  for (const invalid of ['2015-12-31', '2017-02-29', '2017-02-30', '2019-2-01', '2020-01-01', null]) assert.equal(isCalendarDate(invalid), false);
  assert.equal(isCalendarDate('2016-02-29'), true);
  const master = createCalendarMaster(timeline, presets, config, champions);
  assert.deepEqual([master.resolve('2016-12-31').stage.draft_rule, master.resolve('2017-01-01').stage.draft_rule], ['6ban', '10ban']);
  assert.equal(master.resolve('2017-10-01').patchCovered, false);
  assert.equal(master.resolve('2017-10-01').stage.id, 'S7_WORLDS');
});

test('注入赛段与精确补丁期驱动英雄上线、禁用、T 表以及补丁顺序校验', () => {
  const data = { stageStarts: { S8_SUMMER_REG: '2018-06-10' }, patchWindows: [
    { ...dates('2018-06-10', '2018-06-11'), patch: '8.9' },
    { ...dates('2018-06-12', '2018-06-15'), patch: '8.13', eventDisabled: ['Ashe'] },
  ] };
  const master = createCalendarMaster(timeline, presets, data, champions);
  const first = master.resolve('2018-06-10');
  const later = master.resolve('2018-06-12');
  assert.equal(master.dateForStage('S8_SUMMER_REG'), '2018-06-10');
  assert.equal(master.resolve('2018-06-09').stage.id, 'S8_MSI');
  assert.equal(first.stage.id, 'S8_SUMMER_REG');
  assert.equal(first.stage.tiers, later.stage.tiers);
  assert.equal(first.patchCovered, true);
  assert.equal(buildStageChampionPool(champions, first.stage).byId.Pyke.status, 'NOT_RELEASED');
  const laterPool = buildStageChampionPool(champions, later.stage);
  assert.equal(laterPool.byId.Pyke.status, 'AVAILABLE');
  assert.equal(laterPool.byId.Ashe.status, 'EVENT_DISABLED');
  assert.match(laterPool.byId.Aatrox.active_form, /天神下凡/);
  assert.throws(() => createCalendarMaster(timeline, presets, { ...data, patchWindows: [...data.patchWindows, { ...dates('2018-06-15','2018-06-18'), patch: '8.14' }] }), /重叠/);
});

test('存续日期闭区间、同席位不可同日重叠、覆盖内不复活过期阵容并卡住不满 17 岁及首秀', () => {
  const master = createCalendarMaster(timeline, presets, fixture());
  const lpl = (date, cross = false) => master.resolve(date).profiles(cross).filter((p) => p.region === 'LPL').map((p) => p.preset_id);
  assert.deepEqual(lpl('2017-03-05'), [old.preset_id]);
  assert.deepEqual(lpl('2017-03-06', true), []);
  assert.deepEqual(lpl('2017-03-07'), []);
  assert.deepEqual(lpl('2017-03-08', true), [next.preset_id]);
  assert.deepEqual(lpl('2017-03-12', true), []);
  assert.ok(lpl('2017-03-14').length > 1);
  const data = fixture(); data.lpl.teams[1].activeFrom = '2017-03-05';
  assert.throws(() => createCalendarMaster(timeline, presets, data), /同一 LPL 席位或队标.*重叠/);
});

test('大厅旧赛段迁移到日期；选日联动席位但不改变已开棋局', () => {
  const options = { timelineStages: timeline, championsDict: champions, worldbookPresets: presets, mountRoot: {}, calendarData: fixture() };
  const storage = { getItem: (name) => name.includes('_v3_') ? '{"stageId":"S6_MSI"}' : null };
  assert.equal(makeHubConfig(options, storage).currentDate, '2016-05-01');
  const app = new AppShell(options);
  assert.equal(app.setDate('2017-02-29'), false);
  app.setDate('2017-03-01');
  app.setTeam('RED', old);
  const previousBoard = app.board;
  app.setDate('2017-03-08');
  assert.equal(app.config.redTeam.preset_id, next.preset_id);
  assert.equal(app.stage.currentDate, '2017-03-08');
  assert.equal(app.board, previousBoard);
  app.setDate('2017-03-12');
  assert.match(app.seatDateIssues(app.config.redTeam, 'RED').join(''), /不适用于/);
  assert.ok(!app.summary().includes('EDG'));
});



test('S6–S9 新英雄上线、赛场解禁、重做与赛事禁用时间轴完整且在日历正确渲染', () => {
  const newReleases = CHAMPION_TIMELINE_EVENTS.filter((e) => e.type === 'NEW_RELEASE');
  assert.equal(newReleases.length, 19);
  for (const ev of CHAMPION_TIMELINE_EVENTS) {
    assert.equal(isCalendarDate(ev.date), true, `无效日期 ${ev.id} ${ev.date}`);
    if (ev.unlockDate) assert.ok(ev.unlockDate >= ev.date, `${ev.id} 解禁日不得早于上线日`);
  }
  const s6NewIds = newReleases.filter((e) => e.season === 'S6').map((e) => e.id);
  assert.deepEqual(s6NewIds, ['Jhin', 'AurelionSol', 'Taliyah', 'Kled', 'Ivern', 'Camille']);
  const disabledIds = CHAMPION_TIMELINE_EVENTS.filter((e) => e.type === 'EVENT_DISABLED').map((e) => e.id);
  assert.deepEqual(disabledIds, ['Yorick', 'Xayah', 'Rakan', 'Ornn', 'Qiyana']);
  assert.ok(getChampionEventsForDate('2017-04-19').some((e) => e.id === 'Xayah' && e.type === 'NEW_RELEASE'));
  assert.ok(getChampionEventsForSeason('S9').some((e) => e.id === 'Pantheon' && e.type === 'REWORK'));

  const history = load('tournament_history');
  const schedule = load('lpl_schedule');
  const tab = new CalendarTab({ timelineStages: timeline, worldbookPresets: presets, history, lplSchedule: schedule });
  const master = createCalendarMaster(timeline, presets, config, champions);
  const resolved = master.resolve('2017-04-19');
  const stagePool = buildStageChampionPool(champions, resolved.stage);
  const html = tab.render(resolved.stage, stagePool, {}, '2017-04-19');
  assert.match(html, /当日英雄版本与赛场变动/);
  assert.match(html, /霞/);
  assert.match(html, /洛/);
  assert.match(html, /重要比赛/);
  assert.match(html, /英雄上线与解禁/);
  assert.match(html, /重做英雄/);
  assert.match(html, /比赛禁用英雄/);

  // 验证 S6 精确日期标注与 S6 英雄上线/重做/禁用标签页内容
  assert.equal(master.dateForStage('S6_SPRING_REG'), '2016-01-14');
  assert.equal(master.dateForStage('S6_MSI'), '2016-05-04');
  const s6Res = master.resolve('2016-02-01');
  const s6Html = tab.render(s6Res.stage, buildStageChampionPool(champions, s6Res.stage), {}, '2016-02-01');
  assert.match(s6Html, /2016-02-01 上线 \/ 2016-02-15 解禁/);
  assert.match(s6Html, /约里克/);
  assert.match(s6Html, /🆕烬/);

  // 验证 S7 精确日期标注与 S7 英雄上线/重做/禁用标签页内容
  assert.equal(master.dateForStage('S7_SPRING_REG'), '2017-01-19');
  assert.equal(master.dateForStage('S7_MSI'), '2017-05-10');
  assert.equal(master.dateForStage('S7_SUMMER_REG'), '2017-06-08');
  assert.equal(master.dateForStage('S7_WORLDS'), '2017-09-23');
  const s7Res = master.resolve('2017-08-23');
  const s7Html = tab.render(s7Res.stage, buildStageChampionPool(champions, s7Res.stage), {}, '2017-08-23');
  assert.match(s7Html, /2017-08-23 上线 \/ 2017-11-05 解禁/);
  assert.match(s7Html, /🆕奥恩/);
  assert.match(s7Html, /奥恩/);

  // 验证 S8 与 S9 精确日期标注及英雄上线/重做/禁用标签页内容
  assert.equal(master.dateForStage('S8_SPRING_REG'), '2018-01-15');
  assert.equal(master.dateForStage('S8_MSI'), '2018-05-11');
  assert.equal(master.dateForStage('S8_SUMMER_REG'), '2018-06-11');
  assert.equal(master.dateForStage('S8_WORLDS'), '2018-10-01');
  assert.equal(master.dateForStage('S9_SPRING_REG'), '2019-01-14');
  assert.equal(master.dateForStage('S9_MSI'), '2019-05-10');
  assert.equal(master.dateForStage('S9_SUMMER_REG'), '2019-06-01');
  assert.equal(master.dateForStage('S9_WORLDS'), '2019-10-02');
  const s8Res = master.resolve('2018-03-07');
  const s8Html = tab.render(s8Res.stage, buildStageChampionPool(champions, s8Res.stage), {}, '2018-03-07');
  assert.match(s8Html, /🆕卡莎/);
  const s9Res = master.resolve('2019-06-28');
  const s9Html = tab.render(s9Res.stage, buildStageChampionPool(champions, s9Res.stage), {}, '2019-06-28');
  assert.match(s9Html, /奇亚娜/);
});


test('重要比赛按赛事分类配色，生涯模式主角所在队伍比赛标注星号', () => {
  const history = load('tournament_history');
  const schedule = load('lpl_schedule');
  const tab = new CalendarTab({ timelineStages: timeline, worldbookPresets: presets, history, lplSchedule: schedule });
  const master = createCalendarMaster(timeline, presets, config, champions);
  const res = master.resolve('2016-04-23');
  const pool = buildStageChampionPool(champions, res.stage);
  const career = { enabled: true, teamTag: 'RNG', protagonistIgn: 'LinChen', startedAtDate: '2016-01-14' };
  const html = tab.render(res.stage, pool, {}, '2016-04-23', {}, {}, career);
  assert.match(html, /is-cat-worlds/);
  assert.match(html, /is-cat-msi/);
  assert.match(html, /is-cat-regional/);
  assert.match(html, /is-cat-po/);
  assert.match(html, /★ 主角出战/);
  assert.match(html, /★ 主角战队赛程/);
  assert.match(html, /mc-syscal-star/);
});
