import assert from 'node:assert/strict';
import test from 'node:test';
import { createBPBoardState, ROLES } from '../engine/bp_board_state.js';
import { DraftDirector } from '../engine/draft_director.js';
import { AppShell } from '../ui/app_shell.js';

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
        group, groupSlots, blue: `Old${group}${pair}Blue`, red: `Old${group}${pair}Red` });
    }
  }
  const quarter = { id: 'WORLDS_QF1', stageId: stage.id, bracketRef: { stageId: stage.id, matchId: 'WORLDS_QF1' },
    date: '2017-10-22', blue: 'OldQuarterBlue', red: 'OldQuarterRed' };
  const schedule = [...groupRows, quarter];
  const get = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let json;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => key === 'st_miccheck_v3_config' ? json ?? null : null,
    setItem: (key, value) => { if (key === 'st_miccheck_v3_config') json = value; },
  } });
  t.after(() => get ? Object.defineProperty(globalThis, 'localStorage', get) : delete globalThis.localStorage);
  const start = (withHistory = true) => new AppShell({
    championsDict: {}, timelineStages: [stage],
    worldbookPresets: ['Home', 'Away'].map((name) => ({ ...team, preset_id: name, team_tag: name, season: 'S7' })),
    lplSchedule: schedule, tournamentHistory: withHistory ? {} : null, mountRoot: {},
  });
  const saveAsLegacy = () => {
    const saved = JSON.parse(json);
    delete saved.calendarWorldsDecisions;
    json = JSON.stringify(saved);
  };
  return { draw, groupRows, quarter, start, saveAsLegacy };
}

function calendarAction(app, action) {
  const tab = app.tabs.calendar;
  tab.renderedStage = stage;
  const button = Object.assign(new EventTarget(), { dataset: { calAction: action } });
  tab.bind({ querySelector: () => null, querySelectorAll: (selector) => selector === '[data-cal-action]' ? [button] : [] }, {
    onRefresh: () => app.persist(),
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
