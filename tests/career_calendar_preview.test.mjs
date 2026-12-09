import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createCustomProtagonist } from '../engine/roster_manager.js';
import { AppShell } from '../ui/app_shell.js';

const data = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const options = { championsDict: data('champions'), timelineStages: data('timeline_meta'), worldbookPresets: data('worldbook_presets'),
  calendarData: data('calendar_config'), lplSchedule: data('lpl_schedule'), tournamentHistory: data('tournament_history'), mountRoot: {} };
const semi = options.lplSchedule.find((m) => m.id === 'WORLDS_2017_SF1');
const campaignKey = 'st_miccheck_v3_config';

// A small event-bound DOM substitute, backed by the actual rendered markup.
class MarkupRoot {
  classList = { contains: () => false };
  nodes = new Map();
  ownerDocument = { activeElement: null };
  get innerHTML() { return this.html; }
  set innerHTML(html) { this.html = html; this.nodes.clear(); this.ownerDocument.activeElement = null; }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  querySelectorAll(selector) {
    const filter = selector === '#mc-current-date' ? ['id', 'mc-current-date'] : /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(selector)?.slice(1);
    if (!filter) return [];
    const [name, value] = filter;
    return [...this.html.matchAll(/<(?:button|input|p|span|div)\s+([^>]+)>/g)].flatMap((match) => {
      const attrs = Object.fromEntries([...match[1].matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, key, value]) => [key, value ?? '']));
      if (!Object.hasOwn(attrs, name) || (value !== undefined && attrs[name] !== value)) return [];
      if (!this.nodes.has(match.index)) {
        const node = Object.assign(new EventTarget(), {
          value: attrs.value ?? '', disabled: Object.hasOwn(attrs, 'disabled'), textContent: '',
          ownerDocument: this.ownerDocument,
          focus() { if (!this.disabled) this.ownerDocument.activeElement = this; },
          dataset: Object.fromEntries(Object.entries(attrs).filter(([key]) => key.startsWith('data-'))
            .map(([key, value]) => [key.slice(5).replace(/-([a-z])/g, (_1, letter) => letter.toUpperCase()), value])),
          querySelector() { return null; },
          click() { if (this.disabled) return; this.onclick?.(); this.dispatchEvent(new Event('click')); },
        });
        this.nodes.set(match.index, node);
      }
      return [this.nodes.get(match.index)];
    });
  }
}

function fixture(t, { date = '2017-10-28', career = true } = {}) {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = new Map();
  let writes = 0;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => { writes += 1; storage.set(key, value); },
  } });
  t.after(() => old ? Object.defineProperty(globalThis, 'localStorage', old) : delete globalThis.localStorage);
  const app = new AppShell(options);
  assert.equal(app.setDate(date), true);
  if (career) {
    const roster = app.profiles.find((p) => p.team_tag === 'RNG');
    createCustomProtagonist({ presets: options.worldbookPresets, saved: app.config, stage: app.stage, timelineStages: options.timelineStages,
      schedule: options.lplSchedule, currentDate: date, teamPresetId: roster.preset_id, ign: 'CareerTester' });
    app.persist();
  }
  const root = new MarkupRoot();
  app.overlay = root;
  app.render();
  const button = (selector) => { const node = root.querySelector(selector); assert.ok(node, selector); return node; };
  const browse = (date) => {
    const field = button('#mc-current-date');
    field.value = date;
    field.onchange();
  };
  const jump = () => button('[data-cal-career-jump]');
  return { app, root, button, browse, jump, storage, writes: () => writes };
}

test('生涯：点比赛日、翻月、切赛段和日期输入只预览，不改赛段、座位、棋局或存档', (t) => {
  const { app, root, button, browse, jump, storage, writes } = fixture(t);
  const initial = structuredClone(app.config);
  const selection = app.selection;
  const board = app.board;
  const saved = storage.get(campaignKey);
  const written = writes();

  const day = button('[data-cal-day="2017-10-29"]');
  assert.equal(day.disabled, false, '未来日期可看，即使不能跳转');
  day.click();
  assert.equal(app.careerInspection.currentDate, '2017-10-29');
  assert.match(root.innerHTML, /预览：2017-10-29 · 只读/);
  assert.match(root.innerHTML, /RNG vs SKT/);
  assert.equal(jump().disabled, true);
  assert.match(root.innerHTML, /禁止跳过未结算的关键比赛/);
  const card = root.innerHTML.match(/<article class="mc-syscal-match-card is-preview"[^>]*>([\s\S]*?)<\/article>/)?.[1] ?? '';
  assert.match(card, /WE/);
  assert.match(card, /SSG/);
  assert.doesNotMatch(root.innerHTML, /data-cal-(?:open-match|skip-hist|reset-result|skip-manual-toggle|go-teams)=/);
  assert.equal(button('[data-cal-subtab="draw"]').disabled, true);
  assert.equal(button('[data-hub-quick-start]').disabled, true);

  button('[data-cal-month-nav="prev"]').click();
  assert.equal(app.careerInspection.currentDate, '2017-09-01');
  assert.equal(jump().disabled, true);
  assert.match(root.innerHTML, /时间轴只能前进不能后退/);
  const stage = button('[data-cal-stage="S7_SPRING_REG"]');
  stage.click();
  assert.equal(app.careerInspection.currentDate, app.calendar.dateForStage('S7_SPRING_REG'));
  browse('2018-06-20'); // even browsing across transfer-window calibration does not touch actual state
  assert.equal(app.careerInspection.currentDate, '2018-06-20');
  assert.equal(app.tabs.calendar.renderedStage, selection.stage);
  assert.equal(app.selection, selection);
  assert.equal(app.board, board);
  assert.deepEqual(app.config, initial);
  assert.equal(writes(), written);
  assert.equal(storage.get(campaignKey), saved);
  button('[data-cal-career-today]').click();
  assert.equal(app.careerInspection, null);
  assert.equal(button('[data-cal-open-match="WORLDS_2017_SF1"]').disabled, false);
  assert.equal(writes(), written);
});

test('生涯：先结算挡路场次，再确认推进；提交前重查结果而非信任旧按钮', (t) => {
  const { app, button, browse, jump, storage } = fixture(t);
  browse('2017-10-29');
  assert.ok(jump().disabled);
  jump().click();
  assert.equal(app.config.currentDate, '2017-10-28');
  button('[data-cal-career-today]').click();
  button(`[data-cal-skip-hist="${semi.id}"]`).click();
  assert.ok(app.config.matchResults[semi.id]);
  browse('2017-10-29');
  assert.equal(jump().disabled, false);
  const staleButton = jump();
  delete app.config.matchResults[semi.id];
  staleButton.click();
  assert.equal(app.config.currentDate, '2017-10-28');
  assert.equal(jump().disabled, true);
  button('[data-cal-career-today]').click();
  button(`[data-cal-skip-hist="${semi.id}"]`).click();
  browse('2017-10-29');
  jump().click();
  assert.equal(app.config.currentDate, '2017-10-29');
  assert.equal(JSON.parse(storage.get(campaignKey)).currentDate, '2017-10-29');
  assert.equal(app.careerInspection, null);
});

test('生涯：可跳到关键比赛当天，但不能从预览直接开赛或绕过缺失赛程', (t) => {
  const { app, root, browse, jump } = fixture(t, { date: '2017-10-27' });
  browse('2017-10-28');
  assert.equal(jump().disabled, false, '目标当天比赛不需要提前结算');
  app.openPreMatch(app.calendarMatch(semi.id));
  assert.equal(app.preMatch, null);
  assert.equal(app.config.currentDate, '2017-10-27');
  assert.match(app.notice, /跳转到这天/);
  const schedule = app.tabs.calendar.lplSchedule;
  app.tabs.calendar.loadingSchedule = true;
  app.tabs.calendar.lplSchedule = null;
  app.render();
  assert.ok(jump().disabled);
  assert.match(root.innerHTML, /赛程数据尚未就绪/);
  assert.equal(app.jumpToCareerInspection(), false);
  app.tabs.calendar.lplSchedule = schedule;
  app.render();
  jump().click();
  app.openPreMatch(app.calendarMatch(semi.id));
  assert.equal(app.config.currentDate, '2017-10-28');
  assert.equal(app.preMatch.match.id, semi.id);
});

test('非生涯：点击日期保持直接切换，不出现二次确认', (t) => {
  const { app, root, button } = fixture(t, { career: false });
  button('[data-cal-day="2017-10-29"]').click();
  assert.equal(app.config.currentDate, '2017-10-29');
  assert.doesNotMatch(root.innerHTML, /data-cal-career-jump/);
});

test('键盘激活惰性日历子标签后，焦点跟随同名新按钮且不会保存', (t) => {
  const { root, button, writes } = fixture(t, { career: false });
  const initialWrites = writes();
  for (const id of ['points', 'draw', 'calendar']) {
    const selector = `[data-cal-subtab="${id}"]`;
    assert.match(root.innerHTML, new RegExp(`data-cal-panel="${id}" data-cal-panel-lazy="true"`));
    const previous = button(selector);
    previous.focus();
    // Enter/Space on a focused native button dispatches a click.
    previous.click();
    assert.doesNotMatch(root.innerHTML, new RegExp(`data-cal-panel="${id}" data-cal-panel-lazy="true"`));
    assert.notEqual(button(selector), previous);
    assert.equal(root.ownerDocument.activeElement, button(selector));
  }
  assert.equal(writes(), initialWrites);
});
