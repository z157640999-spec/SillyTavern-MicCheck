import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { LoLClientBPApp } from '../ui/bp_client_app.js';
import { commitTurnAction, getCurrentTurn, isChampionSelectable } from '../engine/bp_board_state.js';

const data = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const inputs = {
  championsDict: data('champions'), timelineStages: data('timeline_meta'), worldbookPresets: data('worldbook_presets'),
  mountRoot: {},
};
const makeApp = (available = true) => {
  const app = new LoLClientBPApp({ ...inputs, sessionOpponentAvailable: available, startSessionOpponent: true });
  app.overlayEl = { classList: { contains: () => false } };
  app.render = () => {};
  return app;
};
const json = (value) => ({ ok: true, json: async () => value });

test('本机模式只在启用的预览出现，不影响原酒馆入口', () => {
  const original = makeApp(false);
  original.openSetup();
  assert.notEqual(original.config.api.mode, 'session_bridge');
  assert.doesNotMatch(original.renderSubmodal(), /value="session_bridge"/);
  const preview = makeApp();
  preview.openSetup();
  assert.equal(preview.config.api.mode, 'session_bridge');
  assert.match(preview.renderSubmodal(), /大肥龙对手/);
});

test('浏览器请求仅携带棋谱，回手经棋盘验证后锁进正确的对手禁位', async (context) => {
  const app = makeApp();
  const key = 'api-key-must-not-be-sent';
  app.config.api.apiKey = key;
  const mock = context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/__miccheck/bridge/turn');
    assert.equal(options.headers['X-MicCheck-Bridge'], '1');
    assert.ok(!options.body.includes(key));
    const req = JSON.parse(options.body);
    assert.equal(req.kind, 'move');
    assert.deepEqual([req.turn.side, req.turn.type, req.turn.count], ['BLUE', 'BAN', 1]);
    assert.equal(req.context.player.tag, 'RNG');
    assert.ok(req.context.opponent.worldbook.includes('kkOma'));
    assert.ok(!req.legalIds.includes('Kaisa'));
    return json({ championIds: ['JarvanIV'], coachReasoning: '第一禁针对开团。' });
  });
  await app.maybeRunOpponentTurn();
  assert.equal(mock.mock.callCount(), 1);
  assert.deepEqual(app.board.history[0].championIds, ['JarvanIV']);
  assert.equal(app.board.bans.BLUE[0], 'JarvanIV');
  assert.equal(app.board.history[0].hiddenCoachReasoning, '第一禁针对开团。');
  assert.equal(getCurrentTurn(app.board).side, 'RED');
});

test('跳过等待会撤掉挂起回合，迟到结果不会重复落子', async (context) => {
  const app = makeApp();
  let finish;
  let signal;
  context.mock.method(globalThis, 'fetch', (_, request) => {
    signal = request.signal;
    return new Promise((resolve) => { finish = resolve; });
  });
  const pending = app.maybeRunOpponentTurn();
  assert.ok(signal && !signal.aborted);
  app.executeEmergencyFallbackTurn();
  assert.equal(signal.aborted, true);
  finish(json({ championIds: ['JarvanIV'], coachReasoning: '迟到回手' }));
  await pending;
  assert.equal(app.board.history.length, 1);
  assert.match(app.board.history[0].hiddenCoachReasoning, /本机策略代为落子/);
});

test('桥接终局回手将合法五人顺序写进对手分路', async (context) => {
  const app = makeApp();
  for (let turn; (turn = getCurrentTurn(app.board)); ) {
    const options = app.board.stagePool.available.filter((champ) => isChampionSelectable(app.board, champ.id));
    commitTurnAction(app.board, { championIds: options.slice(0, turn.slots.length).map((champ) => champ.id) });
  }
  const before = app.board.slots.BLUE.map((slot) => slot.lockedChampId);
  context.mock.method(globalThis, 'fetch', async (_, options) => {
    const req = JSON.parse(options.body);
    assert.equal(req.kind, 'swap');
    assert.deepEqual(req.legalIds, before);
    return json({ championIds: [...before].reverse(), coachReasoning: '终局摇摆。' });
  });
  await app.runOpponentSwapResolution(app.matchEpoch);
  assert.deepEqual(app.board.slots.BLUE.map((slot) => slot.lockedChampId), [...before].reverse());
  assert.equal(app.board.opponentSwapNote, '终局摇摆。');
  assert.equal(app.aiBusy, false);
});
