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
import { S09_TACTICS } from '../engine/tactics/s09.js';

const S10_PLUS_SPOILER_PATTERN = /龙魂|神话装|巢虫|厄塔汗|无畏征召|全局BP|S10/;

test('S09_TACTICS 元数据完整、5 大分类每类 >= 2 条、ID 唯一、无 undefined 且零 S10+ 剧透词', () => {
  assert.equal(S09_TACTICS.season, 'S9');
  assert.equal(S09_TACTICS.year, 2019);
  assert.equal(S09_TACTICS.draftRule, '10ban');
  assert.equal(S09_TACTICS.patchSpan, '9.1–9.24b');
  assert.equal(S09_TACTICS.hidden, false);
  assert.ok(Array.isArray(S09_TACTICS.keyMetaShifts) && S09_TACTICS.keyMetaShifts.length >= 3);
  assert.equal(S09_TACTICS.playbooks.length, 10);

  const validCategoryIds = new Set(TACTIC_CATEGORIES.map((c) => c.id));
  const categoryCounts = new Map(TACTIC_CATEGORIES.map((c) => [c.id, 0]));
  const ids = new Set();
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];

  for (const pb of S09_TACTICS.playbooks) {
    assert.ok(typeof pb.id === 'string' && pb.id.startsWith('S9_'), `Invalid S9 id: ${pb.id}`);
    assert.equal(ids.has(pb.id), false, `Duplicate playbook id: ${pb.id}`);
    ids.add(pb.id);

    assert.equal(pb.season, 'S9');
    assert.ok(validCategoryIds.has(pb.category), `Invalid category on ${pb.id}: ${pb.category}`);
    categoryCounts.set(pb.category, (categoryCounts.get(pb.category) || 0) + 1);

    assert.ok(typeof pb.name === 'string' && pb.name.length > 0);
    assert.ok(typeof pb.archetype === 'string' && pb.archetype.length > 0);
    assert.match(pb.availableFrom, /^2019-\d{2}-\d{2}$/);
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
      `Category ${cat.id} (${cat.label}) should have at least 2 S9 playbooks, got ${categoryCounts.get(cat.id)}`
    );
  }

  const serialized = JSON.stringify(S09_TACTICS);
  assert.equal(serialized.includes('undefined'), false, 'S09_TACTICS must not contain literal undefined');
  assert.equal(
    S10_PLUS_SPOILER_PATTERN.test(serialized),
    false,
    'S09_TACTICS must not contain S10+ spoiler terms'
  );
});

test('S9 已注册到 tactical_library，9.23 季前赛条目在 2019-10-20 被防剧透过滤掉', () => {
  assert.ok(TACTICAL_LIBRARY_SEASONS.includes(S09_TACTICS));
  assert.strictEqual(getTacticalLibraryForSeason('S9'), S09_TACTICS);
  assert.strictEqual(getTacticalLibraryForSeason('s09'), S09_TACTICS);

  const allS9 = getAllTacticalPlaybooks({ season: 'S9' });
  assert.equal(allS9.length, 10);

  const grouped = groupPlaybooksByCategory(allS9);
  for (const group of grouped) {
    assert.ok(group.items.length >= 2, `${group.category} should have >= 2 S9 items`);
  }

  // 9.23 季前赛条目仅标注 availableFrom: '2019-11-27'，在 2019-10-20 必须被过滤
  const preseasonRunes = allS9.find((p) => p.id === 'S9_CONQUEROR_REWORK_PRESEASON_OMNISTONE');
  assert.ok(preseasonRunes, '9.23 preseason playbook must exist');
  assert.equal(preseasonRunes.availableFrom, '2019-11-27');

  const worldsDatePlaybooks = getAllTacticalPlaybooks({ season: 'S9', date: '2019-10-20' });
  assert.equal(
    worldsDatePlaybooks.some((p) => p.id === 'S9_CONQUEROR_REWORK_PRESEASON_OMNISTONE'),
    false,
    '9.23 preseason playbook must be filtered out on 2019-10-20'
  );
  assert.equal(worldsDatePlaybooks.length, 9);

  const preseasonDatePlaybooks = getAllTacticalPlaybooks({ season: 'S9', date: '2019-11-30' });
  assert.equal(
    preseasonDatePlaybooks.some((p) => p.id === 'S9_CONQUEROR_REWORK_PRESEASON_OMNISTONE'),
    true,
    '9.23 preseason playbook should be available after 2019-11-27'
  );
  assert.equal(preseasonDatePlaybooks.length, 10);

  // 关键词检索与 Prompt 格式化
  const fpxHits = searchTacticalPlaybooks('FPX 四包二', { season: 'S9' });
  assert.equal(fpxHits.length, 1);
  assert.equal(fpxHits[0].id, 'S9_FPX_FOUR_MAN_BOT_DIVE_ROAM');

  const g2Hits = searchTacticalPlaybooks('G2 派克 盖伦', { season: 'S9' });
  assert.ok(g2Hits.some((p) => p.id === 'S9_G2_PYKE_FLEX_SONA_TARIC_GAREN_YUUMI'));

  const formatted = formatTacticForPrompt(S09_TACTICS.playbooks[0]);
  assert.match(formatted.split('\n')[0], /^\[出装科研\] 【S9 战术】/);
});

test('dev_server.mjs 白名单放行 /engine/tactics/s09.js (HTTP 200)', async (t) => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  });

  const { port } = server.address();
  const resp = await fetch(`http://127.0.0.1:${port}/engine/tactics/s09.js`);
  assert.equal(resp.status, 200, '/engine/tactics/s09.js should return HTTP 200');
  const body = await resp.text();
  assert.ok(body.includes('export const S09_TACTICS'), 'Response should contain S09_TACTICS export');
});
