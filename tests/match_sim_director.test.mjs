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
const powerProfiles = JSON.parse(fs.readFileSync(new URL('../data/s6_power_profiles.json', import.meta.url), 'utf8'));
const createDirector = (overrides = {}) => createS6MatchDirector({
  board: buildPresetBoard('skt_vs_rox'), catalog, powerProfiles, seed: 14, ...overrides,
});
const token = director => director.getState().snapshot.next.turnKey;

test('执子方看不到 AI 底牌、不能切边、代出牌、操作对手背包或队列；观战无私牌', () => {
  for (const [own, enemy] of [['BLUE', 'RED'], ['RED', 'BLUE']]) {
    const d = createDirector({ controllers: { [own]: 'HUMAN', [enemy]: 'LOCAL_AI' } });
    const initial = d.getState();
    assert.ok(initial.offers[own].recommended);
    assert.equal(initial.offers[enemy], null);
    assert.deepEqual(Object.keys(initial.prebuys), [own]);
    assert.deepEqual(d.getPendingHumanChoices(), { [own]: initial.offers[own] });
    assert.equal(d.setControllers, undefined);
    assert.throws(() => d.submitTurn({ turnKey: token(d), [own]: 'AU', [enemy]: 'DL' }), /AI/);
    for (const method of ['buyForPlayer', 'sellForPlayer', 'consumeForPlayer', 'undoForPlayer', 'setTrinketForPlayer',
      'addPrebuy', 'removePrebuy', 'clearPrebuy', 'processPrebuysForSide', 'autoBuyForSide']) {
      assert.throws(() => d[method](enemy, 'ADC', '1055'), /非执子方/);
    }
    assert.deepEqual(d.getState(), initial);
    const next = d.submitTurn({ turnKey: token(d), [own]: 'AL' });
    assert.ok(next.lastEvent.sides[enemy].action);
    assert.equal(next.offers[enemy], null);
    assert.deepEqual(next.inventories[enemy].ADC.history, []);
  }
  const watch = createDirector({ controllers: { BLUE: 'LOCAL_AI', RED: 'LOCAL_AI' } });
  assert.deepEqual(watch.getPendingHumanChoices(), {});
  assert.deepEqual(watch.getState().offers, { BLUE: null, RED: null });
  assert.deepEqual(watch.getState().prebuys, {});
  assert.throws(() => createDirector({ controllers: { BLUE: 'HUMAN', RED: 'HUMAN' } }), /单方执子/);
});

test('种子 14：非法高光不会使任一方提前购物；重试与直接提交完全一致，旧指令不可重放', () => {
  const d = createDirector(), control = createDirector();
  for (const game of [d, control]) {
    game.autoBuyForSide('BLUE');
    game.addPrebuy('BLUE', 'ADC', '2003');
  }
  const before = d.getState();
  const valid = { turnKey: token(d), BLUE: 'AL', RED: 'AUTO' };
  assert.throws(() => d.submitTurn({ BLUE: 'AL' }), /令牌/);
  assert.throws(() => d.submitTurn({ ...valid, BLUE: { action: 'AUTO', spotlight: true } }), /行动/);
  assert.throws(() => d.submitTurn({ ...valid, BLUE: 'UNKNOWN' }), /行动/);
  assert.throws(() => d.submitTurn({ ...valid, turnKey: token(control) }), /过期/);
  assert.deepEqual(d.getState(), before);
  const next = d.submitTurn(valid);
  const expected = control.submitTurn({ ...valid, turnKey: token(control) });
  assert.equal(next.snapshot.completedTurns, 1);
  assert.equal(next.lastPrebuyEvents[0].cost, 50);
  assert.deepEqual(next.history, expected.history);
  assert.deepEqual(next.inventories, expected.inventories);
  assert.throws(() => d.submitTurn(valid), /重复/);
  assert.throws(() => d.autoPlayTurn(valid.turnKey), /重复/);
  assert.deepEqual(d.getState(), next);
  assert.deepEqual(d.autoPlayToEnd().result, control.autoPlayToEnd().result);
});

test('种子 3：预购先成交、AI 后续报价异常时仍能原样重试；高光以实际 ID 提交', () => {
  const isolated = createItemCatalog(catalogData);
  const d = createDirector({ seed: 3, catalog: isolated });
  d.addPrebuy('BLUE', 'ADC', '1055');
  const before = d.getState();
  const id = before.offers.BLUE.spotlight.id;
  assert.equal(id, 'H_Support_AL');
  const command = { turnKey: token(d), BLUE: id };
  const original = isolated.byId.get.bind(isolated.byId);
  isolated.byId.get = key => {
    if (key === '1041') throw new Error('AI 目录故障'); // ROX 打野起手装，在蓝方预购和红方上单成交之后。
    return original(key);
  };
  assert.throws(() => d.submitTurn(command), /AI 目录故障/);
  assert.deepEqual(d.getState(), before);
  isolated.byId.get = original;
  const after = d.submitTurn(command);
  assert.equal(after.lastEvent.sides.BLUE.action, 'AL');
  assert.equal(after.lastPrebuyEvents[0].cost, 450);
  assert.deepEqual(after.prebuys.BLUE.ADC, []);
  assert.equal(after.inventories.BLUE.ADC.spentGold, 450);
});

test('打完不能撤销上轮装备，消耗与出售有不同折损；终局及确认后均不允许再写账', () => {
  const d = createDirector({ seed: 4 });
  d.buyForPlayer('BLUE', 'Top', '1055');
  const s = d.submitTurn({ turnKey: token(d), BLUE: 'AU' });
  const inv = s.inventories.BLUE.Top;
  assert.equal(inv.spentGold, 450);
  assert.equal(inv.earnedGold, s.snapshot.teams.BLUE.players[0].gold);
  assert.deepEqual(inv.history, []);
  assert.deepEqual(d.undoForPlayer('BLUE', 'Top'), inv);
  const sold = d.sellForPlayer('BLUE', 'Top', 0);
  assert.equal(sold.realizedLoss, 270);
  assert.deepEqual(d.undoForPlayer('BLUE', 'Top'), inv);
  d.buyForPlayer('BLUE', 'Top', '2003');
  const consumed = d.consumeForPlayer('BLUE', 'Top', 1);
  assert.equal(consumed.pocketGold, inv.pocketGold - 50);
  assert.equal(consumed.realizedLoss, 50);
  const end = d.autoPlayToEnd();
  assert.throws(() => d.buyForPlayer('BLUE', 'Top', '2003'), /结束/);
  assert.throws(() => d.addPrebuy('BLUE', 'Top', '2003'), /结束/);
  d.confirmMatch();
  assert.throws(() => d.undoForPlayer('BLUE', 'Top'), /结束/);
  assert.deepEqual(d.getState().inventories, end.inventories);
});

test('托管满格只在能换成大件时卖掉多兰装，折损进入账本', () => {
  const d = createDirector({ seed: 2 });
  let state = d.getState();
  while (state.snapshot.minute < 38) state = d.autoPlayTurn();
  const before = state.inventories.BLUE.ADC;
  assert.ok(before.slots.some(slot => slot?.itemId === '1055'));
  const after = d.autoPlayTurn().inventories.BLUE.ADC;
  assert.ok(after.slots.every(slot => slot && slot.itemId !== '1055'));
  assert.ok(after.slots.some(slot => slot.itemId === '3139'));
  assert.equal(after.realizedLoss, 270);
  assert.equal(after.spentGold + after.realizedLoss + after.pocketGold, after.earnedGold);
});

test('英雄限制和不可直购的进化装在对局商店、预购均生效', () => {
  const d = createDirector();
  const before = d.getState();
  for (const method of ['addPrebuy', 'buyForPlayer']) {
    assert.throws(() => d[method]('BLUE', 'ADC', '3196'), /英雄专属/);
    assert.throws(() => d[method]('BLUE', 'ADC', '3042'), /不可直接购买/);
  }
  assert.deepEqual(d.getState(), before);
});

test('实战表和装备目录：人类全托管与双 AI 同种子、同背包、同结果，无重复鞋和工资装', () => {
  for (const { id } of S6_PRESET_MATCHUPS) {
    const run = (BLUE, RED) => createDirector({ board: buildPresetBoard(id), seed: 42, controllers: { BLUE, RED } }).autoPlayToEnd();
    const watch = run('LOCAL_AI', 'LOCAL_AI');
    for (const side of ['BLUE', 'RED']) {
      const auto = side === 'BLUE' ? run('HUMAN', 'LOCAL_AI') : run('LOCAL_AI', 'HUMAN');
      assert.deepEqual(auto.result, watch.result);
      assert.deepEqual(auto.inventories, watch.inventories);
      for (const player of auto.snapshot.teams[side].players) {
        const inv = auto.inventories[side][player.role];
        const items = inv.slots.filter(Boolean).map(slot => catalog.byId.get(slot.itemId));
        assert.ok(items.filter(i => i.isBoots).length <= 1);
        assert.ok(items.filter(i => i.goldGen).length <= 1);
        assert.ok(items.some(i => i.isCore));
        assert.equal(inv.pocketGold + inv.spentGold + inv.realizedLoss, player.gold);
      }
    }
  }
});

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

  const nextState = director.submitTurn({ turnKey: director.getState().snapshot.next.turnKey, BLUE: 'AUTO', RED: 'AUTO' });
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
    const st = director.submitTurn({ turnKey: director.getState().snapshot.next.turnKey, BLUE: 'AUTO', RED: 'AUTO' });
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
