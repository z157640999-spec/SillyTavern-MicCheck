import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, displayStats, openLedger, phaseAt, projectTeam } from '../engine/match_sim/economy.js';
import { compilePowerProfiles, evaluatePlayerPower } from '../engine/match_sim/power_model.js';
import { createMatch } from '../engine/match_sim/index.js';

// 仅接口测试用的虚拟装备、版本区间和幅度，不属于历史平衡数据。
const effect = (id, when, delta = 0.05, group = id) => ({ id, group, when, delta });
const croc = {
  champId: 'Renekton', role: 'Top', fromPatch: '9.1', toPatch: '9.19', effects: [
    effect('three', { minLevel: 3, maxLevel: 5, scene: 'SKIRMISH' }),
    effect('ult', { minLevel: 6, ultReady: true, scene: 'OBJECTIVE' }),
    effect('advantage', { vs: { champId: 'Test', role: 'Top', minLevelLead: 1 } }),
  ],
};
const player = { level: 3, gold: 1500, study: 200 };
const cores = ['A1', 'A2', 'A3'];

test('power: patch, day and form boundaries, overlaps and unrecognised conditions', () => {
  const profile = { ...croc, form: 'old', fromDate: '2019-03-01', toDate: '2019-04-01' };
  const select = (patch, day, form = 'old') => compilePowerProfiles([profile], patch, day)('Renekton', 'Top', form);
  assert(select(901, '2019-03-01'));
  assert(select(919, '2019-04-01'));
  assert(!select(919.5, '2019-04-01'));
  assert(!select(918, null));
  assert(!select(918, '2019-04-02'));
  assert(!select(918, '2019-04-01', 'new'));
  assert.throws(() => compilePowerProfiles([croc, croc], 918)('Renekton', 'Top'));
  assert.throws(() => compilePowerProfiles([{ ...croc, effects: [effect('bad', { minLvl: 6 })] }], 918));
});

test('power: 3 vs 2, no remote counters in races, unlocked ult is not necessarily ready', () => {
  const foes = [{ role: 'Top', champId: 'Test', level: 2 }];
  const check = (level, scene, facts = {}, enemies = foes) =>
    evaluatePlayerPower(croc, { ...player, level }, facts, scene, enemies).applied;
  assert.deepEqual(check(2, 'SKIRMISH'), []);
  assert.deepEqual(check(3, 'SKIRMISH'), ['three', 'advantage']);
  assert.deepEqual(check(3, 'SKIRMISH', {}, []), ['three']);
  assert.deepEqual(check(3, 'RACE'), []);
  assert.deepEqual(check(5, 'OBJECTIVE', { ultReady: true }, []), []);
  assert.deepEqual(check(6, 'OBJECTIVE', {}, []), []);
  assert.deepEqual(check(6, 'OBJECTIVE', { ultReady: false }, []), []);
  assert.deepEqual(check(6, 'OBJECTIVE', { ultReady: true }, []), ['ult']);
});

test('power: actual core combination, keystone, group priority and capped total, no money from items', () => {
  const profile = { ...croc, champId: 'Caitlyn', role: 'ADC', effects: [
    effect('three', { coreItems: cores }, 0.14, 'build'),
    effect('two', { coreItems: cores.slice(0, 2) }, 0.04, 'build'),
    effect('rune', { keystoneId: 'fixture_rune' }, 0.12),
  ] };
  const p = { gold: 12000, study: 2100, level: 11 };
  const run = facts => evaluatePlayerPower(profile, p, facts, 'TEAMFIGHT');
  assert.deepEqual(run({}).applied, []);
  assert.deepEqual(run({ spentGold: 8000, coreItems: ['A1', 'A2', 'boots'] }).applied, ['two']);
  const result = evaluatePlayerPower(profile, { ...p, keystoneId: 'fixture_rune' },
    { spentGold: 9000, coreItems: cores }, 'TEAMFIGHT');
  assert.deepEqual(result.applied, ['three', 'rune']);
  assert.equal(result.base, 11100);
  assert.equal(result.delta, 0.20);
  assert.throws(() => run({ coreItems: cores }));
  assert.throws(() => run({ spentGold: 12001 }));
});

test('power: same absolute budget, opposite equipment and level preferences', () => {
  const run = (sensitivity, gold) => evaluatePlayerPower({ effects: [], mix: { referenceGoldShare: 0.8, sensitivity } },
    { gold, study: 10000 - gold }, {}, 'SKIRMISH').power;
  assert.equal(run(0, 9000), run(0, 7000));
  assert(run(0.5, 9000) > run(0.5, 7000));
  assert(run(-0.5, 9000) < run(-0.5, 7000));
});

test('power: a 5:00 contest cannot borrow level 6 from 8:00 and preview never adds money', () => {
  const team = { players: ROLES.map(() => ({ value: 500, study: 0 })) };
  openLedger(team).accrue(phaseAt(0));
  const before = structuredClone(team);
  const mid = sec => displayStats(projectTeam(team, phaseAt(3), sec).players[2]);
  assert(mid(300).level < 6);
  assert(mid(480).level >= 6);
  assert.deepEqual(team, before);
  const projected = mid(480);
  openLedger(team).accrue(phaseAt(3));
  assert.deepEqual(displayStats(team.players[2]), projected);
});

function fixture() {
  const byId = {}, slots = {};
  for (const side of ['BLUE','RED']) slots[side] = ROLES.map(role => {
    const id = role === 'Top' && side === 'BLUE' ? 'Renekton' : `${side}_${role}`;
    byId[id] = { id, status: 'AVAILABLE', role_tiers: {} };
    return { assignedRole: role, lockedChampId: id, loadout: { keystoneId: 'fixture_rune' } };
  });
  return { phase: 'COMPLETE', stagePool: { byId, stage: { patch: '9.19' } }, slots };
}

test('power: optional integration, invalid snapshots remain retryable and no private state leaks', () => {
  const bp = fixture();
  const baseline = createMatch(bp, { seed: 42 }).run();
  const missing = createMatch(bp, { seed: 42, powerProfiles: [{ ...croc, toPatch: '9.18' }] }).run();
  assert.deepEqual(missing, baseline);
  const game = createMatch(bp, { powerProfiles: [croc] });
  const before = game.snapshot(), key = before.next.turnKey, moves = { BLUE: 'AU', RED: 'AU' };
  assert.throws(() => game.step(key, moves, { atSec: 180 }));
  assert.throws(() => game.step(key, moves, { atSec: 1, A: { Top: { spentGold: 9999 } } }));
  assert.deepEqual(game.snapshot(), before);
  game.step(key, moves, { atSec: 175, A: { Top: { spentGold: 500, ultReady: false } } });
  assert.doesNotMatch(JSON.stringify(game.run()), /fixture_rune|spentGold|ultReady|applied|profile/);
});

test('power: no profiles still validates combat time, credits purchases and excludes unspent gold', () => {
  const bp = fixture();
  const moves = { BLUE: 'AU', RED: 'AU' };
  const first = createMatch(bp), before = first.snapshot();
  for (const invalid of [{ atSec: 180 }, { A: { Top: { spentGold: 501 } } }, { B: { Mid: { ultReady: 1 } } }]) {
    assert.throws(() => first.step(before.next.turnKey, moves, invalid));
    assert.deepEqual(first.snapshot(), before);
  }
  const roster = spentGold => Object.fromEntries(ROLES.map(role => [role, { spentGold }]));
  let flips = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const play = spent => {
      const game = createMatch(bp, { seed, mistakes: false });
      return game.step(game.snapshot().next.turnKey, moves, { A: roster(spent), B: roster(500) }).winner;
    };
    const poor = play(0), equipped = play(500);
    if (poor !== equipped) {
      assert.equal(equipped, 'BLUE');
      flips++;
    }
  }
  assert.ok(flips > 0, '缺少档案不应使装备快照失效');
});

test('power: a matched BP keystone reaches resolution, while unrelated profiles do not change the seed', () => {
  const bp = fixture();
  const resolve = (seed, keystoneId) => {
    const profile = { ...croc, effects: [effect('rune', { keystoneId }, 0.20)] };
    const game = createMatch(bp, { seed, mistakes: false, powerProfiles: [profile] });
    return game.step(game.snapshot().next.turnKey, { BLUE: 'AU', RED: 'AU' }, { atSec: 175 }).winner;
  };
  let wins = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const a = resolve(seed, 'fixture_rune'), b = resolve(seed, 'other');
    if (a !== b) { assert.equal(a, 'BLUE'); wins++; }
  }
  assert(wins > 0);
});

// 以下换算仅用于测试，不代表历史英雄数值。
const qRule = {
  id: 'q', group: 'skill', when: { scene: 'SKIRMISH' },
  stack: { key: 'nasusQ', mode: 'LINEAR', unit: 'POWER', points: [[100, 100], [300, 200]] },
};
const nasus = { champId: 'Nasus', role: 'Top', fromPatch: '9.1', toPatch: '9.19', effects: [qRule] };

test('stacks: fixed combat points interpolate, saturate and never multiply with wealth or repeat', () => {
  const profile = compilePowerProfiles([nasus], 919)('Nasus', 'Top');
  const run = (n, gold = 1800, scene = 'SKIRMISH') => evaluatePlayerPower(profile, { ...player, gold },
    { stacks: { nasusQ: n } }, scene);
  for (const [n, value] of [[0,0], [50,50], [100,100], [200,150], [300,200], [999,200]]) {
    for (const gold of [1800, 9800]) {
      const r = run(n, gold);
      assert(Math.abs(r.power - r.base - value) < 1e-8);
      assert.deepEqual(run(n, gold), r);
    }
  }
  assert.equal(run(300, 1800, 'TEAMFIGHT').delta, 0);
  assert.equal(run(300, 300).delta, 0.20);
  assert.deepEqual(evaluatePlayerPower(profile, player, {}, 'SKIRMISH').applied, []);
  assert.deepEqual(evaluatePlayerPower(profile, player, { stacks: { marks: 999 } }, 'SKIRMISH').applied, []);
});

test('stacks: thresholds, independent counters, duplicate suppression and shared effect groups', () => {
  const mark = { id: 'mark', group: 'range', when: {},
    stack: { key: 'marks', mode: 'STEP', unit: 'RATIO', points: [[4, 0.04], [7, 0.08]] } };
  const profile = { ...nasus, champId: 'Kindred', role: 'Jungle', effects: [mark,
    { ...mark, id: 'duplicate', group: 'other' }, effect('fallback', {}, 0.01, 'range'),
    { ...mark, id: 'temporary', group: 'temp', stack: { ...mark.stack, key: 'temporary' } }] };
  const run = (marks, temporary = 0) => evaluatePlayerPower(profile, player, { stacks: { marks, temporary } }, 'TEAMFIGHT');
  assert.deepEqual(run(3).applied, ['fallback']);
  assert.equal(run(4).delta, 0.04);
  assert.equal(run(6).delta, 0.04);
  assert.equal(run(7).delta, 0.08);
  assert.deepEqual(run(7, 4).applied, ['mark', 'temporary']);
  assert.equal(run(7, 4).delta, 0.12);
  assert.equal(run(7, 0).delta, 0.08);
});

test('stacks: malformed definitions and counts are rejected before combat; valid state stays private', () => {
  for (const change of [{ points: [[1,1],[1,2]] }, { points: [[-1,2]] }, { mode: 'unknown' }, { unit: 'GOLD' }]) {
    assert.throws(() => compilePowerProfiles([{ ...nasus, effects: [{ ...qRule, stack: { ...qRule.stack, ...change } }] }], 919));
  }
  assert.throws(() => compilePowerProfiles([{ ...nasus, effects: [{ ...qRule, delta: 0.05 }] }], 919));
  const bp = fixture();
  bp.slots.BLUE[0].lockedChampId = 'Nasus';
  bp.stagePool.byId.Nasus = { status: 'AVAILABLE' };
  const game = createMatch(bp, { powerProfiles: [nasus] });
  const before = game.snapshot(), moves = { BLUE: 'AU', RED: 'AU' };
  const play = n => game.step(before.next.turnKey, moves, { atSec: 175, A: { Top: { stacks: { nasusQ: n } } } });
  for (const invalid of [-1, 1.2, '100', NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => play(invalid));
  assert.deepEqual(game.snapshot(), before);
  play(100);
  assert.doesNotMatch(JSON.stringify(game.run()), /nasusQ|stacks/);
});
