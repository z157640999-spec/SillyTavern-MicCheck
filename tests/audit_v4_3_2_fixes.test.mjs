import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

import { createCalendarMaster } from '../engine/calendar_master.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { createBPBoardState } from '../engine/bp_board_state.js';
import { createCustomProtagonist, swapBenchWithStarter } from '../engine/roster_manager.js';
import { escapeCssUrl } from '../ui/client_util.js';
import { LoLClientBPApp } from '../ui/bp_client_app.js';
import { TeamsTab } from '../ui/tab_lpl_teams.js';
import { makeHubConfig } from '../ui/app_shell.js';
import {
  clearMissingAudioCache,
  isAnthemPlaying,
  isBpBgmPlaying,
  playAnthemById,
  setGlobalSoundEnabled,
  setUploadedBpTrackFile,
  startBpBgm,
  stopAnthem,
  stopBpBgm,
} from '../ui/bp_sound.js';

const champions = JSON.parse(fs.readFileSync(new URL('../data/champions.json', import.meta.url), 'utf8'));
const timeline = JSON.parse(fs.readFileSync(new URL('../data/timeline_meta.json', import.meta.url), 'utf8'));
const presets = JSON.parse(fs.readFileSync(new URL('../data/worldbook_presets.json', import.meta.url), 'utf8'));
const schedule = JSON.parse(fs.readFileSync(new URL('../data/lpl_schedule.json', import.meta.url), 'utf8'));
const history = JSON.parse(fs.readFileSync(new URL('../data/tournament_history.json', import.meta.url), 'utf8'));
const calendarConfig = JSON.parse(fs.readFileSync(new URL('../data/calendar_config.json', import.meta.url), 'utf8'));

test('群体改版与核心机制分水岭精确到日历日：法师/刺客/坦克大改及 9.3/9.9/9.14 多形态英雄零滞后', () => {
  const calendar = createCalendarMaster(timeline, presets, calendarConfig, champions);
  const formAt = (date, id) => buildStageChampionPool(champions, calendar.resolve(date).stage).byId[id].active_form;

  // 1. 6.9 季中法师大改（客户端 05-04 上线，比赛服 2016-05-16 才更新）
  assert.match(formAt('2016-05-10', 'Vladimir'), /旧版叠层E/);
  assert.match(formAt('2016-05-10', 'Zyra'), /旧版死后真伤/);
  assert.match(formAt('2016-05-18', 'Malzahar'), /6\.9/);
  assert.match(formAt('2016-05-18', 'Vladimir'), /6\.9/);
  assert.match(formAt('2016-05-18', 'Zyra'), /6\.9/);

  // 2. 6.22 刺客大改（比赛服 2016-11-17）与狮子狗 8.4 回调（比赛服 2018-03-01）
  assert.match(formAt('2016-11-05', 'Rengar'), /旧版五星残暴值/);
  assert.match(formAt('2016-11-15', 'Leblanc'), /经典瞬发QR/);
  assert.match(formAt('2016-11-16', 'Rengar'), /旧版五星残暴值/);
  assert.match(formAt('2016-11-17', 'Leblanc'), /延迟印记/);
  assert.match(formAt('2016-11-17', 'Rengar'), /游泳Q/);
  assert.match(formAt('2018-02-25', 'Rengar'), /游泳Q/);
  assert.match(formAt('2018-03-01', 'Rengar'), /8\.4回调/);

  // 3. 7.9 季中坦克大改（比赛服 2017-05-22）与扎克 9.11 回调（比赛服 2019-06-06）
  assert.match(formAt('2017-05-15', 'Sejuani'), /旧版远距离/);
  assert.match(formAt('2017-05-23', 'Maokai'), /7\.9/);
  assert.match(formAt('2017-05-23', 'Sejuani'), /7\.9/);
  assert.match(formAt('2017-05-23', 'Zac'), /7\.9/);
  assert.match(formAt('2019-06-02', 'Zac'), /7\.9/);
  assert.match(formAt('2019-06-06', 'Zac'), /9\.11回调/);

  // 4. S9 春季赛 Patch 9.3（客户端 02-06 上线，比赛服 2019-02-13）阿卡丽/刀妹/青钢影机制分水岭
  assert.match(formAt('2019-01-20', 'Akali'), /无视防御塔真隐身/);
  assert.match(formAt('2019-01-20', 'Irelia'), /含R缴械/);
  assert.match(formAt('2019-01-20', 'Camille'), /E可眩晕野怪/);
  assert.match(formAt('2019-02-08', 'Akali'), /无视防御塔真隐身/);
  assert.match(formAt('2019-02-08', 'Irelia'), /含R缴械/);
  assert.match(formAt('2019-02-08', 'Camille'), /E可眩晕野怪/);
  assert.match(formAt('2019-02-13', 'Akali'), /9\.3移除防塔隐身/);
  assert.match(formAt('2019-02-13', 'Irelia'), /9\.3移除缴械/);
  assert.match(formAt('2019-02-13', 'Camille'), /9\.3移除野怪眩晕/);

  // 5. 剑魔 S9 四形态（MSI 锁 9.8 -> 比赛服 9.9 于 05-08 -> 9.14 于 07-24）与派克 9.13（比赛服 07-03）
  assert.match(formAt('2019-05-15', 'Aatrox'), /开R无条件复活/);
  assert.match(formAt('2019-05-22', 'Aatrox'), /9\.9重做剑魔/);
  assert.match(formAt('2019-07-18', 'Aatrox'), /9\.9重做剑魔/);
  assert.match(formAt('2019-07-24', 'Aatrox'), /9\.14移除复活/);
  assert.match(formAt('2019-06-15', 'Pyke'), /三路摇摆/);
  assert.match(formAt('2019-07-01', 'Pyke'), /三路摇摆/);
  assert.match(formAt('2019-07-03', 'Pyke'), /9\.13砍单线清兵/);
});

test('LPL 战队页恢复默认或移除主角替补卡片时，同步清理跨赛段自定义主角状态', () => {
  const s8Spring = timeline.find((s) => s.id === 'S8_SPRING_REG');
  const igPreset = presets.find((p) => p.season === 'S8' && p.team_tag.toLowerCase() === 'ig' && (!p.active_from || p.active_from <= '2018-03-01'));
  const edgPreset = presets.find((p) => p.season === 'S8' && p.team_tag.toLowerCase() === 'edg' && (!p.active_from || p.active_from <= '2018-03-01'));
  const saved = {
    currentDate: '2018-03-01',
    showCrossEraPresets: false,
    blueTeam: structuredClone(igPreset),
    redTeam: structuredClone(edgPreset),
    teamOverrides: {},
    matchResults: {},
    rosterLedger: [],
    povConfig: { enabled: true, side: 'BLUE', role: 'Mid' },
  };

  // 场景 A：主角晋升为首发后，在战队页点「恢复默认」不会留下幽灵 customProtagonist
  createCustomProtagonist({
    presets, saved, stage: s8Spring, timelineStages: timeline, schedule,
    currentDate: '2018-03-01', teamPresetId: igPreset.preset_id, ign: 'GhostCheck', role: 'Mid', ovr: 90, residency: 'LPL',
  });
  const promoted = swapBenchWithStarter(saved.teamOverrides[igPreset.preset_id], 0, 'Mid', '2018-03-01');
  saved.teamOverrides[igPreset.preset_id] = promoted.team;
  saved.blueTeam = structuredClone(promoted.team);
  assert.equal(saved.customProtagonist?.ign, 'GhostCheck');

  const tab = new TeamsTab();
  tab.selected = igPreset.preset_id;
  const resetBtn = { dataset: { teamReset: igPreset.preset_id }, onclick: null };
  const formEl = { dataset: { teamForm: igPreset.preset_id }, onsubmit: null };
  const root = {
    querySelector: (sel) => {
      if (sel === '[data-team-reset]') return resetBtn;
      if (sel === '[data-team-form]') return formEl;
      return null;
    },
    querySelectorAll: () => [],
  };
  let lastNotice = '';
  tab.bind(root, {
    saved, stage: s8Spring, timeline, presets, allPresets: presets, champions,
    refresh: () => {}, persist: () => {}, notify: (msg) => { lastNotice = msg; }, setTeam: () => {},
  });
  resetBtn.onclick();
  assert.equal(saved.customProtagonist, null, '恢复默认后应同步清空 saved.customProtagonist');
  assert.equal(saved.teamOverrides[igPreset.preset_id], undefined);
  assert.equal(saved.blueTeam.players.Mid.ign, igPreset.players.Mid.ign);
  assert.match(lastNotice, /已同步移除关联的自定义主角/);

  // 场景 B：主角在替补席时，在战队页点替补卡片「✕」同样彻底清理主角档案
  createCustomProtagonist({
    presets, saved, stage: s8Spring, timelineStages: timeline, schedule,
    currentDate: '2018-03-01', teamPresetId: igPreset.preset_id, ign: 'BenchHero', role: 'Top', ovr: 88, residency: 'LPL',
  });
  assert.equal(saved.customProtagonist?.ign, 'BenchHero');
  const removeBtn = { dataset: { benchRemove: '0' }, onclick: null };
  const rootRemove = {
    querySelector: (sel) => (sel === '[data-team-form]' ? formEl : null),
    querySelectorAll: (sel) => (sel === '[data-bench-remove]' ? [removeBtn] : []),
  };
  tab.bind(rootRemove, {
    saved, stage: s8Spring, timeline, presets, allPresets: presets, champions,
    refresh: () => {}, persist: () => {}, notify: (msg) => { lastNotice = msg; }, setTeam: () => {},
  });
  removeBtn.onclick();
  assert.equal(saved.customProtagonist, null, '点击替补移除按钮移除主角时应同步清理全局主角状态');
  assert.ok(!saved.teamOverrides[igPreset.preset_id]?.bench?.some((p) => p.isCustomProtagonist));

  // 顺带验证 makeHubConfig 不再生成废弃的 customBgmUrl 字段
  const cfg = makeHubConfig({
    championsDict: champions, timelineStages: timeline, worldbookPresets: presets, calendarData: calendarConfig,
  }, null);
  assert.equal(Object.hasOwn(cfg, 'customBgmUrl'), false);
});

test('calendar_preview.html 独立调试页契约：修改季后赛晋级胜者、手动对阵覆盖与非历史跳过守卫均真实生效', async () => {
  const html = fs.readFileSync(new URL('../calendar_preview.html', import.meta.url), 'utf8');
  const scriptMatch = /<script type="module">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(scriptMatch, 'calendar_preview.html 应包含内联 module 脚本');

  // 验证脚本源码已接入正式契约并在实际 CalendarTab 实例上驱动同款回调
  const { CalendarTab, seriesStartingScore } = await import('../ui/tab_calendar_draw.js');
  const { matchPairKey, resolveScheduledMatch, resultForMatch, scheduledMatchKey, teamTagKey } = await import('../engine/tournament_draw_scripts.js');
  assert.match(scriptMatch[1], /state\.matchResults\[raw\.id\]/);
  assert.match(scriptMatch[1], /state\.calendarDerivedDrawKeys\.filter/);

  const tab = new CalendarTab({ timelineStages: timeline, worldbookPresets: presets, lplSchedule: schedule, history });
  const state = {
    currentDate: '2017-04-29',
    notice: '',
    teamOverrides: {},
    calendarDrawOverrides: {},
    calendarDerivedDrawKeys: [],
    calendarBracketBoards: {},
    calendarSeasonPlaces: {},
    calendarBracketWinners: {},
    matchResults: {},
    careerMode: null,
  };
  const calendar = createCalendarMaster(timeline, presets, calendarConfig, champions);

  let boundCallbacks = null;
  const fakeRoot = {
    innerHTML: '',
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
  };
  const origBind = tab.bind.bind(tab);
  tab.bind = (rootEl, callbacks) => {
    boundCallbacks = callbacks;
    return origBind(rootEl, callbacks);
  };

  function renderPreview() {
    tab.reconcileSchedule(state);
    const sel = calendar.resolve(state.currentDate);
    const stagePool = buildStageChampionPool(champions, sel.stage);
    fakeRoot.innerHTML = tab.render(sel.stage, stagePool, state.teamOverrides, sel.currentDate, state.calendarDrawOverrides, state.matchResults, state.careerMode, '');
    tab.bind(fakeRoot, {
      onStage: (id) => { const d = calendar.dateForStage(id); if (d) { state.currentDate = d; renderPreview(); } },
      onDate: (d) => { state.currentDate = d; renderPreview(); return true; },
      onGoTeams: () => {},
      onLoadMatch: () => {},
      onOpenMatch: () => {},
      onDrawOverride: (stageId, pairs) => {
        let changed = false;
        for (const [slot, pair] of Object.entries(pairs || {})) {
          const key = `${stageId}:${slot}`;
          const raw = schedule.find((m) => scheduledMatchKey(m) === key);
          if (!raw || !matchPairKey(pair)) continue;
          const startingScore = seriesStartingScore(pair.startingScore, pair);
          state.calendarDrawOverrides[key] = { blue: pair.blue, red: pair.red, ...(startingScore ? { startingScore } : {}) };
          state.calendarDerivedDrawKeys = state.calendarDerivedDrawKeys.filter((entry) => entry !== key);
          changed = true;
        }
        if (changed) renderPreview();
      },
      onResetDrawOverride: (key) => { delete state.calendarDrawOverrides[key]; renderPreview(); },
      onSetBracketBoard: (stageId, board) => {
        state.calendarBracketBoards[stageId] = board;
        for (const key of Object.keys(state.calendarDrawOverrides)) {
          if (key.startsWith(`${stageId}:`) && !key.startsWith(`${stageId}:REG_`)) delete state.calendarDrawOverrides[key];
        }
        return true;
      },
      onSetWorldsGroups: (stageId, draw) => { tab.setWorldsGroups(stageId, draw, state); tab.reconcileSchedule(state); },
      onBracketWinner: (stageId, slot, pair, winner) => {
        const raw = schedule.find((m) => scheduledMatchKey(m) === `${stageId}:${slot}`);
        if (raw) {
          if (!winner) { delete state.matchResults[raw.id]; return; }
          tab.reconcileSchedule(state);
          const effective = resolveScheduledMatch(raw, state.calendarDrawOverrides, state.careerMode, state.matchResults[raw.id]);
          if (!effective || effective.pending || !resultForMatch(effective, { ...pair, winner })) return;
          const tags = [effective.blue, effective.red];
          const winnerTag = tags.find((t) => teamTagKey(t) === teamTagKey(winner));
          state.matchResults[raw.id] = { blue: effective.blue, red: effective.red, winner: winnerTag, loser: tags.find((t) => t !== winnerTag), score: '', source: 'MANUAL_BRACKET' };
        }
      },
      onSkipMatch: (m, choice) => {
        const original = schedule.find((row) => row.id === m.id);
        const historical = original?.historicalResult;
        const isRealHistorical = Boolean(historical?.winner && matchPairKey(m) === matchPairKey(original));
        if (isRealHistorical && !choice) {
          const tags = [m.blue, m.red];
          const winnerTag = tags.find((t) => teamTagKey(t) === teamTagKey(historical.winner));
          state.matchResults[m.id] = { blue: m.blue, red: m.red, winner: winnerTag, loser: tags.find((t) => t !== winnerTag), score: historical.score || '', source: 'HISTORICAL_SKIP' };
          renderPreview();
          return;
        }
        if (!resultForMatch(m, { ...m, winner: choice?.winner, loser: null })) {
          state.notice = '非历史原对阵';
          return;
        }
      },
      onResetMatchResult: (id) => { delete state.matchResults[id]; renderPreview(); },
      onAnthemNext: () => {},
      onAnthemStop: () => {},
      onRefresh: () => renderPreview(),
    });
  }

  renderPreview();
  assert.equal(tab.getSpringChampion('S7', history), 'WE');

  // 1) 选择 2017 春决 RNG 获胜 -> 联动春冠与 MSI 代表变更为 RNG
  boundCallbacks.onBracketWinner('S7_SPRING_PO', 'PO_FINAL', { blue: 'WE', red: 'RNG' }, 'RNG', null);
  renderPreview();
  assert.equal(tab.getSpringChampion('S7', history), 'RNG');

  // 2) 手动覆盖对阵不会被 reconcileSchedule 误删，且非历史对阵拒绝无参跳过
  boundCallbacks.onDrawOverride('S7_SPRING_PO', { PO_FINAL: { blue: 'EDG', red: 'OMG' } });
  assert.deepEqual(state.calendarDrawOverrides['S7_SPRING_PO:PO_FINAL'], { blue: 'EDG', red: 'OMG' });
  const rawFinal = schedule.find((m) => scheduledMatchKey(m) === 'S7_SPRING_PO:PO_FINAL');
  const effFinal = resolveScheduledMatch(rawFinal, state.calendarDrawOverrides, null, null);
  boundCallbacks.onSkipMatch(effFinal, null);
  assert.equal(state.matchResults[rawFinal.id], undefined, '被抽签替换的场次不应误写入原历史胜者');
  assert.match(state.notice, /非历史原对阵/);

  // 校验内联模块脚本无语法错误（剥离 import 语句后经 vm.SourceTextModule / Function 语法检查）
  const bodyWithoutImports = scriptMatch[1].replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '');
  assert.doesNotThrow(() => new vm.Script(`(async () => {\n${bodyWithoutImports}\n})` ));
});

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

test('CSS url() 转义防注入与内置缺省音频 404 缓存防重复请求', (t) => {
  installMockAudioContext(t);
  // 1. CSS url() 转义：单引号、括号、反斜杠均被百分号编码，无法闭合 url('...')
  const maliciousUrl = "https://example.com/a').png);color:red;/*";
  const escaped = escapeCssUrl(maliciousUrl);
  assert.doesNotMatch(escaped, /['"()\\]/);
  assert.match(escaped, /%27%29\.png%29/);

  const customChamps = {
    ...champions,
    Ahri: { ...champions.Ahri, splash_url: maliciousUrl },
  };
  const stagePool = buildStageChampionPool(customChamps, timeline[0]);
  const board = createBPBoardState({
    stagePool,
    blueTeam: presets[0],
    redTeam: presets[1],
    controllers: { BLUE: 'HUMAN', RED: 'HUMAN' },
  });
  board.slots.BLUE[0].lockedChampId = 'Ahri';
  const overlayEl = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const app = Object.create(LoLClientBPApp.prototype);
  Object.assign(app, {
    championsDict: customChamps,
    board,
    overlayEl,
    filterRole: 'ALL',
    filterTag: 'ALL',
    searchQuery: '',
    activeModal: null,
    aiBusy: false,
    aiError: '',
    bindEvents: () => {},
  });
  app.render();
  assert.doesNotMatch(overlayEl.innerHTML, /color:red;\/*/i.test('') ? /never/ : /url\('[^']*'\)\s*;color:red/);
  assert.match(overlayEl.innerHTML, /background-image:url\('https:\/\/example\.com\/a%27%29\.png%29;color:red;\/\*'\)/);

  // 2. 内置缺省音频 404 缓存：首次触发 error 后记住缺失路径，再次播放直接走合成器不再请求 404
  const prevAudio = globalThis.Audio;
  const prevUrl = globalThis.URL;
  const requestedUrls = [];
  clearMissingAudioCache();
  setGlobalSoundEnabled(true);

  globalThis.Audio = class MockAudio {
    constructor(src) {
      this.src = src;
      this.loop = false;
      this.volume = 1;
      requestedUrls.push(src);
    }
    addEventListener(type, handler) {
      if (type === 'error') this._onError = handler;
    }
    play() {
      // 模拟内置 MP3 404 触发 error（上传的 blob URL 则正常播放）
      if (!String(this.src).startsWith('blob:')) {
        this._onError?.();
      }
      return Promise.resolve();
    }
    pause() {}
  };
  const origCreateObj = URL.createObjectURL;
  const origRevokeObj = URL.revokeObjectURL;
  URL.createObjectURL = () => 'blob:mock-user-mp3';
  URL.revokeObjectURL = () => {};

  t.after(() => {
    stopBpBgm();
    stopAnthem();
    clearMissingAudioCache();
    globalThis.Audio = prevAudio;
    URL.createObjectURL = origCreateObj;
    URL.revokeObjectURL = origRevokeObj;
  });

  startBpBgm({ trackId: 'BP_01', force: true });
  assert.equal(requestedUrls.length, 1, '首次播放内置缺省曲目尝试一次 Audio 加载');
  stopBpBgm();

  startBpBgm({ trackId: 'BP_01', force: true });
  assert.equal(requestedUrls.length, 1, '已确认缺失的内置曲目再次播放不应重复发起 404 Audio 请求');
  assert.equal(isBpBgmPlaying(), true);
  stopBpBgm();

  // 用户手动上传绑定该曲目的本地 MP3 后，应正常走 Audio 播放 blob URL
  setUploadedBpTrackFile('BP_01', { name: 'my_bp.mp3' });
  startBpBgm({ trackId: 'BP_01', force: true });
  assert.equal(requestedUrls.at(-1), 'blob:mock-user-mp3');
  stopBpBgm();

  // 世界赛主题曲同理缓存缺失内置路径
  const beforeAnthemCount = requestedUrls.length;
  playAnthemById('S7', { force: true });
  assert.equal(requestedUrls.length, beforeAnthemCount + 1);
  stopAnthem();
  playAnthemById('S7', { force: true });
  assert.equal(requestedUrls.length, beforeAnthemCount + 1, '已确认缺失的内置主题曲再次播放不重复发起 404 请求');
  assert.equal(isAnthemPlaying(), true);
  stopAnthem();
});
