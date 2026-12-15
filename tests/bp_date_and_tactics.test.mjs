import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createCalendarMaster } from '../engine/calendar_master.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import {
  applyFinalAssignmentForSide,
  commitTurnAction,
  completeBPBoard,
  createBPBoardState,
  getCurrentTurn,
  isChampionSelectable,
  resolveSeriesTacticalBrief,
  ROLES,
} from '../engine/bp_board_state.js';
import {
  buildPublicSeriesContext,
  chooseSideForGame,
  createSeriesState,
  recordGameResult,
  tossCoin,
  updateLastGameReview,
} from '../engine/series_manager.js';
import { computeSmartFallbackMove, requestAICoachMove } from '../engine/opponent_ai_client.js';
import { buildTavernBPDirective } from '../engine/directive_builder.js';
import { AppShell } from '../ui/app_shell.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const champions = load('champions');
const timeline = load('timeline_meta');
const presets = load('worldbook_presets');
const calendarConfig = load('calendar_config');
const schedule = load('lpl_schedule');

test('BP 英雄池与精确日历日期挂钩：上线日前物理隐藏、冷却期置灰拦截、解禁日开放及大赛锁版本联动', () => {
  const calendar = createCalendarMaster(timeline, presets, calendarConfig, champions);
  const poolAt = (date) => buildStageChampionPool(champions, calendar.resolve(date).stage);

  // 1. S6 烬 (2016-02-01 上线, 2016-02-15 解禁)
  const s6Open = poolAt('2016-01-14');
  assert.equal(s6Open.byId.Jhin.status, 'NOT_RELEASED');
  const s6Cooldown = poolAt('2016-02-05');
  assert.equal(s6Cooldown.byId.Jhin.status, 'EVENT_DISABLED');
  assert.match(s6Cooldown.byId.Jhin.disabled_reason, /2016-02-15/);
  const s6Unlocked = poolAt('2016-02-15');
  assert.equal(s6Unlocked.byId.Jhin.status, 'AVAILABLE');

  // 2. S8 卡莎 (2018-03-07 上线, 比赛服 8.5 于 03-14 更新, 2018-03-21 在春常规赛后半段解禁)
  assert.equal(poolAt('2018-03-06').byId.Kaisa.status, 'NOT_RELEASED');
  assert.equal(poolAt('2018-03-10').byId.Kaisa.status, 'NOT_RELEASED', '比赛服尚未更新到含卡莎的 8.5');
  assert.equal(poolAt('2018-03-15').byId.Kaisa.status, 'EVENT_DISABLED');
  assert.equal(poolAt('2018-03-21').byId.Kaisa.status, 'AVAILABLE');

  // 3. S9 奇亚娜 (2019-06-01 未上线隐藏 -> 比赛服 9.13 于 07-03 上线并处于洲际赛禁用 -> 2019-07-12 正式解禁)
  assert.equal(poolAt('2019-06-01').byId.Qiyana.status, 'NOT_RELEASED');
  assert.equal(poolAt('2019-06-30').byId.Qiyana.status, 'NOT_RELEASED', '比赛服尚未更新到含奇亚娜的 9.13');
  assert.equal(poolAt('2019-07-03').byId.Qiyana.status, 'EVENT_DISABLED');
  assert.equal(poolAt('2019-07-12').byId.Qiyana.status, 'AVAILABLE');

  // 4. 大赛锁版本窗口与赛后解禁 + 重做精确日期
  const s6Worlds = poolAt('2016-10-20');
  assert.equal(s6Worlds.byId.Yorick.status, 'EVENT_DISABLED');
  assert.equal(s6Worlds.byId.Ivern.status, 'NOT_RELEASED', 'S6 世界赛锁定 6.18，6.20 艾翁不可出现在比赛服');
  const s6PostWorlds = poolAt('2016-11-02');
  assert.equal(s6PostWorlds.byId.Yorick.status, 'AVAILABLE');
  assert.equal(s6PostWorlds.byId.Ivern.status, 'AVAILABLE');

  const s7Worlds = poolAt('2017-10-28');
  assert.equal(s7Worlds.byId.Ornn.status, 'EVENT_DISABLED');
  const s7PostWorlds = poolAt('2017-11-05');
  assert.equal(s7PostWorlds.byId.Ornn.status, 'AVAILABLE');

  assert.doesNotMatch(poolAt('2018-06-11').byId.Aatrox.active_form, /天神下凡/);
  assert.doesNotMatch(poolAt('2018-06-27').byId.Aatrox.active_form, /天神下凡/, '客户端重做上线但比赛服仍为 8.12');
  assert.match(poolAt('2018-07-04').byId.Aatrox.active_form, /天神下凡/, '比赛服 8.13 更新后才切换重做形态');

  assert.equal(poolAt('2019-11-10').byId.Senna.status, 'NOT_RELEASED', 'S9 决赛当日正赛仍锁 9.19');
  assert.equal(poolAt('2019-11-15').byId.Senna.status, 'EVENT_DISABLED');
  assert.equal(poolAt('2019-11-24').byId.Senna.status, 'AVAILABLE');

  // 5. 主项目 BP 界面网格渲染：未上线英雄物理隐藏，冷却英雄显示置灰“未解禁”，落子严格拦截
  const app = new AppShell({
    championsDict: champions,
    timelineStages: timeline,
    worldbookPresets: presets,
    calendarData: calendarConfig,
    lplSchedule: schedule,
    mountRoot: {},
  });
  app.config.soundEnabled = false;
  app.setDate('2019-06-01');
  app.pure.board = createBPBoardState({
    stagePool: poolAt('2019-06-01'),
    blueTeam: presets.find((p) => p.preset_id === 'S9_FPX'),
    redTeam: presets.find((p) => p.preset_id === 'S9_IG'),
  });
  const gridBeforeRelease = app.pure.renderHeroGridHtml();
  assert.doesNotMatch(gridBeforeRelease, /data-champ-id="Qiyana"/, '未达上线日的英雄必须在 BP 网格物理隐藏');
  assert.throws(
    () => commitTurnAction(app.pure.board, { championIds: ['Qiyana'] }),
    /尚未上线.*2019-06-28/,
  );

  app.pure.board = createBPBoardState({
    stagePool: poolAt('2018-03-15'),
    blueTeam: presets.find((p) => p.preset_id === 'S8_IG'),
    redTeam: presets.find((p) => p.preset_id === 'S8_RNG'),
  });
  const gridInCooldown = app.pure.renderHeroGridHtml();
  assert.match(gridInCooldown, /data-champ-id="Kaisa"[\s\S]*?未解禁/);
  assert.throws(
    () => commitTurnAction(app.pure.board, { championIds: ['Kaisa'] }),
    /赛事规则拦截.*2018-03-21/,
  );
});

test('败局变阵与防头铁注入：记录上局 MVP/双方完整阵容/亮眼英雄，驱动 AI 针对封锁并写入酒馆指令', async (t) => {
  const skt = presets.find((p) => p.preset_id === 'S7_SKT');
  const rng = presets.find((p) => p.preset_id === 'S7_RNG');
  const calendar = createCalendarMaster(timeline, presets, calendarConfig, champions);
  const stagePool = buildStageChampionPool(champions, calendar.resolve('2017-10-28').stage);

  const series = createSeriesState({
    format: 'BO5',
    roundLabel: 'S7 全球总决赛半决赛',
    teamA: skt,
    teamB: rng,
    controllerA: 'OPENAI_A',
    controllerB: 'OPENAI_A',
    povTeamKey: 'B',
  });
  tossCoin(series, () => 0);
  chooseSideForGame(series, 'BLUE'); // G1: BLUE=SKT, RED=RNG

  recordGameResult(series, 'BLUE', {
    blueLineup: [
      { role: 'Top', ign: 'Huni', champId: 'Camille', champName: '卡蜜尔', impactScore: 90 },
      { role: 'Jungle', ign: 'Peanut', champId: 'Gragas', champName: '古拉加斯', impactScore: 88 },
      { role: 'Mid', ign: 'Faker', champId: 'Galio', champName: '加里奥', impactScore: 125 },
      { role: 'ADC', ign: 'Bang', champId: 'Tristana', champName: '崔丝塔娜', impactScore: 102 },
      { role: 'Support', ign: 'Wolf', champId: 'Lulu', champName: '璐璐', impactScore: 91 },
    ],
    redLineup: [
      { role: 'Top', ign: 'Letme', champId: 'Shen', champName: '慎', impactScore: 85 },
      { role: 'Jungle', ign: 'Mlxg', champId: 'Sejuani', champName: '瑟庄妮', impactScore: 87 },
      { role: 'Mid', ign: 'Xiaohu', champId: 'Malzahar', champName: '玛尔扎哈', impactScore: 86 },
      { role: 'ADC', ign: 'Uzi', champId: 'Twitch', champName: '图奇', impactScore: 95 },
      { role: 'Support', ign: 'Ming', champId: 'Janna', champName: '迦娜', impactScore: 89 },
    ],
  });

  // 局间微调复盘：确认 Faker 加里奥为上局 MVP，加里奥 + 小炮为亮眼英雄
  updateLastGameReview(series, {
    mvpChampId: 'Galio',
    standoutChampIds: ['Galio', 'Tristana'],
    reviewNote: 'Faker 加里奥全场支援彻底粉碎边路节奏，下局绝不能再白放加里奥！',
  });

  // 第 2 局败方 RNG 选蓝色方（BLUE=RNG, RED=SKT）
  const g2Assign = chooseSideForGame(series, 'BLUE');
  const g2Board = createBPBoardState({
    stagePool,
    blueTeam: g2Assign.blueTeam,
    redTeam: g2Assign.redTeam,
    controllers: g2Assign.controllers,
    povConfig: { enabled: true, side: 'BLUE', role: 'ADC' },
    seriesContext: buildPublicSeriesContext(series),
  });

  const rngBrief = resolveSeriesTacticalBrief(g2Board, 'BLUE');
  assert.equal(rngBrief.isComingOffLoss, true);
  assert.equal(rngBrief.lastGameMvp.champId, 'Galio');
  assert.equal(rngBrief.lastGameMvp.ign, 'Faker');
  assert.equal(rngBrief.enemyLastLineup.length, 5);
  assert.equal(rngBrief.ownLastLineup.length, 5);
  assert.deepEqual(rngBrief.enemyStandoutHeroes.map((h) => h.champId), ['Galio', 'Tristana']);

  // 验证线上大模型 Prompt 注入了上局 MVP、双方完整五路阵容与对方发挥亮眼英雄
  let capturedPrompt = '';
  t.mock.method(globalThis, 'fetch', async (_url, opts) => {
    const body = JSON.parse(opts.body);
    capturedPrompt = body.messages[1].content;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"championIds":["Galio"],"coachReasoning":"拒绝头铁，首轮直接按死上局MVP加里奥"}' } }] }),
    };
  });
  const firstMove = await requestAICoachMove(g2Board, 'BLUE', {
    mode: 'openai_compat',
    baseUrl: 'https://example.invalid/v1',
    model: 'mock',
  });
  assert.deepEqual(firstMove.championIds, ['Galio']);
  assert.match(capturedPrompt, /败局复盘 · 防头铁变阵硬约束/);
  assert.match(capturedPrompt, /Faker · Galio\(加里奥\)/);
  assert.match(capturedPrompt, /敌方上局完整五路阵容.*Huni:Camille.*Faker:Galio.*Bang:Tristana/);
  assert.match(capturedPrompt, /我方上局失利五路阵容.*Letme:Shen.*Uzi:Twitch/);
  assert.match(capturedPrompt, /敌方上局发挥亮眼英雄.*Galio\(加里奥\).*Tristana\(崔丝塔娜\)/);

  // 走完第 2 局 BP（首手 RNG Ban 掉 Galio，彻底变阵）
  commitTurnAction(g2Board, { championIds: firstMove.championIds, hiddenCoachReasoning: firstMove.coachReasoning });
  while (getCurrentTurn(g2Board)) {
    const turn = getCurrentTurn(g2Board);
    const fb = computeSmartFallbackMove(g2Board, turn.side);
    commitTurnAction(g2Board, { championIds: fb.championIds, hiddenCoachReasoning: fb.coachReasoning });
  }
  for (const side of ['BLUE', 'RED']) {
    const roleMap = Object.fromEntries(ROLES.map((r, i) => [r, g2Board.slots[side][i].lockedChampId]));
    applyFinalAssignmentForSide(g2Board, side, roleMap, `${side} 完成落位`);
  }
  completeBPBoard(g2Board);

  const directive = buildTavernBPDirective(g2Board);
  assert.match(directive, /上局赛果复盘与本局「败局变阵 · 防头铁」博弈锚点/);
  assert.match(directive, /\[SKT\] Faker · 加里奥/);
  assert.match(directive, /上局对方（SKT）完整获胜阵容.*加里奥.*崔丝塔娜/);
  assert.match(directive, /上局败方（RNG）完整失利阵容.*慎.*图奇/);
  assert.match(directive, /RNG 拒绝头铁，在 Ban 位精准按死了 上局 MVP 【加里奥】/);
});

test('生死局搏至无憾：2:2 决胜局与 0:2 绝境赛点解放压箱底绝活与非常规摇摆新巧思', async (t) => {
  const fpx = presets.find((p) => p.preset_id === 'S9_FPX');
  const g2 = presets.find((p) => p.preset_id === 'S9_G2');
  const calendar = createCalendarMaster(timeline, presets, calendarConfig, champions);
  const stagePool = buildStageChampionPool(champions, calendar.resolve('2019-11-10').stage);

  const board = createBPBoardState({
    stagePool,
    blueTeam: fpx,
    redTeam: g2,
    controllers: { BLUE: 'OPENAI_A', RED: 'OPENAI_A' },
    povConfig: { enabled: true, side: 'BLUE', role: 'Mid' },
    seriesContext: {
      format: 'BO5',
      roundLabel: 'S9 全球总决赛冠亚军决赛',
      maxGames: 5,
      winsRequired: 3,
      currentGame: 5,
      isDecider: true,
      scoreBySide: { BLUE: 2, RED: 2 },
      previousGames: [
        {
          gameNumber: 4,
          blueTag: 'G2',
          redTag: 'FPX',
          winnerTag: 'G2',
          loserTag: 'FPX',
          mvp: { teamTag: 'G2', role: 'Mid', ign: 'Caps', champId: 'Yasuo', champName: '亚索' },
          standoutHeroes: ['Yasuo', 'Gragas'],
          bluePicks: ['奥恩', '古拉加斯', '亚索', '霞', '洛'],
          redPicks: ['船长', '奥拉夫', '加里奥', '卡莎', '泰坦'],
        },
      ],
    },
  });

  const blueBrief = resolveSeriesTacticalBrief(board, 'BLUE');
  const redBrief = resolveSeriesTacticalBrief(board, 'RED');
  assert.equal(blueBrief.isDeciderGame, true);
  assert.equal(blueBrief.isDoOrDie, true);
  assert.equal(redBrief.isDoOrDie, true);

  let promptSeen = '';
  t.mock.method(globalThis, 'fetch', async (_url, opts) => {
    promptSeen = JSON.parse(opts.body).messages[1].content;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"championIds":["Yasuo"],"coachReasoning":"决胜局先按死Caps亚索"}' } }] }),
    };
  });
  await requestAICoachMove(board, 'BLUE', { mode: 'openai_compat', baseUrl: 'https://example.invalid/v1', model: 'mock' });
  assert.match(promptSeen, /生死局 · 搏至无憾新战术巧思令/);
  assert.match(promptSeen, /压箱底本命绝活/);
  assert.match(promptSeen, /多位置非常规摇摆/);

  // 模拟走完决胜局，且 Doinb 在中路掏出非常规摇摆/压箱底奇兵泰坦 (Nautilus 主位置 Support，摇摆至 Mid)
  const scriptedTurns = [
    ['Yasuo'], ['Pantheon'], ['Xayah'], ['Qiyana'], ['Syndras' in champions ? 'Syndra' : 'Akali'], ['Renekton'],
    ['Nautilus'], // B1 FPX 抢泰坦摇摆
    ['Gragas', 'Kaisa'],
    ['LeeSin', 'Varus'],
    ['Ornn'],
    ['Gangplank'], ['Rakan'], ['Ryze'], ['Leona'],
    ['Veigar'],
    ['Mordekaiser', 'Thresh'],
    ['Pyke'],
  ];
  for (const ids of scriptedTurns) {
    const valid = ids.map((id) => (isChampionSelectable(board, id) ? id : stagePool.available.find((c) => isChampionSelectable(board, c.id)).id));
    commitTurnAction(board, { championIds: valid });
  }
  // FPX 将 Nautilus 摇摆给中单 Doinb，Thresh 给辅助 Crisp
  applyFinalAssignmentForSide(board, 'BLUE', {
    Top: board.slots.BLUE[3].lockedChampId,
    Jungle: board.slots.BLUE[1].lockedChampId,
    Mid: 'Nautilus',
    ADC: board.slots.BLUE[2].lockedChampId,
    Support: board.slots.BLUE[4].lockedChampId,
  }, 'Doinb 生死局祭出中单泰坦黑科技摇摆游走四路！');
  applyFinalAssignmentForSide(board, 'RED', {
    Top: board.slots.RED[2].lockedChampId,
    Jungle: board.slots.RED[0].lockedChampId,
    Mid: board.slots.RED[3].lockedChampId,
    ADC: board.slots.RED[1].lockedChampId,
    Support: board.slots.RED[4].lockedChampId,
  }, 'Caps 与 Wunder 摇摆派克中辅心理战');
  completeBPBoard(board);

  const directive = buildTavernBPDirective(board);
  assert.match(directive, /生死局「搏至无憾」叙事张力与新战术巧思指引/);
  assert.match(directive, /决胜局战歌响起.*BO5 战至 2:2/);
  assert.match(directive, /泰坦.*中单|压箱底本命绝活|非常规巧思/);
});
