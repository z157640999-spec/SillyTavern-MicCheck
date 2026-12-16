import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { AppShell } from '../ui/app_shell.js';
import { TacticalBoard, clampFloatingPosition, formatTacticalMessageHtml } from '../ui/tactical_board.js';
import {
  TACTICAL_CHANNELS,
  buildTacticalContextSnapshot,
  fetchTacticalModelList,
  generateLocalTacticalReply,
  parseLoadoutProposal,
  requestTacticalReply,
  resolveTacticalChannel,
  stripThinkingBlocks,
  validateTacticalEndpointUrl,
} from '../engine/tactical_board_client.js';
import {
  DEFAULT_SESSION_TITLE,
  TACTICAL_RESERVE_STORAGE_KEY,
  clearReserveStore,
  createReserveSession,
  deleteReserveSession,
  deriveSessionTitle,
  loadReserveStore,
  renameReserveSession,
  saveReserveStore,
  sortReserveSessions,
  togglePinReserveSession,
} from '../ui/tactical_board_store.js';
import { commitTurnAction } from '../engine/bp_board_state.js';
import {
  S9_STAT_SHARD_ROWS,
  applyTacticalRuneProposal,
  getRuneProposalRequirements,
} from '../engine/loadout_rules.js';
import { createPreviewServer } from '../dev_server.mjs';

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
      toggle: (x, force) => (force === undefined ? (this.classes.has(x) ? this.classes.delete(x) : this.classes.add(x)) : (force ? this.classes.add(x) : this.classes.delete(x))),
    };
    this.innerHTML = '';
    this.value = '';
    this.checked = false;
    this.scrollTop = 0;
    this.scrollHeight = 100;
    this.clientHeight = 100;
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
  insertAdjacentHTML(_pos, html) { this.innerHTML += String(html ?? ''); }
  getBoundingClientRect() { return { width: 120, height: 40, left: 0, top: 0 }; }
  closest() { return null; }
}

function createDomEnv(t, { width = 1280, height = 720 } = {}) {
  const body = new MiniNode('body');
  const docTarget = new EventTarget();
  const winTarget = new EventTarget();
  const listenerCounts = { doc: new Map(), win: new Map() };

  const track = (target, bucket) => {
    const origAdd = target.addEventListener.bind(target);
    const origRem = target.removeEventListener.bind(target);
    target.addEventListener = (type, fn, opts) => {
      bucket.set(type, (bucket.get(type) || 0) + 1);
      return origAdd(type, fn, opts);
    };
    target.removeEventListener = (type, fn, opts) => {
      bucket.set(type, Math.max(0, (bucket.get(type) || 0) - 1));
      return origRem(type, fn, opts);
    };
  };
  track(docTarget, listenerCounts.doc);
  track(winTarget, listenerCounts.win);

  const doc = Object.assign(docTarget, {
    body,
    documentElement: { clientWidth: width, clientHeight: height },
    fullscreenElement: null,
    createElement: (tag) => new MiniNode(tag),
    getElementById: () => null,
  });
  const win = Object.assign(winTarget, {
    innerWidth: width,
    innerHeight: height,
  });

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

  return { doc, win, body, listenerCounts };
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

function buildAlternateRunePatch(stage) {
  const { schema, reforged } = getRuneProposalRequirements(stage);
  const primary = schema.trees.find((tree) => tree.id === 'SORCERY') || schema.trees[0];
  const secondary = schema.trees.find((tree) => tree.id !== primary.id) || schema.trees[1];
  const patch = {
    primaryTreeId: primary.id,
    keystoneId: primary.keystones[primary.keystones.length > 1 ? 1 : 0].id,
    secondaryTreeId: secondary.id,
  };
  if (reforged) {
    patch.primaryMinors = primary.minorRows.map((row) => row[row.length > 1 ? 1 : 0].id);
    patch.secondaryMinors = secondary.minorRows.slice(0, 2).map((row) => row[0].id);
    if (schema.hasStatShards) {
      patch.statShards = S9_STAT_SHARD_ROWS.map((row) => row.options[1]?.id || row.options[0].id);
    }
  } else {
    patch.runePageId = schema.runePages[1]?.id || schema.runePages[0].id;
  }
  return patch;
}

test('战术板挂载、展开/收起、自由拖动与视口钳制、全屏自动迁移及 unmount() 完整清理', async (t) => {
  const { doc, win, body, listenerCounts } = createDomEnv(t, { width: 1000, height: 600 });

  // 边界钳制单元测试
  assert.deepEqual(clampFloatingPosition(-120, -50, 370, 500, 1000, 600), { x: 8, y: 8 });
  assert.deepEqual(clampFloatingPosition(9999, 9999, 370, 500, 1000, 600), { x: 622, y: 92 });

  let abortedInFlight = false;
  const board = new TacticalBoard({
    defaultMountRoot: body,
    getContextSnapshot: () => ({ mode: 'hub', summaryText: '大厅测试', quickPrompts: ['提问A'] }),
    requestReply: ({ signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => {
        abortedInFlight = true;
        reject(signal.reason);
      }, { once: true });
    }),
  });

  assert.equal(board.mount(body), true);
  assert.equal(board.rootEl.parentNode, body);
  assert.equal(board.isOpen, false);
  assert.equal(board.rootEl.innerHTML, '');
  assert.doesNotMatch(board.rootEl.innerHTML, /data-tb-fab/);

  // 展开战术板，渲染小窗
  board.openPanel();
  assert.equal(board.isOpen, true);
  assert.match(board.rootEl.innerHTML, /data-tb-window/);
  assert.doesNotMatch(board.rootEl.innerHTML, /data-tb-fab/);

  // 模拟展开窗口标题栏拖动与边界钳制
  const winEl = new MiniNode('section');
  const dragHandle = new MiniNode('header');
  board.rootEl.selectors.set('[data-tb-window]', winEl);
  board.rootEl.selectors.set('[data-tb-drag-handle]', dragHandle);
  board.panelPos = { x: 200, y: 100 };
  board.render();
  dragHandle.dispatchEvent(Object.assign(new Event('pointerdown'), { button: 0, clientX: 250, clientY: 120 }));
  win.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 50, clientY: -200 }));
  win.dispatchEvent(new Event('pointerup'));
  assert.equal(board.panelPos.x, 8);
  assert.equal(board.panelPos.y, 8);

  // 模拟视口缩小触发 resize 重新钳制
  board.panelPos = { x: 600, y: 300 };
  win.innerWidth = 500;
  win.innerHeight = 420;
  win.dispatchEvent(new Event('resize'));
  assert.ok(board.panelPos.x <= 500 - 120 - 8);
  assert.ok(board.panelPos.y <= 420 - 40 - 8);

  // 模拟进入/退出浏览器原生全屏：自动迁入 document.fullscreenElement 并迁回 body
  const fsContainer = new MiniNode('div');
  doc.fullscreenElement = fsContainer;
  doc.dispatchEvent(new Event('fullscreenchange'));
  assert.equal(board.rootEl.parentNode, fsContainer);

  doc.fullscreenElement = null;
  doc.dispatchEvent(new Event('fullscreenchange'));
  assert.equal(board.rootEl.parentNode, body);

  // 启动一个在途请求，验证 unmount() 会中止请求、卸载 DOM 并清理监听
  const pendingSend = board.sendMessage('测试在途取消');
  assert.equal(board.busy, true);
  board.unmount();
  await pendingSend;
  assert.equal(abortedInFlight, true);
  assert.equal(board.rootEl, null);
  assert.equal(body.children.length, 0);
  assert.equal(listenerCounts.doc.get('fullscreenchange'), 0);
  assert.equal(listenerCounts.win.get('resize'), 0);
});

test('单一 LOL 图标悬浮球：单击打开插件、双击打开/切换战术板、拖动不误触、收起插件仅留图标且保留历史', async (t) => {
  const { doc, win, body, listenerCounts } = createDomEnv(t, { width: 1000, height: 640 });
  const app = new AppShell({ ...baseOptions, mountRoot: body });
  app.config.soundEnabled = false;
  app.render = () => {};
  t.after(() => app.unmount());

  // 1. 仅挂载单一 #mc-launcher-fab LOL 图标，不额外挂载战术板或第二个悬浮胶囊
  app.mountLauncherButton();
  assert.equal(body.children.length, 1);
  const fab = app.launcherBtn;
  assert.ok(fab);
  assert.equal(fab.id, 'mc-launcher-fab');
  assert.equal(fab.className, 'mc-launcher-fab');
  assert.match(fab.innerHTML, /lol_launcher_icon\.png/);
  assert.doesNotMatch(fab.innerHTML, /\bonclick=/i);
  assert.equal(app.tacticalBoard.rootEl, null);

  // 2. 拖动 LOL 图标更新坐标并受视口钳制，且不误触单击/双击
  app.launcherPos = { x: 200, y: 150 };
  fab.dispatchEvent(Object.assign(new Event('pointerdown'), { button: 0, clientX: 220, clientY: 170 }));
  win.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: -40, clientY: -100 }));
  win.dispatchEvent(new Event('pointerup'));
  assert.equal(app.launcherPos.x, 8);
  assert.equal(app.launcherPos.y, 8);
  fab.dispatchEvent(new Event('click'));
  fab.dispatchEvent(new Event('dblclick'));
  assert.equal(app.isPluginVisible(), false, '刚拖动结束后不应误触单击或双击');

  // 3. 清除拖动抑制后，单击打开插件（不自动展开战术板）
  app._launcherSuppressClickUntil = 0;
  fab.dispatchEvent(new Event('click'));
  await new Promise((r) => setTimeout(r, 260));
  assert.equal(app.isPluginVisible(), true);
  assert.equal(app.tacticalBoard.isOpen, false);
  assert.equal(app.tacticalBoard.rootEl.innerHTML, '');

  // 4. 插件已打开时，双击 LOL 图标切换展开/收起战术板
  fab.dispatchEvent(new Event('dblclick'));
  assert.equal(app.tacticalBoard.isOpen, true);
  assert.match(app.tacticalBoard.rootEl.innerHTML, /data-tb-window/);

  // 写入一条离线对话，验证收起后不丢失历史
  app.tacticalBoard.channel = 'LOCAL_COACH';
  await app.tacticalBoard.sendMessage('分析当前对位');
  assert.equal(app.tacticalBoard.messages.length, 2);

  // 5. 收起大厅后，战术板窗口立刻隐藏，仅留 LOL 图标
  app.close();
  assert.equal(app.isPluginVisible(), false);
  assert.equal(app.tacticalBoard.pluginVisible, false);
  assert.equal(app.tacticalBoard.rootEl.innerHTML, '');
  assert.equal(app.launcherBtn.parentNode, body);

  // 6. 插件收起态下双击 LOL 图标：先打开插件并立即展开战术板，且保留历史记录
  fab.dispatchEvent(new Event('dblclick'));
  assert.equal(app.isPluginVisible(), true);
  assert.equal(app.tacticalBoard.pluginVisible, true);
  assert.equal(app.tacticalBoard.isOpen, true);
  assert.equal(app.tacticalBoard.messages.length, 2);
  assert.match(app.tacticalBoard.rootEl.innerHTML, /data-tb-window/);

  // 7. 进入 BP 舞台后战术板保持可见并切入 BP 模式，收起 BP 舞台后立刻隐藏但不清空 BP/储备对话
  app.close();
  app.config.controllers = { BLUE: 'HUMAN', RED: 'HUMAN' };
  const stageOverlay = new MiniNode('div');
  app.pure.overlayEl = stageOverlay;
  app.pure.start(app.config, app.stage);
  assert.equal(app.isPluginVisible(), true);
  assert.equal(app.tacticalBoard.pluginVisible, true);
  assert.equal(app.tacticalBoard.mode, 'bp');
  assert.match(app.tacticalBoard.rootEl.innerHTML, /BP 实时/);

  await app.tacticalBoard.sendMessage('当前 BP 下一手怎么选');
  assert.equal(app.tacticalBoard.bpMessages.length, 2);

  app.pure.hide();
  assert.equal(app.isPluginVisible(), false);
  assert.equal(app.tacticalBoard.pluginVisible, false);
  assert.equal(app.tacticalBoard.rootEl.innerHTML, '');
  assert.equal(app.tacticalBoard.bpMessages.length, 2, 'hide() 收起舞台不应清空 BP 对话');
  assert.equal(app.tacticalBoard.getActiveReserveSession().messages.length, 2, '储备会话应完好保留');

  // 8. 全屏迁移：LOL 图标同步迁入与迁出 fullscreenElement
  const fsEl = new MiniNode('div');
  doc.fullscreenElement = fsEl;
  doc.dispatchEvent(new Event('fullscreenchange'));
  assert.equal(app.launcherBtn.parentNode, fsEl);
  doc.fullscreenElement = null;
  doc.dispatchEvent(new Event('fullscreenchange'));
  assert.equal(app.launcherBtn.parentNode, body);

  // 9. unmount() 完整清理 LOL 图标与监听
  app.unmount();
  assert.equal(app.launcherBtn, null);
  assert.equal(listenerCounts.doc.get('fullscreenchange'), 0);
  assert.equal(listenerCounts.win.get('resize'), 0);
});

test('上下文快照提取：大厅（四服版本与装备符文法则）与 BP 舞台（Ban/Pick 与当前轮次）', (t) => {
  const { body } = createDomEnv(t);
  const app = new AppShell({ ...baseOptions, mountRoot: body });
  t.after(() => app.unmount());
  app.config.soundEnabled = false;
  app.setDate('2017-10-08'); // S7 世界赛 7.18 锁版（香炉版本）

  const hubSnap = buildTacticalContextSnapshot(app);
  assert.equal(hubSnap.mode, 'hub');
  assert.equal(hubSnap.currentDate, '2017-10-08');
  assert.equal(hubSnap.realms.TR.patch, '7.18');
  assert.ok(hubSnap.realms.KR.patch);
  assert.ok(hubSnap.realms.CN.patch);
  assert.ok(hubSnap.realms.PBE.patch);
  assert.match(hubSnap.promptText, /当期四服版本/);
  assert.match(hubSnap.promptText, /装备与符文法则/);
  assert.match(hubSnap.promptText, /比赛服 7\.18/);
  assert.equal(hubSnap.blueTeam.starters.length, 5);
  assert.equal(hubSnap.redTeam.starters.length, 5);

  // 进入 BP 舞台并落两手 Ban + 一手 Pick
  app.config.controllers = { BLUE: 'HUMAN', RED: 'HUMAN' };
  const stageOverlay = new MiniNode('div');
  app.pure.overlayEl = stageOverlay;
  app.pure.start(app.config, app.stage);

  const avail = app.pure.board.stagePool.available;
  assert.ok(avail.length >= 3);
  commitTurnAction(app.pure.board, { championIds: [avail[0].id], publicNote: '' });
  commitTurnAction(app.pure.board, { championIds: [avail[1].id], publicNote: '' });

  const bpSnap = buildTacticalContextSnapshot(app);
  assert.equal(bpSnap.mode, 'bp');
  assert.equal(bpSnap.bp.phase, 'DRAFTING');
  assert.equal(bpSnap.bp.blueBans.length, 1);
  assert.equal(bpSnap.bp.redBans.length, 1);
  assert.ok(bpSnap.bp.turn);
  assert.match(bpSnap.promptText, /BP 实时舞台/);
  assert.match(bpSnap.promptText, /峡谷四大机制与装备符文法则/);
  assert.ok(bpSnap.quickPrompts.some((p) => p.includes('下一手')));
});

test('对话引擎：OPENAI_A 多轮格式、思考块剥离、AbortController 取消、非法端点拦截与 LOCAL_COACH 离线兜底', async () => {
  // 1. 思考块剥离
  assert.equal(stripThinkingBlocks('<think>内部推理过程</think>\n推荐一抢加里奥'), '推荐一抢加里奥');
  assert.equal(stripThinkingBlocks('无头思考</think>最终结论'), '最终结论');

  // 2. 非法端点拦截
  assert.throws(() => validateTacticalEndpointUrl('javascript:alert(1)'), /HTTP\(S\)/);
  assert.throws(() => validateTacticalEndpointUrl('https://user:pass@api.example.com/v1'), /HTTP\(S\)/);
  assert.throws(() => validateTacticalEndpointUrl('file:///etc/passwd'), /HTTP\(S\)/);

  // 3. OPENAI_A 多轮对话请求格式 + redirect:'error' + 思考块剥离
  let capturedUrl = '';
  let capturedInit = null;
  const mockFetch = async (url, init) => {
    capturedUrl = String(url);
    capturedInit = init;
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { role: 'assistant', content: '<think>分析双C</think>建议二轮禁用加里奥并抢下洛。' } }],
      }),
    };
  };

  const reply = await requestTacticalReply({
    channel: 'OPENAI_A',
    apiChannels: {
      A: { baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test-secret', model: 'deepseek-r1', temperature: 0.4 },
    },
    contextSnapshot: { mode: 'bp', promptText: '【当前场景】BP 实时舞台' },
    includeContext: true,
    messages: [
      { role: 'user', text: '第一轮怎么禁？' },
      { role: 'assistant', text: '先按香炉软辅。' },
      { role: 'user', text: '第二轮呢？' },
    ],
    fetchImpl: mockFetch,
  });

  assert.equal(capturedUrl, 'https://api.example.com/v1/chat/completions');
  assert.equal(capturedInit.redirect, 'error');
  assert.equal(capturedInit.headers.Authorization, 'Bearer sk-test-secret');
  const reqBody = JSON.parse(capturedInit.body);
  assert.equal(reqBody.model, 'deepseek-r1');
  assert.equal(reqBody.messages[0].role, 'system');
  assert.match(reqBody.messages[0].content, /BP 实时舞台/);
  assert.equal(reqBody.messages.length, 4);
  assert.equal(reply.text, '建议二轮禁用加里奥并抢下洛。');
  assert.equal(reply.channel, 'OPENAI_A');

  // 4. AbortController 取消
  const ac = new AbortController();
  const slowFetch = (_url, init) => new Promise((_, reject) => {
    init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true });
  });
  const abortPromise = requestTacticalReply({
    channel: 'OPENAI_A',
    apiChannels: { A: { baseUrl: 'https://api.example.com/v1', apiKey: 'sk-1', model: 'gpt-4o-mini' } },
    messages: [{ role: 'user', text: '分析团战' }],
    signal: ac.signal,
    fetchImpl: slowFetch,
  });
  ac.abort(new DOMException('用户主动取消', 'AbortError'));
  await assert.rejects(abortPromise, { name: 'AbortError' });

  // 5. AUTO 离线回退到 LOCAL_COACH + 离线战术回复
  const resolvedOffline = resolveTacticalChannel('AUTO', { apiChannels: { A: { baseUrl: 'https://api.openai.com/v1', apiKey: '' } } });
  assert.equal(resolvedOffline.channel, 'LOCAL_COACH');

  const localRes = await requestTacticalReply({
    channel: 'LOCAL_COACH',
    messages: [{ role: 'user', text: '解读当前版本机制与装备符文' }],
    contextSnapshot: null,
    includeContext: false,
  });
  assert.equal(localRes.channel, 'LOCAL_COACH');
  assert.match(localRes.text, /本地离线战术简评/);
  assert.match(generateLocalTacticalReply('测试', null, false), /通用赛场原则/);
});

test('XSS 安全转义、拼音输入 isComposing 防误发、AppShell/BP 入口按钮与 dev_server 放行校验', async (t) => {
  const { body } = createDomEnv(t);

  // 1. XSS 转义与无内联事件处理器
  const xssPayload = '<img src=x onerror=alert(1)><script>evil()</script>';
  const safeHtml = formatTacticalMessageHtml(xssPayload);
  assert.doesNotMatch(safeHtml, /<img|<script|<[^>]*\bonerror=/i);
  assert.match(safeHtml, /&lt;img src=x onerror=alert\(1\)&gt;/);

  let sentCount = 0;
  const board = new TacticalBoard({
    defaultMountRoot: body,
    getContextSnapshot: () => ({ mode: 'hub', summaryText: '<b>XSS</b>', quickPrompts: ['安全提问'] }),
    requestReply: async () => {
      sentCount += 1;
      return { text: xssPayload, channel: 'LOCAL_COACH', channelLabel: '本地离线' };
    },
  });
  board.mount(body);
  board.openPanel();
  assert.doesNotMatch(board.rootEl.innerHTML, /\bon(?:click|error|load|mouseover)=/i);

  // 2. 输入法 isComposing 防误发与 Shift+Enter 换行不发送
  const textarea = new MiniNode('textarea');
  textarea.value = 'zhenrong';
  board.rootEl.selectors.set('[data-tb-input]', textarea);
  board.render();

  textarea.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Enter', isComposing: true }));
  assert.equal(sentCount, 0);

  textarea.dispatchEvent(new Event('compositionstart'));
  textarea.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Enter', isComposing: false }));
  assert.equal(sentCount, 0);
  textarea.dispatchEvent(new Event('compositionend'));

  textarea.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Enter', shiftKey: true, isComposing: false }));
  assert.equal(sentCount, 0);

  textarea.value = '分析阵容';
  textarea.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Enter', shiftKey: false, isComposing: false }));
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(sentCount, 1);
  assert.doesNotMatch(board.rootEl.innerHTML, /<script>evil\(\)<\/script>/);
  assert.match(board.rootEl.innerHTML, /&lt;script&gt;evil\(\)&lt;\/script&gt;/);
  board.unmount();

  // 3. dev_server.mjs 正确放行 /assets/lol_launcher_icon.png、/ui/tactical_board.js 与 /engine/tactical_board_client.js (HTTP 200)
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const port = server.address().port;

  const iconResp = await fetch(`http://127.0.0.1:${port}/assets/lol_launcher_icon.png`);
  assert.equal(iconResp.status, 200, '/assets/lol_launcher_icon.png 应返回 HTTP 200');
  assert.match(iconResp.headers.get('content-type') || '', /image\/png/i);
  const iconBuf = await iconResp.arrayBuffer();
  assert.ok(iconBuf.byteLength > 100, 'LOL 图标内容不应为空');

  for (const assetPath of ['/ui/tactical_board.js', '/ui/tactical_board_store.js', '/engine/tactical_board_client.js']) {
    const resp = await fetch(`http://127.0.0.1:${port}${assetPath}`);
    assert.equal(resp.status, 200, `${assetPath} 应返回 HTTP 200`);
    const bodyText = await resp.text();
    assert.ok(bodyText.length > 100, `${assetPath} 内容不应为空`);
  }
});

test('战术板独立 API 设置：TACTICAL_CUSTOM 优先调用、模型拉取、非敏感持久化与 API Key 零落盘零 DOM 泄露', async (t) => {
  const { body } = createDomEnv(t);
  assert.ok(TACTICAL_CHANNELS.some((c) => c.id === 'TACTICAL_CUSTOM'));

  // 1. AUTO 优先级：TACTICAL_CUSTOM > OPENAI_A > SILLYTAVERN > LOCAL_COACH
  const customCfg = {
    baseUrl: 'https://tactical.example.com/v1',
    apiKey: 'sk-tactical-memory-secret-999',
    model: 'deepseek-reasoner',
    temperature: 0.4,
    systemPromptExtra: '请先给出三点核心结论',
  };
  const mainChA = { baseUrl: 'https://main.example.com/v1', apiKey: 'sk-main-a', model: 'gpt-4o-mini' };

  const autoCustom = resolveTacticalChannel('AUTO', { apiChannels: { A: mainChA }, tacticalApiConfig: customCfg });
  assert.equal(autoCustom.channel, 'TACTICAL_CUSTOM');

  const autoFallbackA = resolveTacticalChannel('AUTO', {
    apiChannels: { A: mainChA },
    tacticalApiConfig: { ...customCfg, apiKey: '' },
  });
  assert.equal(autoFallbackA.channel, 'OPENAI_A');

  // 2. TACTICAL_CUSTOM 未填完整时给出清晰提示
  await assert.rejects(
    requestTacticalReply({
      channel: 'TACTICAL_CUSTOM',
      tacticalApiConfig: { baseUrl: '', apiKey: 'sk-1' },
      messages: [{ role: 'user', text: '测试' }],
    }),
    /Base URL/,
  );
  await assert.rejects(
    requestTacticalReply({
      channel: 'TACTICAL_CUSTOM',
      tacticalApiConfig: { baseUrl: 'https://tactical.example.com/v1', apiKey: '' },
      messages: [{ role: 'user', text: '测试' }],
    }),
    /API Key/,
  );

  // 3. TACTICAL_CUSTOM 请求头、redirect:'error' 与 systemPromptExtra 注入
  let seenUrl = '';
  let seenInit = null;
  const reply = await requestTacticalReply({
    channel: 'AUTO',
    apiChannels: { A: mainChA },
    tacticalApiConfig: customCfg,
    messages: [{ role: 'user', text: '梳理版本体系' }],
    fetchImpl: async (url, init) => {
      seenUrl = String(url);
      seenInit = init;
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: '三点结论：野核优先。' } }] }),
      };
    },
  });
  assert.equal(reply.channel, 'TACTICAL_CUSTOM');
  assert.equal(seenUrl, 'https://tactical.example.com/v1/chat/completions');
  assert.equal(seenInit.redirect, 'error');
  assert.equal(seenInit.headers.Authorization, 'Bearer sk-tactical-memory-secret-999');
  const sentBody = JSON.parse(seenInit.body);
  assert.equal(sentBody.model, 'deepseek-reasoner');
  assert.equal(sentBody.temperature, 0.4);
  assert.match(sentBody.messages[0].content, /请先给出三点核心结论/);

  // 4. fetchTacticalModelList 校验端点并拉取模型列表
  let modelsUrl = '';
  const models = await fetchTacticalModelList(customCfg, {
    fetchImpl: async (url, init) => {
      modelsUrl = String(url);
      assert.equal(init.redirect, 'error');
      assert.equal(init.headers.Authorization, 'Bearer sk-tactical-memory-secret-999');
      return {
        ok: true,
        json: async () => ({ data: [{ id: 'deepseek-chat' }, { id: 'deepseek-reasoner' }] }),
      };
    },
  });
  assert.equal(modelsUrl, 'https://tactical.example.com/v1/models');
  assert.deepEqual(models, ['deepseek-chat', 'deepseek-reasoner']);

  // 5. AppShell + hub_storage：非敏感字段持久化，apiKey 绝不落盘、绝不出现在 DOM innerHTML
  const app = new AppShell({ ...baseOptions, mountRoot: body });
  t.after(() => app.unmount());
  app.config.soundEnabled = false;
  app.tacticalBoard.mount(body);
  app.tacticalBoard.setPluginVisible(true);
  app.tacticalBoard.openPanel();
  app.tacticalBoard.apiPanelOpen = true;

  app.tacticalBoard.updateTacticalApi({
    channel: 'TACTICAL_CUSTOM',
    baseUrl: 'https://tactical.example.com/v1',
    apiKey: 'sk-super-secret-do-not-leak',
    model: 'deepseek-reasoner',
    temperature: 0.7,
    systemPromptExtra: '专注 BO5 储备',
  });
  app.tacticalBoard.render();

  assert.equal(app.tacticalApiKey, 'sk-super-secret-do-not-leak');
  assert.match(app.tacticalBoard.rootEl.innerHTML, /data-tb-api-panel/);
  assert.match(app.tacticalBoard.rootEl.innerHTML, /当前会话已设置密钥/);
  assert.doesNotMatch(app.tacticalBoard.rootEl.innerHTML, /sk-super-secret-do-not-leak/, 'API Key 绝不可出现在 DOM innerHTML 中');

  const rawPrefs = globalThis.localStorage.getItem('st_miccheck_v4_preferences') || '';
  assert.match(rawPrefs, /tactical\.example\.com/);
  assert.match(rawPrefs, /deepseek-reasoner/);
  assert.match(rawPrefs, /TACTICAL_CUSTOM/);
  assert.doesNotMatch(rawPrefs, /sk-super-secret-do-not-leak/, 'API Key 绝不可写入 localStorage');

  // 新建 AppShell 实例验证非敏感偏好恢复，且 apiKey 默认为空
  const app2 = new AppShell({ ...baseOptions, mountRoot: body });
  t.after(() => app2.unmount());
  assert.equal(app2.config.tacticalBoardApi.channel, 'TACTICAL_CUSTOM');
  assert.equal(app2.config.tacticalBoardApi.baseUrl, 'https://tactical.example.com/v1');
  assert.equal(app2.config.tacticalBoardApi.model, 'deepseek-reasoner');
  assert.equal(app2.config.tacticalBoardApi.temperature, 0.7);
  assert.equal(app2.config.tacticalBoardApi.systemPromptExtra, '专注 BO5 储备');
  assert.equal(app2.tacticalBoard.channel, 'TACTICAL_CUSTOM');
  assert.equal(app2.tacticalApiKey, '');
});

test('双模式隔离与 BP 战局生命周期自动清空：finishSeriesGame / start / close 清空 BP 且不伤储备，hide / resume 保留 BP', async (t) => {
  const { body } = createDomEnv(t);
  const app = new AppShell({ ...baseOptions, mountRoot: body });
  t.after(() => app.unmount());
  app.config.soundEnabled = false;
  app.config.controllers = { BLUE: 'HUMAN', RED: 'HUMAN' };

  app.tacticalBoard.mount(body);
  app.tacticalBoard.setPluginVisible(true);
  app.tacticalBoard.openPanel();
  app.tacticalBoard.channel = 'LOCAL_COACH';

  // 1. 储备模式下发消息并写入草稿，校验储备专属上下文芯片
  assert.equal(app.tacticalBoard.mode, 'reserve');
  const reserveSnap = buildTacticalContextSnapshot(app, { boardMode: 'reserve' });
  assert.equal(reserveSnap.mode, 'reserve');
  assert.ok(reserveSnap.quickPrompts.some((p) => p.includes('BO5 战术储备')));

  await app.tacticalBoard.sendMessage('梳理 S7 香炉版本 S 级战术体系');
  app.tacticalBoard.draftText = '储备草稿内容';
  assert.equal(app.tacticalBoard.getActiveReserveSession().messages.length, 2);

  // 2. 切到 BP 模式，草稿与消息完全独立
  app.tacticalBoard.setMode('bp');
  assert.equal(app.tacticalBoard.draftText, '');
  assert.equal(app.tacticalBoard.bpMessages.length, 0);
  app.tacticalBoard.draftText = 'BP 临时草稿';

  app.tacticalBoard.setMode('reserve');
  assert.equal(app.tacticalBoard.draftText, '储备草稿内容');

  // 3. 开启 BO3 系列赛 -> 平滑切入 BP 模式
  const stageOverlay = new MiniNode('div');
  app.pure.overlayEl = stageOverlay;
  app.pure.start(app.config, app.stage, { format: 'BO3' });
  assert.equal(app.tacticalBoard.mode, 'bp');
  assert.equal(app.tacticalBoard.bpMessages.length, 0);
  assert.match(app.tacticalBoard.bpNotice, /新战局/);

  // 选边进入第 1 局并发送 BP 对话
  app.pure.runSeriesCoinToss(() => 0.1);
  app.pure.confirmSeriesSide('BLUE');
  await app.tacticalBoard.sendMessage('当前蓝方一抢什么？');
  assert.equal(app.tacticalBoard.bpMessages.length, 2);

  // 4. hide() + resume() 临时收起与恢复：绝不清空 BP 对话
  app.pure.hide();
  assert.equal(app.tacticalBoard.bpMessages.length, 2);
  app.pure.resume();
  assert.equal(app.tacticalBoard.bpMessages.length, 2);

  // 5. finishSeriesGame 单局结算 -> 自动清空 BP 对话并显示提示，储备会话完好无损
  app.pure.finishSeriesGame('BLUE');
  assert.equal(app.tacticalBoard.bpMessages.length, 0);
  assert.match(app.tacticalBoard.bpNotice, /已自动开启新的 BP 对话/);
  assert.equal(app.tacticalBoard.getActiveReserveSession().messages.length, 2, '战局结束不得影响储备会话');

  // 6. 再次发送 BP 对话，验证 pure.close() 会自动清空 BP 对话且保留储备
  await app.tacticalBoard.sendMessage('第二局复盘');
  assert.equal(app.tacticalBoard.bpMessages.length, 2);
  app.pure.close();
  assert.equal(app.tacticalBoard.bpMessages.length, 0);
  assert.match(app.tacticalBoard.bpNotice, /战局对话已自动清空/);
  assert.equal(app.tacticalBoard.getActiveReserveSession().messages.length, 2);
});

test('战术储备模式多会话存储管理：新建、自动命名、下拉切换、行内重命名、置顶排序、单删、二次确认全清与跨实例恢复', async (t) => {
  const { body } = createDomEnv(t);

  // 纯存储函数单元测试
  assert.equal(deriveSessionTitle('   梳理2017世界赛香炉版本下路体系与对线细节   ', 18), '梳理2017世界赛香炉版本下路体系与');
  assert.equal(deriveSessionTitle('   '), DEFAULT_SESSION_TITLE);

  const board = new TacticalBoard({
    defaultMountRoot: body,
    storage: globalThis.localStorage,
    getContextSnapshot: () => ({ mode: 'reserve', summaryText: '储备测试', quickPrompts: ['梳理当前版本 S 级战术体系'] }),
    requestReply: async ({ messages }) => ({
      text: `收到：${messages.at(-1)?.text || ''}`,
      channel: 'LOCAL_COACH',
      channelLabel: '本地离线',
    }),
  });
  t.after(() => board.unmount());
  board.mount(body);
  board.openPanel();

  // 1. 默认会话发送首条消息 -> 自动命名（截取前 18 字符）
  const firstId = board.getActiveReserveSession().id;
  assert.equal(board.getActiveReserveSession().title, DEFAULT_SESSION_TITLE);
  await board.sendMessage('针对 SKT 的 BO5 中野联动战术储备方案分析');
  assert.equal(board.getActiveReserveSession().title, '针对 SKT 的 BO5 中野联动战');
  assert.equal(board.getActiveReserveSession().messages.length, 2);

  // 2. 新建第二个会话并发送消息
  const s2 = board.createNewReserveSession();
  assert.notEqual(s2.id, firstId);
  assert.equal(board.reserveStore.sessions.length, 2);
  await board.sendMessage('四服版本差异对比');
  assert.equal(board.getActiveReserveSession().title, '四服版本差异对比');

  // 3. 行内重命名（无 window.prompt）
  board.sessionDrawerOpen = true;
  board.startRenameReserveSession(s2.id);
  assert.match(board.rootEl.innerHTML, /data-tb-rename-input/);
  board.commitRenameReserveSession(s2.id, '2017 世界赛四服前瞻');
  assert.equal(board.getActiveReserveSession().title, '2017 世界赛四服前瞻');

  // 4. 置顶排序：将第一个会话置顶后排在首位
  board.togglePinSession(firstId);
  assert.equal(board.reserveStore.sessions[0].id, firstId);
  assert.equal(board.reserveStore.sessions[0].pinned, true);

  // 5. 高频切换回第一个会话
  board.selectReserveSession(firstId);
  assert.equal(board.getActiveReserveSession().id, firstId);
  assert.match(board.rootEl.innerHTML, /data-tb-session-select/);

  // 6. 跨实例从 localStorage 完整恢复
  const restored = new TacticalBoard({
    defaultMountRoot: body,
    storage: globalThis.localStorage,
  });
  t.after(() => restored.unmount());
  assert.equal(restored.reserveStore.sessions.length, 2);
  assert.equal(restored.getActiveReserveSession().id, firstId);
  assert.equal(restored.reserveStore.sessions[0].pinned, true);
  assert.equal(restored.reserveStore.sessions[1].title, '2017 世界赛四服前瞻');

  // 7. 删除当前激活会话 -> 自动切换到剩余会话，不留悬空引用
  board.deleteSession(firstId);
  assert.equal(board.reserveStore.sessions.length, 1);
  assert.equal(board.getActiveReserveSession().id, s2.id);

  // 8. 删除最后一条会话 -> 自动创建新空会话
  board.deleteSession(s2.id);
  assert.equal(board.reserveStore.sessions.length, 1);
  assert.equal(board.getActiveReserveSession().messages.length, 0);
  assert.equal(board.getActiveReserveSession().title, DEFAULT_SESSION_TITLE);

  // 9. 二次确认清空全部（无 window.confirm）
  await board.sendMessage('测试清空前消息');
  board.createNewReserveSession();
  assert.equal(board.reserveStore.sessions.length, 2);
  board.sessionDrawerOpen = true;
  board.render();
  assert.equal(board.confirmClearAll, false);
  board.clearAllReserveSessions();
  assert.equal(board.reserveStore.sessions.length, 1);
  assert.equal(board.getActiveReserveSession().messages.length, 0);

  // 10. localStorage 异常时优雅回退，不抛错
  const brokenStorage = {
    getItem() { throw new Error('SecurityError'); },
    setItem() { throw new Error('QuotaExceededError'); },
  };
  const fallbackStore = loadReserveStore(brokenStorage);
  assert.equal(fallbackStore.sessions.length, 1);
  assert.equal(saveReserveStore(brokenStorage, fallbackStore), false);
  const { store: created } = createReserveSession(fallbackStore, { title: '离线测试' });
  const renamed = renameReserveSession(created, created.activeSessionId, '离线重命名');
  const pinned = togglePinReserveSession(renamed, renamed.activeSessionId);
  assert.equal(sortReserveSessions(pinned.sessions)[0].pinned, true);
  const afterDel = deleteReserveSession(pinned, pinned.activeSessionId);
  assert.ok(afterDel.sessions.some((s) => s.id === afterDel.activeSessionId));
  const cleared = clearReserveStore(brokenStorage);
  assert.equal(cleared.sessions.length, 1);
  assert.ok(globalThis.localStorage.getItem(TACTICAL_RESERVE_STORAGE_KEY));
});

test('AI 配装权限：只读取己方五人的符文，只能应用到场选中的己方选手', async (t) => {
  const { body } = createDomEnv(t);
  const app = new AppShell({ ...baseOptions, mountRoot: body });
  t.after(() => app.unmount());
  app.config.soundEnabled = false;
  app.config.controllers = { BLUE: 'HUMAN', RED: 'HUMAN' };
  app.config.userSide = 'BLUE';
  app.setDate('2018-10-20');
  app.pure.overlayEl = new MiniNode('div');
  app.pure.start(app.config, app.stage);
  const board = app.pure.board;
  app.pure.prepSide = 'BLUE';
  const ownSide = app.pure.getTacticalLoadoutAccess().side;
  const enemySide = ownSide === 'BLUE' ? 'RED' : 'BLUE';

  // 选秀阶段没有整备权限，只提供文字建议。
  const draftSnap = buildTacticalContextSnapshot(app);
  assert.equal(draftSnap.loadoutActionTarget.editable, false);
  assert.match(draftSnap.loadoutActionTarget.reason, /分路交换整备阶段/);
  assert.match(draftSnap.promptText, /当前不可应用调整/);
  assert.doesNotMatch(draftSnap.promptText, /```miccheck-loadout/);

  completeTestDraft(board);
  assert.equal(board.phase, 'SWAP');
  app.pure.prepSide = ownSide;
  app.pure.prepSlotIdx = 2;
  app.pure.render();
  board.slots[enemySide][0].loadout.keystoneId = 'ENEMY_ONLY_SECRET_RUNE';

  const snap = buildTacticalContextSnapshot(app);
  const target = snap.loadoutActionTarget;
  assert.equal(snap.ownTeamRunes.length, 5);
  assert.ok(snap.ownTeamRunes.every((entry) => (
    Object.values(board[ownSide === 'BLUE' ? 'blueTeam' : 'redTeam'].players).some((player) => player.ign === entry.ign)
  )), '提供给 AI 的配置列表只能包含己方选手');
  assert.ok(!snap.promptText.includes('ENEMY_ONLY_SECRET_RUNE'), '敌方符文配置不得进入模型上下文');
  assert.match(snap.promptText, /仅提供己方队伍；未提供敌方符文配置/);
  assert.match(snap.promptText, /当前选中的己方选手/);
  assert.match(snap.promptText, /```miccheck-loadout/);
  assert.equal(target.editable, true);
  assert.equal(target.side, ownSide);
  assert.equal(target.slotIndex, 2);
  assert.equal(target.role, 'Mid');
  assert.ok(target.runeSignature);
  assert.ok(snap.quickPrompts.some((prompt) => prompt.includes('帮我调整当前选手')));

  // 整备选手切换后，目标随之改变；旧建议的选手身份不再匹配。
  app.pure.prepSlotIdx = 3;
  app.pure.render();
  const switchedSnap = buildTacticalContextSnapshot(app);
  assert.equal(switchedSnap.loadoutActionTarget.slotIndex, 3);
  assert.notEqual(switchedSnap.loadoutActionTarget.role, target.role);

  // 回到中单，正常应用完整符文配置，且不会碰召唤师技能或敌方配置。
  app.pure.prepSlotIdx = 2;
  app.pure.render();
  const freshSnap = buildTacticalContextSnapshot(app);
  const patch = buildAlternateRunePatch(board.stagePool.stage);
  const beforeSpells = structuredClone(board.slots[ownSide][2].loadout.spells);
  const enemyBefore = JSON.stringify(board.slots[enemySide][0].loadout);
  const applied = app.pure.applyTacticalLoadoutProposal({ target: freshSnap.loadoutActionTarget, patch });
  assert.equal(applied.ok, true);
  assert.deepEqual(board.slots[ownSide][2].loadout.spells, beforeSpells, 'AI 不能修改召唤师技能');
  assert.equal(board.slots[ownSide][2].loadout.keystoneId, patch.keystoneId);
  assert.equal(board.slots[ownSide][2].loadout.primaryTreeId, patch.primaryTreeId);
  assert.equal(JSON.stringify(board.slots[enemySide][0].loadout), enemyBefore, 'AI 不能修改敌方配装');

  // 同一建议在配装变化或选手切换后不得再次应用。
  assert.throws(
    () => app.pure.applyTacticalLoadoutProposal({ target: freshSnap.loadoutActionTarget, patch }),
    /配置已变化|选手或阶段已变化/,
  );
  app.pure.prepSlotIdx = 3;
  app.pure.render();
  const switchedTarget = buildTacticalContextSnapshot(app).loadoutActionTarget;
  assert.throws(
    () => app.pure.applyTacticalLoadoutProposal({ target: freshSnap.loadoutActionTarget, patch: buildAlternateRunePatch(board.stagePool.stage) }),
    /选手或阶段已变化/,
  );
  assert.throws(
    () => app.pure.applyTacticalLoadoutProposal({ target: { ...switchedTarget, side: enemySide }, patch }),
    /选手或阶段已变化/,
  );

  // 字段白名单：不能通过建议夹带召唤师技能或自定义目标。
  const badPatch = { ...patch, spells: ['Flash', 'Teleport'] };
  const badPatchResult = applyTacticalRuneProposal(board, switchedTarget.side, switchedTarget.slotIndex, badPatch);
  assert.equal(badPatchResult.ok, false);
  assert.match(badPatchResult.error, /无权调整的字段/);
  assert.match(badPatchResult.error, /spells/);

  // 双人模式切换整备队伍时清空旧 BP 对话，上一队回复中的符文描述不会成为另一队的历史。
  app.tacticalBoard.bpMessages = [{ id: 'old-side', role: 'assistant', text: '上一队的符文对话' }];
  app.pure.handlePrepSideSwitch(enemySide);
  assert.equal(app.tacticalBoard.bpScopeKey, `${enemySide}:DUAL`);
  assert.equal(app.tacticalBoard.bpMessages.length, 0);
  assert.match(app.tacticalBoard.bpNotice, /己方队伍已切换/);
});

test('AI 配装建议代码块解析、界面应用按钮及旧目标拦截', async (t) => {
  const validPatch = { primaryTreeId: 'PRECISION', keystoneId: 'conqueror', primaryMinors: ['triumph', 'legend_alacrity', 'coup_de_grace'], secondaryTreeId: 'SORCERY', secondaryMinors: ['manaflow_band', 'scorch'] };
  const parsed = parseLoadoutProposal(`建议转为精密系。\n\n\`\`\`miccheck-loadout\n${JSON.stringify(validPatch)}\n\`\`\`\n`);
  assert.equal(parsed.found, true);
  assert.deepEqual(parsed.patch, validPatch);
  assert.equal(parsed.cleanText, '建议转为精密系。');
  assert.equal(parseLoadoutProposal('纯文字建议').found, false);
  assert.match(parseLoadoutProposal('```miccheck-loadout\n{broken\n```').error, /有效的 JSON/);
  assert.match(parseLoadoutProposal('```miccheck-loadout\n{}\n```\n```miccheck-loadout\n{}\n```').error, /多个配装建议/);

  // 非可编辑目标：界面只显示文字，不会提供可执行按钮。
  const noTarget = new TacticalBoard({
    getContextSnapshot: () => ({ mode: 'bp', loadoutActionTarget: { editable: false, reason: '当前不可调整' } }),
    requestReply: async () => ({ text: `建议。\n\`\`\`miccheck-loadout\n${JSON.stringify(validPatch)}\n\`\`\`` }),
  });
  noTarget.mode = 'bp';
  noTarget.includeContext = true;
  const noTargetReply = await noTarget.sendMessage('调整');
  assert.ok(noTargetReply.loadoutProposal);
  assert.match(noTargetReply.loadoutProposal.error, /当前不可应用/);
  assert.doesNotMatch(noTargetReply.text, /miccheck-loadout/);

  const { body } = createDomEnv(t);
  const app = new AppShell({ ...baseOptions, mountRoot: body });
  t.after(() => app.unmount());
  app.config.soundEnabled = false;
  app.config.controllers = { BLUE: 'HUMAN', RED: 'HUMAN' };
  app.config.userSide = 'BLUE';
  app.setDate('2019-10-20');
  app.pure.overlayEl = new MiniNode('div');
  app.pure.start(app.config, app.stage);
  completeTestDraft(app.pure.board);
  app.pure.prepSide = 'BLUE';
  app.pure.prepSlotIdx = 0;
  app.pure.render();

  app.tacticalBoard.mount(body);
  app.tacticalBoard.setPluginVisible(true);
  app.tacticalBoard.openPanel();
  app.tacticalBoard.mode = 'bp';
  app.tacticalBoard.includeContext = true;
  const snapshot = buildTacticalContextSnapshot(app);
  const target = snapshot.loadoutActionTarget;
  const patch = buildAlternateRunePatch(app.pure.board.stagePool.stage);
  app.tacticalBoard.requestReply = async () => ({
    text: `建议调整当前选手的基石与属性碎片。\n\n\`\`\`miccheck-loadout\n${JSON.stringify(patch)}\n\`\`\``,
    channel: 'TEST',
    channelLabel: '测试通道',
  });
  const reply = await app.tacticalBoard.sendMessage('帮我调整当前选手的天赋');
  const proposal = reply.loadoutProposal;
  assert.ok(proposal);
  assert.deepEqual(proposal.target.slotIndex, target.slotIndex);
  assert.equal(proposal.target.side, target.side);
  assert.ok(!reply.text.includes('miccheck-loadout'), '协议代码块不应出现在普通对话正文中');
  assert.ok(proposal.previewLines.length > 0, '确认卡片应展示改前/改后差异');
  assert.ok(proposal.previewLines.some((line) => line.includes('→')));
  app.tacticalBoard.render();
  assert.match(app.tacticalBoard.rootEl.innerHTML, /data-tb-apply-loadout/);
  assert.match(app.tacticalBoard.rootEl.innerHTML, /仅允许调整该选手的符文\/天赋/);
  assert.match(app.tacticalBoard.rootEl.innerHTML, /改前 → 改后/);

  const applied = await app.tacticalBoard.applyLoadoutProposal(reply.id);
  assert.equal(applied, true);
  assert.equal(proposal.applied, true);
  assert.equal(
    app.pure.board.slots[target.side][target.slotIndex].loadout.keystoneId,
    patch.keystoneId,
  );
  assert.match(proposal.result, /精密|征服者/);
  assert.match(app.tacticalBoard.rootEl.innerHTML, /已应用/);

  // 同一队伍内切换整备选手不丢对话，但战术板界面会立即刷新当前选手的快捷提问。
  const messageCount = app.tacticalBoard.bpMessages.length;
  app.pure.handlePrepSlotSelect(2);
  const switchedSnapshot = buildTacticalContextSnapshot(app);
  assert.equal(app.tacticalBoard.bpMessages.length, messageCount);
  assert.equal(app.tacticalBoard.bpScopeKey, `${target.side}:DUAL`);
  assert.ok(app.tacticalBoard.rootEl.innerHTML.includes(switchedSnapshot.quickPrompts[0]));
  assert.match(switchedSnapshot.quickPrompts[0], /中单/);

  // UI 层也拒绝在选手切换后应用旧消息中的建议。
  const stale = new TacticalBoard({
    getContextSnapshot: () => ({
      mode: 'bp',
      loadoutActionTarget: {
        ...target,
        slotIndex: 2,
        role: 'Mid',
        ign: '另一个人',
      },
    }),
    applyLoadoutSuggestion: async () => {
      throw new Error('不应调用应用回调');
    },
  });
  stale.mode = 'bp';
  stale.bpMessages = [{
    id: 'proposal-1',
    role: 'assistant',
    text: '建议',
    loadoutProposal: {
      target: structuredClone(target),
      patch,
      error: '',
      applied: false,
      applying: false,
      result: '',
    },
  }];
  assert.equal(await stale.applyLoadoutProposal('proposal-1'), false);
  assert.match(stale.bpMessages[0].loadoutProposal.error, /选手、符文配置或整备阶段已变化/);
});

test('AI 配装上下文：双 AI 观战不提供任何队伍符文', async (t) => {
  const { body } = createDomEnv(t);
  const app = new AppShell({ ...baseOptions, mountRoot: body });
  t.after(() => app.unmount());
  app.config.soundEnabled = false;
  app.config.controllers = { BLUE: 'LOCAL_SMART', RED: 'LOCAL_SMART' };
  app.setDate('2019-10-20');
  app.pure.overlayEl = new MiniNode('div');
  app.pure.start(app.config, app.stage);
  app.pure.director?.pause();
  completeTestDraft(app.pure.board);
  const snapshot = buildTacticalContextSnapshot(app);
  assert.equal(app.pure.revealSideRoles('BLUE'), false);
  assert.equal(snapshot.ownTeamRunes.length, 0);
  assert.equal(snapshot.loadoutActionTarget, null);
  assert.equal(snapshot.tacticalScopeKey, null);
  assert.doesNotMatch(snapshot.promptText, /己方队伍当前符文配置/);
});

test('AI 配装兼容 S6 经典天赋与符文页，不夹带重铸符文或碎片字段', async (t) => {
  const { body } = createDomEnv(t);
  const app = new AppShell({ ...baseOptions, mountRoot: body });
  t.after(() => app.unmount());
  app.config.soundEnabled = false;
  app.config.controllers = { BLUE: 'HUMAN', RED: 'HUMAN' };
  app.setDate('2016-10-15');
  app.pure.overlayEl = new MiniNode('div');
  app.pure.start(app.config, app.stage);
  const board = app.pure.board;
  completeTestDraft(board);
  app.pure.prepSide = 'BLUE';
  app.pure.prepSlotIdx = 0;
  app.pure.render();
  const snap = buildTacticalContextSnapshot(app);
  assert.equal(snap.loadoutActionTarget.editable, true);
  assert.ok(Object.hasOwn(snap.loadoutActionTarget.runeConfig, 'runePageId'));
  assert.ok(!Object.hasOwn(snap.loadoutActionTarget.runeConfig, 'primaryMinors'));
  assert.match(snap.promptText, /可用经典符文页/);
  assert.doesNotMatch(snap.promptText, /属性碎片第 1 行/);
  const patch = buildAlternateRunePatch(board.stagePool.stage);
  assert.ok(Object.hasOwn(patch, 'runePageId'));
  assert.ok(!Object.hasOwn(patch, 'primaryMinors'));
  const result = app.pure.applyTacticalLoadoutProposal({ target: snap.loadoutActionTarget, patch });
  assert.equal(result.ok, true);
  assert.equal(board.slots.BLUE[0].loadout.primaryTreeId, patch.primaryTreeId);
  assert.equal(board.slots.BLUE[0].loadout.keystoneId, patch.keystoneId);
  assert.equal(board.slots.BLUE[0].loadout.runePageId, patch.runePageId);
});

test('BO3 局间选边阶段战术板不携带上一局的 BP 与 Pick 数据', async (t) => {
  const { body } = createDomEnv(t);
  const app = new AppShell({ ...baseOptions, mountRoot: body });
  t.after(() => app.unmount());
  app.config.soundEnabled = false;
  app.config.controllers = { BLUE: 'HUMAN', RED: 'HUMAN' };
  app.setDate('2019-10-20');
  app.pure.overlayEl = new MiniNode('div');
  app.pure.start(app.config, app.stage, { format: 'BO3' });
  assert.equal(app.pure.series.phase, 'COIN_TOSS');
  const tossSnap = buildTacticalContextSnapshot(app);
  assert.equal(tossSnap.hasLiveBp, false);
  assert.equal(tossSnap.bp, null);

  app.pure.runSeriesCoinToss(() => 0.1);
  app.pure.confirmSeriesSide('BLUE');
  const liveSnap = buildTacticalContextSnapshot(app);
  assert.equal(liveSnap.hasLiveBp, true);
  assert.equal(liveSnap.bp.phase, 'DRAFTING');
  completeTestDraft(app.pure.board);

  const result = app.pure.finishSeriesGame('BLUE');
  assert.equal(result.finished, false);
  assert.equal(app.pure.series.phase, 'SIDE_SELECT');
  assert.equal(app.pure.series.currentGame, 2);
  const betweenSnap = buildTacticalContextSnapshot(app);
  assert.equal(betweenSnap.hasLiveBp, false, '局间选边期间不得把已结束的上一局当作实时 BP');
  assert.equal(betweenSnap.bp, null);
  assert.doesNotMatch(betweenSnap.promptText, /BP 实时舞台|已 Pick：|已 Ban：/);
});
