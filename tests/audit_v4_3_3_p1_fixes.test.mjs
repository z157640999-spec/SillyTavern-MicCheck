import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { createBPBoardState } from '../engine/bp_board_state.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import {
  computeSmartFallbackMove,
  fetchOnlineModels,
  requestAICoachMove,
  requestFinalSwapForSide,
  testOnlineConnection,
} from '../engine/opponent_ai_client.js';
import { requestSessionDecisionForSide } from '../engine/session_opponent.js';
import { getTeamLogoUrl, renderTeamLogo } from '../ui/team_logo.js';
import { LoLClientBPApp } from '../ui/bp_client_app.js';
import { AppShell } from '../ui/app_shell.js';
import { PureBPStage } from '../ui/pure_bp_stage.js';

const loadJson = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const championsDict = loadJson('champions');
const timelineStages = loadJson('timeline_meta');
const worldbookPresets = loadJson('worldbook_presets');
const calendarData = loadJson('calendar_config');

test('P1-1 & P1-2：队标移除内联 onerror、严格校验 logo_url，且 BP 舞台容器挂载捕获委托', (t) => {
  assert.equal(getTeamLogoUrl({ team_tag: 'CUSTOM', logo_url: 'https://example.com/logo.png' }), 'https://example.com/logo.png');
  assert.equal(getTeamLogoUrl({ team_tag: 'CUSTOM', logo_url: 'https://user:pass@example.com/logo.png' }), '');
  assert.equal(getTeamLogoUrl({ team_tag: 'CUSTOM', logo_url: 'http://user@example.com/logo.png' }), '');
  assert.equal(getTeamLogoUrl({ team_tag: 'CUSTOM', logo_url: 'javascript:alert(1)' }), '');
  assert.equal(getTeamLogoUrl({ team_tag: 'CUSTOM', logo_url: 'http://bad host/logo.png' }), '');
  // 已知官方队标在自定义 logo_url 非法时回退官方图
  assert.match(getTeamLogoUrl({ team_tag: 'RNG', logo_url: 'https://user:pass@evil.example/x.png' }), /Royal_Never_Give_Uplogo_square\.png$/);

  const html = renderTeamLogo({ team_tag: 'RNG' }, { size: 28 });
  assert.doesNotMatch(html, /onerror=/i, '不得输出内联 onerror 事件属性');
  assert.match(html, /class="mc-team-logo-img"/);
  assert.match(html, /class="mc-team-logo-fallback"/);

  // 验证 LoLClientBPApp.ensureOverlay 挂载捕获阶段 error 委托且不重复绑定
  const previousDocument = globalThis.document;
  const listeners = [];
  const fakeEl = {
    id: '',
    className: '',
    addEventListener(type, fn, capture) {
      listeners.push({ type, fn, capture });
    },
  };
  globalThis.document = { createElement: () => fakeEl };
  t.after(() => {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  });

  const app = Object.create(LoLClientBPApp.prototype);
  app.overlayEl = null;
  app.mountRoot = { appendChild() {} };
  app.ensureOverlay();
  app.ensureOverlay();
  assert.equal(listeners.length, 1);
  assert.equal(listeners[0].type, 'error');
  assert.equal(listeners[0].capture, true);

  const fallbackSvg = { style: { display: 'none' } };
  const brokenImg = {
    classList: { contains: (c) => c === 'mc-team-logo-img' },
    style: { display: '' },
    nextElementSibling: fallbackSvg,
  };
  listeners[0].fn({ target: brokenImg });
  assert.equal(brokenImg.style.display, 'none');
  assert.equal(fallbackSvg.style.display, 'inline-block');
});

test('P1-3：AI 客户端与回合桥空值/类型保护及 temperature NaN 兜底', async (t) => {
  await assert.rejects(fetchOnlineModels(null), /HTTP\(S\)/);
  await assert.rejects(testOnlineConnection(undefined), /HTTP\(S\)/);

  const stage = timelineStages.find((s) => s.id === 'S7_WORLDS');
  const stagePool = buildStageChampionPool(championsDict, stage);
  // 构造残缺 players 的自定义队伍
  const sparseBlue = { team_tag: 'B1', team_name: 'Blue 1', coach_name: 'C1', worldbook_entry: 'wb', players: { Mid: { ign: 'MidB' } } };
  const sparseRed = { team_tag: 'R1', team_name: 'Red 1', coach_name: 'C2', worldbook_entry: 'wb', players: {} };
  const board = createBPBoardState({ stagePool, blueTeam: sparseBlue, redTeam: sparseRed });

  // 注入未知 lockedChampId，确保本地兜底不因 byId[cid] 为空而崩溃
  board.slots.BLUE[0].lockedChampId = 'NonExistentHero';
  const fallback = computeSmartFallbackMove(board, 'BLUE');
  assert.equal(fallback.championIds.length, 1);
  board.slots.BLUE[0].lockedChampId = null;

  const sentBodies = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = JSON.parse(init.body);
    sentBodies.push({ url: String(url), headers: init.headers, body });
    if (String(url).includes('/__miccheck/bridge/turn')) {
      return new Response(JSON.stringify({ championIds: [body.legalIds[0]], coachReasoning: 'ok' }), { status: 200 });
    }
    return new Response(JSON.stringify({
      choices: [{ message: { content: '{"championIds":["Galio"],"coachReasoning":"ok"}' } }],
    }), { status: 200 });
  });

  // temperature 为非法字符串、apiKey 为非字符串时安全兜底
  const move = await requestAICoachMove(board, 'BLUE', {
    mode: 'openai_compat',
    baseUrl: 'https://example.invalid/v1',
    apiKey: 12345,
    model: 'test-model',
    temperature: 'not-a-number',
  });
  assert.deepEqual(move.championIds, ['Galio']);
  assert.equal(sentBodies[0].body.temperature, 0.6);
  assert.equal(sentBodies[0].headers.Authorization, undefined);

  // 回合桥在 players 残缺时正常组装请求
  const bridgeMove = await requestSessionDecisionForSide(board, 'BLUE');
  assert.equal(bridgeMove.championIds.length, 1);

  // SWAP 阶段即使缺少 apiConfig 或存在无 roles 英雄也安全本地兜底
  board.phase = 'SWAP';
  const five = stagePool.available.slice(0, 5).map((c) => c.id);
  five.forEach((id, idx) => { board.slots.BLUE[idx].lockedChampId = id; });
  const swapRes = await requestFinalSwapForSide(board, 'BLUE', null);
  assert.equal(Object.keys(swapRes.roleMap).length, 5);
});

test('同一端点的预设和手动通道各自恢复 Key；无 Key 预设在刷新后仍为空', (t) => {
  const records = new Map();
  const storage = {
    getItem: (k) => records.get(k) ?? null,
    setItem: (k, v) => records.set(k, v),
    removeItem: (k) => records.delete(k),
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => previous ? Object.defineProperty(globalThis, 'localStorage', previous) : delete globalThis.localStorage);

  const makeApp = () => new AppShell({
    championsDict,
    timelineStages,
    worldbookPresets,
    calendarData,
    lplSchedule: [],
    tournamentHistory: {},
    mountRoot: {},
  });
  const app = makeApp();
  const endpoint = 'https://example.invalid/v1';
  app.config.apiChannels.A.baseUrl = endpoint;
  app.config.apiChannels.A.apiKey = 'manual-fixture';
  app.tabs.settings.apiKeyStore.remember('A', endpoint, 'manual-fixture');
  app.tabs.settings.apiKeyStore.rememberPreset('preset_with_key', endpoint, 'preset-fixture');
  app.config.apiPresets.push(
    { id: 'preset_no_key', name: '无 Key 预设', baseUrl: `${endpoint}/`, model: 'first-model', temperature: 0.5 },
    { id: 'preset_with_key', name: '另一个账户', baseUrl: endpoint, model: 'second-model', temperature: 0.5 },
  );

  const presetSelectA = { dataset: { apiPresetSelect: 'A' }, value: 'preset_no_key' };
  const warnings = { textContent: '' };
  const launchBtn = { disabled: false };
  const clearBtn = { dataset: { clearApiKey: 'A' } };
  app.tabs.settings.bind(
    {
      querySelector: (s) => (s === '[data-launch-issues]' ? warnings : s === '[data-hub-launch]' ? launchBtn : null),
      querySelectorAll: (s) => s === '[data-api-preset-select]' ? [presetSelectA] : s === '[data-clear-api-key]' ? [clearBtn] : [],
    },
    {
      saved: app.config,
      stage: app.stage,
      presets: app.profiles,
      persist: () => app.persist(),
      persistPreferences: () => app.persist({ preferencesOnly: true }),
    },
  );

  presetSelectA.onchange();
  assert.equal(app.config.apiChannels.A.baseUrl, `${endpoint}/`);
  assert.equal(app.config.apiChannels.A.apiKey, '');
  const reloadedWithoutKey = makeApp();
  assert.equal(reloadedWithoutKey.config.activeApiPresetIds.A, 'preset_no_key');
  assert.equal(reloadedWithoutKey.config.apiChannels.A.apiKey, '');

  presetSelectA.value = 'preset_with_key';
  presetSelectA.onchange();
  assert.equal(makeApp().config.apiChannels.A.apiKey, 'preset-fixture');
  assert.equal(app.tabs.settings.apiKeyStore.load('A', endpoint), 'manual-fixture');
  clearBtn.onclick();
  assert.equal(makeApp().config.apiChannels.A.apiKey, '');
  assert.equal(app.tabs.settings.apiKeyStore.load('A', endpoint), '', '清除 Key 应同时移除手动通道副本');
  app.tabs.settings.apiKeyStore.remember('A', endpoint, 'manual-fixture');
  presetSelectA.value = '';
  presetSelectA.onchange();
  assert.equal(app.config.apiChannels.A.apiKey, 'manual-fixture');
  assert.equal(makeApp().config.apiChannels.A.apiKey, 'manual-fixture');
});

test('P1-5：系列赛重开保留局内修改的 UI 偏好设置，且已结算场次剥离 matchId', (t) => {
  const previousDocument = globalThis.document;
  globalThis.document = { createElement: () => ({}) };
  t.after(() => {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  });

  const stage = timelineStages.find((s) => s.id === 'S7_WORLDS');
  const skt = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S7_SKT'));
  const rng = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S7_RNG'));

  let restartHandler = null;
  const overlay = {
    innerHTML: '',
    classList: { add() {}, remove() {}, contains: () => false },
    querySelector(sel) {
      if (sel === '#mc-series-restart' && this.innerHTML.includes('id="mc-series-restart"')) {
        return { addEventListener: (_type, fn) => { restartHandler = fn; } };
      }
      return null;
    },
    querySelectorAll: () => [],
    insertAdjacentHTML(_pos, markup) { this.innerHTML += markup; },
  };

  const pure = new PureBPStage({
    championsDict,
    timelineStages,
    worldbookPresets,
    mountRoot: {},
    onSeriesComplete: () => ({ status: 'committed' }),
  });
  pure.overlayEl = overlay;
  t.after(() => pure.close());

  pure.start({
    currentDate: '2017-10-28',
    blueTeam: skt,
    redTeam: rng,
    controllers: { BLUE: 'HUMAN', RED: 'HUMAN' },
    povConfig: { enabled: false, side: 'BLUE', role: 'Mid' },
    thinkingMode: 'fast',
    soundEnabled: true,
    bgmEnabled: false,
    nativeCleanMode: false,
    mobileBpMode: false,
    pace: 0,
  }, stage, { format: 'BO1', matchId: 'settled-match-1', bracketRef: { stageId: 'S7_WORLDS', matchId: 'WORLDS_SF1' } });

  // 局内修改偏好设置
  pure.toggleThinkingMode();
  pure.toggleNativeCleanMode();
  pure.toggleMobileBpMode();
  pure.toggleSoundEnabled();
  assert.equal(pure.settings.thinkingMode, 'strategic');
  assert.equal(pure.settings.nativeCleanMode, true);
  assert.equal(pure.settings.mobileBpMode, true);
  assert.equal(pure.settings.soundEnabled, false);

  pure.runSeriesCoinToss(() => 0);
  pure.confirmSeriesSide('BLUE');
  pure.board.phase = 'COMPLETE';
  pure.finishSeriesGame('BLUE');
  assert.equal(pure.series.phase, 'SERIES_COMPLETE');

  restartHandler();
  assert.equal(pure.settings.thinkingMode, 'strategic', '重开保留局内切换的思考模式');
  assert.equal(pure.settings.nativeCleanMode, true, '重开保留纯净模式');
  assert.equal(pure.settings.mobileBpMode, true, '重开保留手机紧凑模式');
  assert.equal(pure.settings.soundEnabled, false, '重开保留静音设置');
  assert.equal(pure.series.matchId, null, '已结算场次重开时剥离 matchId 转为自由对练');
  assert.equal(pure.series.bracketRef, null, '已结算场次重开时剥离 bracketRef');
});
