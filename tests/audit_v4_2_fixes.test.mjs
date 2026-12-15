import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { fetchOnlineModels, requestAICoachMove, requestAICoachPostLossDecision } from '../engine/opponent_ai_client.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { createBPBoardState } from '../engine/bp_board_state.js';
import {
  calibrateTimelineOnDateChange,
  createCustomProtagonist,
  removeCustomProtagonist,
  swapBenchBetweenTeams,
  swapBenchWithStarter,
} from '../engine/roster_manager.js';
import { createSeriesState, tossCoin, chooseSideForGame, applySeriesTeamSubstitution, recordGameResult } from '../engine/series_manager.js';
import { AppShell } from '../ui/app_shell.js';
import { PureBPStage } from '../ui/pure_bp_stage.js';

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
    insertAdjacentHTML() { /* mock: no layout */ },
    append(child) { return child; },
    querySelector(sel) {
      if (hooks.querySelector) {
        const custom = hooks.querySelector(sel);
        if (custom !== undefined) return custom;
      }
      return sel === '[data-hub-close]' || sel === '[data-hub-quick-start]' ? createMockElement('button') : null;
    },
    querySelectorAll(sel) {
      if (hooks.querySelectorAll) {
        const custom = hooks.querySelectorAll(sel);
        if (custom !== undefined) return custom;
      }
      return [];
    },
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
  };
  return Promise.resolve().then(fn).finally(() => {
    globalThis.document = prevDoc;
    globalThis.localStorage = prevStorage;
  });
}

// The synth fallback reports "playing" only when Web Audio can actually run.
function installMockAudioContext(t) {
  const previous = globalThis.AudioContext;
  const instances = [];
  const node = () => ({ connect() { return this; }, disconnect() {} });
  const param = (value = 0) => ({
    value,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {},
  });
  class MockAudioContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 0;
      this.sampleRate = 8000;
      this.destination = node();
      instances.push(this);
    }
    createGain() { return { ...node(), gain: param(1) }; }
    createOscillator() { return { ...node(), type: 'sine', frequency: param(440), start() {}, stop() {} }; }
    createBiquadFilter() { return { ...node(), type: 'lowpass', frequency: param(350), Q: param(1) }; }
    createBuffer(channels, length) { return { getChannelData: () => new Float32Array(length) }; }
    createBufferSource() { return { ...node(), buffer: null, start() {}, stop() {} }; }
    resume() { return Promise.resolve(); }
  }
  globalThis.AudioContext = MockAudioContext;
  t.after(() => {
    for (const context of instances) context.state = 'closed';
    if (previous === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = previous;
  });
}

test('v4.2.1 P1-1：fetchOnlineModels 与 callOnlineLLM 均拒绝内嵌凭据/非法协议并强制 redirect:error', async () => {
  await assert.rejects(
    () => fetchOnlineModels({ baseUrl: 'https://user:pass@api.example.com/v1', apiKey: 'sk-test' }),
    /不含内嵌凭据/,
  );
  await assert.rejects(
    () => fetchOnlineModels({ baseUrl: 'file:///etc/passwd', apiKey: 'sk-test' }),
    /不含内嵌凭据/,
  );

  const stage = timeline.find((s) => s.id === 'S8_WORLDS');
  const stagePool = buildStageChampionPool(champions, stage);
  const blueTeam = presets.find((p) => p.preset_id === 'S8_IG');
  const redTeam = presets.find((p) => p.preset_id === 'S8_FNC');
  const board = createBPBoardState({ stagePool, blueTeam, redTeam });

  await assert.rejects(
    () => requestAICoachMove(board, 'BLUE', { mode: 'openai_compat', baseUrl: 'https://u:p@evil.test/v1', apiKey: 'sk-test', model: 'gpt-4o-mini' }),
    /不含内嵌凭据/,
  );

  const origFetch = globalThis.fetch;
  const captured = [];
  globalThis.fetch = async (url, init) => {
    captured.push({ url: String(url), redirect: init?.redirect });
    if (String(url).endsWith('/models')) {
      return new Response(JSON.stringify({ data: [{ id: 'gpt-4o-mini' }] }), { status: 200 });
    }
    return new Response(JSON.stringify({
      choices: [{ message: { role: 'assistant', content: '{"championIds":["Aatrox"],"coachReasoning":"ban"}' } }],
    }), { status: 200 });
  };
  try {
    const models = await fetchOnlineModels({ baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test' });
    assert.deepEqual(models, ['gpt-4o-mini']);
    await requestAICoachMove(board, 'BLUE', { mode: 'openai_compat', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini' });
    assert.equal(captured.length, 2);
    assert.equal(captured[0].redirect, 'error');
    assert.equal(captured[1].redirect, 'error');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('v4.2.1 P3-2：requestAICoachPostLossDecision 兼容字符串数字编号 subBenchIndex:"0"', async () => {
  const stage = timeline.find((s) => s.id === 'S8_WORLDS');
  const stagePool = buildStageChampionPool(champions, stage);
  const rng = structuredClone(presets.find((p) => p.preset_id === 'S8_RNG'));
  rng.bench = [{ ign: 'Mlxg', role: 'Jungle', ovr: 89, residency: 'LPL', signatures: ['LeeSin'] }];
  const fnc = structuredClone(presets.find((p) => p.preset_id === 'S8_FNC'));
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    choices: [{ message: { role: 'assistant', content: '{"side":"RED","subBenchIndex":"0","reasoning":"启用替补变阵"}' } }],
  }), { status: 200 });
  try {
    const res = await requestAICoachPostLossDecision({
      stagePool,
      ownTeam: rng,
      opponentTeam: fnc,
      currentDate: '2018-10-20',
      apiConfig: { mode: 'openai_compat', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini' },
    });
    assert.equal(res.side, 'RED');
    assert.equal(res.subBenchIndex, 0);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('v4.2.1 P1-3 & P1-4：晋升首发的主角可彻底清理且不留幽灵首发；转会期校准同步解除生涯模式锁', () => {
  const s8Stage = timeline.find((s) => s.id === 'S8_SPRING_REG');
  const rngSpring = presets.find((p) => p.preset_id === 'S8_RNG_SPRING');
  const edgSpring = presets.find((p) => p.preset_id === 'S8_EDG_SPRING');
  const origMidIgn = rngSpring.players.Mid.ign;

  const saved = {
    currentDate: '2018-03-01',
    blueTeam: structuredClone(rngSpring),
    redTeam: structuredClone(edgSpring),
    teamOverrides: {},
    matchResults: {},
    povConfig: { enabled: true, side: 'BLUE', role: 'Mid' },
  };

  createCustomProtagonist({
    presets, saved, stage: s8Stage, timelineStages: timeline, schedule,
    currentDate: '2018-03-01', teamPresetId: rngSpring.preset_id, ign: 'StarMid', role: 'Mid', ovr: 92, residency: 'LPL',
  });
  const swapped = swapBenchWithStarter(saved.teamOverrides[rngSpring.preset_id], 0, 'Mid', '2018-03-01');
  saved.teamOverrides[rngSpring.preset_id] = swapped.team;
  saved.blueTeam = structuredClone(swapped.team);
  assert.equal(saved.teamOverrides[rngSpring.preset_id].players.Mid.ign, 'StarMid');

  createCustomProtagonist({
    presets, saved, stage: s8Stage, timelineStages: timeline, schedule,
    currentDate: '2018-03-01', teamPresetId: edgSpring.preset_id, ign: 'StarTop', role: 'Top', ovr: 91, residency: 'LPL',
  });
  assert.equal(saved.teamOverrides[rngSpring.preset_id].players.Mid.ign, origMidIgn);
  assert.equal(saved.teamOverrides[rngSpring.preset_id].players.Mid.isCustomProtagonist, undefined);
  assert.equal(saved.blueTeam.players.Mid.ign, origMidIgn);
  assert.ok(!saved.teamOverrides[rngSpring.preset_id].bench.some((p) => p.ign === origMidIgn), '还原首发后不应在替补席留下重复选手');

  const swappedEdg = swapBenchWithStarter(saved.teamOverrides[edgSpring.preset_id], 0, 'Top', '2018-03-01');
  saved.teamOverrides[edgSpring.preset_id] = swappedEdg.team;
  saved.redTeam = structuredClone(swappedEdg.team);
  removeCustomProtagonist({ saved, presets });
  assert.equal(saved.teamOverrides[edgSpring.preset_id].players.Top.ign, edgSpring.players.Top.ign);
  assert.equal(saved.redTeam.players.Top.ign, edgSpring.players.Top.ign);
  assert.equal(saved.customProtagonist, null);

  createCustomProtagonist({
    presets, saved, stage: s8Stage, timelineStages: timeline, schedule,
    currentDate: '2018-03-01', teamPresetId: rngSpring.preset_id, ign: 'CareerHero', role: 'Mid', ovr: 90, residency: 'LPL',
  });
  assert.equal(saved.careerMode?.enabled, true);
  const calRes = calibrateTimelineOnDateChange(saved, '2018-04-29');
  assert.equal(calRes.calibrated, true);
  assert.equal(saved.customProtagonist, null);
  assert.equal(saved.careerMode, null);
});

test('v4.2.1 P1-2 & P2-4 & P2-5：生涯模式拦截赛前弹窗绕过与锁史覆写；重置赛果清理下游并持久化对阵状态', () => withMockDom(() => {
  const shell = new AppShell({
    championsDict: champions,
    timelineStages: timeline,
    worldbookPresets: presets,
    calendarData,
    lplSchedule: schedule,
  });
  shell.tabs.calendar.history = history;
  shell.open('calendar');
  shell.setDate('2018-06-15');

  const s8Summer = timeline.find((s) => s.id === 'S8_SUMMER_REG');
  const rngSummer = presets.find((p) => p.preset_id === 'S8_RNG');
  createCustomProtagonist({
    presets,
    saved: shell.config,
    stage: s8Summer,
    timelineStages: timeline,
    schedule,
    currentDate: '2018-06-15',
    teamPresetId: rngSummer.preset_id,
    ign: 'CareerTest',
    role: 'Mid',
    ovr: 89,
    residency: 'LPL',
  });

  // 1) openPreMatch 不得绕过生涯模式回退到 2018 春决
  const pastMatch = schedule.find((m) => m.date < '2018-06-15');
  assert.ok(pastMatch);
  shell.openPreMatch(pastMatch);
  assert.equal(shell.preMatch, null, '生涯模式应拦截打开过去场次的赛前弹窗');
  assert.equal(shell.config.currentDate, '2018-06-15');

  // 2) recordMatchResult 不得覆写已锁定的生涯前历史赛果
  const lockedEntryBefore = structuredClone(shell.config.matchResults[pastMatch.id]);
  assert.equal(lockedEntryBefore?.locked, true);
  shell.recordMatchResult(pastMatch, { winner: lockedEntryBefore.loser, score: '3:0', source: 'PLAYED' });
  assert.equal(shell.config.matchResults[pastMatch.id].winner, lockedEntryBefore.winner);

  // 3) 退出生涯模式后测试 resetMatchResult 清理下游 calendarDrawOverrides 与持久化
  shell.config.careerMode = null;
  const regR1 = schedule.find((m) => m.stageId === 'S8_SUMMER_PO' && m.bracketRef?.matchId === 'REG_R1');
  assert.ok(regR1);
  shell.recordMatchResult(regR1, { winner: regR1.blue, score: '3:1', source: 'PLAYED' });
  assert.ok(shell.config.calendarDrawOverrides['S8_SUMMER_PO:REG_FINAL'], '结算首轮后应写入决胜轮覆写');
  shell.persist();

  const shell2 = new AppShell({
    championsDict: champions,
    timelineStages: timeline,
    worldbookPresets: presets,
    calendarData,
    lplSchedule: schedule,
    tournamentHistory: history,
  });
  assert.equal(shell2.tabs.calendar.getDraft({ id: 'S8_SUMMER_PO' }).winners.REG_R1, regR1.blue);

  shell.resetMatchResult(regR1.id);
  assert.equal(shell.config.calendarDrawOverrides['S8_SUMMER_PO:REG_FINAL'], undefined, '重置首轮后应清理失效的下游冒泡赛覆写');
}));

test('v4.2.1 P2-1 & P2-2：系列赛跨局清空换人提示、重开保留让分与原阵容、hide() 中止在途 AI 选边', async () => {
  const restartBtn = createMockElement('button');
  return withMockDom(async () => {
    const stage = timeline.find((s) => s.id === 'S8_WORLDS');
    const rng = structuredClone(presets.find((p) => p.preset_id === 'S8_RNG'));
  rng.bench = [{ ign: 'Mlxg', role: 'Jungle', ovr: 89, residency: 'LPL', signatures: ['LeeSin'] }];
    const fnc = structuredClone(presets.find((p) => p.preset_id === 'S8_FNC'));
    const origRngJg = rng.players.Jungle.ign;

    const series = createSeriesState({ format: 'BO5', teamA: rng, teamB: fnc, startingScore: { [rng.team_tag]: 1, [fnc.team_tag]: 0 } });
    tossCoin(series, () => 0.1);
    chooseSideForGame(series, 'BLUE');
    applySeriesTeamSubstitution(series, 'A', 0, '2018-10-20');
    assert.ok(series.lastSubstitutionNote);
    recordGameResult(series, 'BLUE');
    assert.equal(series.lastSubstitutionNote, '', '进入下一局选边时应清空上一局的换人提示');

    const pure = new PureBPStage({ championsDict: champions, timelineStages: timeline, worldbookPresets: presets });
    const saved = {
      currentDate: '2018-10-20',
      blueTeam: structuredClone(rng),
      redTeam: structuredClone(fnc),
      controllers: { BLUE: 'OPENAI_A', RED: 'LOCAL_SMART' },
      povConfig: { enabled: false, side: 'BLUE', role: 'Mid' },
      apiChannels: { A: { baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini', temperature: 0.6 }, B: {} },
      enableChannelB: false,
      pace: 0,
    };
    pure.start(saved, stage, { format: 'BO5', startingScore: { [rng.team_tag]: 1, [fnc.team_tag]: 0 } });
    pure.runSeriesCoinToss(() => 0.1);

    const origFetch = globalThis.fetch;
    let aborted = false;
    globalThis.fetch = (_url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        aborted = true;
        reject(init.signal.reason);
      });
    });
    try {
      const pending = pure.runAISideSelection();
      await new Promise((r) => setTimeout(r, 0));
      pure.hide();
      const res = await pending;
      assert.equal(res, null);
      assert.equal(aborted, true, 'hide() 必须中止在途 AI 选边请求');
      assert.equal(pure.overlayEl.classList.contains('mc-hidden'), true);
    } finally {
      globalThis.fetch = origFetch;
    }

    pure.resume();
    applySeriesTeamSubstitution(pure.series, 'A', 0, '2018-10-20');
    pure.confirmSeriesSide('RED'); // A 选红方
    pure.finishSeriesGame('RED');  // A 胜 -> 2:0，B 获得败者选边权
    pure.confirmSeriesSide('RED'); // B 选红方，A 自动在蓝方
    restartBtn._active = true;
    pure.finishSeriesGame('BLUE'); // A 胜 -> 3:0 SERIES_COMPLETE
    assert.equal(pure.series.phase, 'SERIES_COMPLETE');
    restartBtn._active = false;
    restartBtn.click();
    assert.equal(pure.series.score.A, 1, '重开应保留初始 1:0 让分');
    assert.equal(pure.series.score.B, 0);
    assert.equal(pure.series.teams.A.players.Jungle.ign, origRngJg, '重开应还原未换人前的原始首发');
    pure.close();
  }, {
    querySelector: (sel) => (sel === '#mc-series-restart' && restartBtn._active ? restartBtn : undefined),
  });
});

test('v4.2.1 P2-3：swapBenchBetweenTeams 延续后续赛段时按选手 IGN 精准匹配替补位而非按数组下标盲覆写', () => {
  const mockPresets = [
    {
      preset_id: 'S8_T1_SPRING', season: 'S8', region: 'LPL', team_tag: 'T1', team_name: 'Team 1', coach_name: 'C1',
      stage_ids: ['S8_SPRING_REG', 'S8_MSI'], worldbook_entry: 'wb',
      players: {
        Top: { ign: 'T1Top', role: 'Top', ovr: 85, residency: 'LPL', signatures: [] },
        Jungle: { ign: 'T1Jg', role: 'Jungle', ovr: 85, residency: 'LPL', signatures: [] },
        Mid: { ign: 'T1Mid', role: 'Mid', ovr: 85, residency: 'LPL', signatures: [] },
        ADC: { ign: 'T1Ad', role: 'ADC', ovr: 85, residency: 'LPL', signatures: [] },
        Support: { ign: 'T1Sup', role: 'Support', ovr: 85, residency: 'LPL', signatures: [] },
      },
      bench: [
        { ign: 'SubAlpha', role: 'Jungle', ovr: 84, residency: 'LPL', signatures: [] },
        { ign: 'SubBeta', role: 'Mid', ovr: 83, residency: 'LPL', signatures: [] },
      ],
    },
    {
      preset_id: 'S8_T1_SUMMER', season: 'S8', region: 'LPL', team_tag: 'T1', team_name: 'Team 1', coach_name: 'C1',
      stage_ids: ['S8_SUMMER_REG'], worldbook_entry: 'wb',
      players: {
        Top: { ign: 'T1Top', role: 'Top', ovr: 85, residency: 'LPL', signatures: [] },
        Jungle: { ign: 'T1Jg', role: 'Jungle', ovr: 85, residency: 'LPL', signatures: [] },
        Mid: { ign: 'T1Mid', role: 'Mid', ovr: 85, residency: 'LPL', signatures: [] },
        ADC: { ign: 'T1Ad', role: 'ADC', ovr: 85, residency: 'LPL', signatures: [] },
        Support: { ign: 'T1Sup', role: 'Support', ovr: 85, residency: 'LPL', signatures: [] },
      },
      bench: [
        { ign: 'SubBeta', role: 'Mid', ovr: 83, residency: 'LPL', signatures: [] },
        { ign: 'SubAlpha', role: 'Jungle', ovr: 84, residency: 'LPL', signatures: [] },
      ],
    },
    {
      preset_id: 'S8_T2_SPRING', season: 'S8', region: 'LPL', team_tag: 'T2', team_name: 'Team 2', coach_name: 'C2',
      stage_ids: ['S8_SPRING_REG', 'S8_MSI'], worldbook_entry: 'wb',
      players: {
        Top: { ign: 'T2Top', role: 'Top', ovr: 85, residency: 'LPL', signatures: [] },
        Jungle: { ign: 'T2Jg', role: 'Jungle', ovr: 85, residency: 'LPL', signatures: [] },
        Mid: { ign: 'T2Mid', role: 'Mid', ovr: 85, residency: 'LPL', signatures: [] },
        ADC: { ign: 'T2Ad', role: 'ADC', ovr: 85, residency: 'LPL', signatures: [] },
        Support: { ign: 'T2Sup', role: 'Support', ovr: 85, residency: 'LPL', signatures: [] },
      },
      bench: [{ ign: 'SubGamma', role: 'Jungle', ovr: 86, residency: 'LPL', signatures: [] }],
    },
  ];
  const saved = { teamOverrides: {}, rosterLedger: [] };
  swapBenchBetweenTeams({
    presets: mockPresets,
    saved,
    stage: timeline.find((s) => s.id === 'S8_MSI'),
    timelineStages: timeline,
    currentDate: '2018-05-10',
    teamAId: 'S8_T1_SPRING',
    benchIndexA: 0,
    teamBId: 'S8_T2_SPRING',
    benchIndexB: 0,
    propagateSeason: true,
  });
  const summerBenchIgns = saved.teamOverrides.S8_T1_SUMMER.bench.map((p) => p.ign);
  assert.deepEqual(summerBenchIgns, ['SubBeta', 'SubGamma'], '夏季档案中应精准替换 SubAlpha 而不是误覆盖 0 号位的 SubBeta');
});


import {
  BP_BGM_TRACKS,
  WORLDS_ANTHEMS,
  getCurrentAnthem,
  isAnthemPlaying,
  isBpBgmPlaying,
  isGlobalSoundEnabled,
  setGlobalSoundEnabled,
  stopAnthem,
  stopBpBgm,
} from '../ui/bp_sound.js';

test('v4.2.8 音频与日历：比赛日随机播放 16 首英雄联盟主题曲，切至非比赛日或关闭大厅自动停播', (t) => withMockDom(() => {
  installMockAudioContext(t);
  setGlobalSoundEnabled(true);
  const shell = new AppShell({
    championsDict: champions,
    timelineStages: timeline,
    worldbookPresets: presets,
    calendarData,
    lplSchedule: schedule,
  });
  shell.tabs.calendar.history = history;
  shell.open('calendar');

  // 2018-11-03 为 S8 世界赛决赛比赛日
  shell.setDate('2018-11-03');
  assert.equal(WORLDS_ANTHEMS.length, 16, '内置主题曲库应严格包含 16 首英雄联盟主题曲');
  assert.equal(isAnthemPlaying(), true, '切换到比赛日应自动启动主题曲播放');
  const firstAnthem = getCurrentAnthem();
  assert.ok(firstAnthem?.id);

  // 切到非比赛日自动停播
  shell.setDate('2018-11-05');
  assert.equal(isAnthemPlaying(), false, '切换到非比赛日应自动停播主题曲');

  // 切回比赛日后再关闭大厅应停播
  shell.setDate('2018-11-03');
  assert.equal(isAnthemPlaying(), true);
  shell.close();
  assert.equal(isAnthemPlaying(), false, '关闭大厅应自动停播主题曲');
  stopAnthem();
  stopBpBgm();
}));

test('v4.2.8 BP 曲池与全屏/纯净模式：BO5 五局绝不重复 BP 音乐、COIN_TOSS 不空耗曲目、全屏与纯净模式可切换', () => withMockDom(() => {
  setGlobalSoundEnabled(true);
  const stage = timeline.find((s) => s.id === 'S8_WORLDS');
  const ig = structuredClone(presets.find((p) => p.preset_id === 'S8_IG'));
  const fnc = structuredClone(presets.find((p) => p.preset_id === 'S8_FNC'));
  const pure = new PureBPStage({ championsDict: champions, timelineStages: timeline, worldbookPresets: presets });

  assert.equal(BP_BGM_TRACKS.length, 10, 'BP 专用音乐曲池应为 10 首');
  pure.start({
    currentDate: '2018-11-03',
    blueTeam: ig,
    redTeam: fnc,
    controllers: { BLUE: 'HUMAN', RED: 'HUMAN' },
    povConfig: { enabled: false, side: 'BLUE', role: 'Mid' },
    apiChannels: { A: {}, B: {} },
    enableChannelB: false,
    pace: 0,
    soundEnabled: true,
    bgmEnabled: true,
    nativeCleanMode: false,
  }, stage, { format: 'BO5' });

  assert.equal(pure.seriesUsedBgmIds.size, 0, 'COIN_TOSS 阶段不应空耗 BP 曲池名额');
  pure.runSeriesCoinToss(() => 0.1);

  const gameTracks = [];
  for (let g = 1; g <= 5; g++) {
    pure.confirmSeriesSide('BLUE');
    assert.ok(pure.currentGameBgmTrack?.id, `第 ${g} 局应抽中一首 BP 音乐`);
    gameTracks.push(pure.currentGameBgmTrack.id);
    if (g < 5) {
      // 前 4 局交替胜负打满 2:2 进入决胜局
      pure.finishSeriesGame(g % 2 === 1 ? 'BLUE' : 'RED');
    }
  }
  assert.equal(new Set(gameTracks).size, 5, 'BO5 全部 5 局 BP 音乐必须各不相同');

  // 原生纯净模式与一键全屏切换
  pure.toggleNativeCleanMode();
  assert.equal(pure.isNativeCleanMode(), true);
  assert.match(pure.overlayEl.innerHTML, /is-native-clean/);

  pure.toggleFullscreen();
  assert.equal(pure.isFullscreen, true);
  assert.equal(pure.overlayEl.classList.contains('is-stage-fullscreen'), true);
  pure.toggleFullscreen();
  assert.equal(pure.isFullscreen, false);
  assert.equal(pure.overlayEl.classList.contains('is-stage-fullscreen'), false);

  // 全局静音总开关立即停播 BP 音乐
  setGlobalSoundEnabled(false);
  assert.equal(isGlobalSoundEnabled(), false);
  assert.equal(isBpBgmPlaying(), false);
  setGlobalSoundEnabled(true);
  pure.close();
}));
