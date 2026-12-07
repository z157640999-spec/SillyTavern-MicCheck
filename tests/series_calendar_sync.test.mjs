import assert from 'node:assert/strict';
import test from 'node:test';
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

function startStage(t, onSeriesComplete, seriesOptions = scheduled) {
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
  const pure = new PureBPStage({
    championsDict: {}, timelineStages: [stage], worldbookPresets: [blueTeam, redTeam],
    mountRoot: {}, onSeriesComplete,
  });
  pure.overlayEl = overlay;
  t.after(() => pure.close());
  pure.start(saved, stage, seriesOptions);
  return { pure, overlay, restart: () => restart() };
}

function completeBo1(pure) {
  pure.runSeriesCoinToss(() => 0);
  pure.confirmSeriesSide('BLUE');
  pure.board.phase = 'COMPLETE';
  assert.equal(pure.finishSeriesGame('BLUE').finished, true);
  assert.equal(pure.series.phase, 'SERIES_COMPLETE');
  assert.match(pure.overlayEl.innerHTML, /BLUE-TEAM 以 1:0 赢得本场 BO1/);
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

test('点击再打一轮：相同场次的上轮同步成功不泄漏到新一轮', (t) => {
  let response = { status: 'committed' };
  const { pure, overlay, restart } = startStage(t, () => response);
  completeBo1(pure);
  assert.match(overlay.innerHTML, successText);

  response = undefined;
  restart();
  assert.equal(pure.series.phase, 'COIN_TOSS');
  assert.equal(pure.series.matchId, scheduled.matchId);
  assert.doesNotMatch(overlay.innerHTML, syncText);
  completeBo1(pure);
  assert.match(overlay.innerHTML, /日历同步未确认/);
  assert.doesNotMatch(overlay.innerHTML, successText);
});
