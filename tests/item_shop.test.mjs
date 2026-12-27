import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROLES } from '../engine/match_sim/economy.js';
import {
  INVENTORY_SLOTS,
  ITEM_TIERS,
  buyItem,
  commitInventory,
  consumeSlot,
  createInventory,
  createItemCatalog,
  filterItems,
  getBuildTree,
  getItem,
  getRoleRecommendations,
  quotePurchase,
  searchItems,
  sellSlot,
  setEarnedGold,
  setTrinket,
  toCombatStatePatch,
  toPowerFacts,
  undoLastAction,
} from '../engine/match_sim/item_shop.js';
import { compilePowerProfiles, evaluatePlayerPower } from '../engine/match_sim/power_model.js';
import { replayS6, s6BuffPower } from '../engine/match_sim/s6_environment.js';
import { createMatch } from '../engine/match_sim/index.js';
import { s6FarmRoute } from '../scripts/s6_farm_route.mjs';
import { S6_ITEM_ICON_PUBLIC_PATHS, S6_ITEM_IDS } from '../ui/item_shop_icons.js';
import { renderItemShopHtml } from '../ui/item_shop.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rawCatalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'items_s6_6_18.json'), 'utf8'));
const catalog = createItemCatalog(rawCatalog);

function assertInvariants(inv) {
  assert(inv.earnedGold >= 0 && Number.isSafeInteger(inv.earnedGold));
  assert(inv.spentGold >= 0 && Number.isSafeInteger(inv.spentGold));
  assert(inv.spentGold <= inv.earnedGold);
  assert(inv.realizedLoss >= 0 && Number.isSafeInteger(inv.realizedLoss));
  assert(inv.pocketGold >= 0 && Number.isSafeInteger(inv.pocketGold));
  assert.equal(inv.spentGold + inv.pocketGold + inv.realizedLoss, inv.earnedGold);
  assert.equal(inv.slots.length, INVENTORY_SLOTS);
}

test('S6 item catalog: integrity, zero dangling links, offline icons, no mythics', () => {
  assert.equal(rawCatalog.version, '6.18.1');
  assert(catalog.items.length >= 160);
  assert.equal(S6_ITEM_IDS.length, catalog.items.length);
  assert.equal(S6_ITEM_ICON_PUBLIC_PATHS.length, catalog.items.length);

  const idSet = new Set(catalog.items.map((it) => it.id));
  for (const item of catalog.items) {
    assert(ITEM_TIERS.includes(item.tier), `invalid tier: ${item.id} ${item.tier}`);
    assert.notEqual(item.tier, 'MYTHIC');
    assert.equal(/<[^>]+>/.test(item.description), false, `html tag left in ${item.id}`);
    assert(item.gold.sell <= item.gold.total, `sell > total for ${item.id}`);
    assert.equal(item.image, `/assets/items/6.18/${item.id}.png`);
    for (const ref of [...item.from, ...item.into]) {
      assert(idSet.has(ref), `dangling ref ${item.id} -> ${ref}`);
    }
    const iconPath = path.join(ROOT, item.image.slice(1));
    assert(fs.existsSync(iconPath), `missing icon: ${iconPath}`);
    assert(fs.statSync(iconPath).size > 0, `empty icon: ${iconPath}`);
    assert(S6_ITEM_ICON_PUBLIC_PATHS.includes(item.image));
  }
});

test('S6 shop: duplicate component deduction & multi-tier synthesis (IE, Trinity, Deathcap, Cleaver)', () => {
  // 黑色切割者 (3071) 配方: 3044 (1028+1036) + 3133 (1036+1036)
  let inv = createInventory({ earnedGold: 5000 });
  const before = structuredClone(inv);
  inv = buyItem(catalog, inv, '1036'); // 长剑 350
  inv = buyItem(catalog, inv, '1036'); // 第二把长剑 350
  inv = buyItem(catalog, inv, '1028'); // 红水晶 400
  assert.deepEqual(before.slots.filter(Boolean), []); // 不可变性
  assert.equal(inv.spentGold, 1100);
  assertInvariants(inv);

  const bcQuote = quotePurchase(catalog, inv, '3071');
  assert.equal(bcQuote.canBuy, true);
  assert.equal(bcQuote.creditedGold, 1100);
  assert.equal(bcQuote.effectiveCost, 3100 - 1100);
  assert.equal(bcQuote.consumedSlots.length, 3);
  assert.equal(bcQuote.resultingSlotCount, 1);

  inv = buyItem(catalog, inv, '3071');
  assert.equal(inv.slots.filter(Boolean).length, 1);
  assert.equal(inv.spentGold, 3100);
  assertInvariants(inv);

  // 无尽之刃 (3031) 多件合成
  let ieInv = createInventory({ earnedGold: 4000 });
  const ie = getItem(catalog, '3031');
  ieInv = buyItem(catalog, ieInv, '1038'); // 暴风之剑 1300
  ieInv = buyItem(catalog, ieInv, '1037'); // 十字镐 875
  const ieQuote = quotePurchase(catalog, ieInv, '3031');
  assert.equal(ieQuote.creditedGold, 2175);
  assert.equal(ieQuote.effectiveCost, ie.gold.total - 2175);
  ieInv = buyItem(catalog, ieInv, '3031');
  assert.equal(ieInv.spentGold, ie.gold.total);
  assert.deepEqual(toPowerFacts(catalog, ieInv).coreItems, ['3031']);
  assertInvariants(ieInv);

  // 三相之力 (3078) 多级递归合成（小件散买也能全额抵扣）
  let tfInv = createInventory({ earnedGold: 5000 });
  const tf = getItem(catalog, '3078');
  tfInv = buyItem(catalog, tfInv, '1042'); // 短剑 300
  tfInv = buyItem(catalog, tfInv, '1042'); // 第二把短剑 300
  tfInv = buyItem(catalog, tfInv, '1027'); // 蓝水晶 350
  tfInv = buyItem(catalog, tfInv, '1028'); // 红水晶 400
  const tfQuote = quotePurchase(catalog, tfInv, '3078');
  assert.equal(tfQuote.creditedGold, 1350);
  assert.equal(tfQuote.effectiveCost, tf.gold.total - 1350);
  assert.equal(tfQuote.consumedSlots.length, 4);
  tfInv = buyItem(catalog, tfInv, '3078');
  assert.equal(tfInv.spentGold, tf.gold.total);
  assert.equal(tfInv.slots.filter(Boolean).length, 1);
  assertInvariants(tfInv);

  // 灭世者的死亡之帽 (3089)
  let capInv = createInventory({ earnedGold: 4500 });
  const cap = getItem(catalog, '3089');
  capInv = buyItem(catalog, capInv, '1058'); // 无用大棒 1250
  capInv = buyItem(catalog, capInv, '1026'); // 爆裂魔杖 850
  const capQuote = quotePurchase(catalog, capInv, '3089');
  assert.equal(capQuote.creditedGold, 2100);
  assert.equal(capQuote.effectiveCost, cap.gold.total - 2100);
  capInv = buyItem(catalog, capInv, '3089');
  assert.equal(capInv.spentGold, cap.gold.total);
  assertInvariants(capInv);
});

test('S6 shop: full 6-slot synthesis allowed, unrelated buy rejected', () => {
  let inv = createInventory({ earnedGold: 6000 });
  for (const id of ['1036', '1036', '1028', '1001', '1055', '2003']) {
    inv = buyItem(catalog, inv, id);
  }
  assert.equal(inv.slots.filter(Boolean).length, 6);

  // 满格购买无前置小件被拦截
  const blocked = quotePurchase(catalog, inv, '1029');
  assert.equal(blocked.canBuy, false);
  assert.equal(blocked.reason, 'INVENTORY_FULL');
  assert.throws(() => buyItem(catalog, inv, '1029'));

  // 满格但可消耗组件合成黑切 (3071)
  const upgrade = quotePurchase(catalog, inv, '3071');
  assert.equal(upgrade.canBuy, true);
  assert.equal(upgrade.consumedSlots.length, 3);
  assert.equal(upgrade.resultingSlotCount, 4);
  inv = buyItem(catalog, inv, '3071');
  assert.equal(inv.slots.filter(Boolean).length, 4);
  assertInvariants(inv);
});

function inventoryWith(...ids) {
  return ids.reduce((inv, id) => buyItem(catalog, inv, id), createInventory({ earnedGold: 6000 }));
}

function assertConflicts(inv, ...ids) {
  const before = structuredClone(inv);
  for (const id of ids) {
    const quote = quotePurchase(catalog, inv, id);
    assert.equal(quote.canBuy, false, id);
    assert.equal(quote.reason, 'ITEM_CONFLICT', id);
    assert.throws(() => buyItem(catalog, inv, id), { reason: 'ITEM_CONFLICT', message: /装备冲突/ });
  }
  assert.deepEqual(inv, before);
}

test('S6 shop: one pair of boots, including upgrades at six slots and resale', () => {
  const full = inventoryWith('1001', '1042', '1042', '1036', '1036', '2003');
  assertConflicts(full, '1001');
  const quote = quotePurchase(catalog, full, '3006');
  assert.equal(quote.canBuy, true);
  assert.deepEqual(quote.consumedSlots, [0, 1]);
  assert.equal(quote.effectiveCost, 500);
  const upgraded = buyItem(catalog, full, '3006');
  assert.equal(upgraded.slots[0].paidGold, 1100);
  assert.equal(upgraded.slots[2].itemId, '1042');
  assertConflicts(upgraded, '1001', '3006', '3020', '3111');
  const sold = sellSlot(catalog, upgraded, 0);
  assert.equal(buyItem(catalog, sold, '3111').slots[0].itemId, '3111');
  assertConflicts(undoLastAction(catalog, sold), '3111');
});

test('S6 shop: income lines conflict unless the exact owned component is consumed', () => {
  const starter = buyItem(catalog, createInventory(), '3301');
  assertConflicts(starter, '3302');
  assert.equal(quotePurchase(catalog, starter, '3096').reason, 'INSUFFICIENT_GOLD');
  const coin = inventoryWith('3301', '2049');
  // 合成守望之眼也会用掉眼石，但不会用掉上古钱币，不能据此放行。
  assertConflicts(coin, '3301', '3302', '3098', '2301', '3401');
  const quote = quotePurchase(catalog, coin, '2302');
  assert.deepEqual(quote.consumedSlots, [0, 1]);
  assert.equal(quote.effectiveCost, 1050);
  const eye = buyItem(catalog, coin, '2302');
  assert.equal(eye.spentGold, 2200);
  assertConflicts(eye, '3301', '3096', '2303', '3069');
  const queen = inventoryWith('3303', '3098', '3092');
  assert.equal(queen.slots.filter(Boolean).length, 1);
  assertConflicts(queen, '3303', '3097', '2301');
});

test('S6 shop: jungle blades and enchantments exclude each other, not their ingredients or potions', () => {
  const parts = inventoryWith('1039', '1041', '2031', '3341');
  assert.equal(parts.trinketId, '3341');
  const quote = quotePurchase(catalog, parts, '3706');
  assert.deepEqual(quote.consumedSlots, [0, 1]);
  assert.equal(quote.effectiveCost, 300);
  const blade = buyItem(catalog, parts, '3706');
  assertConflicts(blade, '3706', '3711', '3715', '1408', '1419');
  const enchanted = buyItem(catalog, blade, '1400');
  assert.equal(enchanted.slots[0].paidGold, 2625);
  assertConflicts(enchanted, '3706', '3711', '1400', '1402', '1418', '1413');
  const upgraded = buyItem(catalog, enchanted, '2032');
  assert.deepEqual(upgraded.slots.filter(Boolean).map((slot) => slot.itemId), ['1400', '2032']);
  assertInvariants(upgraded);
});

test('S6 shop: one health potion type, with stacking, refillable upgrades and independent wards', () => {
  const full = inventoryWith('2003', '2043', '3706', '1001', '1036', '1036');
  const stack = buyItem(catalog, buyItem(catalog, full, '2003'), '2043');
  assert.equal(stack.slots[0].count, 2);
  assert.equal(stack.slots[1].count, 2);
  assert.equal(quotePurchase(catalog, stack, '2043').reason, 'MAX_STACK');
  assertConflicts(stack, '2031', '2032', '2033');
  const empty = consumeSlot(catalog, consumeSlot(catalog, stack, 0), 0);
  const refillable = buyItem(catalog, empty, '2031');
  assertConflicts(refillable, '2003', '2031');
  const corrupting = buyItem(catalog, refillable, '2033');
  assert.equal(corrupting.slots[0].paidGold, 500);
  assertConflicts(corrupting, '2003', '2031', '2032', '2033');
  assertInvariants(corrupting);
});

test('S6 shop: sell, undo, stackable consumables, trinket isolation & earnedGold updates', () => {
  let inv = createInventory({ earnedGold: 2000, trinketId: '3340' });
  inv = buyItem(catalog, inv, '2003'); // 红药 50
  inv = buyItem(catalog, inv, '2003'); // 叠加为 2
  assert.equal(inv.slots[0].count, 2);
  assert.equal(inv.spentGold, 100);
  inv = buyItem(catalog, inv, '1036'); // 长剑 350

  // 消耗 1 瓶红药
  inv = consumeSlot(catalog, inv, 0);
  assert.equal(inv.slots[0].count, 1);
  assert.equal(inv.spentGold, 400);
  assertInvariants(inv);

  // 撤销消耗
  inv = undoLastAction(catalog, inv);
  assert.equal(inv.slots[0].count, 2);
  assert.equal(inv.spentGold, 450);

  // 出售长剑
  const ls = getItem(catalog, '1036');
  const swordIdx = inv.slots.findIndex((s) => s?.itemId === '1036');
  const prevPocket = inv.pocketGold;
  inv = sellSlot(catalog, inv, swordIdx);
  assert.equal(inv.pocketGold, prevPocket + ls.gold.sell);
  assert.equal(inv.spentGold, 100);
  assert.equal(inv.earnedGold, 2000);
  assertInvariants(inv);

  // 撤销出售
  inv = undoLastAction(catalog, inv);
  assert.equal(inv.slots[swordIdx]?.itemId, '1036');
  assert.equal(inv.spentGold, 450);

  // 饰品独立栏位切换不占主格也不计入 coreItems
  const usedBefore = inv.slots.filter(Boolean).length;
  inv = setTrinket(catalog, inv, '3363');
  assert.equal(inv.trinketId, '3363');
  assert.equal(inv.slots.filter(Boolean).length, usedBefore);
  assert.equal(toPowerFacts(catalog, inv).coreItems.includes('3363'), false);
  assertInvariants(inv);

  // 最大堆叠限制（生命药水 maxStack = 5）
  let potInv = createInventory({ earnedGold: 1000 });
  for (let i = 0; i < 5; i++) potInv = buyItem(catalog, potInv, '2003');
  const sixth = quotePurchase(catalog, potInv, '2003');
  assert.equal(sixth.canBuy, false);
  assert.equal(sixth.reason, 'MAX_STACK');

  // 切换更低经济时间轴时安全重置
  const rewound = setEarnedGold(catalog, inv, 500);
  assert.equal(rewound.earnedGold, 500);
  assert.equal(rewound.spentGold, 450);
  const reset = setEarnedGold(catalog, inv, 200);
  assert.equal(reset.spentGold, 0);
  assert.equal(reset.pocketGold, 200);
  assertInvariants(reset);
});

test('S6 shop: committing keeps the entire inventory but starts a fresh undo stack', () => {
  const purchases = inventoryWith('1001', '1042', '3006', '2003', '2003', '1036', '3341');
  const inv = sellSlot(catalog, purchases, 2);
  const before = structuredClone(inv);
  const committed = commitInventory(inv);
  assert.deepEqual(inv, before);
  assert.deepEqual(committed, { ...before, history: [] });
  assert.notEqual(committed.slots, inv.slots);
  assert.notEqual(committed.slots[0], inv.slots[0]);
  assert.equal(committed.realizedLoss, 105);
  assert.equal(undoLastAction(catalog, committed), committed);
  const next = consumeSlot(catalog, committed, 1);
  assert.equal(next.history.length, 1);
  assert.deepEqual(undoLastAction(catalog, next), committed);
  assertInvariants(committed);
});

test('S6 shop: undo restores equipment and loss without rewinding current income', () => {
  const base = inventoryWith('1036', '2003');
  const consumed = consumeSlot(catalog, base, 1);
  const sold = sellSlot(catalog, consumed, 0);
  const changed = setTrinket(catalog, sold, '3341');
  const bought = buyItem(catalog, changed, '1001');
  let inv = setEarnedGold(catalog, bought, 7200);
  for (const prev of [changed, sold, consumed, base]) {
    inv = undoLastAction(catalog, inv);
    assert.equal(inv.earnedGold, 7200);
    assert.deepEqual(inv, { ...prev, earnedGold: 7200, pocketGold: prev.pocketGold + 1200 });
    assertInvariants(inv);
  }

  // 恢复长剑需 350，另有红药折损 50；不能以降低折损、凭空增加收入等方式补差额。
  const short = setEarnedGold(catalog, sold, 399);
  const before = structuredClone(short);
  assert.throws(() => undoLastAction(catalog, short), /金币不足/);
  assert.deepEqual(short, before);
  const exact = undoLastAction(catalog, setEarnedGold(catalog, short, 400));
  assert.deepEqual(exact, { ...consumed, earnedGold: 400, pocketGold: 0 });
  assertInvariants(exact);
});

test('S6 shop: search aliases, build tree, role recommendations & filters', () => {
  const aliasCases = [
    ['IE', '3031'],
    ['无尽', '3031'],
    ['BT', '3072'],
    ['饮血', '3072'],
    ['三相', '3078'],
    ['帽子', '3089'],
    ['中娅', '3157'],
    ['金身', '3157'],
    ['复活甲', '3026'],
    ['电刀', '3087'],
    ['3071', '3071'],
  ];
  for (const [q, expectedId] of aliasCases) {
    const hits = searchItems(catalog, q).map((it) => it.id);
    assert(hits.includes(expectedId), `query "${q}" expected ${expectedId}, got ${hits.join(',')}`);
  }

  for (const role of ROLES) {
    const rec = getRoleRecommendations(catalog, role);
    assert.equal(rec.role, role);
    assert(rec.groups.every((g) => g.items.length > 0));
  }

  const critAd = filterItems(catalog, { stats: ['AD', 'CRIT'], classTag: 'MARKSMAN' });
  assert(critAd.some((it) => it.id === '3031'));
  assert(critAd.every((it) => it.statFilters.includes('AD') && it.statFilters.includes('CRIT')));

  const tree = getBuildTree(catalog, '1036'); // 长剑
  assert(tree.into.some((it) => it.id === '3133'));
  assert.equal(tree.fromTree.children.length, 0);
});

test('S6 shop: end-to-end integration with evaluatePlayerPower, replayS6, s6BuffPower & createMatch', () => {
  // 1) 与 replayS6 + s6BuffPower + evaluatePlayerPower 联调
  const events = s6FarmRoute();
  const snap = replayS6(events, 900, '6.18');
  const adc = snap.teams.A.players.ADC;
  let inv = createInventory({ earnedGold: adc.gold });
  inv = buyItem(catalog, inv, '3031'); // 无尽之刃 3600
  inv = buyItem(catalog, inv, '3006'); // 狂战士胫甲 1100（鞋子不进 coreItems）
  const facts = toPowerFacts(catalog, inv);
  assert.deepEqual(Object.keys(facts).sort(), ['coreItems', 'spentGold']);
  assert.deepEqual(facts.coreItems, ['3031']);
  assert.equal(facts.spentGold, 4700);

  const profileFor = compilePowerProfiles([{
    champId: 'Caitlyn',
    role: 'ADC',
    fromPatch: '6.1',
    toPatch: '6.24',
    effects: [{ id: 'ie_spike', group: 'build', delta: 0.08, when: { coreItems: ['3031'] } }],
  }], 618, '2016-10-01');
  const caitProfile = profileFor('Caitlyn', 'ADC');
  const evaluated = evaluatePlayerPower(caitProfile, { level: adc.level, gold: adc.gold, study: adc.study }, facts, 'TEAMFIGHT');
  assert.deepEqual(evaluated.applied, ['ie_spike']);
  assert.equal(evaluated.base, 4700 + adc.study);
  assert(evaluated.power > evaluated.base);

  const buffed = s6BuffPower(snap, 'A', 'FIGHT', { ADC: evaluated.power });
  assert.equal(buffed.base, evaluated.power);

  // 2) 与 createMatch().step(..., combatState) 端到端联调
  const byId = {};
  const slots = {};
  for (const side of ['BLUE', 'RED']) {
    slots[side] = ROLES.map((role) => {
      const id = side === 'BLUE' && role === 'ADC' ? 'Caitlyn' : `${side}_${role}`;
      byId[id] = { id, status: 'AVAILABLE', role_tiers: {} };
      return { assignedRole: role, lockedChampId: id };
    });
  }
  const board = { phase: 'COMPLETE', stagePool: { byId, stage: { patch: '6.18' } }, slots };
  const game = createMatch(board, {
    seed: 7,
    powerProfiles: [{
      champId: 'Caitlyn',
      role: 'ADC',
      fromPatch: '6.1',
      toPatch: '6.24',
      effects: [{ id: 'ie_spike', group: 'build', delta: 0.1, when: { coreItems: ['3031'] } }],
    }],
  });
  const first = game.snapshot();
  const openingInv = buyItem(catalog, createInventory({ earnedGold: 4000 }), '3031');
  const overBudgetState = {
    atSec: 175,
    ...toCombatStatePatch(catalog, 'A', 'ADC', openingInv, { ultReady: false }),
  };
  // 第 1 轮 0–3 分钟经济尚不足 3600，在真实下半区交锋（AL/AL）下超支快照会被拒绝且可原回合重试
  assert.throws(() => game.step(first.next.turnKey, { BLUE: 'AL', RED: 'AL' }, overBudgetState));
  const doranInv = buyItem(catalog, createInventory({ earnedGold: 500 }), '1055');
  const legalState = { atSec: 175, ...toCombatStatePatch(catalog, 'A', 'ADC', doranInv) };
  const event = game.step(first.next.turnKey, { BLUE: 'AL', RED: 'AL' }, legalState);
  assert.equal(event.turn, 1);
  assert.equal(event.kind, 'FIGHT');
});

test('S6 shop UI: SSR render escapes XSS and exposes core regions', () => {
  const inv = createInventory({ earnedGold: 5000, trinketId: '3340' });
  const html = renderItemShopHtml({
    catalog,
    inventory: inv,
    role: 'ADC',
    query: '<img src=x onerror=alert(1)>',
    selectedItemId: '3031',
    playerContext: { level: 10, study: 1200 },
  });
  assert.equal(html.includes('<img src=x onerror=alert(1)>'), false);
  assert(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert(html.includes('data-shop-catalog'));
  assert(html.includes('data-shop-detail'));
  assert(html.includes('data-shop-footer'));
  assert(html.includes('data-shop-power'));
});
