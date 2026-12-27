import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, simulateGame } from '../engine/match_sim/index.js';
import { ROLES, ALL, UPPER, displayStats, split, openLedger, teamValue, combatProfile, phaseAt, pressure, power } from '../engine/match_sim/economy.js';
import { createMap, objectiveWindows, claim } from '../engine/match_sim/objectives.js';
import { readFileSync } from 'node:fs';
import { buildStageChampionPool, resolveActiveRiftMechanics } from '../engine/timeline_rules.js';

test('match: all project stages support a full ten-player simulation using real champion IDs', () => {
  const load = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
  const stages = load('timeline_meta'), champions = load('champions');
  assert(stages.length > 0);
  for (const stage of stages) {
    const stagePool = buildStageChampionPool(champions, stage);
    const bp = board();
    bp.stagePool = stagePool;
    Object.values(bp.slots).flat().forEach((slot, i) => { slot.lockedChampId = stagePool.available[i].id; });
    const game = simulateGame(bp, { seed: 31 });
    assert(game.winningSide && game.teams[game.winningSide].progress === 6, stage.id);
  }
});

function board(patch = '7.18') {
  const byId = {}, slots = {};
  for (const side of ['BLUE', 'RED']) {
    slots[side] = ROLES.map(role => {
      const id = `${side}_${role}`;
      byId[id] = { id, status: 'AVAILABLE', best_tier: 'T0+', role_tiers: {} };
      return { assignedRole: role, ign: `${role} player`, lockedChampId: id, ovr: 85 };
    });
  }
  return { phase: 'COMPLETE', slots, stagePool: { stage: { patch }, byId }, seriesContext: { currentSides: { BLUE: 'A', RED: 'B' } } };
}
const step = (game, BLUE = 'AUTO', RED = 'AUTO') => game.step(game.snapshot().next.turnKey, { BLUE, RED });
const total = team => team.gold + team.players.reduce((n, p) => n + p.xp / 4, 0);
const transfer = { from: 'Mid', to: 'Jungle', percent: 40 };
const farm = { style: 'FARM', focus: 'L', transfer };
const options = { seed: 42, plans: { BLUE: farm } };

test('match: only complete unique legal slots, sorted by final role; no board mutations', () => {
  const bp = board();
  const before = structuredClone(bp);
  const initial = simulateGame(bp, options);
  assert.deepEqual(bp, before);
  bp.slots.RED.reverse();
  assert.deepEqual(simulateGame(bp, options), initial);
  for (const change of [b => b.phase = 'SWAP', b => b.slots.BLUE.pop(),
    b => b.slots.BLUE[1].assignedRole = 'Mid', b => b.slots.RED[2].lockedChampId = 'BLUE_Mid',
    b => b.stagePool.byId.RED_Mid.status = 'EVENT_DISABLED', b => b.stagePool.byId.RED_Mid.status = 'NOT_RELEASED',
    b => b.slots.RED[2].ovr = NaN, b => b.seriesContext.currentSides.RED = 'A']) {
    const invalid = board(); change(invalid); assert.throws(() => createMatch(invalid));
  }
  assert.throws(() => createMatch(bp, { seed: -1 }));
  assert.throws(() => createMatch(bp, { curves: { RED: { Mid: 'cheat' } } }));
});

test('match: TR date and locked patch are respected, including 7.8/7.9 herald boundary', () => {
  const bp = board('6.1');
  bp.stagePool.stage.currentDate = '2017-05-12';
  const expected = resolveActiveRiftMechanics('2017-05-12', bp.stagePool.stage).effectivePatch;
  assert.notEqual(expected, '6.1');
  assert.equal(createMatch(bp).snapshot().patch, expected);
  bp.stagePool.stage.patch_covered = true;
  assert.equal(createMatch(bp).snapshot().patch, '6.1');
  for (const [patch, at] of [[601, 240], [609, 360], [622, 600], [708, 600], [709, 600], [722, 590], [923, 480]]) {
    const map = createMap(patch);
    const window = [3, 8].flatMap(m => objectiveWindows(map, phaseAt(m))).find(o => o.kind === 'HERALD');
    assert.equal(window.at, at);
    const team = { claims: [] };
    claim(map, team, window, null, phaseAt(at < 480 ? 3 : 8));
    assert.equal(Boolean(team.siegeUntil), patch >= 709);
    assert.equal(Number.isFinite(map.herald), patch < 609 || patch >= 923);
  }
  assert.deepEqual(objectiveWindows(createMap(918), phaseAt(0)), []);
  assert.equal(objectiveWindows(createMap(918), phaseAt(3))[0].at, 300);
  assert.equal(objectiveWindows(createMap(708), phaseAt(3))[0].at, 180);
});

test('match: pressure hysteresis and stage transitions use absolute units', () => {
  const p = phaseAt(13);
  assert.equal(pressure(null, 2699, p), null);
  assert.equal(pressure(null, 2700, p), 'A');
  assert.equal(pressure('A', 1801, p), 'A');
  assert.equal(pressure('A', 1800, p), null);
  assert.equal(pressure('B', 2700, p), 'A');
  assert.equal(pressure('A', -2700, p), 'B');
  assert.equal(pressure('B', -1900, phaseAt(23)), null);
  assert.equal(pressure('A', 50000, phaseAt(48)), null);
  assert.deepEqual([0, 3, 8, 13, 18, 23, 28, 33, 38, 43, 48].map(m => phaseAt(m).end), [3,8,13,18,23,28,33,38,43,48,53]);
});

test('match: XP projection, exact rounding, capped level, no double counting, unique sources', () => {
  assert.deepEqual(split(3, [1,1,1,1,1]), [1,1,1,0,0]);
  const team = { players: ROLES.map(role => ({ role, value: 500, study: 0, ...combatProfile(role, 'x') })), dragons: 0 };
  const ledger = openLedger(team), frame = phaseAt(0);
  ledger.accrue(frame);
  const initial = teamValue(team);
  assert.equal(initial, 2500 + 3150 + 764);
  assert.equal(power(team, ALL, frame), initial);
  assert.equal(power(team, UPPER, frame), team.players.slice(0, 3).reduce((a, p) => a + p.value, 0));
  assert.deepEqual(team.players.map(p => displayStats(p).level), [3,3,3,2,2]);
  const m = ledger.transfer(2, 1, 40);
  assert(m.gold > 0 && m.xp > 0);
  assert.equal(teamValue(team), initial);
  ledger.award('clash', 463, UPPER);
  assert.throws(() => ledger.award('clash', 463, UPPER));
  ledger.verify();
  assert.equal(teamValue(team), initial + 463);
  for (const p of team.players) {
    const shown = displayStats(p);
    assert.equal(shown.gold + shown.xp / 4, p.value);
  }
  assert.equal(displayStats({ study: 70, value: 500 }).level, 2);
  const capped = displayStats({ study: 4590, value: 5000 });
  assert.deepEqual(capped, { xp: 18360, level: 18, xpInLevel: 0, xpToNext: 0, gold: 410 });
});

test('match: views are detached, no seed, hidden battle values or unpublished plans escape', () => {
  const bp = board();
  const game = createMatch(bp, options), initial = game.snapshot();
  const control = createMatch(board(), { seed: 42 });
  assert.deepEqual(game.choices('RED'), control.choices('RED'));
  assert.deepEqual(initial, control.snapshot());
  const view = game.choices('BLUE');
  view.cards.length = 0; view.transfer.percent = 1;
  initial.teams.BLUE.players[0].gold = -99;
  bp.slots.BLUE[0].ign = 'changed';
  assert.equal(game.choices('BLUE').cards.length, 3);
  assert.equal(game.choices('BLUE').transfer.percent, 40);
  assert.equal(game.snapshot().teams.BLUE.gold, 2500);
  const r = game.run();
  assert.deepEqual(r, simulateGame(board(), options));
  assert.doesNotMatch(JSON.stringify(r), /"(?:seed|value|tier|ovr|study|plan|power|curve|recommended|offers|probability)":/);
  r.teams.BLUE.players.length = 0;
  r.timeline[0].sides.BLUE.action = 'fake';
  assert.notDeepEqual(game.result(), r);
});

test('match: both intent IDs validated atomically; revision rejects stale selection', () => {
  const game = createMatch(board());
  const start = game.snapshot(), key = start.next.turnKey;
  assert.throws(() => step(game, 'AU', 'INVALID'));
  assert.throws(() => game.step(key, { BLUE: 'AU' }));
  assert.throws(() => game.setPlan('BLUE', { bonus: 99999 }));
  assert.throws(() => game.setPlan('BLUE', { transfer: { ...transfer, percent: 60 } }));
  assert.deepEqual(game.snapshot(), start);
  game.setPlan('BLUE', farm);
  assert.throws(() => game.step(key, { BLUE: 'DL', RED: 'AU' }));
  assert.throws(() => step(game, 'AU', 'AU'));
  const token = game.choices('BLUE').turnKey;
  step(game, 'DL', 'DU');
  assert.throws(() => game.step(token, { BLUE: 'DL', RED: 'DU' }));
  assert.equal(game.snapshot().completedTurns, 1);
});

test('match: a late failure preparing the director report rolls back the whole turn, including claims and random offers', () => {
  const game = createMatch(board('6.18'), { seed: 14 });
  step(game, 'DU', 'DU');
  const before = game.snapshot(), offer = game.choices('BLUE');
  const moves = { BLUE: 'AU', RED: 'AU' };
  assert.throws(() => game.step(offer.turnKey, moves, {}, (event, after) => {
    assert.equal(event.objective.kind, 'HERALD');
    assert.equal(after.completedTurns, 2);
    assert.equal(after.teams[event.winner].claims.length, 1);
    throw new Error('战报生成失败');
  }), /战报生成失败/);
  assert.deepEqual(game.snapshot(), before);
  assert.deepEqual(game.choices('BLUE'), offer);
  const other = createMatch(board('6.18'), { seed: 14 });
  step(other, 'DU', 'DU');
  assert.deepEqual(game.step(offer.turnKey, moves), step(other, 'AU', 'AU'));
  assert.deepEqual(game.run(), other.run());
});

test('match: first-turn action matrix distinguishes contact, trade, race, and double guard', () => {
  const actions = ['AU', 'AL', 'DU', 'DL'];
  const expected = [['FIGHT','RACE','COUNTER','MISS'], ['RACE','FIGHT','MISS','COUNTER'],
    ['COUNTER','MISS','FARM','FARM'], ['MISS','COUNTER','FARM','FARM']];
  for (const [i, a] of actions.entries()) for (const [j, b] of actions.entries()) {
    const g = createMatch(board());
    const e = step(g,a,b);
    assert.equal(e.kind, expected[i][j]);
    assert.equal(e.progress, 0); assert.equal(e.objective, null);
    if (e.kind === 'FARM' || e.kind === 'MISS') assert.equal(e.sides.BLUE.performer, null);
  }
  const g = createMatch(board(), options);
  assert.equal(step(g, 'T', 'AU').kind, 'TRADE');
});

test('match: explicit farm plan moves a conserved share; successful invasion disables it', () => {
  const g = createMatch(board(), options);
  const opening = step(g, 'DL', 'DU');
  const { BLUE, RED } = g.snapshot().teams;
  assert.deepEqual(opening.sides.BLUE.transfer, { from: 'Mid', to: 'Jungle', gold: 290, xp: 144 });
  assert.equal(total(BLUE), total(RED));
  assert.equal(BLUE.players[1].gold - RED.players[1].gold, 290);
  assert.equal(RED.players[2].xp - BLUE.players[2].xp, 144);
  const failure = step(g, 'DL', 'AU');
  assert.equal(failure.sides.BLUE.transfer, null);
  assert.equal(g.choices('BLUE').warning, 'ROUTE_DENIED');
  assert.equal(g.choices('BLUE').transfer, null);
  assert.equal(g.setPlan('BLUE', farm).transfer.percent, 40);
  for (const [patch, blocked] of [['8.13',false],['8.14',true],['8.15',true],['8.23',false],['9.1',true]]) {
    const offer = createMatch(board(patch), options).choices('BLUE');
    assert.equal(offer.warning === 'HUNTER_STATE_REQUIRED', blocked);
    assert.equal(!offer.transfer, blocked);
  }
});

test('match: plan conditions react to level, window, lead and minute instead of drawing unrelated cards', () => {
  const plan = { style: 'PRESS', focus: 'L', skip: ['DRAGON'], rules: [
    { when: { levelBelow: {role: 'Jungle', level: 6} }, then: { style: 'FARM' } },
    { when: { objective: 'HERALD', fromMinute: 8, beforeMinute: 13, minLead: 0, maxLead: 0 }, then: { priority: 'HERALD' } },
  ] };
  const game = createMatch(board(), { plans: { BLUE: plan } });
  for (let i = 0; i < 2; i++) {
    const choices = game.choices('BLUE');
    assert.deepEqual(choices.cards.flat().map(a => a.id).sort(), ['DL','DU','T']);
    assert(!choices.cards.flat().some(a => a.target === 'DRAGON'));
    step(game, 'DL', 'DU');
  }
  assert.equal(game.snapshot().next.keyTurn, 'HERALD');
  assert.equal(game.choices('BLUE').recommended, 'AU');
  assert.deepEqual(game.choices('BLUE').cards.flat().map(a => a.id).sort(), ['AU', 'DU', 'T']);
  const event = step(game, 'AUTO', 'DL');
  assert.equal(event.objective.kind, 'HERALD');
  assert.equal(event.progress, 0);
  assert(!game.snapshot().next.windows.some(o => o.kind === 'HERALD'));
  assert.equal(game.choices('BLUE').recommended, 'AL');
});

test('match: public gold trigger differs from hidden pressure and skipped resources stay out', () => {
  const g = createMatch(board(), { plans: { BLUE: {
    style: 'PRESS', focus: 'U', skip: ['HERALD', 'DRAGON'],
    rules: [{ when: { minLead: 300 }, then: { focus: 'L' } }],
  } } });
  step(g, 'AU', 'DL'); // 450 absolute vs 90 trade, but some of the reward is projected as XP
  const { BLUE, RED } = g.snapshot().teams;
  assert.equal(total(BLUE) - total(RED), 360);
  assert(BLUE.gold - RED.gold < 300);
  assert.equal(g.choices('BLUE').recommended, 'AU');
  step(g, 'AU', 'DL');
  assert.equal(g.choices('BLUE').recommended, 'AL');
  assert(g.choices('BLUE').cards.flat().every(a => !a.objectiveId));
});

test('match: individual opportunity is cached, requires contact, obeys phase and risk policy', () => {
  const results = new Set();
  for (let seed = 1; seed < 500; seed++) {
    const g = createMatch(board(), { seed });
    const a = g.choices('BLUE').spotlight;
    if (!a) continue;
    assert.deepEqual(g.choices('BLUE').spotlight, a);
    assert.equal(a.risk, 'HIGH');
    const mirror = createMatch(board(), { seed });
    const noWindow = step(mirror, a.id, a.zone === 'U' ? 'DL' : 'DU');
    assert.equal(noWindow.sides.BLUE.spotlight, null);
    const e = step(g, a.id, 'A' + a.zone);
    assert.equal(e.sides.BLUE.performer.role, a.role);
    results.add(e.sides.BLUE.spotlight.outcome);
  }
  assert(results.has('HIGHLIGHT') && results.has('DENIED'));
});

test('match: all defensive game reaches 48–53 resolution, no repeated gold or fabricated contact', () => {
  const g = createMatch(board(), { plans: { BLUE: farm, RED: farm } });
  assert.equal(g.result(), null);
  for (let i=0; i<10; i++) {
    const e = step(g);
    assert.equal(e.kind, 'FARM');
    assert.equal(e.winner, null);
    assert.equal(e.sides.RED.spotlight, null);
  }
  assert.equal(g.snapshot().minute, 48);
  assert.equal(g.choices('BLUE').spotlight, null);
  const e = step(g, 'PEEL', 'FLANK');
  assert.equal(e.kind, 'FINAL');
  const r = g.result();
  assert.equal(r.minute, 53);
  assert.equal(r.teams[r.winningSide].progress, 6);
  assert.equal(r.next, null);
  assert.throws(() => g.choices('RED'));
  assert.throws(() => g.step('local:11:0', {}));
  assert.deepEqual(g.run(), r);
});

test('match: stable A/B identities, no protagonist effect, OVR only changes errors', () => {
  for (let seed=1; seed<=80; seed++) {
    const bp = board();
    const opts = { seed, mistakes: false };
    const a = simulateGame(bp, opts);
    bp.slots.BLUE[0].isProtagonist = true;
    bp.slots.BLUE[0].ovr = 20;
    bp.slots.RED[2].ovr = 100;
    bp.povConfig = { enabled: true, side: 'RED', role: 'Mid' };
    assert.deepEqual(simulateGame(bp, opts), a);
    [bp.slots.BLUE, bp.slots.RED] = [bp.slots.RED, bp.slots.BLUE];
    bp.seriesContext.currentSides = { BLUE: 'B', RED: 'A' };
    const b = simulateGame(bp, opts);
    assert.notEqual(b.winningSide, a.winningSide);
    assert.deepEqual(b.teams.RED, a.teams.BLUE);
    assert.deepEqual(b.teams.BLUE, a.teams.RED);
  }
});

test('match: hundreds of complete games keep personal stats monotone, map claims unique, stable replay and winner MVP', () => {
  const kinds = new Set();
  for (let seed=1; seed<=300; seed++) {
    const bp = board(['5.24','6.18','7.8','8.19','9.19','9.24b'][seed%6]);
    const game = createMatch(bp, { seed });
    let previous = game.snapshot();
    while (previous.next) {
      const e = step(game);
      kinds.add(e.kind);
      const now = game.snapshot();
      assert.equal(now.minute, e.end);
      for (const side of ['BLUE','RED']) {
        const t = now.teams[side];
        assert.equal(t.players.reduce((n, p) => n + p.gold, 0), t.gold);
        assert.equal(e.sides[side].gold, t.gold);
        assert(t.progress >= previous.teams[side].progress && t.progress <= 6);
        t.players.forEach((p, i) => {
          const prior = previous.teams[side].players[i];
          assert(p.level >= prior.level && p.level <= 18 && p.xp >= prior.xp && p.xp <= 18360);
          assert(p.gold >= prior.gold && Number.isInteger(p.gold));
        });
      }
      previous = now;
    }
    const r = game.result();
    assert(r.minute >= 28 && r.minute <= 53);
    const claims = Object.values(r.teams).flatMap(t => t.claims);
    assert.equal(new Set(claims).size, claims.length);
    assert.equal(r.timeline.filter(e => e.keyTurn === 'HERALD').length, 1);
    assert.equal(r.teams[r.winningSide].progress, 6);
    assert(r.teams[r.winningSide].players.some(p => p.champId === r.gameSummary.mvp.champId));
    if (seed <= 10) assert.deepEqual(simulateGame(bp, { seed }), r);
  }
  for (const k of ['FIGHT','COUNTER','FARM','MISS','RACE','TRADE','SQUEEZE','FINAL']) assert(kinds.has(k), k);
});
