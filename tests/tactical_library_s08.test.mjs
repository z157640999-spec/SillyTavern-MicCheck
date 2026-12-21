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
import { S08_TACTICS } from '../engine/tactics/s08.js';

const S9_PLUS_SPOILER_PATTERN = /护盾猛击|蛹化|全能石|龙魂|巢虫|神话装|厄塔汗|无畏征召|全局BP/;

test('S08_TACTICS 元数据完整、5 大分类每类 >= 2 条、ID 唯一、无 undefined 且零 S9+ 剧透词', () => {
  assert.equal(S08_TACTICS.season, 'S8');
  assert.equal(S08_TACTICS.year, 2018);
  assert.equal(S08_TACTICS.draftRule, '10ban');
  assert.equal(S08_TACTICS.patchSpan, '8.1–8.24b');
  assert.equal(S08_TACTICS.hidden, false);
  assert.ok(Array.isArray(S08_TACTICS.keyMetaShifts) && S08_TACTICS.keyMetaShifts.length >= 3);
  assert.equal(S08_TACTICS.playbooks.length, 10);

  const validCategoryIds = new Set(TACTIC_CATEGORIES.map((c) => c.id));
  const categoryCounts = new Map(TACTIC_CATEGORIES.map((c) => [c.id, 0]));
  const ids = new Set();
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];

  for (const pb of S08_TACTICS.playbooks) {
    assert.ok(typeof pb.id === 'string' && pb.id.startsWith('S8_'), `Invalid S8 id: ${pb.id}`);
    assert.equal(ids.has(pb.id), false, `Duplicate playbook id: ${pb.id}`);
    ids.add(pb.id);

    assert.equal(pb.season, 'S8');
    assert.ok(validCategoryIds.has(pb.category), `Invalid category on ${pb.id}: ${pb.category}`);
    categoryCounts.set(pb.category, (categoryCounts.get(pb.category) || 0) + 1);

    assert.ok(typeof pb.name === 'string' && pb.name.length > 0);
    assert.ok(typeof pb.archetype === 'string' && pb.archetype.length > 0);
    assert.match(pb.availableFrom, /^2018-\d{2}-\d{2}$/);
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
      `Category ${cat.id} (${cat.label}) should have at least 2 S8 playbooks, got ${categoryCounts.get(cat.id)}`
    );
  }

  const serialized = JSON.stringify(S08_TACTICS);
  assert.equal(serialized.includes('undefined'), false, 'S08_TACTICS must not contain literal undefined');
  assert.equal(
    S9_PLUS_SPOILER_PATTERN.test(serialized),
    false,
    'S08_TACTICS must not contain S9+ spoiler terms'
  );
});

test('S8 已注册到 tactical_library，8.23 季前赛条目在 2018-10-20 被防剧透过滤掉', () => {
  assert.ok(TACTICAL_LIBRARY_SEASONS.includes(S08_TACTICS));
  assert.strictEqual(getTacticalLibraryForSeason('S8'), S08_TACTICS);
  assert.strictEqual(getTacticalLibraryForSeason('s08'), S08_TACTICS);

  const allS8 = getAllTacticalPlaybooks({ season: 'S8' });
  assert.equal(allS8.length, 10);

  const grouped = groupPlaybooksByCategory(allS8);
  for (const group of grouped) {
    assert.ok(group.items.length >= 2, `${group.category} should have >= 2 S8 items`);
  }

  // 8.23 季前赛条目仅标注 availableFrom: '2018-11-28'，在 2018-10-20 必须被过滤
  const preseasonRunes = allS8.find((p) => p.id === 'S8_PRESEASON_STAT_SHARDS_DARK_HARVEST_KLEPTO');
  assert.ok(preseasonRunes, '8.23 preseason playbook must exist');
  assert.equal(preseasonRunes.availableFrom, '2018-11-28');

  const worldsDatePlaybooks = getAllTacticalPlaybooks({ season: 'S8', date: '2018-10-20' });
  assert.equal(
    worldsDatePlaybooks.some((p) => p.id === 'S8_PRESEASON_STAT_SHARDS_DARK_HARVEST_KLEPTO'),
    false,
    '8.23 preseason playbook must be filtered out on 2018-10-20'
  );
  assert.equal(worldsDatePlaybooks.length, 9);

  const preseasonDatePlaybooks = getAllTacticalPlaybooks({ season: 'S8', date: '2018-11-30' });
  assert.equal(
    preseasonDatePlaybooks.some((p) => p.id === 'S8_PRESEASON_STAT_SHARDS_DARK_HARVEST_KLEPTO'),
    true,
    '8.23 preseason playbook should be available after 2018-11-28'
  );
  assert.equal(preseasonDatePlaybooks.length, 10);

  // 关键词检索与 Prompt 格式化
  const funnelHits = searchTacticalPlaybooks('漏斗流 剑圣', { season: 'S8' });
  assert.equal(funnelHits.length, 1);
  assert.equal(funnelHits[0].id, 'S8_MID_SUPPORT_JUNGLE_FUNNEL_STRAT');

  const igHits = searchTacticalPlaybooks('IG 三核 先锋', { season: 'S8' });
  assert.ok(igHits.some((p) => p.id === 'S8_IG_WORLDS_TRIPLE_CARRY_HERALD_SNOWBALL'));

  const formatted = formatTacticForPrompt(S08_TACTICS.playbooks[0]);
  assert.match(formatted.split('\n')[0], /^\[出装科研\] 【S8 战术】/);
});

test('dev_server.mjs 白名单放行 /engine/tactics/s08.js (HTTP 200)', async (t) => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  });

  const { port } = server.address();
  const resp = await fetch(`http://127.0.0.1:${port}/engine/tactics/s08.js`);
  assert.equal(resp.status, 200, '/engine/tactics/s08.js should return HTTP 200');
  const body = await resp.text();
  assert.ok(body.includes('export const S08_TACTICS'), 'Response should contain S08_TACTICS export');
});
