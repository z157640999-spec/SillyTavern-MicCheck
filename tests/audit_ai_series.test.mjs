import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  commitTurnAction, createBPBoardState, getCurrentTurn, resolveSeriesTacticalBrief, ROLES,
} from '../engine/bp_board_state.js';
import { buildTavernBPDirective } from '../engine/directive_builder.js';
import { DraftDirector } from '../engine/draft_director.js';
import {
  computeSmartFallbackMove, extractJsonObject, requestAICoachMove,
  requestAICoachPostLossDecision, requestAICoachSideChoice, requestFinalSwapForSide,
} from '../engine/opponent_ai_client.js';
import {
  buildPublicSeriesContext, chooseSideForGame, createSeriesState, recordGameResult, tossCoin,
} from '../engine/series_manager.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';

const data = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const stagePool = buildStageChampionPool(data('champions'), data('timeline_meta').find((s) => s.id === 'S7_WORLDS'));
const presets = data('worldbook_presets');
const team = (id) => presets.find((p) => p.preset_id === id);
const teamA = team('S6_SKT');
const teamB = team('S7_SKT');
const apiConfig = { mode: 'openai_compat', baseUrl: 'https://example.invalid/v1', model: 'mock' };
const candidate = '{"championIds":["Ahri"]}';
const answer = `<think>否决 ${candidate}</think>\n\`\`\`json\n{"championIds":["Galio"]}\n\`\`\``;
const reply = (content, finish_reason = 'stop') => ({
  ok: true, json: async () => ({ choices: [{ finish_reason, message: { content } }] }),
});

function makeDirector() {
  const board = createBPBoardState({ stagePool, blueTeam: teamA, redTeam: teamB, controllers: { BLUE: 'OPENAI_A' } });
  return new DraftDirector({ board, channels: { A: apiConfig } });
}

for (const [reason, first] of [
  ['finish_reason=length，即使 JSON 完整', reply(candidate, 'length')],
  ['未闭合思考块，即使接口正常停止', reply(`<THINK>否决 ${candidate}`)],
]) {
  test(`P2-4：${reason}也须重试，完整答复仅落一手`, async (t) => {
    const director = makeDirector();
    const prompts = [];
    t.mock.method(globalThis, 'fetch', async (_, options) => {
      prompts.push(JSON.parse(options.body).messages[1].content);
      return prompts.length === 1 ? first : reply(answer);
    });
    assert.equal(await director.step(), true);
    assert.deepEqual([...director.board.usedChampionIds], ['Galio']);
    assert.equal(director.board.bans.BLUE[0], 'Galio');
    assert.equal(director.board.history.length, 1);
    assert.equal(director.board.turnCursor, 1);
    assert.equal(prompts.length, 2);
    assert.match(prompts[1], /上一次返回无效/);
    assert.doesNotMatch(prompts[1], /否决/);
  });
}

test('P2-4：纯文本不从未闭合的思考稿中取候选；兼容已闭合与省略起始标签', () => {
  assert.throws(() => extractJsonObject(`<think>前文</think><think>\`\`\`json\n${candidate}\n\`\`\``));
  assert.throws(() => extractJsonObject(`<think><think>草稿</think>${candidate}`));
  assert.deepEqual(extractJsonObject(answer), { championIds: ['Galio'] });
  assert.deepEqual(extractJsonObject(`${candidate}</think>{"championIds":["Galio"]}`), { championIds: ['Galio'] });
});

test('P2-4：两次不完整均不落子，网络失败不做格式重试', async (t) => {
  const director = makeDirector();
  const fetch = t.mock.method(globalThis, 'fetch', async () => reply(`<think>否决 ${candidate}`, 'length'));
  assert.equal(await director.step(), false);
  assert.match(director.error, /连续两次/);
  assert.equal(fetch.mock.callCount(), 2);
  fetch.mock.mockImplementation(async () => { throw new Error('offline'); });
  assert.equal(await director.step(), false);
  assert.match(director.error, /offline/);
  assert.equal(fetch.mock.callCount(), 3);
  assert.equal(director.board.turnCursor, 0);
  assert.equal(director.board.usedChampionIds.size, 0);
  assert.equal(director.board.history.length, 0);
});

test('P2-4：重试途中暂停，迟到的完整答复不得落子', async (t) => {
  const director = makeDirector();
  let attempts = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    if (++attempts === 1) return reply(candidate, 'length');
    director.pause();
    return reply(answer);
  });
  assert.equal(await director.step(), false);
  assert.equal(attempts, 2);
  assert.equal(director.error, '');
  assert.equal(director.board.history.length, 0);
  assert.equal(director.board.turnCursor, 0);
});

test('P2-4：选边、败后换人和最终落位遇截断沿用本地兜底', async (t) => {
  const board = makeDirector().board;
  while (getCurrentTurn(board)) commitTurnAction(board, computeSmartFallbackMove(board));
  const roleMap = Object.fromEntries(ROLES.map((role, i) => [role, board.slots.BLUE[i].lockedChampId]));
  const draft = JSON.stringify({ side: 'RED', subBenchIndex: 0, reasoning: '草稿', roleMap, swapExplanation: '草稿' });
  const fetch = t.mock.method(globalThis, 'fetch', async () => reply([{ type: 'text', text: draft }], 'length'));
  const ownTeam = { ...teamA, bench: [{ ...teamA.players.Top, role: 'Top', ign: 'Reserve', ovr: 70 }] };
  const args = { stagePool, ownTeam, opponentTeam: teamB };
  for (const request of [requestAICoachSideChoice, requestAICoachPostLossDecision]) {
    assert.deepEqual(await request({ ...args, apiConfig }), await request(args));
  }
  assert.deepEqual(await requestFinalSwapForSide(board, 'BLUE', apiConfig), await requestFinalSwapForSide(board, 'BLUE'));
  assert.equal(fetch.mock.callCount(), 3);
});

const winningPicks = ['Shen', 'Gragas', 'Galio', 'Twitch', 'Janna'];
const losingPicks = ['Camille', 'Sejuani', 'Ahri', 'Tristana', 'Lulu'];
function gameTwo(loserSide, opponent = teamB) {
  const series = createSeriesState({ teamA, teamB: opponent });
  tossCoin(series, () => 0);
  chooseSideForGame(series, 'BLUE');
  recordGameResult(series, 'BLUE', { bluePicks: winningPicks, redPicks: losingPicks, mvp: 'Galio', standoutHeroes: ['Galio'] });
  const assignment = chooseSideForGame(series, loserSide);
  const board = createBPBoardState({ stagePool, ...assignment, seriesContext: buildPublicSeriesContext(series) });
  return { board, series };
}

for (const loserSide of ['RED', 'BLUE']) {
  test(`P2-5：S6/S7 SKT 首局 A 蓝胜，B 次局选 ${loserSide}，只有 B 收到败局复盘`, async (t) => {
    const { board, series } = gameTwo(loserSide);
    const winnerSide = loserSide === 'RED' ? 'BLUE' : 'RED';
    const winner = board.tacticalBrief[winnerSide];
    const loser = board.tacticalBrief[loserSide];
    assert.equal(winner.isComingOffLoss, false);
    assert.equal(winner.isComingOffWin, true);
    assert.equal(loser.isComingOffLoss, true);
    assert.equal(loser.isComingOffWin, false);
    assert.deepEqual(winner.ownLastLineup, loser.enemyLastLineup);
    assert.deepEqual(loser.ownLastLineup, winner.enemyLastLineup);
    assert.deepEqual(winner.ownLastLineup.map((h) => h.champId), winningPicks);
    assert.deepEqual(loser.ownLastLineup.map((h) => h.champId), losingPicks);
    assert.deepEqual(winner.lastGameMvp, loser.lastGameMvp);
    assert.equal(loser.lastGameMvp.champId, 'Galio');
    assert.deepEqual(loser.enemyStandoutHeroes.map((h) => h.champId), ['Galio']);
    assert.deepEqual(winner.enemyStandoutHeroes, []);
    assert.deepEqual(series.score, { A: 1, B: 0 });
    assert.deepEqual(board.seriesContext.scoreBySide, { [winnerSide]: 1, [loserSide]: 0 });
    assert.deepEqual(board.seriesContext.currentSides, series.currentSides);
    const last = board.seriesContext.previousGames[0];
    assert.deepEqual([last.blueKey, last.redKey, last.winnerKey, last.loserKey], ['A', 'B', 'A', 'B']);
    assert.equal('teams' in board.seriesContext, false);
    assert.equal('controllers' in board.seriesContext, false);

    // 去除绝活和版本波动：只有败方会给上局 MVP 加权，超越基础优先级更高的阿狸。
    const local = computeSmartFallbackMove({
      ...board, blueTeam: { ...board.blueTeam, players: {} }, redTeam: { ...board.redTeam, players: {} },
      stagePool: { ...stagePool, available: [
        { ...stagePool.byId.Ahri, best_tier: 'T0+' }, { ...stagePool.byId.Galio, best_tier: 'T1' },
      ] },
    });
    assert.deepEqual(local.championIds, [loserSide === 'BLUE' ? 'Galio' : 'Ahri']);

    const prompts = {};
    t.mock.method(globalThis, 'fetch', async (_, options) => {
      const side = getCurrentTurn(board).side;
      prompts[side] = JSON.parse(options.body).messages[1].content;
      return reply(JSON.stringify({ championIds: [side === loserSide ? 'Galio' : 'Ahri'] }));
    });
    for (const side of ['BLUE', 'RED']) commitTurnAction(board, await requestAICoachMove(board, side, apiConfig));
    assert.match(prompts[winnerSide], /第1局：蓝方 SKT（我方）.*红方 SKT（敌方）.*SKT（我方） 胜/);
    assert.match(prompts[loserSide], /第1局：蓝方 SKT（敌方）.*红方 SKT（我方）.*SKT（敌方） 胜/);
    assert.match(prompts[winnerSide], /我方上局获胜阵容.*Duke:Shen.*敌方上局阵容.*Huni:Camille/);
    assert.doesNotMatch(prompts[winnerSide], /我方上局落败/);
    assert.match(prompts[loserSide], /我方上局落败/);
    assert.match(prompts[loserSide], /敌方上局完整五路阵容.*Duke:Shen.*Faker:Galio/);
    assert.match(prompts[loserSide], /我方上局失利五路阵容.*Huni:Camille.*Faker:Ahri/);
    const directive = buildTavernBPDirective(board);
    assert.ok(directive.includes(`[本局${winnerSide === 'BLUE' ? '蓝' : '红'}方 SKT] Faker · 加里奥`));
    assert.match(directive, /完整获胜阵容.*Duke.*Faker（加里奥）/);
    assert.match(directive, /完整失利阵容.*Huni.*Faker（阿狸）/);
    assert.ok(directive.includes(`本局${loserSide === 'BLUE' ? '蓝' : '红'}方 SKT 拒绝头铁，在 Ban 位精准按死了 上局 MVP 【加里奥】`));
  });
}

test('P2-5：旧上下文仅在简称唯一时回退，同队标不臆断胜败或阵容', () => {
  for (const opponent of [teamB, team('S7_RNG')]) {
    const { board } = gameTwo('BLUE', opponent);
    delete board.seriesContext.currentSides;
    const last = board.seriesContext.previousGames[0];
    for (const key of ['blueKey', 'redKey', 'winnerKey', 'loserKey']) delete last[key];
    const blue = resolveSeriesTacticalBrief(board, 'BLUE');
    const red = resolveSeriesTacticalBrief(board, 'RED');
    if (opponent === teamB) {
      for (const brief of [blue, red]) {
        assert.equal(brief.isComingOffLoss, false);
        assert.equal(brief.isComingOffWin, false);
        assert.deepEqual(brief.ownLastLineup, []);
        assert.deepEqual(brief.enemyStandoutHeroes, []);
      }
      assert.doesNotMatch(buildTavernBPDirective(board), /完整失利阵容/);
    } else {
      assert.equal(blue.isComingOffLoss, true);
      assert.equal(red.isComingOffWin, true);
      assert.deepEqual(blue.ownLastLineup.map((h) => h.champId), losingPicks);
    }
  }
});
