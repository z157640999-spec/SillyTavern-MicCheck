import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { AppShell } from '../ui/app_shell.js';
import { TacticalBoard } from '../ui/tactical_board.js';
import {
  buildTacticalContextSnapshot,
  buildTacticalSystemPrompt,
  requestTacticalReply,
  shouldIncludeLoadoutProtocol,
} from '../engine/tactical_board_client.js';
import { commitTurnAction } from '../engine/bp_board_state.js';

const source = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const json = (name) => JSON.parse(source(`data/${name}.json`));

const baseOptions = {
  championsDict: json('champions'),
  timelineStages: json('timeline_meta'),
  worldbookPresets: json('worldbook_presets'),
  calendarData: json('calendar_config'),
  lplSchedule: json('lpl_schedule'),
};

class MiniNode extends EventTarget {
  constructor(tag = 'div') {
    super();
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.style = {};
    this.dataset = {};
    this.attributes = new Map();
    this.classes = new Set();
    this.classList = {
      add: (...xs) => xs.forEach((x) => this.classes.add(x)),
      remove: (...xs) => xs.forEach((x) => this.classes.delete(x)),
      contains: (x) => this.classes.has(x),
    };
    this.innerHTML = '';
    this.value = '';
    this.selectors = new Map();
    this.selectorAll = new Map();
  }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.get(k) ?? null; }
  append(...nodes) {
    for (const node of nodes) {
      if (node.parentNode) node.parentNode.children = node.parentNode.children.filter((c) => c !== node);
      node.parentNode = this;
      this.children.push(node);
    }
  }
  appendChild(node) { this.append(node); return node; }
  remove() {
    if (this.parentNode) {
      this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
      this.parentNode = null;
    }
  }
  querySelector(sel) { return this.selectors.get(sel) ?? null; }
  querySelectorAll(sel) { return this.selectorAll.get(sel) ?? []; }
  getBoundingClientRect() { return { width: 120, height: 40, left: 0, top: 0 }; }
  closest() { return null; }
}

function createDomEnv(t) {
  const body = new MiniNode('body');
  const doc = Object.assign(new EventTarget(), {
    body,
    documentElement: { clientWidth: 1280, clientHeight: 720 },
    fullscreenElement: null,
    createElement: (tag) => new MiniNode(tag),
    getElementById: () => null,
  });
  const win = Object.assign(new EventTarget(), { innerWidth: 1280, innerHeight: 720 });
  const oldDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const oldWin = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map();
  Object.defineProperty(globalThis, 'document', { configurable: true, writable: true, value: doc });
  Object.defineProperty(globalThis, 'window', { configurable: true, writable: true, value: win });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
  });
  t.after(() => {
    if (oldDoc) Object.defineProperty(globalThis, 'document', oldDoc);
    else delete globalThis.document;
    if (oldWin) Object.defineProperty(globalThis, 'window', oldWin);
    else delete globalThis.window;
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else delete globalThis.localStorage;
  });
  return { body };
}

function completeTestDraft(board) {
  const poolIds = board.stagePool.available.map((champ) => champ.id);
  let cursor = 0;
  while (board.phase === 'DRAFTING') {
    const turn = board.turns[board.turnCursor];
    const picks = [];
    while (picks.length < turn.slots.length) {
      const id = poolIds[cursor++];
      if (!board.usedChampionIds.has(id)) picks.push(id);
    }
    commitTurnAction(board, { championIds: picks });
  }
  return board;
}

function setupSwapApp(t, { date = '2019-10-20', controllers = { BLUE: 'HUMAN', RED: 'HUMAN' }, finishDraft = true } = {}) {
  const { body } = createDomEnv(t);
  const app = new AppShell({ ...baseOptions, mountRoot: body });
  t.after(() => app.unmount());
  app.config.soundEnabled = false;
  app.config.controllers = controllers;
  app.config.userSide = 'BLUE';
  app.setDate(date);
  app.pure.overlayEl = new MiniNode('div');
  app.pure.start(app.config, app.stage);
  if (controllers.BLUE !== 'HUMAN' && controllers.RED !== 'HUMAN') {
    app.pure.director?.pause();
  }
  if (finishDraft) {
    completeTestDraft(app.pure.board);
    app.pure.prepSide = 'BLUE';
    app.pure.prepSlotIdx = 2;
    app.pure.render();
  }
  return { app, body };
}

test('按需下发符文协议：普通 BP 提问不携带协议与小符文全表，配装提问与追问按需携带', (t) => {
  // 1. DRAFTING 阶段：即使问符文或强制 force，也返回 false
  const { app: draftApp } = setupSwapApp(t, { date: '2019-10-20', finishDraft: false });
  const draftSnap = buildTacticalContextSnapshot(draftApp);
  assert.equal(draftSnap.bp.phase, 'DRAFTING');
  assert.equal(draftSnap.bp.loadoutActionSchema, null);
  assert.equal(shouldIncludeLoadoutProtocol({ userText: '下一手怎么打？', snapshot: draftSnap }), false);
  assert.equal(shouldIncludeLoadoutProtocol({ userText: '帮我调一下符文和碎片', snapshot: draftSnap, force: true }), false);

  const draftPrompt = buildTacticalSystemPrompt({
    contextSnapshot: draftSnap,
    includeContext: true,
    userText: '下一手 Ban 什么？',
  });
  assert.equal(draftPrompt.loadoutProtocolIncluded, false);
  assert.doesNotMatch(draftPrompt.systemPrompt, /miccheck-loadout/);
  assert.doesNotMatch(draftPrompt.systemPrompt, /PRECISION\[/);

  // 2. SWAP 阶段：普通 BP 提问不触发符文协议
  const { app: swapApp } = setupSwapApp(t, { date: '2019-10-20', finishDraft: true });
  swapApp.pure.board.slots.RED[0].loadout.keystoneId = 'ENEMY_SECRET_KEYSTONE_999';
  const swapSnap = buildTacticalContextSnapshot(swapApp);
  assert.equal(swapSnap.bp.phase, 'SWAP');
  assert.ok(swapSnap.bp.loadoutActionSchema);

  for (const bpQuestion of ['下一手怎么打？', '下一手 Ban 什么？', '双方阵容谁强？', '怎么打这波小龙团？']) {
    const res = buildTacticalSystemPrompt({
      contextSnapshot: swapSnap,
      includeContext: true,
      userText: bpQuestion,
    });
    assert.equal(res.loadoutProtocolIncluded, false, `普通提问不应触发协议：${bpQuestion}`);
    assert.doesNotMatch(res.systemPrompt, /miccheck-loadout/);
    assert.doesNotMatch(res.systemPrompt, /PRECISION\[/);
    assert.ok(!res.systemPrompt.includes('ENEMY_SECRET_KEYSTONE_999'), '绝不泄漏敌方符文');
  }

  // 3. SWAP 阶段：配装/符文提问触发紧凑符文协议
  const runeRes = buildTacticalSystemPrompt({
    contextSnapshot: swapSnap,
    includeContext: true,
    userText: '帮我调一下符文和碎片',
  });
  assert.equal(runeRes.loadoutProtocolIncluded, true);
  assert.match(runeRes.systemPrompt, /```miccheck-loadout/);
  assert.match(runeRes.systemPrompt, /PRECISION\[[^\]]+\]\|r1:[^|]+\|r2:[^|]+\|r3:/);
  assert.match(runeRes.systemPrompt, /碎片\(s1:[^|]+\|s2:[^|]+\|s3:/);
  assert.doesNotMatch(runeRes.systemPrompt, /第 1 行小符文：/);
  assert.ok(!runeRes.systemPrompt.includes('ENEMY_SECRET_KEYSTONE_999'), '符文协议模式也绝不泄漏敌方符文');

  // 4. 历史追问延续：上一轮含 miccheck-loadout，本轮说“再肉一点”“换一套”“副系改坚决”继续下发
  for (const followUp of ['再肉一点', '换一套', '副系改坚决']) {
    const ok = shouldIncludeLoadoutProtocol({
      snapshot: swapSnap,
      messages: [
        { role: 'user', text: '帮我配一套中单符文' },
        { role: 'assistant', text: '建议电刑。\n```miccheck-loadout\n{"primaryTreeId":"DOMINATION"}\n```' },
        { role: 'user', text: followUp },
      ],
    });
    assert.equal(ok, true, `配装追问应继续下发协议：${followUp}`);
  }

  // 4b. UI 已剥离代码块但保留 loadoutProposal 元数据时，追问同样延续
  assert.equal(shouldIncludeLoadoutProtocol({
    snapshot: swapSnap,
    messages: [
      { role: 'assistant', text: '已生成当前选手的配装建议，请核对后应用。', loadoutProposal: { patch: { primaryTreeId: 'RESOLVE' } } },
      { role: 'user', text: '再肉一点' },
    ],
  }), true);

  // 4c. 上一轮讨论配装，但本轮切回纯 BP 提问时，不得误触发
  assert.equal(shouldIncludeLoadoutProtocol({
    snapshot: swapSnap,
    messages: [
      { role: 'assistant', text: '```miccheck-loadout\n{}\n```' },
      { role: 'user', text: '下一手 Ban 什么？' },
    ],
  }), false);
});

test('双 AI / 观战模式隔离：即使问符文或强制 force 也返回 false 且零符文信息', (t) => {
  const { app } = setupSwapApp(t, {
    date: '2019-10-20',
    controllers: { BLUE: 'LOCAL_SMART', RED: 'LOCAL_SMART' },
    finishDraft: true,
  });
  const snap = buildTacticalContextSnapshot(app);
  assert.equal(snap.ownTeamRunes.length, 0);
  assert.equal(snap.loadoutActionTarget, null);
  assert.equal(snap.bp.loadoutActionSchema, null);
  assert.equal(shouldIncludeLoadoutProtocol({ userText: '帮我配符文', snapshot: snap, force: true }), false);

  const built = buildTacticalSystemPrompt({
    contextSnapshot: snap,
    includeContext: true,
    userText: '帮我配符文',
    includeLoadoutProtocol: true,
  });
  assert.equal(built.loadoutProtocolIncluded, false);
  assert.doesNotMatch(built.systemPrompt, /己方队伍当前符文配置/);
  assert.doesNotMatch(built.systemPrompt, /miccheck-loadout/);
  assert.doesNotMatch(built.systemPrompt, /PRECISION\[/);
});

test('压缩效果量化断言与 S6/S7/S8/S9 全季兼容性（无 undefined，普通提问至少压缩 35%）', (t) => {
  const seasons = [
    { label: 'S6', date: '2016-10-15', classic: true, hasShards: false },
    { label: 'S7', date: '2017-10-08', classic: true, hasShards: false },
    { label: 'S8', date: '2018-10-20', classic: false, hasShards: false },
    { label: 'S9', date: '2019-10-20', classic: false, hasShards: true },
  ];

  for (const s of seasons) {
    const { app } = setupSwapApp(t, { date: s.date, finishDraft: true });
    const snap = buildTacticalContextSnapshot(app);

    const normal = buildTacticalSystemPrompt({
      contextSnapshot: snap,
      includeContext: true,
      userText: '下一手怎么打？',
    });
    const loadout = buildTacticalSystemPrompt({
      contextSnapshot: snap,
      includeContext: true,
      userText: '帮我调一下符文和碎片',
    });

    assert.equal(normal.loadoutProtocolIncluded, false, `${s.label} 普通提问不应携带协议`);
    assert.equal(loadout.loadoutProtocolIncluded, true, `${s.label} 配装提问应携带协议`);
    assert.ok(!normal.systemPrompt.includes('undefined'), `${s.label} 普通提问不含 undefined`);
    assert.ok(!loadout.systemPrompt.includes('undefined'), `${s.label} 配装提问不含 undefined`);

    const reduction = (loadout.promptChars - normal.promptChars) / loadout.promptChars;
    assert.ok(
      reduction >= 0.35,
      `${s.label} 普通提问应至少压缩 35%（当前 ${Math.round(reduction * 1000) / 10}%：${loadout.promptChars} -> ${normal.promptChars}）`,
    );

    if (s.classic) {
      assert.match(loadout.systemPrompt, /FEROCITY\[[^\]]+\]/);
      assert.match(loadout.systemPrompt, /可用经典符文页：/);
      assert.doesNotMatch(loadout.systemPrompt, /碎片\(/);
    } else {
      assert.match(loadout.systemPrompt, /PRECISION\[[^\]]+\]\|r1:[^|]+\|r2:[^|]+\|r3:/);
      assert.doesNotMatch(loadout.systemPrompt, /第 1 行小符文：/);
      if (s.hasShards) assert.match(loadout.systemPrompt, /碎片\(s1:/);
      else assert.doesNotMatch(loadout.systemPrompt, /碎片\(s1:/);
    }
  }
});

test('requestTacticalReply 与 TacticalBoard 快捷按钮透传 includeLoadoutProtocol', async (t) => {
  const { app, body } = setupSwapApp(t, { date: '2019-10-20', finishDraft: true });
  const snap = buildTacticalContextSnapshot(app);

  // 1. requestTacticalReply 透传 includeLoadoutProtocol 并返回元数据
  let lastSystemPrompt = '';
  const mockFetch = async (_url, init) => {
    const parsed = JSON.parse(init.body);
    lastSystemPrompt = parsed.messages[0].content;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: '收到战术分析。' } }] }),
    };
  };

  const normalReply = await requestTacticalReply({
    channel: 'OPENAI_A',
    apiChannels: { A: { baseUrl: 'https://api.example.com/v1', apiKey: 'sk-1', model: 'gpt-4o-mini' } },
    contextSnapshot: snap,
    includeContext: true,
    messages: [{ role: 'user', text: '双方阵容谁强？' }],
    fetchImpl: mockFetch,
  });
  assert.equal(normalReply.loadoutProtocolIncluded, false);
  assert.equal(normalReply.promptChars, lastSystemPrompt.length);
  assert.doesNotMatch(lastSystemPrompt, /miccheck-loadout/);

  const forcedReply = await requestTacticalReply({
    channel: 'OPENAI_A',
    apiChannels: { A: { baseUrl: 'https://api.example.com/v1', apiKey: 'sk-1', model: 'gpt-4o-mini' } },
    contextSnapshot: snap,
    includeContext: true,
    includeLoadoutProtocol: true,
    messages: [{ role: 'user', text: '给我点建议' }],
    fetchImpl: mockFetch,
  });
  assert.equal(forcedReply.loadoutProtocolIncluded, true);
  assert.equal(forcedReply.promptChars, lastSystemPrompt.length);
  assert.match(lastSystemPrompt, /```miccheck-loadout/);

  // 2. TacticalBoard 前端快捷按钮：配装按钮标记 data-tb-loadout-prompt="true" 并透传 includeLoadoutProtocol: true
  const seenCalls = [];
  const board = new TacticalBoard({
    defaultMountRoot: body,
    getContextSnapshot: () => snap,
    requestReply: async (args) => {
      seenCalls.push(args);
      return { text: 'OK', channel: 'LOCAL_COACH', channelLabel: '本地' };
    },
  });
  t.after(() => board.unmount());
  board.mount(body);
  board.setPluginVisible(true);
  board.openPanel();
  board.setMode('bp');

  assert.match(board.rootEl.innerHTML, /data-tb-loadout-prompt="true"/);

  const loadoutChip = new MiniNode('button');
  loadoutChip.dataset.tbQuickPrompt = snap.quickPrompts[0];
  loadoutChip.dataset.tbLoadoutPrompt = 'true';
  const normalChip = new MiniNode('button');
  normalChip.dataset.tbQuickPrompt = '给我下一手 Ban/Pick 建议';
  board.rootEl.selectorAll.set('[data-tb-quick-prompt]', [loadoutChip, normalChip]);
  board.render();

  loadoutChip.dispatchEvent(new Event('click'));
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(seenCalls.length, 1);
  assert.equal(seenCalls[0].includeLoadoutProtocol, true);

  normalChip.dispatchEvent(new Event('click'));
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(seenCalls.length, 2);
  assert.equal(seenCalls[1].includeLoadoutProtocol, undefined);
});
