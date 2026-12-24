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
  assert.match(htmlOct11, /查看详情 ▾/);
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
