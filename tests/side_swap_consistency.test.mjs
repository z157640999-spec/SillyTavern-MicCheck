import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  commitTurnAction,
  completeBPBoard,
  getControllerForSide,
  getCurrentTurn,
} from '../engine/bp_board_state.js';
import {
  buildTavernBPDirective,
  buildTavernCommentaryDirective,
} from '../engine/directive_builder.js';
import { AppShell } from '../ui/app_shell.js';
import { swapLegacySetupSides } from '../ui/legacy_setup.js';

const loadJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const champions = loadJson('../data/champions.json');
const timelineMeta = loadJson('../data/timeline_meta.json');
const worldbookPresets = loadJson('../data/worldbook_presets.json');
const calendarData = loadJson('../data/calendar_config.json');
const lplSchedule = loadJson('../data/lpl_schedule.json');
const tournamentHistory = loadJson('../data/tournament_history.json');

function createStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => { map.clear(); },
  };
}

function createFakeElement(tag = 'div') {
  const listeners = new Map();
  const attrs = new Map();
  const classes = new Set();
  const el = {
    tagName: tag.toUpperCase(),
    id: '',
    value: '',
    textContent: '',
    innerHTML: '',
    hidden: false,
    disabled: false,
    dataset: {},
    style: {},
    children: [],
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      toggle: (c, force) => {
        const next = force === undefined ? !classes.has(c) : Boolean(force);
        if (next) classes.add(c);
        else classes.delete(c);
        return next;
      },
      contains: (c) => classes.has(c),
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      if (!listeners.has(type)) return;
      listeners.set(type, listeners.get(type).filter((f) => f !== fn));
    },
    dispatch(type, event = {}) {
      for (const fn of listeners.get(type) || []) fn(event);
      if (type === 'click' && typeof this.onclick === 'function') this.onclick(event);
    },
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); return node; },
    remove() {},
    insertAdjacentHTML(_pos, html) { this.innerHTML += html; },
    querySelector(sel) {
      if (sel === '[data-hub-close]' || sel === '[data-hub-quick-start]' || sel === '[data-hub-launch]') {
        return createFakeElement('button');
      }
      return null;
    },
    querySelectorAll: () => [],
  };
  return el;
}

function setupDom(t) {
  const prevDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = createStorage();
  const body = createFakeElement('body');
  globalThis.localStorage = storage;
  globalThis.document = {
    body,
    createElement: (tag) => createFakeElement(tag),
    getElementById: () => null,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  t.after(() => {
    if (prevDoc) Object.defineProperty(globalThis, 'document', prevDoc);
    else delete globalThis.document;
    if (prevStorage) Object.defineProperty(globalThis, 'localStorage', prevStorage);
    else delete globalThis.localStorage;
  });
  return { body, storage };
}

function makeApp(body) {
  return new AppShell({
    championsDict: champions,
    timelineStages: Array.isArray(timelineMeta) ? timelineMeta : timelineMeta.stages,
    worldbookPresets,
    calendarData,
    lplSchedule,
    tournamentHistory,
    mountRoot: body,
  });
}

function autoCompleteBoard(board) {
  const available = Object.values(board.stagePool.byId)
    .filter((c) => c.status === 'AVAILABLE')
    .map((c) => c.id);
  let cursor = 0;
  while (getCurrentTurn(board)) {
    const turn = getCurrentTurn(board);
    const picks = [];
    while (picks.length < turn.slots.length) {
      const id = available[cursor++];
      if (!board.usedChampionIds.has(id)) picks.push(id);
    }
    commitTurnAction(board, { championIds: picks });
  }
  completeBPBoard(board);
}

test('1. 日历 openPreMatch -> [data-prematch-swap] 互换蓝红 -> startPreMatchBP 同步交换执子方与主角视角且不破坏日历关联', (t) => {
  const { body } = setupDom(t);
  const app = makeApp(body);
  t.after(() => app.unmount());

  const match = lplSchedule.find((m) => m.date === '2018-09-14' && m.blue && m.red)
    || lplSchedule.find((m) => m.blue && m.red && !m.pending && m.format === 'BO3');
  assert.ok(match, '应找到可开赛的日历场次');

  app.config.controllers = { BLUE: 'HUMAN', RED: 'LOCAL_SMART' };
  app.config.povConfig = { enabled: true, side: 'BLUE', role: 'Mid' };

  app.openPreMatch(match);
  assert.ok(app.preMatch, '应成功打开赛前弹窗');
  const origBlueTag = app.preMatch.blueTeam.team_tag;
  const origRedTag = app.preMatch.redTeam.team_tag;
  const origBlueCtrl = app.preMatch.controllers.BLUE;
  const origRedCtrl = app.preMatch.controllers.RED;
  const origPovSide = app.preMatch.povConfig.side;

  // 模拟点击 [data-prematch-swap]
  const swapBtn = createFakeElement('button');
  const modal = createFakeElement('div');
  modal.querySelector = (sel) => (sel === '[data-prematch-swap]' ? swapBtn : null);
  const root = createFakeElement('div');
  root.querySelector = (sel) => (sel === '[data-prematch-modal]' ? modal : null);
  app.bindPreMatchModal(root);
  swapBtn.dispatch('click');

  assert.equal(app.preMatch.blueTeam.team_tag, origRedTag);
  assert.equal(app.preMatch.redTeam.team_tag, origBlueTag);
  assert.equal(app.preMatch.controllers.BLUE, origRedCtrl);
  assert.equal(app.preMatch.controllers.RED, origBlueCtrl);
  assert.equal(app.preMatch.povConfig.side, origPovSide === 'BLUE' ? 'RED' : 'BLUE');

  // 赛前指令蓝红归属应同步翻转
  const preDirective = app.buildCurrentPreMatchDirective();
  assert.ok(preDirective.includes(`蓝色方：${app.preMatch.blueTeam.team_name}`));
  assert.ok(preDirective.includes(`红色方：${app.preMatch.redTeam.team_name}`));

  // 启动 BP：验证执子方、视角和日历 matchId 关联全部保留
  app.startPreMatchBP();
  assert.equal(app.config.blueTeam.team_tag, origRedTag);
  assert.equal(app.config.redTeam.team_tag, origBlueTag);
  assert.equal(app.config.controllers.BLUE, origRedCtrl);
  assert.equal(app.config.controllers.RED, origBlueCtrl);
  assert.equal(app.config.povConfig.side, origPovSide === 'BLUE' ? 'RED' : 'BLUE');
  assert.equal(app.pure.series?.matchId, match.id, '互换蓝红后不应取消日历场次关联');
});

test('2. 日历 loadMatch 目标蓝红与设置席位相反时，controllers 与 povConfig.side 跟随原战队对齐', (t) => {
  const { body } = setupDom(t);
  const app = makeApp(body);
  t.after(() => app.unmount());

  const profiles = app.selection.profiles(false);
  assert.ok(profiles.length >= 2);
  const team1 = profiles[0];
  const team2 = profiles[1];

  app.config.blueTeam = structuredClone(team1);
  app.config.redTeam = structuredClone(team2);
  app.config.controllers = { BLUE: 'HUMAN', RED: 'LOCAL_SMART' };
  app.config.povConfig = { enabled: true, side: 'BLUE', role: 'ADC' };

  // 加载相反顺序 (team2 蓝, team1 红)
  app.loadMatch(team2.team_tag, team1.team_tag);

  assert.equal(app.config.blueTeam.team_tag, team2.team_tag);
  assert.equal(app.config.redTeam.team_tag, team1.team_tag);
  assert.equal(app.config.controllers.RED, 'HUMAN', '人类执子方应跟随 team1 移至红方');
  assert.equal(app.config.controllers.BLUE, 'LOCAL_SMART', 'AI 执子方应跟随 team2 移至蓝方');
  assert.equal(app.config.povConfig.side, 'RED', '主角视角应跟随 team1 移至红方');
});

test('3a. 设置页手动在某侧选中另一侧当前队伍，等价于互换席位并保持玩家执子队伍不变', (t) => {
  const { body } = setupDom(t);
  const app = makeApp(body);
  t.after(() => app.unmount());

  const profiles = app.selection.profiles(false);
  assert.ok(profiles.length >= 2);
  const team1 = structuredClone(profiles[0]);
  const team2 = structuredClone(profiles[1]);
  assert.notEqual(team1.preset_id, team2.preset_id);
  app.config.blueTeam = structuredClone(team1);
  app.config.redTeam = structuredClone(team2);
  app.config.controllers = { BLUE: 'HUMAN', RED: 'LOCAL_SMART' };
  app.config.povConfig = { enabled: true, side: 'BLUE', role: 'Mid' };

  // 蓝方选中红方当前队伍，等价于点“互换蓝红席位”：两边队伍和执子方/视角一起交换。
  app.setTeam('BLUE', team2);
  assert.equal(app.config.blueTeam.preset_id, team2.preset_id);
  assert.equal(app.config.redTeam.preset_id, team1.preset_id);
  assert.equal(app.config.controllers.BLUE, 'LOCAL_SMART');
  assert.equal(app.config.controllers.RED, 'HUMAN');
  assert.equal(app.config.povConfig.side, 'RED');

  // 用户继续把红方选回 team1 时不应二次改变归属。
  app.setTeam('RED', team1);
  assert.equal(app.config.blueTeam.preset_id, team2.preset_id);
  assert.equal(app.config.redTeam.preset_id, team1.preset_id);
  assert.equal(app.config.controllers.BLUE, 'LOCAL_SMART');
  assert.equal(app.config.controllers.RED, 'HUMAN');

  // 再把蓝方选回 team1，应恢复原席位与原执子方。
  app.setTeam('BLUE', team1);
  assert.equal(app.config.blueTeam.preset_id, team1.preset_id);
  assert.equal(app.config.redTeam.preset_id, team2.preset_id);
  assert.equal(app.config.controllers.BLUE, 'HUMAN');
  assert.equal(app.config.controllers.RED, 'LOCAL_SMART');
  assert.equal(app.config.povConfig.side, 'BLUE');
});

test('3b. 旧版 SETUP 的一键互换同时交换 userSide、controllers 与 povConfig.side', () => {
  const draft = {
    blueTeam: { preset_id: 'a', team_tag: 'A' },
    redTeam: { preset_id: 'b', team_tag: 'B' },
    userSide: 'BLUE',
    controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
    povConfig: { enabled: true, side: 'BLUE', role: 'Mid' },
  };
  swapLegacySetupSides(draft);
  assert.equal(draft.blueTeam.preset_id, 'b');
  assert.equal(draft.redTeam.preset_id, 'a');
  assert.equal(draft.userSide, 'RED');
  assert.equal(draft.controllers.BLUE, 'LOCAL_SMART');
  assert.equal(draft.controllers.RED, 'HUMAN');
  assert.equal(draft.povConfig.side, 'RED');
});

test('3. 设置页 [data-swap-seats] 点击后同步交换蓝红战队、执子方、povConfig.side 并刷新大厅摘要', (t) => {
  const { body } = setupDom(t);
  const app = makeApp(body);
  t.after(() => app.unmount());

  const origBlue = app.config.blueTeam.team_tag;
  const origRed = app.config.redTeam.team_tag;
  app.config.controllers = { BLUE: 'HUMAN', RED: 'LOCAL_SMART' };
  app.config.povConfig = { enabled: true, side: 'BLUE', role: 'Mid' };

  const swapSeatsBtn = createFakeElement('button');
  const root = createFakeElement('div');
  root.querySelector = (sel) => {
    if (sel === '[data-swap-seats]') return swapSeatsBtn;
    if (sel === '[data-hub-launch]' || sel === '[data-launch-warning]') return createFakeElement('button');
    return null;
  };
  let summaryUpdated = 0;
  let refreshed = 0;
  let persisted = 0;

  app.tabs.settings.bind(root, {
    saved: app.config,
    stage: app.stage,
    presets: app.profiles,
    allPresets: app.presets,
    champions,
    bridgeAvailable: false,
    seatDateIssues: (team, side) => app.seatDateIssues(team, side),
    refresh: () => { refreshed += 1; },
    persist: () => { persisted += 1; },
    persistPreferences: () => {},
    notify: () => {},
    updateSummary: () => { summaryUpdated += 1; },
    setTeam: () => {},
    customize: () => {},
    launch: () => {},
  });

  swapSeatsBtn.dispatch('click');

  assert.equal(app.config.blueTeam.team_tag, origRed);
  assert.equal(app.config.redTeam.team_tag, origBlue);
  assert.equal(app.config.controllers.BLUE, 'LOCAL_SMART');
  assert.equal(app.config.controllers.RED, 'HUMAN');
  assert.equal(app.config.povConfig.side, 'RED');
  assert.equal(persisted, 1);
  assert.equal(summaryUpdated, 1);
  assert.equal(refreshed, 1);
  assert.ok(app.renderSummaryHtml().includes(origRed));
  assert.ok(app.renderSummaryHtml().includes(origBlue));
});

test('6. 系列赛进行中锁定设置页阵容/执子方，避免修改与当前对局分叉', (t) => {
  const { body } = setupDom(t);
  const app = makeApp(body);
  t.after(() => app.unmount());

  const profiles = app.selection.profiles(false);
  app.config.blueTeam = structuredClone(profiles[0]);
  app.config.redTeam = structuredClone(profiles[1]);
  app.config.controllers = { BLUE: 'HUMAN', RED: 'LOCAL_SMART' };
  app.config.povConfig = { enabled: true, side: 'BLUE', role: 'Mid' };
  app.config.bgmEnabled = false;
  app.config.soundEnabled = false;
  app.launch({ format: 'BO3' });
  assert.equal(app.isSeriesInProgress(), true, '抛硬币阶段就应锁定当前系列赛设置');

  const attempted = { ...structuredClone(app.config.blueTeam), preset_id: 'LOCKED_ATTEMPT', team_tag: 'LOCK' };
  app.setTeam('BLUE', attempted);
  assert.equal(app.config.blueTeam.preset_id, profiles[0].preset_id, '系列赛进行中不能改蓝方阵容');
  assert.equal(app.config.controllers.BLUE, 'HUMAN');
  assert.match(app.notice, /当前系列赛进行中.*锁定/);

  const html = app.tabs.settings.render({
    saved: app.config,
    stage: app.stage,
    champions,
    presets: app.profiles,
    allPresets: app.presets,
    bridgeAvailable: false,
    seatDateIssues: (team, side) => app.seatDateIssues(team, side),
    profilesResolved: true,
    seriesInProgress: app.isSeriesInProgress(),
  });
  assert.match(html, /当前系列赛进行中：蓝红阵容、执子方与换边已锁定/);
  assert.match(html, /data-seat="BLUE"[^>]*disabled/);
  assert.match(html, /data-controller="BLUE"[^>]*disabled/);
  assert.match(html, /data-swap-seats[^>]*disabled/);
  assert.match(html, /data-match-mode="SINGLE"[^>]*disabled/);
});

test('4 & 5. BO3 系列赛真实换边全流程：选边、先手权、计分、战术板 scopeKey 与酒馆双指令蓝红一致性', (t) => {
  const { body } = setupDom(t);
  const app = makeApp(body);
  t.after(() => app.unmount());

  const profiles = app.selection.profiles(false);
  const teamA = structuredClone(profiles[0]);
  const teamB = structuredClone(profiles[1]);
  app.config.blueTeam = structuredClone(teamA);
  app.config.redTeam = structuredClone(teamB);
  app.config.controllers = { BLUE: 'HUMAN', RED: 'LOCAL_SMART' };
  app.config.povConfig = { enabled: true, side: 'BLUE', role: 'Mid' };
  app.config.bgmEnabled = false;
  app.config.soundEnabled = false;

  app.launch({ format: 'BO3' });
  const pure = app.pure;
  assert.equal(pure.series.phase, 'COIN_TOSS');

  // 第 1 局：A 赢抛硬币并选择 RED -> B 在 BLUE，A 在 RED
  pure.runSeriesCoinToss(() => 0.1);
  assert.equal(pure.series.coinWinner, 'A');
  pure.confirmSeriesSide('RED');

  assert.equal(pure.board.blueTeam.team_tag, teamB.team_tag);
  assert.equal(pure.board.redTeam.team_tag, teamA.team_tag);
  assert.equal(getControllerForSide(pure.board, 'BLUE'), 'LOCAL_SMART');
  assert.equal(getControllerForSide(pure.board, 'RED'), 'HUMAN');
  assert.equal(pure.board.povConfig.side, 'RED');
  assert.equal(pure.board.userSide, 'RED');
  assert.equal(pure.board.aiSide, 'BLUE');
  assert.equal(getCurrentTurn(pure.board).side, 'BLUE', '蓝方（B）必须先禁先选');
  assert.equal(getCurrentTurn(pure.board).slots[0], 'B_BAN_1');
  assert.equal(app.tacticalBoard.bpScopeKey, 'RED:HUMAN');
  assert.equal(app.config.blueTeam.team_tag, teamB.team_tag, '系列赛换边后大厅设置应同步当前蓝方');
  assert.equal(app.config.redTeam.team_tag, teamA.team_tag, '系列赛换边后大厅设置应同步当前红方');
  assert.equal(app.config.controllers.BLUE, 'LOCAL_SMART');
  assert.equal(app.config.controllers.RED, 'HUMAN');
  assert.equal(app.config.povConfig.side, 'RED');

  autoCompleteBoard(pure.board);

  // 验证第 1 局换边后的酒馆 BP 指令与解说指令
  const bpDir1 = buildTavernBPDirective(pure.board);
  const commDir1 = buildTavernCommentaryDirective(pure.board);
  assert.ok(bpDir1.includes(`蓝色方（${teamB.team_name}）`));
  assert.ok(bpDir1.includes(`红色方（${teamA.team_name}）`));
  assert.ok(bpDir1.includes(`主教练 **${teamB.coach_name}**`));
  assert.ok(bpDir1.includes(`主教练 **${teamA.coach_name}**`));
  assert.ok(bpDir1.includes(`[蓝方 ${teamB.team_tag}]`));
  assert.ok(bpDir1.includes(`[红方 ${teamA.team_tag}]`));
  assert.ok(commDir1.includes(`蓝色方 **${teamB.team_name}（${teamB.team_tag}）**`));
  assert.ok(commDir1.includes(`红色方 **${teamA.team_name}（${teamA.team_tag}）**`));

  // 第 1 局红方（A）胜 -> 比分应为 A 1 : 0 B，败方 B 获得第 2 局选边权
  app.tacticalBoard.bpMessages.push({ id: 'g1-msg', role: 'user', text: 'G1 旧对话' });
  const r1 = pure.finishSeriesGame('RED');
  assert.equal(r1.finished, false);
  assert.equal(pure.series.score.A, 1);
  assert.equal(pure.series.score.B, 0);
  assert.equal(pure.series.sideSelector, 'B');
  assert.equal(app.tacticalBoard.bpMessages.length, 0, '单局结束后战术板 BP 对话应清空');

  // 第 2 局：败方 B 选 RED -> A 回到 BLUE，B 去 RED
  pure.confirmSeriesSide('RED');
  assert.equal(pure.board.blueTeam.team_tag, teamA.team_tag);
  assert.equal(pure.board.redTeam.team_tag, teamB.team_tag);
  assert.equal(getControllerForSide(pure.board, 'BLUE'), 'HUMAN');
  assert.equal(getControllerForSide(pure.board, 'RED'), 'LOCAL_SMART');
  assert.equal(pure.board.povConfig.side, 'BLUE');
  assert.equal(getCurrentTurn(pure.board).side, 'BLUE', '第 2 局蓝方（A）先手');
  assert.equal(app.tacticalBoard.bpScopeKey, 'BLUE:HUMAN', '换边后战术板 scopeKey 应同步翻转');
  assert.equal(app.config.blueTeam.team_tag, teamA.team_tag, '第 2 局换边后大厅设置应同步回蓝方 A');
  assert.equal(app.config.redTeam.team_tag, teamB.team_tag, '第 2 局换边后大厅设置应同步回红方 B');
  assert.equal(app.config.controllers.BLUE, 'HUMAN');
  assert.equal(app.config.controllers.RED, 'LOCAL_SMART');
  assert.equal(app.config.povConfig.side, 'BLUE');

  autoCompleteBoard(pure.board);
  const bpDir2 = buildTavernBPDirective(pure.board);
  const commDir2 = buildTavernCommentaryDirective(pure.board);
  assert.ok(bpDir2.includes(`蓝色方（${teamA.team_name}）`));
  assert.ok(bpDir2.includes(`红色方（${teamB.team_name}）`));
  assert.ok(bpDir2.includes(`蓝方 ${teamA.team_tag} 1 : 0 ${teamB.team_tag} 红方`));
  assert.ok(commDir2.includes(`蓝色方 **${teamA.team_name}（${teamA.team_tag}）**`));
  assert.ok(commDir2.includes(`红色方 **${teamB.team_name}（${teamB.team_tag}）**`));
});
