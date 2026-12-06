import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AppShell } from '../ui/app_shell.js';
import { commitTurnAction, getCurrentTurn, isChampionSelectable, resolveMatchPerspective } from '../engine/bp_board_state.js';

const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const json = (name) => JSON.parse(source(`data/${name}.json`));
const options = {
  championsDict: json('champions'), timelineStages: json('timeline_meta'), worldbookPresets: json('worldbook_presets'),
  calendarData: json('calendar_config'), lplSchedule: json('lpl_schedule'),
};

class NodeStub extends EventTarget {
  selectors = new Map();
  classes = new Set();
  dataset = {};
  value = '';
  textContent = '';
  classList = { contains: (x) => this.classes.has(x), add: (x) => this.classes.add(x), remove: (x) => this.classes.delete(x) };
  querySelector = (selector) => this.selectors.get(selector) ?? null;
  querySelectorAll = () => [];
  append() {}
  appendChild() {}
  insertAdjacentHTML() {}
  addEventListener(type, fn) {
    super.addEventListener(type, (event) => { this.settled = Promise.resolve(fn(event)); });
  }
  async click() { this.dispatchEvent(new Event('click')); return this.settled; }
  select() { this.selected = true; }
}

function withGlobals(t, overrides) {
  for (const [key, value] of Object.entries(overrides)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
}

test('v4.3.0 历史赛前始终用本期阵容，跨时代设置不影响 72 场', () => {
  const app = new AppShell({ ...options, mountRoot: {} });
  for (const match of options.lplSchedule) {
    app.config.showCrossEraPresets = false;
    app.openPreMatch(match);
    assert.equal(app.preMatch?.match, match, match.id);
    const expected = [app.preMatch.blueTeam.preset_id, app.preMatch.redTeam.preset_id];
    app.config.showCrossEraPresets = true;
    app.openPreMatch(match);
    assert.deepEqual([app.preMatch.blueTeam.preset_id, app.preMatch.redTeam.preset_id], expected, match.id);
  }
  const skt = options.lplSchedule.find((m) => m.id === 'WORLDS_2019_QF3');
  app.openPreMatch(skt);
  assert.equal(app.preMatch.blueTeam.players.Top.ign, 'Khan');
  assert.equal(app.preMatch.redTeam.preset_id, 'S9_SPY');
});

test('v4.3.0 赛前不使用剧透摘要；红蓝互换时视角跟随生涯主角', () => {
  const app = new AppShell({ ...options, mountRoot: {} });
  const match = options.lplSchedule.find((m) => m.stageId === 'S9_WORLDS' && m.bracketRef?.matchId === 'WORLDS_FINAL');
  assert.ok(match);
  app.openPreMatch({ ...match, summary: '原对阵的夺冠剧透_SENTINEL' });
  const { blueTeam, redTeam } = app.preMatch;
  app.config.povConfig = { enabled: true, side: 'RED', role: 'ADC' };
  app.config.customProtagonist = { ign: 'MyCareerMid' };
  blueTeam.players.Mid = { ...blueTeam.players.Mid, ign: 'MyCareerMid', isCustomProtagonist: true };
  assert.match(app.buildCurrentPreMatchDirective(), /第一人称\/主视角锚点.*蓝色方.*中单.*MyCareerMid/u);
  assert.doesNotMatch(app.buildCurrentPreMatchDirective(), /剧透_SENTINEL/u);
  assert.doesNotMatch(app.renderPreMatchModal(), /剧透_SENTINEL/u);
  [app.preMatch.blueTeam, app.preMatch.redTeam] = [redTeam, blueTeam];
  assert.match(app.buildCurrentPreMatchDirective(), /第一人称\/主视角锚点.*红色方.*中单.*MyCareerMid/u);
  delete blueTeam.players.Mid.isCustomProtagonist;
  assert.doesNotMatch(app.buildCurrentPreMatchDirective(), /第一人称\/主视角锚点/u);
  assert.equal(resolveMatchPerspective({ enabled: false }, { ign: 'MyCareerMid' }, redTeam, blueTeam).enabled, false);
});

test('v4.3.0 赛前复制手改内容、给出异步反馈且不会碰宿主草稿', async (t) => {
  const clipboard = [];
  let allowOverwrite = false;
  withGlobals(t, { navigator: { clipboard: { writeText: async (text) => clipboard.push(text) } }, document: { querySelector: () => assert.fail('不应查找宿主聊天输入框') }, confirm: () => allowOverwrite });
  const app = new AppShell({ ...options, mountRoot: {} });
  app.openPreMatch(options.lplSchedule[0]);
  const root = new NodeStub(), modal = new NodeStub(), preview = new NodeStub(), copy = new NodeStub(), status = new NodeStub(), rotate = new NodeStub(), view = new NodeStub();
  root.selectors.set('[data-prematch-modal]', modal);
  modal.selectors = new Map([['#mc-prematch-directive', preview], ['[data-prematch-copy]', copy], ['[data-prematch-copy-status]', status], ['[data-prematch-swap]', rotate], ['#mc-prematch-view', view]]);
  preview.value = '仅复制这一版的手工编辑';
  app.bindPreMatchModal(root);
  preview.dispatchEvent(new Event('input'));
  const originalBlue = app.preMatch.blueTeam;
  await rotate.click();
  view.value = 'COMMENTARY'; view.dispatchEvent(new Event('change'));
  assert.equal(view.value, 'MATCH');
  assert.equal(app.preMatch.blueTeam, originalBlue);
  const edited = preview.value;
  assert.match(app.renderPreMatchModal(), /仅复制这一版的手工编辑/);
  // Simulate a fresh DOM after a render: no local dirty flag or original node.
  const replacement = new NodeStub(), copyAfterRender = new NodeStub();
  modal.selectors.set('#mc-prematch-directive', replacement);
  modal.selectors.set('[data-prematch-copy]', copyAfterRender);
  app.bindPreMatchModal(root);
  await copyAfterRender.click();
  assert.deepEqual(clipboard, [edited]);
  assert.equal(status.textContent, '已复制，请手动粘贴。');
  allowOverwrite = true;
  const regenerate = new NodeStub();
  modal.selectors.set('#mc-prematch-view', regenerate);
  app.bindPreMatchModal(root);
  regenerate.value = 'COMMENTARY'; regenerate.dispatchEvent(new Event('change'));
  assert.equal(app.preMatch.directiveDraft, null);
  assert.doesNotMatch(app.renderPreMatchModal(), /仅复制这一版的手工编辑/);
});

test('v4.3.0 BO3 完成首局后复制，不关闭棋盘且可以登记胜负', async (t) => {
  const body = new NodeStub(), clipboard = [];
  withGlobals(t, { document: { body, createElement: () => new NodeStub(), querySelector: () => assert.fail('不应查找酒馆聊天输入框') }, navigator: { clipboard: { writeText: async (text) => clipboard.push(text) } } });
  const app = new AppShell(options);
  app.config.controllers = { BLUE: 'HUMAN', RED: 'HUMAN' };
  app.config.soundEnabled = false;
  const pure = app.pure;
  t.after(() => pure.close());
  pure.start(app.config, app.stage, { format: 'BO3' });
  pure.runSeriesCoinToss(() => 0);
  pure.confirmSeriesSide('BLUE');
  assert.match(pure.renderHeroGridHtml(), /<button type="button" class="mc-champ-tile/);
  while (getCurrentTurn(pure.board)) {
    const turn = getCurrentTurn(pure.board);
    const championIds = pure.board.stagePool.available.filter((c) => isChampionSelectable(pure.board, c.id)).slice(0, turn.slots.length).map((c) => c.id);
    commitTurnAction(pure.board, { championIds });
  }
  pure.handleFinishAndOpenExport();
  assert.equal(pure.activeModal, 'EXPORT');
  const preview = new NodeStub();
  pure.overlayEl.selectors = new Map([['#mc-directive-preview', preview]]);
  pure.bindEvents();
  preview.value = '编辑后的终局 BP';
  preview.dispatchEvent(new Event('input'));
  const replacement = new NodeStub(), copy = new NodeStub(), status = new NodeStub();
  pure.overlayEl.selectors = new Map();
  pure.hide();
  pure.overlayEl.selectors = new Map([['#mc-directive-preview', replacement], ['#mc-copy-directive', copy], ['#mc-export-copy-status', status]]);
  assert.equal(pure.resume(), true);
  assert.match(pure.overlayEl.innerHTML, /编辑后的终局 BP/);
  await copy.click();
  assert.deepEqual(clipboard, [preview.value]);
  assert.equal(status.textContent, '已复制，请手动粘贴。');
  assert.equal(pure.hasActiveMatch(), true);
  assert.equal(pure.finishSeriesGame('BLUE')?.finished, false);
  assert.equal(pure.series.phase, 'SIDE_SELECT');
  pure.confirmSeriesSide('RED');
  assert.equal(pure.board.phase, 'DRAFTING');
});

test('v4.3.0 棋盘退出自己的全屏，不影响宿主的全屏', (t) => {
  const hostScreen = new NodeStub();
  const controls = { fullscreenElement: hostScreen, exitCount: 0, exitFullscreen() { this.exitCount++; } };
  withGlobals(t, { document: controls });
  const app = new AppShell({ ...options, mountRoot: {} });
  const stage = app.pure;
  const overlay = new NodeStub();
  let requests = 0;
  overlay.requestFullscreen = () => { requests++; controls.fullscreenElement = overlay; return Promise.resolve(); };
  stage.overlayEl = overlay;
  stage.render = () => {};
  stage.enterFullscreen(); stage.exitFullscreen();
  assert.equal(requests, 0);
  assert.equal(controls.exitCount, 0);
  controls.fullscreenElement = null;
  stage.enterFullscreen(); stage.exitFullscreen();
  assert.equal(requests, 1);
  assert.equal(controls.exitCount, 1);
});

test('v4.3.0 模拟酒馆加载扩展、挂载菜单和注册 /bp', async (t) => {
  const menu = new NodeStub(), body = new NodeStub();
  const mounted = [], commands = [];
  body.append = (element) => mounted.push(element);
  menu.appendChild = (element) => mounted.push(element);
  withGlobals(t, {
    window: { __MICCHECK_SKIP_AUTOBOOT: true, SillyTavern: { getContext: () => ({
      SlashCommandParser: { addCommandObject: (command) => commands.push(command) },
      SlashCommand: { fromProps: (command) => command },
    }) } },
    document: { body, createElement: () => new NodeStub(), getElementById: () => null, querySelector: (s) => s === '#extensionsMenu' ? menu : null },
    fetch: async (url) => new Response(readFileSync(url), { headers: { 'Content-Type': 'application/json' } }),
  });
  const { bootMicCheckExtension } = await import('../index.js');
  const app = await bootMicCheckExtension();
  assert.deepEqual(mounted.map((element) => element.id), ['mc-launcher-fab', 'mc-ext-menu-item']);
  assert.deepEqual(commands.map((cmd) => cmd.name), ['bp']);
  let opened = false;
  app.open = () => { opened = true; };
  assert.equal(commands[0].callback(), '');
  assert.equal(opened, true);
});

test('v4.3.0 发布入口不再包含回填选择器或模拟发送', () => {
  for (const file of ['ui/app_shell.js', 'ui/bp_client_app.js', 'preview.html']) {
    assert.doesNotMatch(source(file), /send_textarea|send_but|injectToSillyTavern|prematch-fill|fill-tavern/u, file);
  }
});
