import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  PATCH_REALMS,
  SYSTEM_PATCH_EVENTS,
  getActiveRealmPatches,
  getPatchScheduleForRealm,
  getRealmDateForPatch,
  getRealmEventsForDate,
} from '../engine/rift_patches.js';
import {
  SYSTEM_PATCH_CATEGORIES,
  buildStageChampionPool,
  getSystemEventsForSeason,
  resolveActiveRiftMechanics,
} from '../engine/timeline_rules.js';
import { createCalendarMaster } from '../engine/calendar_master.js';
import { CalendarTab } from '../ui/tab_calendar_draw.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const timeline = load('timeline_meta');
const presets = load('worldbook_presets');
const config = load('calendar_config');
const champions = load('champions');
const history = load('tournament_history');
const schedule = load('lpl_schedule');
const master = createCalendarMaster(timeline, presets, config, champions);

test('四服版本体系（PBE/TR/CN/KR）日程、锁版窗口与日历格徽章准确渲染', () => {
  assert.deepEqual(Object.keys(PATCH_REALMS), ['PBE', 'TR', 'CN', 'KR']);
  for (const realm of ['PBE', 'TR', 'CN', 'KR']) {
    const sched = getPatchScheduleForRealm(realm);
    assert.ok(sched.length >= 96, `${realm} 日程补丁数不足`);
  }

  // 1. PBE 早于 KR，KR 早于 CN，CN 春节顺延（如 6.3 / 7.2）与国庆顺延（6.20 / 7.19）生效
  assert.ok(getRealmDateForPatch('PBE', '6.9') < getRealmDateForPatch('KR', '6.9'));
  assert.ok(getRealmDateForPatch('KR', '6.9') < getRealmDateForPatch('CN', '6.9'));
  assert.equal(getRealmDateForPatch('CN', '6.3'), '2016-02-18');
  assert.equal(getRealmDateForPatch('CN', '7.2'), '2017-02-07');
  assert.equal(getRealmDateForPatch('CN', '7.19'), '2017-10-10');
  assert.equal(getRealmDateForPatch('TR', '7.8'), '2017-04-26');
  assert.equal(getRealmDateForPatch('TR', '7.18'), '2017-09-20');

  // 2. 国际大赛锁版窗口：2016-05-10 上海 MSI 比赛服锁 6.8，而韩服/国服已进 6.9
  const s6MsiStage = master.resolve('2016-05-10').stage;
  const s6MsiRealms = getActiveRealmPatches('2016-05-10', s6MsiStage);
  assert.equal(s6MsiRealms.TR.patch, '6.8');
  assert.equal(s6MsiRealms.TR.isLocked, true);
  assert.equal(s6MsiRealms.KR.patch, '6.9');
  assert.equal(s6MsiRealms.CN.patch, '6.9');
  assert.ok(getRealmEventsForDate('2016-05-10').some((e) => e.realm === 'CN' && e.patch === '6.9'));

  // 3. 日历格分别渲染四服更新徽章（.is-realm-pbe / .is-realm-tr / .is-realm-cn / .is-realm-kr）与底部合并 mechanics 标签
  const tab = new CalendarTab({ timelineStages: timeline, worldbookPresets: presets, history, lplSchedule: schedule });
  const calHtml = tab.renderSystemCalendar(s6MsiStage, {}, '2016-05-10');
  assert.match(calHtml, /is-realm-pbe/);
  assert.match(calHtml, /is-realm-tr/);
  assert.match(calHtml, /is-realm-cn/);
  assert.match(calHtml, /is-realm-kr/);
  assert.match(calHtml, /data-cal-highlight-tab="mechanics"/);

  // 旧 highlightTab 状态自动归一到 mechanics
  tab.highlightTab = 'neutral';
  const legacyHtml = tab.renderSystemCalendar(s6MsiStage, {}, '2016-05-10');
  assert.match(legacyHtml, /data-cal-highlight-tab="mechanics" aria-selected="true"/);
});

test('meta 版本子页支持 PBE/TR/CN/KR 四服切换、横向对照条与按服务器日期定位的合并编年史', () => {
  const tab = new CalendarTab({ timelineStages: timeline, worldbookPresets: presets, history, lplSchedule: schedule });
  tab.subTab = 'meta';
  const sel = master.resolve('2017-10-20');
  const pool = buildStageChampionPool(champions, sel.stage);

  for (const realm of ['PBE', 'TR', 'CN', 'KR']) {
    tab.metaRealm = realm;
    const html = tab.render(sel.stage, pool, {}, '2017-10-20', {}, {}, null, '', null, { lazyPanels: true });
    assert.match(html, new RegExp(`data-cal-meta-realm="${realm}" aria-selected="true"`));
    assert.match(html, new RegExp(`data-cal-active-meta-realm="${realm}"`));
    assert.match(html, /data-cal-meta-cat="ITEM_RUNE"/);
    assert.match(html, /data-cal-meta-cat="ALL"/);
    // 验证该服务器 7.18 节点的日历定位日期与该服一致
    const expected718Date = getRealmDateForPatch(realm, '7.18');
    assert.ok(html.includes(`data-cal-jump-sys-date="${expected718Date}"`), `${realm} 缺少 7.18 定位日期 ${expected718Date}`);
  }
});

test('S6 与 S7 装备/符文重铸全节点及国际大赛锁版本隔离精确生效', () => {
  assert.ok(SYSTEM_PATCH_CATEGORIES.ITEM_RUNE);
  const s6ItemEvents = getSystemEventsForSeason('S6', 'ITEM_RUNE');
  const s7ItemEvents = getSystemEventsForSeason('S7', 'ITEM_RUNE');
  assert.ok(s6ItemEvents.length >= 15, `S6 装备符文条数不足: ${s6ItemEvents.length}`);
  assert.ok(s7ItemEvents.length >= 15, `S7 装备符文条数不足: ${s7ItemEvents.length}`);

  // 1. S6 上海 MSI（2016-05-10 锁 6.8）：未启用 6.9 火箭腰带与水银改版
  const mechS6Msi = resolveActiveRiftMechanics('2016-05-10', master.resolve('2016-05-10').stage);
  assert.equal(mechS6Msi.effectivePatch, '6.8');
  assert.match(mechS6Msi.itemRune.coreItemRule, /无火箭腰带/);
  assert.match(mechS6Msi.itemRune.coreItemRule, /仍可解除全部减益/);
  assert.match(mechS6Msi.promptDirectiveSummary, /装备符文【/);

  // 2. S6 季中 6.9 生效后（2016-05-18）火箭腰带与水银仅解控实装；S6 世界赛（2016-10-15 锁 6.18）未启用 6.22 穿甲与救赎
  const mechS6Mid = resolveActiveRiftMechanics('2016-05-18', master.resolve('2016-05-18').stage);
  assert.match(mechS6Mid.itemRune.coreItemRule, /海克斯火箭腰带/);
  assert.match(mechS6Mid.itemRune.coreItemRule, /仅解除控制效果/);

  const mechS6Worlds = resolveActiveRiftMechanics('2016-10-15', master.resolve('2016-10-15').stage);
  assert.equal(mechS6Worlds.effectivePatch, '6.18');
  assert.doesNotMatch(mechS6Worlds.itemRune.headline, /穿甲机制/);
  assert.doesNotMatch(mechS6Worlds.itemRune.supportAndUtilityRule, /救赎（/);
  assert.match(mechS6Worlds.itemRune.supportAndUtilityRule, /治疗和护盾强度/);

  // 3. S6 季前赛 6.22（比赛服 2016-11-17）：穿甲、救赎、巨像的勇气上线
  const mechS6Pre = resolveActiveRiftMechanics('2016-11-17', master.resolve('2016-11-17').stage);
  assert.match(mechS6Pre.itemRune.headline, /穿甲机制/);
  assert.match(mechS6Pre.itemRune.keystoneRule, /巨像的勇气/);
  assert.match(mechS6Pre.itemRune.supportAndUtilityRule, /救赎/);

  // 4. S7 巴西 MSI（2017-05-15 锁 7.8）：未启用 7.9 石像鬼石板甲与 AD 复活甲改版
  const mechS7Msi = resolveActiveRiftMechanics('2017-05-15', master.resolve('2017-05-15').stage);
  assert.equal(mechS7Msi.effectivePatch, '7.8');
  assert.match(mechS7Msi.itemRune.coreItemRule, /尚无石像鬼板甲/);
  assert.match(mechS7Msi.itemRune.coreItemRule, /守护天使仍为旧版双抗防装/);

  // 5. S7 全球总决赛（2017-10-20 锁 7.18）：香炉吸血版本生效，尚未进入 7.19 香炉去吸血与 7.22 符文重铸
  const mechS7Worlds = resolveActiveRiftMechanics('2017-10-20', master.resolve('2017-10-20').stage);
  assert.equal(mechS7Worlds.effectivePatch, '7.18');
  assert.match(mechS7Worlds.itemRune.headline, /香炉怪版本/);
  assert.match(mechS7Worlds.itemRune.supportAndUtilityRule, /25% 攻速与 \+25 普攻吸血附伤/);
  assert.doesNotMatch(mechS7Worlds.itemRune.keystoneRule, /符文重铸/);

  // 6. S7 休赛期（比赛服 7.22 于 2017-11-15 上线）：五大系「符文重铸」与秒表正式生效，7.19 香炉去吸血同步生效
  const mechS7Pre = resolveActiveRiftMechanics('2017-11-15', master.resolve('2017-11-15').stage);
  assert.equal(mechS7Pre.effectivePatch, '7.22');
  assert.match(mechS7Pre.itemRune.headline, /符文重铸五大系/);
  assert.match(mechS7Pre.itemRune.keystoneRule, /5 大符文系/);
  assert.match(mechS7Pre.itemRune.keystoneRule, /完美时机/);
  assert.match(mechS7Pre.itemRune.supportAndUtilityRule, /已移除普攻吸血/);

  // 校验所有 S6/S7/S8 装备符文事件 ID 唯一
  const allIds = SYSTEM_PATCH_EVENTS.map((ev) => ev.id);
  assert.equal(new Set(allIds).size, allIds.length);
});

test('S8（2018 赛季 8.1–8.24b）装备/符文核心节点、四服日程与 MSI/S8 世界赛锁版隔离精确生效', () => {
  const s8ItemEvents = getSystemEventsForSeason('S8', 'ITEM_RUNE');
  assert.ok(s8ItemEvents.length >= 15, `S8 装备符文条数不足: ${s8ItemEvents.length}`);

  // 校核 S8 四服关键节点（春节 8.3/8.4、MSI 8.8、仁川世界赛 8.19、季前赛 8.23）
  assert.equal(getRealmDateForPatch('CN', '8.3'), '2018-02-22');
  assert.equal(getRealmDateForPatch('CN', '8.4'), '2018-02-28');
  assert.equal(getRealmDateForPatch('CN', '8.8'), '2018-04-24');
  assert.equal(getRealmDateForPatch('CN', '8.19'), '2018-09-28');
  assert.equal(getRealmDateForPatch('CN', '8.23'), '2018-11-27');
  assert.equal(getRealmDateForPatch('TR', '8.8'), '2018-04-25');
  assert.equal(getRealmDateForPatch('TR', '8.19'), '2018-09-29');
  assert.equal(getRealmDateForPatch('TR', '8.23'), '2018-11-28');

  // 1. 8.2（比赛服 2018-01-31）：眼石移除、工资装自动插眼与圣物之盾远程治疗减半
  const mech82 = resolveActiveRiftMechanics('2018-01-31', master.resolve('2018-01-31').stage);
  assert.equal(mech82.effectivePatch, '8.2');
  assert.match(mech82.itemRune.headline, /眼石移除/);
  assert.match(mech82.itemRune.supportAndUtilityRule, /洞察之石（眼石）已移除/);
  assert.match(mech82.itemRune.supportAndUtilityRule, /圣物之盾对远程治疗减半/);
  assert.match(mech82.promptDirectiveSummary, /洞察之石（眼石）已移除/);

  // 2. 8.4（比赛服 2018-03-01）：AP 法师装史诗重做（遗失章节三件套＋湮灭宝珠鬼书）与骨骼镀层上线
  const mech84 = resolveActiveRiftMechanics('2018-03-01', master.resolve('2018-03-01').stage);
  assert.equal(mech84.effectivePatch, '8.4');
  assert.match(mech84.itemRune.headline, /法师装备大重做/);
  assert.match(mech84.itemRune.keystoneRule, /骨骼镀层/);
  assert.match(mech84.itemRune.coreItemRule, /遗失的章节衍生卢登\/大天使\/GLP-800/);
  assert.match(mech84.itemRune.coreItemRule, /湮灭宝珠/);

  // 3. 8.6（比赛服 2018-03-28）：新基石征服者（20% 真伤）＋新版羊刀＋舒瑞娅回归
  const mech86 = resolveActiveRiftMechanics('2018-03-28', master.resolve('2018-03-28').stage);
  assert.equal(mech86.effectivePatch, '8.6');
  assert.match(mech86.itemRune.headline, /征服者真伤上线/);
  assert.match(mech86.itemRune.keystoneRule, /征服者/);
  assert.match(mech86.itemRune.keystoneRule, /20% 伤害转真伤/);
  assert.match(mech86.itemRune.coreItemRule, /鬼索的狂暴之刃重做/);
  assert.match(mech86.itemRune.supportAndUtilityRule, /舒瑞娅的狂想曲/);

  // 4. 2018 MSI 锁版隔离（2018-05-16 锁 8.8）：仍是旧版无尽暴击体系，未启用 8.11 岚切、新无尽与丛刃
  const mechS8Msi = resolveActiveRiftMechanics('2018-05-16', master.resolve('2018-05-16').stage);
  assert.equal(mechS8Msi.effectivePatch, '8.8');
  assert.equal(mechS8Msi.isTournamentLocked, true);
  assert.match(mechS8Msi.itemRune.coreItemRule, /旧版无尽之刃暴击体系/);
  assert.match(mechS8Msi.itemRune.coreItemRule, /尚无 8\.11 无尽暴击翻倍真伤与岚切/);
  assert.doesNotMatch(mechS8Msi.itemRune.keystoneRule, /丛刃/);
  assert.doesNotMatch(mechS8Msi.promptDirectiveSummary, /新增岚切/);

  // 5. 8.11（比赛服 2018-06-07）：无尽暴击翻倍真伤、岚切、夺萃重做与丛刃上线
  const mech811 = resolveActiveRiftMechanics('2018-06-07', master.resolve('2018-06-07').stage);
  assert.equal(mech811.effectivePatch, '8.11');
  assert.match(mech811.itemRune.headline, /无尽翻倍真伤与岚切\/丛刃/);
  assert.match(mech811.itemRune.coreItemRule, /暴击率翻倍＋15% 暴击转真伤/);
  assert.match(mech811.itemRune.coreItemRule, /新增岚切/);
  assert.match(mech811.itemRune.keystoneRule, /丛刃/);
  assert.match(mech811.promptDirectiveSummary, /暴击率翻倍＋15% 暴击转真伤/);

  // 6. 仁川 S8 全球总决赛锁版隔离（2018-10-20 锁 8.19）：仍未进入 8.23 符文属性碎片与新版黑暗收割
  const mechS8Worlds = resolveActiveRiftMechanics('2018-10-20', master.resolve('2018-10-20').stage);
  assert.equal(mechS8Worlds.effectivePatch, '8.19');
  assert.equal(mechS8Worlds.isTournamentLocked, true);
  assert.match(mechS8Worlds.itemRune.headline, /S8 世界赛生态/);
  assert.match(mechS8Worlds.itemRune.coreItemRule, /8\.19 灼烧百分比上调/);
  assert.doesNotMatch(mechS8Worlds.itemRune.keystoneRule, /符文属性碎片/);
  assert.doesNotMatch(mechS8Worlds.itemRune.keystoneRule, /黑暗收割重做/);
  assert.doesNotMatch(mechS8Worlds.promptDirectiveSummary, /符文属性碎片/);

  // 7. 8.23（比赛服 2018-11-28）：S9 季前赛符文属性碎片解绑、黑暗收割重做与偷钱两连击正式激活
  const mech823 = resolveActiveRiftMechanics('2018-11-28', master.resolve('2018-11-28').stage);
  assert.equal(mech823.effectivePatch, '8.23');
  assert.match(mech823.itemRune.headline, /符文属性碎片解绑/);
  assert.match(mech823.itemRune.keystoneRule, /符文属性碎片（Stat Shards）正式上线/);
  assert.match(mech823.itemRune.keystoneRule, /黑暗收割重做/);
  assert.match(mech823.itemRune.keystoneRule, /行窃预兆改为施法后 2 次普攻触发/);
  assert.match(mech823.promptDirectiveSummary, /符文属性碎片（Stat Shards）正式上线/);
});

test('S9（2019 赛季 9.1–9.24b）装备/符文核心节点、MSI/S9 世界赛锁版隔离与 S6–S9 四季完整性总校验', () => {
  // 1. S6–S9 四季 ITEM_RUNE 事件数均 >= 15，且全局 ID 唯一
  for (const season of ['S6', 'S7', 'S8', 'S9']) {
    const events = getSystemEventsForSeason(season, 'ITEM_RUNE');
    assert.ok(events.length >= 15, `${season} 装备符文条数不足: ${events.length}`);
  }
  const allIds = SYSTEM_PATCH_EVENTS.map((ev) => ev.id);
  assert.equal(new Set(allIds).size, allIds.length);

  // 2. 四服（PBE/TR/CN/KR）在四季全部补丁均可准确查询与定位，校核 S9 关键节点
  assert.equal(getRealmDateForPatch('CN', '9.3'), '2019-02-14');
  assert.equal(getRealmDateForPatch('CN', '9.8'), '2019-04-23');
  assert.equal(getRealmDateForPatch('CN', '9.19'), '2019-09-29');
  assert.equal(getRealmDateForPatch('CN', '9.23'), '2019-11-26');
  assert.equal(getRealmDateForPatch('TR', '9.8'), '2019-04-24');
  assert.equal(getRealmDateForPatch('TR', '9.19'), '2019-09-30');
  assert.equal(getRealmDateForPatch('TR', '9.23'), '2019-11-27');
  for (const realm of ['PBE', 'TR', 'CN', 'KR']) {
    const sched = getPatchScheduleForRealm(realm);
    assert.ok(sched.length >= 99, `${realm} 四季补丁总数不足: ${sched.length}`);
    for (const item of sched) {
      assert.equal(getRealmDateForPatch(realm, item.patch, item.hotfix ? item.date : ''), item.date);
    }
  }

  // 3. 9.3（比赛服 2019-02-13）：无尽回调 225% 经典暴击与朔极之矛上线
  const mech93 = resolveActiveRiftMechanics('2019-02-13', master.resolve('2019-02-13').stage);
  assert.equal(mech93.effectivePatch, '9.3');
  assert.match(mech93.itemRune.headline, /225% 暴伤无尽与朔极之矛/);
  assert.match(mech93.itemRune.coreItemRule, /225% 暴击伤害/);
  assert.match(mech93.itemRune.coreItemRule, /朔极之矛/);

  // 4. 9.4（比赛服 2019-02-28）：征服者 5 层自适应＋10% 真伤回血重做
  const mech94 = resolveActiveRiftMechanics('2019-02-28', master.resolve('2019-02-28').stage);
  assert.equal(mech94.effectivePatch, '9.4');
  assert.match(mech94.itemRune.keystoneRule, /5 层自适应之力/);
  assert.match(mech94.itemRune.keystoneRule, /10% 伤害转为真实伤害并回复等额生命/);

  // 5. 9.6（比赛服 2019-03-27）：女神之泪唯一装备组互斥
  const mech96 = resolveActiveRiftMechanics('2019-03-27', master.resolve('2019-03-27').stage);
  assert.equal(mech96.effectivePatch, '9.6');
  assert.match(mech96.itemRune.coreItemRule, /女神之泪系列添加唯一装备组互斥/);

  // 6. 2019 MSI 锁版隔离（2019-05-14 锁 9.8）：余震尚未按 9.9 削弱，羊刀仍为每 2 次普攻触发幻影打击
  const mechS9Msi = resolveActiveRiftMechanics('2019-05-14', master.resolve('2019-05-14').stage);
  assert.equal(mechS9Msi.effectivePatch, '9.8');
  assert.equal(mechS9Msi.isTournamentLocked, true);
  assert.match(mechS9Msi.itemRune.keystoneRule, /余震仍为全等级固定高双抗/);
  assert.doesNotMatch(mechS9Msi.itemRune.keystoneRule, /70＋50% 额外双抗/);
  assert.match(mechS9Msi.itemRune.coreItemRule, /每 2 次普攻触发幻影打击/);

  // 7. 9.9（顺延至 2019 MSI 落幕次日 2019-05-20）余震改版与 9.10（比赛服 2019-05-21）羊刀 3 击/8% 征服者
  assert.equal(resolveActiveRiftMechanics('2019-05-08', master.resolve('2019-05-08').stage).effectivePatch, '9.8');
  const mech99 = resolveActiveRiftMechanics('2019-05-20', master.resolve('2019-05-20').stage);
  assert.equal(mech99.effectivePatch, '9.9');
  assert.match(mech99.itemRune.keystoneRule, /70＋50% 额外双抗/);
  assert.match(mech99.itemRune.supportAndUtilityRule, /猎人药水已移除/);

  const mech910 = resolveActiveRiftMechanics('2019-05-21', master.resolve('2019-05-21').stage);
  assert.equal(mech910.effectivePatch, '9.10');
  assert.match(mech910.itemRune.coreItemRule, /每 3 次普攻触发幻影打击/);
  assert.match(mech910.itemRune.keystoneRule, /8% 伤害转为真实伤害/);

  // 8. 巴黎 S9 世界赛锁版隔离（2019-11-06 锁 9.19）：仍保有朔极之矛与行窃预兆，未进入 9.23 全能石/黯影阔剑
  const mechS9Worlds = resolveActiveRiftMechanics('2019-11-06', master.resolve('2019-11-06').stage);
  assert.equal(mechS9Worlds.effectivePatch, '9.19');
  assert.equal(mechS9Worlds.isTournamentLocked, true);
  assert.match(mechS9Worlds.itemRune.headline, /S9 世界赛生态/);
  assert.match(mechS9Worlds.itemRune.keystoneRule, /仍保有行窃预兆/);
  assert.doesNotMatch(mechS9Worlds.itemRune.keystoneRule, /全能石/);
  assert.match(mechS9Worlds.itemRune.coreItemRule, /朔极之矛/);
  assert.doesNotMatch(mechS9Worlds.itemRune.coreItemRule, /已移除朔极之矛/);

  // 9. 9.23（比赛服 2019-11-27）：全能石取代行窃预兆、无真伤 10 层征服者、移除朔极之矛、黯影阔剑与四系自动进化工资装
  const mech923 = resolveActiveRiftMechanics('2019-11-27', master.resolve('2019-11-27').stage);
  assert.equal(mech923.effectivePatch, '9.23');
  assert.match(mech923.itemRune.headline, /全能石\/无真伤征服者与黯影阔剑/);
  assert.match(mech923.itemRune.keystoneRule, /移除「行窃预兆」，新基石「原型：全能石（Omnistone）」上线/);
  assert.match(mech923.itemRune.keystoneRule, /征服者彻底移除真实伤害，改为 10 层/);
  assert.match(mech923.itemRune.coreItemRule, /已移除朔极之矛/);
  assert.match(mech923.itemRune.coreItemRule, /黯影阔剑/);
  assert.match(mech923.itemRune.supportAndUtilityRule, /四系辅助工资装终极改版/);
  assert.match(mech923.promptDirectiveSummary, /原型：全能石/);
});
