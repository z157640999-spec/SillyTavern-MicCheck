import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { createCalendarMaster } from '../engine/calendar_master.js';
import {
  createDefaultSlotLoadout,
  getLoadoutSchemaForStage,
} from '../engine/loadout_rules.js';
import {
  SYSTEM_PATCH_EVENTS,
  getActiveRealmPatches,
  getRealmDateForPatch,
  getRealmEventsForDate,
} from '../engine/rift_patches.js';
import {
  buildStageChampionPool,
  patchToOrdinal,
  resolveActiveRiftMechanics,
} from '../engine/timeline_rules.js';
import { CalendarTab } from '../ui/tab_calendar_draw.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const timeline = load('timeline_meta');
const presets = load('worldbook_presets');
const config = load('calendar_config');
const champions = load('champions');
const history = load('tournament_history');
const schedule = load('lpl_schedule');
const calendar = createCalendarMaster(timeline, presets, config, champions);

const SAMPLE_SLOTS = [
  { assignedRole: 'Top', lockedChampId: 'Gangplank' },
  { assignedRole: 'Top', lockedChampId: 'Irelia' },
  { assignedRole: 'Top', lockedChampId: 'Ornn' },
  { assignedRole: 'Jungle', lockedChampId: 'LeeSin' },
  { assignedRole: 'Jungle', lockedChampId: 'Sejuani' },
  { assignedRole: 'Mid', lockedChampId: 'Ryze' },
  { assignedRole: 'Mid', lockedChampId: 'Galio' },
  { assignedRole: 'ADC', lockedChampId: 'Ezreal' },
  { assignedRole: 'ADC', lockedChampId: 'Kaisa' },
  { assignedRole: 'Support', lockedChampId: 'Braum' },
  { assignedRole: 'Support', lockedChampId: 'Alistar' },
];

function schemaAt(date) {
  return getLoadoutSchemaForStage(calendar.resolve(date).stage);
}

function allKeystoneIds(schema) {
  return schema.trees.flatMap((t) => t.keystones.map((k) => k.id));
}

function minorIdsForTree(schema, treeId) {
  const tree = schema.trees.find((t) => t.id === treeId);
  assert.ok(tree, `缺少符文系 ${treeId}`);
  return (tree.minorRows || []).flat().map((r) => r.id);
}

test('1. 全 1461 天（2016-01-01 ~ 2019-12-31）全局不变量：比赛服严格单调无倒退、五处同版同步、无重复小符文、推荐全合法', () => {
  let prevOrd = -1;
  let prevDate = '';
  let prevPatch = '';
  let dayCount = 0;

  for (let t = Date.UTC(2016, 0, 1); t <= Date.UTC(2019, 11, 31); t += 86_400_000) {
    dayCount++;
    const date = new Date(t).toISOString().slice(0, 10);
    const stage = calendar.resolve(date).stage;
    const trPatch = getActiveRealmPatches(date, stage).TR.patch;
    const trOrd = patchToOrdinal(trPatch);

    assert.ok(
      trOrd >= prevOrd,
      `比赛服版本倒退: ${prevDate}(${prevPatch}) -> ${date}(${trPatch})`,
    );
    prevOrd = trOrd;
    prevDate = date;
    prevPatch = trPatch;

    const mechPatch = resolveActiveRiftMechanics(date, stage).effectivePatch;
    const schema = getLoadoutSchemaForStage(stage);
    assert.equal(mechPatch, trPatch, `${date} 峡谷机制版本与比赛服不一致`);
    assert.equal(schema.patch, trPatch, `${date} 整备台 Schema 版本与比赛服不一致`);

    // 每棵树内所有小符文 ID 均无重复
    for (const tree of schema.trees) {
      if (Array.isArray(tree.minorRows)) {
        const ids = tree.minorRows.flat().map((r) => r.id);
        assert.equal(new Set(ids).size, ids.length, `${date} (${trPatch}) ${tree.id} 存在重复小符文 ID: ${ids.join(',')}`);
      }
    }

    // 核心英雄样例的默认推荐全部落在当日有效 Schema 内
    const treeMap = new Map(schema.trees.map((tr) => [tr.id, tr]));
    for (const slot of SAMPLE_SLOTS) {
      const champ = champions[slot.lockedChampId] || null;
      const loadout = createDefaultSlotLoadout(slot, stage, champ);
      const pTree = treeMap.get(loadout.primaryTreeId);
      const sTree = treeMap.get(loadout.secondaryTreeId);
      assert.ok(pTree, `${date} ${slot.lockedChampId} 主系 ${loadout.primaryTreeId} 无效`);
      assert.ok(sTree && sTree.id !== pTree.id, `${date} ${slot.lockedChampId} 副系 ${loadout.secondaryTreeId} 无效`);
      assert.ok(
        pTree.keystones.some((k) => k.id === loadout.keystoneId),
        `${date} (${trPatch}) ${slot.lockedChampId} 基石 ${loadout.keystoneId} 不在当日 Schema`,
      );
      if (schema.systemType === 'runes_s8' || schema.systemType === 'runes_s9') {
        assert.equal(loadout.primaryMinors.length, 3, `${date} ${slot.lockedChampId} 主系小符文数量不对`);
        loadout.primaryMinors.forEach((id, rowIdx) => {
          assert.ok(
            pTree.minorRows[rowIdx].some((r) => r.id === id),
            `${date} (${trPatch}) ${slot.lockedChampId} 主系第 ${rowIdx + 1} 行小符文 ${id} 不在当日 Schema`,
          );
        });
        assert.equal(loadout.secondaryMinors.length, 2, `${date} ${slot.lockedChampId} 副系小符文数量不对`);
        const secRows = loadout.secondaryMinors.map((id) => sTree.minorRows.findIndex((row) => row.some((r) => r.id === id)));
        assert.ok(secRows[0] >= 0 && secRows[1] >= 0 && secRows[0] !== secRows[1], `${date} (${trPatch}) ${slot.lockedChampId} 副系小符文不合法: ${loadout.secondaryMinors.join(',')}`);
        if (schema.hasStatShards) {
          assert.equal(loadout.statShards.length, 3);
          loadout.statShards.forEach((sid, rIdx) => {
            assert.ok(schema.statShardRows[rIdx].options.some((opt) => opt.id === sid));
          });
        }
      }
    }
  }

  assert.equal(dayCount, 1461, '2016–2019 共计 1461 天');
});

test('2. S6–S9 全部符文里程碑精准边界断言（TR - 1 vs TR）', () => {
  // 6.4 (2016-03-01 vs 2016-03-02): 战争领主的嗜血由暴击回血重做为残血吸血
  assert.equal(schemaAt('2016-03-01').isPost64, false);
  assert.match(schemaAt('2016-03-01').trees[0].keystones[0].shortDesc, /暴击回血/);
  assert.equal(schemaAt('2016-03-02').isPost64, true);
  assert.match(schemaAt('2016-03-02').trees[0].keystones[0].shortDesc, /残血生命偷取/);

  // 6.22 (2016-11-16 vs 2016-11-17): 时光之力 -> 巨像的勇气
  assert.ok(allKeystoneIds(schemaAt('2016-11-16')).includes('strength_of_the_ages'));
  assert.ok(!allKeystoneIds(schemaAt('2016-11-16')).includes('courage_of_the_colossus'));
  assert.ok(allKeystoneIds(schemaAt('2016-11-17')).includes('courage_of_the_colossus'));
  assert.ok(!allKeystoneIds(schemaAt('2016-11-17')).includes('strength_of_the_ages'));

  // 7.5 (2017-03-14 vs 2017-03-15): 顽石契约 -> 石裔契约 + 充能嗜血
  assert.ok(allKeystoneIds(schemaAt('2017-03-14')).includes('bond_of_stone'));
  assert.ok(!allKeystoneIds(schemaAt('2017-03-14')).includes('stoneborn_pact'));
  assert.match(schemaAt('2017-03-14').trees[0].keystones[0].shortDesc, /残血生命偷取/);
  assert.ok(allKeystoneIds(schemaAt('2017-03-15')).includes('stoneborn_pact'));
  assert.ok(!allKeystoneIds(schemaAt('2017-03-15')).includes('bond_of_stone'));
  assert.match(schemaAt('2017-03-15').trees[0].keystones[0].shortDesc, /充能盈能/);

  // 7.22 (2017-11-14 vs 2017-11-15): mastery_s7 -> runes_s8（初始版：星界躯体/钢铁皮肤/镜之壳，无骸骨镀层/时间扭曲补药/蛹化）
  assert.equal(schemaAt('2017-11-14').systemType, 'mastery_s7');
  const s722 = schemaAt('2017-11-15');
  assert.equal(s722.systemType, 'runes_s8');
  assert.equal(s722.patch, '7.22');
  const res722 = minorIdsForTree(s722, 'RESOLVE');
  const ins722 = minorIdsForTree(s722, 'INSPIRATION');
  assert.ok(!res722.includes('bone_plating'));
  assert.ok(!res722.includes('chrysalis'));
  assert.ok(res722.includes('iron_skin') && res722.includes('mirror_shell'));
  assert.equal(res722.filter((id) => id === 'unflinching').length, 1);
  assert.ok(ins722.includes('celestial_body'));
  assert.ok(!ins722.includes('time_warp_tonic'));

  // 8.4 (2018-02-28 vs 2018-03-01): 骸骨镀层 + 时间扭曲补药上线（替代星界躯体），尚无蛹化
  assert.ok(!minorIdsForTree(schemaAt('2018-02-28'), 'RESOLVE').includes('bone_plating'));
  assert.ok(minorIdsForTree(schemaAt('2018-02-28'), 'INSPIRATION').includes('celestial_body'));
  const s84 = schemaAt('2018-03-01');
  const res84 = minorIdsForTree(s84, 'RESOLVE');
  const ins84 = minorIdsForTree(s84, 'INSPIRATION');
  assert.ok(res84.includes('bone_plating'));
  assert.ok(!res84.includes('chrysalis'));
  assert.ok(res84.includes('iron_skin') && res84.includes('mirror_shell'));
  assert.equal(res84.filter((id) => id === 'unflinching').length, 1);
  assert.ok(ins84.includes('time_warp_tonic'));
  assert.ok(!ins84.includes('celestial_body'));

  // 8.6 (2018-03-27 vs 2018-03-28): 征服者上线
  assert.ok(!allKeystoneIds(schemaAt('2018-03-27')).includes('conqueror'));
  assert.ok(allKeystoneIds(schemaAt('2018-03-28')).includes('conqueror'));

  // 8.7 (2018-04-10 vs 2018-04-11): 蛹化上线（替代钢铁皮肤/镜之壳）
  assert.equal(schemaAt('2018-04-10').isPost87, false);
  assert.ok(!minorIdsForTree(schemaAt('2018-04-10'), 'RESOLVE').includes('chrysalis'));
  const s87 = schemaAt('2018-04-11');
  assert.equal(s87.isPost87, true);
  const res87 = minorIdsForTree(s87, 'RESOLVE');
  assert.ok(res87.includes('chrysalis'));
  assert.ok(!res87.includes('iron_skin') && !res87.includes('mirror_shell'));

  // 8.9 (顺延至 S8 MSI 落幕次日 2018-05-21): 05-09 ~ 05-20 严锁 8.8 旧版启封的秘籍，05-21 同步切 8.9 新版
  for (const msiDate of ['2018-05-09', '2018-05-10', '2018-05-11', '2018-05-20']) {
    const s = schemaAt(msiDate);
    assert.equal(s.patch, '8.8', `${msiDate} 应严锁 8.8`);
    assert.equal(s.isPost89, false);
    const sb = s.trees.find((t) => t.id === 'INSPIRATION').keystones.find((k) => k.id === 'unsealed_spellbook');
    assert.match(sb.shortDesc, /降 CD/);
  }
  const s89 = schemaAt('2018-05-21');
  assert.equal(s89.patch, '8.9');
  assert.equal(s89.isPost89, true);
  assert.match(s89.trees.find((t) => t.id === 'INSPIRATION').keystones.find((k) => k.id === 'unsealed_spellbook').shortDesc, /8\.9 重做/);

  // 8.11 (2018-06-06 vs 2018-06-07): 丛刃 + 终极猎手 + 灵光披风（替代终极技能帽）
  const s810 = schemaAt('2018-06-06');
  assert.ok(!allKeystoneIds(s810).includes('hail_of_blades'));
  assert.ok(!minorIdsForTree(s810, 'DOMINATION').includes('ultimate_hunter'));
  assert.ok(minorIdsForTree(s810, 'SORCERY').includes('the_ultimate_hat'));
  const s811 = schemaAt('2018-06-07');
  assert.ok(allKeystoneIds(s811).includes('hail_of_blades'));
  assert.ok(minorIdsForTree(s811, 'DOMINATION').includes('ultimate_hunter'));
  assert.ok(minorIdsForTree(s811, 'SORCERY').includes('nimbus_cloak'));
  assert.ok(!minorIdsForTree(s811, 'SORCERY').includes('the_ultimate_hat'));

  // 8.23 (2018-11-27 vs 2018-11-28): runes_s8 -> runes_s9（三行属性碎片解绑 + 护盾猛击取代蛹化 + 黑暗收割重做）
  assert.equal(schemaAt('2018-11-27').systemType, 'runes_s8');
  assert.equal(schemaAt('2018-11-27').hasStatShards, false);
  const s823 = schemaAt('2018-11-28');
  assert.equal(s823.systemType, 'runes_s9');
  assert.equal(s823.hasStatShards, true);
  assert.ok(minorIdsForTree(s823, 'RESOLVE').includes('shield_bash'));
  assert.ok(!minorIdsForTree(s823, 'RESOLVE').includes('chrysalis'));
  assert.match(s823.trees.find((t) => t.id === 'DOMINATION').keystones.find((k) => k.id === 'dark_harvest').shortDesc, /8\.23 重做/);

  // 9.4 (2019-02-27 vs 2019-02-28): 征服者 5 层真伤回血重做
  assert.equal(schemaAt('2019-02-27').isPost94, false);
  assert.equal(schemaAt('2019-02-28').isPost94, true);
  assert.match(schemaAt('2019-02-28').trees.find((t) => t.id === 'PRECISION').keystones.find((k) => k.id === 'conqueror').shortDesc, /9\.4 重做/);

  // 9.9 (顺延至 S9 MSI 落幕次日 2019-05-20): 05-08 ~ 05-19 严锁 9.8，05-20 同步切 9.9 余震重做
  for (const msiDate of ['2019-05-08', '2019-05-09', '2019-05-10', '2019-05-19']) {
    const s = schemaAt(msiDate);
    assert.equal(s.patch, '9.8', `${msiDate} 应严锁 9.8`);
    assert.equal(s.isPost99, false);
    const af = s.trees.find((t) => t.id === 'RESOLVE').keystones.find((k) => k.id === 'aftershock');
    assert.match(af.shortDesc, /9\.9 前/);
  }
  const s99 = schemaAt('2019-05-20');
  assert.equal(s99.patch, '9.9');
  assert.equal(s99.isPost99, true);
  assert.match(s99.trees.find((t) => t.id === 'RESOLVE').keystones.find((k) => k.id === 'aftershock').shortDesc, /9\.9 重做/);

  // 9.23 (2019-11-26 vs 2019-11-27): 移除行窃预兆 -> 原型：全能石 + 10 层无真伤征服者
  assert.ok(allKeystoneIds(schemaAt('2019-11-26')).includes('kleptomancy'));
  assert.ok(!allKeystoneIds(schemaAt('2019-11-26')).includes('omnistone'));
  const s923 = schemaAt('2019-11-27');
  assert.ok(!allKeystoneIds(s923).includes('kleptomancy'));
  assert.ok(allKeystoneIds(s923).includes('omnistone'));
  assert.match(s923.trees.find((t) => t.id === 'PRECISION').keystones.find((k) => k.id === 'conqueror').shortDesc, /10 层/);
});

test('3. 日历格 赛 <patch> 与「版本 -> 比赛服」编年史 100% 一一对应', () => {
  const milestones = [
    '6.4', '6.7', '6.22',
    '7.5', '7.22',
    '8.1', '8.3', '8.4', '8.6', '8.7', '8.9', '8.11', '8.16', '8.23', '8.24',
    '9.4', '9.9', '9.23', '9.24',
  ];
  const tab = new CalendarTab({ timelineStages: timeline, worldbookPresets: presets, history, lplSchedule: schedule });
  tab.metaRealm = 'TR';
  tab.metaScope = 'ALL';
  tab.metaCategory = 'ALL';

  const sampleStage = calendar.resolve('2019-11-27').stage;
  const samplePool = buildStageChampionPool(champions, sampleStage);
  const metaHtml = tab.renderMetaAndMechanicsPanel(sampleStage, samplePool, '2019-11-27');

  for (const patch of milestones) {
    const trDate = getRealmDateForPatch('TR', patch);
    const dayEvents = getRealmEventsForDate(trDate);
    assert.ok(
      dayEvents.some((ev) => ev.realm === 'TR' && ev.patch === patch),
      `${patch} 的 TR 日期 ${trDate} 在 getRealmEventsForDate 中缺失 TR 记录`,
    );
    assert.ok(
      SYSTEM_PATCH_EVENTS.some((ev) => ev.patch === patch && ev.category === 'ITEM_RUNE'),
      `${patch} 缺少 ITEM_RUNE 装备/符文编年史条目`,
    );

    // 验证「版本 -> 比赛服」子页中能定位到完全相同的 trDate
    assert.ok(
      metaHtml.includes(`data-cal-jump-sys-date="${trDate}"`),
      `版本->比赛服编年史中缺少 ${patch} 的定位日期 ${trDate}`,
    );

    // 验证日历格渲染包含该 trDate 的赛服徽章
    const stage = calendar.resolve(trDate).stage;
    const calHtml = tab.renderSystemCalendar(stage, {}, trDate);
    const cell = calHtml.split(`data-cal-day="${trDate}"`)[1]?.split('</button>')[0] || '';
    assert.ok(cell.includes('is-realm-tr'), `${trDate} (${patch}) 日历格缺少比赛服徽章`);
    assert.ok(cell.includes(`赛 ${patch}`) || cell.includes(patch), `${trDate} 日历格未显示赛服补丁 ${patch}`);
  }
});
