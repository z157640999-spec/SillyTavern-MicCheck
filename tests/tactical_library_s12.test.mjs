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
import { S12_TACTICS } from '../engine/tactics/s12.js';

const rootUrl = new URL('../', import.meta.url);
const resolveRoot = (relPath) => fileURLToPath(new URL(relPath, rootUrl));

const S13_PLUS_SPOILER_PATTERN = /虚空巢虫|巢虫|厄塔汗|移除神话|神话装移除|无畏征召|全局BP|S13|S14|S15|S16/;
const REGULAR_SEASON_1222_PATTERN = /时光之杖回归|千变者贾修|心之钢|辉耀美德|打野宠物|踏苔蜥|焰爪猫|风行狐/;
const PRESEASON_1222_IDS = new Set([
  'S12_PRESEASON_1222_ROA_JAKSHO_HEARTSTEEL_JUNGLE_PETS',
]);

test('S12_TACTICS 元数据完整、5 大分类每类 >= 2 条、ID 唯一、无 undefined 且零 S13+ 剧透词', () => {
  assert.equal(S12_TACTICS.season, 'S12');
  assert.equal(S12_TACTICS.year, 2022);
  assert.equal(S12_TACTICS.draftRule, '10ban');
  assert.equal(S12_TACTICS.patchSpan, '12.1–12.23');
  assert.equal(S12_TACTICS.hidden, true);
  assert.ok(Array.isArray(S12_TACTICS.keyMetaShifts) && S12_TACTICS.keyMetaShifts.length >= 3);
  assert.equal(S12_TACTICS.playbooks.length, 10);

  const validCategoryIds = new Set(TACTIC_CATEGORIES.map((c) => c.id));
  const categoryCounts = new Map(TACTIC_CATEGORIES.map((c) => [c.id, 0]));
  const ids = new Set();
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];

  for (const pb of S12_TACTICS.playbooks) {
    assert.ok(typeof pb.id === 'string' && pb.id.startsWith('S12_'), `Invalid S12 id: ${pb.id}`);
    assert.equal(ids.has(pb.id), false, `Duplicate playbook id: ${pb.id}`);
    ids.add(pb.id);

    assert.equal(pb.season, 'S12');
    assert.ok(validCategoryIds.has(pb.category), `Invalid category on ${pb.id}: ${pb.category}`);
    categoryCounts.set(pb.category, (categoryCounts.get(pb.category) || 0) + 1);

    assert.ok(typeof pb.name === 'string' && pb.name.length > 0);
    assert.ok(typeof pb.archetype === 'string' && pb.archetype.length > 0);
    assert.match(pb.availableFrom, /^2022-\d{2}-\d{2}$/);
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

    if (!PRESEASON_1222_IDS.has(pb.id)) {
      assert.equal(
        REGULAR_SEASON_1222_PATTERN.test(JSON.stringify(pb)),
        false,
        `Regular-season playbook ${pb.id} must not mention 12.22 preseason mechanics`
      );
    }
  }

  for (const cat of TACTIC_CATEGORIES) {
    assert.ok(
      categoryCounts.get(cat.id) >= 2,
      `Category ${cat.id} (${cat.label}) should have at least 2 S12 playbooks, got ${categoryCounts.get(cat.id)}`
    );
  }

  const serialized = JSON.stringify(S12_TACTICS);
  assert.equal(serialized.includes('undefined'), false, 'S12_TACTICS must not contain literal undefined');
  assert.equal(
    S13_PLUS_SPOILER_PATTERN.test(serialized),
    false,
    'S12_TACTICS must not contain S13+ spoiler terms'
  );
});

test('S12 战术库默认隐藏保护，传 { includeHidden: true } 可完整读取并按 12.22 季前赛日期防剧透', () => {
  assert.ok(TACTICAL_LIBRARY_SEASONS.includes(S12_TACTICS));

  // 默认隐藏保护
  assert.equal(getTacticalLibraryForSeason('S12'), null);
  assert.equal(getTacticalLibraryForSeason('s12'), null);
  assert.deepEqual(getAllTacticalPlaybooks({ season: 'S12' }), []);
  assert.deepEqual(searchTacticalPlaybooks('大发明家', { season: 'S12' }), []);

  // includeHidden: true 完整读取
  assert.strictEqual(getTacticalLibraryForSeason('S12', { includeHidden: true }), S12_TACTICS);
  assert.strictEqual(getTacticalLibraryForSeason('s12', { includeHidden: true }), S12_TACTICS);

  const allS12 = getAllTacticalPlaybooks({ season: 'S12', includeHidden: true });
  assert.equal(allS12.length, 10);

  const grouped = groupPlaybooksByCategory(allS12);
  for (const group of grouped) {
    assert.ok(group.items.length >= 2, `${group.category} should have >= 2 S12 items`);
  }

  // 12.22 季前赛条目仅在 2022-11-23 后可用，北美 S12 决赛日 2022-11-05 必须被过滤
  for (const preId of PRESEASON_1222_IDS) {
    const found = allS12.find((p) => p.id === preId);
    assert.ok(found, `12.22 preseason playbook ${preId} must exist`);
    assert.equal(found.availableFrom, '2022-11-23');
  }

  const worldsDatePlaybooks = getAllTacticalPlaybooks({
    season: 'S12',
    date: '2022-11-05',
    includeHidden: true,
  });
  for (const preId of PRESEASON_1222_IDS) {
    assert.equal(
      worldsDatePlaybooks.some((p) => p.id === preId),
      false,
      `12.22 preseason playbook ${preId} must be filtered out on 2022-11-05`
    );
  }
  assert.equal(worldsDatePlaybooks.length, 9);

  const preseasonDatePlaybooks = getAllTacticalPlaybooks({
    season: 'S12',
    date: '2022-11-24',
    includeHidden: true,
  });
  for (const preId of PRESEASON_1222_IDS) {
    assert.equal(
      preseasonDatePlaybooks.some((p) => p.id === preId),
      true,
      `12.22 preseason playbook ${preId} should be available after 2022-11-23`
    );
  }
  assert.equal(preseasonDatePlaybooks.length, 10);

  // 关键词检索与 Prompt 格式化
  const drxHits = searchTacticalPlaybooks('DRX 剑魔 巴德', { season: 'S12', includeHidden: true });
  assert.ok(drxHits.some((p) => p.id === 'S12_DRX_CHAMPIONSHIP_SYSTEM_AATROX_SYLAS_BARD_HEIMER'));

  const berylHits = searchTacticalPlaybooks('BeryL 大发明家 艾希', { season: 'S12', includeHidden: true });
  assert.ok(berylHits.some((p) => p.id === 'S12_WORLDS_BERYL_SUPPORT_HEIMERDINGER_ASHE'));

  const formatted = formatTacticForPrompt(S12_TACTICS.playbooks[0]);
  assert.match(formatted.split('\n')[0], /^\[出装科研\] 【S12 战术】/);
});

test('S12 隐藏式日历骨架默认不可见，传 { includeHidden: true } 可读取完整 6 赛段且两份元数据同步', () => {
  // 绝不修改现有 S6-S9 日历范围
  assert.equal(DATE_MIN, '2016-01-01');
  assert.equal(DATE_MAX, '2019-12-31');
  assert.equal(FUTURE_SEASONS_VISIBLE, false);
  assert.equal(isFutureSeasonHidden('S12'), true);

  // 默认查询返回空 / null
  assert.deepEqual(getHiddenFutureSeasons(), []);
  assert.deepEqual(getFutureStagesForSeason('S12'), []);
  assert.equal(resolveFutureStageByDate('2022-05-29'), null);
  assert.equal(resolveFutureStageByDate('2022-11-05'), null);

  // includeHidden: true 可完整读取 S12（6 个赛段，含 S12_MSI 与 S12_WORLDS）
  const hiddenSeasons = getHiddenFutureSeasons({ includeHidden: true });
  const s12Entry = hiddenSeasons.find((s) => s.season === 'S12');
  assert.ok(s12Entry, 'S12 should be present when includeHidden: true');
  assert.equal(s12Entry.hidden, true);
  assert.equal(s12Entry.visibleInUi, false);
  assert.equal(s12Entry.status, 'HIDDEN_WIP');
  assert.equal(s12Entry.draftRule, '10ban');

  const stages = getFutureStagesForSeason('S12', { includeHidden: true });
  assert.equal(stages.length, 6);
  const stageIds = stages.map((s) => s.id);
  assert.deepEqual(stageIds, [
    'S12_SPRING_REG',
    'S12_SPRING_PO',
    'S12_MSI',
    'S12_SUMMER_REG',
    'S12_SUMMER_PO',
    'S12_WORLDS',
  ]);

  const msiStage = resolveFutureStageByDate('2022-05-29', { includeHidden: true });
  assert.ok(msiStage);
  assert.equal(msiStage.id, 'S12_MSI');
  assert.equal(msiStage.patch, '12.8');

  const worldsStage = resolveFutureStageByDate('2022-11-05', { includeHidden: true });
  assert.ok(worldsStage);
  assert.equal(worldsStage.id, 'S12_WORLDS');
  assert.equal(worldsStage.patch, '12.18');

  // 验证 engine/future_calendar_data.js 与 data/future_timeline_meta.json 严格同步
  const jsonMeta = JSON.parse(readFileSync(resolveRoot('data/future_timeline_meta.json'), 'utf8'));
  assert.deepEqual(jsonMeta.seasons.S12, FUTURE_TIMELINE_META.seasons.S12);
});

test('dev_server.mjs 白名单放行 /engine/tactics/s12.js (HTTP 200)', async (t) => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  });

  const { port } = server.address();
  const resp = await fetch(`http://127.0.0.1:${port}/engine/tactics/s12.js`);
  assert.equal(resp.status, 200, '/engine/tactics/s12.js should return HTTP 200');
  const body = await resp.text();
  assert.ok(body.includes('export const S12_TACTICS'), 'Response should contain S12_TACTICS export');
});
