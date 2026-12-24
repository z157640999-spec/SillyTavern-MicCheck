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
import { S13_TACTICS } from '../engine/tactics/s13.js';

const rootUrl = new URL('../', import.meta.url);
const resolveRoot = (relPath) => fileURLToPath(new URL(relPath, rootUrl));

const S14_PLUS_SPOILER_PATTERN = /虚空巢虫|巢虫|厄塔汗|移除神话|神话装移除|无畏征召|全局BP|S14|S15|S16/;

test('S13_TACTICS 元数据完整、5 大分类每类 >= 2 条、ID 唯一、无 undefined 且零 S14+ 剧透词', () => {
  assert.equal(S13_TACTICS.season, 'S13');
  assert.equal(S13_TACTICS.year, 2023);
  assert.equal(S13_TACTICS.draftRule, '10ban');
  assert.equal(S13_TACTICS.patchSpan, '13.1–13.24');
  assert.equal(S13_TACTICS.hidden, true);
  assert.ok(Array.isArray(S13_TACTICS.keyMetaShifts) && S13_TACTICS.keyMetaShifts.length >= 3);
  assert.equal(S13_TACTICS.playbooks.length, 10);

  const validCategoryIds = new Set(TACTIC_CATEGORIES.map((c) => c.id));
  const categoryCounts = new Map(TACTIC_CATEGORIES.map((c) => [c.id, 0]));
  const ids = new Set();
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];

  for (const pb of S13_TACTICS.playbooks) {
    assert.ok(typeof pb.id === 'string' && pb.id.startsWith('S13_'), `Invalid S13 id: ${pb.id}`);
    assert.equal(ids.has(pb.id), false, `Duplicate playbook id: ${pb.id}`);
    ids.add(pb.id);

    assert.equal(pb.season, 'S13');
    assert.ok(validCategoryIds.has(pb.category), `Invalid category on ${pb.id}: ${pb.category}`);
    categoryCounts.set(pb.category, (categoryCounts.get(pb.category) || 0) + 1);

    assert.ok(typeof pb.name === 'string' && pb.name.length > 0);
    assert.ok(typeof pb.archetype === 'string' && pb.archetype.length > 0);
    assert.match(pb.availableFrom, /^2023-\d{2}-\d{2}$/);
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
      `Category ${cat.id} (${cat.label}) should have at least 2 S13 playbooks, got ${categoryCounts.get(cat.id)}`
    );
  }

  const serialized = JSON.stringify(S13_TACTICS);
  assert.equal(serialized.includes('undefined'), false, 'S13_TACTICS must not contain literal undefined');
  assert.equal(
    S14_PLUS_SPOILER_PATTERN.test(serialized),
    false,
    'S13_TACTICS must not contain S14+ spoiler terms'
  );
});

test('S13 战术库默认隐藏保护，传 { includeHidden: true } 可完整读取并按日期防剧透', () => {
  assert.ok(TACTICAL_LIBRARY_SEASONS.includes(S13_TACTICS));

  // 默认隐藏保护
  assert.equal(getTacticalLibraryForSeason('S13'), null);
  assert.equal(getTacticalLibraryForSeason('s13'), null);
  assert.deepEqual(getAllTacticalPlaybooks({ season: 'S13' }), []);
  assert.deepEqual(searchTacticalPlaybooks('双射手', { season: 'S13' }), []);

  // includeHidden: true 完整读取
  assert.strictEqual(getTacticalLibraryForSeason('S13', { includeHidden: true }), S13_TACTICS);
  assert.strictEqual(getTacticalLibraryForSeason('s13', { includeHidden: true }), S13_TACTICS);

  const allS13 = getAllTacticalPlaybooks({ season: 'S13', includeHidden: true });
  assert.equal(allS13.length, 10);

  const grouped = groupPlaybooksByCategory(allS13);
  for (const group of grouped) {
    assert.ok(group.items.length >= 2, `${group.category} should have >= 2 S13 items`);
  }

  // 2023-05-02 伦敦 MSI 开赛日：13.10 电刀重做（2023-05-17）与 13.19 世界赛（2023-10-10）条目必须被过滤
  const msiDatePlaybooks = getAllTacticalPlaybooks({
    season: 'S13',
    date: '2023-05-02',
    includeHidden: true,
  });
  assert.equal(
    msiDatePlaybooks.some((p) => p.id === 'S13_STATIKK_SHIV_REWORK_WAVE_CLEAR_AND_LETHALITY_WORLDS'),
    false,
    '13.10 Statikk Shiv rework playbook must be filtered out on 2023-05-02'
  );
  assert.equal(
    msiDatePlaybooks.some((p) => p.id === 'S13_WORLDS_T1_BOT_PRIO_TO_DRAGON_HERALD_CONTROL'),
    false,
    '13.19 Worlds playbook must be filtered out on 2023-05-02'
  );
  assert.equal(msiDatePlaybooks.length, 7);

  // 2023-11-19 世界赛决赛日：全部 10 条 S13 战术均已生效
  const worldsDatePlaybooks = getAllTacticalPlaybooks({
    season: 'S13',
    date: '2023-11-19',
    includeHidden: true,
  });
  assert.equal(worldsDatePlaybooks.length, 10);

  // 关键词检索与 Prompt 格式化
  const keriaHits = searchTacticalPlaybooks('Keria 双射手 女警', { season: 'S13', includeHidden: true });
  assert.ok(keriaHits.some((p) => p.id === 'S13_KERIA_DOUBLE_ADC_BOT_TECH_ASHE_CAIT_KALISTA_VARUS_BARD'));

  const t1Hits = searchTacticalPlaybooks('T1 发条 巴德 剑魔', { season: 'S13', includeHidden: true });
  assert.ok(t1Hits.some((p) => p.id === 'S13_T1_WORLDS_CHAMPION_ORIANNA_AZIR_BARD_RENATA_AATROX_RUMBLE'));

  const jdgHits = searchTacticalPlaybooks('JDG 金克丝 璐璐 蔚', { season: 'S13', includeHidden: true });
  assert.ok(jdgHits.some((p) => p.id === 'S13_JDG_MSI_SUMMER_JINX_APHELIOS_LULU_ANNIE_VI_WUKONG'));

  const formatted = formatTacticForPrompt(S13_TACTICS.playbooks[0]);
  assert.match(formatted.split('\n')[0], /^\[出装科研\] 【S13 战术】/);
});

test('S13 隐藏式日历骨架默认不可见，传 { includeHidden: true } 可读取完整 6 赛段且两份元数据同步', () => {
  // 绝不修改现有 S6-S9 日历范围
  assert.equal(DATE_MIN, '2016-01-01');
  assert.equal(DATE_MAX, '2019-12-31');
  assert.equal(FUTURE_SEASONS_VISIBLE, false);
  assert.equal(isFutureSeasonHidden('S13'), true);

  // 默认查询返回空 / null
  assert.deepEqual(getHiddenFutureSeasons(), []);
  assert.deepEqual(getFutureStagesForSeason('S13'), []);
  assert.equal(resolveFutureStageByDate('2023-05-21'), null);
  assert.equal(resolveFutureStageByDate('2023-11-19'), null);

  // includeHidden: true 可完整读取 S13（6 个赛段，含 S13_MSI 与 S13_WORLDS）
  const hiddenSeasons = getHiddenFutureSeasons({ includeHidden: true });
  const s13Entry = hiddenSeasons.find((s) => s.season === 'S13');
  assert.ok(s13Entry, 'S13 should be present when includeHidden: true');
  assert.equal(s13Entry.hidden, true);
  assert.equal(s13Entry.visibleInUi, false);
  assert.equal(s13Entry.status, 'HIDDEN_WIP');
  assert.equal(s13Entry.draftRule, '10ban');

  const stages = getFutureStagesForSeason('S13', { includeHidden: true });
  assert.equal(stages.length, 6);
  const stageIds = stages.map((s) => s.id);
  assert.deepEqual(stageIds, [
    'S13_SPRING_REG',
    'S13_SPRING_PO',
    'S13_MSI',
    'S13_SUMMER_REG',
    'S13_SUMMER_PO',
    'S13_WORLDS',
  ]);

  const msiStage = resolveFutureStageByDate('2023-05-21', { includeHidden: true });
  assert.ok(msiStage);
  assert.equal(msiStage.id, 'S13_MSI');
  assert.equal(msiStage.patch, '13.8');

  const worldsStage = resolveFutureStageByDate('2023-11-19', { includeHidden: true });
  assert.ok(worldsStage);
  assert.equal(worldsStage.id, 'S13_WORLDS');
  assert.equal(worldsStage.patch, '13.19');

  // 验证 engine/future_calendar_data.js 与 data/future_timeline_meta.json 严格同步且零 S14+ 剧透
  const jsonMeta = JSON.parse(readFileSync(resolveRoot('data/future_timeline_meta.json'), 'utf8'));
  assert.deepEqual(jsonMeta.seasons.S13, FUTURE_TIMELINE_META.seasons.S13);
  assert.equal(
    S14_PLUS_SPOILER_PATTERN.test(JSON.stringify(FUTURE_TIMELINE_META.seasons.S13)),
    false,
    'S13 future calendar metadata must not contain S14+ spoiler terms'
  );
});

test('dev_server.mjs 白名单放行 /engine/tactics/s13.js (HTTP 200)', async (t) => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  });

  const { port } = server.address();
  const resp = await fetch(`http://127.0.0.1:${port}/engine/tactics/s13.js`);
  assert.equal(resp.status, 200, '/engine/tactics/s13.js should return HTTP 200');
  const body = await resp.text();
  assert.ok(body.includes('export const S13_TACTICS'), 'Response should contain S13_TACTICS export');
});
