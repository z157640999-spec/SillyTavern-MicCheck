import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { CalendarTab } from '../ui/tab_calendar_draw.js';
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

class DomStub extends EventTarget {
  constructor(tag = 'div', dataset = {}) {
    super();
    this.tagName = tag.toUpperCase();
    this.dataset = { ...dataset };
    this.attributes = new Map();
    this.classes = new Set();
    this.hidden = false;
    this.value = '';
    this.scrollTop = 0;
    this.clientHeight = 720;
    this.offsetTop = 0;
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
  click() { this.dispatchEvent(new Event('click')); }
}

test('问题1：第一页底部统一收纳至 mc-cal-compact-meta，英雄变动与服务器更新默认折叠且保留兼容标记', () => {
  const calendar = createCalendarMaster(
    baseOptions.timelineStages,
    baseOptions.worldbookPresets,
    baseOptions.calendarData,
    baseOptions.championsDict,
  );
  const tab = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });

  // 2017-10-05：含比赛日音乐条、历史里程碑、奥恩禁用英雄变动
  const oct05 = calendar.resolve('2017-10-05');
  const htmlOct05 = tab.renderSystemCalendar(oct05.stage, {}, '2017-10-05');
  assert.match(htmlOct05, /<div class="mc-cal-compact-meta">/);
  assert.match(htmlOct05, /data-cal-anthem-bar/);
  assert.match(htmlOct05, /历史里程碑/);
  assert.match(htmlOct05, /<details class="mc-cal-champ-card is-compact">/);
  assert.match(htmlOct05, /当日英雄版本与赛场变动/);
  assert.match(htmlOct05, /奥恩/);

  // 2017-10-11：含服务器更新与英雄重做
  const oct11 = calendar.resolve('2017-10-11');
  const htmlOct11 = tab.renderSystemCalendar(oct11.stage, {}, '2017-10-11');
  assert.match(htmlOct11, /<div class="mc-cal-compact-meta">/);
  assert.match(htmlOct11, /<details class="mc-cal-champ-card is-compact">/);
  assert.match(htmlOct11, /<details class="mc-cal-sys-card is-realm-update is-compact">/);
  assert.match(htmlOct11, /展开 ⌄/);
});

test('问题2：已结算比赛自动合拢沉底至同日赛程末尾，未打完比赛顶替 Hero 位；全部打完时 Hero 展示最后一场', () => {
  const timelineStages = [
    { id: 'S7_WORLDS_GRP', season: 'S7', stage_name: 'S7 全球总决赛小组赛', date_range: '2017-10-05 ~ 2017-10-15', default_date: '2017-10-05', patch: '7.18', patch_covered: true },
  ];
  const lplSchedule = [
    { id: 's7_m1', date: '2017-10-05', time: '15:30', stageId: 'S7_WORLDS_GRP', category: 'WORLDS', round: '小组赛第1场', format: 'BO1', group: 'C', blue: 'RNG', red: 'FB', venue: '武汉体育中心体育馆' },
    { id: 's7_m2', date: '2017-10-05', time: '16:30', stageId: 'S7_WORLDS_GRP', category: 'WORLDS', round: '小组赛第2场', format: 'BO1', group: 'C', blue: 'G2', red: 'SSG', venue: '武汉体育中心体育馆' },
    { id: 's7_m3', date: '2017-10-05', time: '17:30', stageId: 'S7_WORLDS_GRP', category: 'WORLDS', round: '小组赛第3场', format: 'BO1', group: 'A', blue: 'SKT', red: 'C9', venue: '武汉体育中心体育馆' },
  ];
  const tab = new CalendarTab({ timelineStages, worldbookPresets: [], lplSchedule });
  tab.viewYear = 2017;
  tab.viewMonth = 10;
  tab.selectedDate = '2017-10-05';
  tab.lastStageId = 'S7_WORLDS_GRP';

  // 第 1 场 RNG vs FB 已结算 -> Hero 变为第 2 场 G2 vs SSG，RNG vs FB 沉底至同日赛程末尾且带 is-settled
  const htmlPartial = tab.renderSystemCalendar(timelineStages[0], {}, '2017-10-05', {}, {
    s7_m1: { blue: 'RNG', red: 'FB', winner: 'RNG', score: '1:0' },
  });

  const heroBlock = htmlPartial.split('mc-same-day-section')[0];
  assert.match(heroBlock, /mc-hero-match-wrap/);
  assert.match(heroBlock, /G2/);
  assert.match(heroBlock, /SSG/);
  assert.doesNotMatch(heroBlock, /data-cal-open-match="s7_m1"/);

  const sameDayBlock = htmlPartial.split('mc-same-day-list')[1].split('</section>')[0];
  const rowMatches = [...sameDayBlock.matchAll(/<div class="mc-syscal-card-wrap mc-match-row-wrap([^"]*)"[\s\S]*?data-cal-open-match="([^"]+)"/g)];
  assert.equal(rowMatches.length, 2);
  assert.equal(rowMatches[0][2], 's7_m3');
  assert.equal(rowMatches[0][1].includes('is-settled'), false);
  assert.equal(rowMatches[1][2], 's7_m1');
  assert.equal(rowMatches[1][1].includes('is-settled'), true);

  // 全部 3 场都已结算 -> Hero 展示压轴最后一场 s7_m3 (SKT vs C9)
  const htmlAllSettled = tab.renderSystemCalendar(timelineStages[0], {}, '2017-10-05', {}, {
    s7_m1: { blue: 'RNG', red: 'FB', winner: 'RNG', score: '1:0' },
    s7_m2: { blue: 'G2', red: 'SSG', winner: 'SSG', score: '1:0' },
    s7_m3: { blue: 'SKT', red: 'C9', winner: 'SKT', score: '1:0' },
  });

  const heroAllBlock = htmlAllSettled.split('mc-same-day-section')[0];
  assert.match(heroAllBlock, /data-cal-open-match="s7_m3"/);
  assert.match(heroAllBlock, /已结算/);
});

test('问题3：第二页筛选切换原地局部更新不触发 onRefresh，保持 activeCalPage=2；点击具体比赛日后回到 activeCalPage=1', () => {
  const timelineStages = [
    { id: 'S7_WORLDS', season: 'S7', stage_name: 'S7 全球总决赛', date_range: '2017-10-05 ~ 2017-11-04', default_date: '2017-10-05', patch: '7.18', patch_covered: true },
    { id: 'S7_SUMMER_PO', season: 'S7', stage_name: 'S7 夏季季后赛', date_range: '2017-08-22 ~ 2017-09-03', default_date: '2017-08-22', patch: '7.16', patch_covered: true },
  ];
  const lplSchedule = [
    { id: 's7_w1', date: '2017-10-05', time: '15:30', stageId: 'S7_WORLDS', category: 'WORLDS', round: '小组赛第1场', format: 'BO1', group: 'C', blue: 'RNG', red: 'FB', venue: '武汉体育中心体育馆' },
    { id: 's7_w2', date: '2017-10-19', time: '16:00', stageId: 'S7_WORLDS', category: 'WORLDS', round: '八强赛第1场', format: 'BO5', blue: 'LZ', red: 'SSG', venue: '广州体育馆' },
    { id: 's7_w3', date: '2017-10-20', time: '16:00', stageId: 'S7_WORLDS', category: 'WORLDS', round: '八强赛第2场', format: 'BO5', blue: 'SKT', red: 'MSF', venue: '广州体育馆' },
    { id: 's7_po1', date: '2017-09-01', time: '17:00', stageId: 'S7_SUMMER_PO', category: 'LPL_PO', round: '夏季赛总决赛', format: 'BO5', blue: 'EDG', red: 'RNG', venue: '五棵松体育馆' },
  ];
  const tab = new CalendarTab({ timelineStages, worldbookPresets: [], lplSchedule });
  tab.renderedStage = timelineStages[0];
  assert.equal(tab.activeCalPage, 1);

  // 验证真实渲染出的第二页 HTML 包含完整的原地局部替换容器标识
  const ssrHtml = tab.renderSystemCalendar(timelineStages[0], {}, '2017-10-05');
  assert.match(ssrHtml, /class="mc-sh-hero is-cat-worlds"/);
  assert.match(ssrHtml, /class="mc-sh-round-bar"/);
  assert.match(ssrHtml, /class="mc-sh-rounds"/);
  assert.match(ssrHtml, /class="mc-sh-date-strip"/);
  assert.match(ssrHtml, /class="mc-sh-day-head"/);
  assert.match(ssrHtml, /class="mc-sh-match-list"/);
  assert.match(ssrHtml, /data-cal-mobile-drawer-host/);

  const buildRoot = () => {
    const root = new DomStub('div');
    const feed = new DomStub('div');
    feed.clientHeight = 760;
    feed.style = { scrollSnapType: 'y mandatory' };
    const page1 = new DomStub('section', { calPage: '1' });
    page1.offsetTop = 0;
    const page2 = new DomStub('section', { calPage: '2' });
    page2.offsetTop = 760;
    const dot1 = new DomStub('button', { calScrollPage: '1' });
    const dot2 = new DomStub('button', { calScrollPage: '2' });
    const btnCatWorlds = new DomStub('button', { calSeasonCat: 'WORLDS' });
    btnCatWorlds.classList.add('is-active');
    const btnCatPo = new DomStub('button', { calSeasonCat: 'LPL_PO' });
    const btnRoundGroup = new DomStub('button', { calSeasonRound: 'GROUP' });
    btnRoundGroup.classList.add('is-active');
    const btnRoundQf = new DomStub('button', { calSeasonRound: 'QF' });
    const btnDate19 = new DomStub('button', { calSeasonDate: '2017-10-19' });
    const btnDate20 = new DomStub('button', { calSeasonDate: '2017-10-20' });
    const searchInput = new DomStub('input', {});
    const btnDrawerStages = new DomStub('button', { calMobileDrawer: 'stages' });
    const btnStage = new DomStub('button', { calStage: 'S7_SUMMER_PO' });
    const btnDay = new DomStub('button', { calDay: '2017-10-19', calDayStage: 'S7_WORLDS' });
    const btnJumpSys = new DomStub('button', { calJumpSysDate: '2017-10-11', calJumpSysStage: 'S7_WORLDS' });

    const heroEl = new DomStub('div');
    heroEl.innerHTML = 'INITIAL_HERO';
    const roundsEl = new DomStub('div');
    roundsEl.innerHTML = 'INITIAL_ROUNDS';
    const dateStripEl = new DomStub('div');
    dateStripEl.innerHTML = 'INITIAL_DATES';
    const dayHeadEl = new DomStub('div');
    dayHeadEl.innerHTML = 'INITIAL_DAY_HEAD';
    const matchListEl = new DomStub('div');
    matchListEl.innerHTML = 'INITIAL_MATCHES';
    const mobileCtaEl = new DomStub('button', { calDay: '2017-10-05', calDayStage: 'S7_WORLDS' });
    const drawerHostEl = new DomStub('div');
    drawerHostEl.innerHTML = '';

    root.selectors.set('[data-cal-feed]', feed);
    root.selectors.set('[data-cal-page="1"]', page1);
    root.selectors.set('[data-cal-page="2"]', page2);
    root.selectors.set('.mc-sh-hero', heroEl);
    root.selectors.set('.mc-sh-rounds', roundsEl);
    root.selectors.set('.mc-sh-date-strip', dateStripEl);
    root.selectors.set('.mc-sh-day-head', dayHeadEl);
    root.selectors.set('.mc-sh-match-list', matchListEl);
    root.selectors.set('.mc-sh-mobile-bar-cta', mobileCtaEl);
    root.selectors.set('[data-cal-mobile-drawer-host]', drawerHostEl);

    root.selectorAll.set('.mc-page-dot', [dot1, dot2]);
    root.selectorAll.set('[data-cal-scroll-page]', [dot1, dot2]);
    root.selectorAll.set('[data-cal-season-cat]', [btnCatWorlds, btnCatPo]);
    root.selectorAll.set('[data-cal-season-round]', [btnRoundGroup, btnRoundQf]);
    root.selectorAll.set('[data-cal-season-date]', [btnDate19, btnDate20]);
    root.selectorAll.set('[data-cal-season-search]', [searchInput]);
    root.selectorAll.set('[data-cal-mobile-drawer]', [btnDrawerStages]);
    root.selectorAll.set('[data-cal-stage]', [btnStage]);
    root.selectorAll.set('[data-cal-day]', [btnDay]);
    root.selectorAll.set('[data-cal-jump-sys-date]', [btnJumpSys]);

    return {
      root, feed, dot1, dot2,
      btnCatWorlds, btnCatPo, btnRoundGroup, btnRoundQf, btnDate19, btnDate20,
      searchInput, btnDrawerStages, btnStage, btnDay, btnJumpSys,
      heroEl, roundsEl, dateStripEl, dayHeadEl, matchListEl, mobileCtaEl, drawerHostEl,
    };
  };

  let refreshCount = 0;
  let stageChangeCount = 0;
  const rebind = () => {
    const els = buildRoot();
    tab.bind(els.root, {
      stage: timelineStages[0],
      onStage: () => { stageChangeCount += 1; },
      onRefresh: () => { refreshCount += 1; },
    });
    return els;
  };

  let els = rebind();
  els.dot2.click();
  assert.equal(tab.activeCalPage, 2);

  // 1) 点击轮次子 Tab -> 不触发 onRefresh，保留 hero 原节点，原地更新日期条与比赛列表
  els.btnRoundQf.click();
  assert.equal(refreshCount, 0);
  assert.equal(tab.activeCalPage, 2);
  assert.equal(tab.seasonRoundFilter, 'QF');
  assert.equal(els.heroEl.innerHTML, 'INITIAL_HERO');
  assert.equal(els.btnRoundQf.classList.contains('is-active'), true);
  assert.equal(els.btnRoundGroup.classList.contains('is-active'), false);
  assert.match(els.dateStripEl.innerHTML, /2017-10-19/);
  assert.match(els.dateStripEl.innerHTML, /2017-10-20/);
  assert.match(els.matchListEl.innerHTML, /LZ/);
  assert.equal(els.mobileCtaEl.dataset.calDay, '2017-10-19');

  // 2) 点击日期条 pill -> 不触发 onRefresh，保留 hero/rounds/dateStrip 原节点，仅更新当天标题和比赛列表
  const dateStripSnapshot = els.dateStripEl.innerHTML;
  els.btnDate20.click();
  assert.equal(refreshCount, 0);
  assert.equal(tab.activeCalPage, 2);
  assert.equal(tab.seasonMatchDate, '2017-10-20');
  assert.equal(els.heroEl.innerHTML, 'INITIAL_HERO');
  assert.equal(els.dateStripEl.innerHTML, dateStripSnapshot);
  assert.equal(els.btnDate20.classList.contains('is-active'), true);
  assert.equal(els.btnDate20.getAttribute('aria-selected'), 'true');
  assert.match(els.dayHeadEl.innerHTML, /10月20日/);
  assert.match(els.matchListEl.innerHTML, /SKT/);
  assert.equal(els.mobileCtaEl.dataset.calDay, '2017-10-20');

  // 3) 输入搜索战队 -> 不触发 onRefresh，保留 input 与 hero 原节点，原地过滤日期条和比赛列表
  els.searchInput.value = 'MSF';
  els.searchInput.dispatchEvent(new Event('input'));
  assert.equal(refreshCount, 0);
  assert.equal(tab.activeCalPage, 2);
  assert.equal(tab.seasonTeamSearch, 'MSF');
  assert.equal(els.heroEl.innerHTML, 'INITIAL_HERO');
  assert.match(els.matchListEl.innerHTML, /MSF/);
  assert.doesNotMatch(els.matchListEl.innerHTML, /LZ/);
  // 清空搜索
  els.searchInput.value = '';
  els.searchInput.dispatchEvent(new Event('input'));
  assert.equal(refreshCount, 0);

  // 4) 点击左侧赛事分类 -> 不触发 onRefresh，原地切换 is-active 与 hero/rounds/dateStrip/matchList
  els.btnCatPo.click();
  assert.equal(refreshCount, 0);
  assert.equal(tab.activeCalPage, 2);
  assert.equal(tab.seasonCat, 'LPL_PO');
  assert.equal(els.btnCatPo.classList.contains('is-active'), true);
  assert.equal(els.btnCatWorlds.classList.contains('is-active'), false);
  assert.equal(els.heroEl.classList.contains('is-cat-po'), true);
  assert.match(els.heroEl.innerHTML, /LPL 季后赛/);
  assert.match(els.matchListEl.innerHTML, /EDG/);
  assert.equal(els.mobileCtaEl.dataset.calDay, '2017-09-01');

  // 5) 点击手机端抽屉 -> 不触发 onRefresh，原地插入/移除抽屉 DOM
  els.btnDrawerStages.click();
  assert.equal(refreshCount, 0);
  assert.equal(tab.activeCalPage, 2);
  assert.equal(tab.mobileDrawer, 'stages');
  assert.match(els.drawerHostEl.innerHTML, /mc-sh-mobile-drawer/);
  assert.match(els.drawerHostEl.innerHTML, /赛段跳转/);
  els.btnDrawerStages.click();
  assert.equal(refreshCount, 0);
  assert.equal(tab.mobileDrawer, null);
  assert.equal(els.drawerHostEl.innerHTML, '');

  // 6) 在第二页切换赛段 -> 保持在第 2 页，重绘后瞬时恢复 scrollTop 且不丢 active 指示点
  els.btnStage.click();
  assert.equal(tab.activeCalPage, 2);
  assert.equal(stageChangeCount, 1);
  els = rebind();
  assert.equal(els.feed.scrollTop, 760);
  assert.equal(els.dot2.classList.contains('is-active'), true);

  // 7) 点击具体比赛日 -> 明确回到第 1 页
  els.btnDay.click();
  assert.equal(tab.activeCalPage, 1);

  // 8) 回到第 2 页后点击版本日期定位 -> 明确回到第 1 页
  els.dot2.click();
  assert.equal(tab.activeCalPage, 2);
  els.btnJumpSys.click();
  assert.equal(tab.activeCalPage, 1);
  assert.ok(refreshCount > 0);
});

test('问题3兜底：纯 DomStub 无局部容器且未渲染 _seasonHubCtx 时原地切换优雅降级不抛错', () => {
  const timelineStages = [
    { id: 'S7_WORLDS', season: 'S7', stage_name: 'S7 全球总决赛', date_range: '2017-10-05 ~ 2017-11-04', default_date: '2017-10-05', patch: '7.18', patch_covered: true },
  ];
  const tab = new CalendarTab({ timelineStages, worldbookPresets: [], lplSchedule: [] });
  tab.renderedStage = timelineStages[0];
  const root = new DomStub('div');
  const btnCat = new DomStub('button', { calSeasonCat: 'LPL_PO' });
  const btnRound = new DomStub('button', { calSeasonRound: 'QF' });
  const btnDate = new DomStub('button', { calSeasonDate: '2017-10-19' });
  const searchInput = new DomStub('input', {});
  const btnDrawer = new DomStub('button', { calMobileDrawer: 'transfers' });
  root.selectorAll.set('[data-cal-season-cat]', [btnCat]);
  root.selectorAll.set('[data-cal-season-round]', [btnRound]);
  root.selectorAll.set('[data-cal-season-date]', [btnDate]);
  root.selectorAll.set('[data-cal-season-search]', [searchInput]);
  root.selectorAll.set('[data-cal-mobile-drawer]', [btnDrawer]);

  let refreshCount = 0;
  tab.bind(root, { stage: timelineStages[0], onStage: () => {}, onRefresh: () => { refreshCount += 1; } });
  btnCat.click();
  btnRound.click();
  btnDate.click();
  searchInput.value = 'RNG';
  searchInput.dispatchEvent(new Event('input'));
  btnDrawer.click();

  assert.equal(refreshCount, 0);
  assert.equal(tab.activeCalPage, 2);
  assert.equal(tab.seasonCat, 'LPL_PO');
  assert.equal(tab.seasonRoundFilter, 'QF');
  assert.equal(tab.seasonMatchDate, '2017-10-19');
  assert.equal(tab.seasonTeamSearch, 'RNG');
  assert.equal(tab.mobileDrawer, 'transfers');
});

test('英雄上线与解禁 Tab：S7 按英雄合并横向时间线渲染并支持无 stagePool 安全回退', () => {
  const calendar = createCalendarMaster(
    baseOptions.timelineStages,
    baseOptions.worldbookPresets,
    baseOptions.calendarData,
    baseOptions.championsDict,
  );
  const oct05 = calendar.resolve('2017-10-05');
  const stagePool = {
    byId: {
      Xayah: { id: 'Xayah', epithet_cn: '逆羽', splash_url: 'https://cdn.example/Xayah_0.jpg' },
      Rakan: { id: 'Rakan', epithet_cn: '幻翎', splash_url: 'https://cdn.example/Rakan_0.jpg' },
      Kayn: { id: 'Kayn', epithet_cn: '影流之镰', splash_url: 'https://cdn.example/Kayn_0.jpg' },
      Ornn: { id: 'Ornn', epithet_cn: '山隐之焰', splash_url: 'https://cdn.example/Ornn_0.jpg' },
      Zoe: { id: 'Zoe', epithet_cn: '暮光星灵', splash_url: 'https://cdn.example/Zoe_0.jpg' },
    },
  };
  const tab = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });

  const html = tab.render(oct05.stage, stagePool, {}, '2017-10-05', {}, {}, null, '', null, { lazyPanels: true });
  const releasesPanel = html.split('data-cal-highlight-panel="releases"')[1].split('data-cal-highlight-panel="reworks"')[0];

  assert.match(releasesPanel, /champion_timeline\.jpg/);
  assert.match(releasesPanel, /CHAMPION TIMELINE/);
  assert.match(releasesPanel, /5 位新英雄 · 10 条记录/);

  const rows = [...releasesPanel.matchAll(/class="mc-rel-row[^"]*"/g)];
  assert.equal(rows.length, 5);
  assert.match(releasesPanel, /逆羽/);
  assert.match(releasesPanel, /33 天/);
  assert.match(releasesPanel, /74 天/);
  assert.match(releasesPanel, /04\.19/);
  assert.match(releasesPanel, /05\.22/);
  assert.match(releasesPanel, /08\.23/);
  assert.match(releasesPanel, /11\.05/);
  assert.match(releasesPanel, /Patch 7\.8/);
  assert.match(releasesPanel, /Patch 7\.10/);
  assert.match(releasesPanel, /Patch 7\.17/);
  assert.match(releasesPanel, /Patch 7\.21/);
  assert.match(releasesPanel, /data-cal-day="2017-04-19"/);
  assert.match(releasesPanel, /data-cal-day="2017-08-23"/);
  assert.match(releasesPanel, /https:\/\/cdn\.example\/Xayah_0\.jpg/);

  // 无 stagePool 传入时安全回退到 DDragon splash_url 且不报错
  const tabNoPool = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });
  const htmlNoPool = tabNoPool.renderSystemCalendar(oct05.stage, {}, '2017-10-05');
  const releasesNoPool = htmlNoPool.split('data-cal-highlight-panel="releases"')[1].split('data-cal-highlight-panel="reworks"')[0];
  assert.equal([...releasesNoPool.matchAll(/class="mc-rel-row[^"]*"/g)].length, 5);
  assert.match(releasesNoPool, /https:\/\/ddragon\.leagueoflegends\.com\/cdn\/img\/champion\/splash\/Xayah_0\.jpg/);
});

test('当日服务器更新富卡片：2017-01-11 美测服 7.2 + 韩服 7.1 双列渲染、自动数值对比与官方 Riot 素材', () => {
  const calendar = createCalendarMaster(
    baseOptions.timelineStages,
    baseOptions.worldbookPresets,
    baseOptions.calendarData,
    baseOptions.championsDict,
  );
  const tab = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });

  const jan11 = calendar.resolve('2017-01-11');
  const html = tab.renderSystemCalendar(jan11.stage, {}, '2017-01-11');
  const sysSection = html.split('<details class="mc-cal-sys-card is-realm-update is-compact">')[1].split('</details>')[0];

  assert.match(sysSection, /mc-sys-summary-bar/);
  assert.match(sysSection, /mc-sys-realm-grid/);
  assert.equal([...sysSection.matchAll(/mc-sys-rich-card/g)].length, 4);

  // 自动提取并渲染数值对比行
  const diffLines = [...sysSection.matchAll(/<div class="mc-sys-diff-line">[\s\S]*?<\/div>/g)].map((m) => m[0]);
  assert.equal(diffLines.length, 4);
  const allDiffText = diffLines.join('\n');
  assert.match(allDiffText, /5:00–5:30[\s\S]*6:00–6:30/);
  assert.match(allDiffText, /40%[\s\S]*60%/);
  assert.match(allDiffText, /210[\s\S]*200/);
  assert.match(allDiffText, /150[\s\S]*120/);

  // 官方本地装备图标与零 AI 生图路径
  assert.match(sysSection, /\/assets\/items\/6\.18\/3134\.png/);
  assert.match(sysSection, /\/assets\/items\/6\.18\/3512\.png/);
  assert.doesNotMatch(html, /ai-generated/i);
});

test('重做与技能机制 Tab：S7 虚空之杖顶封 + 横向时间线渲染并支持无 stagePool 安全回退', () => {
  const calendar = createCalendarMaster(
    baseOptions.timelineStages,
    baseOptions.worldbookPresets,
    baseOptions.calendarData,
    baseOptions.championsDict,
  );
  const oct05 = calendar.resolve('2017-10-05');
  const stagePool = {
    byId: {
      Warwick: { id: 'Warwick', epithet_cn: '祖安怒兽', splash_url: 'https://cdn.example/Warwick_0.jpg' },
      Galio: { id: 'Galio', epithet_cn: '正义巨像', splash_url: 'https://cdn.example/Galio_0.jpg' },
      Maokai: { id: 'Maokai', epithet_cn: '扭曲树精', splash_url: 'https://cdn.example/Maokai_0.jpg' },
      Urgot: { id: 'Urgot', epithet_cn: '无畏战车', splash_url: 'https://cdn.example/Urgot_0.jpg' },
      Evelynn: { id: 'Evelynn', epithet_cn: '痛苦之拥', splash_url: 'https://cdn.example/Evelynn_0.jpg' },
    },
  };
  const tab = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });

  const html = tab.render(oct05.stage, stagePool, {}, '2017-10-05', {}, {}, null, '', null, { lazyPanels: true });
  const reworksPanel = html.split('data-cal-highlight-panel="reworks"')[1].split('data-cal-highlight-panel="disabled"')[0];

  assert.match(reworksPanel, /REWORK &amp; MECHANICS/);
  assert.match(reworksPanel, /\/assets\/event_banners\/void_staff\.jpg/);
  assert.doesNotMatch(reworksPanel, /3135\.png/);
  assert.doesNotMatch(reworksPanel, /Malzahar_0\.jpg/);
  assert.match(reworksPanel, /5 项重大改版/);

  const rows = [...reworksPanel.matchAll(/class="mc-rw-row[^"]*"/g)];
  assert.equal(rows.length, 5);
  assert.match(reworksPanel, /沃里克/);
  assert.match(reworksPanel, /加里奥/);
  assert.match(reworksPanel, /茂凯 \/ 猪妹 \/ 扎克/);
  assert.match(reworksPanel, /厄加特/);
  assert.match(reworksPanel, /伊芙琳/);
  assert.match(reworksPanel, /VGU 重做/);
  assert.match(reworksPanel, /群体大改/);
  assert.match(reworksPanel, /01\.25/);
  assert.match(reworksPanel, /Patch 7\.2/);
  assert.match(reworksPanel, /05\.03/);
  assert.match(reworksPanel, /Patch 7\.9/);
  assert.match(reworksPanel, /10\.11/);
  assert.match(reworksPanel, /Patch 7\.20/);
  assert.match(reworksPanel, /data-cal-day="2017-01-25"/);
  assert.match(reworksPanel, /data-cal-day="2017-05-03"/);
  assert.match(reworksPanel, /data-cal-day="2017-10-11"/);
  assert.match(reworksPanel, /https:\/\/cdn\.example\/Warwick_0\.jpg/);

  // 无 stagePool 传入时安全回退到 DDragon splash_url 且不报错
  const tabNoPool = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });
  const htmlNoPool = tabNoPool.renderSystemCalendar(oct05.stage, {}, '2017-10-05');
  const reworksNoPool = htmlNoPool.split('data-cal-highlight-panel="reworks"')[1].split('data-cal-highlight-panel="disabled"')[0];
  assert.equal([...reworksNoPool.matchAll(/class="mc-rw-row[^"]*"/g)].length, 5);
  assert.match(reworksNoPool, /https:\/\/ddragon\.leagueoflegends\.com\/cdn\/img\/champion\/splash\/Warwick_0\.jpg/);
});

test('比赛禁用英雄 Tab：S7 死亡之帽顶封 + 横向时间线渲染、无 stagePool 安全回退与 S8 空状态', () => {
  const calendar = createCalendarMaster(
    baseOptions.timelineStages,
    baseOptions.worldbookPresets,
    baseOptions.calendarData,
    baseOptions.championsDict,
  );
  const oct05 = calendar.resolve('2017-10-05');
  const stagePool = {
    byId: {
      Xayah: { id: 'Xayah', epithet_cn: '逆羽', splash_url: 'https://cdn.example/Xayah_0.jpg' },
      Rakan: { id: 'Rakan', epithet_cn: '幻翎', splash_url: 'https://cdn.example/Rakan_0.jpg' },
      Ornn: { id: 'Ornn', epithet_cn: '山隐之焰', splash_url: 'https://cdn.example/Ornn_0.jpg' },
    },
  };
  const tab = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });

  const html = tab.render(oct05.stage, stagePool, {}, '2017-10-05', {}, {}, null, '', null, { lazyPanels: true });
  const disabledPanel = html.split('data-cal-highlight-panel="disabled"')[1].split('data-cal-highlight-panel="mechanics"')[0];

  assert.match(disabledPanel, /\/assets\/event_banners\/rabadon_hat\.jpg/);
  assert.match(disabledPanel, /EVENT DISABLED/);
  assert.match(disabledPanel, /3 位默认禁用/);

  const rows = [...disabledPanel.matchAll(/class="mc-dis-row[^"]*"/g)];
  assert.equal(rows.length, 3);
  assert.match(disabledPanel, /霞/);
  assert.match(disabledPanel, /洛/);
  assert.match(disabledPanel, /奥恩/);
  assert.match(disabledPanel, /12 天/);
  assert.match(disabledPanel, /31 天/);
  assert.match(disabledPanel, /Patch 7\.8/);
  assert.match(disabledPanel, /Patch 7\.18/);
  assert.match(disabledPanel, /data-cal-day="2017-05-10"/);
  assert.match(disabledPanel, /data-cal-day="2017-10-05"/);
  assert.match(disabledPanel, /https:\/\/cdn\.example\/Xayah_0\.jpg/);

  // 无 stagePool 传入时安全回退到 DDragon splash_url 且不报错
  const tabNoPool = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });
  const htmlNoPool = tabNoPool.renderSystemCalendar(oct05.stage, {}, '2017-10-05');
  const disabledNoPool = htmlNoPool.split('data-cal-highlight-panel="disabled"')[1].split('data-cal-highlight-panel="mechanics"')[0];
  assert.equal([...disabledNoPool.matchAll(/class="mc-dis-row[^"]*"/g)].length, 3);
  assert.match(disabledNoPool, /https:\/\/ddragon\.leagueoflegends\.com\/cdn\/img\/champion\/splash\/Ornn_0\.jpg/);

  // S8 无官方比赛禁用英雄记录：仍展示 Hero 横幅 + 空状态提示
  const s8Day = calendar.resolve('2018-10-10');
  const tabS8 = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });
  const htmlS8 = tabS8.renderSystemCalendar(s8Day.stage, {}, '2018-10-10');
  const disabledS8 = htmlS8.split('data-cal-highlight-panel="disabled"')[1].split('data-cal-highlight-panel="mechanics"')[0];
  assert.match(disabledS8, /\/assets\/event_banners\/rabadon_hat\.jpg/);
  assert.match(disabledS8, /EVENT DISABLED/);
  assert.match(disabledS8, /0 位默认禁用/);
  assert.match(disabledS8, /2018 年暂无官方比赛禁用英雄记录/);
  assert.equal([...disabledS8.matchAll(/class="mc-dis-row[^"]*"/g)].length, 0);
});

test('本月版本重构为版本×四服矩阵时间表 + 左侧显示筛选垂直金色复选框（2017-02-08）', () => {
  const calendar = createCalendarMaster(
    baseOptions.timelineStages,
    baseOptions.worldbookPresets,
    baseOptions.calendarData,
    baseOptions.championsDict,
  );
  const feb08 = calendar.resolve('2017-02-08');
  const tab = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });

  const html = tab.renderSystemCalendar(feb08.stage, {}, '2017-02-08');
  const mechanicsPanel = html.split('data-cal-highlight-panel="mechanics"')[1].split('class="mc-sh-mobile-bar"')[0];

  // 1. mc-sh-month-updates-wrap 仍在 mc-sh-mech-timeline 之前
  const updatesIdx = mechanicsPanel.indexOf('mc-sh-month-updates-wrap');
  const timelineIdx = mechanicsPanel.indexOf('mc-sh-mech-timeline');
  assert.notEqual(updatesIdx, -1, '应包含 mc-sh-month-updates-wrap');
  assert.notEqual(timelineIdx, -1, '应包含 mc-sh-mech-timeline');
  assert.ok(updatesIdx < timelineIdx, '本月版本应位于峡谷机制时间线之前');

  // 2. 本月版本矩阵包含表头、版本行、日期按钮、7.2/7.3、查看 2 月 8 日更新及跳转属性
  const monthSection = html.split('aria-label="本月版本"')[1].split('</section>')[0];
  assert.match(monthSection, /class="mc-mu-matrix-head[^"]*"/);
  assert.match(monthSection, /class="mc-mu-matrix-row[^"]*"/);
  assert.match(monthSection, /class="mc-mu-day-btn[^"]*"/);
  assert.match(monthSection, />7\.2</);
  assert.match(monthSection, />7\.3</);
  assert.match(monthSection, /查看 2 月 8 日更新/);
  assert.match(monthSection, /data-cal-jump-sys-date="2017-02-08"/);

  // 3. 左侧显示筛选面板包含 .mc-filter-check，且保留全部 9 个 data-cal-filter-key 与 3 个预设按钮
  const filterPanel = html.split('data-cal-filter-panel')[1].split('class="mc-sidebar-divider"')[0];
  assert.match(filterPanel, /class="mc-filter-check"/);
  const filterKeys = [...filterPanel.matchAll(/data-cal-filter-key="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(filterKeys.length, 9);
  assert.deepEqual(filterKeys, [
    'matches', 'champion', 'system', 'transfer',
    'realmPBE', 'realmTR', 'realmCN', 'realmKR', 'hotfix',
  ]);
  const presets = [...filterPanel.matchAll(/data-cal-filter-preset="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(presets, ['all', 'minimal', 'patches']);
});

test('手机端适配：第二页横向赛事分类条 + 第一页悬浮完整月历弹层开关与选日自动收起', () => {
  const calendar = createCalendarMaster(
    baseOptions.timelineStages,
    baseOptions.worldbookPresets,
    baseOptions.calendarData,
    baseOptions.championsDict,
  );
  const oct05 = calendar.resolve('2017-10-05');
  const tab = new CalendarTab({
    timelineStages: baseOptions.timelineStages,
    worldbookPresets: baseOptions.worldbookPresets,
    history: baseOptions.tournamentHistory,
    lplSchedule: baseOptions.lplSchedule,
  });

  const html = tab.renderSystemCalendar(oct05.stage, {}, '2017-10-05');

  // 1. 第二页手机端横向分类条 .mc-sh-mobile-cats 及 4 个分类按钮
  assert.match(html, /class="mc-sh-mobile-cats"/);
  const mobileCatsBlock = html.split('class="mc-sh-mobile-cats"')[1].split('class="mc-sh-hero')[0];
  const mcatBtns = [...mobileCatsBlock.matchAll(/<button[^>]*class="mc-sh-mcat-btn[^"]*"[^>]*data-cal-season-cat="([^"]+)"[^>]*>[\s\S]*?<span>([^<]+)<\/span>/g)];
  assert.equal(mcatBtns.length, 4);
  const labels = mcatBtns.map((m) => m[2]);
  assert.ok(labels.includes('全球总决赛'));
  assert.ok(labels.includes('MSI'));
  assert.ok(labels.includes('冒泡赛'));
  assert.ok(labels.includes('季后赛'));

  // 2. 第一页悬浮月历唤起条、弹层头与遮罩结构
  assert.match(html, /class="mc-mobile-cal-bar"/);
  assert.match(html, /data-cal-mobile-cal-toggle/);
  assert.match(html, /data-cal-mobile-cal-open-filter/);
  assert.match(html, /class="mc-mobile-cal-head"/);
  assert.match(html, /class="mc-mobile-cal-backdrop"/);

  // 3. DomStub 交互验证：原地开关弹层不触发 onRefresh，点击日期自动收起
  const root = new DomStub('div');
  const splitEl = new DomStub('div');
  const toggleBtn = new DomStub('button');
  const openFilterBtn = new DomStub('button');
  const closeBtn = new DomStub('button');
  const filterToggleBtn = new DomStub('button');
  const filterPanelEl = new DomStub('div');
  filterPanelEl.hidden = true;
  const dayBtn = new DomStub('button', { calDay: '2017-10-06', calDayStage: oct05.stage.id });

  root.selectors.set('.mc-cal-split', splitEl);
  root.selectors.set('[data-cal-filter-toggle]', filterToggleBtn);
  root.selectors.set('[data-cal-filter-panel]', filterPanelEl);
  root.selectorAll.set('[data-cal-mobile-cal-toggle]', [toggleBtn]);
  root.selectorAll.set('[data-cal-mobile-cal-open-filter]', [openFilterBtn]);
  root.selectorAll.set('[data-cal-mobile-cal-close]', [closeBtn]);
  root.selectorAll.set('[data-cal-day]', [dayBtn]);

  let refreshCount = 0;
  let pickedDate = null;
  tab.renderedStage = oct05.stage;
  tab.bind(root, {
    onStage: () => {},
    onDate: (d) => { pickedDate = d; return true; },
    onRefresh: () => { refreshCount += 1; },
  });

  assert.equal(tab.mobileCalOpen, false);

  toggleBtn.click();
  assert.equal(tab.mobileCalOpen, true);
  assert.equal(splitEl.classList.contains('is-mobile-cal-open'), true);
  assert.equal(refreshCount, 0);

  closeBtn.click();
  assert.equal(tab.mobileCalOpen, false);
  assert.equal(splitEl.classList.contains('is-mobile-cal-open'), false);
  assert.equal(refreshCount, 0);

  openFilterBtn.click();
  assert.equal(tab.mobileCalOpen, true);
  assert.equal(tab.filterPanelOpen, true);
  assert.equal(filterPanelEl.hidden, false);
  assert.equal(splitEl.classList.contains('is-mobile-cal-open'), true);
  assert.equal(refreshCount, 0);

  dayBtn.click();
  assert.equal(pickedDate, '2017-10-06');
  assert.equal(tab.mobileCalOpen, false);
  assert.equal(splitEl.classList.contains('is-mobile-cal-open'), false);
});


