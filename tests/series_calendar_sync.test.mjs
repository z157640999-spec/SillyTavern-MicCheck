import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AppShell } from '../ui/app_shell.js';
import { PureBPStage } from '../ui/pure_bp_stage.js';

const stage = { id: 'TEST', patch: '8.1', draft_rule: '10ban' };
const blueTeam = { team_tag: 'BLUE-TEAM' };
const redTeam = { team_tag: 'RED-TEAM' };
const saved = {
  blueTeam, redTeam,
  controllers: { BLUE: 'HUMAN', RED: 'HUMAN' },
  pace: 0,
  bgmEnabled: false,
};
const scheduled = { format: 'BO1', matchId: 'calendar-test-match' };
const successText = /已同步写入日历/;
const syncText = /已同步写入日历|日历同步/;

function mountStage(t, pure) {
  const previousDocument = globalThis.document;
  let restart;
  const overlay = {
    innerHTML: '',
    classList: { add() {}, remove() {}, contains: () => false },
    querySelector(selector) {
      if (selector !== '#mc-series-restart' || !this.innerHTML.includes('id="mc-series-restart"')) return null;
      return { addEventListener: (_type, handler) => { restart = handler; } };
    },
    querySelectorAll: () => [],
    insertAdjacentHTML(_position, markup) { this.innerHTML += markup; },
  };
  globalThis.document = { createElement: () => ({}) };
  t.after(() => {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  });
  pure.overlayEl = overlay;
  t.after(() => pure.close());
  return { pure, overlay, restart: () => restart() };
}

function startStage(t, onSeriesComplete, seriesOptions = scheduled) {
  const pure = new PureBPStage({
    championsDict: {}, timelineStages: [stage], worldbookPresets: [blueTeam, redTeam],
    mountRoot: {}, onSeriesComplete,
  });
  const mounted = mountStage(t, pure);
  pure.start(saved, stage, seriesOptions);
  return mounted;
}

function enterBo1(pure) {
  pure.runSeriesCoinToss(() => 0);
  pure.confirmSeriesSide('BLUE');
  assert.equal(pure.series.phase, 'IN_GAME');
}

function finishBo1(pure) {
  const expectedWinner = pure.board.blueTeam.team_tag;
  pure.board.phase = 'COMPLETE';
  assert.equal(pure.finishSeriesGame('BLUE').finished, true);
  assert.equal(pure.series.phase, 'SERIES_COMPLETE');
  assert.ok(pure.overlayEl.innerHTML.includes(`${expectedWinner} 以 1:0 赢得本场 BO1`));
}

function completeBo1(pure) {
  enterBo1(pure);
  finishBo1(pure);
}

for (const [status, expected] of [
  ['committed', successText],
  ['rejected', /日历同步被拒绝/],
  ['conflict', /日历同步冲突/],
  ['unsaved', /日历同步未保存/],
]) {
  test(`日历回执 ${status}：本地战果照常显示，只有 committed 宣告同步成功`, (t) => {
    const reason = `<b>拒绝</b> & "原因" '详情'`;
    const message = status === 'rejected' ? reason : undefined;
    const calls = [];
    const { pure, overlay } = startStage(t, (series) => {
      calls.push({ phase: series.phase, matchId: series.matchId, winnerTag: series.winnerTag });
      return { status, message };
    });
    completeBo1(pure);
    assert.deepEqual(calls, [{ phase: 'SERIES_COMPLETE', matchId: scheduled.matchId, winnerTag: 'BLUE-TEAM' }]);
    assert.match(overlay.innerHTML, expected);
    if (status !== 'committed') assert.doesNotMatch(overlay.innerHTML, successText);
    if (message) {
      assert.ok(overlay.innerHTML.includes('&lt;b&gt;拒绝&lt;/b&gt; &amp; &quot;原因&quot; &#39;详情&#39;'));
      assert.ok(!overlay.innerHTML.includes(reason));
    }
  });
}

test('对练无场次：即使回调返回 committed，终局也没有同步提示', (t) => {
  const { pure, overlay } = startStage(t, () => ({ status: 'committed' }), { format: 'BO1' });
  completeBo1(pure);
  assert.doesNotMatch(overlay.innerHTML, syncText);
});

for (const [label, callback] of [
  ['没有回调', undefined],
  ['回调没有回执', () => undefined],
  ['回执状态未经确认', () => ({ status: 'pending' })],
  ['回调抛出异常', () => { throw new Error('日历暂不可用'); }],
]) {
  test(`有场次但${label}：保留本地战果，不宣告同步成功`, (t) => {
    const { pure, overlay } = startStage(t, callback);
    completeBo1(pure);
    assert.match(overlay.innerHTML, /日历同步未确认/);
    assert.doesNotMatch(overlay.innerHTML, successText);
  });
}

test('点击再打一轮：已同步的日历场次转为自由对练且不覆盖原赛果；未同步场次保留 matchId 且不泄漏旧状态', (t) => {
  // 1) 已 committed 的日历场次重开时剥离 matchId，避免静默覆盖已结算日历赛果
  const committedCalls = [];
  const committedStage = startStage(t, (series) => {
    committedCalls.push(series.matchId);
    return { status: 'committed' };
  });
  completeBo1(committedStage.pure);
  assert.match(committedStage.overlay.innerHTML, successText);

  committedStage.restart();
  assert.equal(committedStage.pure.series.phase, 'COIN_TOSS');
  assert.equal(committedStage.pure.series.matchId, null);
  assert.doesNotMatch(committedStage.overlay.innerHTML, syncText);
  completeBo1(committedStage.pure);
  assert.deepEqual(committedCalls, [scheduled.matchId, null]);
  assert.doesNotMatch(committedStage.overlay.innerHTML, syncText);

  // 2) 未成功同步的场次重开时保留 matchId，且上轮同步状态不泄漏到新一轮
  let response = { status: 'unsaved' };
  const retryStage = startStage(t, () => response);
  completeBo1(retryStage.pure);
  assert.match(retryStage.overlay.innerHTML, /日历同步未保存/);

  response = undefined;
  retryStage.restart();
  assert.equal(retryStage.pure.series.phase, 'COIN_TOSS');
  assert.equal(retryStage.pure.series.matchId, scheduled.matchId);
  assert.doesNotMatch(retryStage.overlay.innerHTML, syncText);
  completeBo1(retryStage.pure);
  assert.match(retryStage.overlay.innerHTML, /日历同步未确认/);
  assert.doesNotMatch(retryStage.overlay.innerHTML, successText);
});

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const hostOptions = {
  championsDict: load('champions'), timelineStages: load('timeline_meta'), worldbookPresets: load('worldbook_presets'),
  calendarData: load('calendar_config'), lplSchedule: load('lpl_schedule'), tournamentHistory: load('tournament_history'), mountRoot: {},
};
const CAMPAIGN = 'st_miccheck_v3_config';

function calendarHost(t, id = 'MSI_2017_G01') {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const records = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
  } });
  t.after(() => original ? Object.defineProperty(globalThis, 'localStorage', original) : delete globalThis.localStorage);
  const reload = () => new AppShell(hostOptions);
  const app = reload();
  app.config.controllers = { BLUE: 'HUMAN', RED: 'HUMAN' };
  app.config.soundEnabled = false;
  assert.equal(app.setDate(app.calendarMatch(id).date), true);
  return { app, reload, id, getSave: () => records.get(CAMPAIGN) };
}

function failCalendarLaunch(t, matchId, swap = false) {
  const host = calendarHost(t, matchId), { app, id } = host;
  mountStage(t, app.pure);
  app.open = tab => { app.tab = tab; };
  app.config.controllers.BLUE = 'OPENAI_A';
  app.openPreMatch(app.calendarMatch(id));
  if (swap) [app.preMatch.blueTeam, app.preMatch.redTeam] = [app.preMatch.redTeam, app.preMatch.blueTeam];
  app.startPreMatchBP();
  assert.equal(app.tab, 'settings'); assert.equal(app.pure.series, null);
  app.config.controllers.BLUE = 'HUMAN';
  return host;
}

test('日历开赛校验失败后改双人手动，继续原 BO1 且只写回一次', t => {
  const { app, id, reload } = failCalendarLaunch(t);
  let writes = 0;
  const commit = app.pure.onSeriesComplete;
  app.pure.onSeriesComplete = series => { writes++; return commit(series); };
  app.launch();
  assert.equal(app.pure.series.matchId, id); assert.equal(app.pure.series.format, 'BO1');
  assert.deepEqual(app.pure.series.bracketRef, app.calendarMatch(id).bracketRef);
  completeBo1(app.pure); assert.equal(writes, 1); assert.equal(reload().config.matchResults[id].source, 'PLAYED');
  app.launch(); assert.equal(app.pure.series.matchId, null);
});

test('校验重试保留 BO5 选边和让分', t => {
  const { app, id } = failCalendarLaunch(t, 'LPL_2016_SP_PO_R1_1', true);
  app.launch(); assert.equal(app.pure.series.matchId, id);
  assert.equal(app.pure.series.format, 'BO5'); assert.deepEqual(app.pure.series.score, { A: 0, B: 1 });
});

for (const mode of ['已结算', '改签', '自由对练']) test(`日历重试：${mode}不能沿用旧比赛`, t => {
  const { app, id } = failCalendarLaunch(t);
  if (mode === '已结算') app.skipMatch(app.calendarMatch(id));
  if (mode === '改签') app.changeCalendarPairs('S7_MSI', { MSI_G01: { blue: 'WE', red: 'G2' } });
  if (mode === '自由对练') app.cancelCalendarLaunch();
  app.launch();
  if (mode === '自由对练') assert.equal(app.pure.series.matchId, null);
  else { assert.equal(app.pure.series?.format, undefined); assert.match(app.notice, /已结算|变更/); }
});

function cardState(app, id) {
  const { teamOverrides, currentDate, calendarDrawOverrides, matchResults, careerMode } = app.config;
  const html = app.tabs.calendar.renderSystemCalendar(app.stage, teamOverrides, currentDate, calendarDrawOverrides, matchResults, careerMode);
  const card = html.match(new RegExp(`<button[^>]*data-cal-open-match="${id}"[^>]*>([\\s\\S]*?)</button>`));
  assert.ok(card, id);
  return { html, disabled: /\sdisabled[\s>]/.test(card[0]), cta: /mc-syscal-match-cta/.test(card[1]) };
}

test('真实宿主：已实际结算的比赛重载后不可从日历重开，显式手改与重置仍可用', (t) => {
  const { app, reload, id, getSave } = calendarHost(t);
  const { overlay } = mountStage(t, app.pure);
  const match = app.calendarMatch(id);
  app.openPreMatch(match);
  assert.equal(app.preMatch?.match.id, id);
  app.startPreMatchBP();
  assert.equal(app.pure.series?.matchId, id);
  completeBo1(app.pure);
  assert.match(overlay.innerHTML, successText);

  const stored = getSave();
  const reopened = reload();
  const result = reopened.config.matchResults[id];
  assert.equal(result.source, 'PLAYED');
  assert.equal(result.winner, 'G2');
  const { html, disabled, cta } = cardState(reopened, id);
  assert.equal(disabled, true);
  assert.equal(cta, false);
  assert.match(html, /重新开赛前请先重置赛果/);
  assert.ok(html.includes(`data-cal-reset-result="${id}"`));
  reopened.openPreMatch(reopened.calendarMatch(id));
  assert.equal(reopened.preMatch, null, '旧按钮或直接调用也不能打开赛前弹窗');
  assert.match(reopened.notice, /已结算.*重置赛果/);
  assert.equal(getSave(), stored);
  assert.equal(reopened.config.matchResults[id], result);

  const edited = reopened.skipMatch(reopened.calendarMatch(id), { winner: match.red, score: '1:0' });
  assert.equal(edited.source, 'MANUAL_SKIP');
  assert.equal(reload().config.matchResults[id].winner, match.red);
  reopened.resetMatchResult(id);
  const reset = reload();
  assert.equal(reset.config.matchResults[id], undefined);
  assert.equal(cardState(reset, id).disabled, false);
  reset.openPreMatch(reset.calendarMatch(id));
  assert.equal(reset.preMatch?.match.id, id);
});

test('真实宿主：赛前弹窗或 BP 开启后先结算，旧场次不得覆盖新赛果', (t) => {
  const { app, reload, id, getSave } = calendarHost(t);
  const { overlay } = mountStage(t, app.pure);
  const match = app.calendarMatch(id);
  app.openPreMatch(match);
  assert.equal(app.preMatch?.match.id, id);
  assert.equal(app.skipMatch(match).source, 'HISTORICAL_SKIP');
  const savedBeforeLaunch = getSave();
  app.startPreMatchBP();
  assert.equal(app.preMatch, null);
  assert.equal(app.pure.series, null);
  assert.match(app.notice, /已结算.*重置赛果/);
  assert.equal(getSave(), savedBeforeLaunch);

  app.resetMatchResult(id);
  app.openPreMatch(app.calendarMatch(id));
  app.startPreMatchBP();
  enterBo1(app.pure);
  // From the hub, the player intentionally edits the result while still in a series.
  const manual = app.skipMatch(app.calendarMatch(id), { winner: match.red, score: '1:0' });
  assert.equal(manual.winner, match.red);
  const savedBeforeFinish = getSave();
  finishBo1(app.pure);
  assert.equal(app.pure.series.winnerTag, match.blue);
  assert.match(overlay.innerHTML, /日历同步被拒绝.*已结算.*重置赛果/);
  assert.doesNotMatch(overlay.innerHTML, successText);
  assert.equal(app.config.matchResults[id], manual);
  assert.equal(getSave(), savedBeforeFinish);
  assert.deepEqual(reload().config.matchResults[id], manual);
});

test('真实宿主：常规赛默认历史不是显式赛果，仍可直接开赛写入', (t) => {
  const { app, reload, id } = calendarHost(t, 'LPL_2016_SP_OPEN_1');
  const match = app.calendarMatch(id);
  assert.equal(match.historicalResult.winner, 'RNG');
  assert.equal(app.config.matchResults[id], undefined);
  const { html, disabled, cta } = cardState(app, id);
  assert.match(html, /默认胜负：RNG 2:0/);
  assert.equal(disabled, false);
  assert.equal(cta, true);
  app.openPreMatch(match);
  assert.equal(app.preMatch?.match.id, id);
  assert.equal(app.commitMatchResult(match, { source: 'PLAYED', winner: 'EDG', score: '2:1' }).status, 'committed');
  assert.equal(reload().config.matchResults[id].winner, 'EDG');
});
