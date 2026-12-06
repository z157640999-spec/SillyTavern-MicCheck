import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AppShell, makeHubConfig } from '../ui/app_shell.js';

const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const json = (name) => JSON.parse(source(`data/${name}.json`));
const options = {
  championsDict: json('champions'),
  timelineStages: json('timeline_meta'),
  worldbookPresets: json('worldbook_presets'),
  calendarData: json('calendar_config'),
  lplSchedule: json('lpl_schedule'),
};

class NodeStub extends EventTarget {
  selectors = new Map();
  classes = new Set();
  innerHTML = '';
  classList = {
    contains: (x) => this.classes.has(x),
    add: (x) => this.classes.add(x),
    remove: (x) => this.classes.delete(x),
  };
  querySelector = (selector) => this.selectors.get(selector) ?? null;
  querySelectorAll = () => [];
  append() {}
  appendChild() {}
  insertAdjacentHTML() {}
  addEventListener(type, fn) {
    super.addEventListener(type, (event) => { this.settled = Promise.resolve(fn(event)); });
  }
  async click() {
    this.dispatchEvent(new Event('click'));
    return this.settled;
  }
}

test('手机端紧凑 BP 模式开关同步 AppShell 持久化、渲染 .is-mobile-bp 类名与响应式 CSS', async (t) => {
  const store = new Map();
  const storage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };

  const oldLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const oldDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: storage });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    writable: true,
    value: {
      createElement: () => new NodeStub(),
      addEventListener() {},
      removeEventListener() {},
    },
  });

  t.after(() => {
    if (oldLocal) Object.defineProperty(globalThis, 'localStorage', oldLocal);
    else delete globalThis.localStorage;
    if (oldDoc) Object.defineProperty(globalThis, 'document', oldDoc);
    else delete globalThis.document;
  });

  const app = new AppShell({ ...options, mountRoot: new NodeStub() });
  t.after(() => app.pure.hide());
  app.config.soundEnabled = false;
  assert.equal(app.config.mobileBpMode, false);

  const stageOverlay = new NodeStub();
  app.pure.overlayEl = stageOverlay;
  app.config.controllers = { BLUE: 'HUMAN', RED: 'HUMAN' };
  app.pure.start(app.config, app.stage);

  assert.doesNotMatch(stageOverlay.innerHTML, /mc-client-shell[^"]*is-mobile-bp/);
  assert.match(stageOverlay.innerHTML, /📱 手机模式/);

  const mobileToggleBtn = new NodeStub();
  stageOverlay.selectors = new Map([['#mc-toggle-mobile-bp', mobileToggleBtn]]);
  app.pure.bindEvents();
  await mobileToggleBtn.click();

  assert.equal(app.config.mobileBpMode, true);
  assert.equal(app.pure.isMobileBpMode(), true);
  assert.match(stageOverlay.innerHTML, /mc-client-shell[^"]*is-mobile-bp/);
  assert.match(stageOverlay.innerHTML, /📱 退出手机/);

  const reloaded = makeHubConfig(options, storage);
  assert.equal(reloaded.mobileBpMode, true);

  const css = source('style.css');
  assert.match(css, /\.mc-client-shell\.is-mobile-bp/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.mc-client-shell:not\(\.mc-hub-shell\)/);
  assert.match(css, /@media \(max-height: 500px\) and \(orientation: landscape\)/);
});
