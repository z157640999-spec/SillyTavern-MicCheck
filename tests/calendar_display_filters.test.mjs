import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  CALENDAR_DISPLAY_FILTER_ITEMS,
  CalendarTab,
  DEFAULT_CALENDAR_DISPLAY_FILTERS,
  normalizeCalendarDisplayFilters,
} from '../ui/tab_calendar_draw.js';
import { createHubStorage, readHubPreferences } from '../ui/hub_storage.js';
import { AppShell } from '../ui/app_shell.js';
import { createCalendarMaster } from '../engine/calendar_master.js';

const source = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const json = (name) => JSON.parse(source(`data/${name}.json`));

const baseOptions = {
  championsDict: json('champions'),
  timelineStages: json('timeline_meta'),
  worldbookPresets: json('worldbook_presets'),
  calendarData: json('calendar_config'),
  lplSchedule: json('lpl_schedule'),
  tournamentHistory: json('tournament_history'),
};

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map.entries()),
  };
}

class DomStub extends EventTarget {
  constructor(tag = 'div', dataset = {}) {
    super();
    this.tagName = tag.toUpperCase();
    this.dataset = { ...dataset };
    this.attributes = new Map();
    this.classes = new Set();
    this.hidden = false;
    this.innerHTML = '';
    this.textContent = '';
    this.value = '';
    this.selectors = new Map();
    this.selectorAll = new Map();
    this.classList = {
      contains: (c) => this.classes.has(c),
      add: (...cs) => cs.forEach((c) => this.classes.add(c)),
      remove: (...cs) => cs.forEach((c) => this.classes.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (this.classes.has(c)) this.classes.delete(c);
          else this.classes.add(c);
        } else if (force) this.classes.add(c);
        else this.classes.delete(c);
      },
    };
  }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.get(k) ?? null; }
  querySelector(sel) { return this.selectors.get(sel) ?? null; }
  querySelectorAll(sel) { return this.selectorAll.get(sel) ?? []; }
  append() {}
  appendChild() {}
  remove() {}
  insertAdjacentHTML() {}
  click() { this.dispatchEvent(new Event('click')); }
}

test('DEFAULT_CALENDAR_DISPLAY_FILTERS 与 normalizeCalendarDisplayFilters 默认全开且防原型污染', () => {
  assert.equal(CALENDAR_DISPLAY_FILTER_ITEMS.length, 9);
  const expectedKeys = ['matches', 'champion', 'system', 'transfer', 'realmPBE', 'realmTR', 'realmCN', 'realmKR', 'hotfix'];
  assert.deepEqual(Object.keys(DEFAULT_CALENDAR_DISPLAY_FILTERS), expectedKeys);
  for (const key of expectedKeys) {
    assert.equal(DEFAULT_CALENDAR_DISPLAY_FILTERS[key], true);
  }

  const defaults = normalizeCalendarDisplayFilters(undefined);
  assert.deepEqual(defaults, DEFAULT_CALENDAR_DISPLAY_FILTERS);

  // 仅明确 false 关闭，其他真值/字符串/缺失字段均保持 true
  const custom = normalizeCalendarDisplayFilters({
    realmPBE: false,
    hotfix: false,
    matches: 'false',
    champion: 0,
    __proto__: { polluted: true },
  });
  assert.equal(custom.realmPBE, false);
  assert.equal(custom.hotfix, false);
  assert.equal(custom.matches, true);
  assert.equal(custom.champion, true);
  assert.equal(Object.hasOwn(custom, 'polluted'), false);
  assert.equal(({}).polluted, undefined);
});

test('日历格子按 9 项自定义筛选精确过滤角标/圆点/高亮，且右侧详情始终保留完整事件', () => {
  const calendar = createCalendarMaster(baseOptions.timelineStages, baseOptions.worldbookPresets, baseOptions.calendarData, baseOptions.championsDict);
  const tab = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });

  // 2017-10-05：S7 世界赛正赛揭幕（比赛日 + 奥恩禁用英雄变动 + 里程碑）
  // 2017-10-11：7.20 版本更新日（四服更新角标 + 机制改动 + 伊芙琳重做）
  const resolved = calendar.resolve('2017-10-05');
  const htmlAll = tab.renderSystemCalendar(resolved.stage, {}, '2017-10-05');

  const dayBtn = (html, date) => html.match(new RegExp(`<button[^>]*data-cal-day="${date}"[^>]*>[\\s\\S]*?<\\/button>`))?.[0] || '';

  // 默认全部开启：显示筛选计数 9/9，全部显示预设激活，格子角标与圆点齐全
  assert.match(htmlAll, /显示筛选 \(9\/9\)/);
  assert.match(htmlAll, /class="mc-cal-filter-preset is-active"[^>]*data-cal-filter-preset="all"/);
  const oct05All = dayBtn(htmlAll, '2017-10-05');
  const oct11All = dayBtn(htmlAll, '2017-10-11');
  assert.match(oct05All, /is-has-match/);
  assert.match(oct05All, /is-champ-event/);
  assert.match(oct05All, /is-milestone/);
  assert.match(oct11All, /is-realm-event/);
  assert.match(oct11All, /is-champ-event/);
  assert.match(htmlAll, /data-cal-realm="PBE"/);
  assert.match(htmlAll, /data-cal-realm="KR"/);
  assert.match(htmlAll, /mc-month-realms-strip/);

  // 逐项关闭 realmPBE、realmCN、hotfix、champion、matches、system、transfer
  tab.displayFilters = normalizeCalendarDisplayFilters({
    realmPBE: false,
    realmCN: false,
    hotfix: false,
    champion: false,
    matches: false,
    system: false,
    transfer: false,
  });
  const htmlFiltered = tab.renderSystemCalendar(resolved.stage, {}, '2017-10-05');
  assert.match(htmlFiltered, /显示筛选 \(2\/9\)/);
  assert.doesNotMatch(htmlFiltered, /data-cal-realm="PBE"/);
  assert.doesNotMatch(htmlFiltered, /data-cal-realm="CN"/);
  assert.match(htmlFiltered, /data-cal-realm="KR"/);
  const oct05Filtered = dayBtn(htmlFiltered, '2017-10-05');
  const oct11Filtered = dayBtn(htmlFiltered, '2017-10-11');
  assert.doesNotMatch(oct05Filtered, /is-has-match/);
  assert.doesNotMatch(oct05Filtered, /is-champ-event/);
  assert.doesNotMatch(oct05Filtered, /is-milestone/);
  assert.doesNotMatch(oct11Filtered, /is-champ-event/);
  assert.doesNotMatch(htmlFiltered, /is-sys-event/);
  // 关闭 hotfix 后热修角标与本月热修按钮隐藏
  assert.doesNotMatch(htmlFiltered, /data-cal-realm-patch="7\.20">[^<]*\*/);
  assert.doesNotMatch(htmlFiltered, /7\.20 热修<\/b>/);
  // 右侧当日详情面板仍完整保留比赛与英雄事件信息
  assert.match(htmlFiltered, /当日英雄版本与赛场变动/);
  assert.match(htmlFiltered, /历史里程碑/);

  // 关闭全部四个服务器：本月版本区折叠提示且顶部四服生效条不渲染
  tab.displayFilters = normalizeCalendarDisplayFilters({
    realmPBE: false,
    realmTR: false,
    realmCN: false,
    realmKR: false,
  });
  const htmlNoRealms = tab.renderSystemCalendar(resolved.stage, {}, '2017-10-05');
  assert.match(htmlNoRealms, /data-cal-month-patches-hidden/);
  assert.doesNotMatch(htmlNoRealms, /class="mc-month-realms-strip"/);
});

test('筛选面板展开/收起交互、连续点击芯片不自动折叠，以及 minimal / all 快捷预设精确切换', () => {
  const calendar = createCalendarMaster(baseOptions.timelineStages, baseOptions.worldbookPresets, baseOptions.calendarData, baseOptions.championsDict);
  const tab = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });
  const resolved = calendar.resolve('2017-10-05');
  tab.renderedStage = resolved.stage;

  const root = new DomStub('div');
  const toggleBtn = new DomStub('button');
  const panelEl = new DomStub('div');
  panelEl.hidden = true;
  const presetMinimal = new DomStub('button', { calFilterPreset: 'minimal' });
  const presetAll = new DomStub('button', { calFilterPreset: 'all' });
  const chipPbe = new DomStub('button', { calFilterKey: 'realmPBE' });
  const chipHotfix = new DomStub('button', { calFilterKey: 'hotfix' });

  root.selectors = new Map([
    ['[data-cal-filter-toggle]', toggleBtn],
    ['[data-cal-filter-panel]', panelEl],
  ]);
  root.selectorAll = new Map([
    ['[data-cal-filter-preset]', [presetMinimal, presetAll]],
    ['[data-cal-filter-key]', [chipPbe, chipHotfix]],
  ]);

  let committed = null;
  tab.bind(root, {
    onCalendarDisplayFiltersChange: (next) => { committed = next; },
    onRefresh: () => {},
  });

  // 1. 点击展开筛选面板
  assert.equal(tab.filterPanelOpen, false);
  toggleBtn.click();
  assert.equal(tab.filterPanelOpen, true);
  assert.equal(panelEl.hidden, false);
  assert.equal(toggleBtn.getAttribute('aria-expanded'), 'true');

  // 2. 连续点击两个芯片，面板保持展开不意外折叠
  chipPbe.click();
  assert.equal(committed.realmPBE, false);
  assert.equal(tab.filterPanelOpen, true);

  chipHotfix.click();
  assert.equal(committed.realmPBE, false);
  assert.equal(committed.hotfix, false);
  assert.equal(tab.filterPanelOpen, true);

  // 3. 点击「极简赛程」预设：仅保留 matches + realmTR
  presetMinimal.click();
  assert.deepEqual(committed, {
    matches: true,
    champion: false,
    system: false,
    transfer: false,
    realmPBE: false,
    realmTR: true,
    realmCN: false,
    realmKR: false,
    hotfix: false,
  });
  assert.equal(tab.filterPanelOpen, true);

  // 4. 点击「全部显示」预设：恢复全部 9 项
  presetAll.click();
  assert.deepEqual(committed, DEFAULT_CALENDAR_DISPLAY_FILTERS);

  // 5. 再次点击开关按钮收起面板
  toggleBtn.click();
  assert.equal(tab.filterPanelOpen, false);
  assert.equal(panelEl.hidden, true);
  assert.equal(toggleBtn.getAttribute('aria-expanded'), 'false');
});

test('hub_storage 与 AppShell 将 calendarDisplayFilters 持久化到 st_miccheck_v4_preferences 且不污染生涯存档', (t) => {
  const storage = createMemoryStorage();
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const oldDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: storage });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    writable: true,
    value: {
      createElement: () => new DomStub(),
      getElementById: () => null,
      addEventListener() {},
      removeEventListener() {},
    },
  });
  t.after(() => {
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else delete globalThis.localStorage;
    if (oldDoc) Object.defineProperty(globalThis, 'document', oldDoc);
    else delete globalThis.document;
  });

  const app1 = new AppShell({ ...baseOptions, mountRoot: new DomStub() });
  t.after(() => app1.unmount());
  app1.config.soundEnabled = false;
  assert.deepEqual(app1.config.calendarDisplayFilters, DEFAULT_CALENDAR_DISPLAY_FILTERS);

  app1.config.calendarDisplayFilters = normalizeCalendarDisplayFilters({
    realmPBE: false,
    realmCN: false,
    hotfix: false,
    champion: false,
  });
  const receipt = app1.persist({ preferencesOnly: true });
  assert.equal(receipt.preferences, 'saved');

  // 校验偏好存储已写入，且生涯存档 v3 中不包含 calendarDisplayFilters
  const prefsRaw = JSON.parse(storage.getItem('st_miccheck_v4_preferences'));
  assert.equal(prefsRaw.calendarDisplayFilters.realmPBE, false);
  assert.equal(prefsRaw.calendarDisplayFilters.realmCN, false);
  assert.equal(prefsRaw.calendarDisplayFilters.hotfix, false);
  assert.equal(prefsRaw.calendarDisplayFilters.champion, false);
  assert.equal(prefsRaw.calendarDisplayFilters.matches, true);

  const prefsRead = readHubPreferences(storage);
  assert.equal(prefsRead.calendarDisplayFilters.realmPBE, false);

  const campaignRaw = JSON.parse(storage.getItem('st_miccheck_v3_config') || '{}');
  assert.equal(Object.hasOwn(campaignRaw, 'calendarDisplayFilters'), false);

  // 新建 AppShell 重载后完整恢复筛选偏好
  const app2 = new AppShell({ ...baseOptions, mountRoot: new DomStub() });
  t.after(() => app2.unmount());
  assert.equal(app2.config.calendarDisplayFilters.realmPBE, false);
  assert.equal(app2.config.calendarDisplayFilters.realmCN, false);
  assert.equal(app2.config.calendarDisplayFilters.hotfix, false);
  assert.equal(app2.config.calendarDisplayFilters.champion, false);
  assert.equal(app2.config.calendarDisplayFilters.matches, true);
  assert.equal(app2.config.calendarDisplayFilters.realmTR, true);
  assert.equal(app2.tabs.calendar.displayFilters.realmPBE, false);

  // 验证 createHubStorage 直接保存也不跨通道泄漏
  const directStore = createHubStorage(storage, app2.config);
  assert.equal(directStore.save(app2.config).preferences, 'unchanged');
});
