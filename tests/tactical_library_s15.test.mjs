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
import { S15_TACTICS } from '../engine/tactics/s15.js';

const rootUrl = new URL('../', import.meta.url);
const resolveRoot = (relPath) => fileURLToPath(new URL(relPath, rootUrl));

const S16_PLUS_SPOILER_PATTERN = /S16|S17|2026/;

test('S15_TACTICS 元数据完整、5 大分类每类 >= 2 条、ID 唯一、无 undefined 且零 S16+ 剧透词', () => {
  assert.equal(S15_TACTICS.season, 'S15');
  assert.equal(S15_TACTICS.year, 2025);
  assert.equal(S15_TACTICS.draftRule, 'fearless');
  assert.equal(S15_TACTICS.patchSpan, '25.S1.1–25.S1.24');
  assert.equal(S15_TACTICS.hidden, true);
  assert.ok(Array.isArray(S15_TACTICS.keyMetaShifts) && S15_TACTICS.keyMetaShifts.length >= 3);
  assert.equal(S15_TACTICS.playbooks.length, 10);

  const validCategoryIds = new Set(TACTIC_CATEGORIES.map((c) => c.id));
  const categoryCounts = new Map(TACTIC_CATEGORIES.map((c) => [c.id, 0]));
  const ids = new Set();
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];

  for (const pb of S15_TACTICS.playbooks) {
    assert.ok(typeof pb.id === 'string' && pb.id.startsWith('S15_'), `Invalid S15 id: ${pb.id}`);
    assert.equal(ids.has(pb.id), false, `Duplicate playbook id: ${pb.id}`);
    ids.add(pb.id);

    assert.equal(pb.season, 'S15');
    assert.ok(validCategoryIds.has(pb.category), `Invalid category on ${pb.id}: ${pb.category}`);
    categoryCounts.set(pb.category, (categoryCounts.get(pb.category) || 0) + 1);

    assert.ok(typeof pb.name === 'string' && pb.name.length > 0);
    assert.ok(typeof pb.archetype === 'string' && pb.archetype.length > 0);
    assert.match(pb.availableFrom, /^2025-\d{2}-\d{2}$/);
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
      `Category ${cat.id} (${cat.label}) should have at least 2 S15 playbooks, got ${categoryCounts.get(cat.id)}`
    );
  }

  const serialized = JSON.stringify(S15_TACTICS);
  assert.equal(serialized.includes('undefined'), false, 'S15_TACTICS must not contain literal undefined');
  assert.equal(
    S16_PLUS_SPOILER_PATTERN.test(serialized),
    false,
    'S15_TACTICS must not contain S16+ spoiler terms'
  );
});

test('S15 战术库默认隐藏保护，传 { includeHidden: true } 可完整读取并按日期与关键词检索', () => {
  assert.ok(TACTICAL_LIBRARY_SEASONS.includes(S15_TACTICS));

  // 默认隐藏保护
  assert.equal(getTacticalLibraryForSeason('S15'), null);
  assert.equal(getTacticalLibraryForSeason('s15'), null);
  assert.deepEqual(getAllTacticalPlaybooks({ season: 'S15' }), []);
  assert.deepEqual(searchTacticalPlaybooks('厄塔汗', { season: 'S15' }), []);

  // includeHidden: true 完整读取
  assert.strictEqual(getTacticalLibraryForSeason('S15', { includeHidden: true }), S15_TACTICS);
  assert.strictEqual(getTacticalLibraryForSeason('s15', { includeHidden: true }), S15_TACTICS);

  const allS15 = getAllTacticalPlaybooks({ season: 'S15', includeHidden: true });
  assert.equal(allS15.length, 10);

  const grouped = groupPlaybooksByCategory(allS15);
  for (const group of grouped) {
    assert.ok(group.items.length >= 2, `${group.category} should have >= 2 S15 items`);
  }

  // 按日期过滤：2025-01-01 早于所有 S15 条目；2025-03-10 可读取全部 10 条
  assert.deepEqual(getAllTacticalPlaybooks({ season: 'S15', date: '2025-01-01', includeHidden: true }), []);
  assert.equal(getAllTacticalPlaybooks({ season: 'S15', date: '2025-03-10', includeHidden: true }).length, 10);

  // 关键词检索与 prompt 格式化
  const hits = searchTacticalPlaybooks('公理秘术师', { season: 'S15', includeHidden: true });
  assert.ok(hits.length >= 1);
  assert.equal(hits[0].id, 'S15_AXIOM_ARCANIST_ULT_CORE_MAGE_SUPPORT');

  const promptText = formatTacticForPrompt(hits[0]);
  assert.ok(promptText.includes('公理秘术师'));
});

test('S15 隐藏日历 6 赛段与 JSON 同步，且绝不修改 calendar_master.js 和 timeline_meta.json', () => {
  assert.equal(DATE_MIN, '2016-01-01');
  assert.equal(DATE_MAX, '2019-12-31');

  const jsonMeta = JSON.parse(readFileSync(resolveRoot('data/future_timeline_meta.json'), 'utf8'));
  assert.deepEqual(FUTURE_TIMELINE_META, jsonMeta);

  assert.equal(FUTURE_SEASONS_VISIBLE, false);
  assert.equal(isFutureSeasonHidden('S15'), true);
  assert.deepEqual(getHiddenFutureSeasons(), []);
  assert.ok(getHiddenFutureSeasons({ includeHidden: true }).some((s) => s.season === 'S15'));

  assert.deepEqual(getFutureStagesForSeason('S15'), []);
  const stages = getFutureStagesForSeason('S15', { includeHidden: true });
  assert.equal(stages.length, 6);
  assert.deepEqual(
    stages.map((s) => s.id),
    ['S15_SPLIT1', 'S15_FIRST_STAND', 'S15_SPLIT2', 'S15_MSI', 'S15_SPLIT3', 'S15_WORLDS']
  );

  assert.equal(resolveFutureStageByDate('2025-03-12'), null);
  assert.equal(resolveFutureStageByDate('2025-03-12', { includeHidden: true })?.id, 'S15_FIRST_STAND');
  assert.equal(resolveFutureStageByDate('2025-07-01', { includeHidden: true })?.id, 'S15_MSI');
  assert.equal(resolveFutureStageByDate('2025-10-20', { includeHidden: true })?.id, 'S15_WORLDS');
});

test('dev_server 白名单放行 /engine/tactics/s15.js（HTTP 200）', async () => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const addr = server.address();
    const res = await fetch(`http://127.0.0.1:${addr.port}/engine/tactics/s15.js`);
    assert.equal(res.status, 200);
    const body = await res.text();
    assert.ok(body.includes('export const S15_TACTICS'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
