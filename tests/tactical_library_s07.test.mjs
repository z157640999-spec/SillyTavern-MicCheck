import assert from 'node:assert/strict';
import test from 'node:test';

import { createPreviewServer } from '../dev_server.mjs';
import {
  TACTICAL_LIBRARY_SEASONS,
  TACTIC_CATEGORIES,
  formatTacticForPrompt,
  getAllTacticalPlaybooks,
  getTacticalLibraryForSeason,
  groupPlaybooksByCategory,
  searchTacticalPlaybooks,
} from '../engine/tactical_library.js';
import { S07_TACTICS } from '../engine/tactics/s07.js';

const S8_PLUS_SPOILER_PATTERN = /征服者|丛刃|塔镀层|镀层|龙魂|巢虫|无畏征召|全局BP|厄塔汗|神话装备/;

test('S07_TACTICS 元数据完整、5 大分类每类 >= 2 条、ID 唯一、无 undefined 且零 S8+ 剧透词', () => {
  assert.equal(S07_TACTICS.season, 'S7');
  assert.equal(S07_TACTICS.year, 2017);
  assert.equal(S07_TACTICS.draftRule, '10ban');
  assert.equal(S07_TACTICS.patchSpan, '7.1–7.24b');
  assert.equal(S07_TACTICS.hidden, false);
  assert.ok(Array.isArray(S07_TACTICS.keyMetaShifts) && S07_TACTICS.keyMetaShifts.length >= 3);
  assert.ok(S07_TACTICS.playbooks.length >= 10);

  const validCategoryIds = new Set(TACTIC_CATEGORIES.map((c) => c.id));
  const categoryCounts = new Map(TACTIC_CATEGORIES.map((c) => [c.id, 0]));
  const ids = new Set();
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];

  for (const pb of S07_TACTICS.playbooks) {
    assert.ok(typeof pb.id === 'string' && pb.id.startsWith('S7_'), `Invalid S7 id: ${pb.id}`);
    assert.equal(ids.has(pb.id), false, `Duplicate playbook id: ${pb.id}`);
    ids.add(pb.id);

    assert.equal(pb.season, 'S7');
    assert.ok(validCategoryIds.has(pb.category), `Invalid category on ${pb.id}: ${pb.category}`);
    categoryCounts.set(pb.category, (categoryCounts.get(pb.category) || 0) + 1);

    assert.ok(typeof pb.name === 'string' && pb.name.length > 0);
    assert.ok(typeof pb.archetype === 'string' && pb.archetype.length > 0);
    assert.match(pb.availableFrom, /^2017-\d{2}-\d{2}$/);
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
      `Category ${cat.id} (${cat.label}) should have at least 2 S7 playbooks, got ${categoryCounts.get(cat.id)}`
    );
  }

  const serialized = JSON.stringify(S07_TACTICS);
  assert.equal(serialized.includes('undefined'), false, 'S07_TACTICS must not contain literal undefined');
  assert.equal(
    S8_PLUS_SPOILER_PATTERN.test(serialized),
    false,
    'S07_TACTICS must not contain S8+ spoiler terms'
  );
});

test('S7 已注册到 tactical_library，7.22 季前赛条目在 2017-10-20 被防剧透过滤掉', () => {
  assert.ok(TACTICAL_LIBRARY_SEASONS.includes(S07_TACTICS));
  assert.strictEqual(getTacticalLibraryForSeason('S7'), S07_TACTICS);
  assert.strictEqual(getTacticalLibraryForSeason('s07'), S07_TACTICS);

  const allS7 = getAllTacticalPlaybooks({ season: 'S7' });
  assert.equal(allS7.length, 10);

  const grouped = groupPlaybooksByCategory(allS7);
  for (const group of grouped) {
    assert.ok(group.items.length >= 2, `${group.category} should have >= 2 S7 items`);
  }

  // 7.22 季前赛条目仅 availableFrom: '2017-11-15'，在 2017-10-20 必须被过滤
  const runesReforged = allS7.find((p) => p.id === 'S7_RUNES_REFORGED_STOPWATCH_KLEPTO');
  assert.ok(runesReforged, '7.22 runes reforged playbook must exist');
  assert.equal(runesReforged.availableFrom, '2017-11-15');

  const worldsDatePlaybooks = getAllTacticalPlaybooks({ season: 'S7', date: '2017-10-20' });
  assert.equal(
    worldsDatePlaybooks.some((p) => p.id === 'S7_RUNES_REFORGED_STOPWATCH_KLEPTO'),
    false,
    '7.22 preseason playbook must be filtered out on 2017-10-20'
  );
  assert.equal(worldsDatePlaybooks.length, 9);

  const preseasonDatePlaybooks = getAllTacticalPlaybooks({ season: 'S7', date: '2017-11-20' });
  assert.equal(
    preseasonDatePlaybooks.some((p) => p.id === 'S7_RUNES_REFORGED_STOPWATCH_KLEPTO'),
    true,
    '7.22 preseason playbook should be available after 2017-11-15'
  );

  // 关键词检索与 Prompt 格式化
  const ardentHits = searchTacticalPlaybooks('圣物之盾 香炉', { season: 'S7' });
  assert.ok(ardentHits.some((p) => p.id === 'S7_RELIC_SHIELD_ARDENT_RUSH'));

  const gamHits = searchTacticalPlaybooks('Nocturne GAM', { season: 'S7' });
  assert.equal(gamHits.length, 1);
  assert.equal(gamHits[0].id, 'S7_GAM_LEVEL6_NOCTURNE_LANESWAP');

  const formatted = formatTacticForPrompt(S07_TACTICS.playbooks[0]);
  assert.match(formatted.split('\n')[0], /^\[出装科研\] 【S7 战术】/);
});

test('dev_server.mjs 白名单放行 /engine/tactics/s07.js (HTTP 200)', async (t) => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  });

  const { port } = server.address();
  const resp = await fetch(`http://127.0.0.1:${port}/engine/tactics/s07.js`);
  assert.equal(resp.status, 200, '/engine/tactics/s07.js should return HTTP 200');
  const body = await resp.text();
  assert.ok(body.includes('export const S07_TACTICS'), 'Response should contain S07_TACTICS export');
});
