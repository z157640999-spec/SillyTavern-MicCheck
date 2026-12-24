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
import { S14_TACTICS } from '../engine/tactics/s14.js';

const rootUrl = new URL('../', import.meta.url);
const resolveRoot = (relPath) => fileURLToPath(new URL(relPath, rootUrl));

const S15_PLUS_SPOILER_PATTERN = /厄塔汗|力量壮举|三阶鞋|无畏征召|全局BP|先锋赛|S15|S16/;

test('S14_TACTICS 元数据完整、5 大分类每类 >= 2 条、ID 唯一、无 undefined 且零 S15+ 剧透词', () => {
  assert.equal(S14_TACTICS.season, 'S14');
  assert.equal(S14_TACTICS.year, 2024);
  assert.equal(S14_TACTICS.draftRule, '10ban');
  assert.equal(S14_TACTICS.patchSpan, '14.1–14.24');
  assert.equal(S14_TACTICS.hidden, true);
  assert.ok(Array.isArray(S14_TACTICS.keyMetaShifts) && S14_TACTICS.keyMetaShifts.length >= 3);
  assert.equal(S14_TACTICS.playbooks.length, 10);

  const validCategoryIds = new Set(TACTIC_CATEGORIES.map((c) => c.id));
  const categoryCounts = new Map(TACTIC_CATEGORIES.map((c) => [c.id, 0]));
  const ids = new Set();
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];

  for (const pb of S14_TACTICS.playbooks) {
    assert.ok(typeof pb.id === 'string' && pb.id.startsWith('S14_'), `Invalid S14 id: ${pb.id}`);
    assert.equal(ids.has(pb.id), false, `Duplicate playbook id: ${pb.id}`);
    ids.add(pb.id);

    assert.equal(pb.season, 'S14');
    assert.ok(validCategoryIds.has(pb.category), `Invalid category on ${pb.id}: ${pb.category}`);
    categoryCounts.set(pb.category, (categoryCounts.get(pb.category) || 0) + 1);

    assert.ok(typeof pb.name === 'string' && pb.name.length > 0);
    assert.ok(typeof pb.archetype === 'string' && pb.archetype.length > 0);
    assert.match(pb.availableFrom, /^2024-\d{2}-\d{2}$/);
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
      `Category ${cat.id} (${cat.label}) should have at least 2 S14 playbooks, got ${categoryCounts.get(cat.id)}`
    );
  }

  const serialized = JSON.stringify(S14_TACTICS);
  assert.equal(serialized.includes('undefined'), false, 'S14_TACTICS must not contain literal undefined');
  assert.equal(
    S15_PLUS_SPOILER_PATTERN.test(serialized),
    false,
    'S14_TACTICS must not contain S15+ spoiler terms'
  );
});

test('S14 战术库默认隐藏保护，传 { includeHidden: true } 可完整读取并按日期与关键词检索', () => {
  assert.ok(TACTICAL_LIBRARY_SEASONS.includes(S14_TACTICS));

  // 默认隐藏保护
  assert.equal(getTacticalLibraryForSeason('S14'), null);
  assert.equal(getTacticalLibraryForSeason('s14'), null);
  assert.deepEqual(getAllTacticalPlaybooks({ season: 'S14' }), []);
  assert.deepEqual(searchTacticalPlaybooks('虚空巢虫', { season: 'S14' }), []);

  // includeHidden: true 完整读取
  assert.strictEqual(getTacticalLibraryForSeason('S14', { includeHidden: true }), S14_TACTICS);
  assert.strictEqual(getTacticalLibraryForSeason('s14', { includeHidden: true }), S14_TACTICS);

  const allS14 = getAllTacticalPlaybooks({ season: 'S14', includeHidden: true });
  assert.equal(allS14.length, 10);

  const grouped = groupPlaybooksByCategory(allS14);
  for (const group of grouped) {
    assert.ok(group.items.length >= 2, `${group.category} should have >= 2 S14 items`);
  }

  // 2024-05-01 成都 MSI 开赛日：14.10 宿命灰烬（2024-06-01）与 14.18 世界赛（2024-09-25）条目必须被过滤
  const msiDatePlaybooks = getAllTacticalPlaybooks({
    season: 'S14',
    date: '2024-05-01',
    includeHidden: true,
  });
  assert.equal(msiDatePlaybooks.some((pb) => pb.id === 'S14_FATED_ASHES_BLACKFIRE_TORCH_AP_JUNGLE'), false);
  assert.equal(msiDatePlaybooks.some((pb) => pb.id === 'S14_WORLDS_1418_AURORA_YONE_SKARNER_ENGAGE_COUNTER'), false);
  assert.equal(msiDatePlaybooks.some((pb) => pb.id === 'S14_LANE_SWAP_REVIVAL_DIVE_AND_PLATE_TEMPO'), true);

  // 关键词检索与 prompt 格式化
  const hits = searchTacticalPlaybooks('阿萝拉', { season: 'S14', includeHidden: true });
  assert.ok(hits.length >= 1);
  assert.equal(hits[0].id, 'S14_WORLDS_1418_AURORA_YONE_SKARNER_ENGAGE_COUNTER');

  const promptText = formatTacticForPrompt(hits[0]);
  assert.ok(promptText.includes('阿萝拉'));
});

test('S14 隐藏日历 6 赛段与 JSON 同步，且绝不修改 calendar_master.js 和 timeline_meta.json', () => {
  assert.equal(DATE_MIN, '2016-01-01');
  assert.equal(DATE_MAX, '2019-12-31');

  const jsonMeta = JSON.parse(readFileSync(resolveRoot('data/future_timeline_meta.json'), 'utf8'));
  assert.deepEqual(FUTURE_TIMELINE_META, jsonMeta);

  assert.equal(FUTURE_SEASONS_VISIBLE, false);
  assert.equal(isFutureSeasonHidden('S14'), true);
  assert.deepEqual(getHiddenFutureSeasons(), []);
  assert.ok(getHiddenFutureSeasons({ includeHidden: true }).some((s) => s.season === 'S14'));

  assert.deepEqual(getFutureStagesForSeason('S14'), []);
  const stages = getFutureStagesForSeason('S14', { includeHidden: true });
  assert.equal(stages.length, 6);
  assert.deepEqual(
    stages.map((s) => s.id),
    ['S14_SPRING_REG', 'S14_SPRING_PO', 'S14_MSI', 'S14_SUMMER_REG', 'S14_SUMMER_PO', 'S14_WORLDS']
  );

  assert.equal(resolveFutureStageByDate('2024-05-10'), null);
  assert.equal(resolveFutureStageByDate('2024-05-10', { includeHidden: true })?.id, 'S14_MSI');
  assert.equal(resolveFutureStageByDate('2024-10-20', { includeHidden: true })?.id, 'S14_WORLDS');
});

test('dev_server.mjs 白名单放行 /engine/tactics/s14.js（HTTP 200）', async (t) => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  });
  const addr = server.address();
  const res = await fetch(`http://127.0.0.1:${addr.port}/engine/tactics/s14.js`);
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.ok(body.includes('export const S14_TACTICS'));
});
