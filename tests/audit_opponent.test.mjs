import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createBPBoardState, ROLES } from '../engine/bp_board_state.js';
import { fetchOnlineModels, requestOpponentMove, requestOpponentFinalSwap, resolveChampionIdentifier } from '../engine/opponent_ai_client.js';
import { requestSessionDecision } from '../engine/session_opponent.js';
import { getStageSignatures, getStageWorldbook } from '../engine/stage_team_profile.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const champions = load('champions');
const timeline = load('timeline_meta');
const config = { mode: 'openai_compat', baseUrl: 'https://example.invalid' };
const tavernConfig = { mode: 'sillytavern' };
const json = (data) => ({ ok: true, json: async () => data });
const textCompletion = (content) => json({ choices: [{ message: { content } }] });
const blocked = /Kaisa|Rumble|Xayah|Rakan|卡莎|兰博|霞洛/u;
const available = ['Jayce', 'LeeSin', 'Ahri', 'Ashe', 'Thresh'];
const bannedProfile = Object.freeze(['Xayah', 'LeeSin', 'Rumble', 'Kaisa', 'missing']);
const makeTeam = (tag) => ({
  team_tag: tag, team_name: `队伍 ${tag}`, coach_name: `教练 ${tag}`,
  worldbook_entry: `${tag} 原本会先拿 Kaisa、卡莎和霞洛，再以 Rumble（兰博）换 LeeSin。`,
  players: Object.fromEntries(ROLES.map((role) => [role, { ign: `${tag}_${role}`, ovr: 90, signatures: [...bannedProfile] }])),
});
const makeStagePool = (id = 'S7_SPRING_REG') => buildStageChampionPool(champions, {
  ...timeline.find((stage) => stage.id === id),
  event_disabled: ['Rumble'],
  observed_nuclear_bans: ['Jayce'],
  tiers: { Top: { T0: ['Maokai', 'Poppy', 'Jayce'], T1: ['Kennen'] } },
});
const makeBoard = ({ swapping = false } = {}) => {
  const board = createBPBoardState({ stagePool: makeStagePool(), blueTeam: makeTeam('蓝'), redTeam: makeTeam('红'), userSide: 'RED' });
  if (swapping) {
    board.phase = 'SWAP';
    board.slots.BLUE.forEach((slot, index) => { slot.lockedChampId = available[index]; });
    const other = ['Poppy', 'Elise', 'Syndra', 'Caitlyn', 'Braum'];
    board.slots.RED.forEach((slot, index) => { slot.lockedChampId = other[index]; });
  }
  return board;
};
const withTavern = (context, generateRaw) => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { SillyTavern: { getContext: () => ({ generateRaw }) } } });
  context.after(() => prior ? Object.defineProperty(globalThis, 'window', prior) : delete globalThis.window);
};
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

// Node timer mocks advance the 45s deadline without waiting in real time.
function enableTimers(context) {
  try { context.mock.timers.enable({ apis: ['setTimeout'] }); }
  catch (err) { if (err?.code === 'ERR_INVALID_ARG_TYPE') context.mock.timers.enable(['setTimeout']); else throw err; }
}

test('赛段招牌仅允许字典中的可用 ID，不修改档案', () => {
  const pool = makeStagePool();
  assert.equal(pool.byId.Xayah.status, 'NOT_RELEASED');
  assert.equal(pool.byId.Rumble.status, 'EVENT_DISABLED');
  assert.deepEqual(getStageSignatures(pool, bannedProfile), ['LeeSin']);
  assert.deepEqual(getStageSignatures(pool, 'LeeSin'), []);
  assert.deepEqual(getStageSignatures(pool, ['constructor', '__proto__', 'leesin']), []);
  assert.deepEqual(bannedProfile, ['Xayah', 'LeeSin', 'Rumble', 'Kaisa', 'missing']);
});

test('正文遮蔽端点识别中文常用别名和英文完整词，不误删玩家 ID 或普通词片段', () => {
  const pool = makeStagePool('S6_SPRING_REG');
  const entry = '晚霞、洛杉矶、洛可可、龙王庙、龙王鲸、RumbleKing、Kaisa_Top、猫咪。先拿龙王推线、Aurelion Sol、Kai’Sa、卡莎、兰博、霞洛；洛开团，（霞）。';
  const filtered = getStageWorldbook(pool, entry);
  assert.ok(filtered.startsWith('晚霞、洛杉矶、洛可可、龙王庙、龙王鲸、RumbleKing、Kaisa_Top、猫咪。'));
  const cleanedNotes = filtered.split('。')[1];
  assert.equal((cleanedNotes.match(/本赛段不可用英雄/g) ?? []).length, 8);
  assert.doesNotMatch(cleanedNotes, /龙王|Aurelion Sol|Kai’Sa|卡莎|兰博|霞洛|洛开团|（霞）/u);
  assert.equal(getStageWorldbook(pool, ''), '');
  assert.match(getStageWorldbook(makeStagePool('S9_WORLDS'), '霞洛与卡莎'), /霞洛与卡莎/u);
  assert.equal(getStageWorldbook({ byId: {
    One: { status: 'NOT_RELEASED', aliases: ['同名'] }, Two: { status: 'AVAILABLE', aliases: ['同名'] },
  } }, '同名不删'), '同名不删');
});

test('模型可以抄写中英文括号、冒号后缀，未知词及原型属性不解析', () => {
  const pool = makeStagePool();
  for (const token of ['LeeSin(盲僧:T0)', 'lee sin（盲僧：T0+）', 'LeeSin : 盲僧', '盲僧（T0）', 'LeeSin(盲僧)（T0）']) {
    assert.equal(resolveChampionIdentifier(token, pool), 'LeeSin', token);
  }
  assert.equal(resolveChampionIdentifier('Rumble:兰博', pool), 'Rumble', 'exact ID is recognized and still subject to board checks');
  for (const token of ['constructor', '__proto__', '不认识:盲僧', ['LeeSin']]) assert.equal(resolveChampionIdentifier(token, pool), null);
});

test('线上 BP 提示同时过滤双方并保持 T0+、T0、T1 排序；支持后缀回复', async (context) => {
  const mock = context.mock.method(globalThis, 'fetch', async (_, options) => {
    assert.ok(options.signal instanceof AbortSignal);
    const { messages: [, { content }] } = JSON.parse(options.body);
    assert.doesNotMatch(content, blocked);
    assert.match(content, /己方五人招牌速查：.*\[LeeSin\]/u);
    assert.match(content, /敌方五人招牌速查：.*\[LeeSin\]/u);
    assert.match(content, /上单: Jayce\([^\n]*:T0\+\), Maokai\([^\n]*:T0\), Poppy\([^\n]*:T0\), Kennen\([^\n]*:T1\)/u);
    return textCompletion('{"championIds":["LeeSin(盲僧:T0)"]}');
  });
  const result = await requestOpponentMove(makeBoard(), config);
  assert.deepEqual(result.championIds, ['LeeSin']);
  assert.equal(mock.mock.callCount(), 1);
});

test('SillyTavern 通过对象签名调用且普通上游错误不重发', async (context) => {
  const network = new Error('上游错误');
  let calls = 0;
  withTavern(context, async (...args) => {
    calls++;
    assert.equal(args.length, 1);
    assert.deepEqual(Object.keys(args[0]).sort(), ['prompt', 'systemPrompt']);
    assert.match(args[0].systemPrompt, /主教练/u);
    assert.match(args[0].prompt, /当前轮到你落子/u);
    throw network;
  });
  await assert.rejects(requestOpponentMove(makeBoard(), tavernConfig), (err) => err === network);
  assert.equal(calls, 1);
});

test('转入终局的有效模型结果仍按原五英雄排列，提示过滤赛段正文和签名', async (context) => {
  const roleMap = Object.fromEntries(ROLES.map((role, i) => [role, available[i]]));
  withTavern(context, async ({ prompt, systemPrompt }) => {
    assert.match(systemPrompt, /分路交换落位/u);
    assert.match(prompt, /你方世界书/u);
    assert.match(prompt, /敌方世界书/u);
    assert.match(prompt, /招牌:LeeSin/u);
    assert.doesNotMatch(prompt, blocked);
    return JSON.stringify({ roleMap, swapExplanation: '有效模型分路。' });
  });
  const actual = await requestOpponentFinalSwap(makeBoard({ swapping: true }), tavernConfig);
  assert.deepEqual(actual, { roleMap, swapExplanation: '有效模型分路。' });
});

test('显式取消的 reason 透传，未发请求的情况下不会启动三个接口', async (context) => {
  const network = context.mock.method(globalThis, 'fetch', () => assert.fail('pre-abort sent request'));
  const controller = new AbortController();
  const reason = new Error('用户撤销');
  controller.abort(reason);
  const options = { signal: controller.signal };
  const check = (promise) => assert.rejects(promise, (err) => err === reason);
  await check(fetchOnlineModels(config, options));
  await check(requestOpponentMove(makeBoard(), config, options));
  await check(requestOpponentFinalSwap(makeBoard({ swapping: true }), config, options));
  assert.equal(network.mock.callCount(), 0);
});

test('模型列表 45s 预算覆盖迟迟未结束的 response.json()', async (context) => {
  enableTimers(context);
  const entered = deferred();
  const body = deferred();
  let fetchSignal;
  context.mock.method(globalThis, 'fetch', async (_, { signal }) => {
    fetchSignal = signal;
    return { ok: true, json: () => { entered.resolve(); return body.promise; } };
  });
  const result = fetchOnlineModels(config);
  const rejection = assert.rejects(result, { name: 'TimeoutError' });
  await entered.promise;
  context.mock.timers.tick(44_999);
  assert.equal(fetchSignal.aborted, false);
  context.mock.timers.tick(1);
  await rejection;
  assert.equal(fetchSignal.reason.name, 'TimeoutError');
  body.resolve({ data: [{ id: 'too-late' }] });
});

test('线上两次格式校验请求共享同一个 45s 总预算', async (context) => {
  enableTimers(context);
  const first = deferred();
  const firstStarted = deferred();
  const second = deferred();
  const secondStarted = deferred();
  const signals = [];
  const fetchMock = context.mock.method(globalThis, 'fetch', async (_, options) => {
    signals.push(options.signal);
    if (signals.length === 1) { firstStarted.resolve(); return first.promise; }
    secondStarted.resolve();
    return second.promise;
  });
  const pending = requestOpponentMove(makeBoard(), config);
  const rejection = assert.rejects(pending, { name: 'TimeoutError' });
  await firstStarted.promise;
  context.mock.timers.tick(30_000);
  // A forbidden hero is invalid output, warrants one format retry (not a network retry).
  first.resolve(textCompletion('{"championIds":["Rumble:兰博"]}'));
  await secondStarted.promise;
  assert.equal(signals[0], signals[1]);
  context.mock.timers.tick(15_000);
  await rejection;
  assert.equal(fetchMock.mock.callCount(), 2);
  second.resolve(textCompletion('{"championIds":["LeeSin"]}'));
});

test('SillyTavern 挂起终局可主动取消，不兜底也不重发迟到回复', async (context) => {
  const entered = deferred();
  const upstream = deferred();
  let calls = 0;
  withTavern(context, () => { calls++; entered.resolve(); return upstream.promise; });
  const controller = new AbortController();
  const pending = requestOpponentFinalSwap(makeBoard({ swapping: true }), tavernConfig, { signal: controller.signal });
  const reason = new DOMException('用户取消', 'AbortError');
  const rejection = assert.rejects(pending, (err) => err === reason);
  await entered.promise;
  controller.abort(reason);
  await rejection;
  upstream.reject(new Error('上游迟到拒绝')); // race keeps the detached rejection handled.
  await Promise.resolve();
  assert.equal(calls, 1);
});

test('终局没被主动取消时，对内部超时仍返回合法本地落位', async (context) => {
  enableTimers(context);
  const entered = deferred();
  const upstream = deferred();
  withTavern(context, () => { entered.resolve(); return upstream.promise; });
  const pending = requestOpponentFinalSwap(makeBoard({ swapping: true }), tavernConfig);
  await entered.promise;
  context.mock.timers.tick(45_000);
  const actual = await pending;
  assert.deepEqual(new Set(Object.values(actual.roleMap)), new Set(available));
  assert.match(actual.swapExplanation, /完成最后/u);
  upstream.resolve('too late');
});

test('回合桥的 BP 和终局均发送过滤后的双方资料，法定英雄不串台', async (context) => {
  const variants = [{ swapping: false, kind: 'move', ids: ['LeeSin'] }, { swapping: true, kind: 'swap', ids: available }];
  const mock = context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/__miccheck/bridge/turn');
    const { kind, context: payload, legalIds } = JSON.parse(options.body);
    for (const side of [payload.opponent, payload.player]) {
      assert.doesNotMatch(side.worldbook, blocked);
      for (const player of Object.values(side.players)) assert.deepEqual(player.signatures, ['LeeSin']);
    }
    assert.ok(!legalIds.some((id) => blocked.test(id)));
    return json({ championIds: variants.find((variant) => variant.kind === kind).ids, coachReasoning: '回桥结果' });
  });
  for (const variant of variants) {
    const result = await requestSessionDecision(makeBoard(variant));
    assert.deepEqual(result.championIds, variant.ids);
  }
  assert.equal(mock.mock.callCount(), 2);
});
