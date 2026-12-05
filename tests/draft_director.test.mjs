import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import {
  commitTurnAction, createBPBoardState, getCurrentTurn, isChampionSelectable, isSpectatorCricketMode,
} from '../engine/bp_board_state.js';
import { DraftDirector } from '../engine/draft_director.js';
import { buildTavernBPDirective } from '../engine/directive_builder.js';

const data = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const champions = data('champions');
const stages = data('timeline_meta');
const presets = data('worldbook_presets');
const stage = (id) => stages.find((item) => item.id === id);
const team = (id) => presets.find((item) => item.preset_id === id);

function makeBoard(stageId, controllers, ids = ['S8_IG', 'S8_KT']) {
  return createBPBoardState({
    stagePool: buildStageChampionPool(champions, stage(stageId)),
    blueTeam: team(ids[0]), redTeam: team(ids[1]), controllers,
    povConfig: { enabled: false, side: 'BLUE', role: 'Mid' },
  });
}

async function runToEnd(director) {
  let guard = 0;
  while (await director.step()) {
    if (++guard > 40) throw new Error('draft did not terminate');
  }
  return guard;
}

test('双 AI 斗蛐蛐在 6Ban 与 10Ban 都能走完两侧分路并终局', async () => {
  for (const [stageId, moves] of [['S6_WORLDS', 12], ['S9_WORLDS', 17]]) {
    const board = makeBoard(stageId, { BLUE: 'LOCAL_SMART', RED: 'LOCAL_SMART' });
    const director = new DraftDirector({ board, pace: 0 });
    assert.equal(isSpectatorCricketMode(board), true);
    const steps = await runToEnd(director);
    assert.equal(steps, moves + 1, `${stageId}: 每一步禁选加一次终局换位`);
    assert.equal(board.history.length, moves);
    assert.equal(board.phase, 'COMPLETE');
    assert.deepEqual(board.swapResolved, { BLUE: true, RED: true });
    assert.ok(board.swapNotes.BLUE && board.swapNotes.RED);
    const directive = buildTavernBPDirective(board, { viewMode: 'COMMENTARY' });
    assert.match(directive, /赛事解说全知视角/);
    assert.match(directive, /最后 20 秒分路落位揭秘/);
    assert.doesNotMatch(directive, /undefined/);
  }
});

test('轮到玩家时导演不代下，玩家落子后自动轮到 AI', async () => {
  const board = makeBoard('S8_WORLDS', { BLUE: 'HUMAN', RED: 'LOCAL_SMART' });
  const director = new DraftDirector({ board, pace: 0 });
  assert.equal(getCurrentTurn(board).side, 'BLUE');
  assert.equal(await director.step(), false);
  assert.equal(board.history.length, 0);
  commitTurnAction(board, { championIds: ['Camille'], publicNote: '先抢摇摆位' });
  director.paused = false;
  await director.advance();
  assert.equal(board.history.length, 2);
  assert.equal(board.history[1].side, 'RED');
});

test('蓝方 AI 提示词不含红方隐藏算计，红方只看到公开禁选', async (context) => {
  const board = makeBoard('S8_WORLDS', { BLUE: 'OPENAI_A', RED: 'OPENAI_A' });
  commitTurnAction(board, { championIds: ['Camille'], hiddenCoachReasoning: '蓝方绝密伏笔' });
  const bodies = [];
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    const body = JSON.parse(options.body);
    bodies.push(body.messages.map((m) => m.content).join('\n'));
    const legal = [...board.stagePool.available].filter((c) => isChampionSelectable(board, c.id)).slice(0, 1).map((c) => c.id);
    return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ championIds: legal, coachReasoning: '红方反击' }) } }] }) };
  });
  const director = new DraftDirector({ board, channels: { A: { baseUrl: 'https://example.invalid/v1', apiKey: 'k', model: 'm' } }, pace: 0 });
  assert.equal(await director.step(), true);
  assert.equal(board.history[1].side, 'RED');
  assert.equal(bodies.length, 1);
  assert.match(bodies[0], /Camille/, '公开禁选可见');
  assert.doesNotMatch(bodies[0], /蓝方绝密伏笔/, '红方提示词不得包含蓝方隐藏算计');
  assert.equal(director.error, '');
});

test('暂停会取消在途请求且迟到的落子不会写入棋盘', async (context) => {
  const board = makeBoard('S8_WORLDS', { BLUE: 'OPENAI_A', RED: 'LOCAL_SMART' });
  let release;
  context.mock.method(globalThis, 'fetch', (url, options) => new Promise((resolve, reject) => {
    release = resolve;
    options.signal?.addEventListener('abort', () => reject(options.signal.reason), { once: true });
  }));
  const director = new DraftDirector({ board, channels: { A: { baseUrl: 'https://example.invalid/v1', apiKey: 'k', model: 'm' } }, pace: 0 });
  const playing = director.play();
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(director.busy, true);
  director.pause();
  assert.equal(await playing, false);
  assert.equal(director.busy, false);
  assert.equal(board.history.length, 0);
  assert.equal(director.error, '');
  release?.({ ok: true, json: async () => ({ choices: [{ message: { content: '{"championIds":["Camille"]}' } }] }) });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(board.history.length, 0, '迟到结果必须被丢弃');
});

test('单步在暂停状态下只推进一手，失败后可用本机策略回退', async (context) => {
  const board = makeBoard('S8_WORLDS', { BLUE: 'OPENAI_A', RED: 'LOCAL_SMART' });
  context.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 500, text: async () => 'down' }));
  const director = new DraftDirector({ board, channels: { A: { baseUrl: 'https://example.invalid/v1', apiKey: 'k', model: 'm' } }, pace: 0 });
  assert.equal(await director.step(), false);
  assert.equal(director.paused, true);
  assert.match(director.error, /HTTP 500/);
  assert.equal(await director.step({ useLocal: true }), true);
  assert.equal(board.history.length, 1);
  assert.match(board.history[0].hiddenCoachReasoning, /本机策略代为落子/);
});
