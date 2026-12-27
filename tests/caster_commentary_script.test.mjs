import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import test from 'node:test';

import {
  commitTurnAction,
  completeBPBoard,
  createBPBoardState,
} from '../engine/bp_board_state.js';
import { getAvailableCasters } from '../engine/caster_data.js';
import { createCalendarMaster } from '../engine/calendar_master.js';
import {
  analyzeDraftForCommentary,
  buildCommentaryScriptSection,
  detectLoadoutInnovations,
  isInternationalStage,
  listCommentaryDeskOptions,
  resolveCommentaryDesk,
} from '../engine/caster_commentary.js';
import { buildTavernBPDirective, buildTavernCommentaryDirective } from '../engine/directive_builder.js';
import {
  setSlotSummonerSpell,
  swapSlotSummonerSpells,
  updateSlotRuneConfig,
} from '../engine/loadout_rules.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { createPreviewServer } from '../dev_server.mjs';
import { LoLClientBPApp } from '../ui/bp_client_app.js';

const loadJson = (relPath) => JSON.parse(readFileSync(new URL(`../${relPath}`, import.meta.url), 'utf8'));
const championsDict = loadJson('data/champions.json');
const timelineStages = loadJson('data/timeline_meta.json');
const worldbookPresets = loadJson('data/worldbook_presets.json');

function makeStage(stageId, currentDate = null) {
  const base = timelineStages.find((s) => s.id === stageId);
  assert.ok(base, `找不到赛段 ${stageId}`);
  return currentDate ? { ...base, currentDate } : { ...base };
}

function makeCompletedBoard(stageId, { currentDate = null, bluePresetId = null, redPresetId = null } = {}) {
  const stage = makeStage(stageId, currentDate);
  const stagePool = buildStageChampionPool(championsDict, stage);
  const seasonTeams = worldbookPresets.filter((p) => p.season === stage.season);
  const blueTeam = structuredClone(
    (bluePresetId && worldbookPresets.find((p) => p.preset_id === bluePresetId))
    || seasonTeams.find((p) => p.region === 'LPL')
    || worldbookPresets[0],
  );
  const redTeam = structuredClone(
    (redPresetId && worldbookPresets.find((p) => p.preset_id === redPresetId))
    || seasonTeams.find((p) => p.preset_id !== blueTeam.preset_id)
    || worldbookPresets[1],
  );
  const board = createBPBoardState({
    stagePool,
    blueTeam,
    redTeam,
    userSide: 'BLUE',
    povRole: 'Mid',
  });
  const poolIds = stagePool.available.map((c) => c.id);
  let cursor = 0;
  while (board.phase === 'DRAFTING') {
    const turn = board.turns[board.turnCursor];
    const picks = [];
    while (picks.length < turn.slots.length) {
      const cid = poolIds[cursor++];
      if (!board.usedChampionIds.has(cid)) picks.push(cid);
    }
    commitTurnAction(board, { championIds: picks });
  }
  completeBPBoard(board);
  return board;
}

class NodeStub extends EventTarget {
  selectors = new Map();
  selectorLists = new Map();
  dataset = {};
  value = '';
  textContent = '';
  classes = new Set();
  _innerHTML = '';
  classList = {
    contains: (x) => this.classes.has(x),
    add: (x) => this.classes.add(x),
    remove: (x) => this.classes.delete(x),
  };
  get innerHTML() { return this._innerHTML; }
  set innerHTML(val) {
    this._innerHTML = String(val ?? '');
    // 模拟真实浏览器 innerHTML 重绘销毁旧子节点（避免旧监听器在 Node EventTarget 链表中累积）
    this.selectors.clear();
    this.selectorLists.clear();
  }
  querySelector = (sel) => {
    if (this._innerHTML) {
      const idMatch = sel.match(/^#([a-zA-Z0-9_-]+)$/);
      if (idMatch && !this._innerHTML.includes(`id="${idMatch[1]}"`)) return null;
    }
    if (!this.selectors.has(sel)) this.selectors.set(sel, new NodeStub());
    return this.selectors.get(sel);
  };
  querySelectorAll = (sel) => this.selectorLists.get(sel) ?? [];
  append() {}
  appendChild() {}
  insertAdjacentHTML() {}
  setAttribute() {}
  focus() {}
  select() {}
  remove() {}
}

test('1. S6–S9 LPL 解说逐年史实与零穿越校验', () => {
  const ids = (opts) => new Set(getAvailableCasters(opts).map((c) => c.id));

  // S6 (2016-03-10)
  const s6 = ids({ season: 'S6', date: '2016-03-10', isInternational: false });
  for (const ok of ['wawa', 'miller', 'changmao', 'remember', 'zeyuan', 'suxiaoyan', 'zhihuan', 'haokai']) {
    assert.ok(s6.has(ok), `S6 应包含 ${ok}`);
  }
  for (const banned of ['wangduoduo', 'cat', 'tongxi', '957', 'zitai', 'rita', 'shiyi']) {
    assert.ok(!s6.has(banned), `S6 严禁出现 ${banned}`);
  }

  // S7 春季 (2017-03-10)：已有 Rita/十一，严禁出现王多多/Cat/瞳夕
  const s7Spring = ids({ season: 'S7', date: '2017-03-10', isInternational: false });
  assert.ok(s7Spring.has('rita'));
  assert.ok(s7Spring.has('shiyi'));
  assert.ok(s7Spring.has('suxiaoyan'));
  for (const banned of ['wangduoduo', 'yutong', 'cat', 'tongxi', '957', 'zitai']) {
    assert.ok(!s7Spring.has(banned), `S7 春季严禁出现 ${banned}`);
  }

  // S7 夏季/世界赛 (2017-10-15)：已有王多多/雨童，仍严禁 Cat/瞳夕
  const s7Worlds = ids({ season: 'S7', date: '2017-10-15', isInternational: false });
  assert.ok(s7Worlds.has('wangduoduo'));
  assert.ok(s7Worlds.has('yutong'));
  assert.ok(s7Worlds.has('suxiaoyan'));
  for (const banned of ['cat', 'fireloli', 'tongxi', '957', 'zitai']) {
    assert.ok(!s7Worlds.has(banned), `S7 世界赛严禁出现 ${banned}`);
  }

  // S8 夏季/世界赛 (2018-10-20)：已有 Cat/爱萝莉，严禁已离职苏小妍与未出道瞳夕
  const s8Worlds = ids({ season: 'S8', date: '2018-10-20', isInternational: false });
  assert.ok(s8Worlds.has('cat'));
  assert.ok(s8Worlds.has('fireloli'));
  assert.ok(!s8Worlds.has('suxiaoyan'), '2018-02-06 后严禁出现苏小妍');
  assert.ok(!s8Worlds.has('tongxi'), 'S8 严禁出现瞳夕');

  // S9 (2019-10-15)：已有瞳夕/Cat/王多多/957/姿态，严禁苏小妍/Monte&DoA/Deficio/叉烧
  const s9All = ids({ season: 'S9', date: '2019-10-15', isInternational: true });
  for (const ok of ['tongxi', 'cat', 'wangduoduo', '957', 'zitai', 'captainflowers', 'ls', 'papasmithy', 'cloudtemplar']) {
    assert.ok(s9All.has(ok), `S9 世界赛应包含 ${ok}`);
  }
  for (const banned of ['suxiaoyan', 'monte_doa', 'deficio', 'chashao', 'jatt']) {
    assert.ok(!s9All.has(banned), `S9 严禁出现 ${banned}`);
  }
});

test('2. 国内赛 vs 世界赛/MSI 外区外号解说校验（AUTO / LPL_ONLY / INTL_NICKNAME）', () => {
  // LPL 常规赛不会混入外区解说，即使传入 INTL_NICKNAME 也自动回退 LPL_ONLY
  const lplBoard = makeCompletedBoard('S8_SUMMER_REG', { currentDate: '2018-07-20' });
  assert.equal(isInternationalStage(lplBoard.stagePool.stage), false);
  const lplDesk = resolveCommentaryDesk(lplBoard, { commentaryMode: 'AUTO' });
  assert.equal(lplDesk.intlDesk.length, 0);
  assert.ok(lplDesk.primaryDesk.every((c) => c.region === 'LPL'));
  const lplFallback = resolveCommentaryDesk(lplBoard, { commentaryMode: 'INTL_NICKNAME' });
  assert.equal(lplFallback.effectiveMode, 'LPL_ONLY');
  assert.ok(lplFallback.primaryDesk.every((c) => c.region === 'LPL'));

  // S6 世界赛：AUTO 模式下带 LPL 官方 + 外区外号解说（含 S6 合法外区解说，绝不含 S7+ 咆哮哥或 S8+ 鬼书警察）
  const s6Worlds = makeCompletedBoard('S6_WORLDS', {
    currentDate: '2016-10-15',
    bluePresetId: 'S6_EDG',
    redPresetId: 'S6_SKT',
  });
  assert.equal(isInternationalStage(s6Worlds.stagePool.stage), true);
  const s6Auto = resolveCommentaryDesk(s6Worlds, { commentaryMode: 'AUTO' });
  assert.ok(s6Auto.primaryDesk.length >= 2 && s6Auto.primaryDesk.every((c) => c.region === 'LPL'));
  assert.equal(s6Auto.intlDesk.length, 2);
  assert.ok(s6Auto.intlDesk.every((c) => c.region !== 'LPL'));
  for (const c of [...s6Auto.primaryDesk, ...s6Auto.intlDesk]) {
    assert.ok(!['captainflowers', 'ls', 'vedius', 'wangduoduo', 'cat', 'tongxi'].includes(c.id), `S6 世界赛不应出现 ${c.id}`);
  }

  // S9 世界赛：LPL_ONLY vs INTL_NICKNAME
  const s9Worlds = makeCompletedBoard('S9_WORLDS', {
    currentDate: '2019-10-20',
    bluePresetId: 'S9_FPX',
    redPresetId: 'S9_G2',
  });
  const s9LplOnly = resolveCommentaryDesk(s9Worlds, { commentaryMode: 'LPL_ONLY' });
  assert.equal(s9LplOnly.intlDesk.length, 0);
  assert.ok(s9LplOnly.primaryDesk.every((c) => c.region === 'LPL'));

  const s9Intl = resolveCommentaryDesk(s9Worlds, { commentaryMode: 'INTL_NICKNAME' });
  assert.equal(s9Intl.effectiveMode, 'INTL_NICKNAME');
  assert.ok(s9Intl.primaryDesk.length >= 2);
  assert.ok(s9Intl.primaryDesk.every((c) => c.region !== 'LPL'));
  assert.ok(s9Intl.primaryDesk.every((c) => !['monte_doa', 'deficio', 'chashao', 'jatt'].includes(c.id)));
  const s9Script = buildCommentaryScriptSection(s9Worlds, { commentaryMode: 'INTL_NICKNAME' });
  assert.match(s9Script, /咆哮哥|光头哥|老爹|鬼书警察|云神|韩国咆哮帝|欧洲戏精|龙哥|猫猫姐|北美老哥|吨伤害/);

  // 回归：高位 32-bit 哈希种子（如 GAM vs FNC）下不得因有符号右移产生负下标 undefined
  const gamFnc = makeCompletedBoard('S9_WORLDS', {
    currentDate: '2019-10-20',
    bluePresetId: 'S9_GAM',
    redPresetId: 'S9_FNC',
  });
  for (let variant = 0; variant < 16; variant += 1) {
    for (const mode of ['AUTO', 'LPL_ONLY', 'INTL_NICKNAME']) {
      const desk = resolveCommentaryDesk(gamFnc, { commentaryMode: mode, commentaryVariant: variant });
      assert.ok(desk.primaryDesk.length >= 2 && desk.primaryDesk.every((c) => c && c.name));
      assert.ok(desk.intlDesk.every((c) => c && c.name));
    }
  }
  const gamFncDirective = buildTavernCommentaryDirective(gamFnc);
  assert.ok(!gamFncDirective.includes('undefined'));
});

test('3. 解说阵容解读个性化校验（无 undefined、含实际英雄与防剧透红线）', () => {
  const board = makeCompletedBoard('S9_WORLDS', { currentDate: '2019-10-25' });
  const desk = resolveCommentaryDesk(board, { commentaryMode: 'AUTO' });
  const analysis = analyzeDraftForCommentary(board, desk);
  assert.equal(analysis.blueProfile.picks.length, 5);
  assert.equal(analysis.redProfile.picks.length, 5);
  assert.equal(analysis.primaryAngles.length, desk.primaryDesk.length);

  const section = buildCommentaryScriptSection(board, { commentaryMode: 'AUTO' });
  assert.ok(!section.includes('undefined'), '解说脚本严禁出现 undefined');
  assert.match(section, /### 三、 BP 后·开局前解说席点评脚本/);
  assert.match(section, /严禁提前剧透尚未开打的比赛胜负/);
  for (const caster of desk.primaryDesk) {
    assert.ok(section.includes(caster.displayName), `脚本应包含解说 ${caster.displayName}`);
  }
  const firstBlueChamp = board.stagePool.byId[board.slots.BLUE[0].lockedChampId].name_cn;
  assert.ok(section.includes(firstBlueChamp), `脚本应提及蓝方实际所选英雄 ${firstBlueChamp}`);
});

test('4. 符文科研 & 非常规召唤师技能精准检测（D/F 互换不误判，真改动精准点名）', () => {
  // 4a. S8 仅互换 D/F 键位不误判
  const boardS8 = makeCompletedBoard('S8_WORLDS', { currentDate: '2018-10-20' });
  const baseCheck = detectLoadoutInnovations(boardS8);
  assert.equal(baseCheck.hasInnovations, false, '默认配装不应误报科研');

  swapSlotSummonerSpells(boardS8, 'BLUE', 0); // 上单 D/F 互换
  const afterSwap = detectLoadoutInnovations(boardS8);
  assert.equal(afterSwap.hasInnovations, false, '单纯 D/F 键互换绝不应误判为非常规召唤师技能');

  // 4b. 真实改带非常规技能与科研基石/小符文（上单改引燃 + 偷钱行窃预兆；ADC 改净化；中单改惩戒）
  setSlotSummonerSpell(boardS8, 'BLUE', 0, 'F', 'Ignite');
  updateSlotRuneConfig(boardS8, 'BLUE', 0, {
    keystoneId: 'kleptomancy',
    secondaryTreeId: 'RESOLVE',
    secondaryMinors: ['demolish', 'bone_plating'],
  });
  setSlotSummonerSpell(boardS8, 'BLUE', 3, 'F', 'Cleanse');
  setSlotSummonerSpell(boardS8, 'RED', 2, 'F', 'Smite');

  const detected = detectLoadoutInnovations(boardS8);
  assert.equal(detected.hasInnovations, true);
  assert.ok(detected.innovations.length >= 3);
  const topInno = detected.innovations.find((x) => x.side === 'BLUE' && x.role === 'Top');
  const adcInno = detected.innovations.find((x) => x.side === 'BLUE' && x.role === 'ADC');
  const midInno = detected.innovations.find((x) => x.side === 'RED' && x.role === 'Mid');
  assert.ok(topInno?.spellChange?.includes('引燃'));
  assert.ok(topInno?.runeChange?.includes('行窃预兆'));
  assert.ok(adcInno?.spellChange?.includes('净化'));
  assert.ok(midInno?.spellChange?.includes('惩戒'));

  const scriptS8 = buildCommentaryScriptSection(boardS8, { commentaryMode: 'AUTO' });
  assert.match(scriptS8, /符文科研与非常规召唤师技能解说焦点/);
  assert.ok(scriptS8.includes(topInno.ign));
  assert.ok(scriptS8.includes('行窃预兆'));
  assert.ok(scriptS8.includes('净化'));
  assert.ok(scriptS8.includes('惩戒'));

  // 4c. S6 经典符文页科研检测
  const boardS6 = makeCompletedBoard('S6_WORLDS', { currentDate: '2016-10-15' });
  const targetRunePage = boardS6.slots.BLUE[2].loadout.runePageId === 'ap_ms_roam' ? 'ad_pen_bruiser' : 'ap_ms_roam';
  updateSlotRuneConfig(boardS6, 'BLUE', 2, { runePageId: targetRunePage });
  const s6Inno = detectLoadoutInnovations(boardS6);
  assert.equal(s6Inno.hasInnovations, true);
  assert.ok(s6Inno.innovations.some((x) => x.side === 'BLUE' && x.role === 'Mid' && x.runeChange?.includes('经典符文页')));
});

test('5. 独立接续结构与隐藏规则校验：BP 与解说正文严格分离，slot.loadout 为空时静默粘贴全员默认配装 + 锁死规则', () => {
  const board = makeCompletedBoard('S9_SUMMER_PO', { currentDate: '2019-09-05' });
  // 故意清空全部 10 人的 slot.loadout，模拟玩家完全不碰整备台直接生成正文
  for (const side of ['BLUE', 'RED']) {
    for (const slot of board.slots[side]) {
      slot.loadout = null;
    }
  }

  // 5a. 主 BP 正文指令保持纯粹独立，不把解说席点评脚本合并进去
  const bpDirective = buildTavernBPDirective(board);
  assert.ok(!bpDirective.includes('undefined'), 'BP 指令中不应出现 undefined');
  assert.doesNotMatch(bpDirective, /B[Pp] 后·开局前解说席点评脚本/, 'BP 主指令不得强行合并解说脚本');
  assert.match(bpDirective, /### 五、 正文文学描写要求/);
  assert.match(bpDirective, /技能与符文锁死规则/);
  assert.match(bpDirective, /严禁擅自更改、替换或凭空编造其他召唤师技能、基石天赋或符文配置/);

  // 第四节五人对位总表应静默完整贴出全部 10 人的 [技能: ...｜天赋符文: ...]
  const bpLoadoutMatches = bpDirective.match(/\[技能:\s*[^\]｜]+｜天赋符文:\s*[^\]]+\]/g) || [];
  assert.equal(bpLoadoutMatches.length, 10, `BP 指令应静默粘贴全部 10 人的默认技能与符文，实际匹配 ${bpLoadoutMatches.length} 处`);

  // 且不应污染原 board.slots（非破坏性读取）
  assert.equal(board.slots.BLUE[0].loadout, null);

  // 5b. 独立的接续解说正文脚本（接在 BP 正文之后发送）
  const commentaryDirective = buildTavernCommentaryDirective(board);
  assert.ok(!commentaryDirective.includes('undefined'), '解说指令中不应出现 undefined');
  assert.match(commentaryDirective, /系统导演指令（续）：BP 后的开局前解说席点评正文脚本/);
  assert.match(commentaryDirective, /承接上一轮刚结束的 BP 正文/);
  assert.match(commentaryDirective, /### 三、 BP 后·开局前解说席点评脚本/);
  assert.match(commentaryDirective, /全部十名选手的召唤师技能与当季天赋\/符文均为当期职业赛场标准常规配置/);
  assert.match(commentaryDirective, /技能与符文锁死规则/);
  const commentaryLoadoutMatches = commentaryDirective.match(/\[技能:\s*[^\]｜]+｜天赋符文:\s*[^\]]+\]/g) || [];
  assert.equal(commentaryLoadoutMatches.length, 10, `解说脚本也应静默贴出全部 10 人的锁死技能与符文，实际匹配 ${commentaryLoadoutMatches.length} 处`);
});

test('6. 导出弹窗两步接续/可跳过 UI 交互与 dev_server.mjs 路由白名单校验', async () => {
  // 6a. UI 导出弹窗：默认停在第一步 BP 正文，可点「下一步：解说脚本」进入第二步切换/换搭档，也可一键「跳过解说」
  const prevDoc = globalThis.document;
  const prevStorage = globalThis.localStorage;
  try {
    const store = new Map();
    globalThis.localStorage = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    };
    const rootStub = new NodeStub();
    globalThis.document = {
      body: new NodeStub(),
      createElement: () => new NodeStub(),
      getElementById: () => null,
    };

    const app = new LoLClientBPApp({
      championsDict,
      timelineStages,
      worldbookPresets,
    });
    app.board = makeCompletedBoard('S9_WORLDS', {
      currentDate: '2019-10-20',
      bluePresetId: 'S9_FPX',
      redPresetId: 'S9_G2',
    });
    app.overlayEl = rootStub;
    app.activeModal = 'EXPORT';
    app.exportStep = 'BP';
    app.render();

    // 第一步：纯净 BP 正文 + 下一步按钮 + 跳过解说按钮
    assert.match(rootStub.innerHTML, /mc-export-next-commentary/);
    assert.match(rootStub.innerHTML, /mc-export-skip-commentary/);
    assert.doesNotMatch(app.getActiveExportText(), /B[Pp] 后·开局前解说席点评脚本/);

    // 进入第二步：独立接续解说正文脚本
    rootStub.querySelector('#mc-export-next-commentary').dispatchEvent(new Event('click'));
    assert.equal(app.exportStep, 'COMMENTARY');
    assert.match(rootStub.innerHTML, /mc-export-commentary-mode/);
    assert.match(rootStub.innerHTML, /mc-export-reroll-casters/);
    assert.match(rootStub.innerHTML, /国际赛联合席/);
    assert.match(rootStub.innerHTML, /外区外号解说主舞台视角/);

    const beforeCommentary = app.getActiveExportText();
    assert.match(beforeCommentary, /系统导演指令（续）/);

    // 切换到外区外号解说主舞台视角
    const modeSelect = rootStub.querySelector('#mc-export-commentary-mode');
    modeSelect.value = 'INTL_NICKNAME';
    modeSelect.dispatchEvent(new Event('change'));
    assert.equal(app.exportCommentaryMode, 'INTL_NICKNAME');
    const intlText = app.getActiveExportText();
    assert.notEqual(intlText, beforeCommentary);
    assert.match(intlText, /外区外号解说主舞台席/);

    // 点击换一组搭档按钮
    rootStub.querySelector('#mc-export-reroll-casters').dispatchEvent(new Event('click'));
    assert.equal(app.exportCommentaryVariant, 1);
    const rerolledText = app.getActiveExportText();
    assert.notEqual(rerolledText, intlText);

    // 点击「跳过解说」直接标记跳过并关闭导出弹窗
    rootStub.querySelector('#mc-export-skip-commentary').dispatchEvent(new Event('click'));
    assert.equal(app.exportCommentarySkipped, true);
    assert.equal(app.activeModal, null);
  } finally {
    globalThis.document = prevDoc;
    globalThis.localStorage = prevStorage;
  }

  // 6b. dev_server.mjs 白名单路由校验
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address();
    for (const assetPath of ['/engine/caster_data.js', '/engine/caster_commentary.js', '/engine/champion_classes.js']) {
      const status = await new Promise((resolve, reject) => {
        const req = http.request({
          hostname: '127.0.0.1',
          port,
          path: assetPath,
          method: 'HEAD',
          headers: { connection: 'close' },
        }, (res) => {
          res.resume();
          resolve(res.statusCode);
        });
        req.on('error', reject);
        req.end();
      });
      assert.equal(status, 200, `${assetPath} 应被 dev_server.mjs 公开允许访问`);
    }
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('7. 全部真实赛程解说席避开参赛人员，连续换搭档不会重复', () => {
  const calendar = createCalendarMaster(
    timelineStages,
    worldbookPresets,
    loadJson('data/calendar_config.json'),
    championsDict,
  );
  const schedule = loadJson('data/lpl_schedule.json');
  const conflicts = [];
  const repeatedDesks = [];
  let checked = 0;
  for (const row of schedule) {
    const resolved = calendar.resolve(row.date);
    const rosters = resolved.profiles();
    const blueTeam = rosters.find((team) => team.team_tag === row.blue);
    const redTeam = rosters.find((team) => team.team_tag === row.red);
    if (!blueTeam || !redTeam || resolved.stage.id !== row.stageId) continue;
    const participantNames = new Set(
      [blueTeam, redTeam].flatMap((team) => Object.values(team.players || {}).map((player) => player.ign)),
    );
    const state = { stagePool: { stage: resolved.stage }, blueTeam, redTeam };
    const first = resolveCommentaryDesk(state, { commentaryVariant: 0 });
    const second = resolveCommentaryDesk(state, { commentaryVariant: 1 });
    assert.ok(first.primaryDesk.length >= 2, `${row.id} 应至少有两位主解说`);
    for (const caster of [...first.primaryDesk, ...first.intlDesk]) {
      if (participantNames.has(caster.name)) conflicts.push(`${row.id}:${caster.name}`);
    }
    if (second.deskLabel === first.deskLabel) repeatedDesks.push(row.id);
    checked += 1;
  }
  assert.equal(checked, schedule.length);
  assert.deepEqual(conflicts, []);
  assert.deepEqual(repeatedDesks, []);
});

test('8. 解说资料不泄露未来履历，符文提示跟随比赛服版本且阵容分类识别坦克', () => {
  const s6Section = buildCommentaryScriptSection(
    makeCompletedBoard('S6_WORLDS', { currentDate: '2016-10-15' }),
  );
  assert.doesNotMatch(s6Section, /2018 春节|告别 LPL|退居管理层|暂离加入拳头|转战 LEC|转来 LPL 执教/);

  const s8Board = makeCompletedBoard('S8_SUMMER_REG', {
    currentDate: '2018-08-01',
    bluePresetId: 'S8_RNG',
    redPresetId: 'S8_RNG',
  });
  const adcIndex = s8Board.slots.BLUE.findIndex((slot) => slot.assignedRole === 'ADC');
  updateSlotRuneConfig(s8Board, 'BLUE', adcIndex, {
    secondaryTreeId: 'RESOLVE',
    secondaryMinors: ['demolish', 'bone_plating'],
  });
  const s8Old = detectLoadoutInnovations(s8Board).innovations.find(
    (item) => item.side === 'BLUE' && item.role === 'ADC',
  );
  assert.ok(s8Old?.runeChange.includes('爆破'));
  assert.match(s8Old.tacticalHint, /尚未实装防御塔镀层/);

  const s8NewBoard = makeCompletedBoard('S8_SUMMER_REG', {
    currentDate: '2018-12-01',
    bluePresetId: 'S8_RNG',
    redPresetId: 'S8_RNG',
  });
  const adcIndexNew = s8NewBoard.slots.BLUE.findIndex((slot) => slot.assignedRole === 'ADC');
  updateSlotRuneConfig(s8NewBoard, 'BLUE', adcIndexNew, {
    secondaryTreeId: 'RESOLVE',
    secondaryMinors: ['demolish', 'bone_plating'],
  });
  const s8New = detectLoadoutInnovations(s8NewBoard).innovations.find(
    (item) => item.side === 'BLUE' && item.role === 'ADC',
  );
  assert.match(s8New.tacticalHint, /吃镀层/);
  assert.doesNotMatch(s8New.tacticalHint, /尚未实装防御塔镀层/);

  for (const [date, expectedConqueror, expectedNimbus] of [
    ['2019-10-20', /真实伤害转化/, /施放终极技能后获得移速/],
    ['2019-11-28', /已移除真实伤害/, /施放召唤师技能后获得移速/],
  ]) {
    const board = makeCompletedBoard('S9_WORLDS', {
      currentDate: date,
      bluePresetId: 'S9_FPX',
      redPresetId: 'S9_G2',
    });
    updateSlotRuneConfig(board, 'BLUE', 0, {
      keystoneId: 'conqueror',
      secondaryTreeId: 'SORCERY',
      secondaryMinors: ['nimbus_cloak', 'transcendence'],
    });
    const item = detectLoadoutInnovations(board).innovations.find(
      (change) => change.side === 'BLUE' && change.role === 'Top',
    );
    assert.match(item.tacticalHint, expectedConqueror);
    assert.match(item.tacticalHint, expectedNimbus);
  }
  assert.doesNotMatch(
    detectLoadoutInnovations(makeCompletedBoard('S9_WORLDS', { currentDate: '2019-11-28' })).innovations
      .map((item) => item.tacticalHint).join(' '),
    /持续真伤\/续航对拼/,
  );

  // 解说研判只使用当前机制，不能带出未来补丁改动或未来赛事节点。
  const earlyS9 = makeCompletedBoard('S9_SPRING_REG', {
    currentDate: '2019-03-15',
    bluePresetId: 'S9_FPX',
    redPresetId: 'S9_G2',
  });
  const earlyIdx = earlyS9.slots.BLUE.findIndex((slot) => slot.loadout.keystoneId !== 'conqueror');
  updateSlotRuneConfig(earlyS9, 'BLUE', earlyIdx, { keystoneId: 'conqueror' });
  const earlyHint = detectLoadoutInnovations(earlyS9).innovations.find(
    (item) => item.side === 'BLUE' && item.ign === earlyS9.slots.BLUE[earlyIdx].ign,
  )?.tacticalHint || '';
  assert.match(earlyHint, /真实伤害转化/);
  assert.doesNotMatch(earlyHint, /9\.4[-–]9\.22|巴黎世界赛|MSI 9\.8/);

  const s6Classic = makeCompletedBoard('S6_WORLDS', { currentDate: '2016-10-15' });
  const s6Idx = s6Classic.slots.BLUE.findIndex((slot) => slot.loadout.keystoneId !== 'strength_of_the_ages');
  updateSlotRuneConfig(s6Classic, 'BLUE', s6Idx, { keystoneId: 'strength_of_the_ages' });
  const s6Hint = detectLoadoutInnovations(s6Classic).innovations.find(
    (item) => item.side === 'BLUE' && item.ign === s6Classic.slots.BLUE[s6Idx].ign,
  )?.tacticalHint || '';
  assert.match(s6Hint, /时光之力/);
  assert.doesNotMatch(s6Hint, /S7|已移除/);

  const stage = { ...timelineStages.find((item) => item.id === 'S8_WORLDS'), currentDate: '2018-10-20' };
  const stagePool = buildStageChampionPool(championsDict, stage);
  const team = worldbookPresets.find((item) => item.season === 'S8');
  const board = createBPBoardState({ stagePool, blueTeam: team, redTeam: team });
  const bluePicks = ['DrMundo', 'Rammus', 'Ahri', 'Ezreal', 'Blitzcrank'];
  const fillers = stagePool.available.map((champ) => champ.id).filter((id) => !bluePicks.includes(id));
  let blueIdx = 0;
  let fillerIdx = 0;
  while (board.phase === 'DRAFTING') {
    const turn = board.turns[board.turnCursor];
    commitTurnAction(board, {
      championIds: turn.slots.map(() => (
        turn.type === 'PICK' && turn.side === 'BLUE' ? bluePicks[blueIdx++] : fillers[fillerIdx++]
      )),
    });
  }
  completeBPBoard(board);
  const blueProfile = analyzeDraftForCommentary(board).blueProfile;
  assert.equal(blueProfile.frontlines.length, 3);
  assert.deepEqual(
    blueProfile.frontlines.map((pick) => pick.cid).sort(),
    ['Blitzcrank', 'DrMundo', 'Rammus'].sort(),
  );
});

test('8b. BO3 常规赛决胜局按真实字段识别并扩为三人席', () => {
  const stage = { ...timelineStages.find((item) => item.id === 'S8_SUMMER_REG'), currentDate: '2018-08-01' };
  const seasonTeams = worldbookPresets.filter((team) => team.season === 'S8');
  const base = { stagePool: { stage }, blueTeam: seasonTeams[0], redTeam: seasonTeams[1] };
  const normal = resolveCommentaryDesk(base, { commentaryVariant: 0 });
  const decider = resolveCommentaryDesk({
    ...base,
    seriesContext: { currentGame: 3, maxGames: 3, winsRequired: 2, isDecider: true },
  }, { commentaryVariant: 0 });
  assert.equal(normal.primaryDesk.length, 2);
  assert.equal(decider.primaryDesk.length, 3);

  // 2018-01-15 没有嘉宾席解说，仍应通过三成员预设或双人预设+分析员补足三人。
  const earlyStage = { ...timelineStages.find((item) => item.id === 'S8_SPRING_REG'), currentDate: '2018-01-15' };
  const earlyDecider = resolveCommentaryDesk({
    stagePool: { stage: earlyStage },
    blueTeam: seasonTeams[0],
    redTeam: seasonTeams[1],
    seriesContext: { currentGame: 3, maxGames: 3, winsRequired: 2, isDecider: true },
  }, { commentaryVariant: 0 });
  assert.equal(earlyDecider.primaryDesk.length, 3, '无嘉宾出道时决胜局仍应使用三人席');
});

test('9. 两步导出分别保存收尾与备注，第二步承接第一步不会倒回握手', () => {
  const prevDoc = globalThis.document;
  const prevStorage = globalThis.localStorage;
  const prevConfirm = globalThis.confirm;
  try {
    const store = new Map();
    globalThis.localStorage = {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
    };
    const rootStub = new NodeStub();
    globalThis.document = {
      body: new NodeStub(),
      createElement: () => new NodeStub(),
      getElementById: () => null,
    };
    const app = new LoLClientBPApp({ championsDict, timelineStages, worldbookPresets });
    app.board = makeCompletedBoard('S9_WORLDS', {
      currentDate: '2019-10-20',
      bluePresetId: 'S9_FPX',
      redPresetId: 'S9_G2',
    });
    app.overlayEl = rootStub;
    app.activeModal = 'EXPORT';
    app.exportStep = 'COMMENTARY';
    app.render();

    let ending = rootStub.querySelector('#mc-export-ending');
    ending.value = 'TRANSITION_TO_GAME_START';
    ending.dispatchEvent(new Event('change'));
    assert.equal(app.exportCommentaryEndingMode, 'TRANSITION_TO_GAME_START');
    assert.equal(app.exportBpEndingMode, 'STOP_AT_HANDSHAKE');

    app.exportStep = 'BP';
    app.render();
    ending = rootStub.querySelector('#mc-export-ending');
    ending.value = 'TRANSITION_TO_GAME_START';
    ending.dispatchEvent(new Event('change'));
    assert.equal(app.exportBpEndingMode, 'TRANSITION_TO_GAME_START');

    app.exportStep = 'COMMENTARY';
    app.render();
    ending = rootStub.querySelector('#mc-export-ending');
    ending.value = 'STOP_AT_HANDSHAKE';
    ending.dispatchEvent(new Event('change'));
    assert.equal(app.exportCommentaryEndingMode, 'STOP_AT_HANDSHAKE');
    assert.equal(app.exportBpEndingMode, 'TRANSITION_TO_GAME_START');

    app.exportStep = 'BP';
    app.render();
    assert.match(app.getActiveExportText(), /顺势切入召唤师峡谷/);
    const bpNote = rootStub.querySelector('#mc-export-note');
    bpNote.value = 'BP独有备注';
    bpNote.dispatchEvent(new Event('input'));
    assert.equal(app.exportBpNote, 'BP独有备注');
    assert.equal(app.exportCommentaryNote, '');

    app.exportStep = 'COMMENTARY';
    app.render();
    assert.match(app.getActiveExportText(), /不要倒回教练握手/);
    assert.doesNotMatch(app.getActiveExportText(), /BP独有备注/);
    const commentaryNote = rootStub.querySelector('#mc-export-commentary-note');
    commentaryNote.value = '解说独有备注';
    commentaryNote.dispatchEvent(new Event('input'));
    assert.equal(app.exportCommentaryNote, '解说独有备注');
    assert.equal(app.exportBpNote, 'BP独有备注');
    assert.match(app.getActiveExportText(), /解说独有备注/);
    assert.doesNotMatch(app.getActiveExportText(), /BP独有备注/);

    app.exportStep = 'BP';
    app.render();
    assert.match(app.getActiveExportText(), /BP独有备注/);
    assert.doesNotMatch(app.getActiveExportText(), /解说独有备注/);

    // 修改第一步收尾模式会让第二步的手动解说草稿失效；确认后两段旧草稿都重新生成。
    globalThis.confirm = () => true;
    app.exportDirectiveDraft = '手动 BP 草稿';
    app.exportCommentaryDraft = '手动解说草稿';
    app.render();
    const bpEnding = rootStub.querySelector('#mc-export-ending');
    bpEnding.value = app.exportBpEndingMode === 'TRANSITION_TO_GAME_START'
      ? 'STOP_AT_HANDSHAKE'
      : 'TRANSITION_TO_GAME_START';
    bpEnding.dispatchEvent(new Event('change'));
    assert.equal(app.exportDirectiveDraft, null);
    assert.equal(app.exportCommentaryDraft, null);
    assert.match(app.getCurrentCommentaryDirectiveText(), /BP 后·开局前解说席点评脚本/);

    // 从解说步骤打开解说档案前需确认手动草稿，并丢弃依赖旧席位的解说草稿。
    app.exportStep = 'COMMENTARY';
    app.exportCommentaryDraft = '手动解说草稿';
    app.exportDirectiveDraft = '手动 BP 草稿';
    let openedArchive = 0;
    app.close = () => {};
    app.onOpenCasterArchive = () => { openedArchive += 1; };
    app.render();
    const openCasters = rootStub.querySelector('#mc-export-open-casters');
    assert.ok(openCasters, '解说步骤应渲染打开解说档案入口');
    globalThis.confirm = () => true;
    openCasters.dispatchEvent(new Event('click'));
    assert.equal(app.exportCommentaryDraft, null, '打开解说档案后旧解说草稿应失效');
    assert.equal(app.exportDirectiveDraft, '手动 BP 草稿', 'BP 正文草稿不应被误解说档案入口清空');
    assert.equal(openedArchive, 1);
  } finally {
    globalThis.document = prevDoc;
    globalThis.localStorage = prevStorage;
    if (prevConfirm === undefined) delete globalThis.confirm;
    else globalThis.confirm = prevConfirm;
  }
});
