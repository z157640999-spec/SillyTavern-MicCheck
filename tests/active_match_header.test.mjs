import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { AppShell } from '../ui/app_shell.js';

const champions = JSON.parse(fs.readFileSync(new URL('../data/champions.json', import.meta.url), 'utf8'));
const timeline = JSON.parse(fs.readFileSync(new URL('../data/timeline_meta.json', import.meta.url), 'utf8'));
const presets = JSON.parse(fs.readFileSync(new URL('../data/worldbook_presets.json', import.meta.url), 'utf8'));
const schedule = JSON.parse(fs.readFileSync(new URL('../data/lpl_schedule.json', import.meta.url), 'utf8'));
const history = JSON.parse(fs.readFileSync(new URL('../data/tournament_history.json', import.meta.url), 'utf8'));
const calendarData = JSON.parse(fs.readFileSync(new URL('../data/calendar_config.json', import.meta.url), 'utf8'));

function createMockElement(tag = 'div', hooks = {}) {
  const classes = new Set();
  const listeners = new Map();
  return {
    tagName: tag.toUpperCase(),
    id: '',
    innerHTML: '',
    textContent: '',
    value: '',
    dataset: {},
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
    },
    appendChild(child) { return child; },
    insertAdjacentHTML() {},
    append(child) { return child; },
    querySelector(sel) {
      if (hooks.querySelector) {
        const custom = hooks.querySelector(sel);
        if (custom !== undefined) return custom;
      }
      return sel === '[data-hub-close]' ? createMockElement('button') : null;
    },
    querySelectorAll() { return []; },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    click() {
      for (const fn of [...(listeners.get('click') || [])]) fn({ currentTarget: this });
    },
  };
}

function withMockDom(fn, hooks = {}) {
  const prevDoc = globalThis.document;
  const prevStorage = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  globalThis.document = {
    body: createMockElement('body', hooks),
    createElement: (tag) => createMockElement(tag, hooks),
    getElementById: () => null,
    querySelector: () => null,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  try {
    return fn();
  } finally {
    globalThis.document = prevDoc;
    globalThis.localStorage = prevStorage;
  }
}

function createShell() {
  return new AppShell({
    championsDict: champions,
    timelineStages: timeline,
    worldbookPresets: presets,
    lplSchedule: schedule,
    tournamentHistory: history,
    calendarData,
    sessionOpponentAvailable: false,
  });
}

test('进行中比赛时顶栏仅显示极简返回比赛按钮且不重复渲染新开 BP', () => {
  const resumeBtnEl = createMockElement('button');
  withMockDom(() => {
    const shell = createShell();
    let resumed = 0;
    let closed = 0;
    shell.close = () => { closed += 1; };
    shell.pure = {
      hasActiveMatch: () => true,
      series: { phase: 'IN_GAME', currentGame: 2 },
      board: { blueTeam: { team_tag: 'EDG' }, redTeam: { team_tag: 'RNG' } },
      resume: () => { resumed += 1; },
      hide: () => {},
    };
    shell.overlay = createMockElement('div', {
      querySelector: (sel) => (sel === '[data-hub-resume]' ? resumeBtnEl : undefined),
    });

    shell.render();
    const html = shell.overlay.innerHTML;

    assert.match(html, /data-hub-resume/);
    assert.match(html, /class="mc-hub-gold-btn mc-hub-resume-btn"/);
    assert.match(html, /<span>返回比赛<\/span>/);
    assert.match(html, /title="返回比赛（第 2 局 · 蓝 EDG vs 红 RNG）"/);
    assert.match(html, /aria-label="返回比赛（第 2 局 · 蓝 EDG vs 红 RNG）"/);

    assert.doesNotMatch(html, /新开 BP/);
    assert.doesNotMatch(html, /data-hub-quick-start/);
    assert.doesNotMatch(html, /▶ 返回对局（第/);

    resumeBtnEl.click();
    assert.equal(closed, 1);
    assert.equal(resumed, 1);
  });
});

test('无进行中比赛时顶栏正常显示自由 BP 按钮', () => {
  const quickStartEl = createMockElement('button');
  withMockDom(() => {
    const shell = createShell();
    shell.pure = {
      hasActiveMatch: () => false,
      series: null,
      board: null,
      hide: () => {},
    };
    shell.overlay = createMockElement('div', {
      querySelector: (sel) => (sel === '[data-hub-quick-start]' ? quickStartEl : undefined),
    });

    shell.render();
    const html = shell.overlay.innerHTML;

    assert.match(html, /data-hub-quick-start/);
    assert.match(html, /<span>自由 BP<\/span>/);
    assert.doesNotMatch(html, /data-hub-resume/);
  });
});

test('进行中比赛且存在 pendingCalendarLaunch 时安全保留日历启动按钮', () => {
  const quickStartEl = createMockElement('button');
  const cancelBtnEl = createMockElement('button');
  withMockDom(() => {
    const shell = createShell();
    shell.pure = {
      hasActiveMatch: () => true,
      series: { phase: 'IN_GAME', currentGame: 1 },
      board: { blueTeam: { team_tag: 'IG' }, redTeam: { team_tag: 'FPX' } },
      hide: () => {},
    };
    shell.pendingCalendarLaunch = { date: '2019-06-01', blue: 'IG', red: 'FPX' };
    shell.overlay = createMockElement('div', {
      querySelector: (sel) => {
        if (sel === '[data-hub-quick-start]') return quickStartEl;
        if (sel === '[data-cancel-calendar-launch]') return cancelBtnEl;
        return undefined;
      },
    });

    shell.render();
    const html = shell.overlay.innerHTML;

    assert.match(html, /data-hub-resume/);
    assert.match(html, /data-hub-quick-start/);
    assert.equal(quickStartEl.textContent, '继续日历比赛');
  });
});

test('未完成对局时大厅各入口都先恢复原局，不启动新棋盘', () => {
  let resumed = 0;
  let closed = 0;
  let started = 0;
  const messages = [];
  const shell = Object.assign(Object.create(AppShell.prototype), {
    pure: {
      hasActiveMatch: () => true,
      series: { phase: 'IN_GAME', currentGame: 2 },
      board: { phase: 'DRAFTING' },
      resume: () => { resumed += 1; },
      start: () => { started += 1; },
    },
    notify: (message) => { messages.push(message); },
    close: () => { closed += 1; },
  });

  assert.equal(shell.launch(), false);
  shell.loadMatch('IG', 'FPX');
  shell.openPreMatch({ id: 'm1', pending: false });
  shell.startPreMatchBP();
  assert.equal(resumed, 4);
  assert.equal(closed, 4);
  assert.equal(started, 0);
  assert.ok(messages.every((message) => /未完成对局/.test(message)));
});
