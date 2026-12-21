import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { createPreviewServer } from '../dev_server.mjs';
import { DATE_MAX, DATE_MIN } from '../engine/calendar_master.js';
import {
  FUTURE_DATE_MAX,
  FUTURE_DATE_MIN,
  FUTURE_SEASON_IDS,
  FUTURE_SEASONS_VISIBLE,
  getFutureStagesForSeason,
  getHiddenFutureSeasons,
  isFutureSeasonHidden,
  resolveFutureStageByDate,
} from '../engine/future_calendar.js';
import {
  TACTICAL_LIBRARY_SEASONS,
  TACTIC_CATEGORIES,
  TACTIC_CATEGORY_LABELS,
  formatTacticForPrompt,
  getAllTacticalPlaybooks,
  getTacticalLibraryForSeason,
  groupPlaybooksByCategory,
  searchTacticalPlaybooks,
} from '../engine/tactical_library.js';
import { S06_TACTICS } from '../engine/tactics/s06.js';

const rootUrl = new URL('../', import.meta.url);
const resolveRoot = (relPath) => fileURLToPath(new URL(relPath, rootUrl));

const SPOILER_PATTERN = /符文重铸|香炉怪|塔镀层|龙魂|巢虫|全局BP|无畏征召|厄塔汗/;

test('隐藏式后续赛季日历底座默认不可见，且既有 calendar_master DATE_MAX 毫发无损', () => {
  assert.equal(DATE_MIN, '2016-01-01');
  assert.equal(DATE_MAX, '2019-12-31');

  assert.equal(FUTURE_SEASONS_VISIBLE, false);
  assert.deepEqual(FUTURE_SEASON_IDS, ['S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16']);
  assert.equal(FUTURE_DATE_MIN, '2020-01-01');
  assert.equal(FUTURE_DATE_MAX, '2026-12-31');

  assert.deepEqual(getHiddenFutureSeasons(), []);
  assert.deepEqual(getFutureStagesForSeason('S10'), []);
  assert.equal(resolveFutureStageByDate('2020-05-01'), null);

  for (const season of FUTURE_SEASON_IDS) {
    assert.equal(isFutureSeasonHidden(season), true, `${season} should be hidden by default`);
  }
  assert.equal(isFutureSeasonHidden('S6'), false);

  const meta = JSON.parse(readFileSync(resolveRoot('data/future_timeline_meta.json'), 'utf8'));
  assert.equal(meta.schemaVersion, 1);
  assert.equal(meta.defaultVisible, false);
  assert.equal(meta.status, 'HIDDEN_WIP');
  assert.deepEqual(meta.dateRange, { min: '2020-01-01', max: '2026-12-31' });
  assert.equal(typeof meta.seasons, 'object');
  assert.ok(meta.seasons !== null && !Array.isArray(meta.seasons));
  for (const seasonData of Object.values(meta.seasons)) {
    assert.equal(seasonData.hidden, true, `${seasonData.season} in future_timeline_meta.json must remain hidden`);
    assert.equal(seasonData.visibleInUi, false, `${seasonData.season} in future_timeline_meta.json must not be visibleInUi`);
  }
});

test('TACTIC_CATEGORIES 恰好定义 5 大分类 ID、中文标签与冻结结构', () => {
  assert.equal(Object.isFrozen(TACTIC_CATEGORIES), true);
  assert.equal(TACTIC_CATEGORIES.length, 5);
  assert.deepEqual(
    TACTIC_CATEGORIES.map((c) => ({ id: c.id, label: c.label })),
    [
      { id: 'item_research', label: '出装科研' },
      { id: 'rune_research', label: '符文天赋科研' },
      { id: 'macro_research', label: '运营科研' },
      { id: 'comp_synergy', label: '阵容组合' },
      { id: 'off_meta_lane', label: '非常规分路' },
    ]
  );
  assert.deepEqual(TACTIC_CATEGORY_LABELS, {
    item_research: '出装科研',
    rune_research: '符文天赋科研',
    macro_research: '运营科研',
    comp_synergy: '阵容组合',
    off_meta_lane: '非常规分路',
  });
});

test('S06_TACTICS 包含 10 套完整战术、5 大分类全覆盖、ID 唯一、无 undefined 且零未来剧透词', () => {
  assert.equal(S06_TACTICS.season, 'S6');
  assert.equal(S06_TACTICS.year, 2016);
  assert.equal(S06_TACTICS.draftRule, '6ban');
  assert.equal(S06_TACTICS.patchSpan, '6.1–6.24');
  assert.equal(S06_TACTICS.hidden, false);
  assert.ok(Array.isArray(S06_TACTICS.keyMetaShifts) && S06_TACTICS.keyMetaShifts.length >= 3);
  assert.equal(S06_TACTICS.playbooks.length, 10);

  const validCategoryIds = new Set(TACTIC_CATEGORIES.map((c) => c.id));
  const categoryCounts = new Map(TACTIC_CATEGORIES.map((c) => [c.id, 0]));
  const ids = new Set();
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];

  for (const pb of S06_TACTICS.playbooks) {
    assert.ok(typeof pb.id === 'string' && pb.id.startsWith('S6_'));
    assert.equal(ids.has(pb.id), false, `Duplicate playbook id: ${pb.id}`);
    ids.add(pb.id);

    assert.equal(pb.season, 'S6');
    assert.ok(validCategoryIds.has(pb.category), `Invalid category on ${pb.id}: ${pb.category}`);
    categoryCounts.set(pb.category, (categoryCounts.get(pb.category) || 0) + 1);
    assert.ok(typeof pb.name === 'string' && pb.name.length > 0);
    assert.ok(typeof pb.archetype === 'string' && pb.archetype.length > 0);
    assert.match(pb.availableFrom, /^2016-\d{2}-\d{2}$/);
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
      `Category ${cat.id} (${cat.label}) should have at least 2 S6 playbooks, got ${categoryCounts.get(cat.id)}`
    );
  }

  const serialized = JSON.stringify(S06_TACTICS);
  assert.equal(serialized.includes('undefined'), false, 'S06_TACTICS must not contain literal undefined');
  assert.equal(SPOILER_PATTERN.test(serialized), false, 'S06_TACTICS must not contain future-season spoiler terms');
});

test('tactical_library 查询、分类过滤、分组顺序、日期防剧透、关键词检索与 Prompt 格式化正常', () => {
  assert.ok(TACTICAL_LIBRARY_SEASONS.length >= 1);
  assert.strictEqual(getTacticalLibraryForSeason('S6'), S06_TACTICS);
  assert.strictEqual(getTacticalLibraryForSeason('s06'), S06_TACTICS);
  assert.equal(getTacticalLibraryForSeason('S10'), null);

  // 全量与按日期防剧透过滤
  const allS6 = getAllTacticalPlaybooks({ season: 'S6' });
  assert.equal(allS6.length, 10);

  const springOnly = getAllTacticalPlaybooks({ season: 'S6', date: '2016-02-01' });
  assert.equal(springOnly.length, 4);
  assert.equal(springOnly.some((p) => p.id === 'S6_COLOSSUS_HARD_ENGAGE'), false);
  assert.equal(springOnly.some((p) => p.id === 'S6_FIRST_BRICK_POKE_SIEGE'), false);
  assert.equal(springOnly.some((p) => p.id === 'S6_MF_SUPPORT_COUNTER_ZYRA'), false);

  // 按分类 ID 与中文标签过滤
  const byCategoryId = getAllTacticalPlaybooks({ season: 'S6', category: 'off_meta_lane' });
  const byCategoryLabel = getAllTacticalPlaybooks({ season: 'S6', category: '非常规分路' });
  assert.equal(byCategoryId.length, 2);
  assert.deepEqual(
    byCategoryId.map((p) => p.id),
    byCategoryLabel.map((p) => p.id)
  );
  assert.ok(byCategoryId.some((p) => p.id === 'S6_MF_SUPPORT_COUNTER_ZYRA'));
  assert.equal(getAllTacticalPlaybooks({ season: 'S6', category: 'unknown_category' }).length, 0);

  // 按 5 大分类固定顺序分组
  const grouped = groupPlaybooksByCategory(allS6);
  assert.deepEqual(
    grouped.map((g) => ({ category: g.category, label: g.label, icon: g.icon, count: g.items.length })),
    [
      { category: 'item_research', label: '出装科研', icon: '🧪', count: 2 },
      { category: 'rune_research', label: '符文天赋科研', icon: '📜', count: 2 },
      { category: 'macro_research', label: '运营科研', icon: '🗺️', count: 2 },
      { category: 'comp_synergy', label: '阵容组合', icon: '⚔️', count: 2 },
      { category: 'off_meta_lane', label: '非常规分路', icon: '🔀', count: 2 },
    ]
  );

  const byTag = getAllTacticalPlaybooks({ season: 'S6', tag: '换线' });
  assert.equal(byTag.length, 1);
  assert.equal(byTag[0].id, 'S6_LANESWAP_FAST_PUSH');

  // 中英文英雄、关键词、分类中文标签、战队检索
  const byEngChamp = searchTacticalPlaybooks('Nidalee', { season: 'S6' });
  assert.ok(byEngChamp.some((p) => p.id === 'S6_SOTA_CARRY_JUNGLE'));

  const byCnKeyword = searchTacticalPlaybooks('巨像 救赎', { season: 'S6' });
  assert.equal(byCnKeyword.length, 1);
  assert.equal(byCnKeyword[0].id, 'S6_COLOSSUS_HARD_ENGAGE');

  const byCategorySearch = searchTacticalPlaybooks('出装科研', { season: 'S6' });
  assert.equal(byCategorySearch.length, 2);
  assert.ok(byCategorySearch.every((p) => p.category === 'item_research'));

  const byTeam = searchTacticalPlaybooks('ROX Tigers', { date: '2016-08-15' });
  assert.ok(byTeam.length >= 2);
  assert.equal(byTeam.some((p) => p.id === 'S6_COLOSSUS_HARD_ENGAGE'), false);
  assert.equal(byTeam.some((p) => p.id === 'S6_MF_SUPPORT_COUNTER_ZYRA'), false);

  // Prompt 格式化（首行含分类中文标签）
  const formatted = formatTacticForPrompt(S06_TACTICS.playbooks[0]);
  const firstLine = formatted.split('\n')[0];
  assert.match(firstLine, /^\[运营科研\] 【S6 战术】换线速推交换外塔体系/);
  assert.match(formatted, /核心英雄：/);
  assert.match(formatted, /致胜条件：/);
  assert.match(formatted, /执行节奏：/);
  assert.match(formatted, /BP要点：/);
  assert.match(formatted, /天赋装备：/);
  assert.match(formatted, /反制思路：/);
  assert.equal(formatTacticForPrompt(null), '');
});

test('dev_server.mjs 公开白名单放行新增战术库与隐藏日历模块 (HTTP 200)', async (t) => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  });

  const { port } = server.address();
  const paths = [
    '/engine/future_calendar.js',
    '/engine/future_calendar_data.js',
    '/engine/tactical_library.js',
    '/engine/tactics/s06.js',
  ];
  for (const assetPath of paths) {
    const resp = await fetch(`http://127.0.0.1:${port}${assetPath}`);
    assert.equal(resp.status, 200, `${assetPath} should return HTTP 200`);
    const body = await resp.text();
    assert.ok(body.length > 100, `${assetPath} should return non-empty JS content`);
  }
});
