import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  commitTurnAction,
  completeBPBoard,
  createBPBoardState,
} from '../engine/bp_board_state.js';
import { buildTavernBPDirective } from '../engine/directive_builder.js';
import {
  createDefaultSlotLoadout,
  formatSlotLoadoutSummary,
  getLoadoutSchemaForStage,
  resolveS8PathBonus,
  updateSlotRuneConfig,
} from '../engine/loadout_rules.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { PureBPStage } from '../ui/pure_bp_stage.js';

const loadJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const championsDict = loadJson('data/champions.json');
const timelineStages = loadJson('data/timeline_meta.json');
const worldbookPresets = loadJson('data/worldbook_presets.json');
const s8SpringStage = timelineStages.find((s) => s.id === 'S8_SPRING_REG') || timelineStages.find((s) => s.season === 'S8');
const s8WorldsStage = timelineStages.find((s) => s.id === 'S8_WORLDS');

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

function makeS8Teams() {
  const s8Teams = worldbookPresets.filter((p) => p.season === 'S8');
  const blueTeam = structuredClone(s8Teams[0] || worldbookPresets[0]);
  const redTeam = structuredClone(s8Teams[1] || worldbookPresets[1]);
  return { blueTeam, redTeam };
}

function runCompleteDraft(board) {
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

test('1. S8 符文重铸结构与严格隔离：五系完整、hasStatShards=false、无经典符文页、严禁含 S6/S7 旧基石', () => {
  const schema = getLoadoutSchemaForStage(s8WorldsStage);

  assert.equal(schema.season, 'S8');
  assert.equal(schema.systemType, 'runes_s8');
  assert.equal(schema.systemLabel, 'S8 符文重铸 · 五系主副符文（树系绑定属性）');
  assert.equal(schema.hasStatShards, false);
  assert.equal(schema.isFallback, false);
  assert.deepEqual(schema.runePages, []);

  const treeIds = schema.trees.map((t) => t.id);
  assert.deepEqual(treeIds, ['PRECISION', 'DOMINATION', 'SORCERY', 'RESOLVE', 'INSPIRATION']);

  for (const tree of schema.trees) {
    assert.ok(tree.keystones.length >= 3, `${tree.id} 至少包含 3 个基石`);
    assert.equal(tree.minorRows.length, 3, `${tree.id} 必须包含 3 行小符文`);
    for (const row of tree.minorRows) {
      assert.ok(row.length >= 3, `${tree.id} 每行小符文至少 3 项`);
    }
  }

  const allKeystoneIds = schema.trees.flatMap((t) => t.keystones.map((k) => k.id));
  assert.ok(!allKeystoneIds.includes('strength_of_the_ages'), 'S8 严禁包含 S6 时光之力');
  assert.ok(!allKeystoneIds.includes('courage_of_the_colossus'), 'S8 严禁包含 S7 巨像的勇气');
  assert.ok(!allKeystoneIds.includes('stoneborn_pact'), 'S8 严禁包含 S7 石裔契约');
});

test('2. S8 补丁门控精确验收：8.4 vs 8.8 vs 8.19（征服者/丛刃/终极技能帽->灵光披风/启封的秘籍重做）', () => {
  const stage82 = { ...s8SpringStage, patch: '8.2', patch_ordinal: 802 };
  const stage84 = { ...s8SpringStage, patch: '8.4', patch_ordinal: 804 };
  const stage88 = { ...s8SpringStage, patch: '8.8', patch_ordinal: 808 };
  const stage819 = { ...s8WorldsStage, patch: '8.19', patch_ordinal: 819 };

  // 8.2 (< 8.4): 坚决行 1 为坚定而非骸骨镀层
  const schema82 = getLoadoutSchemaForStage(stage82);
  const res82Row0 = schema82.trees.find((t) => t.id === 'RESOLVE').minorRows[0].map((r) => r.id);
  assert.ok(res82Row0.includes('unflinching'));
  assert.ok(!res82Row0.includes('bone_plating'));

  // 8.4: 无征服者、无丛刃、巫术行 1 为终极技能帽、坚决行 1 解锁骸骨镀层、启封的秘籍为降 CD 版
  const schema84 = getLoadoutSchemaForStage(stage84);
  const prec84 = schema84.trees.find((t) => t.id === 'PRECISION').keystones.map((k) => k.id);
  const dom84 = schema84.trees.find((t) => t.id === 'DOMINATION').keystones.map((k) => k.id);
  const sorc84Row0 = schema84.trees.find((t) => t.id === 'SORCERY').minorRows[0].map((r) => r.id);
  const res84Row0 = schema84.trees.find((t) => t.id === 'RESOLVE').minorRows[0].map((r) => r.id);
  const spellbook84 = schema84.trees.find((t) => t.id === 'INSPIRATION').keystones.find((k) => k.id === 'unsealed_spellbook');

  assert.ok(!prec84.includes('conqueror'), '8.4 不应出现征服者');
  assert.ok(!dom84.includes('hail_of_blades'), '8.4 不应出现丛刃');
  assert.ok(sorc84Row0.includes('the_ultimate_hat'), '8.4 巫术行 1 应为终极技能帽');
  assert.ok(!sorc84Row0.includes('nimbus_cloak'), '8.4 巫术行 1 不应出现灵光披风');
  assert.ok(res84Row0.includes('bone_plating'), '8.4 坚决行 1 应解锁骸骨镀层');
  assert.match(spellbook84.shortDesc, /冷却缩减|降 CD/);

  // 8.8 (8.6~8.10): 解锁征服者，仍无丛刃，仍为终极技能帽与降 CD 版秘籍
  const schema88 = getLoadoutSchemaForStage(stage88);
  const prec88 = schema88.trees.find((t) => t.id === 'PRECISION').keystones.map((k) => k.id);
  const dom88 = schema88.trees.find((t) => t.id === 'DOMINATION').keystones.map((k) => k.id);
  const conq88 = schema88.trees.find((t) => t.id === 'PRECISION').keystones.find((k) => k.id === 'conqueror');
  assert.ok(prec88.includes('conqueror'), '8.8 必须解锁征服者');
  assert.match(conq88.shortDesc, /20%/);
  assert.match(conq88.shortDesc, /真实伤害/);
  assert.ok(!dom88.includes('hail_of_blades'), '8.8 仍不应出现丛刃');

  // 8.19 (S8 仁川世界赛): 同时拥有征服者与丛刃、终极猎手、灵光披风、8.9 重做版启封的秘籍
  const schema819 = getLoadoutSchemaForStage(stage819);
  const prec819 = schema819.trees.find((t) => t.id === 'PRECISION').keystones.map((k) => k.id);
  const dom819 = schema819.trees.find((t) => t.id === 'DOMINATION').keystones.map((k) => k.id);
  const dom819Row2 = schema819.trees.find((t) => t.id === 'DOMINATION').minorRows[2].map((r) => r.id);
  const sorc819Row0 = schema819.trees.find((t) => t.id === 'SORCERY').minorRows[0].map((r) => r.id);
  const spellbook819 = schema819.trees.find((t) => t.id === 'INSPIRATION').keystones.find((k) => k.id === 'unsealed_spellbook');

  assert.ok(prec819.includes('conqueror'), '8.19 必须包含征服者');
  assert.ok(dom819.includes('hail_of_blades'), '8.19 必须包含丛刃');
  assert.ok(dom819Row2.includes('ultimate_hunter'), '8.19 主宰行 3 应包含终极猎手');
  assert.ok(sorc819Row0.includes('nimbus_cloak'), '8.19 巫术行 1 应为灵光披风');
  assert.ok(!sorc819Row0.includes('the_ultimate_hat'), '8.19 不再包含终极技能帽');
  assert.match(spellbook819.shortDesc, /8\.9|单次切换/);
});

test('3. 主副系小符文约束、智能推荐与树系属性计算（resolveS8PathBonus）', () => {
  const stage84 = { ...s8SpringStage, patch: '8.4', patch_ordinal: 804 };
  const stage819 = { ...s8WorldsStage, patch: '8.19', patch_ordinal: 819 };

  // 智能推荐补丁门控：战士在 8.19 默认征服者，在 8.4 回退为强攻
  const irelia819 = createDefaultSlotLoadout({ assignedRole: 'Top', lockedChampId: 'Irelia' }, stage819, championsDict.Irelia);
  const irelia84 = createDefaultSlotLoadout({ assignedRole: 'Top', lockedChampId: 'Irelia' }, stage84, championsDict.Irelia);
  assert.equal(irelia819.runes.keystone, 'conqueror');
  assert.equal(irelia84.runes.keystone, 'press_the_attack');
  assert.equal(irelia819.runes.primaryMinors.length, 3);
  assert.equal(irelia819.runes.secondaryMinors.length, 2);
  assert.notEqual(irelia819.runes.primaryTree, irelia819.runes.secondaryTree);

  // 构造棋盘检验 updateSlotRuneConfig 对主副系小符文与同行冲突的自动规范化
  const { blueTeam, redTeam } = makeS8Teams();
  const stagePool = buildStageChampionPool(championsDict, stage819);
  const board = createBPBoardState({ stagePool, blueTeam, redTeam });
  const schema = getLoadoutSchemaForStage(stage819);

  // 设为主宰 + 巫术
  updateSlotRuneConfig(board, 'BLUE', 2, {
    primaryTreeId: 'DOMINATION',
    keystoneId: 'electrocute',
    primaryMinors: ['sudden_impact', 'eyeball_collection', 'ravenous_hunter'],
    secondaryTreeId: 'SORCERY',
    secondaryMinors: ['manaflow_band', 'scorch'],
  });

  const midLoadout = board.slots.BLUE[2].loadout;
  assert.equal(midLoadout.runes.primaryTree, 'DOMINATION');
  assert.equal(midLoadout.runes.keystone, 'electrocute');
  assert.deepEqual(midLoadout.runes.primaryMinors, ['sudden_impact', 'eyeball_collection', 'ravenous_hunter']);
  assert.equal(midLoadout.runes.secondaryTree, 'SORCERY');
  assert.deepEqual(midLoadout.runes.secondaryMinors, ['manaflow_band', 'scorch']);

  // 尝试给副系传同一行的两个符文 -> 自动规范化为 2 个不同行
  updateSlotRuneConfig(board, 'BLUE', 2, {
    secondaryMinors: ['nullifying_orb', 'manaflow_band'],
  });
  const sorcTree = schema.trees.find((t) => t.id === 'SORCERY');
  const secRows = midLoadout.runes.secondaryMinors.map((id) =>
    sorcTree.minorRows.findIndex((row) => row.some((r) => r.id === id)),
  );
  assert.equal(secRows.length, 2);
  assert.notEqual(secRows[0], secRows[1], '副系两枚小符文必须来自不同行');

  // 将主系切换为当前副系 SORCERY -> 副系自动切换避免冲突
  updateSlotRuneConfig(board, 'BLUE', 2, { primaryTreeId: 'SORCERY' });
  assert.equal(midLoadout.runes.primaryTree, 'SORCERY');
  assert.notEqual(midLoadout.runes.secondaryTree, 'SORCERY');
  assert.equal(midLoadout.runes.primaryMinors.length, 3);
  assert.equal(midLoadout.runes.secondaryMinors.length, 2);

  // resolveS8PathBonus 返回非空史实属性描述
  const pDom = resolveS8PathBonus('PRECISION', 'DOMINATION');
  const sIns = resolveS8PathBonus('SORCERY', 'INSPIRATION');
  const rPre = resolveS8PathBonus('RESOLVE', 'PRECISION');
  const iPre = resolveS8PathBonus('INSPIRATION', 'PRECISION');
  assert.match(pDom, /攻击速度/);
  assert.match(pDom, /适应之力/);
  assert.match(sIns, /适应之力/);
  assert.match(sIns, /20%/);
  assert.match(rPre, /生命值/);
  assert.match(iPre, /药水/);
});

test('4. S8 整备台 UI 交互与酒馆指令导出：隐藏英雄池、渲染五系编辑器（无经典符文页）、可切征服者/行窃预兆并写入指令', (t) => {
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

  const { blueTeam, redTeam } = makeS8Teams();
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
      povConfig: { enabled: true, side: 'BLUE', role: 'Top' },
      soundEnabled: false,
      bgmEnabled: false,
      pace: 0,
    },
    s8WorldsStage,
  );
  stage.director?.pause();

  runCompleteDraft(stage.board);
  assert.equal(stage.board.phase, 'SWAP');
  stage.render();

  // SWAP 隐藏英雄网格，渲染 S8 五系符文重铸编辑器，且无经典符文页下拉
  assert.doesNotMatch(overlay.innerHTML, /class="mc-champ-grid"/);
  assert.match(overlay.innerHTML, /data-prep-workbench/);
  assert.match(overlay.innerHTML, /S8 符文重铸 · 五系主副符文（树系绑定属性）/);
  assert.match(overlay.innerHTML, /data-prep-primary-minor/);
  assert.match(overlay.innerHTML, /data-prep-secondary-minor/);
  assert.match(overlay.innerHTML, /data-prep-path-bonus/);
  assert.match(overlay.innerHTML, /data-prep-keystone-note/);
  assert.doesNotMatch(overlay.innerHTML, /data-prep-rune-page/);

  // 槽位 0（上单）切换为 精密·征服者 + 自定义主副小符文
  stage.handlePrepSlotSelect(0);
  stage.handlePrepPrimaryTree('PRECISION');
  stage.handlePrepKeystone('conqueror');
  stage.handlePrepPrimaryMinor(0, 'triumph');
  stage.handlePrepPrimaryMinor(1, 'legend_tenacity');
  stage.handlePrepPrimaryMinor(2, 'last_stand');
  stage.handlePrepSecondaryTree('RESOLVE');
  stage.handlePrepSecondaryMinor(0, 'bone_plating');
  stage.handlePrepSecondaryMinor(1, 'chrysalis');

  const topLoadout = stage.board.slots.BLUE[0].loadout;
  assert.equal(topLoadout.runes.keystone, 'conqueror');
  assert.deepEqual(topLoadout.runes.primaryMinors, ['triumph', 'legend_tenacity', 'last_stand']);
  assert.equal(topLoadout.runes.secondaryTree, 'RESOLVE');
  assert.deepEqual(topLoadout.runes.secondaryMinors, ['bone_plating', 'chrysalis']);
  assert.match(overlay.innerHTML, /征服者/);
  assert.match(overlay.innerHTML, /S8 树系属性加成（无独立碎片）/);

  // 槽位 3（ADC）切换为 启迪·行窃预兆
  stage.handlePrepSlotSelect(3);
  stage.handlePrepPrimaryTree('INSPIRATION');
  stage.handlePrepKeystone('kleptomancy');
  stage.handlePrepPrimaryMinor(0, 'magical_footwear');
  stage.handlePrepPrimaryMinor(1, 'biscuit_delivery');
  stage.handlePrepPrimaryMinor(2, 'cosmic_insight');
  stage.handlePrepSecondaryTree('SORCERY');
  stage.handlePrepSecondaryMinor(0, 'manaflow_band');
  stage.handlePrepSecondaryMinor(1, 'transcendence');

  const adcLoadout = stage.board.slots.BLUE[3].loadout;
  assert.equal(adcLoadout.runes.keystone, 'kleptomancy');

  const topSummary = formatSlotLoadoutSummary(topLoadout, s8WorldsStage);
  assert.match(topSummary, /精密\(征服者:凯旋\/传说：韧性\/坚毅不倒\) \/ 坚决\(骸骨镀层\/蛹化\)/);

  completeBPBoard(stage.board);
  const directive = buildTavernBPDirective(stage.board);
  assert.match(directive, /精密\(征服者:凯旋\/传说：韧性\/坚毅不倒\) \/ 坚决\(骸骨镀层\/蛹化\)/);
  assert.match(directive, /启迪\(行窃预兆:神奇之鞋\/饼干配送\/星界洞悉\) \/ 巫术\(法力流系带\/超然\)/);
});
