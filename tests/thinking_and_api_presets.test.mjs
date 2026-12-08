import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { commitTurnAction, createBPBoardState, getCurrentTurn, isChampionSelectable } from '../engine/bp_board_state.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { formatWorldbookForThinkingMode } from '../engine/stage_team_profile.js';
import {
  THINKING_MODE_PROFILES,
  extractJsonObject,
  requestAICoachMove,
  resolveThinkingDeadlineMs,
} from '../engine/ai_coach_client.js';
import { PureBPStage } from '../ui/pure_bp_stage.js';
import { AppShell } from '../ui/app_shell.js';

const loadJson = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const championsDict = loadJson('champions');
const timelineStages = loadJson('timeline_meta');
const worldbookPresets = loadJson('worldbook_presets');
const calendarData = loadJson('calendar_config');

test('MVP 复盘选择：移除缩放错位滤镜、补齐全局选中样式且点击原地切换不重置滚动条', (t) => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const overlayBlock = css.match(/\.mc-overlay\s*\{[^}]*\}/)?.[0] || '';
  assert.ok(overlayBlock.length > 0, '.mc-overlay 规则存在');
  assert.doesNotMatch(overlayBlock, /backdrop-filter/, '.mc-overlay 不得携带会导致缩放坐标错位的 backdrop-filter');
  assert.match(css, /(?:^|\n)\.mc-tool-btn\.is-pick-ready\s*\{/, '全局 .mc-tool-btn.is-pick-ready 样式存在');
  assert.match(css, /\.mc-tool-btn\.is-mvp-selected\s*\{/, 'MVP 专属高亮样式 .is-mvp-selected 存在');
  assert.match(css, /\.mc-series-modal\s*\{[^}]*position:\s*fixed[^}]*z-index:\s*200/s, '系列赛复盘弹窗层级高于舞台顶栏浮层');

  const previousDocument = globalThis.document;
  globalThis.document = { createElement: () => ({}) };
  t.after(() => {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  });

  const s7Stage = timelineStages.find((s) => s.id === 'S7_WORLDS');
  const skt = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S7_SKT'));
  const rng = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S7_RNG'));

  let mvpChips = [];
  let standoutChips = [];
  const modalBody = { scrollTop: 156 };
  const overlay = {
    innerHTML: '',
    classList: { add() {}, remove() {}, contains: () => false },
    querySelector(sel) {
      if (sel === '[data-series-modal] .mc-submodal-body') return modalBody;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '[data-review-mvp]') return mvpChips;
      if (sel === '[data-review-standout]') return standoutChips;
      return [];
    },
    insertAdjacentHTML(_pos, markup) { this.innerHTML += markup; },
  };

  const stageView = new PureBPStage({
    championsDict,
    timelineStages,
    worldbookPresets,
    mountRoot: {},
  });
  stageView.overlayEl = overlay;
  t.after(() => stageView.close());

  stageView.start({
    currentDate: '2017-10-28',
    blueTeam: skt,
    redTeam: rng,
    controllers: { BLUE: 'LOCAL_SMART', RED: 'HUMAN' },
    povConfig: { enabled: true, side: 'RED', role: 'Mid' },
    apiChannels: { A: { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini', temperature: 0.6 }, B: {} },
    enableChannelB: false,
    thinkingMode: 'fast',
    pace: 0,
    bgmEnabled: false,
  }, s7Stage, { format: 'BO3', roundLabel: '半决赛' });

  stageView.runSeriesCoinToss(() => 0);
  stageView.confirmSeriesSide('BLUE');

  // 完成第一局全部 BP 手数，随后登记蓝方获胜进入红方败者复盘 + 选边阶段
  const availIds = stageView.board.stagePool.available.map((h) => h.id);
  let cursorPick = 0;
  while (stageView.board.phase === 'DRAFTING') {
    const turn = getCurrentTurn(stageView.board);
    const chosenIds = [];
    while (chosenIds.length < turn.slots.length) {
      const candidate = availIds[cursorPick++];
      if (isChampionSelectable(stageView.board, candidate)) chosenIds.push(candidate);
    }
    commitTurnAction(stageView.board, { championIds: chosenIds });
  }
  stageView.board.phase = 'COMPLETE';

  stageView.stageToolsOpen = true;
  stageView.finishSeriesGame('BLUE');

  assert.equal(stageView.series.phase, 'SIDE_SELECT');
  assert.equal(stageView.stageToolsOpen, false, '进入系列赛选边/复盘弹窗时自动收起顶栏工具菜单防遮挡');
  assert.match(overlay.innerHTML, /data-review-mvp=/);
  assert.match(overlay.innerHTML, /mc-review-chip/);

  const lastGame = stageView.series.games.at(-1);
  const winLineup = lastGame.winningSide === 'BLUE' ? lastGame.blueLineup : lastGame.redLineup;
  assert.equal(winLineup.length, 5);
  const firstHero = winLineup[0].champId;
  const secondHero = winLineup[1].champId;

  // 构造带真实状态节点的轻量按钮，验证点击切换 MVP 原地金色高亮且不跳滚动条
  const makeChip = (attrName, item) => {
    const classes = new Set(['mc-tool-btn', 'mc-review-chip']);
    const attrs = new Map([['aria-pressed', 'false']]);
    const handlers = new Map();
    return {
      dataset: { [attrName]: item.champId },
      textContent: item.champName,
      innerHTML: '',
      classList: {
        toggle(cls, force) {
          if (force) classes.add(cls);
          else classes.delete(cls);
        },
        contains(cls) { return classes.has(cls); },
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k); },
      addEventListener(type, fn) { handlers.set(type, fn); },
      click() { handlers.get('click')?.({ stopPropagation() {} }); },
    };
  };
  mvpChips = winLineup.map((item) => makeChip('reviewMvp', item));
  standoutChips = winLineup.map((item) => makeChip('reviewStandout', item));

  stageView.bindSeriesModalEvents();
  mvpChips[0].click();
  assert.equal(stageView.series.games.at(-1).mvp?.champId, firstHero);
  assert.equal(mvpChips[0].classList.contains('is-mvp-selected'), true);
  assert.equal(mvpChips[0].getAttribute('aria-pressed'), 'true');
  assert.equal(standoutChips[0].classList.contains('is-ban-alert'), true, 'MVP 自动联动下方高光红框');
  assert.equal(modalBody.scrollTop, 156, '点击 MVP 不重置弹窗滚动条位置');

  mvpChips[1].click();
  assert.equal(stageView.series.games.at(-1).mvp?.champId, secondHero);
  assert.equal(mvpChips[0].classList.contains('is-mvp-selected'), false);
  assert.equal(mvpChips[1].classList.contains('is-mvp-selected'), true);
  assert.equal(mvpChips[1].getAttribute('aria-pressed'), 'true');
  assert.equal(modalBody.scrollTop, 156, '切换 MVP 保持原地刷新不跳动');
});

test('思考模式引擎：修改长世界书下快速思考压缩提示词并限 50s，战略审视保留长世界书并放宽至 90s，且容忍花括号干扰', async (t) => {
  const s7Stage = timelineStages.find((s) => s.id === 'S7_WORLDS');
  const stagePool = buildStageChampionPool(championsDict, s7Stage, '2017-10-28');
  const longFiller = Array.from({ length: 28 }, (_, i) => `战术细节第${i + 1}条：围绕{野辅双游+先锋转线}持续施压中塔并布置深视野。`).join('');
  const modifiedBlue = {
    ...structuredClone(worldbookPresets.find((p) => p.preset_id === 'S7_SKT')),
    worldbook_entry: `SKT 擅长中野联动与运营拉扯，绝不使用未来英雄卡莎(KaiSa)。${longFiller}\n【自定义主角】LinChen 作为替补奇兵登场。`,
  };
  const modifiedRed = {
    ...structuredClone(worldbookPresets.find((p) => p.preset_id === 'S7_RNG')),
    worldbook_entry: `RNG 围绕下路香炉体系推进，四保一团战极强。${longFiller}`,
  };

  const fastWb = formatWorldbookForThinkingMode(stagePool, modifiedBlue.worldbook_entry, 'fast');
  const strategicWb = formatWorldbookForThinkingMode(stagePool, modifiedBlue.worldbook_entry, 'strategic');
  assert.ok(fastWb.length <= 220, `快速思考世界书应 ≤ 220 字，实际 ${fastWb.length}`);
  assert.match(fastWb, /自定义主角/, '快速思考摘要保留关键主角/转会标签');
  assert.doesNotMatch(fastWb, /卡莎|KaiSa/i, '快速思考世界书仍执行赛段防穿帮清洗');
  assert.ok(strategicWb.length > 900 && strategicWb.length <= 1810, `战略审视保留略长世界书，实际 ${strategicWb.length}`);
  assert.doesNotMatch(strategicWb, /卡莎|KaiSa/i, '战略审视世界书仍执行赛段防穿帮清洗');

  assert.equal(resolveThinkingDeadlineMs('fast'), THINKING_MODE_PROFILES.fast.deadlineMs);
  assert.equal(resolveThinkingDeadlineMs('fast'), 50_000);
  assert.equal(resolveThinkingDeadlineMs('strategic'), 90_000);
  assert.equal(resolveThinkingDeadlineMs(undefined), 45_000, '未指定思考模式时兼容旧版 45s 默认值');

  // 验证修改世界书引发的 {花括号} 复述不会破坏 JSON 提取
  const noisyReply = '先看世界书提到的 {野辅双游+先锋转线} 体系，经过权衡后决定先抢加里奥：\n```json\n{"championIds":["Galio"],"coachReasoning":"封锁支援体系"}\n```';
  assert.deepEqual(extractJsonObject(noisyReply), { championIds: ['Galio'], coachReasoning: '封锁支援体系' });

  const board = createBPBoardState({ stagePool, blueTeam: modifiedBlue, redTeam: modifiedRed });
  const capturedBodies = [];
  t.mock.method(globalThis, 'fetch', async (_url, { body }) => {
    const parsed = JSON.parse(body);
    capturedBodies.push(parsed);
    return new Response(JSON.stringify({
      choices: [{
        message: {
          content: [
            { type: 'thinking', thinking: '引用世界书 {野辅双游+先锋转线} 推演中...' },
            { type: 'text', text: '复盘世界书 {四保一} 后落子：{"championIds":["Galio"],"coachReasoning":"抢节奏点"}' },
          ],
        },
      }],
    }), { status: 200 });
  });

  const fastMove = await requestAICoachMove(
    board,
    'BLUE',
    { mode: 'openai_compat', baseUrl: 'https://example.invalid/v1', apiKey: 'k', model: 'm', thinkingMode: 'fast' },
  );
  const strategicMove = await requestAICoachMove(
    board,
    'BLUE',
    { mode: 'openai_compat', baseUrl: 'https://example.invalid/v1', apiKey: 'k', model: 'm', thinkingMode: 'strategic' },
  );

  assert.deepEqual(fastMove.championIds, ['Galio']);
  assert.deepEqual(strategicMove.championIds, ['Galio']);
  const fastChars = JSON.stringify(capturedBodies[0].messages).length;
  const strategicChars = JSON.stringify(capturedBodies[1].messages).length;
  assert.ok(fastChars + 2000 < strategicChars, `快速思考总提示词 (${fastChars}) 显著轻于战略审视 (${strategicChars})`);
});

test('思考模式超时预算实测：快速思考 50s 准时熔断，战略审视允许 80s 深度思考并在 90s 熔断', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const s7Stage = timelineStages.find((s) => s.id === 'S7_WORLDS');
  const stagePool = buildStageChampionPool(championsDict, s7Stage, '2017-10-28');
  const blueTeam = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S7_SKT'));
  const redTeam = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S7_RNG'));
  const board = createBPBoardState({ stagePool, blueTeam, redTeam });

  let pendingResolve = null;
  let lastSignal = null;
  let entered = Promise.withResolvers();
  t.mock.method(globalThis, 'fetch', (_url, { signal }) => {
    lastSignal = signal;
    entered.resolve();
    return new Promise((resolve, reject) => {
      pendingResolve = resolve;
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
  });

  // 1) 快速思考：49,999ms 未断，+1ms (50s) 触发 TimeoutError
  const fastReq = requestAICoachMove(
    board,
    'BLUE',
    { mode: 'openai_compat', baseUrl: 'https://example.invalid/v1', apiKey: 'k', model: 'm', thinkingMode: 'fast' },
  );
  const fastRejection = assert.rejects(fastReq, { name: 'TimeoutError' });
  await entered.promise;
  t.mock.timers.tick(49_999);
  assert.equal(lastSignal.aborted, false);
  t.mock.timers.tick(1);
  await fastRejection;

  // 2) 战略审视：80,000ms（超过快速思考 50s 与旧版 45s）仍不断连，返回后正常成功
  entered = Promise.withResolvers();
  const strategicReq = requestAICoachMove(
    board,
    'BLUE',
    { mode: 'openai_compat', baseUrl: 'https://example.invalid/v1', apiKey: 'k', model: 'm', thinkingMode: 'strategic' },
  );
  await entered.promise;
  t.mock.timers.tick(80_000);
  assert.equal(lastSignal.aborted, false, '战略审视在 80s 时不得断连');
  pendingResolve(new Response(JSON.stringify({
    choices: [{ message: { content: '{"championIds":["Kalista"],"coachReasoning":"战略封锁滑板鞋"}' } }],
  }), { status: 200 }));
  const res = await strategicReq;
  assert.deepEqual(res.championIds, ['Kalista']);

  // 3) 战略审视超过 90,000ms 时准时熔断
  entered = Promise.withResolvers();
  const strategicTimeoutReq = requestAICoachMove(
    board,
    'BLUE',
    { mode: 'openai_compat', baseUrl: 'https://example.invalid/v1', apiKey: 'k', model: 'm', thinkingMode: 'strategic' },
  );
  const strategicRejection = assert.rejects(strategicTimeoutReq, { name: 'TimeoutError' });
  await entered.promise;
  t.mock.timers.tick(89_999);
  assert.equal(lastSignal.aborted, false);
  t.mock.timers.tick(1);
  await strategicRejection;
});

test('主设置思考模式切换与 API 配置预设保存/快速切换/更新/删除及 Key 安全隔离', (t) => {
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
  assert.equal(app.config.thinkingMode, 'fast', '默认思考模式为快速思考');

  const htmlInitial = app.tabs.settings.render({
    saved: app.config,
    stage: app.stage,
    presets: app.profiles,
    bridgeAvailable: false,
  });
  assert.match(htmlInitial, /data-thinking-mode="fast"/, '主设置包含快速思考按钮');
  assert.match(htmlInitial, /50s 限时/, '快速思考显示 50s 限时');
  assert.match(htmlInitial, /data-thinking-mode="strategic"/, '主设置包含战略审视按钮');
  assert.match(htmlInitial, /90s 宽限/, '战略审视显示 90s 宽限');
  assert.match(htmlInitial, /data-api-preset-save="A"/, '模型通道包含保存预设按钮');

  const bindSettingsControls = (targetApp) => {
    const controls = {
      fastBtn: { dataset: { thinkingMode: 'fast' } },
      strategicBtn: { dataset: { thinkingMode: 'strategic' } },
      baseUrlA: { dataset: { api: 'A.baseUrl' }, value: targetApp.config.apiChannels.A.baseUrl },
      keyA: { dataset: { api: 'A.apiKey' }, value: '' },
      modelA: { dataset: { api: 'A.model' }, value: targetApp.config.apiChannels.A.model },
      tempA: { dataset: { api: 'A.temperature' }, value: String(targetApp.config.apiChannels.A.temperature) },
      rememberA: { dataset: { rememberApiKey: 'A' }, checked: false },
      clearA: { dataset: { clearApiKey: 'A' } },
      presetSelectA: { dataset: { apiPresetSelect: 'A' }, value: targetApp.config.activeApiPresetIds.A || '' },
      presetNameA: { dataset: { apiPresetName: 'A' }, value: '' },
      presetSaveA: { dataset: { apiPresetSave: 'A' } },
      presetUpdateA: { dataset: { apiPresetUpdate: 'A' } },
      presetDeleteA: { dataset: { apiPresetDelete: 'A' } },
      statusA: { textContent: '' },
      warnings: { textContent: '' },
      launchBtn: { disabled: false },
    };
    const singleMap = new Map([
      ['[data-launch-issues]', controls.warnings],
      ['[data-hub-launch]', controls.launchBtn],
      ['[data-api="A.apiKey"]', controls.keyA],
      ['[data-remember-api-key="A"]', controls.rememberA],
      ['[data-api-key-status="A"]', controls.statusA],
      ['[data-api-preset-name="A"]', controls.presetNameA],
    ]);
    const listMap = new Map([
      ['[data-thinking-mode]', [controls.fastBtn, controls.strategicBtn]],
      ['[data-api]', [controls.baseUrlA, controls.keyA, controls.modelA, controls.tempA]],
      ['[data-remember-api-key]', [controls.rememberA]],
      ['[data-clear-api-key]', [controls.clearA]],
      ['[data-api-preset-select]', [controls.presetSelectA]],
      ['[data-api-preset-save]', [controls.presetSaveA]],
      ['[data-api-preset-update]', [controls.presetUpdateA]],
      ['[data-api-preset-delete]', [controls.presetDeleteA]],
    ]);
    targetApp.tabs.settings.bind(
      {
        querySelector: (s) => singleMap.get(s) ?? null,
        querySelectorAll: (s) => listMap.get(s) ?? [],
      },
      {
        saved: targetApp.config,
        stage: targetApp.stage,
        presets: targetApp.profiles,
        persist: () => targetApp.persist(),
        persistPreferences: () => targetApp.persist({ preferencesOnly: true }),
      },
    );
    return controls;
  };

  let ui = bindSettingsControls(app);

  // 1) 切换主设置思考模式为「战略审视」
  ui.strategicBtn.onclick();
  assert.equal(app.config.thinkingMode, 'strategic');

  // 2) 保存第一套 API 预设（DeepSeek 快速，勾选记住 Key）
  ui.baseUrlA.value = 'https://deepseek.example/v1';
  ui.baseUrlA.oninput();
  ui.modelA.value = 'deepseek-chat';
  ui.modelA.oninput();
  ui.tempA.value = '0.4';
  ui.tempA.oninput();
  ui.keyA.value = 'sk-deepseek-secret-111';
  ui.keyA.oninput();
  ui.rememberA.checked = true;
  ui.rememberA.onchange();
  ui.presetNameA.value = 'DeepSeek 日常快速';
  ui.presetSaveA.onclick();

  assert.equal(app.config.apiPresets.length, 1);
  const dsPresetId = app.config.apiPresets[0].id;
  assert.equal(app.config.activeApiPresetIds.A, dsPresetId);

  // 3) 保存第二套 API 预设（Gemini 战略，勾选记住 Key）
  ui = bindSettingsControls(app);
  ui.baseUrlA.value = 'https://gemini.example/v1';
  ui.baseUrlA.oninput();
  assert.equal(app.config.apiChannels.A.apiKey, '', '更换 Base URL 时自动清空旧通道 Key 不串发');
  ui.modelA.value = 'gemini-2.5-pro';
  ui.modelA.oninput();
  ui.tempA.value = '0.7';
  ui.tempA.oninput();
  ui.keyA.value = 'sk-gemini-secret-222';
  ui.keyA.oninput();
  ui.rememberA.checked = true;
  ui.rememberA.onchange();
  ui.presetNameA.value = 'Gemini 深度战略';
  ui.presetSaveA.onclick();

  assert.equal(app.config.apiPresets.length, 2);
  const gmPresetId = app.config.apiPresets[1].id;
  assert.equal(app.config.activeApiPresetIds.A, gmPresetId);

  // 4) 快速切换回第一套预设 -> Base URL / Model / Temperature / Key 全部秒切恢复！
  ui = bindSettingsControls(app);
  ui.presetSelectA.value = dsPresetId;
  ui.presetSelectA.onchange();
  assert.equal(app.config.apiChannels.A.baseUrl, 'https://deepseek.example/v1');
  assert.equal(app.config.apiChannels.A.model, 'deepseek-chat');
  assert.equal(app.config.apiChannels.A.temperature, 0.4);
  assert.equal(app.config.apiChannels.A.apiKey, 'sk-deepseek-secret-111');

  // 5) 再次快速切换到第二套预设 -> 恢复 Gemini 配置与 Key
  ui = bindSettingsControls(app);
  ui.presetSelectA.value = gmPresetId;
  ui.presetSelectA.onchange();
  assert.equal(app.config.apiChannels.A.baseUrl, 'https://gemini.example/v1');
  assert.equal(app.config.apiChannels.A.model, 'gemini-2.5-pro');
  assert.equal(app.config.apiChannels.A.temperature, 0.7);
  assert.equal(app.config.apiChannels.A.apiKey, 'sk-gemini-secret-222');

  // 6) 安全红线校验：常规偏好快照与生涯快照中绝不包含任何明文 API Key
  const v4Raw = records.get('st_miccheck_v4_preferences') || '';
  const v3Raw = records.get('st_miccheck_v3_config') || '';
  assert.doesNotMatch(v4Raw, /sk-deepseek-secret-111|sk-gemini-secret-222|apiKey/);
  assert.doesNotMatch(v3Raw, /sk-deepseek-secret-111|sk-gemini-secret-222|apiKey/);

  // 7) 刷新重开新实例：思考模式、预设列表与当前预设记住的 Key 完整恢复
  const reloaded = makeApp();
  assert.equal(reloaded.config.thinkingMode, 'strategic');
  assert.equal(reloaded.config.apiPresets.length, 2);
  assert.equal(reloaded.config.activeApiPresetIds.A, gmPresetId);
  assert.equal(reloaded.config.apiChannels.A.model, 'gemini-2.5-pro');
  assert.equal(reloaded.config.apiChannels.A.apiKey, 'sk-gemini-secret-222');

  // 8) 更新预设并删除旧预设，确认浏览器中的预设 Key 副本一并彻底销毁
  let uiReloaded = bindSettingsControls(reloaded);
  uiReloaded.modelA.value = 'gemini-2.5-flash';
  uiReloaded.modelA.oninput();
  uiReloaded.presetNameA.value = 'Gemini 极速复盘';
  uiReloaded.presetUpdateA.onclick();
  assert.equal(reloaded.config.apiPresets.find((p) => p.id === gmPresetId)?.model, 'gemini-2.5-flash');
  assert.equal(reloaded.config.apiPresets.find((p) => p.id === gmPresetId)?.name, 'Gemini 极速复盘');

  uiReloaded = bindSettingsControls(reloaded);
  uiReloaded.presetSelectA.value = dsPresetId;
  uiReloaded.presetSelectA.onchange();
  uiReloaded = bindSettingsControls(reloaded);
  assert.equal(records.has(`st_miccheck_remembered_api_key_preset_v1_${dsPresetId}`), true);
  uiReloaded.presetDeleteA.onclick();
  assert.equal(reloaded.config.apiPresets.length, 1);
  assert.equal(reloaded.config.activeApiPresetIds.A, '');
  assert.equal(records.has(`st_miccheck_remembered_api_key_preset_v1_${dsPresetId}`), false, '删除预设时同步清除其浏览器保存的 Key 记录');
});
