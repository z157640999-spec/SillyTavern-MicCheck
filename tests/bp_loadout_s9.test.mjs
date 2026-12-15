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
  S9_STAT_SHARD_ROWS,
  createDefaultSlotLoadout,
  formatSlotLoadoutDirective,
  formatSlotLoadoutSummary,
  getLoadoutSchemaForStage,
  getSummonerSpellsForStage,
  setSlotSummonerSpell,
  updateSlotRuneConfig,
} from '../engine/loadout_rules.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { PureBPStage } from '../ui/pure_bp_stage.js';

const loadJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const championsDict = loadJson('data/champions.json');
const timelineStages = loadJson('data/timeline_meta.json');
const worldbookPresets = loadJson('data/worldbook_presets.json');
const s9SpringStage = timelineStages.find((s) => s.id === 'S9_SPRING_REG') || timelineStages.find((s) => s.season === 'S9');
const s9WorldsStage = timelineStages.find((s) => s.id === 'S9_WORLDS');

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

function makeS9Teams() {
  const s9Teams = worldbookPresets.filter((p) => p.season === 'S9');
  const blueTeam = structuredClone(s9Teams[0] || worldbookPresets[0]);
  const redTeam = structuredClone(s9Teams[1] || worldbookPresets[1]);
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

test('1. S9 体系结构与 S8 精准差异验收：独立三行属性碎片、护盾猛击替代蛹化、灵光披风与不可取消传送', () => {
  const schema = getLoadoutSchemaForStage(s9WorldsStage);

  assert.equal(schema.season, 'S9');
  assert.equal(schema.systemType, 'runes_s9');
  assert.equal(schema.systemLabel, 'S9 符文重铸 · 五系主副符文 + 独立三行属性碎片');
  assert.equal(schema.hasStatShards, true);
  assert.equal(schema.isFallback, false);
  assert.deepEqual(schema.runePages, []);

  // 3 行独立属性碎片完整校验
  assert.equal(S9_STAT_SHARD_ROWS.length, 3);
  assert.deepEqual(schema.statShardRows, S9_STAT_SHARD_ROWS);
  assert.deepEqual(
    schema.statShardRows[0].options.map((o) => o.id),
    ['adaptive_off', 'attack_speed', 'scaling_cdr'],
  );
  assert.deepEqual(
    schema.statShardRows[1].options.map((o) => o.id),
    ['adaptive_flex', 'armor_flex', 'mr_flex'],
  );
  assert.deepEqual(
    schema.statShardRows[2].options.map((o) => o.id),
    ['scaling_hp', 'armor_def', 'mr_def'],
  );

  // 坚决系：行 1 新增护盾猛击，行 2 含骸骨镀层且彻底移除 S8 专属蛹化
  const resolveTree = schema.trees.find((t) => t.id === 'RESOLVE');
  const resolveRow0 = resolveTree.minorRows[0].map((r) => r.id);
  const resolveRow1 = resolveTree.minorRows[1].map((r) => r.id);
  const resolveAllMinors = resolveTree.minorRows.flat().map((r) => r.id);
  assert.ok(resolveRow0.includes('shield_bash'), 'S9 坚决行 1 必须包含护盾猛击');
  assert.ok(resolveRow1.includes('bone_plating'), 'S9 坚决行 2 应包含骸骨镀层');
  assert.ok(!resolveAllMinors.includes('chrysalis'), 'S9 坚决系严禁包含已移除的 S8 蛹化');

  // 巫术系行 1 固定为灵光披风，不含终极技能帽
  const sorceryRow0 = schema.trees.find((t) => t.id === 'SORCERY').minorRows[0].map((r) => r.id);
  assert.deepEqual(sorceryRow0, ['nullifying_orb', 'manaflow_band', 'nimbus_cloak']);
  assert.ok(!sorceryRow0.includes('the_ultimate_hat'));

  // 主宰系：黑暗收割为 8.23 低血量收割重做版，含丛刃与终极猎手
  const domTree = schema.trees.find((t) => t.id === 'DOMINATION');
  const darkHarvest = domTree.keystones.find((k) => k.id === 'dark_harvest');
  assert.ok(domTree.keystones.some((k) => k.id === 'hail_of_blades'));
  assert.ok(domTree.minorRows[2].some((r) => r.id === 'ultimate_hunter'));
  assert.match(darkHarvest.shortDesc, /8\.23|低生命值/);

  // 启迪系：行窃预兆标注 S9 最后绝唱
  const klepto = schema.trees.find((t) => t.id === 'INSPIRATION').keystones.find((k) => k.id === 'kleptomancy');
  assert.match(klepto.shortDesc, /S9.*绝唱|绝唱/);

  // Teleport S9 召唤师技能说明包含 4 秒与不可取消提示
  const spells = getSummonerSpellsForStage(s9WorldsStage);
  const tp = spells.find((sp) => sp.id === 'Teleport');
  assert.ok(tp);
  assert.match(tp.activeNote, /4\s*秒/);
  assert.match(tp.activeNote, /不可/);
});

test('2. S9 9.4 补丁分水岭精确验收：9.2（延续版）vs 9.19（巴黎世界赛 9.4 叠层真伤治疗版）', () => {
  const stage92 = { ...s9SpringStage, patch: '9.2', patch_ordinal: 902 };
  const stage919 = { ...s9WorldsStage, patch: '9.19', patch_ordinal: 919 };

  const schema92 = getLoadoutSchemaForStage(stage92);
  const schema919 = getLoadoutSchemaForStage(stage919);

  const conq92 = schema92.trees.find((t) => t.id === 'PRECISION').keystones.find((k) => k.id === 'conqueror');
  const conq919 = schema919.trees.find((t) => t.id === 'PRECISION').keystones.find((k) => k.id === 'conqueror');

  assert.ok(conq92 && conq919, 'S9 全季均应提供征服者基石');
  assert.equal(schema92.isPost94, false);
  assert.equal(schema919.isPost94, true);

  // 9.2 (< 9.4)：战斗 4 秒 + 20% 真实伤害，不含 9.4 重做治疗
  assert.match(conq92.shortDesc, /4\s*秒/);
  assert.match(conq92.shortDesc, /20%/);
  assert.doesNotMatch(conq92.shortDesc, /治疗|回血/);

  // 9.19 (>= 9.4)：5 层叠满 + 真伤 + 治疗/回血
  assert.match(conq919.shortDesc, /9\.4/);
  assert.match(conq919.shortDesc, /5\s*层/);
  assert.match(conq919.shortDesc, /治疗|回血/);
});

test('3. 3 行独立属性碎片约束与默认推荐：自动分配合法碎片、逐行切换互不干扰且拦截非法 ID', () => {
  const stage919 = { ...s9WorldsStage, patch: '9.19', patch_ordinal: 919 };

  // ADC / 法师 / 坦克默认推荐自动生成 3 枚合法碎片
  const kaisaAdc = createDefaultSlotLoadout({ assignedRole: 'ADC', lockedChampId: 'Kaisa' }, stage919, championsDict.Kaisa);
  const syndraMid = createDefaultSlotLoadout({ assignedRole: 'Mid', lockedChampId: 'Syndra' }, stage919, championsDict.Syndra);
  const ornnTop = createDefaultSlotLoadout({ assignedRole: 'Top', lockedChampId: 'Ornn' }, stage919, championsDict.Ornn);

  for (const loadout of [kaisaAdc, syndraMid, ornnTop]) {
    assert.equal(loadout.systemType, 'runes_s9');
    assert.equal(loadout.runes.statShards.length, 3);
    loadout.runes.statShards.forEach((id, rowIdx) => {
      assert.ok(
        S9_STAT_SHARD_ROWS[rowIdx].options.some((opt) => opt.id === id),
        `第 ${rowIdx + 1} 行默认碎片 ${id} 必须合法`,
      );
    });
  }
  assert.deepEqual(kaisaAdc.runes.statShards, ['attack_speed', 'adaptive_flex', 'armor_def']);
  assert.deepEqual(ornnTop.runes.statShards, ['attack_speed', 'armor_flex', 'scaling_hp']);

  // 在棋盘上测试逐行修改与非法 ID 拦截
  const { blueTeam, redTeam } = makeS9Teams();
  const stagePool = buildStageChampionPool(championsDict, stage919);
  const board = createBPBoardState({ stagePool, blueTeam, redTeam });

  updateSlotRuneConfig(board, 'BLUE', 3, {
    statShards: ['attack_speed', 'adaptive_flex', 'armor_def'],
  });
  const adcLoadout = board.slots.BLUE[3].loadout;
  assert.deepEqual(adcLoadout.runes.statShards, ['attack_speed', 'adaptive_flex', 'armor_def']);

  // 仅修改第 2 行（灵活 -> 护甲），其他两行保持不变
  updateSlotRuneConfig(board, 'BLUE', 3, { statShardRow: 1, statShardId: 'armor_flex' });
  assert.deepEqual(adcLoadout.runes.statShards, ['attack_speed', 'armor_flex', 'armor_def']);

  // 仅修改第 3 行（防御 -> 魔抗），其他两行保持不变
  updateSlotRuneConfig(board, 'BLUE', 3, { statShardRow: 2, statShardId: 'mr_def' });
  assert.deepEqual(adcLoadout.runes.statShards, ['attack_speed', 'armor_flex', 'mr_def']);

  // 传入非法 ID 与跨行 ID（把防御行 armor_def 传给进攻行 0）均应被拦截
  updateSlotRuneConfig(board, 'BLUE', 3, { statShardRow: 0, statShardId: 'invalid_shard_id' });
  updateSlotRuneConfig(board, 'BLUE', 3, { statShardRow: 0, statShardId: 'armor_def' });
  updateSlotRuneConfig(board, 'BLUE', 3, { statShardRow: 9, statShardId: 'scaling_hp' });
  assert.deepEqual(adcLoadout.runes.statShards, ['attack_speed', 'armor_flex', 'mr_def']);

  // 摘要与指令完整包含属性碎片简写
  const summary = formatSlotLoadoutSummary(adcLoadout, stage919);
  const directivePart = formatSlotLoadoutDirective(adcLoadout, stage919);
  assert.match(summary, /碎片: \+10%攻速\/\+6护甲\/\+8魔抗/);
  assert.match(directivePart, /碎片: \+10%攻速\/\+6护甲\/\+8魔抗/);
});

test('4. S9 整备台 UI 交互与酒馆指令导出：隐藏英雄池、渲染三行碎片选择器（无 S8 树系属性条）并写入指令', (t) => {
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

  const { blueTeam, redTeam } = makeS9Teams();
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
    s9WorldsStage,
  );
  stage.director?.pause();

  runCompleteDraft(stage.board);
  assert.equal(stage.board.phase, 'SWAP');
  stage.render();

  // SWAP 隐藏英雄池，渲染五系主副符文 + S9 三行独立属性碎片选择器，不渲染 S8 树系属性条与经典符文页
  assert.doesNotMatch(overlay.innerHTML, /class="mc-champ-grid"/);
  assert.match(overlay.innerHTML, /data-prep-workbench/);
  assert.match(overlay.innerHTML, /S9 符文重铸 · 五系主副符文 \+ 独立三行属性碎片/);
  assert.match(overlay.innerHTML, /data-prep-stat-shards/);
  assert.match(overlay.innerHTML, /data-prep-stat-shard="1"/);
  assert.match(overlay.innerHTML, /data-shard-row="0"/);
  assert.match(overlay.innerHTML, /data-shard-row="1"/);
  assert.match(overlay.innerHTML, /data-shard-row="2"/);
  assert.doesNotMatch(overlay.innerHTML, /data-prep-path-bonus/);
  assert.doesNotMatch(overlay.innerHTML, /data-prep-rune-page/);

  // 槽位 0（上单）切换为 闪现+传送 · 精密·征服者 + 坚决(护盾猛击/骸骨镀层) + 3 行碎片
  stage.handlePrepSlotSelect(0);
  setSlotSummonerSpell(stage.board, 'BLUE', 0, 'D', 'Flash');
  setSlotSummonerSpell(stage.board, 'BLUE', 0, 'F', 'Teleport');
  stage.handlePrepPrimaryTree('PRECISION');
  stage.handlePrepKeystone('conqueror');
  stage.handlePrepPrimaryMinor(0, 'triumph');
  stage.handlePrepPrimaryMinor(1, 'legend_tenacity');
  stage.handlePrepPrimaryMinor(2, 'last_stand');
  stage.handlePrepSecondaryTree('RESOLVE');
  stage.handlePrepSecondaryMinor(0, 'shield_bash');
  stage.handlePrepSecondaryMinor(1, 'bone_plating');
  stage.handlePrepStatShard(0, 'attack_speed');
  stage.handlePrepStatShard(1, 'adaptive_flex');
  stage.handlePrepStatShard(2, 'armor_def');

  const topLoadout = stage.board.slots.BLUE[0].loadout;
  assert.equal(topLoadout.runes.keystone, 'conqueror');
  assert.deepEqual(topLoadout.runes.secondaryMinors, ['shield_bash', 'bone_plating']);
  assert.deepEqual(topLoadout.runes.statShards, ['attack_speed', 'adaptive_flex', 'armor_def']);
  assert.match(overlay.innerHTML, /mc-prep-shard-btn is-selected[\s\S]*data-shard-row="0"[\s\S]*data-shard-id="attack_speed"/);

  // 槽位 3（ADC）切换为 启迪·行窃预兆 + 3 行碎片
  stage.handlePrepSlotSelect(3);
  stage.handlePrepPrimaryTree('INSPIRATION');
  stage.handlePrepKeystone('kleptomancy');
  stage.handlePrepPrimaryMinor(0, 'magical_footwear');
  stage.handlePrepPrimaryMinor(1, 'biscuit_delivery');
  stage.handlePrepPrimaryMinor(2, 'cosmic_insight');
  stage.handlePrepSecondaryTree('SORCERY');
  stage.handlePrepSecondaryMinor(0, 'manaflow_band');
  stage.handlePrepSecondaryMinor(1, 'transcendence');
  stage.handlePrepStatShard(0, 'scaling_cdr');
  stage.handlePrepStatShard(1, 'adaptive_flex');
  stage.handlePrepStatShard(2, 'scaling_hp');

  completeBPBoard(stage.board);
  const directive = buildTavernBPDirective(stage.board);
  assert.match(directive, /闪现\+传送/);
  assert.match(directive, /精密\(征服者:凯旋\/传说：韧性\/坚毅不倒\) \/ 坚决\(护盾猛击\/骸骨镀层\)｜碎片: \+10%攻速\/\+9适应之力\/\+6护甲/);
  assert.match(directive, /启迪\(行窃预兆:神奇之鞋\/饼干配送\/星界洞悉\) \/ 巫术\(法力流系带\/超然\)｜碎片: \+1-10%成长冷却\/\+9适应之力\/\+15-90成长生命/);
});
