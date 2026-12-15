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
const s6Stage = timelineStages.find((s) => s.id === 'S6_WORLDS') || timelineStages.find((s) => s.season === 'S6');
const s7WorldsStage = timelineStages.find((s) => s.id === 'S7_WORLDS');
const s7SpringStage = timelineStages.find((s) => s.id === 'S7_SPRING_REG');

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

function makeS7Teams() {
  const s7Teams = worldbookPresets.filter((p) => p.season === 'S7');
  const blueTeam = structuredClone(s7Teams[0] || worldbookPresets[0]);
  const redTeam = structuredClone(s7Teams[1] || worldbookPresets[1]);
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

test('1. S6 vs S7 严格隔离：S7 坚决系含巨像的勇气、严禁含时光之力，9+ 经典符文页与 S7 召唤师技能注释精准', () => {
  const s6Schema = getLoadoutSchemaForStage(s6Stage);
  const s7Schema = getLoadoutSchemaForStage(s7WorldsStage);

  assert.equal(s7Schema.season, 'S7');
  assert.equal(s7Schema.systemType, 'mastery_s7');
  assert.equal(s7Schema.systemLabel, 'S7 三系基石天赋（巨像/石裔/香炉版本）+ 经典符文页');
  assert.equal(s7Schema.isFallback, false);

  const s6ResolveIds = s6Schema.trees.find((t) => t.id === 'RESOLVE').keystones.map((k) => k.id);
  const s7ResolveIds = s7Schema.trees.find((t) => t.id === 'RESOLVE').keystones.map((k) => k.id);
  const s7AllKeystoneIds = s7Schema.trees.flatMap((t) => t.keystones.map((k) => k.id));

  assert.ok(s6ResolveIds.includes('strength_of_the_ages'), 'S6 保留时光之力');
  assert.ok(!s6ResolveIds.includes('courage_of_the_colossus'), 'S6 不含巨像的勇气');

  assert.ok(s7ResolveIds.includes('courage_of_the_colossus'), 'S7 必须包含巨像的勇气');
  assert.ok(s7ResolveIds.includes('grasp_of_the_undying'), 'S7 保留不灭之握');
  assert.ok(!s7AllKeystoneIds.includes('strength_of_the_ages'), 'S7 绝对不得包含 S6 专属时光之力');

  // 凶猛系战争热诚标注 AD、诡诈系风语者突出香炉版本
  const fervor = s7Schema.trees.find((t) => t.id === 'FEROCITY').keystones.find((k) => k.id === 'fervor_of_battle');
  const windspeaker = s7Schema.trees.find((t) => t.id === 'CUNNING').keystones.find((k) => k.id === 'windspeakers_blessing');
  assert.match(fervor.shortDesc, /攻击力|AD/);
  assert.match(fervor.shortDesc, /8 层/);
  assert.match(windspeaker.shortDesc, /香炉/);

  // 至少 9 套符文页且包含 3 套 S7 专属职业页
  assert.ok(s7Schema.runePages.length >= 9);
  const pageIds = s7Schema.runePages.map((p) => p.id);
  assert.ok(pageIds.includes('s7_sup_ardent_gp10'));
  assert.ok(pageIds.includes('s7_adc_warlord_as'));
  assert.ok(pageIds.includes('s7_tank_colossus'));

  // S7 召唤师技能版本说明
  const s7Spells = getSummonerSpellsForStage(s7WorldsStage);
  const exhaust = s7Spells.find((s) => s.id === 'Exhaust');
  const barrier = s7Spells.find((s) => s.id === 'Barrier');
  const heal = s7Spells.find((s) => s.id === 'Heal');
  assert.match(exhaust.activeNote, /7\.5/);
  assert.match(exhaust.activeNote, /移除减攻速/);
  assert.match(barrier.activeNote, /香炉/);
  assert.match(barrier.activeNote, /ADC/);
  assert.match(heal.activeNote, /软辅/);
  assert.match(heal.activeNote, /香炉/);
});

test('2. S7 7.5 补丁分水岭精确验收：7.3 (< 7.5) 为顽石契约+残血嗜血，7.18 (>= 7.5) 为石裔契约+充能盈能嗜血', () => {
  const pre75Stage = { ...s7SpringStage, patch: '7.3', patch_ordinal: 703 };
  const exact75Stage = { ...s7SpringStage, patch: '7.5', patch_ordinal: 705 };
  const worlds718Stage = { ...s7WorldsStage, patch: '7.18', patch_ordinal: 718 };

  const preSchema = getLoadoutSchemaForStage(pre75Stage);
  const preResolveIds = preSchema.trees.find((t) => t.id === 'RESOLVE').keystones.map((k) => k.id);
  const preWarlord = preSchema.trees.find((t) => t.id === 'FEROCITY').keystones.find((k) => k.id === 'warlords_bloodlust');

  assert.ok(preResolveIds.includes('bond_of_stone'), '7.3 坚决系必须保留顽石契约');
  assert.ok(!preResolveIds.includes('stoneborn_pact'), '7.3 坚决系不应提前出现石裔契约');
  assert.ok(!preResolveIds.includes('strength_of_the_ages'), '7.3 严禁出现时光之力');
  assert.match(preWarlord.shortDesc, /残血|生命偷取/);
  assert.doesNotMatch(preWarlord.shortDesc, /充能盈能/);

  for (const postStage of [exact75Stage, worlds718Stage]) {
    const postSchema = getLoadoutSchemaForStage(postStage);
    const postResolveIds = postSchema.trees.find((t) => t.id === 'RESOLVE').keystones.map((k) => k.id);
    const postWarlord = postSchema.trees.find((t) => t.id === 'FEROCITY').keystones.find((k) => k.id === 'warlords_bloodlust');
    const stoneborn = postSchema.trees.find((t) => t.id === 'RESOLVE').keystones.find((k) => k.id === 'stoneborn_pact');

    assert.ok(postResolveIds.includes('stoneborn_pact'), `${postStage.patch} 坚决系必须演化为石裔契约`);
    assert.ok(!postResolveIds.includes('bond_of_stone'), `${postStage.patch} 不再保留顽石契约`);
    assert.ok(!postResolveIds.includes('strength_of_the_ages'), `${postStage.patch} 严禁出现时光之力`);
    assert.match(stoneborn.shortDesc, /5%/);
    assert.match(stoneborn.shortDesc, /香炉/);
    assert.match(postWarlord.shortDesc, /充能|盈能/);
  }
});

test('3. S7 香炉版本智能默认推荐（S7_WORLDS 7.18）：软辅、坦克打野、充能嗜血 ADC 与硬辅', () => {
  // 软辅：迦娜 / 璐璐
  for (const cid of ['Janna', 'Lulu', 'Soraka', 'Karma', 'Nami', 'Sona']) {
    const loadout = createDefaultSlotLoadout({ assignedRole: 'Support', lockedChampId: cid }, s7WorldsStage, championsDict[cid]);
    assert.equal(loadout.season, 'S7');
    assert.equal(loadout.systemType, 'mastery_s7');
    assert.equal(loadout.keystoneId, 'windspeakers_blessing', `${cid} 应默认风语者的祝福`);
    assert.equal(loadout.runePageId, 's7_sup_ardent_gp10', `${cid} 应默认 S7 香炉极限跳钱页`);
    assert.deepEqual(loadout.spells, ['Flash', 'Heal'], `${cid} 在 7.18 香炉版本应默认闪现+治疗`);
  }

  // 坦克打野：猪妹 / 酒桶 / 扎克 / 皇子
  for (const cid of ['Sejuani', 'Gragas', 'Zac', 'JarvanIV']) {
    const loadout = createDefaultSlotLoadout({ assignedRole: 'Jungle', lockedChampId: cid }, s7WorldsStage, championsDict[cid]);
    assert.equal(loadout.keystoneId, 'courage_of_the_colossus', `${cid} 打野应默认巨像的勇气`);
    assert.notEqual(loadout.keystoneId, 'strength_of_the_ages', 'S7 绝不推荐时光之力');
    assert.deepEqual(loadout.spells, ['Flash', 'Smite']);
    assert.equal(loadout.runePageId, 's7_tank_colossus');
  }

  // 射手 ADC：女警 / 小炮 / 老鼠
  for (const cid of ['Caitlyn', 'Tristana', 'Twitch']) {
    const loadout = createDefaultSlotLoadout({ assignedRole: 'ADC', lockedChampId: cid }, s7WorldsStage, championsDict[cid]);
    assert.equal(loadout.keystoneId, 'warlords_bloodlust');
    assert.equal(loadout.runePageId, 's7_adc_warlord_as');
    assert.deepEqual(loadout.spells, ['Flash', 'Barrier']);
  }

  // 坦克硬辅：牛头/锤石/洛 推荐巨像；布隆在 7.18 推荐石裔契约，在 7.3 推荐顽石契约
  for (const cid of ['Alistar', 'Thresh', 'Rakan']) {
    const loadout = createDefaultSlotLoadout({ assignedRole: 'Support', lockedChampId: cid }, s7WorldsStage, championsDict[cid]);
    assert.equal(loadout.keystoneId, 'courage_of_the_colossus');
  }
  const braum718 = createDefaultSlotLoadout({ assignedRole: 'Support', lockedChampId: 'Braum' }, s7WorldsStage, championsDict.Braum);
  assert.equal(braum718.keystoneId, 'stoneborn_pact');
  const braum73 = createDefaultSlotLoadout({ assignedRole: 'Support', lockedChampId: 'Braum' }, { ...s7SpringStage, patch: '7.3', patch_ordinal: 703 }, championsDict.Braum);
  assert.equal(braum73.keystoneId, 'bond_of_stone');
});

test('4. S7 整备台 UI 与酒馆指令导出验证：SWAP 隐藏英雄池渲染 S7 整备台并写入 buildTavernBPDirective', (t) => {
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

  const { blueTeam, redTeam } = makeS7Teams();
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
      povConfig: { enabled: true, side: 'BLUE', role: 'Support' },
      soundEnabled: false,
      bgmEnabled: false,
      pace: 0,
    },
    s7WorldsStage,
  );
  stage.director?.pause();

  // 完成 S7 10-Ban BP 进入 SWAP 阶段
  runCompleteDraft(stage.board);
  assert.equal(stage.board.phase, 'SWAP');
  stage.render();

  // SWAP 隐藏英雄网格，渲染 S7 整备台与版本体系标题
  assert.doesNotMatch(overlay.innerHTML, /class="mc-champ-grid"/);
  assert.match(overlay.innerHTML, /data-prep-workbench/);
  assert.match(overlay.innerHTML, /S7 三系基石天赋（巨像\/石裔\/香炉版本）\+ 经典符文页/);
  assert.match(overlay.innerHTML, /data-prep-keystone-note/);

  // 槽位 1（打野）切换为巨像的勇气
  stage.handlePrepSlotSelect(1);
  stage.handlePrepPrimaryTree('RESOLVE');
  stage.handlePrepKeystone('courage_of_the_colossus');
  stage.handlePrepRunePage('s7_tank_colossus');
  assert.equal(stage.board.slots.BLUE[1].loadout.keystoneId, 'courage_of_the_colossus');
  assert.match(overlay.innerHTML, /巨像的勇气/);

  // 槽位 3（ADC）切换为屏障
  stage.handlePrepSlotSelect(3);
  stage.handlePrepSpellKeySelect('F');
  stage.handlePrepSpellPick('Barrier');
  assert.equal(stage.board.slots.BLUE[3].loadout.spells[1], 'Barrier');

  // 槽位 4（辅助）切换为石裔契约 + 治疗 + S7 香炉极限跳钱页
  stage.handlePrepSlotSelect(4);
  stage.handlePrepSpellKeySelect('F');
  stage.handlePrepSpellPick('Heal');
  stage.handlePrepPrimaryTree('RESOLVE');
  stage.handlePrepKeystone('stoneborn_pact');
  stage.handlePrepSecondaryTree('CUNNING');
  stage.handlePrepRunePage('s7_sup_ardent_gp10');

  const supLoadout = stage.board.slots.BLUE[4].loadout;
  assert.equal(supLoadout.spells[1], 'Heal');
  assert.equal(supLoadout.keystoneId, 'stoneborn_pact');
  assert.equal(supLoadout.runePageId, 's7_sup_ardent_gp10');
  assert.match(overlay.innerHTML, /石裔契约/);
  assert.match(overlay.innerHTML, /S7 香炉极限跳钱页/);

  completeBPBoard(stage.board);
  const supSummary = formatSlotLoadoutSummary(supLoadout, s7WorldsStage);
  assert.match(supSummary, /治疗/);
  assert.match(supSummary, /石裔契约/);
  assert.match(supSummary, /S7 香炉极限跳钱页/);

  const directive = buildTavernBPDirective(stage.board);
  assert.match(directive, /坚决·巨像的勇气/);
  assert.match(directive, /屏障/);
  assert.match(directive, /治疗｜天赋符文: 坚决·石裔契约 \/ 诡诈 · S7 香炉极限跳钱页/);
});
