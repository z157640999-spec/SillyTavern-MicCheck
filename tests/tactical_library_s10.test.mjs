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
import { S10_TACTICS } from '../engine/tactics/s10.js';

const rootUrl = new URL('../', import.meta.url);
const resolveRoot = (relPath) => fileURLToPath(new URL(relPath, rootUrl));

const S11_PLUS_SPOILER_PATTERN = /炼金科技龙|海克斯科技龙|巢虫|厄塔汗|无畏征召|全局BP|S11|S12|S13|S14|S15|S16/;
const REGULAR_SEASON_MYTHIC_PATTERN = /神话装|海妖杀手|狂风之力|不朽盾弓|渴血战斧|挺进破坏者|月石再生器/;

test('S10_TACTICS 元数据完整、5 大分类每类 >= 2 条、ID 唯一、无 undefined 且零 S11+ 剧透词', () => {
  assert.equal(S10_TACTICS.season, 'S10');
  assert.equal(S10_TACTICS.year, 2020);
  assert.equal(S10_TACTICS.draftRule, '10ban');
  assert.equal(S10_TACTICS.patchSpan, '10.1–10.25');
  assert.equal(S10_TACTICS.hidden, true);
  assert.ok(Array.isArray(S10_TACTICS.keyMetaShifts) && S10_TACTICS.keyMetaShifts.length >= 3);
  assert.equal(S10_TACTICS.playbooks.length, 10);

  const validCategoryIds = new Set(TACTIC_CATEGORIES.map((c) => c.id));
  const categoryCounts = new Map(TACTIC_CATEGORIES.map((c) => [c.id, 0]));
  const ids = new Set();
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];

  for (const pb of S10_TACTICS.playbooks) {
    assert.ok(typeof pb.id === 'string' && pb.id.startsWith('S10_'), `Invalid S10 id: ${pb.id}`);
    assert.equal(ids.has(pb.id), false, `Duplicate playbook id: ${pb.id}`);
    ids.add(pb.id);

    assert.equal(pb.season, 'S10');
    assert.ok(validCategoryIds.has(pb.category), `Invalid category on ${pb.id}: ${pb.category}`);
    categoryCounts.set(pb.category, (categoryCounts.get(pb.category) || 0) + 1);

    assert.ok(typeof pb.name === 'string' && pb.name.length > 0);
    assert.ok(typeof pb.archetype === 'string' && pb.archetype.length > 0);
    assert.match(pb.availableFrom, /^2020-\d{2}-\d{2}$/);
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

    if (pb.id !== 'S10_PRESEASON_MYTHIC_ITEMS_SYSTEM') {
      assert.equal(
        REGULAR_SEASON_MYTHIC_PATTERN.test(JSON.stringify(pb)),
        false,
        `Regular-season playbook ${pb.id} must not mention 10.23 mythic items`
      );
    }
  }

  for (const cat of TACTIC_CATEGORIES) {
    assert.ok(
      categoryCounts.get(cat.id) >= 2,
      `Category ${cat.id} (${cat.label}) should have at least 2 S10 playbooks, got ${categoryCounts.get(cat.id)}`
    );
  }

  const serialized = JSON.stringify(S10_TACTICS);
  assert.equal(serialized.includes('undefined'), false, 'S10_TACTICS must not contain literal undefined');
  assert.equal(
    S11_PLUS_SPOILER_PATTERN.test(serialized),
    false,
    'S10_TACTICS must not contain S11+ spoiler terms'
  );
});

test('S10 战术库默认隐藏保护，传 { includeHidden: true } 可完整读取并按日期防剧透', () => {
  assert.ok(TACTICAL_LIBRARY_SEASONS.includes(S10_TACTICS));

  // 默认隐藏保护
  assert.equal(getTacticalLibraryForSeason('S10'), null);
  assert.equal(getTacticalLibraryForSeason('s10'), null);
  assert.deepEqual(getAllTacticalPlaybooks({ season: 'S10' }), []);
  assert.deepEqual(searchTacticalPlaybooks('野核', { season: 'S10' }), []);

  // includeHidden: true 完整读取
  assert.strictEqual(getTacticalLibraryForSeason('S10', { includeHidden: true }), S10_TACTICS);
  assert.strictEqual(getTacticalLibraryForSeason('s10', { includeHidden: true }), S10_TACTICS);

  const allS10 = getAllTacticalPlaybooks({ season: 'S10', includeHidden: true });
  assert.equal(allS10.length, 10);

  const grouped = groupPlaybooksByCategory(allS10);
  for (const group of grouped) {
    assert.ok(group.items.length >= 2, `${group.category} should have >= 2 S10 items`);
  }

  // 10.23 季前赛神话装备条目仅在 2020-11-18 后可用，上海 S10 决赛日 2020-10-31 必须被过滤
  const mythicItem = allS10.find((p) => p.id === 'S10_PRESEASON_MYTHIC_ITEMS_SYSTEM');
  assert.ok(mythicItem, '10.23 preseason mythic playbook must exist');
  assert.equal(mythicItem.availableFrom, '2020-11-18');

  const worldsDatePlaybooks = getAllTacticalPlaybooks({
    season: 'S10',
    date: '2020-10-31',
    includeHidden: true,
  });
  assert.equal(
    worldsDatePlaybooks.some((p) => p.id === 'S10_PRESEASON_MYTHIC_ITEMS_SYSTEM'),
    false,
    '10.23 mythic playbook must be filtered out on 2020-10-31'
  );
  assert.equal(worldsDatePlaybooks.length, 9);

  const preseasonDatePlaybooks = getAllTacticalPlaybooks({
    season: 'S10',
    date: '2020-11-20',
    includeHidden: true,
  });
  assert.equal(
    preseasonDatePlaybooks.some((p) => p.id === 'S10_PRESEASON_MYTHIC_ITEMS_SYSTEM'),
    true,
    '10.23 mythic playbook should be available after 2020-11-18'
  );
  assert.equal(preseasonDatePlaybooks.length, 10);

  // 关键词检索与 Prompt 格式化
  const dwgHits = searchTacticalPlaybooks('DWG 野核 卡牌', { season: 'S10', includeHidden: true });
  assert.ok(dwgHits.some((p) => p.id === 'S10_DWG_CARRY_JUNGLE_UTILITY_MID_SYSTEM'));

  const sennaHits = searchTacticalPlaybooks('绝食赛娜 潘森', { season: 'S10', includeHidden: true });
  assert.ok(sennaHits.some((p) => p.id === 'S10_PANTHEON_SETT_FLEX_FASTING_SENNA_BOT'));

  const formatted = formatTacticForPrompt(S10_TACTICS.playbooks[0]);
  assert.match(formatted.split('\n')[0], /^\[出装科研\] 【S10 战术】/);
});

test('S10 隐藏式日历骨架默认不可见，传 { includeHidden: true } 可读取完整 6 赛段且两份元数据同步', () => {
  // 绝不修改现有 S6-S9 日历范围
  assert.equal(DATE_MIN, '2016-01-01');
  assert.equal(DATE_MAX, '2019-12-31');
  assert.equal(FUTURE_SEASONS_VISIBLE, false);
  assert.equal(isFutureSeasonHidden('S10'), true);

  // 默认查询返回空 / null
  assert.deepEqual(getHiddenFutureSeasons(), []);
  assert.deepEqual(getFutureStagesForSeason('S10'), []);
  assert.equal(resolveFutureStageByDate('2020-05-29'), null);
  assert.equal(resolveFutureStageByDate('2020-10-31'), null);

  // includeHidden: true 可完整读取 S10（6 个赛段，含 S10_MSC 与 S10_WORLDS）
  const hiddenSeasons = getHiddenFutureSeasons({ includeHidden: true });
  const s10Entry = hiddenSeasons.find((s) => s.season === 'S10');
  assert.ok(s10Entry, 'S10 should be present when includeHidden: true');
  assert.equal(s10Entry.hidden, true);
  assert.equal(s10Entry.status, 'HIDDEN_WIP');
  assert.equal(s10Entry.draftRule, '10ban');

  const stages = getFutureStagesForSeason('S10', { includeHidden: true });
  assert.equal(stages.length, 6);
  const stageIds = stages.map((s) => s.id);
  assert.deepEqual(stageIds, [
    'S10_SPRING_REG',
    'S10_SPRING_PO',
    'S10_MSC',
    'S10_SUMMER_REG',
    'S10_SUMMER_PO',
    'S10_WORLDS',
  ]);

  const mscStage = resolveFutureStageByDate('2020-05-29', { includeHidden: true });
  assert.ok(mscStage);
  assert.equal(mscStage.id, 'S10_MSC');
  assert.equal(mscStage.patch, '10.10');

  const worldsStage = resolveFutureStageByDate('2020-10-31', { includeHidden: true });
  assert.ok(worldsStage);
  assert.equal(worldsStage.id, 'S10_WORLDS');
  assert.equal(worldsStage.patch, '10.19');

  // 验证 engine/future_calendar_data.js 与 data/future_timeline_meta.json 严格同步
  const jsonMeta = JSON.parse(readFileSync(resolveRoot('data/future_timeline_meta.json'), 'utf8'));
  assert.deepEqual(jsonMeta.seasons.S10, FUTURE_TIMELINE_META.seasons.S10);
});

test('dev_server.mjs 白名单放行 /engine/tactics/s10.js (HTTP 200)', async (t) => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  });

  const { port } = server.address();
  const resp = await fetch(`http://127.0.0.1:${port}/engine/tactics/s10.js`);
  assert.equal(resp.status, 200, '/engine/tactics/s10.js should return HTTP 200');
  const body = await resp.text();
  assert.ok(body.includes('export const S10_TACTICS'), 'Response should contain S10_TACTICS export');
});
