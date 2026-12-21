import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { createPreviewServer } from '../dev_server.mjs';
import { DATE_MAX, DATE_MIN } from '../engine/calendar_master.js';
import {
  FUTURE_SEASONS_VISIBLE,
  getFutureStagesForSeason,
  getHiddenFutureSeasons,
  isFutureSeasonHidden,
  resolveFutureStageByDate,
} from '../engine/future_calendar.js';
import { FUTURE_TIMELINE_META } from '../engine/future_calendar_data.js';
import {
  TACTICAL_LIBRARY_SEASONS,
  TACTIC_CATEGORIES,
  formatTacticForPrompt,
  getAllTacticalPlaybooks,
  getTacticalLibraryForSeason,
  groupPlaybooksByCategory,
  searchTacticalPlaybooks,
} from '../engine/tactical_library.js';
import { S11_TACTICS } from '../engine/tactics/s11.js';

const rootUrl = new URL('../', import.meta.url);
const resolveRoot = (relPath) => fileURLToPath(new URL(relPath, rootUrl));

const S12_PLUS_SPOILER_PATTERN = /耐久度大改|耐久度版本|耐久度更新|巢虫|虚空巢虫|厄塔汗|无畏征召|全局BP|S12|S13|S14|S15|S16/;
const REGULAR_SEASON_1123_PATTERN = /海克斯科技龙|海克斯科技亚龙|海克斯龙魂|海克斯传送门|炼金科技龙|炼金科技亚龙|炼金龙魂|目标赏金|碎裂王后|破碎王后|先攻|First Strike|冰川增幅重做/;
const PRESEASON_1123_IDS = new Set([
  'S11_PRESEASON_1123_ITEMS_OBJECTIVE_BOUNTY_DRAGONS',
  'S11_PRESEASON_1123_FIRST_STRIKE_GLACIAL_REWORK',
]);

test('S11_TACTICS 元数据完整、5 大分类每类 >= 2 条、ID 唯一、无 undefined 且零 S12+ 剧透词', () => {
  assert.equal(S11_TACTICS.season, 'S11');
  assert.equal(S11_TACTICS.year, 2021);
  assert.equal(S11_TACTICS.draftRule, '10ban');
  assert.equal(S11_TACTICS.patchSpan, '11.1–11.24');
  assert.equal(S11_TACTICS.hidden, true);
  assert.ok(Array.isArray(S11_TACTICS.keyMetaShifts) && S11_TACTICS.keyMetaShifts.length >= 3);
  assert.equal(S11_TACTICS.playbooks.length, 10);

  const validCategoryIds = new Set(TACTIC_CATEGORIES.map((c) => c.id));
  const categoryCounts = new Map(TACTIC_CATEGORIES.map((c) => [c.id, 0]));
  const ids = new Set();
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];

  for (const pb of S11_TACTICS.playbooks) {
    assert.ok(typeof pb.id === 'string' && pb.id.startsWith('S11_'), `Invalid S11 id: ${pb.id}`);
    assert.equal(ids.has(pb.id), false, `Duplicate playbook id: ${pb.id}`);
    ids.add(pb.id);

    assert.equal(pb.season, 'S11');
    assert.ok(validCategoryIds.has(pb.category), `Invalid category on ${pb.id}: ${pb.category}`);
    categoryCounts.set(pb.category, (categoryCounts.get(pb.category) || 0) + 1);

    assert.ok(typeof pb.name === 'string' && pb.name.length > 0);
    assert.ok(typeof pb.archetype === 'string' && pb.archetype.length > 0);
    assert.match(pb.availableFrom, /^2021-\d{2}-\d{2}$/);
    assert.ok(typeof pb.patchWindow === 'string' && pb.patchWindow.length > 0);

    for (const role of roles) {
      assert.ok(
        Array.isArray(pb.coreChamps?.[role]) && pb.coreChamps[role].length >= 2,
        `${pb.id} coreChamps.${role} must have >= 2 champions`
      );
    }

    assert.ok(typeof pb.winCondition === 'string' && pb.winCondition.length > 10);
    assert.ok(Array.isArray(pb.executionSteps) && pb.executionSteps.length === 3);
    assert.ok(typeof pb.counterplay === 'string' && pb.counterplay.length > 10);
    assert.ok(Array.isArray(pb.bpPriority?.firstPick) && pb.bpPriority.firstPick.length > 0);
    assert.ok(Array.isArray(pb.bpPriority?.mustBan) && pb.bpPriority.mustBan.length > 0);
    assert.ok(Array.isArray(pb.bpPriority?.flexBaits) && pb.bpPriority.flexBaits.length > 0);
    assert.ok(typeof pb.runeOrItemKey === 'string' && pb.runeOrItemKey.length > 10);
    assert.ok(Array.isArray(pb.representativeTeams) && pb.representativeTeams.length > 0);
    assert.ok(Array.isArray(pb.tags) && pb.tags.length > 0);

    if (!PRESEASON_1123_IDS.has(pb.id)) {
      assert.equal(
        REGULAR_SEASON_1123_PATTERN.test(JSON.stringify(pb)),
        false,
        `Regular-season playbook ${pb.id} must not mention 11.23 preseason mechanics`
      );
    }
  }

  for (const cat of TACTIC_CATEGORIES) {
    assert.ok(
      categoryCounts.get(cat.id) >= 2,
      `Category ${cat.id} (${cat.label}) should have at least 2 S11 playbooks, got ${categoryCounts.get(cat.id)}`
    );
  }

  const serialized = JSON.stringify(S11_TACTICS);
  assert.equal(serialized.includes('undefined'), false, 'S11_TACTICS must not contain literal undefined');
  assert.equal(
    S12_PLUS_SPOILER_PATTERN.test(serialized),
    false,
    'S11_TACTICS must not contain S12+ spoiler terms'
  );
});

test('S11 战术库默认隐藏保护，传 { includeHidden: true } 可完整读取并按 11.23 季前赛日期防剧透', () => {
  assert.ok(TACTICAL_LIBRARY_SEASONS.includes(S11_TACTICS));

  // 默认隐藏保护
  assert.equal(getTacticalLibraryForSeason('S11'), null);
  assert.equal(getTacticalLibraryForSeason('s11'), null);
  assert.deepEqual(getAllTacticalPlaybooks({ season: 'S11' }), []);
  assert.deepEqual(searchTacticalPlaybooks('渴血战斧', { season: 'S11' }), []);

  // includeHidden: true 完整读取
  assert.strictEqual(getTacticalLibraryForSeason('S11', { includeHidden: true }), S11_TACTICS);
  assert.strictEqual(getTacticalLibraryForSeason('s11', { includeHidden: true }), S11_TACTICS);

  const allS11 = getAllTacticalPlaybooks({ season: 'S11', includeHidden: true });
  assert.equal(allS11.length, 10);

  const grouped = groupPlaybooksByCategory(allS11);
  for (const group of grouped) {
    assert.ok(group.items.length >= 2, `${group.category} should have >= 2 S11 items`);
  }

  // 11.23 季前赛两条科研仅在 2021-11-24 后可用，冰岛 S11 决赛日 2021-11-06 必须被过滤
  for (const preId of PRESEASON_1123_IDS) {
    const found = allS11.find((p) => p.id === preId);
    assert.ok(found, `11.23 preseason playbook ${preId} must exist`);
    assert.equal(found.availableFrom, '2021-11-24');
  }

  const worldsDatePlaybooks = getAllTacticalPlaybooks({
    season: 'S11',
    date: '2021-11-06',
    includeHidden: true,
  });
  for (const preId of PRESEASON_1123_IDS) {
    assert.equal(
      worldsDatePlaybooks.some((p) => p.id === preId),
      false,
      `11.23 preseason playbook ${preId} must be filtered out on 2021-11-06`
    );
  }
  assert.equal(worldsDatePlaybooks.length, 8);

  const preseasonDatePlaybooks = getAllTacticalPlaybooks({
    season: 'S11',
    date: '2021-11-25',
    includeHidden: true,
  });
  for (const preId of PRESEASON_1123_IDS) {
    assert.equal(
      preseasonDatePlaybooks.some((p) => p.id === preId),
      true,
      `11.23 preseason playbook ${preId} should be available after 2021-11-24`
    );
  }
  assert.equal(preseasonDatePlaybooks.length, 10);

  // 关键词检索与 Prompt 格式化
  const edgHits = searchTacticalPlaybooks('EDG 皇子 佐伊', { season: 'S11', includeHidden: true });
  assert.ok(edgHits.some((p) => p.id === 'S11_EDG_CHAMPIONSHIP_SYSTEM_J4_VIEGO_ZOE_APHELIOS'));

  const msiHits = searchTacticalPlaybooks('莫甘娜 兰博 小虎', { season: 'S11', includeHidden: true });
  assert.ok(msiHits.some((p) => p.id === 'S11_TOP_LUCIAN_RYZE_JAYCE_JUNGLE_MORGANA_RUMBLE'));

  const formatted = formatTacticForPrompt(S11_TACTICS.playbooks[0]);
  assert.match(formatted.split('\n')[0], /^\[出装科研\] 【S11 战术】/);
});

test('S11 隐藏式日历骨架默认不可见，传 { includeHidden: true } 可读取完整 6 赛段且两份元数据同步', () => {
  // 绝不修改现有 S6-S9 日历范围
  assert.equal(DATE_MIN, '2016-01-01');
  assert.equal(DATE_MAX, '2019-12-31');
  assert.equal(FUTURE_SEASONS_VISIBLE, false);
  assert.equal(isFutureSeasonHidden('S11'), true);

  // 默认查询返回空 / null
  assert.deepEqual(getHiddenFutureSeasons(), []);
  assert.deepEqual(getFutureStagesForSeason('S11'), []);
  assert.equal(resolveFutureStageByDate('2021-05-23'), null);
  assert.equal(resolveFutureStageByDate('2021-11-06'), null);

  // includeHidden: true 可完整读取 S11（6 个赛段，含 S11_MSI 与 S11_WORLDS）
  const hiddenSeasons = getHiddenFutureSeasons({ includeHidden: true });
  const s11Entry = hiddenSeasons.find((s) => s.season === 'S11');
  assert.ok(s11Entry, 'S11 should be present when includeHidden: true');
  assert.equal(s11Entry.hidden, true);
  assert.equal(s11Entry.visibleInUi, false);
  assert.equal(s11Entry.status, 'HIDDEN_WIP');
  assert.equal(s11Entry.draftRule, '10ban');

  const stages = getFutureStagesForSeason('S11', { includeHidden: true });
  assert.equal(stages.length, 6);
  const stageIds = stages.map((s) => s.id);
  assert.deepEqual(stageIds, [
    'S11_SPRING_REG',
    'S11_SPRING_PO',
    'S11_MSI',
    'S11_SUMMER_REG',
    'S11_SUMMER_PO',
    'S11_WORLDS',
  ]);

  const msiStage = resolveFutureStageByDate('2021-05-23', { includeHidden: true });
  assert.ok(msiStage);
  assert.equal(msiStage.id, 'S11_MSI');
  assert.equal(msiStage.patch, '11.9');

  const worldsStage = resolveFutureStageByDate('2021-11-06', { includeHidden: true });
  assert.ok(worldsStage);
  assert.equal(worldsStage.id, 'S11_WORLDS');
  assert.equal(worldsStage.patch, '11.19');

  // 验证 engine/future_calendar_data.js 与 data/future_timeline_meta.json 严格同步
  const jsonMeta = JSON.parse(readFileSync(resolveRoot('data/future_timeline_meta.json'), 'utf8'));
  assert.deepEqual(jsonMeta.seasons.S11, FUTURE_TIMELINE_META.seasons.S11);
});

test('dev_server.mjs 白名单放行 /engine/tactics/s11.js (HTTP 200)', async (t) => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  });

  const { port } = server.address();
  const resp = await fetch(`http://127.0.0.1:${port}/engine/tactics/s11.js`);
  assert.equal(resp.status, 200, '/engine/tactics/s11.js should return HTTP 200');
  const body = await resp.text();
  assert.ok(body.includes('export const S11_TACTICS'), 'Response should contain S11_TACTICS export');
});
