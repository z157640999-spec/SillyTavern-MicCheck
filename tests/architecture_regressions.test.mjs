import assert from 'node:assert/strict';
import test from 'node:test';
import { createBPBoardState, ROLES } from '../engine/bp_board_state.js';
import { DraftDirector } from '../engine/draft_director.js';
import { AppShell } from '../ui/app_shell.js';
import { createCustomProtagonist } from '../engine/roster_manager.js';

const stage = { id: 'S7_WORLDS', season: 'S7', patch: '7.18', draft_rule: '10ban', event_disabled: [] };
const team = { players: Object.fromEntries(ROLES.map((role) => [role, { ign: role, signatures: [] }])) };

function worldsFixture(t) {
  const draw = {};
  const groupRows = [];
  for (const group of ['A', 'B', 'C', 'D']) {
    draw[group] = [0, 1, 2, 3].map((slot) => `Draw${group}${slot}`);
    for (const [pair, groupSlots] of [[0, [0, 1]], [1, [2, 3]]]) {
      const id = `W_G${group}_0${pair + 1}`;
      groupRows.push({ id, stageId: stage.id, bracketRef: { stageId: stage.id, matchId: id }, date: '2017-10-02',
        category: 'WORLDS', group, groupSlots, blue: `Old${group}${pair}Blue`, red: `Old${group}${pair}Red` });
    }
  }
  const quarter = { id: 'WORLDS_QF1', stageId: stage.id, bracketRef: { stageId: stage.id, matchId: 'WORLDS_QF1' },
    date: '2017-10-22', blue: 'OldQuarterBlue', red: 'OldQuarterRed' };
  const schedule = [...groupRows, quarter];
  const get = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const records = new Map();
  const campaignKey = 'st_miccheck_v3_config';
  const storage = { blocked: false };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => {
      if (storage.blocked) throw new DOMException('Out of storage', 'QuotaExceededError');
      records.set(key, value);
    },
  } });
  t.after(() => get ? Object.defineProperty(globalThis, 'localStorage', get) : delete globalThis.localStorage);
  const start = (withHistory = true, withSchedule = true) => new AppShell({
    championsDict: {}, timelineStages: [stage],
    worldbookPresets: ['Home', 'Away'].map((name) => ({ ...team, preset_id: name, team_tag: name, season: 'S7' })),
    lplSchedule: withSchedule ? schedule : null, tournamentHistory: withHistory ? {} : null, mountRoot: {},
  });
  const saveAsLegacy = () => {
    const saved = JSON.parse(records.get(campaignKey));
    delete saved.calendarWorldsDecisions;
    records.set(campaignKey, JSON.stringify(saved));
  };
  return { draw, groupRows, quarter, start, saveAsLegacy, schedule, storage };
}

function calendarAction(app, action) {
  const tab = app.tabs.calendar;
  tab.renderedStage = stage;
  const button = Object.assign(new EventTarget(), { dataset: { calAction: action } });
  tab.bind({ querySelector: () => null, querySelectorAll: (selector) => selector === '[data-cal-action]' ? [button] : [] }, {
    onRefresh: ({ persist = true } = {}) => { if (persist) app.persist(); },
    onSetWorldsGroups: (stageId, draw) => app.setCalendarWorldsGroups(stageId, draw),
    onSetBracketBoard: (stageId, board) => app.setCalendarBracket(stageId, board),
  });
  button.dispatchEvent(new Event('click'));
}

function settle(app, id, score = '1:0') {
  const match = app.calendarMatch(id);
  assert.ok(app.recordMatchResult(match, { winner: match.blue, score }));
  return match.blue;
}

for (const legacy of [false, true]) {
  test(`自定义世界赛小组、八强和赛果可跨实例恢复${legacy ? '（旧版存档）' : ''}`, (t) => {
    const { draw, groupRows, quarter, start, saveAsLegacy } = worldsFixture(t);
    // No real browser confirmation or model call is involved in this round trip.
    const app = start();
    const draft = app.tabs.calendar.getDraft(stage);
    draft.worldMain = { groups: draw };
    calendarAction(app, 'apply-worlds-groups');
    for (const row of groupRows) settle(app, row.id);
    calendarAction(app, 'confirm-worlds-ko');
    assert.equal(draft.knockoutConfirmed, true);
    const quarterWinner = settle(app, quarter.id, '3:0');
    assert.notEqual(quarterWinner, quarter.blue);
    const previousResults = structuredClone(app.config.matchResults);
    if (legacy) saveAsLegacy();

    // Even a save while history is unavailable must leave decisions and results intact.
    const partial = start(false);
    partial.persist();
    assert.equal(partial.calendarMatch(groupRows[0].id).blue, draw.A[0]);
    assert.deepEqual(partial.config.matchResults, previousResults);
    const loaded = start();
    assert.deepEqual(loaded.config.calendarWorldsDecisions[stage.id].appliedGroups, draw);
    assert.equal(loaded.tabs.calendar.getDraft(stage).knockoutConfirmed, true);
    assert.equal(loaded.calendarMatch(quarter.id).blue, quarterWinner);
    assert.deepEqual(loaded.config.matchResults, previousResults);

    // An intentional group change still invalidates results for the old pairing and bracket.
    calendarAction(loaded, 'reset-worlds-groups');
    const restored = start();
    assert.equal(restored.config.calendarWorldsDecisions[stage.id].forceHistoricalGroups, true);
    assert.equal(restored.calendarMatch(groupRows[0].id).blue, groupRows[0].blue);
    assert.equal(restored.tabs.calendar.getDraft(stage).knockoutConfirmed, false);
    assert.equal(restored.config.matchResults[groupRows[0].id], undefined);
  });
}

test('生涯小组赛结算后，应用新分组或恢复历史都不能改动已有赛果', (t) => {
  const { draw, groupRows, start } = worldsFixture(t);
  const app = start();
  assert.equal(app.setDate('2017-10-02'), true);
  app.config.careerMode = { enabled: true, startedAtDate: '2017-10-02', teamTag: 'Home' };
  const draft = app.tabs.calendar.getDraft(stage);
  draft.worldMain = { groups: draw };
  calendarAction(app, 'apply-worlds-groups');
  assert.deepEqual(draft.appliedGroups, draw, '尚未结算的小组赛可写入分组');
  for (const row of groupRows) settle(app, row.id);
  calendarAction(app, 'reset-worlds-groups');
  assert.match(draft.errors['worlds-groups'], /已有小组赛结算/);
  assert.equal(app.setDate('2017-10-03'), true);
  const state = structuredClone(app.config);
  draft.worldMain = { groups: { ...draw, A: draw.A.slice().reverse() } };
  for (const action of ['reset-worlds-groups', 'apply-worlds-groups']) {
    calendarAction(app, action);
    assert.match(draft.errors['worlds-groups'], /不能更改/);
    assert.deepEqual(app.config, state);
    assert.deepEqual(draft.appliedGroups, draw);
  }
  assert.deepEqual(start().config.matchResults, state.matchResults);
  assert.equal(start().calendarMatch(groupRows[0].id).blue, draw.A[0]);
});

test('生涯赛程未就绪时不推进日期或注入主角，载入后恢复关键赛程校验', (t) => {
  const { groupRows, schedule, start } = worldsFixture(t);
  const app = start(true, false);
  const state = structuredClone(app.config);
  assert.throws(() => createCustomProtagonist({ saved: app.config, schedule: app.careerSchedule }), /赛程数据尚未就绪/);
  assert.deepEqual(app.config, state);
  app.config.careerMode = { enabled: true, startedAtDate: app.config.currentDate, teamTag: 'Home' };
  assert.equal(app.setDate('2017-10-03'), false);
  assert.match(app.notice, /赛程数据尚未就绪/);
  app.openPreMatch(groupRows[0]);
  assert.match(app.notice, /赛程数据尚未就绪/);
  assert.equal(app.preMatch, null);
  app.tabs.calendar.lplSchedule = schedule;
  assert.equal(app.setDate('2017-10-03'), false);
  assert.match(app.notice, /禁止跳过未结算/);
  assert.equal(app.config.currentDate, state.currentDate);
  app.tabs.calendar.lplSchedule = [];
  assert.equal(app.setDate('2017-10-03'), true, '已加载的空赛程不同于未加载');
});

test('旧页面只改普通设置不覆盖生涯，旧页面写赛果收到冲突', (t) => {
  const { groupRows, start } = worldsFixture(t);
  const current = start(), stale = start();
  settle(current, groupRows[0].id);
  stale.pure.onSettingsChange({ mobileBpMode: true });
  const reopened = start();
  assert.equal(reopened.config.mobileBpMode, true);
  assert.ok(reopened.config.matchResults[groupRows[0].id]);
  const match = stale.calendarMatch(groupRows[1].id);
  const receipt = stale.pure.onSeriesComplete({ matchId: match.id, teams: { A: { team_tag: match.blue }, B: { team_tag: match.red } }, winnerTag: match.blue });
  assert.equal(receipt.status, 'conflict');
  assert.match(stale.saveWarning, /另一页面/);
  assert.equal(start().config.matchResults[match.id], undefined);
});

test('日历回执区分持久化成功、对阵拒绝、历史拒绝和保存失败', (t) => {
  const { storage, groupRows, start } = worldsFixture(t);
  const app = start();
  const [first, second] = groupRows;
  const seriesFor = ({ id, blue, red }) => ({ matchId: id, teams: { A: { team_tag: blue }, B: { team_tag: red } }, winnerTag: blue, finalScore: '1:0' });
  assert.equal(app.pure.onSeriesComplete(seriesFor(first)).status, 'committed');
  assert.ok(start().config.matchResults[first.id]);
  assert.equal(app.pure.onSeriesComplete(seriesFor({ ...first, blue: 'StaleTeam' })).status, 'rejected');
  app.config.careerMode = { enabled: true, startedAtDate: '2017-10-01', teamTag: 'Home' };
  assert.equal(app.setDate('2017-10-02'), true);
  app.config.matchResults[first.id].locked = true;
  const locked = app.pure.onSeriesComplete(seriesFor(first));
  assert.equal(locked.status, 'rejected');
  assert.match(locked.message, /历史赛果已锁定/);
  storage.blocked = true;
  const failed = app.pure.onSeriesComplete(seriesFor(second));
  assert.equal(failed.status, 'unsaved');
  assert.match(failed.message, /未能保存/);
  assert.match(app.saveWarning, /刷新可能丢失/);
  assert.equal(start().config.matchResults[second.id], undefined);
});

test('双 AI 单步请求在途时点继续，当前落子后自动请求下一手', async (t) => {
  const available = ['Alpha', 'Beta'].map((id) => ({ id, name_cn: id, status: 'AVAILABLE', roles: ['Top'] }));
  const stagePool = {
    stage, available, byId: Object.fromEntries(available.map((hero) => [hero.id, hero])),
    draftTurns: [
      { side: 'BLUE', type: 'BAN', slots: ['B_BAN_1'], label: 'first' },
      { side: 'RED', type: 'BAN', slots: ['R_BAN_1'], label: 'second' },
    ],
  };
  const board = createBPBoardState({ stagePool, blueTeam: team, redTeam: team, controllers: { BLUE: 'OPENAI_A', RED: 'OPENAI_A' } });
  const started = Promise.withResolvers();
  const reply = Promise.withResolvers();
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async (_url, { signal }) => {
    if (++requests === 1) {
      started.resolve();
      return reply.promise;
    }
    return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  });
  const director = new DraftDirector({ board, channels: { A: { baseUrl: 'https://example.invalid/v1', model: 'mock' } } });
  try {
    const singleStep = director.step();
    assert.equal(await Promise.race([started.promise.then(() => true), singleStep.then(() => false)]), true, director.error);
    await director.play();
    reply.resolve(new Response(JSON.stringify({ choices: [{ message: { content: '{"championIds":["Alpha"]}' } }] })));
    assert.equal(await singleStep, true);
    await new Promise(setImmediate);
    assert.equal(board.turnCursor, 1);
    assert.equal(requests, 2);
    assert.equal(director.paused, false);
    assert.equal(director.busy, true);
  } finally {
    director.dispose();
  }
});
