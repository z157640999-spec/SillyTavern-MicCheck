import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { testOnlineConnection } from '../engine/opponent_ai_client.js';
import { PureBPStage } from '../ui/pure_bp_stage.js';
import { CalendarTab, resolveScheduledMatch } from '../ui/tab_calendar_draw.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { buildPreMatchDirective } from '../engine/directive_builder.js';
import { AppShell } from '../ui/app_shell.js';
import { isPresetAvailable } from '../engine/worldbook_presets.js';
import { getTransferWindowForDate, evaluateImportRule, swapPlayersBetweenTeams, swapBenchWithStarter, swapBenchBetweenTeams, normalizeTeamProfile } from '../engine/roster_manager.js';
import { TeamsTab } from '../ui/tab_lpl_teams.js';

const loadJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), 'utf8'));
const championsDict = loadJson('../data/champions.json');
const timelineStages = loadJson('../data/timeline_meta.json');
const worldbookPresets = loadJson('../data/worldbook_presets.json');
const tournamentHistory = loadJson('../data/tournament_history.json');

function createMockElement(tag = 'div') {
  const classes = new Set();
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
    querySelector(sel) { return sel === '[data-hub-close]' || sel === '[data-hub-quick-start]' ? createMockElement('button') : null; },
    querySelectorAll() { return []; },
    addEventListener() {},
  };
}

function withMockDom(fn) {
  const prevDoc = globalThis.document;
  const prevStorage = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  globalThis.document = {
    body: createMockElement('body'),
    createElement: (tag) => createMockElement(tag),
    getElementById: () => null,
    querySelector: () => null,
  };
  return Promise.resolve().then(fn).finally(() => {
    globalThis.document = prevDoc;
    globalThis.localStorage = prevStorage;
  });
}

function makeStageAndSaved(overrides = {}) {
  const stage = timelineStages.find((s) => s.id === 'S7_WORLDS');
  const blueTeam = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S7_SKT'));
  const redTeam = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S7_RNG'));
  return {
    stage,
    saved: {
      stageId: stage.id,
      blueTeam,
      redTeam,
      controllers: { BLUE: 'LOCAL_SMART', RED: 'LOCAL_SMART' },
      showCrossEraPresets: false,
      enableChannelB: false,
      apiChannels: {
        A: { baseUrl: 'https://api.example.com/v1', apiKey: 'test-key', model: 'gpt-4o-mini', temperature: 0.6 },
        B: { baseUrl: 'https://api.example.com/v1', apiKey: '', model: 'gpt-4o-mini', temperature: 0.6 },
      },
      povConfig: { enabled: false, side: 'RED', role: 'Mid' },
      pace: 0,
      revealReasoning: true,
      teamOverrides: {},
      ...overrides,
    },
  };
}

test('v3 修复：暂停/单步模式下重试按钮调用 step() 而非被 advance() 静默忽略', async () => {
  await withMockDom(async () => {
    const { stage, saved } = makeStageAndSaved({ pace: 0 });
    const pure = new PureBPStage({ championsDict, timelineStages, worldbookPresets, mountRoot: document.body });
    pure.start(saved, stage);
    assert.equal(pure.director.paused, true);
    assert.equal(pure.board.turnCursor, 0);

    // 模拟单步出错后点击重试（调用 maybeRunOpponentTurn）
    const moved = await pure.maybeRunOpponentTurn();
    assert.equal(moved, true);
    assert.equal(pure.board.turnCursor, 1);
    assert.equal(pure.director.paused, true);
    pure.close();
  });
});

test('v3 修复：hide() 与 resume() 保留进行中的 BP 棋局，不销毁 Director', async () => {
  await withMockDom(async () => {
    const { stage, saved } = makeStageAndSaved({
      controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
      pace: 0,
    });
    const pure = new PureBPStage({ championsDict, timelineStages, worldbookPresets, mountRoot: document.body });
    pure.start(saved, stage);
    const originalBoard = pure.board;
    assert.equal(pure.hasActiveMatch(), true);
    assert.equal(pure.director.paused, false);

    pure.hide();
    pure.hide(); // AppShell.open 可能先隐藏已在隐藏状态的舞台，重复调用必须无副作用。
    assert.equal(pure.hasActiveMatch(), true);
    assert.equal(pure.board, originalBoard);
    assert.equal(pure.director.paused, true);
    assert.equal(pure.overlayEl.classList.contains('mc-hidden'), true);

    assert.equal(pure.resume(), true);
    assert.equal(pure.board, originalBoard);
    assert.equal(pure.director.paused, false);
    assert.equal(pure.overlayEl.classList.contains('mc-hidden'), false);
    pure.close();
    assert.equal(pure.hasActiveMatch(), false);
  });
});

test('v3 修复：SESSION_BRIDGE 在 SWAP 阶段显示正确的分路等待文案', async () => {
  await withMockDom(async () => {
    const { stage, saved } = makeStageAndSaved({
      controllers: { BLUE: 'SESSION_BRIDGE', RED: 'HUMAN' },
      pace: 0,
    });
    const pure = new PureBPStage({ championsDict, timelineStages, worldbookPresets, mountRoot: document.body });
    pure.start(saved, stage);
    pure.director.pause();
    pure.board.phase = 'SWAP';
    pure.director.actingSide = 'BLUE';
    assert.equal(pure.coachWaitingMessage(), '已交给本机回合桥，等待确认分路');
    pure.close();
  });
});

test('v3 修复：testOnlineConnection 直接探测 /chat/completions 并校验模型名与 HTTP 错误', async () => {
  const prevFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init: { ...init, body: JSON.parse(init.body) } });
    if (calls.length === 1) {
      return { ok: true, status: 200, json: async () => ({ model: 'deepseek-chat', choices: [{ message: { role: 'assistant', content: 'p' } }] }) };
    }
    if (calls.length === 2) return { ok: false, status: 404 };
    return { ok: true, status: 200, json: async () => ({ choices: [] }) };
  };
  try {
    const res = await testOnlineConnection({ baseUrl: 'https://api.deepseek.com/v1', apiKey: 'sk-1', model: 'deepseek-chat' });
    assert.equal(res.ok, true);
    assert.equal(res.model, 'deepseek-chat');
    assert.equal(String(calls[0].url), 'https://api.deepseek.com/v1/chat/completions');
    assert.equal(calls[0].init.redirect, 'error');
    assert.equal(calls[0].init.body.max_tokens, 1);

    await assert.rejects(
      () => testOnlineConnection({ baseUrl: 'https://api.deepseek.com/v1', apiKey: 'sk-1', model: 'bad-model' }),
      /HTTP 404/,
    );
    // 连通测试不回显响应正文，而是校验它真的是 Chat Completions 结构。
    await assert.rejects(() => testOnlineConnection({ baseUrl: 'https://api.deepseek.com/v1', model: 'm' }), /响应不是有效/);
    await assert.rejects(() => testOnlineConnection({ baseUrl: 'https://user:pass@example.invalid/v1', model: 'm' }), /内嵌凭据/);
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test('v3 修复：英雄网格绝活角标不给 EVENT_DISABLED 英雄打标', async () => {
  await withMockDom(async () => {
    const stageWithDisabled = timelineStages.find((s) => (s.event_disabled || []).length > 0);
    assert.ok(stageWithDisabled, '应存在含赛事禁用英雄的赛段');
    const disabledId = stageWithDisabled.event_disabled[0];
    const { saved } = makeStageAndSaved({ stageId: stageWithDisabled.id });
    saved.blueTeam.players.Mid.signatures = [disabledId];
    saved.redTeam.players.Mid.signatures = [disabledId];

    const pure = new PureBPStage({ championsDict, timelineStages, worldbookPresets, mountRoot: document.body });
    pure.start(saved, stageWithDisabled);
    pure.filterTag = 'MY_SIG';
    const html = pure.renderHeroGridHtml();
    assert.equal(html.includes(`data-champ-id="${disabledId}"`), false);
    pure.close();
  });
});

test('v3 修复：夏季季后赛重生成对阵树时不清空 LPL 冒泡赛已选胜者', () => {
  const summerStage = timelineStages.find((s) => s.id === 'S7_SUMMER_PO');
  const stagePool = buildStageChampionPool(championsDict, summerStage);
  const tab = new CalendarTab({ timelineStages, worldbookPresets, history: tournamentHistory });
  tab.render(summerStage, stagePool);
  const draft = tab.getDraft(summerStage);
  draft.winners = { PO_R1: 'WE', REG_R1: 'IG', REG_FINAL: 'WE' };
  draft.bracket = { upperHalf: { round1: { matchId: 'PO_R1' } } };

  // 模拟点击 playoffs 按钮：通过最小 DOM 绑定触发
  const fields = {
    league: { value: 'LPL', dataset: { calField: 'league' }, addEventListener() {} },
    groupA: { value: 'EDG WE IG SNAKE', dataset: { calField: 'groupA' }, addEventListener() {} },
    groupB: { value: 'RNG OMG NB LGD', dataset: { calField: 'groupB' }, addEventListener() {} },
  };
  let clickPlayoffs;
  const playoffsBtn = { dataset: { calAction: 'playoffs' }, addEventListener: (_, fn) => { clickPlayoffs = fn; } };
  const mockRoot = {
    querySelector: (sel) => {
      const m = sel.match(/data-cal-field="([^"]+)"/);
      return m ? fields[m[1]] : null;
    },
    querySelectorAll: (sel) => {
      if (sel === '[data-cal-field]') return Object.values(fields);
      if (sel === '[data-cal-action]') return [playoffsBtn];
      return [];
    },
  };
  tab.bind(mockRoot, { onStage() {}, onLoadMatch() {}, onRefresh() {} });
  clickPlayoffs();

  assert.equal(draft.winners.PO_R1, undefined);
  assert.equal(draft.winners.REG_R1, 'IG');
  assert.equal(draft.winners.REG_FINAL, 'WE');
});

test('v3 可视化月历：渲染 42 格真实月历、历史决赛日标记，点击日期/切换月份自动联动赛段', () => {
  const s7Worlds = timelineStages.find((s) => s.id === 'S7_WORLDS');
  const pool = buildStageChampionPool(championsDict, s7Worlds);
  const tab = new CalendarTab({ timelineStages, worldbookPresets, history: tournamentHistory });
  const html = tab.render(s7Worlds, pool);
  assert.match(html, /class="mc-syscal"/);
  assert.match(html, /2017年10月/);
  assert.equal((html.match(/class="mc-syscal-day(?=[ "])/g) || []).length, 42);
  // 2017-11-04 鸟巢决赛在 2017年10月 6×7 网格末尾可见并带 milestone 标记
  assert.match(html, /data-cal-day="2017-11-04"[^>]*title="[^"]*鸟巢决赛/);

  // 2016 年 2 月闰年应包含 2016-02-29
  const s6Spring = timelineStages.find((s) => s.id === 'S6_SPRING_REG');
  const html2016 = tab.render(s6Spring, buildStageChampionPool(championsDict, s6Spring));
  assert.match(html2016, /data-cal-day="2016-02-29"/);

  // 点击其他赛段日期应触发 onStage 切换
  let switchedStage = null;
  let clickDay;
  const fakeDayBtn = {
    dataset: { calDay: '2018-05-20', calDayStage: 'S8_MSI' },
    addEventListener: (_, fn) => { clickDay = fn; },
  };
  const mockRoot = {
    querySelector: () => null,
    querySelectorAll: (sel) => (sel === '[data-cal-day]' ? [fakeDayBtn] : []),
  };
  tab.bind(mockRoot, { onStage: (id) => { switchedStage = id; }, onLoadMatch() {}, onRefresh() {} });
  clickDay();
  assert.equal(switchedStage, 'S8_MSI');
  assert.equal(tab.selectedDate, '2018-05-20');
});

test('v3 LPL 真实赛程：全部 25 场春夏赛程均精确匹配赛段与双方世界书预设', () => {
  const schedule = loadJson('../data/lpl_schedule.json');
  assert.ok(Array.isArray(schedule) && schedule.length >= 25);
  for (const match of schedule) {
    const stage = timelineStages.find((s) => s.id === match.stageId);
    assert.ok(stage, `缺少赛段: ${match.stageId}`);
    for (const tag of [match.blue, match.red]) {
      const preset = worldbookPresets.find((p) => p.team_tag.toLowerCase() === tag.toLowerCase() && isPresetAvailable(p, stage));
      assert.ok(preset, `${match.date} ${match.stageId} 缺少战队预设: ${tag}`);
    }
  }
});

test('v3 赛前正文指令：包含双方完整首发名单与教练，并严格限定止步于 BP 开始前', () => {
  const schedule = loadJson('../data/lpl_schedule.json');
  const match = schedule.find((m) => m.id === 'LPL_2018_SP_OPEN_1'); // 2018-01-15 iG vs RNG
  const stage = timelineStages.find((s) => s.id === match.stageId);
  const stagePool = buildStageChampionPool(championsDict, stage);
  const blueTeam = worldbookPresets.find((p) => p.team_tag === 'iG' && isPresetAvailable(p, stage));
  const redTeam = worldbookPresets.find((p) => p.team_tag === 'RNG' && isPresetAvailable(p, stage));
  const directive = buildPreMatchDirective({ match, stagePool, blueTeam, redTeam });

  assert.match(directive, /2018-01-15/);
  assert.match(directive, /春季赛揭幕战/);
  assert.match(directive, new RegExp(blueTeam.coach_name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(directive, new RegExp(redTeam.players.ADC.ign.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(directive, /严格禁止越界 — 仅写到 BP 开始前为止/);
  assert.match(directive, /严禁擅自编写任何 Ban\/Pick 英雄选择/);
});

test('v3 赛前弹窗到一键进 BP：点开真实赛程预设双队并直接进入 PureBPStage', async () => {
  await withMockDom(async () => {
    const schedule = loadJson('../data/lpl_schedule.json');
    const match = schedule.find((m) => m.id === 'LPL_2016_SP_OPEN_1'); // 2016-01-14 EDG vs RNG
    const shell = new AppShell({
      championsDict,
      timelineStages,
      worldbookPresets,
      lplSchedule: schedule,
      mountRoot: document.body,
    });
    // 使用本地模拟确保 launch() 不因缺少线上 API Key 拦截
    shell.config.controllers = { BLUE: 'HUMAN', RED: 'LOCAL_SMART' };
    shell.open('calendar');
    shell.openPreMatch(match);
    assert.ok(shell.preMatch);
    assert.equal(shell.preMatch.blueTeam.team_tag, 'EDG');
    assert.equal(shell.preMatch.redTeam.team_tag, 'RNG');
    const modalHtml = shell.renderPreMatchModal();
    assert.match(modalHtml, /data-prematch-start-bp/);
    assert.match(modalHtml, /严格止步于 BP 开始前/);

    shell.startPreMatchBP();
    assert.equal(shell.preMatch, null);
    assert.equal(shell.pure.hasActiveMatch(), true);
    assert.equal(shell.pure.board.stagePool.stage.id, 'S6_SPRING_REG');
    assert.equal(shell.pure.board.blueTeam.team_tag, 'EDG');
    assert.equal(shell.pure.board.redTeam.team_tag, 'RNG');
    shell.pure.close();
  });
});

test('v3 模块化战队：跨队同位置交换同步延续并实时改变日历对决名单、赛前指令与 BP 棋盘', async () => {
  await withMockDom(async () => {
    const schedule = loadJson('../data/lpl_schedule.json');
    const stage = timelineStages.find((s) => s.id === 'S7_SPRING_REG');
    const edg = worldbookPresets.find((p) => p.team_tag === 'EDG' && isPresetAvailable(p, stage));
    const rng = worldbookPresets.find((p) => p.team_tag === 'RNG' && isPresetAvailable(p, stage));
    assert.ok(edg && rng);
    const origEdgMid = edg.players.Mid.ign;
    const origRngMid = rng.players.Mid.ign;

    const shell = new AppShell({
      championsDict,
      timelineStages,
      worldbookPresets,
      lplSchedule: schedule,
      mountRoot: document.body,
    });
    shell.config.controllers = { BLUE: 'HUMAN', RED: 'LOCAL_SMART' };
    shell.config.stageId = stage.id;

    // 1. 在 2017 春季转会期内执行 EDG 与 RNG 中单位同位置交换
    const res = swapPlayersBetweenTeams({
      presets: worldbookPresets,
      saved: shell.config,
      stage,
      timelineStages,
      currentDate: '2017-05-10',
      teamAId: edg.preset_id,
      teamBId: rng.preset_id,
      role: 'Mid',
      propagateSeason: true,
    });
    assert.equal(res.ok, true);
    assert.equal(shell.config.teamOverrides[edg.preset_id].players.Mid.ign, origRngMid);
    assert.equal(shell.config.teamOverrides[rng.preset_id].players.Mid.ign, origEdgMid);

    // 2. 验证日历卡片的实时首发名单已更新（2017-03-05 EDG vs RNG）
    shell.tabs.calendar.viewYear = 2017;
    shell.tabs.calendar.viewMonth = 3;
    shell.tabs.calendar.selectedDate = '2017-03-05';
    shell.tabs.calendar.lastStageId = stage.id;
    const calHtml = shell.tabs.calendar.render(stage, buildStageChampionPool(championsDict, stage), shell.config.teamOverrides);
    assert.match(calHtml, /🔄已调阵/);
    assert.doesNotMatch(calHtml, /[🟦🟥]/u);
    assert.match(calHtml, new RegExp(`data-roster-side="BLUE"[^>]*>[^<]*${origRngMid}`));
    assert.match(calHtml, new RegExp(`data-roster-side="RED"[^>]*>[^<]*${origEdgMid}`));

    // 3. 验证点开赛前指令与直接进入 BP 模拟器均为交换后的新首发
    const match = schedule.find((m) => m.id === 'LPL_2017_SP_W4');
    shell.openPreMatch(match);
    assert.equal(shell.preMatch.blueTeam.players.Mid.ign, origRngMid);
    assert.equal(shell.preMatch.redTeam.players.Mid.ign, origEdgMid);
    shell.startPreMatchBP();
    assert.equal(shell.pure.board.slots.BLUE[2].ign, origRngMid);
    assert.equal(shell.pure.board.slots.RED[2].ign, origEdgMid);
    shell.pure.close();
  });
});

test('v3 模块化战队：替补席仅可与同位置首发互换，且支持跨队替补交换', () => {
  const stage = timelineStages.find((s) => s.id === 'S7_SPRING_REG');
  const edg = normalizeTeamProfile(worldbookPresets.find((p) => p.team_tag === 'EDG' && isPresetAvailable(p, stage)));
  const rng = normalizeTeamProfile(worldbookPresets.find((p) => p.team_tag === 'RNG' && isPresetAvailable(p, stage)));
  edg.bench.push({ ign: 'Clearlove7', role: 'Jungle', ovr: 91, signatures: ['LeeSin', 'RekSai'] });
  const jgBenchIdx = edg.bench.length - 1;

  // 队内替补禁止跨位置顶替，必须同位置互换
  assert.throws(() => swapBenchWithStarter(edg, jgBenchIdx, 'Top'), /同位置限制/);
  const origJg = edg.players.Jungle.ign;
  const subRes = swapBenchWithStarter(edg, jgBenchIdx, 'Jungle');
  assert.equal(subRes.team.players.Jungle.ign, 'Clearlove7');
  assert.equal(subRes.team.bench[jgBenchIdx].ign, origJg);

  // 跨队替补交换：EDG 新加入的替补席（原打野）与 RNG 首发打野互换
  const saved = { teamOverrides: { [edg.preset_id]: subRes.team }, blueTeam: null, redTeam: null, rosterLedger: [] };
  const origRngJg = rng.players.Jungle.ign;
  const crossRes = swapBenchBetweenTeams({
    presets: worldbookPresets,
    saved,
    stage,
    timelineStages,
    currentDate: '2017-05-10',
    teamAId: edg.preset_id,
    benchIndexA: jgBenchIdx,
    teamBId: rng.preset_id,
    targetRoleB: 'Jungle',
    propagateSeason: true,
  });
  assert.equal(crossRes.ok, true);
  assert.equal(saved.teamOverrides[rng.preset_id].players.Jungle.ign, origJg);
  assert.equal(saved.teamOverrides[edg.preset_id].bench[jgBenchIdx].ign, origRngJg);
});

test('v3 官方转会期强限制：非转会期拒绝跨队交易，转会期边界精确匹配并在日历明确标注', () => {
  // 2019 LPL 官方规则 4.2.3 精确边界校验：春季 04-22 ~ 05-23，冬季 11-19 ~ 12-18
  assert.equal(getTransferWindowForDate('2019-04-21'), null);
  assert.equal(getTransferWindowForDate('2019-04-22')?.id, '2019_SPRING');
  assert.equal(getTransferWindowForDate('2019-05-23')?.id, '2019_SPRING');
  assert.equal(getTransferWindowForDate('2019-05-24'), null);
  assert.equal(getTransferWindowForDate('2019-11-18'), null);
  assert.equal(getTransferWindowForDate('2019-11-19')?.id, '2019_WINTER');
  assert.equal(getTransferWindowForDate('2019-12-18')?.id, '2019_WINTER');
  assert.equal(getTransferWindowForDate('2019-12-19'), null);

  // 非转会期（常规赛日 2017-03-05）执行跨队位置交换必须被严格拦截
  const stage = timelineStages.find((s) => s.id === 'S7_SPRING_REG');
  const edg = worldbookPresets.find((p) => p.team_tag === 'EDG' && isPresetAvailable(p, stage));
  const rng = worldbookPresets.find((p) => p.team_tag === 'RNG' && isPresetAvailable(p, stage));
  const saved = { teamOverrides: {}, blueTeam: null, redTeam: null, rosterLedger: [] };
  assert.throws(
    () => swapPlayersBetweenTeams({
      presets: worldbookPresets, saved, stage, timelineStages,
      currentDate: '2017-03-05', teamAId: edg.preset_id, teamBId: rng.preset_id, role: 'Mid',
    }),
    /不在 LPL 官方转会期内/,
  );

  // 日历渲染 2019 年 5 月应明确标出转会期样式、图例与开放横幅
  const s9Msi = timelineStages.find((s) => s.id === 'S9_MSI');
  const tab = new CalendarTab({ timelineStages, worldbookPresets, history: tournamentHistory });
  const html = tab.render(s9Msi, buildStageChampionPool(championsDict, s9Msi), {}, '2019-05-10');
  assert.match(html, /is-transfer/);
  assert.match(html, /官方转会期开放中：2019 春季转会期/);
  assert.match(html, /2019-04-22 至 2019-05-23/);
});

test('v3 季后赛与 MSI 真实赛程接入抽签替换：淘汰赛全量落日历，抽签替换后日历/赛前指令/BP 实时联动', async () => {
  await withMockDom(async () => {
    const schedule = loadJson('../data/lpl_schedule.json');
    assert.ok(schedule.length >= 72, '赛程至少覆盖 72 场季后赛/国际赛焦点场次（现已补全常规赛）');
    assert.ok(schedule.some((m) => m.category === 'LPL_REG'), '应包含 LPL 常规赛赛程');
    // 赛程补全小组赛后，这里只统计 BO5 淘汰赛：世界赛 7 场 × 4 届、MSI 3 场 × 4 届。
    const knockout = (category) => schedule.filter((m) => m.category === category && m.format === 'BO5');
    assert.equal(knockout('WORLDS').length, 28);
    assert.equal(knockout('MSI').length, 12);

    // 验证 S8 MSI 半决赛默认是 2018-05-18 RNG vs FNC，接入抽签替换（如小组第一改挑第 3 名 KZ）后实时更新
    const rawMsi = schedule.find((m) => m.id === 'MSI_2018_SF1');
    assert.equal(rawMsi.blue, 'RNG');
    assert.equal(rawMsi.red, 'FNC');

    const overrides = { 'S8_MSI:MSI_SF1': { blue: 'RNG', red: 'KZ' } };
    const replaced = resolveScheduledMatch(rawMsi, overrides);
    assert.equal(replaced.replacedByDraw, true);
    assert.equal(replaced.blue, 'RNG');
    assert.equal(replaced.red, 'KZ');
    assert.equal(replaced.origRed, 'FNC');

    const s8Msi = timelineStages.find((s) => s.id === 'S8_MSI');
    const tab = new CalendarTab({ timelineStages, worldbookPresets, history: tournamentHistory, lplSchedule: schedule });
    const html = tab.render(s8Msi, buildStageChampionPool(championsDict, s8Msi), {}, '2018-05-18', overrides);
    assert.match(html, /🎲 抽签已替换/);
    assert.match(html, /↩ 恢复历史对阵/);
    assert.doesNotMatch(html, /[🟦🟥]/u);
    assert.match(html, /data-match-side="RED"[\s\S]*?<strong>KZ<\/strong>/);

    // 点击替换后的场次直接进 BP 应加载 RNG vs KZ
    const shell = new AppShell({ championsDict, timelineStages, worldbookPresets, lplSchedule: schedule, mountRoot: document.body });
    shell.config.controllers = { BLUE: 'HUMAN', RED: 'LOCAL_SMART' };
    shell.changeCalendarPairs('S8_MSI', { MSI_SF1: overrides['S8_MSI:MSI_SF1'] });
    shell.openPreMatch(shell.calendarMatch(rawMsi.id));
    assert.equal(shell.preMatch.blueTeam.team_tag, 'RNG');
    assert.equal(shell.preMatch.redTeam.team_tag, 'KZ');
    shell.startPreMatchBP();
    assert.equal(shell.pure.board.blueTeam.team_tag, 'RNG');
    assert.equal(shell.pure.board.redTeam.team_tag, 'KZ');
    shell.pure.close();

    // 验证 S8 世界赛八强抽签结果可实时替换 2018-10-20 WORLDS_QF1（原 KT vs iG → 替换为 RNG vs iG）
    const rawWorlds = schedule.find((m) => m.id === 'WORLDS_2018_QF1');
    assert.equal(rawWorlds.blue, 'KT');
    assert.equal(rawWorlds.red, 'iG');
    const worldsOverrides = { 'S8_WORLDS:WORLDS_QF1': { blue: 'RNG', red: 'iG' } };
    const replacedWorlds = resolveScheduledMatch(rawWorlds, worldsOverrides);
    assert.equal(replacedWorlds.replacedByDraw, true);
    assert.equal(replacedWorlds.blue, 'RNG');
    assert.equal(replacedWorlds.red, 'iG');
    const s8Worlds = timelineStages.find((s) => s.id === 'S8_WORLDS');
    const worldsTab = new CalendarTab({ timelineStages, worldbookPresets, history: tournamentHistory, lplSchedule: schedule });
    const wHtml = worldsTab.render(s8Worlds, buildStageChampionPool(championsDict, s8Worlds), {}, '2018-10-20', worldsOverrides);
    assert.match(wHtml, /🏆 世界赛/);
    assert.match(wHtml, /🎲 抽签已替换/);
    assert.doesNotMatch(wHtml, /[🟦🟥]/u);
    assert.match(wHtml, /data-match-side="BLUE"[\s\S]*?<strong>RNG<\/strong>/);
  });
});

test('v3 全赛区战队完善与日历精确改名对应：国际/外卡 100% 覆盖且按日历精确日期切换改名', () => {
  // 1. 验证 tournament_history.json 中全部 MSI、世界赛正赛与入围赛战队均已 100% 覆盖
  const extractTag = (entry) => {
    const s = typeof entry === 'string' ? entry : entry.teamId;
    return s.includes(':') ? s.split(':')[1] : s;
  };
  for (const [season, data] of Object.entries(tournamentHistory.msi || {})) {
    const stage = timelineStages.find((s) => s.id === `${season}_MSI`);
    for (const entry of data.standings || []) {
      const tag = extractTag(entry);
      assert.ok(
        worldbookPresets.some((p) => p.team_tag.toLowerCase() === tag.toLowerCase() && isPresetAvailable(p, stage)),
        `MSI 缺少预设: ${stage.id}:${tag}`,
      );
    }
  }
  for (const [season, data] of Object.entries(tournamentHistory.worlds || {})) {
    const stage = timelineStages.find((s) => s.id === `${season}_WORLDS`);
    for (const pool of [...(data.main || []), ...(data.playIn || [])]) {
      for (const entry of pool) {
        const tag = extractTag(entry);
        assert.ok(
          worldbookPresets.some((p) => p.team_tag.toLowerCase() === tag.toLowerCase() && isPresetAvailable(p, stage)),
          `Worlds 缺少预设: ${stage.id}:${tag}`,
        );
      }
    }
  }

  // 2. 验证日历精确日期切换改名：TOP→TES (2019-05-15)、SS→LNG (2019-05-21)、KSV→GEN (2018-05-03)
  const s9Msi = timelineStages.find((s) => s.id === 'S9_MSI');
  const top = worldbookPresets.find((p) => p.preset_id === 'S9_TOP');
  const tes = worldbookPresets.find((p) => p.preset_id === 'S9_TES');
  const ss = worldbookPresets.find((p) => p.preset_id === 'S9_SS');
  const lng = worldbookPresets.find((p) => p.preset_id === 'S9_LNG');
  assert.equal(isPresetAvailable(top, s9Msi, '2019-05-14'), true);
  assert.equal(isPresetAvailable(tes, s9Msi, '2019-05-14'), false);
  assert.equal(isPresetAvailable(top, s9Msi, '2019-05-15'), false);
  assert.equal(isPresetAvailable(tes, s9Msi, '2019-05-15'), true);
  assert.equal(isPresetAvailable(ss, s9Msi, '2019-05-20'), true);
  assert.equal(isPresetAvailable(lng, s9Msi, '2019-05-20'), false);
  assert.equal(isPresetAvailable(ss, s9Msi, '2019-05-21'), false);
  assert.equal(isPresetAvailable(lng, s9Msi, '2019-05-21'), true);

  const s8Msi = timelineStages.find((s) => s.id === 'S8_MSI');
  const ksv = worldbookPresets.find((p) => p.preset_id === 'S8_KSV');
  const gen = worldbookPresets.find((p) => p.preset_id === 'S8_GEN');
  assert.equal(isPresetAvailable(ksv, s8Msi, '2018-05-02'), true);
  assert.equal(isPresetAvailable(gen, s8Msi, '2018-05-02'), false);
  assert.equal(isPresetAvailable(ksv, s8Msi, '2018-05-03'), false);
  assert.equal(isPresetAvailable(gen, s8Msi, '2018-05-03'), true);
});

// v3.3：日历日期是唯一时间来源，LPL 档案的 active_from/active_to 必须在总控里生效，
// 且改名当天不允许新旧两支同时可选。
test('v3.3 日历总控按档案存续窗口过滤 LPL：改名当天新旧不同框，跨日自动切换', async () => {
  const { createCalendarMaster } = await import('../engine/calendar_master.js');
  const config = loadJson('../data/calendar_config.json');
  const master = createCalendarMaster(timelineStages, worldbookPresets, config, championsDict);
  const lplTags = (date) => master.resolve(date).profiles(true).filter((p) => p.region === 'LPL').map((p) => p.preset_id);
  assert.ok(lplTags('2019-05-14').includes('S9_TOP'));
  assert.ok(!lplTags('2019-05-14').includes('S9_TES'));
  assert.ok(lplTags('2019-05-15').includes('S9_TES'));
  assert.ok(!lplTags('2019-05-15').includes('S9_TOP'));
  assert.ok(lplTags('2019-05-20').includes('S9_SS'));
  assert.ok(!lplTags('2019-05-20').includes('S9_LNG'));
  assert.ok(lplTags('2019-05-21').includes('S9_LNG'));
  assert.equal(new Set(lplTags('2019-03-01')).size, lplTags('2019-03-01').length, '同一天不应出现重复档案');
});

test('v3 拳头官方外援规定（2-Import Rule）与战队页默认全部展示：全库零违规、严禁3外援登场、Doinb 2019-12-11 转本土', () => {
  // 1. 全库 194 支预设均须合规（单场首发外援 <= 2）
  for (const preset of worldbookPresets) {
    const check = evaluateImportRule(preset, preset.active_to);
    assert.equal(check.valid, true, `${preset.preset_id} 外援超限: ${check.importCount}`);
  }

  // 2. Doinb 本土化日期节点精确校验：2019-12-10 仍占外援位（FPX 2/2），2019-12-11 起转为 LPL 本土（FPX 1/2）
  const fpx = worldbookPresets.find((p) => p.preset_id === 'S9_FPX');
  assert.equal(evaluateImportRule(fpx, '2019-12-10').importCount, 2);
  assert.equal(evaluateImportRule(fpx, '2019-12-11').importCount, 1);

  // 2b. 中国港澳台（LMS）选手在 LPL 不占用外援名额（如 S8 RNG 的 Karsa、S9 SN 的 Maple/SwordArt）
  const s8Rng = worldbookPresets.find((p) => p.preset_id === 'S8_RNG');
  assert.equal(evaluateImportRule(s8Rng, '2018-05-20').importCount, 0);
  const s9Sn = worldbookPresets.find((p) => p.preset_id === 'S9_SN_SPRING' || p.preset_id === 'S9_SN');
  if (s9Sn) assert.equal(evaluateImportRule(s9Sn, '2019-06-15').importCount, 0);

  // 3. 替补换人严格校验同位置限制与一换一外援顶替：iG 已有 TheShy+Rookie 双韩援，韩援打野替补不能换本土打野 Ning，Duke(Top)只能同位置换 TheShy
  const ig = normalizeTeamProfile(worldbookPresets.find((p) => p.preset_id === 'S8_IG_WORLDS' || p.preset_id === 'S8_IG'));
  const dukeIdx = ig.bench.length;
  ig.bench.push({ ign: 'Duke', role: 'Top', ovr: 86, residency: 'LCK', signatures: ['Gnar', 'Ornn'] });
  const haruIdx = ig.bench.length;
  ig.bench.push({ ign: 'Haru', role: 'Jungle', ovr: 86, residency: 'LCK', signatures: ['LeeSin'] });
  assert.throws(() => swapBenchWithStarter(ig, dukeIdx, 'Jungle', '2018-10-20'), /同位置限制/);
  assert.throws(() => swapBenchWithStarter(ig, haruIdx, 'Jungle', '2018-10-20'), /违反拳头官方外援规定/);
  const okSwap = swapBenchWithStarter(ig, dukeIdx, 'Top', '2018-10-20');
  assert.equal(okSwap.team.players.Top.ign, 'Duke');
  assert.equal(evaluateImportRule(okSwap.team, '2018-10-20').importCount, 2);

  // 4. 战队页默认显示全部赛区（含 LPL、LCK、外卡赛区）
  const s7Worlds = timelineStages.find((s) => s.id === 'S7_WORLDS');
  const teamsTab = new TeamsTab();
  assert.equal(teamsTab.region, 'ALL');
  const html = teamsTab.render({
    stage: s7Worlds,
    stagePool: buildStageChampionPool(championsDict, s7Worlds),
    saved: { currentDate: '2017-10-20', showCrossEraPresets: false, teamOverrides: {}, blueTeam: null, redTeam: null, rosterLedger: [] },
    presets: worldbookPresets,
  });
  assert.match(html, /LPL · 中国大陆/);
  assert.match(html, /LCK · 韩国/);
  assert.match(html, /其他外卡赛区/);
  assert.match(html, /外援 \d\/2/);
});

test('v3.4 外援规则接入大厅：设置页拦下 3 外援首发，合规阵容可正常启动', async () => {
  const { launchIssues } = await import('../ui/tab_settings_launch.js');
  const stage = timelineStages.find((s) => s.id === 'S9_WORLDS');
  const base = {
    currentDate: '2019-10-20', showCrossEraPresets: true, enableChannelB: false,
    controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
    apiChannels: { A: { baseUrl: '', apiKey: '', model: '', temperature: 0 }, B: { baseUrl: '', apiKey: '', model: '', temperature: 0 } },
  };
  const fpx = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S9_FPX'));
  const illegal = structuredClone(fpx);
  illegal.team_name = '违规三外援';
  illegal.players.Jungle = { ign: 'Canyon', role: 'Jungle', ovr: 94, residency: 'LCK', signatures: ['LeeSin'] };
  const issues = launchIssues({ ...base, blueTeam: illegal, redTeam: fpx }, stage, worldbookPresets, false, () => []);
  assert.match(issues.join(' '), /违反拳头外援规则/);
  const clean = launchIssues({ ...base, blueTeam: fpx, redTeam: structuredClone(worldbookPresets.find((p) => p.preset_id === 'S9_RNG')) }, stage, worldbookPresets, false, () => []);
  assert.deepEqual(clean, []);
});

test('v3.5.1 审计修复：转会窗全量 LPL 队伍可见、跨赛段延续交易生效且原子校验外援、resident_region 生效、跨年窗口与翻月修复', async () => {
  const { createCalendarMaster } = await import('../engine/calendar_master.js');
  const { TRANSFER_WINDOWS, getEffectiveResidency, swapPlayersBetweenTeams } = await import('../engine/roster_manager.js');
  const { launchIssues } = await import('../ui/tab_settings_launch.js');
  const config = loadJson('../data/calendar_config.json');
  const schedule = loadJson('../data/lpl_schedule.json');
  const master = createCalendarMaster(timelineStages, worldbookPresets, config, championsDict);

  // H1：全部 8 个官方转会窗口首末日均保留完整 LPL 战队（S8 14队、S9 16队，不再掉到 2~6 队）
  for (const w of TRANSFER_WINDOWS) {
    const startCount = master.resolve(w.start).profiles(false).filter((p) => p.region === 'LPL').length;
    const endCount = master.resolve(w.end).profiles(false).filter((p) => p.region === 'LPL').length;
    const minExpected = w.season === 'S9' ? 16 : w.season === 'S8' ? 14 : 10;
    assert.ok(startCount >= minExpected, `${w.id} 首日仅 ${startCount} 支 LPL 队`);
    assert.ok(endCount >= minExpected, `${w.id} 末日仅 ${endCount} 支 LPL 队`);
  }

  // H3：resident_since 严格绑定 resident_region，跨赛区后不误判为目标赛区本土
  const fpx = worldbookPresets.find((p) => p.preset_id === 'S9_FPX');
  const tl = worldbookPresets.find((p) => p.preset_id === 'S9_TL');
  assert.equal(getEffectiveResidency(fpx.players.Mid, 'LPL', '2019-12-11'), 'LPL');
  assert.equal(getEffectiveResidency(fpx.players.Mid, 'NA', '2019-12-15'), 'LPL');
  assert.equal(getEffectiveResidency(tl.players.Top, 'NA', '2019-06-01'), 'NA');
  assert.equal(getEffectiveResidency(tl.players.Top, 'LPL', '2019-06-01'), 'NA');

  // M3：跨年改名窗口 S7_LZ (2017-06-08 ~ 2018-01-07) 在 2018-01-05 正常可选，1 月 8 日切换至 S8_KZ
  const s7Lz = worldbookPresets.find((p) => p.preset_id === 'S7_LZ');
  const s8Kz = worldbookPresets.find((p) => p.preset_id === 'S8_KZ');
  assert.equal(master.resolve('2018-01-05').available(s7Lz, false), true);
  assert.equal(master.resolve('2018-01-05').available(s8Kz, false), false);
  assert.equal(master.resolve('2018-01-08').available(s7Lz, false), false);
  assert.equal(master.resolve('2018-01-08').available(s8Kz, false), true);

  // M2：跨赛段延续交易对下游赛段档案原子校验外援上限，禁止在后续赛段生成 3 外援违规阵容
  const savedM2 = { teamOverrides: {}, rosterLedger: [] };
  const mockA1 = structuredClone(fpx);
  mockA1.preset_id = 'M2_A_SPRING'; mockA1.team_tag = 'M2A'; mockA1.season = 'S9'; mockA1.stage_ids = ['S9_SPRING_REG', 'S9_MSI'];
  mockA1.active_from = '2019-01-14'; mockA1.active_to = '2019-05-31';
  mockA1.players.Top = { ign: 'LocalTop', role: 'Top', ovr: 85, residency: 'LPL', signatures: [] };
  mockA1.players.Mid = { ign: 'LocalMid', role: 'Mid', ovr: 85, residency: 'LPL', signatures: [] };
  const mockA2 = structuredClone(fpx);
  mockA2.preset_id = 'M2_A_SUMMER'; mockA2.team_tag = 'M2A'; mockA2.season = 'S9'; mockA2.stage_ids = ['S9_SUMMER_REG', 'S9_WORLDS'];
  mockA2.active_from = '2019-06-01'; mockA2.active_to = '2019-12-31';
  const mockB1 = structuredClone(fpx);
  mockB1.preset_id = 'M2_B_SPRING'; mockB1.team_tag = 'M2B'; mockB1.season = 'S9'; mockB1.stage_ids = ['S9_SPRING_REG', 'S9_MSI'];
  mockB1.active_from = '2019-01-14'; mockB1.active_to = '2019-05-31';
  mockB1.players.Jungle = { ign: 'ImportJg', role: 'Jungle', ovr: 88, residency: 'LCK', signatures: [] };
  mockB1.players.Top = { ign: 'LocalBTop', role: 'Top', ovr: 84, residency: 'LPL', signatures: [] };
  mockB1.players.Mid = { ign: 'LocalBMid', role: 'Mid', ovr: 84, residency: 'LPL', signatures: [] };
  assert.throws(() => swapPlayersBetweenTeams({
    presets: [mockA1, mockA2, mockB1], saved: savedM2, stage: timelineStages.find((s) => s.id === 'S9_MSI'),
    timelineStages, currentDate: '2019-05-01', teamAId: 'M2_A_SPRING', teamBId: 'M2_B_SPRING', role: 'Jungle', propagateSeason: true,
  }), /违反拳头官方外援规定/);
  assert.deepEqual(savedM2.teamOverrides, {}, '后续赛段校验失败时必须原子回滚，不得写入春季覆写');

  const makeClickable = (dataset = {}) => {
    const listeners = {};
    return { dataset, listeners, addEventListener(type, fn) { listeners[type] = fn; } };
  };

  // H2 + M1 + M4 + L1：通过 TeamsTab / CalendarTab / AppShell 集成验证
  await withMockDom(async () => {
    const shell = new AppShell({ championsDict, timelineStages, worldbookPresets, calendarData: config, lplSchedule: schedule, mountRoot: document.body });

    // H2：TeamsTab 接收 allPresets 时，在 2018 春季转会期交换 S8_RW_SPRING 与 S8_RNG_SPRING 上单会同步延续到 S8_RW_SUMMER
    shell.setDate('2018-05-01');
    const tradeBtn = makeClickable();
    const mockRoot = {
      querySelector: (sel) => (sel === '[data-trade-exec]' ? tradeBtn : null),
      querySelectorAll: () => [],
    };
    shell.tabs.teams.tradeTeamA = 'S8_RW_SPRING';
    shell.tabs.teams.tradeTeamB = 'S8_RNG_SPRING';
    shell.tabs.teams.tradeRole = 'Top';
    shell.tabs.teams.propagateSeason = true;
    shell.tabs.teams.bind(mockRoot, {
      saved: shell.config, stage: shell.stage, timeline: timelineStages,
      presets: shell.profiles, allPresets: worldbookPresets, champions: championsDict,
      setDate: (d, s) => shell.setDate(d, s), refresh: () => {}, notify: () => {}, persist: () => {}, setTeam: () => {},
    });
    tradeBtn.listeners.click();
    assert.ok(shell.config.teamOverrides.S8_RW_SPRING, '春季档案应已覆写');
    assert.ok(shell.config.teamOverrides.S8_RW_SUMMER, '夏季档案应通过 allPresets 同步延续覆写');
    assert.equal(shell.config.teamOverrides.S8_RW_SUMMER.players.Top.ign, shell.config.teamOverrides.S8_RW_SPRING.players.Top.ign);

    // M1：编辑 S9_FPX 将中单 Doinb 替换为另一名韩援时，不得继承 Doinb 的 resident_since / resident_region
    const prevFormData = globalThis.FormData;
    const formMap = new Map([
      ['tag', 'FPX'], ['name', 'FunPlus Phoenix'], ['coach', 'WarHorse'], ['worldbook', fpx.worldbook_entry],
      ['Top-ign', 'GimGoon'], ['Top-ovr', '88'], ['Top-residency', 'LCK'], ['Top-signatures', ''],
      ['Jungle-ign', 'Tian'], ['Jungle-ovr', '92'], ['Jungle-residency', 'LPL'], ['Jungle-signatures', ''],
      ['Mid-ign', 'Chovy'], ['Mid-ovr', '93'], ['Mid-residency', 'LCK'], ['Mid-signatures', ''],
      ['ADC-ign', 'Lwx'], ['ADC-ovr', '89'], ['ADC-residency', 'LPL'], ['ADC-signatures', ''],
      ['Support-ign', 'Crisp'], ['Support-ovr', '91'], ['Support-residency', 'LPL'], ['Support-signatures', ''],
    ]);
    globalThis.FormData = class { get(k) { return formMap.get(k) ?? ''; } };
    try {
      shell.setDate('2019-10-20');
      const formEl = makeClickable({ teamForm: 'S9_FPX' });
      const formRoot = {
        querySelector: (sel) => (sel === '[data-team-form]' ? formEl : null),
        querySelectorAll: () => [],
      };
      shell.tabs.teams.editSide = null;
      shell.tabs.teams.bind(formRoot, {
        saved: shell.config, stage: shell.stage, timeline: timelineStages,
        presets: shell.profiles, allPresets: worldbookPresets, champions: championsDict,
        setDate: (d, s) => shell.setDate(d, s), refresh: () => {}, notify: () => {}, persist: () => {}, setTeam: () => {},
      });
      formEl.onsubmit({ preventDefault() {}, submitter: { value: 'SAVE' } });
      const editedFpx = shell.config.teamOverrides.S9_FPX;
      assert.equal(editedFpx.players.Mid.ign, 'Chovy');
      assert.equal(editedFpx.players.Mid.resident_since, undefined);
      assert.equal(editedFpx.players.Mid.resident_region, undefined);
      assert.equal(getEffectiveResidency(editedFpx.players.Mid, 'LPL', '2019-12-15'), 'LCK');
    } finally {
      globalThis.FormData = prevFormData;
    }

    // M4：2016 年 5 月点击下个月应顺利进入 2016-06-01，不再被 S6_SUMMER_REG (2016-05-26) 弹回 5 月
    shell.setDate('2016-05-15');
    shell.tabs.calendar.renderedStage = shell.stage;
    const nextMonthBtn = makeClickable({ calMonthNav: 'next' });
    const calRoot = {
      querySelector: () => null,
      querySelectorAll: (sel) => (sel === '[data-cal-month-nav]' ? [nextMonthBtn] : []),
    };
    shell.tabs.calendar.bind(calRoot, {
      onStage: (id) => shell.setStage(id),
      onDate: (d, s) => shell.setDate(d, s),
      onRefresh: () => {},
    });
    nextMonthBtn.listeners.click();
    assert.equal(shell.config.currentDate, '2016-06-01');
    assert.equal(shell.tabs.calendar.viewMonth, 6);

    // L1：openPreMatch 匹配失败时不得污染 this.selection
    const beforeDate = shell.selection.currentDate;
    shell.openPreMatch({ id: 'BAD', date: '2019-10-15', blue: 'NON_EXISTENT_A', red: 'NON_EXISTENT_B', round: 'Test', format: 'BO3' });
    assert.equal(shell.selection.currentDate, beforeDate);
  });

  // L2：launchIssues 拒绝带内嵌凭据的 Base URL
  const stage = timelineStages.find((s) => s.id === 'S9_WORLDS');
  const rng = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S9_RNG'));
  const urlIssues = launchIssues({
    currentDate: '2019-10-20', showCrossEraPresets: true, enableChannelB: false,
    blueTeam: structuredClone(fpx), redTeam: rng,
    controllers: { BLUE: 'OPENAI_A', RED: 'LOCAL_SMART' },
    apiChannels: { A: { baseUrl: 'https://user:pass@api.example.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini', temperature: 0.6 }, B: { baseUrl: '', apiKey: '', model: '', temperature: 0 } },
  }, stage, worldbookPresets, false, () => []);
  assert.match(urlIssues.join(' '), /不含内嵌凭据/);
});


test('v3.6.0 LPL 春夏总积分榜随时间变动、四届真实冒泡赛入日历可改写、MSI 默认春冠、季后赛按真实积分联动', async () => {
  const { buildLplSeasonPointsStandings, derivePlayoffFinalRanks, classifyLPLPlayoffBracket } = await import('../engine/tournament_draw_scripts.js');
  const { createCalendarMaster } = await import('../engine/calendar_master.js');
  const config = loadJson('../data/calendar_config.json');
  const schedule = loadJson('../data/lpl_schedule.json');
  const master = createCalendarMaster(timelineStages, worldbookPresets, config, championsDict);

  // 1. 全部 72 场赛程（含 S6 3场 + S7 2场 + S8 2场 + S9 2场共 9 场冒泡赛）均在当日命中有效战队档案
  const regional = schedule.filter((m) => m.category === 'LPL_REGIONAL');
  assert.equal(regional.length, 9);
  for (const m of schedule) {
    const resolved = master.resolve(m.date);
    const profiles = resolved.profiles(false);
    const hasB = profiles.some((p) => p.team_tag.toLowerCase() === m.blue.toLowerCase());
    const hasR = profiles.some((p) => p.team_tag.toLowerCase() === m.red.toLowerCase());
    assert.ok(hasB && hasR, `赛程 ${m.id} (${m.date}) 缺少当日档案: ${m.blue} vs ${m.red}`);
  }

  // 2. 总积分榜随日历时间自动变动（S8 示例：春决前 -> 春决后 -> 夏决后）
  const s8Places = tournamentHistory.lplPlaces.S8;
  const preSpring = buildLplSeasonPointsStandings('S8', s8Places.spring, s8Places.summer, { currentDate: '2018-03-15' });
  assert.equal(preSpring.phase, 'PRE_SPRING_FINAL');
  assert.equal(preSpring.rows.length, 0);

  const postSpring = buildLplSeasonPointsStandings('S8', s8Places.spring, s8Places.summer, { currentDate: '2018-05-15' });
  assert.equal(postSpring.phase, 'POST_SPRING');
  assert.equal(postSpring.springChampion, 'RNG');
  assert.equal(postSpring.rows[0].teamId, 'RNG');
  assert.equal(postSpring.rows[0].springPoints, 90);

  const postSummer = buildLplSeasonPointsStandings('S8', s8Places.spring, s8Places.summer, { currentDate: '2018-09-15' });
  assert.equal(postSummer.phase, 'POST_SUMMER');
  assert.equal(postSummer.seed1.teamId, 'RNG');
  assert.equal(postSummer.seed2.teamId, 'iG');
  assert.equal(postSummer.seed2.points.totalPoints, 120);
  assert.deepEqual(postSummer.gauntletContenders.map((x) => x.teamId), ['RW', 'EDG', 'JDG']);

  // 3. 日历渲染：总积分榜、MSI 默认春冠联动、冒泡赛标红且可被抽签/积分覆写替换
  const tab = new CalendarTab({ timelineStages, worldbookPresets, history: tournamentHistory, lplSchedule: schedule });
  const s8Msi = timelineStages.find((s) => s.id === 'S8_MSI');
  const msiDefaultHtml = tab.render(s8Msi, buildStageChampionPool(championsDict, s8Msi), {}, '2018-05-18');
  assert.match(msiDefaultHtml, /LPL 全年世界赛总积分榜/);
  assert.match(msiDefaultHtml, /春季赛冠军 RNG/);
  assert.match(msiDefaultHtml, /LPL:RNG/);

  // 更改 S8 春季赛冠军为 EDG 后，MSI 默认 LPL 参赛队自动切为 EDG
  tab.setSeasonPlaces('S8', 'spring', { ...s8Places.spring, EDG: 1, RNG: 2 });
  const msiChangedHtml = tab.render(s8Msi, buildStageChampionPool(championsDict, s8Msi), {}, '2018-05-18');
  assert.match(msiChangedHtml, /春季赛冠军 EDG/);
  assert.match(msiChangedHtml, /LPL:EDG/);

  // 4. 季后赛按真实积分自动展开（S6-S8 AB/东西部前4、S9 前8），选择胜者可反推最终名次并联动冒泡赛日历
  const s9Bracket = classifyLPLPlayoffBracket('S9', tournamentHistory.lpl.S9_SUMMER_REG, { split: 'summer' });
  const derived = derivePlayoffFinalRanks(s9Bracket, {
    PO_R1_UPPER: 'EDG', PO_QF_UPPER: 'BLG', PO_SF_UPPER: 'FPX',
    PO_R1_LOWER: 'iG', PO_QF_LOWER: 'RNG', PO_SF_LOWER: 'RNG',
    PO_3RD: 'TES', PO_FINAL: 'RNG',
  }, tournamentHistory.lplPlaces.S9.summer);
  assert.equal(derived.RNG, 1);
  assert.equal(derived.FPX, 2);

  // S9 冒泡赛在日历 2019-09-07 渲染且支持通过 drawOverrides 实时替换为改写后的战队
  const s9SummerPo = timelineStages.find((s) => s.id === 'S9_SUMMER_PO');
  const regHtml = tab.render(s9SummerPo, buildStageChampionPool(championsDict, s9SummerPo), {}, '2019-09-07', {
    'S9_SUMMER_PO:REG_R1': { blue: 'BLG', red: 'EDG' },
  });
  assert.match(regHtml, /🔥 冒泡赛/);
  assert.match(regHtml, /🎲 抽签已替换/);
  assert.doesNotMatch(regHtml, /[🟦🟥]/u);
  assert.match(regHtml, /data-match-side="BLUE"[\s\S]*?<strong>BLG<\/strong>/);
  assert.match(regHtml, /data-match-side="RED"[\s\S]*?<strong>EDG<\/strong>/);
});

test('v3.7.0 BO赛制抛硬币选边、败者选边连打至决胜、日历跳过按历史结算与非历史手动结算', async () => {
  const { createSeriesState, tossCoin, chooseSideForGame, recordGameResult } = await import('../engine/series_manager.js');
  const config = loadJson('../data/calendar_config.json');
  const schedule = loadJson('../data/lpl_schedule.json');

  // 1. 全部 72 场赛程均有合法 historicalResult
  for (const m of schedule) {
    assert.ok(m.historicalResult?.winner && m.historicalResult?.score, `${m.id} 缺少 historicalResult`);
    assert.ok([m.blue, m.red].includes(m.historicalResult.winner), `${m.id} 历史胜者不在对阵双方中`);
  }

  // 2. BO3 完整状态机：抛硬币 -> 第1局选边(选红方同步换控制器与视角) -> 第1局结算 -> 第2局败者选边 -> 第2局结算达成2:0完赛
  const rngTeam = worldbookPresets.find((p) => p.preset_id === 'S8_RNG');
  const igTeam = worldbookPresets.find((p) => p.preset_id === 'S8_IG');
  const series = createSeriesState({
    matchId: 'TEST_BO3',
    format: 'BO3',
    teamA: rngTeam,
    teamB: igTeam,
    controllerA: 'HUMAN',
    controllerB: 'LOCAL_SMART',
    povTeamKey: 'A',
  });
  assert.equal(series.phase, 'COIN_TOSS');
  assert.equal(series.winsRequired, 2);

  // 抛硬币由 A (RNG) 胜出，A 选择 RED（红色方）
  const toss = tossCoin(series, () => 0.2);
  assert.equal(toss.coinWinner, 'A');
  assert.equal(series.phase, 'SIDE_SELECT');
  const g1 = chooseSideForGame(series, 'RED');
  assert.equal(g1.blueTeam.team_tag, 'iG');
  assert.equal(g1.redTeam.team_tag, 'RNG');
  assert.equal(g1.controllers.RED, 'HUMAN');
  assert.equal(g1.controllers.BLUE, 'LOCAL_SMART');
  assert.equal(g1.povSide, 'RED');

  // 第1局红方 RNG 胜（1:0），未完赛 -> 第2局由败方 iG (B) 选边
  const r1 = recordGameResult(series, 'RED');
  assert.equal(r1.finished, false);
  assert.equal(series.currentGame, 2);
  assert.equal(series.phase, 'SIDE_SELECT');
  assert.equal(series.sideSelector, 'B');
  assert.equal(series.sideSelectReason, 'LOSER_CHOICE');

  // 第2局败方 iG 选蓝色方，若红方 RNG 再胜 -> 2:0 完赛
  const g2 = chooseSideForGame(series, 'BLUE');
  assert.equal(g2.blueTeam.team_tag, 'iG');
  const r2 = recordGameResult(series, 'RED');
  assert.equal(r2.finished, true);
  assert.equal(series.phase, 'SERIES_COMPLETE');
  assert.equal(series.winnerTag, 'RNG');
  assert.equal(series.finalScore, '2:0');

  // 3. AppShell + PureBPStage 集成：从日历进 BO5 赛前抛硬币选边，以及日历跳过（历史自动结算 vs 抽签替换手动结算）
  await withMockDom(async () => {
    const shell = new AppShell({ championsDict, timelineStages, worldbookPresets, calendarData: config, lplSchedule: schedule, tournamentHistory, mountRoot: document.body });
    shell.config.controllers = { BLUE: 'HUMAN', RED: 'LOCAL_SMART' };

    // 3a. 真实历史场次跳过：S8 夏决 RNG vs iG -> 自动按历史 RNG 3:2 结算并写入对阵树胜者
    const s8Final = schedule.find((m) => m.id === 'LPL_2018_SU_FINAL');
    const histRes = shell.skipMatch(resolveScheduledMatch(s8Final, {}));
    assert.equal(histRes.winner, 'RNG');
    assert.equal(histRes.score, '3:2');
    assert.equal(histRes.source, 'HISTORICAL_SKIP');
    assert.equal(shell.config.matchResults.LPL_2018_SU_FINAL.winner, 'RNG');
    assert.equal(shell.tabs.calendar.getDraft({ id: 'S8_SUMMER_PO' }).winners.PO_FINAL, 'RNG');

    // 3b. 非历史场次（抽签替换为 RNG vs KZ 的 MSI_2018_SF1）：不自动按历史结算，需手动选胜负
    const rawMsi = schedule.find((m) => m.id === 'MSI_2018_SF1');
    const msiOverride = { 'S8_MSI:MSI_SF1': { blue: 'RNG', red: 'KZ' } };
    shell.changeCalendarPairs('S8_MSI', { MSI_SF1: msiOverride['S8_MSI:MSI_SF1'] });
    const replacedMsi = shell.calendarMatch(rawMsi.id);
    assert.equal(shell.skipMatch(replacedMsi, null), null, '非历史对阵不得静默按历史结算');
    const manualRes = shell.skipMatch(replacedMsi, { winner: 'KZ', score: '3:1' });
    assert.equal(manualRes.winner, 'KZ');
    assert.equal(manualRes.score, '3:1');
    assert.equal(manualRes.source, 'MANUAL_SKIP');
    assert.equal(shell.config.matchResults.MSI_2018_SF1.winner, 'KZ');

    // 3c. 日历渲染正确显示跳过按钮与已结算标签
    const s8MsiStage = timelineStages.find((s) => s.id === 'S8_MSI');
    const tab = new CalendarTab({ timelineStages, worldbookPresets, history: tournamentHistory, lplSchedule: schedule });
    const htmlSettled = tab.render(s8MsiStage, buildStageChampionPool(championsDict, s8MsiStage), {}, '2018-05-18', msiOverride, shell.config.matchResults);
    assert.match(htmlSettled, /已结算：<b>KZ<\/b> 胜/);
    assert.match(htmlSettled, /重置赛果/);
    const htmlHistSkip = tab.render(s8MsiStage, buildStageChampionPool(championsDict, s8MsiStage), {}, '2018-05-19', {}, {});
    assert.match(htmlHistSkip, /确认历史（KZ 3:1）/);
    const htmlManualSkip = tab.render(s8MsiStage, buildStageChampionPool(championsDict, s8MsiStage), {}, '2018-05-18', { 'S8_MSI:MSI_SF1': { blue: 'RNG', red: 'KZ' } }, {});
    assert.match(htmlManualSkip, /自定义胜负/);
    assert.doesNotMatch(htmlManualSkip, /确认历史（/, '抽签替换后的非历史对阵不得提供按历史确认');

    // 3d. 显式重置已确认的历史赛果，再从赛前弹窗进入 BO5 抛硬币和选边。
    shell.resetMatchResult(s8Final.id);
    shell.openPreMatch(resolveScheduledMatch(s8Final, {}));
    shell.startPreMatchBP();
    assert.equal(shell.pure.series.format, 'BO5');
    assert.equal(shell.pure.series.phase, 'COIN_TOSS');
    shell.pure.runSeriesCoinToss(() => 0.1);
    assert.equal(shell.pure.series.phase, 'SIDE_SELECT');
    shell.pure.confirmSeriesSide('BLUE');
    assert.equal(shell.pure.series.phase, 'IN_GAME');
    shell.pure.close();
  });
});

test('v3.7.1 AI 选边实测：LOCAL_SMART 败者切红方、OPENAI_A / SILLYTAVERN 线上选边与异常回退均正常工作', async () => {
  const { computeSmartSideChoice, requestAICoachSideChoice } = await import('../engine/ai_coach_client.js');
  const stage = timelineStages.find((s) => s.id === 'S8_WORLDS');
  const stagePool = buildStageChampionPool(championsDict, stage);
  const rngTeam = worldbookPresets.find((p) => p.preset_id === 'S8_RNG');
  const igTeam = worldbookPresets.find((p) => p.preset_id === 'S8_IG');

  // 1. 本地策略：iG（TheShy+Rookie 上中 OVR 显著占优）或蓝方落败后获得败者选边权时，会动态选择 RED 红方
  const smartRedAfterBlueLoss = computeSmartSideChoice({
    stagePool, ownTeam: rngTeam, opponentTeam: igTeam,
    series: { sideSelector: 'A', games: [{ blueKey: 'A', redKey: 'B', loserKey: 'A', winnerKey: 'B' }] },
  });
  assert.equal(smartRedAfterBlueLoss.side, 'RED');
  assert.match(smartRedAfterBlueLoss.reasoning, /红色方/);

  const smartBlueAfterRedLoss = computeSmartSideChoice({
    stagePool, ownTeam: rngTeam, opponentTeam: igTeam,
    series: { sideSelector: 'A', games: [{ blueKey: 'B', redKey: 'A', loserKey: 'A', winnerKey: 'B' }] },
  });
  assert.equal(smartBlueAfterRedLoss.side, 'BLUE');
  assert.match(smartBlueAfterRedLoss.reasoning, /蓝色方/);

  // 2. 线上 OPENAI_A 选边：模拟返回 RED，验证 PureBPStage.runAISideSelection() 正确换边并保持控制器归属
  await withMockDom(async () => {
    const prevFetch = globalThis.fetch;
    let capturedBody = null;
    globalThis.fetch = async (url, init) => {
      capturedBody = JSON.parse(init.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({ choices: [{ message: { content: '{"side":"RED","reasoning":"保留R5尾楼Counter位压制上路"}' } }] }),
      };
    };
    try {
      const pure = new PureBPStage({ championsDict, timelineStages, worldbookPresets, mountRoot: document.body });
      const saved = {
        stageId: stage.id, currentDate: '2018-10-20',
        blueTeam: structuredClone(rngTeam), redTeam: structuredClone(igTeam),
        controllers: { BLUE: 'HUMAN', RED: 'OPENAI_A' },
        apiChannels: { A: { baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini', temperature: 0.5 }, B: { baseUrl: '', apiKey: '', model: '', temperature: 0.5 } },
        enableChannelB: false,
        povConfig: { enabled: true, side: 'BLUE', role: 'ADC' },
        pace: 0, revealReasoning: false,
      };
      pure.start(saved, stage, { format: 'BO3', roundLabel: '测试BO3' });
      // 抛硬币让 B (iG, OPENAI_A) 赢下选边权
      pure.runSeriesCoinToss(() => 0.8);
      assert.equal(pure.series.sideSelector, 'B');
      const aiRes = await pure.runAISideSelection();
      assert.equal(aiRes.side, 'RED');
      assert.match(aiRes.reasoning, /Counter/);
      assert.equal(pure.series.phase, 'IN_GAME');
      assert.equal(pure.board.redTeam.team_tag, 'iG');
      assert.equal(pure.board.blueTeam.team_tag, 'RNG');
      assert.equal(pure.settings.controllers.RED, 'OPENAI_A');
      assert.equal(pure.settings.controllers.BLUE, 'HUMAN');
      assert.equal(pure.settings.povConfig.side, 'BLUE');
      assert.ok(capturedBody?.messages?.some((m) => /Patch 8\.19/.test(m.content)), '选边提示词应携带当期补丁上下文');
      pure.close();
    } finally {
      globalThis.fetch = prevFetch;
    }
  });

  // 3. 线上接口报错时安全回退本地选边策略，不卡死比赛
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 500, text: async () => 'err', json: async () => ({}) });
  try {
    const fallback = await requestAICoachSideChoice({
      stagePool, ownTeam: rngTeam, opponentTeam: igTeam,
      series: { format: 'BO5', currentGame: 2, score: { A: 0, B: 1 }, teams: { A: rngTeam, B: igTeam }, sideSelector: 'A', games: [{ blueKey: 'A', redKey: 'B', loserKey: 'A', winnerKey: 'B', blueTag: 'RNG', redTag: 'iG', winnerTag: 'iG' }] },
      apiConfig: { mode: 'openai_compat', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini', temperature: 0.5 },
    });
    assert.equal(fallback.side, 'RED');
  } finally {
    globalThis.fetch = prevFetch;
  }

  // 4. SILLYTAVERN 酒馆连接选边
  const prevWin = globalThis.window;
  globalThis.window = {
    SillyTavern: {
      getContext: () => ({
        generateRaw: async () => '{"side":"BLUE","reasoning":"酒馆教练抢版本一抢"}',
      }),
    },
  };
  try {
    const stChoice = await requestAICoachSideChoice({
      stagePool, ownTeam: rngTeam, opponentTeam: igTeam,
      series: { format: 'BO3', currentGame: 1, score: { A: 0, B: 0 }, teams: { A: rngTeam, B: igTeam }, sideSelector: 'A', games: [] },
      apiConfig: { mode: 'sillytavern' },
    });
    assert.equal(stChoice.side, 'BLUE');
    assert.match(stChoice.reasoning, /一抢/);
  } finally {
    globalThis.window = prevWin;
  }
});

test('v3.8.0 大模型 BP 逻辑校验：双方世界书全可见、携带比分/赛点/选边/分边Ban位/招牌存活态与未来顺位预告', async () => {
  const { createBPBoardState, commitTurnAction } = await import('../engine/bp_board_state.js');
  const { requestAICoachMove, requestAICoachSideChoice } = await import('../engine/ai_coach_client.js');
  const { createSeriesState, tossCoin, chooseSideForGame, recordGameResult, buildPublicSeriesContext } = await import('../engine/series_manager.js');

  const stage = timelineStages.find((s) => s.id === 'S8_WORLDS');
  const stagePool = buildStageChampionPool(championsDict, stage);
  const rngTeam = worldbookPresets.find((p) => p.preset_id === 'S8_RNG');
  const igTeam = worldbookPresets.find((p) => p.preset_id === 'S8_IG');

  // 构造 BO5 第 4 局（RNG 1 : 2 iG，iG 赛点，且 RNG 刚通过败者选边主动选蓝方）
  const series = createSeriesState({
    matchId: 'TEST_BO5_V38', roundLabel: 'S8 焦点 BO5', format: 'BO5',
    teamA: rngTeam, teamB: igTeam, controllerA: 'OPENAI_A', controllerB: 'OPENAI_B',
  });
  tossCoin(series, () => 0.1); // A (RNG) wins coin toss
  chooseSideForGame(series, 'BLUE');
  recordGameResult(series, 'BLUE', { bluePicks: ['塞恩', '赵信', '加里奥', '卡莎', '牛头'], redPicks: ['剑魔', '青钢影', '妖姬', '霞', '洛'] }); // 1:0
  chooseSideForGame(series, 'RED'); // iG picks RED
  recordGameResult(series, 'RED', { bluePicks: ['奥恩', '酒桶', '丽桑卓', '卢锡安', '布隆'], redPicks: ['杰斯', '盲僧', '辛德拉', '卡莎', '牛头'] }); // 1:1
  chooseSideForGame(series, 'BLUE'); // RNG picks BLUE
  recordGameResult(series, 'RED', { bluePicks: ['波比', '猪妹', '瑞兹', '希维尔', '锤石'], redPicks: ['刀妹', '赵信', '阿卡丽', '霞', '洛'] }); // 1:2
  chooseSideForGame(series, 'BLUE'); // RNG (loser) picks BLUE for Game 4 (1:2 enemy match point)

  const board = createBPBoardState({
    stagePool,
    blueTeam: rngTeam,
    redTeam: igTeam,
    controllers: { BLUE: 'OPENAI_A', RED: 'OPENAI_B' },
    seriesContext: buildPublicSeriesContext(series),
  });
  // 先走 2 手 Ban（蓝 Ban 剑魔、红 Ban 卡莎），轮到蓝方第 2 Ban
  commitTurnAction(board, { championIds: ['Aatrox'], hiddenCoachReasoning: '蓝方私密思考-绝不泄露' });
  commitTurnAction(board, { championIds: ['Kaisa'], hiddenCoachReasoning: '红方私密思考-绝不泄露' });

  const prevFetch = globalThis.fetch;
  let capturedPrompts = [];
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    capturedPrompts.push(body.messages);
    return {
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: '{"championIds":["Irelia"],"coachReasoning":"敌方赛点局提前封死TheShy和Rookie双摇摆刀妹"}' } }] }),
    };
  };
  try {
    const move = await requestAICoachMove(board, 'BLUE', {
      mode: 'openai_compat', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini', temperature: 0.5,
    });
    assert.deepEqual(move.championIds, ['Irelia']);
    const [sysMsg, userMsg] = capturedPrompts[0];
    assert.match(sysMsg.content, /以抢代 Ban|以抢代Ban/);
    assert.match(sysMsg.content, /预判对手下一步/);
    // 校验比分、赛点、选边来源、前局记录
    assert.match(userMsg.content, /BO5.*第 4 局.*我方 RNG 1 : 2 iG 敌方/);
    assert.match(userMsg.content, /敌方赛点局/);
    assert.match(userMsg.content, /上局败者选边权/);
    assert.match(userMsg.content, /第3局/);
    // 校验双方世界书完整可见
    assert.ok(userMsg.content.includes(rngTeam.worldbook_entry.slice(0, 18)), 'Prompt 必须包含我方世界书');
    assert.ok(userMsg.content.includes(igTeam.worldbook_entry.slice(0, 18)), 'Prompt 必须包含敌方世界书');
    // 校验分边 Ban 位、招牌存活态、高危/重叠交集与未来顺位预告
    assert.match(userMsg.content, /蓝色方已 Ban：\[Aatrox/);
    assert.match(userMsg.content, /红色方已 Ban：\[Kaisa/);
    assert.match(userMsg.content, /已Ban/);
    assert.match(userMsg.content, /敌方高危未封绝活/);
    assert.match(userMsg.content, /双方重叠抢点/);
    assert.match(userMsg.content, /下一手：/);
    // 校验双 AI 战争迷雾：绝不泄露红方隐藏思考
    assert.doesNotMatch(userMsg.content, /红方私密思考-绝不泄露/);

    // 校验选边 API 同样展示双方世界书
    capturedPrompts = [];
    globalThis.fetch = async (url, init) => {
      capturedPrompts.push(JSON.parse(init.body).messages);
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '{"side":"RED","reasoning":"选红方康特"}' } }] }) };
    };
    await requestAICoachSideChoice({
      stagePool, ownTeam: rngTeam, opponentTeam: igTeam, series,
      apiConfig: { mode: 'openai_compat', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini', temperature: 0.5 },
    });
    const sideUser = capturedPrompts[0][1].content;
    assert.ok(sideUser.includes(rngTeam.worldbook_entry.slice(0, 18)), '选边 Prompt 必须包含我方世界书');
    assert.ok(sideUser.includes(igTeam.worldbook_entry.slice(0, 18)), '选边 Prompt 必须包含敌方世界书');
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test('v3.8.1 终审修复：关闭舞台立即中止在途 AI 选边请求，日历跳过冒泡赛首轮自动级联更新决胜轮对阵', async () => {
  const config = loadJson('../data/calendar_config.json');
  const schedule = loadJson('../data/lpl_schedule.json');
  const stage = timelineStages.find((s) => s.id === 'S8_WORLDS');
  const rngTeam = worldbookPresets.find((p) => p.preset_id === 'S8_RNG');
  const igTeam = worldbookPresets.find((p) => p.preset_id === 'S8_IG');

  await withMockDom(async () => {
    // Bug A：在途 AI 选边请求在 close() 时被 AbortController 中止，迟到响应不会污染已关闭舞台
    const prevFetch = globalThis.fetch;
    let aborted = false;
    globalThis.fetch = (url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        aborted = true;
        reject(init.signal.reason);
      });
    });
    try {
      const pure = new PureBPStage({ championsDict, timelineStages, worldbookPresets, mountRoot: document.body });
      pure.start({
        stageId: stage.id, currentDate: '2018-10-20',
        blueTeam: structuredClone(rngTeam), redTeam: structuredClone(igTeam),
        controllers: { BLUE: 'HUMAN', RED: 'OPENAI_A' },
        apiChannels: { A: { baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini', temperature: 0.5 }, B: { baseUrl: '', apiKey: '', model: '', temperature: 0.5 } },
        enableChannelB: false, povConfig: { enabled: true, side: 'BLUE', role: 'ADC' }, pace: 0, revealReasoning: false,
      }, stage, { format: 'BO3' });
      pure.runSeriesCoinToss(() => 0.8);
      const pending = pure.runAISideSelection();
      await Promise.resolve();
      pure.close();
      const res = await pending;
      assert.equal(aborted, true, 'close() 必须中止在途 AI 选边请求');
      assert.equal(res, null);
      assert.equal(pure.aiSideBusy, false);
    } finally {
      globalThis.fetch = prevFetch;
    }

    // Bug B：日历跳过 S8 冒泡赛首轮（抽签/改写后选 JDG 胜）自动级联更新次日决胜轮为 RW vs JDG，重置赛果同步清理
    const shell = new AppShell({ championsDict, timelineStages, worldbookPresets, calendarData: config, lplSchedule: schedule, mountRoot: document.body });
    shell.tabs.calendar.history = tournamentHistory;
    const rawR1 = schedule.find((m) => m.id === 'LPL_2018_REG_R1');
    shell.skipMatch({ ...rawR1, replacedByDraw: true }, { winner: 'JDG', score: '3:2' });
    assert.deepEqual(shell.config.calendarDrawOverrides['S8_SUMMER_PO:REG_FINAL'], { blue: 'RW', red: 'JDG' });
    shell.resetMatchResult('LPL_2018_REG_R1');
    assert.equal(shell.config.matchResults.LPL_2018_REG_R1, undefined);
    assert.equal(shell.tabs.calendar.drafts.get('S8_SUMMER_PO').winners.REG_R1, undefined);
  });
});


test('v3.9.0 自定义主角替补加盟、同位置队内互换、转会世界书锁定至下转会期并自动校准归位', async () => {
  const { createCustomProtagonist, getNextTransferWindowAfter, swapPlayersBetweenTeams } = await import('../engine/roster_manager.js');
  const config = loadJson('../data/calendar_config.json');
  const schedule = loadJson('../data/lpl_schedule.json');

  // 1. 下一个转会期节点计算准确
  assert.equal(getNextTransferWindowAfter('2018-03-10')?.id, '2018_SPRING');
  assert.equal(getNextTransferWindowAfter('2018-05-01')?.id, '2018_WINTER');
  assert.equal(getNextTransferWindowAfter('2018-05-01')?.start, '2018-11-20');

  await withMockDom(async () => {
    const shell = new AppShell({ championsDict, timelineStages, worldbookPresets, calendarData: config, lplSchedule: schedule, mountRoot: document.body });

    // 2. 在 2018-03-10 创建自定义主角（中单），默认以当日时间、替补身份加入 S8_RNG_SPRING，并写入世界书锁定至 2018-04-29
    shell.setDate('2018-03-10');
    const cpRes = createCustomProtagonist({
      presets: worldbookPresets, saved: shell.config, stage: shell.stage, timelineStages, schedule,
      currentDate: '2018-03-10', teamPresetId: 'S8_RNG_SPRING',
      ign: 'LinChen', role: 'Mid', ovr: 89, residency: 'LPL', signatures: ['Syndra', 'Orianna'], bio: '操作凌厉的青训天才中单',
    });
    assert.equal(cpRes.ok, true);
    assert.equal(shell.config.customProtagonist.ign, 'LinChen');
    assert.equal(shell.config.customProtagonist.joinedAtDate, '2018-03-10');
    assert.equal(shell.config.timelineLock.resetAtDate, '2018-04-29');
    const rngOv = shell.config.teamOverrides.S8_RNG_SPRING;
    assert.equal(rngOv.bench[0].ign, 'LinChen');
    assert.equal(rngOv.bench[0].isCustomProtagonist, true);
    assert.match(rngOv.worldbook_entry, /自定义主角.*LinChen/);

    // 2b. 队内同位置互换：LinChen(Mid) 可换上首发中单，禁止跨位置换上单
    assert.throws(() => swapBenchWithStarter(rngOv, 0, 'Top', '2018-03-10'), /同位置限制/);
    const promoted = swapBenchWithStarter(rngOv, 0, 'Mid', '2018-03-10');
    assert.equal(promoted.team.players.Mid.ign, 'LinChen');
    assert.equal(promoted.team.bench[0].ign, 'Xiaohu');

    // 3. 在进入下一转会期（2018-04-29）之前（如 2018-04-20），自定义主角与世界书保持锁定
    //    生涯模式下春季季后赛需逐场结算：先按历史打完 04-12 首轮起的 4 场，才能推进到 2018-04-20
    for (const m of schedule
      .filter((x) => x.category === 'LPL_PO' && x.date >= '2018-03-10' && x.date < '2018-04-20')
      .sort((a, b) => a.date.localeCompare(b.date))) {
      shell.skipMatch(resolveScheduledMatch(m, {}));
    }
    assert.equal(shell.setDate('2018-04-20'), true);
    assert.equal(shell.config.customProtagonist?.ign, 'LinChen');
    assert.ok(shell.config.teamOverrides.S8_RNG_SPRING);

    // 4. 生涯模式下按时间顺序结算 2018 春季季后赛剩余节点（04-21 半决赛 → 04-24 季军赛 → 04-28 决赛），
    //    再推进到下一个转会期（2018-04-29）：时间线自动修复校准，重置回真实历史
    for (const m of schedule
      .filter((x) => x.category === 'LPL_PO' && x.date >= '2018-04-21' && x.date <= '2018-04-28')
      .sort((a, b) => a.date.localeCompare(b.date))) {
      shell.skipMatch(resolveScheduledMatch(m, {}));
    }
    assert.equal(shell.setDate('2018-04-29'), true);
    assert.equal(shell.config.customProtagonist, null);
    assert.deepEqual(shell.config.teamOverrides, {});
    assert.equal(shell.config.timelineLock, null);
    assert.match(shell.notice, /时间线自动修复校准/);

    // 5. 在 2018 春季转会期（2018-05-01）执行跨队转会，世界书与阵容锁定至 2018 冬季转会期（2018-11-20）
    shell.setDate('2018-05-01');
    const tradeRes = swapPlayersBetweenTeams({
      presets: worldbookPresets, saved: shell.config, stage: shell.stage, timelineStages,
      currentDate: '2018-05-01', teamAId: 'S8_RW_SPRING', teamBId: 'S8_RNG_SPRING', role: 'Top', propagateSeason: true,
    });
    assert.equal(tradeRes.timelineLock.resetAtDate, '2018-11-20');
    assert.match(shell.config.teamOverrides.S8_RW_SUMMER.worldbook_entry, /转会锁定至 2018-11-20/);

    // 退出生涯模式以便自由跳日检验转会锁定跨月与冬季转会期校准
    shell.config.careerMode = null;
    // 5b. 2018-10-20（世界赛期间，早于 2018-11-20）仍锁定生效
    shell.setDate('2018-10-20');
    assert.ok(shell.config.teamOverrides.S8_RW_SUMMER, '下一转会期前转会锁定必须持续保留');

    // 5c. 2018-11-20（进入冬季转会期）自动校准归位真实历史
    shell.setDate('2018-11-20');
    assert.deepEqual(shell.config.teamOverrides, {});
    assert.equal(shell.config.timelineLock, null);
  });
});


test('v4.0.0 生涯模式：注入自定义主角自动开启、时间轴单向前进不可回退、不可跳过关键赛点、注入前真实历史与积分永久锁定', async () => {
  const { createCustomProtagonist } = await import('../engine/roster_manager.js');
  const { classifyLPLWorldsQualification, LPL_SEASON_MILESTONES } = await import('../engine/tournament_draw_scripts.js');
  const config = loadJson('../data/calendar_config.json');
  const schedule = loadJson('../data/lpl_schedule.json');

  // 1. 检验 S6-S9 全部历史节点一一对应（春冠->MSI、夏冠->1号种子、总积分->2号种子、冒泡赛->3号种子）
  for (const season of ['S6', 'S7', 'S8', 'S9']) {
    const year = 2010 + Number(season.slice(1));
    const spFinal = schedule.find((m) => m.id === `LPL_${year}_SP_FINAL`);
    const suFinal = schedule.find((m) => m.id === `LPL_${year}_SU_FINAL`);
    const regFinal = schedule.find((m) => m.id === `LPL_${year}_REG_FINAL`);
    const qual = classifyLPLWorldsQualification(season, tournamentHistory.lplPlaces[season].spring, tournamentHistory.lplPlaces[season].summer);
    const msiLpl = tournamentHistory.msi[season].standings.find((s) => s.startsWith('LPL:')).split(':')[1];
    assert.equal(spFinal.date, LPL_SEASON_MILESTONES[season].springFinal);
    assert.equal(suFinal.date, LPL_SEASON_MILESTONES[season].summerFinal);
    assert.equal(spFinal.historicalResult.winner, msiLpl);
    assert.equal(suFinal.historicalResult.winner, qual.seed1.teamId);
    assert.equal(qual.seed1.teamId, tournamentHistory.worlds[season].regional.LPL[0]);
    assert.equal(qual.seed2.teamId, tournamentHistory.worlds[season].regional.LPL[1]);
    assert.equal(regFinal.historicalResult.winner, tournamentHistory.worlds[season].regional.LPL[2]);
  }

  await withMockDom(async () => {
    const shell = new AppShell({ championsDict, timelineStages, worldbookPresets, calendarData: config, lplSchedule: schedule, mountRoot: document.body });

    // 2. 在 2018-06-15 注入自定义主角 -> 自动开启生涯模式，锁定 S6/S7 全年与 S8 春季历史积分，并锁定 2018-06-15 前全部历史赛果
    shell.setDate('2018-06-15');
    createCustomProtagonist({
      presets: worldbookPresets, saved: shell.config, stage: shell.stage, timelineStages, schedule,
      currentDate: '2018-06-15', teamPresetId: 'S8_RNG',
      ign: 'LinChen', role: 'Mid', ovr: 88, residency: 'LPL', signatures: ['Syndra'], bio: 'S8夏招提拔中单',
    });
    assert.equal(shell.config.careerMode?.enabled, true);
    assert.equal(shell.config.careerMode.startedAtDate, '2018-06-15');
    assert.equal(shell.config.careerMode.lockedHistoricalSplits.S8.spring, true);
    assert.equal(shell.config.careerMode.lockedHistoricalSplits.S8.summer, false);
    assert.equal(shell.config.matchResults.LPL_2018_SP_FINAL?.locked, true);
    assert.equal(shell.config.matchResults.LPL_2018_SP_FINAL?.winner, 'RNG');

    // 2b. 生涯启动前的锁定历史赛果禁止重置篡改
    shell.resetMatchResult('LPL_2018_SP_FINAL');
    assert.equal(shell.config.matchResults.LPL_2018_SP_FINAL?.winner, 'RNG');

    // 3. 时间轴只能前进，不能后退
    assert.equal(shell.setDate('2018-06-01'), false);
    assert.equal(shell.config.currentDate, '2018-06-15');
    assert.match(shell.notice, /只能前进不能后退/);

    // 4. 不可跳过未结算的关键比赛节点（试图从 2018-06-15 直跳 2018-09-20，会被最近的未结算季后赛拦截）
    const careerKeyCategories = new Set(['LPL_PO', 'LPL_REGIONAL', 'MSI', 'WORLDS']);
    const firstUnsettled = schedule
      .filter((m) => m.date >= '2018-06-15' && m.date < '2018-09-20' && careerKeyCategories.has(m.category))
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))[0];
    assert.ok(firstUnsettled, '2018-06-15 至 2018-09-20 之间应存在未结算的关键赛点');
    assert.equal(shell.setDate('2018-09-20'), false);
    assert.equal(shell.config.currentDate, '2018-06-15');
    assert.match(shell.notice, /禁止跳过未结算的关键比赛节点/);
    assert.ok(shell.notice.includes(firstUnsettled.date), `应拦截在 ${firstUnsettled.date}`);

    // 4b. 常规赛未手动改写时默认按历史胜负计入积分榜，不阻断生涯时间轴推进
    assert.equal(shell.setDate('2018-07-10'), true);
    assert.equal(shell.config.currentDate, '2018-07-10');

    // 5. 先按历史逐场结算夏季季后赛（09-05 首轮 → 09-12 季军赛），再推进到 2018-09-14（决赛当天允许到达），
    //    结算夏决 + 冒泡赛 2 场后方可推进到 2018-09-20
    for (const m of schedule
      .filter((x) => x.category === 'LPL_PO' && x.date >= '2018-06-15' && x.date < '2018-09-14')
      .sort((a, b) => a.date.localeCompare(b.date))) {
      shell.skipMatch(resolveScheduledMatch(m, {}));
    }
    assert.equal(shell.setDate('2018-09-14'), true);
    shell.skipMatch(resolveScheduledMatch(schedule.find((m) => m.id === 'LPL_2018_SU_FINAL'), {}));
    assert.equal(shell.setDate('2018-09-15'), true);
    shell.skipMatch(resolveScheduledMatch(schedule.find((m) => m.id === 'LPL_2018_REG_R1'), {}));
    assert.equal(shell.setDate('2018-09-16'), true);
    shell.skipMatch(resolveScheduledMatch(schedule.find((m) => m.id === 'LPL_2018_REG_FINAL'), {}));
    assert.equal(shell.setDate('2018-09-20'), true);
    assert.equal(shell.config.currentDate, '2018-09-20');
  });
});

test('v4.1.0 全库 227 份战队档案 映射离线队徽或明确的示意图（含离线 SVG 兜底）并在战队页正常渲染', async () => {
  const { getTeamLogoUrl, renderTeamLogo } = await import('../ui/team_logo.js');
  for (const preset of worldbookPresets) {
    const url = getTeamLogoUrl(preset);
    assert.match(url, /^(?:file:.*\/team_marks\/\w+\.webp$|data:image\/svg\+xml;utf8,%3Csvg)/, `${preset.preset_id} (${preset.team_tag}) 缺少离线标识`);
  }
  const customLogo = renderTeamLogo({ team_tag: 'CUSTOM', region: 'LPL', logo_url: 'https://example.com/my-logo.png' }, { size: 32 });
  assert.match(customLogo, /https:\/\/example\.com\/my-logo\.png/);
  assert.doesNotMatch(customLogo, /onerror=/i);

  const stage = timelineStages.find((s) => s.id === 'S8_WORLDS');
  const tab = new TeamsTab();
  const html = tab.render({
    stage,
    stagePool: buildStageChampionPool(championsDict, stage),
    saved: { currentDate: '2018-10-20', showCrossEraPresets: false, teamOverrides: {}, blueTeam: null, redTeam: null, rosterLedger: [] },
    presets: worldbookPresets,
  });
  assert.match(html, /mc-team-logo-img/);
  assert.match(html, /team_marks\/IG\.webp/);
  assert.match(html, /mc-team-logo-fallback/);
});

test('v4.2.0 AI 大模型败后局间替补轮换：仅列出合规同位置替补、大模型可选替补上场并同步更新下局 BP 首发', async () => {
  const { listEligibleBenchSubs, requestAICoachPostLossDecision } = await import('../engine/ai_coach_client.js');
  const stage = timelineStages.find((s) => s.id === 'S8_WORLDS');
  const rngTeam = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S8_RNG'));
  const igTeam = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S8_IG'));
  // 给 iG 加入两名替补：0号 Duke(Top, LCK -> 换 TheShy 满足一换一外援合规)，1号 Haru(Jungle, LCK -> 换 Ning 会变3外援被过滤)
  igTeam.bench = [
    { ign: 'Duke', role: 'Top', ovr: 89, residency: 'LCK', signatures: ['Gnar', 'Ornn'] },
    { ign: 'Haru', role: 'Jungle', ovr: 87, residency: 'LCK', signatures: ['LeeSin'] },
  ];

  const eligible = listEligibleBenchSubs(igTeam, '2018-10-20');
  assert.equal(eligible.length, 1);
  assert.equal(eligible[0].ign, 'Duke');

  await withMockDom(async () => {
    const prevFetch = globalThis.fetch;
    let capturedPrompt = '';
    globalThis.fetch = async (url, init) => {
      capturedPrompt = JSON.parse(init.body).messages[1].content;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: '{"side":"RED","subBenchIndex":0,"reasoning":"首局失利，换上Duke稳住上路抗压并选红方留R5康特"}' } }],
        }),
      };
    };
    try {
      const pure = new PureBPStage({ championsDict, timelineStages, worldbookPresets, mountRoot: document.body });
      pure.start({
        stageId: stage.id, currentDate: '2018-10-20',
        blueTeam: rngTeam, redTeam: igTeam,
        controllers: { BLUE: 'HUMAN', RED: 'OPENAI_A' },
        apiChannels: { A: { baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini', temperature: 0.5 }, B: { baseUrl: '', apiKey: '', model: '', temperature: 0.5 } },
        enableChannelB: false, povConfig: { enabled: true, side: 'BLUE', role: 'ADC' }, pace: 0, revealReasoning: false,
      }, stage, { format: 'BO3', roundLabel: '测试换人BO3' });

      // 第1局：A (RNG) 赢抛硬币选蓝方，且第1局蓝方 RNG 胜 -> 第2局败方 B (iG, OPENAI_A) 获得选边+换人权
      pure.runSeriesCoinToss(() => 0.1);
      pure.confirmSeriesSide('BLUE');
      pure.finishSeriesGame('BLUE');
      assert.equal(pure.series.phase, 'SIDE_SELECT');
      assert.equal(pure.series.sideSelector, 'B');
      assert.equal(pure.series.sideSelectReason, 'LOSER_CHOICE');

      const decision = await pure.runAISideSelection();
      assert.match(capturedPrompt, /Duke.*顶替当前首发 TheShy/);
      assert.doesNotMatch(capturedPrompt, /Haru/, '违反 2-Import Rule 的替补不应出现在可选列表');
      assert.equal(decision.side, 'RED');
      assert.equal(decision.subBenchIndex, 0);
      assert.equal(pure.series.phase, 'IN_GAME');
      assert.equal(pure.board.redTeam.players.Top.ign, 'Duke');
      assert.equal(pure.series.teams.B.bench[0].ign, 'TheShy');
      assert.equal(pure.series.substitutions.length, 1);
      pure.close();
    } finally {
      globalThis.fetch = prevFetch;
    }
  });

  // 非法替补编号（如 99）被安全忽略不报错
  const prevFetch2 = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true, status: 200,
    json: async () => ({ choices: [{ message: { content: '{"side":"BLUE","subBenchIndex":99,"reasoning":"保持原首发"}' } }] }),
  });
  try {
    const safeRes = await requestAICoachPostLossDecision({
      stagePool: buildStageChampionPool(championsDict, stage),
      ownTeam: igTeam, opponentTeam: rngTeam, currentDate: '2018-10-20',
      series: { format: 'BO3', currentGame: 2, score: { A: 1, B: 0 }, teams: { A: rngTeam, B: igTeam }, sideSelector: 'B', games: [] },
      apiConfig: { mode: 'openai_compat', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini', temperature: 0.5 },
    });
    assert.equal(safeRes.side, 'BLUE');
    assert.equal(safeRes.subBenchIndex, null);
  } finally {
    globalThis.fetch = prevFetch2;
  }
});
