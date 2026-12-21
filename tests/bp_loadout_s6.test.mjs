import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { createPreviewServer } from '../dev_server.mjs';
import {
  ROLES,
  commitTurnAction,
  completeBPBoard,
  createBPBoardState,
  swapSideChampions,
} from '../engine/bp_board_state.js';
import { buildTavernBPDirective } from '../engine/directive_builder.js';
import {
  SUMMONER_SPELLS,
  createDefaultSlotLoadout,
  ensureBoardLoadouts,
  formatSlotLoadoutSummary,
  getLoadoutSchemaForStage,
  getSummonerSpellsForStage,
  setSlotSummonerSpell,
  swapSlotSummonerSpells,
  updateSlotRuneConfig,
} from '../engine/loadout_rules.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { PureBPStage } from '../ui/pure_bp_stage.js';

const loadJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const championsDict = loadJson('data/champions.json');
const timelineStages = loadJson('data/timeline_meta.json');
const worldbookPresets = loadJson('data/worldbook_presets.json');
const s6Stage = timelineStages.find((s) => s.id === 'S6_WORLDS') || timelineStages.find((s) => s.season === 'S6');
const s7Stage = timelineStages.find((s) => s.season === 'S7');

class NodeStub extends EventTarget {
  selectors = new Map();
  selectorLists = new Map();
  dataset = {};
  value = '';
  classes = new Set();
  innerHTML = '';
  classList = {
    contains: (x) => this.classes.has(x),
    add: (x) => this.classes.add(x),
    remove: (x) => this.classes.delete(x),
  };
  querySelector = (sel) => this.selectors.get(sel) ?? null;
  querySelectorAll = (sel) => this.selectorLists.get(sel) ?? [];
  append() {}
  appendChild() {}
  insertAdjacentHTML() {}
  setAttribute() {}
  focus() {}
}

function makeTeams() {
  const s6Teams = worldbookPresets.filter((p) => p.season === 'S6');
  const blueTeam = structuredClone(s6Teams[0] || worldbookPresets[0]);
  const redTeam = structuredClone(s6Teams[1] || worldbookPresets[1]);
  return { blueTeam, redTeam };
}

function runCompleteS6Draft(board) {
  const poolIds = board.stagePool.available.map((c) => c.id);
  let cursor = 0;
  while (board.phase === 'DRAFTING') {
    const turn = board.turns[board.turnCursor];
    const picks = [];
    while (picks.length < turn.slots.length) {
      const cid = poolIds[cursor++];
      if (!board.usedChampionIds.has(cid)) picks.push(cid);
    }
    commitTurnAction(board, { championIds: picks });
  }
  return board;
}

test('1. S6 规则库准确性：三系 9 大基石（含时光之力与顽石契约）、9 个召唤师技能含 S6 注释、8 套经典符文页', () => {
  const schema = getLoadoutSchemaForStage(s6Stage);
  assert.equal(schema.season, 'S6');
  assert.equal(schema.systemType, 'mastery_s6');
  assert.equal(schema.trees.length, 3);

  const treeIds = schema.trees.map((t) => t.id);
  assert.deepEqual(treeIds, ['FEROCITY', 'CUNNING', 'RESOLVE']);

  const allKeystoneIds = schema.trees.flatMap((t) => t.keystones.map((k) => k.id));
  assert.equal(allKeystoneIds.length, 9);
  assert.ok(allKeystoneIds.includes('warlords_bloodlust'));
  assert.ok(allKeystoneIds.includes('fervor_of_battle'));
  assert.ok(allKeystoneIds.includes('deathfire_touch'));
  assert.ok(allKeystoneIds.includes('stormraiders_surge'));
  assert.ok(allKeystoneIds.includes('thunderlords_decree'));
  assert.ok(allKeystoneIds.includes('windspeakers_blessing'));
  assert.ok(allKeystoneIds.includes('grasp_of_the_undying'));
  assert.ok(allKeystoneIds.includes('strength_of_the_ages'), 'S6 必须包含时光之力');
  assert.ok(allKeystoneIds.includes('bond_of_stone'), 'S6 必须包含顽石契约');
  // 严禁混入 S7 巨像的勇气与 S8 符文重铸基石
  assert.ok(!allKeystoneIds.includes('courage_of_the_colossus'));
  assert.ok(!allKeystoneIds.includes('electrocute'));
  assert.ok(!allKeystoneIds.includes('press_the_attack'));
  assert.ok(!allKeystoneIds.includes('conqueror'));

  assert.equal(SUMMONER_SPELLS.length, 9);
  const s6Spells = getSummonerSpellsForStage(s6Stage);
  assert.equal(s6Spells.length, 9);
  const tp = s6Spells.find((s) => s.id === 'Teleport');
  const ghost = s6Spells.find((s) => s.id === 'Ghost');
  const exhaust = s6Spells.find((s) => s.id === 'Exhaust');
  const smite = s6Spells.find((s) => s.id === 'Smite');
  assert.match(tp.activeNote, /4\.5/);
  assert.match(ghost.activeNote, /6\.10/);
  assert.match(exhaust.activeNote, /攻速/);
  assert.match(exhaust.activeNote, /护甲|双抗/);
  assert.match(smite.activeNote, /打野/);

  assert.ok(schema.runePages.length >= 8);
  for (const page of schema.runePages) {
    assert.ok(page.details?.marks && page.details?.seals && page.details?.glyphs && page.details?.quints);
  }

  // S7/S8/S9 fallback 安全不报错
  const s7Fallback = getLoadoutSchemaForStage(s7Stage);
  assert.equal(s7Fallback.season, 'S7');
  assert.ok(Array.isArray(s7Fallback.trees) && s7Fallback.trees.length === 3);
});

test('2. 默认初始化、D/F 自动互换防重复、天赋约束与 swapSideChampions 联动', () => {
  const stagePool = buildStageChampionPool(championsDict, s6Stage);
  const { blueTeam, redTeam } = makeTeams();
  const board = createBPBoardState({
    stagePool,
    blueTeam,
    redTeam,
    controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
  });

  // DRAFTING 初始为 null
  assert.equal(board.slots.BLUE[0].loadout, null);

  runCompleteS6Draft(board);
  assert.equal(board.phase, 'SWAP');

  // 进入 SWAP 后 10 人均自动初始化 loadout，且打野必带惩戒
  for (const side of ['BLUE', 'RED']) {
    for (const slot of board.slots[side]) {
      assert.ok(slot.loadout, `${side} ${slot.assignedRole} 应自动初始化 loadout`);
      assert.equal(slot.loadout.spells.length, 2);
      assert.notEqual(slot.loadout.spells[0], slot.loadout.spells[1]);
    }
    const jgSlot = board.slots[side][1];
    assert.equal(jgSlot.assignedRole, 'Jungle');
    assert.ok(jgSlot.loadout.spells.includes('Smite'), '打野默认必须携带惩戒');
  }

  // 验证 D/F 重复选择时自动互换（D ≠ F）
  const jgBefore = [...board.slots.BLUE[1].loadout.spells]; // ['Flash', 'Smite']
  setSlotSummonerSpell(board, 'BLUE', 1, 'D', jgBefore[1]);
  assert.deepEqual(board.slots.BLUE[1].loadout.spells, [jgBefore[1], jgBefore[0]]);
  assert.notEqual(board.slots.BLUE[1].loadout.spells[0], board.slots.BLUE[1].loadout.spells[1]);
  assert.equal(board.slots.BLUE[1].loadout.customized, true);

  // 一键互换 D/F
  swapSlotSummonerSpells(board, 'BLUE', 1);
  assert.deepEqual(board.slots.BLUE[1].loadout.spells, jgBefore);

  // updateSlotRuneConfig 保证主副系不冲突、基石归属主系
  updateSlotRuneConfig(board, 'BLUE', 0, { primaryTreeId: 'RESOLVE', keystoneId: 'strength_of_the_ages', secondaryTreeId: 'RESOLVE' });
  assert.equal(board.slots.BLUE[0].loadout.primaryTreeId, 'RESOLVE');
  assert.equal(board.slots.BLUE[0].loadout.keystoneId, 'strength_of_the_ages');
  assert.notEqual(board.slots.BLUE[0].loadout.secondaryTreeId, 'RESOLVE');

  // ensureBoardLoadouts 绝不覆盖已手改槽位
  ensureBoardLoadouts(board);
  assert.equal(board.slots.BLUE[0].loadout.keystoneId, 'strength_of_the_ages');

  // swapSideChampions：未手改时按新分路刷新默认；已手改时跟随英雄交换
  const midDefaultLoadout = createDefaultSlotLoadout(board.slots.BLUE[2], s6Stage, stagePool.byId[board.slots.BLUE[2].lockedChampId]);
  board.slots.BLUE[2].loadout = { ...midDefaultLoadout, customized: false };
  board.slots.BLUE[3].loadout = { ...createDefaultSlotLoadout(board.slots.BLUE[3], s6Stage, stagePool.byId[board.slots.BLUE[3].lockedChampId]), customized: false };
  swapSideChampions(board, 'BLUE', 2, 3);
  assert.equal(board.slots.BLUE[3].loadout.spells.includes('Heal'), true, '未手改换位至 ADC 后应按新分路刷新推荐技能');

  // 槽位 0 已手改（customized=true），与槽位 4 交换时 loadout 应跟随英雄一起交换
  const customLoadoutRef = board.slots.BLUE[0].loadout;
  swapSideChampions(board, 'BLUE', 0, 4);
  assert.equal(board.slots.BLUE[4].loadout, customLoadoutRef);
});

test('3. UI 行为验证：DRAFTING 显示英雄池，SWAP 隐藏英雄池切换整备台，单人模式禁止编辑敌方 AI', (t) => {
  const oldDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const oldLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    writable: true,
    value: { createElement: () => new NodeStub(), addEventListener() {}, removeEventListener() {} },
  });
  t.after(() => {
    if (oldDoc) Object.defineProperty(globalThis, 'document', oldDoc);
    else delete globalThis.document;
    if (oldLocal) Object.defineProperty(globalThis, 'localStorage', oldLocal);
    else delete globalThis.localStorage;
  });

  const { blueTeam, redTeam } = makeTeams();
  const stage = new PureBPStage({
    championsDict,
    timelineStages,
    worldbookPresets,
    mountRoot: new NodeStub(),
  });
  t.after(() => stage.stop());

  const overlay = new NodeStub();
  stage.overlayEl = overlay;
  stage.start(
    {
      controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
      blueTeam,
      redTeam,
      povConfig: { enabled: true, side: 'BLUE', role: 'Mid' },
      soundEnabled: false,
      bgmEnabled: false,
      pace: 0,
    },
    s6Stage,
  );
  stage.director?.pause();

  // DRAFTING 阶段：显示英雄网格，不显示整备台
  assert.match(overlay.innerHTML, /class="mc-champ-grid"/);
  assert.match(overlay.innerHTML, /class="mc-filter-bar"/);
  assert.doesNotMatch(overlay.innerHTML, /data-prep-workbench/);

  // 完成 6-Ban BP 进入 SWAP 阶段
  runCompleteS6Draft(stage.board);
  stage.render();

  // SWAP 阶段：隐藏英雄网格与筛选栏，渲染整备台与侧栏微标
  assert.doesNotMatch(overlay.innerHTML, /class="mc-champ-grid"/);
  assert.doesNotMatch(overlay.innerHTML, /class="mc-filter-bar"/);
  assert.match(overlay.innerHTML, /data-prep-workbench/);
  assert.match(overlay.innerHTML, /data-prep-active-side="BLUE"/);
  assert.match(overlay.innerHTML, /data-prep-spells/);
  assert.match(overlay.innerHTML, /data-prep-runes/);
  assert.match(overlay.innerHTML, /class="mc-slot-loadout-mini"/);
  assert.match(overlay.innerHTML, /id="mc-finish-swap-btn"/);

  // 单人模式下不能切换到敌方 AI 队伍（RED），也不会提供切换标签
  assert.doesNotMatch(overlay.innerHTML, /data-prep-side="RED"/);
  const redBefore = structuredClone(stage.board.slots.RED[0].loadout);
  stage.handlePrepSideSwitch('RED');
  assert.equal(stage.resolvePrepContext().activeSide, 'BLUE');
  assert.deepEqual(stage.board.slots.RED[0].loadout, redBefore);

  // 在本队（BLUE）切换至打野（slot 1）、更换 F 技能、切换 S6 基石与经典符文页
  stage.handlePrepSlotSelect(1);
  stage.handlePrepSpellKeySelect('D');
  stage.handlePrepSpellPick('Ghost');
  stage.handlePrepPrimaryTree('RESOLVE');
  stage.handlePrepKeystone('strength_of_the_ages');
  stage.handlePrepSecondaryTree('CUNNING');
  stage.handlePrepRunePage('jg_ap_clear');

  const blueJg = stage.board.slots.BLUE[1].loadout;
  assert.equal(blueJg.spells[0], 'Ghost');
  assert.equal(blueJg.spells[1], 'Smite');
  assert.equal(blueJg.primaryTreeId, 'RESOLVE');
  assert.equal(blueJg.keystoneId, 'strength_of_the_ages');
  assert.equal(blueJg.secondaryTreeId, 'CUNNING');
  assert.equal(blueJg.runePageId, 'jg_ap_clear');
  assert.match(overlay.innerHTML, /时光之力/);
  assert.match(overlay.innerHTML, /法系打野页/);

  // 双人手动模式：支持蓝红切换
  stage.board.controllers = { BLUE: 'HUMAN', RED: 'HUMAN' };
  stage.render();
  assert.match(overlay.innerHTML, /data-prep-side="BLUE"/);
  assert.match(overlay.innerHTML, /data-prep-side="RED"/);
  stage.handlePrepSideSwitch('RED');
  assert.equal(stage.resolvePrepContext().activeSide, 'RED');

  // 观战双 AI 模式：只读总览，禁止修改
  stage.board.controllers = { BLUE: 'LOCAL_SMART', RED: 'LOCAL_SMART' };
  stage.render();
  assert.match(overlay.innerHTML, /data-prep-readonly="true"/);
  const redJgBefore = structuredClone(stage.board.slots.RED[1].loadout);
  stage.handlePrepSpellPick('Ignite');
  assert.deepEqual(stage.board.slots.RED[1].loadout, redJgBefore);
});

test('4. 酒馆指令导出联动 & dev_server.mjs 白名单对 /engine/loadout_rules.js 返回 HTTP 200', async (t) => {
  const stagePool = buildStageChampionPool(championsDict, s6Stage);
  const { blueTeam, redTeam } = makeTeams();
  const board = createBPBoardState({
    stagePool,
    blueTeam,
    redTeam,
    controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
  });
  runCompleteS6Draft(board);
  setSlotSummonerSpell(board, 'BLUE', 1, 'D', 'Flash');
  setSlotSummonerSpell(board, 'BLUE', 1, 'F', 'Smite');
  updateSlotRuneConfig(board, 'BLUE', 1, {
    primaryTreeId: 'RESOLVE',
    keystoneId: 'strength_of_the_ages',
    secondaryTreeId: 'CUNNING',
    runePageId: 'jg_as_armor',
  });
  completeBPBoard(board);

  const summary = formatSlotLoadoutSummary(board.slots.BLUE[1].loadout, s6Stage);
  assert.match(summary, /闪现\+惩戒/);
  assert.match(summary, /时光之力/);
  assert.match(summary, /打野刷野攻速页/);

  const directive = buildTavernBPDirective(board);
  assert.match(directive, /\[技能: 闪现\+惩戒｜天赋符文: 坚决·时光之力 \/ 诡诈 · 打野刷野攻速页\]/);

  // 验证 dev_server.mjs 白名单
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const { port } = server.address();
  const res = await fetch(`http://127.0.0.1:${port}/engine/loadout_rules.js`);
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.match(body, /export\s*\{[^}]*\bSUMMONER_SPELLS\b/);
  const dataRes = await fetch(`http://127.0.0.1:${port}/engine/loadout_data.js`);
  assert.equal(dataRes.status, 200);
  const dataBody = await dataRes.text();
  assert.match(dataBody, /export const SUMMONER_SPELLS/);
});
