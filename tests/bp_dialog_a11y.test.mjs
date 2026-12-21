import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  focusDialogInitial,
  getFocusableElements,
  trapDialogTabKey,
} from '../ui/client_util.js';
import { LoLClientBPApp } from '../ui/bp_client_app.js';
import { PureBPStage } from '../ui/pure_bp_stage.js';
import { AppShell } from '../ui/app_shell.js';

const loadJson = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const fixtures = {
  championsDict: loadJson('champions'),
  timelineStages: loadJson('timeline_meta'),
  worldbookPresets: loadJson('worldbook_presets'),
  mountRoot: {},
};

function assertDialogA11y(html, expectedTitleId, label) {
  assert.match(html, /role="dialog"/, `${label} 应包含 role="dialog"`);
  assert.match(html, /aria-modal="true"/, `${label} 应包含 aria-modal="true"`);
  assert.match(
    html,
    new RegExp(`aria-labelledby="${expectedTitleId}"`),
    `${label} 应声明 aria-labelledby="${expectedTitleId}"`,
  );
  assert.match(
    html,
    new RegExp(`id="${expectedTitleId}"`),
    `${label} 应包含对应的标题 id="${expectedTitleId}"`,
  );
}

function makeButton(id, { disabled = false, hidden = false, hiddenAncestor = false } = {}) {
  return {
    id,
    disabled,
    hidden,
    focusedCount: 0,
    addEventListener() {},
    removeEventListener() {},
    focus() { this.focusedCount += 1; },
    hasAttribute(attr) { return attr === 'hidden' && hidden; },
    closest(sel) { return sel === '[hidden]' && (hidden || hiddenAncestor) ? {} : null; },
  };
}

test('trapDialogTabKey 首尾循环聚焦，且忽略 isComposing 与非 Tab 键', (t) => {
  const prevDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const first = makeButton('first');
  const middle = makeButton('middle');
  const hiddenBtn = makeButton('hidden', { hidden: true });
  const hiddenParentBtn = makeButton('hidden-parent', { hiddenAncestor: true });
  const disabledBtn = makeButton('disabled', { disabled: true });
  const last = makeButton('last');

  const container = {
    querySelectorAll() {
      return [first, hiddenBtn, middle, hiddenParentBtn, disabledBtn, last];
    },
    querySelector(sel) {
      if (sel === '#middle') return middle;
      return null;
    },
  };

  assert.deepEqual(getFocusableElements(container), [first, middle, last]);

  const fakeDoc = { activeElement: last };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: fakeDoc });
  t.after(() => {
    if (prevDoc) Object.defineProperty(globalThis, 'document', prevDoc);
    else delete globalThis.document;
  });

  // Tab 从最后一个跳到第一个
  let prevented = false;
  const tabAtLast = { key: 'Tab', shiftKey: false, isComposing: false, preventDefault() { prevented = true; } };
  assert.equal(trapDialogTabKey(tabAtLast, container), true);
  assert.equal(prevented, true);
  assert.equal(first.focusedCount, 1);

  // Shift+Tab 从第一个跳到最后一个
  fakeDoc.activeElement = first;
  prevented = false;
  const shiftTabAtFirst = { key: 'Tab', shiftKey: true, isComposing: false, preventDefault() { prevented = true; } };
  assert.equal(trapDialogTabKey(shiftTabAtFirst, container), true);
  assert.equal(prevented, true);
  assert.equal(last.focusedCount, 1);

  // 中间元素正常 Tab 不拦截
  fakeDoc.activeElement = middle;
  prevented = false;
  assert.equal(trapDialogTabKey({ key: 'Tab', shiftKey: false, isComposing: false, preventDefault() { prevented = true; } }, container), false);
  assert.equal(prevented, false);

  // isComposing 忽略
  fakeDoc.activeElement = last;
  prevented = false;
  assert.equal(trapDialogTabKey({ key: 'Tab', shiftKey: false, isComposing: true, preventDefault() { prevented = true; } }, container), false);
  assert.equal(prevented, false);

  // 非 Tab 键忽略
  prevented = false;
  assert.equal(trapDialogTabKey({ key: 'Enter', shiftKey: false, isComposing: false, preventDefault() { prevented = true; } }, container), false);
  assert.equal(prevented, false);

  // focusDialogInitial 优先聚焦 preferredSelector
  assert.equal(focusDialogInitial(container, '#middle'), middle);
  assert.equal(middle.focusedCount, 1);
});

test('LoLClientBPApp 的 SCOUTING、EXPORT（两步）和 SETUP 弹窗均具备完整 dialog 语义', () => {
  const app = new LoLClientBPApp(fixtures);

  app.activeModal = 'SCOUTING';
  assertDialogA11y(app.renderSubmodal(), 'mc-modal-scouting-title', 'SCOUTING 弹窗');

  app.activeModal = 'EXPORT';
  app.exportStep = 'BP';
  assertDialogA11y(app.renderSubmodal(), 'mc-modal-export-title', 'EXPORT 第一步弹窗');

  app.exportStep = 'COMMENTARY';
  assertDialogA11y(app.renderSubmodal(), 'mc-modal-export-title', 'EXPORT 第二步弹窗');

  app.setupDraft = structuredClone(app.config);
  app.activeModal = 'SETUP';
  assertDialogA11y(app.renderSubmodal(), 'mc-modal-setup-title', 'SETUP 弹窗');
});

test('PureBPStage 的 COIN_TOSS、SIDE_SELECT、SERIES_COMPLETE 均具备完整 dialog 语义', () => {
  const stage = new PureBPStage(fixtures);
  const teamA = fixtures.worldbookPresets[0];
  const teamB = fixtures.worldbookPresets[1];

  stage.series = {
    format: 'BO3',
    roundLabel: '半决赛',
    winsRequired: 2,
    maxGames: 3,
    currentGame: 1,
    phase: 'COIN_TOSS',
    teams: { A: teamA, B: teamB },
    score: { A: 0, B: 0 },
    controllers: { A: 'HUMAN', B: 'LOCAL_SMART' },
    games: [],
  };
  assertDialogA11y(stage.renderSeriesModalMarkup(), 'mc-series-toss-title', 'COIN_TOSS 弹窗');

  stage.series = {
    ...stage.series,
    phase: 'SIDE_SELECT',
    sideSelector: 'A',
    sideSelectReason: 'COIN_TOSS',
  };
  assertDialogA11y(stage.renderSeriesModalMarkup(), 'mc-series-side-title', 'SIDE_SELECT 弹窗');

  stage.series = {
    ...stage.series,
    phase: 'SERIES_COMPLETE',
    winnerTag: teamA.team_tag,
    finalScore: '2:0',
    games: [
      { gameNumber: 1, blueTag: teamA.team_tag, redTag: teamB.team_tag, winnerTag: teamA.team_tag },
      { gameNumber: 2, blueTag: teamB.team_tag, redTag: teamA.team_tag, winnerTag: teamA.team_tag },
    ],
  };
  assertDialogA11y(stage.renderSeriesModalMarkup(), 'mc-series-complete-title', 'SERIES_COMPLETE 弹窗');
});

test('AppShell.renderPreMatchModal() 具备完整 dialog 语义与标题关联', () => {
  const shell = new AppShell({ ...fixtures, tournamentHistory: {}, lplSchedule: [] });
  shell.preMatch = {
    match: { id: 'm1', date: '2017-10-28', time: '15:30', round: '半决赛', format: 'BO5', venue: '上海东方体育中心' },
    stage: fixtures.timelineStages[0],
    blueTeam: fixtures.worldbookPresets[0],
    redTeam: fixtures.worldbookPresets[1],
    viewMode: 'MATCH',
    extraNote: '',
    directiveDraft: null,
  };
  assertDialogA11y(shell.renderPreMatchModal(), 'mc-prematch-title', '赛前开场弹窗');
});

test('EXPORT 弹窗按下 Escape 可关闭，但输入法组合中 (isComposing: true) 不关闭', () => {
  const app = new LoLClientBPApp(fixtures);
  const submodalEl = new EventTarget();
  submodalEl.querySelector = () => null;
  submodalEl.querySelectorAll = () => [];

  const triggerBtn = makeButton('mc-tool-export');
  const overlayEl = {
    innerHTML: '',
    classList: { contains: () => false, remove() {}, add() {} },
    querySelector(sel) {
      if (sel === '.mc-submodal') return app.activeModal ? submodalEl : null;
      if (sel === '#mc-tool-export') return triggerBtn;
      return null;
    },
    querySelectorAll() {
      return [];
    },
  };
  app.overlayEl = overlayEl;
  app.openSubmodal('EXPORT', '#mc-tool-export');
  assert.equal(app.activeModal, 'EXPORT');

  // isComposing: true 时不应关闭
  const composingEsc = Object.assign(new Event('keydown'), { key: 'Escape', isComposing: true });
  submodalEl.dispatchEvent(composingEsc);
  assert.equal(app.activeModal, 'EXPORT');

  // 正常 Escape 关闭并归还焦点
  const normalEsc = Object.assign(new Event('keydown'), { key: 'Escape', isComposing: false });
  submodalEl.dispatchEvent(normalEsc);
  assert.equal(app.activeModal, null);
  assert.equal(triggerBtn.focusedCount, 1);
});

test('style.css 包含统一 prefers-reduced-motion: reduce 动画缩减规则', () => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const matches = [...css.matchAll(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/g)];
  assert.ok(matches.length >= 1, 'style.css 应包含 @media (prefers-reduced-motion: reduce) 规则');
  const globalBlock = matches.map((m) => m[0]).find((block) => block.includes('.mc-client-shell') && block.includes('.mc-submodal'));
  assert.ok(globalBlock, '应包含覆盖 .mc-client-shell 与 .mc-submodal 的全局减少动画块');
  assert.match(globalBlock, /animation-duration:\s*0\.01ms\s*!important/);
  assert.match(globalBlock, /transition-duration:\s*0\.01ms\s*!important/);
  assert.match(globalBlock, /scroll-behavior:\s*auto\s*!important/);
});
