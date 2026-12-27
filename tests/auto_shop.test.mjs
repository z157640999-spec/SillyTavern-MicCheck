import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { displayStats, phaseAt, projectTeam, ROLES } from '../engine/match_sim/economy.js';
import {
  buyItem, createInventory, createItemCatalog, getItem, INVENTORY_SLOTS,
  planAutoPurchases, quotePurchase, setEarnedGold, toPowerFacts,
} from '../engine/match_sim/item_shop.js';

const data = (file) => JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8'));
const catalog = createItemCatalog(data('items_s6_6_18.json'));
const profiles = data('s6_power_profiles.json');
const held = (inv) => inv.slots.filter(Boolean).map((slot) => getItem(catalog, slot.itemId));
const ids = (inv) => held(inv).map((item) => item.id);
const bank = (earnedGold) => createInventory({ earnedGold });
const manual = (...items) => items.reduce((inv, id) => buyItem(catalog, inv, id), bank(30000));

// 像调用方一样执行，不能用规划器内部的临时背包代替逐步报价和实际购买。
function shop(inv, role, champId, level = 1) {
  const original = structuredClone(inv);
  const plan = planAutoPurchases(catalog, inv, role, champId, { level });
  assert.deepEqual(inv, original);
  assert.ok(plan.length <= 2 * INVENTORY_SLOTS);
  for (const id of plan) {
    assert.equal(typeof id, 'string');
    const q = quotePurchase(catalog, inv, id);
    assert.ok(q.canBuy, `${champId}: ${id} ${q.reason}`);
    assert.ok(!q.item.requiredChampion || q.item.requiredChampion === champId);
    assert.ok(!q.item.consumed && !q.item.isTrinket && q.effectiveCost > 0);
    inv = buyItem(catalog, inv, id);
    assert.equal(inv.spentGold + inv.pocketGold + inv.realizedLoss, inv.earnedGold);
    assert.ok(held(inv).filter((i) => i.isBoots).length <= 1);
    assert.ok(held(inv).filter((i) => i.goldGen).length <= 1);
    assert.ok(held(inv).filter((i) => i.isCore && i.tags.includes('Jungle')).length <= 1);
  }
  assert.equal(inv.trinketId, original.trinketId);
  assert.deepEqual(planAutoPurchases(catalog, inv, role, champId, { level }), [], `${champId}: 重复托管又买了一轮`);
  return inv;
}

test('500 金出门只选合适的装备，不反复买起手装、药水或鞋', () => {
  for (const [role, champ, starter] of [
    ['Top', 'Poppy', '1054'], ['Top', 'Gnar', '1055'], ['Jungle', 'LeeSin', '1041'],
    ['Jungle', 'Nidalee', '1039'], ['Mid', 'Viktor', '1056'], ['Mid', 'Ryze', '1027'],
    ['ADC', 'Jhin', '1055'], ['Support', 'Braum', '3302'], ['Support', 'Zyra', '3303'],
  ]) {
    assert.deepEqual(ids(shop(bank(500), role, champ)), [starter]);
  }
  assert.deepEqual(planAutoPurchases(catalog, bank(100), 'ADC', 'Caitlyn'), []);
  assert.deepEqual(planAutoPurchases(catalog, buyItem(catalog, bank(500), '1083'), 'ADC', 'Caitlyn'), []);
});

test('真实合成树允许重复长剑、逐层升级，抵扣完毕不囤多余散件', () => {
  let inv = shop(bank(700), 'ADC', 'Jhin');
  assert.deepEqual(ids(inv), ['1036', '1036']);
  for (const gold of [1100, 2200, 3200]) {
    inv = shop(setEarnedGold(catalog, inv, gold), 'ADC', 'Jhin');
    assert.equal(inv.spentGold, gold);
    if (gold < 3200) assert.equal(quotePurchase(catalog, inv, '3142').creditedGold, gold);
  }
  assert.deepEqual(ids(inv), ['3142']);
  assert.deepEqual(ids(shop(bank(1300), 'ADC', 'Caitlyn')), ['1038']);
  assert.deepEqual(ids(shop(bank(1250), 'Mid', 'Viktor')), ['3196']);
  assert.deepEqual(ids(shop(bank(750), 'Mid', 'Ryze')), ['3070']);
});

test('三组预设 30 名英雄在 3/5 分钟自然发育下形成核心、鞋和后续装', () => {
  const timeline = [];
  let team = { players: ROLES.map(() => ({ value: 500, study: 0 })) };
  for (let minute = 0; minute <= 48;) {
    timeline.push({ minute, stats: team.players.map(displayStats) });
    const phase = phaseAt(minute);
    team = projectTeam(team, phase);
    minute = phase.end;
  }
  assert.equal(profiles.length, 30);
  for (const { role, champId, effects } of profiles) {
    const expected = effects.flatMap((effect) => effect.when?.coreItems ?? [])
      .map((id) => ({ '3040': '3003', '3042': '3004' })[id] ?? id);
    let inv = createInventory();
    for (const { minute, stats } of timeline) {
      const { gold, level } = stats[ROLES.indexOf(role)];
      inv = shop(setEarnedGold(catalog, inv, gold), role, champId, level);
      const core = toPowerFacts(catalog, inv).coreItems;
      if (minute === 0) assert.equal(held(inv).length, 1, champId);
      if (minute === 13) assert.ok(core.length >= 1, `${champId} 未完成第一件`);
      if ((minute === 28 && role !== 'Support') || minute === 48) {
        for (const id of expected) assert.ok(core.includes(id), `${minute}min ${champId}: 缺 ${id}，已有 ${ids(inv)}`);
        assert.equal(held(inv).filter((i) => i.isBoots && i.id !== '1001').length, champId === 'Cassiopeia' ? 0 : 1, champId);
      }
    }
    assert.ok(toPowerFacts(catalog, inv).coreItems.length >= (role === 'Support' ? 3 : 4), champId);
    assert.ok(held(inv).filter((i) => i.tier === 'STARTER').length <= 1, champId);
  }
});

test('高额预存金直接买成装，英雄和五路通用方案都能一轮买齐', () => {
  for (const { role, champId } of [...profiles, ...ROLES.map((role) => ({ role, champId: 'Unlisted' }))]) {
    const inv = shop(bank(30000), role, champId);
    const items = held(inv);
    assert.equal(new Set(ids(inv)).size, INVENTORY_SLOTS, champId);
    assert.ok(items.every((i) => i.isCore || i.isBoots && i.id !== '1001'), champId);
    assert.equal(items.filter((i) => i.isBoots).length, champId === 'Cassiopeia' ? 0 : 1);
    assert.equal(items.filter((i) => i.goldGen).length, role === 'Support' ? 1 : 0);
    assert.equal(items.filter((i) => i.tags.includes('Jungle')).length, role === 'Jungle' ? 1 : 0);
  }
});

test('混合托管保留手动鞋子和惩戒颜色，不重复买附魔、工资装或眼石', () => {
  for (const [role, champ, start, expected] of [
    ['Jungle', 'LeeSin', ['3715', '3047'], ['1412', '3047', '3071']],
    ['Jungle', 'Nidalee', ['3711'], ['1410', '3116']],
    ['Jungle', 'Graves', ['1409', '3117'], ['1409', '3117', '3046']],
    ['Support', 'Braum', ['3303', '2049'], ['2301', '3190']],
    ['Support', 'Karma', ['3096'], ['2302', '3190']],
    ['Support', 'Nami', ['3302', '2045'], ['3401', '2045', '3504']],
    ['Support', 'Zyra', ['3092', '2049'], ['3092', '2045', '3116']],
    ['ADC', 'Caitlyn', ['3009', '1038'], ['3009', '3031', '3085']],
  ]) {
    const inv = shop(manual(...start), role, champ, 14);
    for (const id of expected) assert.ok(ids(inv).includes(id), `${champ}: 缺 ${id}，已有 ${ids(inv)}`);
    assert.equal(held(inv).filter((i) => i.from.includes('2049')).length, role === 'Support' ? 1 : 0);
  }
});

test('只买魔宗与大天使，接管已有进化装时不回购前身', () => {
  for (const [role, champ, base, evolved, partner] of [
    ['ADC', 'Ezreal', '3004', '3042', '3025'],
    ['Mid', 'Ryze', '3003', '3040', '3027'],
    ['Mid', 'Cassiopeia', '3003', '3040', '3116'],
  ]) {
    assert.ok(ids(shop(bank(8000), role, champ, 12)).includes(base));
    const paidGold = getItem(catalog, base).gold.total;
    const inv = createInventory({
      earnedGold: 8000, spentGold: paidGold, realizedLoss: 100, trinketId: '3363',
      slots: [{ itemId: evolved, count: 1, paidGold }, null, null, null, null, null],
    });
    const result = ids(shop(inv, role, champ, 12));
    assert.ok(result.includes(evolved) && result.includes(partner));
    assert.ok(!result.includes(base) && !result.includes('3070'));
  }
});

test('第五格后存钱，满格仍可合成并重新利用空位', () => {
  const five = manual('1055', '3006', '3031', '3085', '3094');
  const saved = shop(setEarnedGold(catalog, five, five.spentGold + 1500), 'ADC', 'Caitlyn', 15);
  assert.equal(saved.pocketGold, 1500);
  const six = shop(setEarnedGold(catalog, saved, five.spentGold + 2700), 'ADC', 'Caitlyn', 16);
  assert.ok(ids(six).includes('3036'));

  const full = manual('1055', '3006', '2003', '2043', '1043', '3086');
  assert.equal(quotePurchase(catalog, full, '3031').reason, 'INVENTORY_FULL');
  const finished = shop(full, 'ADC', 'Caitlyn', 16);
  assert.deepEqual(ids(finished), ['1055', '3006', '2003', '2043', '3085', '3031']);
});
