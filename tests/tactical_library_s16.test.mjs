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
import { S16_TACTICS } from '../engine/tactics/s16.js';

const rootUrl = new URL('../', import.meta.url);
const resolveRoot = (relPath) => fileURLToPath(new URL(relPath, rootUrl));

const S17_PLUS_SPOILER_PATTERN = /S17|2027/;

test('S16_TACTICS 元数据完整、5 大分类每类 >= 2 条、ID 唯一、无 undefined 且零 S17+ 剧透词', () => {
  assert.equal(S16_TACTICS.season, 'S16');
  assert.equal(S16_TACTICS.year, 2026);
  assert.equal(S16_TACTICS.draftRule, 'fearless');
  assert.equal(S16_TACTICS.patchSpan, '26.1–26.24');
  assert.equal(S16_TACTICS.hidden, true);
  assert.ok(Array.isArray(S16_TACTICS.keyMetaShifts) && S16_TACTICS.keyMetaShifts.length >= 3);
  assert.equal(S16_TACTICS.playbooks.length, 10);

  const validCategoryIds = new Set(TACTIC_CATEGORIES.map((c) => c.id));
  const categoryCounts = new Map(TACTIC_CATEGORIES.map((c) => [c.id, 0]));
  const ids = new Set();
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];

  for (const pb of S16_TACTICS.playbooks) {
    assert.ok(typeof pb.id === 'string' && pb.id.startsWith('S16_'), `Invalid S16 id: ${pb.id}`);
    assert.equal(ids.has(pb.id), false, `Duplicate playbook id: ${pb.id}`);
    ids.add(pb.id);

    assert.equal(pb.season, 'S16');
    assert.ok(validCategoryIds.has(pb.category), `Invalid category on ${pb.id}: ${pb.category}`);
    categoryCounts.set(pb.category, (categoryCounts.get(pb.category) || 0) + 1);

    assert.ok(typeof pb.name === 'string' && pb.name.length > 0);
    assert.ok(typeof pb.archetype === 'string' && pb.archetype.length > 0);
    assert.match(pb.availableFrom, /^2026-\d{2}-\d{2}$/);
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
  }

  for (const cat of TACTIC_CATEGORIES) {
    assert.ok(
      categoryCounts.get(cat.id) >= 2,
      `Category ${cat.id} (${cat.label}) should have at least 2 S16 playbooks, got ${categoryCounts.get(cat.id)}`
    );
  }

  const serialized = JSON.stringify(S16_TACTICS);
  assert.equal(serialized.includes('undefined'), false, 'S16_TACTICS must not contain literal undefined');
  assert.equal(
    S17_PLUS_SPOILER_PATTERN.test(serialized),
    false,
    'S16_TACTICS must not contain S17+ spoiler terms'
  );
});

test('S16 战术库默认隐藏保护，传 { includeHidden: true } 可完整读取并支持日期过滤与关键词检索', () => {
  assert.ok(TACTICAL_LIBRARY_SEASONS.includes(S16_TACTICS));

  // 默认隐藏保护
  assert.equal(getTacticalLibraryForSeason('S16'), null);
  assert.equal(getTacticalLibraryForSeason('s16'), null);
  assert.deepEqual(getAllTacticalPlaybooks({ season: 'S16' }), []);
  assert.deepEqual(searchTacticalPlaybooks('无畏征召', { season: 'S16' }), []);

  // includeHidden: true 完整读取
  assert.strictEqual(getTacticalLibraryForSeason('S16', { includeHidden: true }), S16_TACTICS);
  assert.strictEqual(getTacticalLibraryForSeason('s16', { includeHidden: true }), S16_TACTICS);

  const allS16 = getAllTacticalPlaybooks({ season: 'S16', includeHidden: true });
  assert.equal(allS16.length, 10);

  const grouped = groupPlaybooksByCategory(allS16);
  for (const group of grouped) {
    assert.ok(group.items.length >= 2, `${group.category} should have >= 2 S16 items`);
  }

  // 日期过滤
  const beforeSeason = getAllTacticalPlaybooks({
    season: 'S16',
    date: '2025-12-31',
    includeHidden: true,
  });
  assert.equal(beforeSeason.length, 0);

  const midSeason = getAllTacticalPlaybooks({
    season: 'S16',
    date: '2026-06-28',
    includeHidden: true,
  });
  assert.equal(midSeason.length, 10);

  // 关键词检索与 Prompt 格式化
  const hits = searchTacticalPlaybooks('救赎 骑士之誓', { season: 'S16', includeHidden: true });
  assert.ok(hits.some((p) => p.id === 'S16_UTILITY_TEAM_ITEMS_LOW_ECON_VALUE'));

  const formatted = formatTacticForPrompt(S16_TACTICS.playbooks[0]);
  assert.match(formatted.split('\n')[0], /^\[出装科研\] 【S16 战术】/);
});

test('S16 隐藏式日历骨架默认不可见，传 { includeHidden: true } 可读取完整 6 赛段且两份元数据同步', () => {
  // 绝不修改现有 S6-S9 日历范围
  assert.equal(DATE_MIN, '2016-01-01');
  assert.equal(DATE_MAX, '2019-12-31');
  assert.equal(FUTURE_SEASONS_VISIBLE, false);
  assert.equal(isFutureSeasonHidden('S16'), true);

  // 默认查询返回空 / null
  assert.deepEqual(getHiddenFutureSeasons(), []);
  assert.deepEqual(getFutureStagesForSeason('S16'), []);
  assert.equal(resolveFutureStageByDate('2026-03-12'), null);
  assert.equal(resolveFutureStageByDate('2026-10-20'), null);

  // includeHidden: true 可完整读取 S16（6 个赛段，含 S16_FIRST_STAND、S16_MSI、S16_WORLDS）
  const hiddenSeasons = getHiddenFutureSeasons({ includeHidden: true });
  const s16Entry = hiddenSeasons.find((s) => s.season === 'S16');
  assert.ok(s16Entry, 'S16 should be present when includeHidden: true');
  assert.equal(s16Entry.hidden, true);
  assert.equal(s16Entry.visibleInUi, false);
  assert.equal(s16Entry.status, 'HIDDEN_WIP');
  assert.equal(s16Entry.draftRule, 'fearless');
  assert.equal(s16Entry.patchSpan, '26.1–26.24');

  const stages = getFutureStagesForSeason('S16', { includeHidden: true });
  assert.equal(stages.length, 6);
  const stageIds = stages.map((s) => s.id);
  assert.deepEqual(stageIds, [
    'S16_SPLIT1',
    'S16_FIRST_STAND',
    'S16_SPLIT2',
    'S16_MSI',
    'S16_SPLIT3',
    'S16_WORLDS',
  ]);

  // 日期解析命中
  const firstStand = resolveFutureStageByDate('2026-03-12', { includeHidden: true });
  assert.equal(firstStand?.id, 'S16_FIRST_STAND');
  const msi = resolveFutureStageByDate('2026-07-01', { includeHidden: true });
  assert.equal(msi?.id, 'S16_MSI');
  const worlds = resolveFutureStageByDate('2026-10-20', { includeHidden: true });
  assert.equal(worlds?.id, 'S16_WORLDS');

  // 与 data/future_timeline_meta.json 严格同步
  const jsonMeta = JSON.parse(readFileSync(resolveRoot('data/future_timeline_meta.json'), 'utf8'));
  assert.deepEqual(FUTURE_TIMELINE_META, jsonMeta);
});

test('dev_server.mjs 白名单放行 /engine/tactics/s16.js（HTTP 200）', async () => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address();
    const res = await fetch(`http://127.0.0.1:${port}/engine/tactics/s16.js`);
    assert.equal(res.status, 200);
    const body = await res.text();
    assert.ok(body.includes('S16_TACTICS'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
