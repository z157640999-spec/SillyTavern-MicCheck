import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import {
  ALL_CASTER_MILESTONES,
  CASTER_SEASON_ARCHIVES,
  HIDDEN_CASTER_MILESTONES,
  MAIN_CALENDAR_DATE_MAX,
  MAIN_CALENDAR_DATE_MIN,
  VISIBLE_CASTER_MILESTONES,
  getAllCasterArchiveEntries,
  getCasterArchiveEntry,
  getCasterCalendarEventsForDate,
  getCasterMilestoneDatesMap,
  getHiddenBucketForDate,
  getHiddenCasterCalendarEvents,
  normalizeCustomCasterMilestones,
} from '../engine/caster_calendar.js';
import {
  CASTERS,
  CASTERS_BY_ID,
  CASTER_RETIREMENT_META,
  applyCasterOverrides,
  normalizeCasterPreferences,
} from '../engine/caster_data.js';
import { resolveCommentaryDesk } from '../engine/caster_commentary.js';
import { buildTavernCommentaryDirective } from '../engine/directive_builder.js';
import { createCalendarMaster } from '../engine/calendar_master.js';
import { createBPBoardState, commitTurnAction, completeBPBoard } from '../engine/bp_board_state.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { createHubStorage, readHubPreferences } from '../ui/hub_storage.js';
import { CastersTab } from '../ui/tab_casters.js';
import { TeamsTab } from '../ui/tab_lpl_teams.js';
import { CalendarTab } from '../ui/tab_calendar_draw.js';

const loadJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), 'utf8'));
const champions = loadJson('../data/champions.json');
const timelineStages = loadJson('../data/timeline_meta.json');
const worldbookPresets = loadJson('../data/worldbook_presets.json');
const lplSchedule = loadJson('../data/lpl_schedule.json');

function buildReadyBoard(stageId, currentDate, blueTag = 'RNG', redTag = 'EDG') {
  const stage = timelineStages.find((s) => s.id === stageId);
  const stagePool = buildStageChampionPool(champions, { ...stage, currentDate });
  const blueTeam = worldbookPresets.find((p) => p.season === stage.season && p.team_tag === blueTag)
    || worldbookPresets.find((p) => p.season === stage.season);
  const redTeam = worldbookPresets.find((p) => p.season === stage.season && p.team_tag === redTag && p.preset_id !== blueTeam.preset_id)
    || worldbookPresets.find((p) => p.season === stage.season && p.preset_id !== blueTeam.preset_id);
  const board = createBPBoardState({
    stagePool,
    blueTeam: structuredClone(blueTeam),
    redTeam: structuredClone(redTeam),
    userSide: 'BLUE',
    povRole: 'Mid',
  });
  const poolIds = stagePool.available.map((c) => c.id);
  let cursor = 0;
  while (board.phase === 'DRAFTING') {
    const turn = board.turns[board.turnCursor];
    const picks = [];
    while (picks.length < turn.slots.length) {
      const cid = poolIds[cursor++];
      if (!board.usedChampionIds.has(cid)) picks.push(cid);
    }
    commitTurnAction(board, { championIds: picks });
  }
  completeBPBoard(board);
  return board;
}

test('S6–S9 解说赛季模块完整覆盖且里程碑 ID 全局唯一', () => {
  const ids = new Set();
  for (const season of ['S6', 'S7', 'S8', 'S9']) {
    const archive = CASTER_SEASON_ARCHIVES[season];
    assert.ok(archive, `缺少 ${season} 解说档案`);
    const expected = CASTERS.filter((c) => c.seasons.includes(season));
    for (const caster of expected) {
      assert.ok(archive.casterNotes[caster.id], `${season} 缺少解说 ${caster.id}`);
    }
    for (const ms of archive.milestones) {
      assert.equal(ids.has(ms.id), false, `重复里程碑 ID: ${ms.id}`);
      ids.add(ms.id);
      const inMain = ms.date >= MAIN_CALENDAR_DATE_MIN && ms.date <= MAIN_CALENDAR_DATE_MAX;
      assert.equal(ms.visibleInMainCalendar, inMain, `${ms.id} 可见标记与日期不符`);
      assert.equal(ms.hiddenCalendarBucket, getHiddenBucketForDate(ms.date), `${ms.id} 隐形分桶不符`);
    }
  }
  assert.equal(ALL_CASTER_MILESTONES.length, VISIBLE_CASTER_MILESTONES.length + HIDDEN_CASTER_MILESTONES.length);
  assert.ok(HIDDEN_CASTER_MILESTONES.some((m) => m.hiddenCalendarBucket === 'PRE_S6'));
  assert.ok(HIDDEN_CASTER_MILESTONES.some((m) => m.hiddenCalendarBucket === 'FUTURE_S10_PLUS'));
});

test('隐形日历隔离：默认查询不泄漏超范围节点，自定义超范围自动归入隐形日历', () => {
  const custom = normalizeCustomCasterMilestones([
    { casterId: 'wawa', date: '2013-03-16', type: 'debut', label: '早期 LPL 解说记录' },
    { casterId: 'wangduoduo', date: '2017-08-12', type: 'milestone', label: '自定义 S7 节点' },
    { casterId: 'tongxi', date: '2021-01-16', type: 'milestone', label: '自定义 S11 节点' },
    { casterId: 'not_exist', date: '2017-08-12', type: 'milestone', label: '非法解说' },
  ]);
  assert.equal(custom.length, 3);
  assert.equal(custom[0].visibleInMainCalendar, false);
  assert.equal(custom[0].hiddenCalendarBucket, 'PRE_S6');
  assert.equal(custom[1].visibleInMainCalendar, true);
  assert.equal(custom[1].hiddenCalendarBucket, null);
  assert.equal(custom[2].visibleInMainCalendar, false);
  assert.equal(custom[2].hiddenCalendarBucket, 'FUTURE_S10_PLUS');

  assert.equal(getCasterCalendarEventsForDate('2020-01-25').length, 0);
  assert.ok(getCasterCalendarEventsForDate('2020-01-25', { includeHidden: true }).length >= 1);
  assert.ok(getHiddenCasterCalendarEvents({ bucket: 'FUTURE_S10_PLUS', customMilestones: custom }).some((m) => m.date === '2021-01-16'));

  const datesMap = getCasterMilestoneDatesMap({ customMilestones: custom });
  assert.ok(datesMap['2017-08-12']?.some((m) => m.label === '自定义 S7 节点'));
  assert.equal(datesMap['2013-03-16'], undefined);
  assert.equal(datesMap['2021-01-16'], undefined);
});

test('解说档案覆写与偏好搭档实时互通至 BP 后解说脚本并严格防穿越', () => {
  const original = CASTERS_BY_ID.miller;
  const merged = applyCasterOverrides(original, {
    miller: {
      nickname: '米勒·自定义战地版',
      styleSummary: '测试自定义解说风格词条',
      draftLens: '测试自定义阵容视角锚点',
      catchphrases: ['测试专属金句一！'],
    },
    __proto__: { polluted: true },
  });
  assert.equal(merged.nickname, '米勒·自定义战地版');
  assert.equal(merged.isOverridden, true);
  assert.equal(original.nickname, '海尔兄弟·米勒');
  assert.equal(({}).polluted, undefined);

  const s8Board = buildReadyBoard('S8_SUMMER_REG', '2018-07-15');
  const desk = resolveCommentaryDesk(s8Board, {
    preferredPairingId: 'lpl_haier_cat',
    casterOverrides: {
      miller: { draftLens: '测试自定义阵容视角锚点', catchphrases: ['测试专属金句一！'] },
    },
  });
  assert.equal(desk.usedPreferredDesk, true);
  assert.deepEqual(desk.primaryDesk.map((c) => c.id), ['wawa', 'miller', 'cat']);
  const directive = buildTavernCommentaryDirective(s8Board, {
    preferredPairingId: 'lpl_haier_cat',
    casterOverrides: {
      miller: { draftLens: '测试自定义阵容视角锚点', catchphrases: ['测试专属金句一！'] },
    },
  });
  assert.match(directive, /测试自定义阵容视角锚点/);

  // S6 严格防穿越：不得让 S8 才出道的 Cat 或 S9 的瞳夕上席
  const s6Board = buildReadyBoard('S6_SUMMER_REG', '2016-07-15');
  const fallbackDesk = resolveCommentaryDesk(s6Board, {
    preferredPairingId: 'lpl_haier_cat',
  });
  assert.equal(fallbackDesk.primaryDesk.some((c) => c.id === 'cat'), false);
  assert.ok(fallbackDesk.preferredFallbackReason, '应返回防穿越回退原因');
});

test('hub_storage 安全持久化 casterPreferences 并过滤非法键', () => {
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  const prefs = normalizeCasterPreferences({
    casterOverrides: {
      wangduoduo: { nickname: '诗人多多', apiKey: 'should-drop' },
      __proto__: { evil: 1 },
    },
    preferredPairingId: 'lpl_wangduoduo_cat',
    preferredCasterIds: ['wangduoduo', 'cat', 'miller', 'wawa'],
    customMilestones: [
      { casterId: 'wangduoduo', date: '2020-05-01', type: 'milestone', label: 'S10 归档节点' },
    ],
  });
  assert.equal(prefs.preferredCasterIds.length, 3);
  const hub = createHubStorage(storage, {});
  const receipt = hub.save({ casterPreferences: prefs }, { preferencesOnly: true });
  assert.equal(receipt.preferences, 'saved');
  const loaded = readHubPreferences(storage);
  assert.equal(loaded.casterPreferences.preferredPairingId, 'lpl_wangduoduo_cat');
  assert.equal(loaded.casterPreferences.casterOverrides.wangduoduo.nickname, '诗人多多');
  assert.equal(loaded.casterPreferences.casterOverrides.wangduoduo.apiKey, undefined);
  assert.equal(loaded.casterPreferences.customMilestones[0].hiddenCalendarBucket, 'FUTURE_S10_PLUS');
});

test('相关人员子板块、解说档案隐形日历与日历首秀卡片渲染正常', () => {
  const stage = timelineStages.find((s) => s.id === 'S7_SUMMER_REG');
  const teamsTab = new TeamsTab();
  const teamsHtml = teamsTab.render({
    stage,
    stagePool: buildStageChampionPool(champions, stage),
    saved: { currentDate: '2017-06-08', showCrossEraPresets: false, teamOverrides: {}, blueTeam: null, redTeam: null, rosterLedger: [] },
    presets: worldbookPresets,
    allPresets: worldbookPresets,
    champions,
    casterPreferences: {},
  });
  assert.match(teamsHtml, /data-personnel-subtab="teams"/);
  assert.match(teamsHtml, /data-personnel-subtab="casters"/);

  teamsTab.openCaster('wangduoduo');
  assert.equal(teamsTab.subTab, 'casters');
  const castersHtml = teamsTab.render({
    stage,
    stagePool: buildStageChampionPool(champions, stage),
    saved: { currentDate: '2017-06-08', showCrossEraPresets: false, teamOverrides: {}, blueTeam: null, redTeam: null, rosterLedger: [] },
    presets: worldbookPresets,
    allPresets: worldbookPresets,
    champions,
    casterPreferences: {},
  });
  assert.match(castersHtml, /王多多/);
  assert.match(castersHtml, /2017-06-08/);
  assert.match(castersHtml, /主控日历隐藏层/);
  assert.match(castersHtml, /data-caster-open-hidden/);
  assert.match(castersHtml, /data-caster-jump-date="2017-06-08"/);
  assert.doesNotMatch(castersHtml, /data-caster-toggle-hidden/);

  // 隐藏归档入口必须能实际打开隐藏视图并由调用方刷新界面。
  let openHiddenClick = null;
  let openHiddenRefreshes = 0;
  const castersBindRoot = {
    querySelectorAll: () => [],
    querySelector: (selector) => (selector === '[data-caster-open-hidden]'
      ? { addEventListener: (type, handler) => { if (type === 'click') openHiddenClick = handler; } }
      : null),
  };
  const castersWithEntry = new CastersTab();
  castersWithEntry.bind(castersBindRoot, {
    casterPreferences: {},
    refresh: () => { openHiddenRefreshes += 1; },
  });
  assert.equal(typeof openHiddenClick, 'function');
  openHiddenClick();
  assert.equal(castersWithEntry.showHidden, true);
  assert.equal(openHiddenRefreshes, 1);

  const castersTab = new CastersTab();
  castersTab.showHidden = true;
  const hiddenView = castersTab.render({ saved: { currentDate: '2017-06-08' }, casterPreferences: {} });
  assert.match(hiddenView, /PRE_S6/);
  assert.match(hiddenView, /FUTURE_S10_PLUS/);

  // 主日历 UI 保持清爽，不展示个人解说卡片
  const calTab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule });
  calTab.viewYear = 2017;
  calTab.viewMonth = 6;
  calTab.selectedDate = '2017-06-08';
  const calHtml = calTab.render(stage, buildStageChampionPool(champions, stage), {}, '2017-06-08', {}, {}, null, '', null, { lazyPanels: true });
  assert.doesNotMatch(calHtml, /mc-cal-caster-pill/);
  assert.doesNotMatch(calHtml, /data-open-caster-archive=/);

  // 主控日历统一隐藏开关：默认关闭不暴露，显式 { includeHidden: true } 返回 S10–S16 未开放赛季与全部解说标注
  const calendarConfig = loadJson('../data/calendar_config.json');
  const master = createCalendarMaster(timelineStages, worldbookPresets, calendarConfig, champions);
  assert.deepEqual(master.getHiddenSeasons(), []);
  assert.equal(master.getHiddenSeasons({ includeHidden: true }).length, 7);
  assert.equal(master.resolveHiddenDate('2020-10-15'), null);
  assert.equal(master.resolveHiddenDate('2020-10-15', { includeHidden: true })?.season, 'S10');
  assert.deepEqual(master.getHiddenAnnotationsForDate('2017-06-08'), []);
  assert.ok(master.getHiddenAnnotationsForDate('2017-06-08', { includeHidden: true }).some((ev) => ev.casterId === 'wangduoduo'));
  assert.deepEqual(master.getAllHiddenAnnotations(), []);
  assert.ok(master.getAllHiddenAnnotations({ includeHidden: true }).length >= 76);
});

test('getAllCasterArchiveEntries 支持赛季、赛区与关键词过滤，且首秀跨范围标签正确', () => {
  const s9Only = getAllCasterArchiveEntries({ season: 'S9', region: 'LPL' });
  assert.ok(s9Only.some((e) => e.id === 'tongxi'));
  assert.equal(s9Only.some((e) => e.id === 'haokai'), false);
  const wawa = getCasterArchiveEntry('wawa');
  assert.equal(wawa.debutInMainCalendar, false);
  assert.equal(wawa.hiddenCalendarBucket, 'PRE_S6');
  const duoduo = getCasterArchiveEntry('wangduoduo');
  assert.equal(duoduo.debutInMainCalendar, true);
  assert.equal(duoduo.debutDate, '2017-06-08');
  assert.equal(duoduo.isRetired, false);
  assert.equal(duoduo.careerStatus.spanLabel, 'S7 起');
  assert.doesNotMatch(duoduo.careerStatus.spanLabel, /S9/);

  const remember = getCasterArchiveEntry('remember');
  assert.equal(remember.isRetired, true);
  assert.equal(remember.retiredSeason, 'S13');
  assert.equal(remember.careerStatus.spanLabel, 'S6–S13');
  assert.equal(remember.careerStatus.statusBadge, 'S13 离任');

  const suxiaoyan = getCasterArchiveEntry('suxiaoyan');
  assert.equal(suxiaoyan.retiredSeason, 'S8');
  assert.equal(suxiaoyan.careerStatus.statusBadge, 'S8 退役');

  const yutong = getCasterArchiveEntry('yutong');
  assert.equal(yutong.retiredSeason, 'S15');
  assert.equal(yutong.careerStatus.spanLabel, 'S7–S15');

  const kim = getCasterArchiveEntry('kimdongjun');
  assert.equal(kim.retiredSeason, 'S16');
  assert.equal(kim.careerStatus.spanLabel, 'S6–S16');

  // 全部 19 位已退役/离任解说的具体日期均已按同一套隐藏标法挂载进主控日历
  const calendarConfig = loadJson('../data/calendar_config.json');
  const master = createCalendarMaster(timelineStages, worldbookPresets, calendarConfig, champions);
  for (const [casterId, meta] of Object.entries(CASTER_RETIREMENT_META)) {
    assert.deepEqual(master.getHiddenAnnotationsForDate(meta.retiredDate), []);
    const hits = master.getHiddenAnnotationsForDate(meta.retiredDate, { includeHidden: true });
    assert.ok(
      hits.some((ev) => ev.casterId === casterId && ev.type === 'farewell'),
      `主控日历隐藏层缺少 ${casterId} 的退役/离任日期 ${meta.retiredDate}`,
    );
  }
  const remHits = master.getHiddenAnnotationsForDate('2023-03-06', { includeHidden: true });
  assert.ok(remHits.some((ev) => ev.casterId === 'remember' && ev.hiddenCalendarBucket === 'FUTURE_S10_PLUS' && ev.futureStageId === 'S13_SPRING_REG'));
  const yutongHits = master.getHiddenAnnotationsForDate('2025-03-15', { includeHidden: true });
  assert.ok(yutongHits.some((ev) => ev.casterId === 'yutong' && ev.hiddenCalendarBucket === 'FUTURE_S10_PLUS'));
});
