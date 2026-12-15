import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  SYSTEM_PATCH_CATEGORIES,
  SYSTEM_PATCH_EVENTS,
  createCalendarMaster,
  getSystemEventsForDate,
  getSystemEventsForSeason,
  isCalendarDate,
  resolveActiveRiftMechanics,
} from '../engine/calendar_master.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { CalendarTab } from '../ui/tab_calendar_draw.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));

test('峡谷四大机制时间轴覆盖 S6–S9 中立资源、防御塔、野区与装备符文改动，且严守大赛锁版本规则', () => {
  assert.ok(SYSTEM_PATCH_EVENTS.length >= 40);
  const categories = new Set(Object.keys(SYSTEM_PATCH_CATEGORIES));
  assert.deepEqual([...categories], ['NEUTRAL_OBJECTIVE', 'TURRET_MECHANIC', 'JUNGLE_RESOURCE', 'ITEM_RUNE']);

  for (const ev of SYSTEM_PATCH_EVENTS) {
    assert.ok(isCalendarDate(ev.date), `日期越界或格式非法: ${ev.id} ${ev.date}`);
    assert.ok(categories.has(ev.category), `未知分类: ${ev.category}`);
    assert.ok(['S6', 'S7', 'S8', 'S9'].includes(ev.season), `未知赛季: ${ev.season}`);
    assert.ok(ev.shortTag && ev.title && ev.summary && ev.impact);
  }

  for (const cat of categories) {
    assert.ok(getSystemEventsForSeason('ALL', cat).length >= 5, `${cat} 改动数量不足`);
  }

  const timeline = load('timeline_meta');
  const presets = load('worldbook_presets');
  const config = load('calendar_config');
  const champions = load('champions');
  const master = createCalendarMaster(timeline, presets, config, champions);

  // 1. S6 上海 MSI（2016-05-10 锁 6.8）仍为五层老小龙与换线塔；S6 夏季赛（比赛服 6.15 于 2016-08-02 上线）已实装元素龙与 6.15 一血塔
  const s6Msi = master.resolve('2016-05-10');
  const mechS6Msi = resolveActiveRiftMechanics('2016-05-10', s6Msi.stage);
  assert.equal(mechS6Msi.isTournamentLocked, true);
  assert.match(mechS6Msi.neutral.dragonRule, /五层《巨龙杀手》/);
  assert.match(mechS6Msi.turret.firstBrickRule, /无一血塔/);

  const s6Summer = master.resolve('2016-08-02');
  const mechS6Summer = resolveActiveRiftMechanics('2016-08-02', s6Summer.stage);
  assert.match(mechS6Summer.neutral.dragonRule, /四色元素亚龙/);
  assert.match(mechS6Summer.turret.firstBrickRule, /一血塔 \+400g/);
  assert.match(mechS6Summer.turret.fortificationRule, /下路外塔无城防/);

  // 2. S7 巴西 MSI（2017-05-15 锁 7.8）先锋尚未改撞塔；S7 世界赛（2017-10-20 锁 7.18）已实装先锋之眼撞塔与 150s 植物野区
  const s7Msi = master.resolve('2017-05-15');
  const mechS7Msi = resolveActiveRiftMechanics('2017-05-15', s7Msi.stage);
  assert.match(mechS7Msi.neutral.heraldRule, /20 分钟死后不掉/);
  assert.doesNotMatch(mechS7Msi.neutral.heraldRule, /先锋之眼/);

  const s7Worlds = master.resolve('2017-10-20');
  const mechS7Worlds = resolveActiveRiftMechanics('2017-10-20', s7Worlds.stage);
  assert.match(mechS7Worlds.neutral.heraldRule, /先锋之眼/);
  assert.match(mechS7Worlds.jungle.campRespawnRule, /150 秒/);

  // 3. S8 MSI（2018-05-18 锁 8.8）绿打野刀已删但仍为双河蟹；S8 世界赛（2018-10-20 锁 8.19）已进单河蟹+防漏斗但尚无塔镀层
  const s8Msi = master.resolve('2018-05-18');
  const mechS8Msi = resolveActiveRiftMechanics('2018-05-18', s8Msi.stage);
  assert.match(mechS8Msi.jungle.visionAndItemRule, /已删除/);
  assert.match(mechS8Msi.jungle.scuttleRule, /常规双迅捷蟹/);

  const s8Worlds = master.resolve('2018-10-20');
  const mechS8Worlds = resolveActiveRiftMechanics('2018-10-20', s8Worlds.stage);
  assert.match(mechS8Worlds.jungle.scuttleRule, /单河蟹/);
  assert.match(mechS8Worlds.jungle.visionAndItemRule, /野怪猎人/);
  assert.match(mechS8Worlds.turret.platingRule, /无外塔镀层/);

  // 4. S9 MSI（2019-05-12 锁 9.8）已有 5 层塔镀层但仍为 2:00 河蟹；S9 世界赛（2019-10-20 锁 9.19）为 3:15 河蟹且无龙魂；比赛服 9.23 于 2019-11-27 上线进入龙魂双先锋+120s刷野
  const s9Msi = master.resolve('2019-05-12');
  const mechS9Msi = resolveActiveRiftMechanics('2019-05-12', s9Msi.stage);
  assert.match(mechS9Msi.turret.platingRule, /5 层镀层/);
  assert.match(mechS9Msi.jungle.scuttleRule, /2:00 首波双蟹/);

  const s9Worlds = master.resolve('2019-10-20');
  const mechS9Worlds = resolveActiveRiftMechanics('2019-10-20', s9Worlds.stage);
  assert.match(mechS9Worlds.turret.platingRule, /5 层镀层/);
  assert.match(mechS9Worlds.jungle.scuttleRule, /3:15 刷新/);
  assert.doesNotMatch(mechS9Worlds.neutral.dragonRule, /永久【龙魂】/);

  const s9Post = master.resolve('2019-11-27');
  const mechS9Post = resolveActiveRiftMechanics('2019-11-27', s9Post.stage);
  assert.match(mechS9Post.neutral.dragonRule, /永久【龙魂】/);
  assert.match(mechS9Post.neutral.heraldRule, /双峡谷先锋/);
  assert.match(mechS9Post.jungle.campRespawnRule, /120 秒/);
});

test('日历网格标注三大机制改动，且赛事积分榜独立拆分子页、英雄梯度与版本机制合并为新子页', () => {
  const timeline = load('timeline_meta');
  const presets = load('worldbook_presets');
  const config = load('calendar_config');
  const champions = load('champions');
  const history = load('tournament_history');
  const schedule = load('lpl_schedule');
  const master = createCalendarMaster(timeline, presets, config, champions);
  const tab = new CalendarTab({ timelineStages: timeline, worldbookPresets: presets, history, lplSchedule: schedule });

  // 1. 检查日历在 2018-11-20（8.23 外塔五层镀层上线日）正确渲染网格标签、当日改版卡与底部三大机制标签页
  assert.equal(getSystemEventsForDate('2018-11-20').length, 8);
  const selPlating = master.resolve('2018-11-20');
  const poolPlating = buildStageChampionPool(champions, selPlating.stage);
  const calHtml = tab.render(selPlating.stage, poolPlating, {}, '2018-11-20');

  assert.match(calHtml, /data-cal-subtab="calendar"[^>]*>📅 赛程日历<\/button>/);
  assert.match(calHtml, /data-cal-subtab="points"[^>]*>🏆 赛事积分榜<\/button>/);
  assert.match(calHtml, /data-cal-subtab="meta"[^>]*>⚡ 英雄梯度与版本机制<\/button>/);
  assert.match(calHtml, /data-cal-subtab="draw"/);

  assert.match(calHtml, /🗼塔镀层/);
  assert.match(calHtml, /当日服务器更新 · [\s\S]*8\.23[\s\S]*8 条机制记录/);
  assert.match(calHtml, /外塔五层「防御塔镀层」系统上线/);
  assert.match(calHtml, /data-cal-highlight-tab="mechanics"/);
  assert.match(calHtml, /峡谷机制与装备符文/);

  // 2. 检查「🏆 赛事积分榜」子页仅包含赛事积分榜，不再混入英雄梯度或版本机制看板
  tab.subTab = 'points';
  const selS7 = master.resolve('2017-03-01');
  const poolS7 = buildStageChampionPool(champions, selS7.stage);
  const pointsOnlyHtml = tab.render(selS7.stage, poolS7, {}, '2017-03-01', {}, {}, null, '', null, { lazyPanels: true });
  assert.match(pointsOnlyHtml, /S7 LPL 春季常规赛积分榜/);
  assert.doesNotMatch(pointsOnlyHtml, /五路英雄梯度榜与禁选生态/);
  assert.doesNotMatch(pointsOnlyHtml, /峡谷机制与装备符文编年史/);
  assert.match(pointsOnlyHtml, /data-cal-panel="meta" data-cal-panel-lazy="true" hidden/);

  // 3. 检查「⚡ 英雄梯度与版本机制」合并子页包含四服子页切换栏 + 当期四大峡谷机制看板 + 五路英雄梯度榜 + 合并编年史，且不再混入积分榜表格
  tab.subTab = 'meta';
  const metaMergedHtml = tab.render(selS7.stage, poolS7, {}, '2017-03-01', {}, {}, null, '', null, { lazyPanels: true });
  assert.match(metaMergedHtml, /英雄梯度与召唤师峡谷版本机制/);
  assert.match(metaMergedHtml, /⚔️ 装备与符文调整/);
  assert.match(metaMergedHtml, /🐉 中立资源改动/);
  assert.match(metaMergedHtml, /🗼 防御塔机制改动/);
  assert.match(metaMergedHtml, /🌲 野区资源改动/);
  assert.match(metaMergedHtml, /五路英雄梯度榜与禁选生态/);
  assert.match(metaMergedHtml, /峡谷机制与装备符文编年史/);
  assert.doesNotMatch(metaMergedHtml, /S7 LPL 春季常规赛积分榜/);
  assert.match(metaMergedHtml, /data-cal-panel="points" data-cal-panel-lazy="true" hidden/);
});
