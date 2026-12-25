import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMatch } from '../engine/match_sim/index.js';
import { createItemCatalog } from '../engine/match_sim/item_shop.js';
import {
  S6_PRESET_MATCHUPS,
  buildPresetBoard,
  createS6MatchDirector,
} from '../engine/match_sim/director.js';

const catalogData = JSON.parse(
  fs.readFileSync(new URL('../data/items_s6_6_18.json', import.meta.url), 'utf8'),
);
const catalog = createItemCatalog(catalogData);

test('3 组预设对阵均生成合法 COMPLETE 棋盘且 10 英雄唯一', () => {
  assert.equal(S6_PRESET_MATCHUPS.length, 3);
  for (const preset of S6_PRESET_MATCHUPS) {
    const board = buildPresetBoard(preset.id);
    assert.equal(board.phase, 'COMPLETE');
    assert.equal(board.stagePool.stage.patch, '6.18');
    assert.equal(board.stagePool.stage.currentDate, '2016-10-22');
    assert.deepEqual(board.seriesContext.currentSides, { BLUE: 'A', RED: 'B' });

    const champs = [...board.slots.BLUE, ...board.slots.RED].map((s) => s.lockedChampId);
    assert.equal(champs.length, 10);
    assert.equal(new Set(champs).size, 10);

    // 必须严格通过 createMatch 校验
    const match = createMatch(board, { seed: 7 });
    assert.equal(match.snapshot().completedTurns, 0);
  }
});

test('narrator_s6 三频道文案互异；未终局事实包不宣告胜方；终局含胜方与 MVP', () => {
  const board = buildPresetBoard('skt_vs_rox');
  const director = createS6MatchDirector({
    board,
    catalog,
    controllers: { BLUE: 'LOCAL_AI', RED: 'LOCAL_AI' },
    seed: 101,
  });

  director.autoPlayTurn();
  const texts = new Set();
  for (const ch of ['official', 'casual', 'hype']) {
    director.setChannel(ch);
    const cast = director.getState().lastCast;
    assert.ok(cast.body.length > 0);
    texts.add(`${cast.headline}|${cast.body}`);
  }
  assert.equal(texts.size, 3);

  const midPacket = director.getHandoffPacket();
  assert.equal(/本局\s*MVP|MVP\s*[：:]|基地被摧毁/.test(midPacket), false);
  assert.equal(/获胜方[：:]|本局胜方[：:]/.test(midPacket), false);

  director.autoPlayToEnd();
  const finalPacket = director.getHandoffPacket();
  assert.match(finalPacket, /MVP/);
  const state = director.getState();
  assert.ok(state.winningSide === 'BLUE' || state.winningSide === 'RED');
  const winnerName = state.teamNames[state.winningSide];
  assert.ok(finalPacket.includes(winnerName));
});

test('SKT vs ROX 完整 autoPlayToEnd 打到基地被毁，每轮均有 cast/frames/turrets 且 AI 存在 spentGold > 0', () => {
  const board = buildPresetBoard('skt_vs_rox');
  const director = createS6MatchDirector({
    board,
    catalog,
    controllers: { BLUE: 'LOCAL_AI', RED: 'LOCAL_AI' },
    seed: 42,
    runId: 'test-full',
  });

  const endState = director.autoPlayToEnd();
  assert.ok(endState.winningSide === 'BLUE' || endState.winningSide === 'RED');
  assert.ok(endState.history.length > 0);
  for (const entry of endState.history) {
    assert.ok(entry.cast && entry.cast.headline);
    assert.ok(entry.frames && entry.frames.approach && entry.frames.clash && entry.frames.aftermath);
    assert.ok(entry.turrets && entry.turrets.BLUE && entry.turrets.RED);
  }

  const allInvs = [
    ...Object.values(endState.inventories.BLUE),
    ...Object.values(endState.inventories.RED),
  ];
  assert.ok(allInvs.some((inv) => inv.spentGold > 0));
});

test('人类 buyForPlayer / sellForPlayer / undoForPlayer 正确更新 spentGold 并推进下一步', () => {
  const board = buildPresetBoard('edg_vs_rng');
  const director = createS6MatchDirector({
    board,
    catalog,
    controllers: { BLUE: 'HUMAN', RED: 'LOCAL_AI' },
    seed: 19,
  });

  // 初始 500 金，买多兰之刃（1055，450 金）
  const afterBuy = director.buyForPlayer('BLUE', 'ADC', '1055');
  assert.equal(afterBuy.spentGold, 450);

  const afterSell = director.sellForPlayer('BLUE', 'ADC', 0);
  assert.equal(afterSell.spentGold, 0);

  const afterUndo = director.undoForPlayer('BLUE', 'ADC');
  assert.equal(afterUndo.spentGold, 450);

  const nextState = director.submitTurn({ BLUE: 'AUTO', RED: 'AUTO' });
  assert.equal(nextState.snapshot.completedTurns, 1);
});

test('相同 seed 同动作回放完全一致', () => {
  const runOnce = () => {
    const board = buildPresetBoard('ssg_vs_h2k');
    const director = createS6MatchDirector({
      board,
      catalog,
      controllers: { BLUE: 'LOCAL_AI', RED: 'LOCAL_AI' },
      seed: 2016,
      runId: 'replay-check',
    });
    return director.autoPlayToEnd();
  };

  const r1 = runOnce();
  const r2 = runOnce();
  assert.equal(r1.winningSide, r2.winningSide);
  assert.equal(r1.snapshot.completedTurns, r2.snapshot.completedTurns);
  assert.deepEqual(r1.result.gameSummary.mvp, r2.result.gameSummary.mvp);
  assert.deepEqual(r1.history.map((h) => h.event), r2.history.map((h) => h.event));
});

test('预购队列：增删上限、金币不足保留、推进后 FIFO 自动成交并保持 spentGold <= earnedGold', () => {
  const board = buildPresetBoard('skt_vs_rox');
  const director = createS6MatchDirector({
    board,
    catalog,
    controllers: { BLUE: 'HUMAN', RED: 'LOCAL_AI' },
    seed: 77,
  });

  // 1) addPrebuy / removePrebuy / clearPrebuy 与 6 件上限
  director.addPrebuy('BLUE', 'ADC', '1038'); // 暴风大剑 1300
  director.addPrebuy('BLUE', 'ADC', '1055'); // 多兰之刃 450
  assert.deepEqual(director.getState().prebuys.BLUE.ADC, ['1038', '1055']);

  // 重复 ID 不重复推入
  director.addPrebuy('BLUE', 'ADC', '1038');
  assert.deepEqual(director.getState().prebuys.BLUE.ADC, ['1038', '1055']);

  // 按 ID 和下标移除
  director.removePrebuy('BLUE', 'ADC', '1055');
  assert.deepEqual(director.getState().prebuys.BLUE.ADC, ['1038']);
  director.addPrebuy('BLUE', 'ADC', '1055');
  director.removePrebuy('BLUE', 'ADC', 1);
  assert.deepEqual(director.getState().prebuys.BLUE.ADC, ['1038']);

  // 清空
  director.clearPrebuy('BLUE', 'ADC');
  assert.deepEqual(director.getState().prebuys.BLUE.ADC, []);

  // 上限 6 件
  const candidateIds = ['1038', '1055', '1001', '1028', '1036', '1018', '1052'];
  for (const id of candidateIds) {
    director.addPrebuy('BLUE', 'ADC', id);
  }
  assert.equal(director.getState().prebuys.BLUE.ADC.length, 6);

  // 2) 初始 500 金不足以购买头件暴风大剑(1300)：应保留整个队列，不提前花在后续多兰剑上
  director.clearPrebuy('BLUE', 'ADC');
  director.addPrebuy('BLUE', 'ADC', '1038');
  director.addPrebuy('BLUE', 'ADC', '1055');

  const firstExec = director.processPrebuysForSide('BLUE');
  assert.equal(firstExec.length, 0);
  assert.deepEqual(director.getState().prebuys.BLUE.ADC, ['1038', '1055']);

  // 推进回合直到获得足够金币触发头件自动成交
  let purchasedEvent = null;
  for (let i = 0; i < 6 && !director.getState().winningSide; i++) {
    const st = director.submitTurn({ BLUE: 'AUTO', RED: 'AUTO' });
    const found = st.lastPrebuyEvents.find((e) => e.side === 'BLUE' && e.role === 'ADC' && e.itemId === '1038');
    if (found) {
      purchasedEvent = found;
      break;
    }
  }
  assert.ok(purchasedEvent, '应在推进回合获得足够金币后自动成交暴风大剑');
  const afterState = director.getState();
  const adcInv = afterState.inventories.BLUE.ADC;
  assert.ok(adcInv.spentGold <= adcInv.earnedGold);
  assert.ok(!afterState.prebuys.BLUE.ADC.includes('1038'));
});

test('公共事件桌：getState().publicEvents 包含 3 个 slots、pot > 0 与 4 条 pokerRules', () => {
  const board = buildPresetBoard('edg_vs_rng');
  const director = createS6MatchDirector({
    board,
    catalog,
    controllers: { BLUE: 'HUMAN', RED: 'LOCAL_AI' },
    seed: 2026,
  });

  const s1 = director.getState();
  const s2 = director.getState();
  assert.ok(s1.publicEvents);
  assert.equal(s1.publicEvents.slots.length, 3);
  assert.ok(s1.publicEvents.pot > 0);
  assert.equal(s1.publicEvents.pokerRules.length, 4);
  assert.deepEqual(s1.publicEvents, s2.publicEvents);

  // 验证返回拷贝不会 mutate 内部状态
  s1.prebuys.BLUE.Top.push('1055');
  assert.equal(director.getState().prebuys.BLUE.Top.length, 0);
});
