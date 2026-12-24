import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, sum } from '../engine/match_sim/economy.js';
import { evaluatePlayerPower } from '../engine/match_sim/power_model.js';
import {
  BOUNTY_TEAM_GOLD, DEATH_STREAK_GOLD, replayS6, s6BuffPower, s6Camp, s6KillXp, s6Passive, s6TowerDamageRatio, s6Wave,
} from '../engine/match_sim/s6_environment.js';
import { s6FarmRoute } from '../scripts/s6_farm_route.mjs';

const wave = (number, options = {}) => ({ kind: 'WAVE', at: s6Wave(number).spawn + 50, team: 'A',
  lane: 'Mid', number, nearby: ['Mid'], lastHits: { Mid: s6Wave(number).count }, ...options });
const camp = (at, camp, options = {}) => ({ at, kind: 'CAMP', team: 'A', role: 'Jungle', owner: 'A', camp, jungleItem: true, ...options });
const tower = (at, tier, options = {}) => ({ at, kind: 'TOWER', team: 'A', lane: 'Top', tier, nearby: ['Top'], ...options });
const epic = (at, kind, options = {}) => ({ at, kind, team: 'A', role: 'Jungle', nearby: ['Jungle', 'Mid'], ...options });
const dragon = (at, element, options) => epic(at, 'DRAGON', { element, ...options });
const death = (at, role, killer) => ({ at, role, killer, kind: 'DEATH', team: 'A' });
const total = (s, kind, field = 'gold', team = 'A') => sum(s.journal.filter(e => e.kind === kind && e.team === team).map(e => e[field]));
const invalid = events => assert.throws(() => replayS6(events, 3600), /S6:/);

function verify(s) {
  for (const key of ['A', 'B']) {
    const t = s.teams[key];
    for (const role of ROLES) {
      const p = t.players[role];
      const entries = s.journal.filter(e => e.team === key && e.role === role);
      for (const field of ['gold', 'xp', 'cs', 'absolute']) {
        const start = field === 'absolute' || field === 'gold' ? 500 + s.passive : 0;
        assert.equal(p[field], start + sum(entries.map(e => e[field])));
      }
      assert.equal(p.absolute, p.gold + Math.floor(p.xp / 4));
      assert(p.level >= 1 && p.level <= 18 && p.xp <= 18360);
    }
    assert.equal(t.absolute, sum(ROLES.map(r => t.players[r].absolute)));
  }
}

test('S6: birth gold, ambient clock, dynamic lowest two and supported patch', () => {
  assert.equal(replayS6([], 0).teams.A.gold, 2500);
  assert.equal(s6Passive(120), 0);
  assert.equal(s6Passive(220), 204);
  assert.throws(() => replayS6([], 120, '6.8'));
  assert.throws(() => replayS6([], 0.5));
  assert.throws(() => replayS6([wave(2), wave(1)], 500));
  const s = replayS6([tower(728, 'OUTER')], 730);
  const affected = at => s.journal.filter(e => e.team === 'A' && e.kind === 'LOW_INCOME' && e.at === at).map(e => e.role);
  assert.deepEqual(affected(725), ['Top', 'Jungle']);
  assert.deepEqual(affected(730), ['Mid', 'ADC']);
  assert.equal(total(s, 'LOW_INCOME'), 8);
  verify(s);
});

test('S6: first siege wave, cadence changes, missed waves, no future or duplicate CS', () => {
  assert.equal(s6Wave(1).spawn, 75);
  assert.deepEqual([1,2,3,36,37,38,39,40,41,69,70].map(i => s6Wave(i).count[2]), [0,0,1,1,0,0,1,0,1,1,1]);
  const events = [wave(1), wave(2, { lastHits: {} }), wave(3, { lastHits: {}, nearby: [] })];
  assert.equal(replayS6(events, 124).teams.A.xp, 0);
  const s = replayS6(events, 185);
  assert.equal(total(s, 'WAVE'), 111);
  assert.equal(s.teams.A.xp, 530);
  assert.equal(s.teams.A.cs, 6);
  assert.equal(total(replayS6([wave(3)], 200), 'WAVE'), 156);
  invalid([wave(1, { at: 74 })]);
  invalid([wave(1), wave(1)]);
  invalid([...events, wave(3)]);
  invalid([wave(1, { lastHits: { Mid: [3,3,1] } })]);
  invalid([wave(1, { lastHits: { Mid: [3,,0] } })]);
  invalid([wave(1, { nearby: ['Top'] })]);
  verify(s);
});

test('S6: shared XP retains fractions, allocating last hits cannot mint extra gold', () => {
  const duo = { nearby: ['ADC', 'Support'], lastHits: { ADC: [2,2,0], Support: [1,1,0] } };
  const s = replayS6([wave(1, duo), wave(2, duo), wave(4, duo)], 220);
  assert.equal(s.teams.A.players.ADC.xp, 518);
  assert.equal(s.teams.A.players.Support.xp, 518);
  assert.equal(total(s, 'WAVE'), 111 + 111 + 112);
  assert.equal(s.teams.A.players.Support.cs, 6);
  invalid([wave(1, { ...duo, lastHits: { ADC: [3,2,0], Support: [1,1,0] } })]);
  invalid([wave(1, { nearby: ['Mid', 'Mid'] })]);
  verify(s);
});

test('S6: XP is capped per hero, overflow does not turn into gold or power', () => {
  const events = Array.from({ length: 70 }, (_, i) => wave(i + 1));
  const s = replayS6(events, 2300);
  const p = s.teams.A.players.Mid;
  assert.equal(p.level, 18);
  assert.equal(p.xp, 18360);
  assert.equal(p.study, 4590);
  assert.equal(s.journal.filter(e => e.kind === 'WAVE').at(-1).xp, 0);
  assert.equal(evaluatePlayerPower(null, p, { spentGold: 1000 }, 'LANE').base, 5590);
  verify(s);
});

test('S6: six camps, actual monster CS, opening threshold, catch-up and denied invades', () => {
  const events = ['GROMP','BLUE','WOLVES','RAPTORS','RED','KRUGS'].map((c,i) => camp(110 + i*20, c));
  const jg = at => replayS6(events, at).teams.A.players.Jungle;
  assert.deepEqual([110,130,150,210].map(t => jg(t).level), [2,2,3,4]);
  assert.equal(jg(210).cs, 16);
  assert.equal(total(replayS6(events, 210), 'CAMP'), 566);
  assert.equal(s6Camp('RAPTORS', { jungleItem: true, levelGap: 1 }).xp - s6Camp('RAPTORS').xp, 170);
  assert.equal(s6Camp('GROMP', { jungleItem: true, levelGap: 5 }, true).xp, 280);
  assert.equal(s6Camp('GROMP', { jungleItem: false, levelGap: 2 }).xp, s6Camp('GROMP').xp);
  invalid([camp(99, 'GROMP')]);
  invalid([camp(100, 'GROMP', { team: 'B' }), camp(199, 'GROMP')]);
  const s = replayS6([camp(100, 'GROMP', { team: 'B' }), camp(200, 'GROMP')], 200);
  assert.equal(s.teams.A.cs, 1);
  assert.equal(s.teams.B.cs, 1);
  verify(s);
});

test('S6: river timers are independent; shrine only helps rotation on its own bank', () => {
  const crab = (at, owner = 'Top', team = 'A') => camp(at, 'SCUTTLE', { owner, team });
  invalid([crab(149)]);
  invalid([crab(150), crab(329, 'Top', 'B')]);
  const events = [crab(150), crab(150, 'Bot', 'B'), crab(330, 'Top', 'B')];
  const gain = (at, river, scene = 'ROTATE') => s6BuffPower(replayS6(events, at), 'A', scene, { Top: 1000 }, { river }).bonus;
  assert.equal(gain(224, 'Top'), 30);
  assert.equal(gain(224, 'Bot'), 0);
  assert.equal(gain(224, 'Top', 'FIGHT'), 0);
  assert.equal(gain(225, 'Top'), 0);
  assert.equal(replayS6(events, 330).teams.B.cs, 2);
});

test('S6: red and blue transfer once only on an actual champion kill, refresh and expire', () => {
  const events = [camp(100, 'RED'), camp(120, 'BLUE'), death(220, 'Jungle', 'Mid'), camp(400, 'RED')];
  const buffs = at => replayS6(events, at).teams;
  assert.deepEqual(buffs(219).A.players.Jungle.buffs, { RED: 220, BLUE: 240 });
  assert.deepEqual(buffs(220).A.players.Jungle.buffs, {});
  assert.deepEqual(buffs(220).B.players.Mid.buffs, { BLUE: 310 });
  assert.deepEqual(buffs(310).B.players.Mid.buffs, {});
  assert.deepEqual(buffs(400).A.players.Jungle.buffs, { RED: 490 });
  invalid([camp(100, 'RED'), camp(399, 'RED', { team: 'B' })]);
  invalid([death(150, 'Mid', 'Other')]);
  const execute = replayS6([camp(100, 'BLUE'), death(150, 'Jungle')], 151);
  assert.equal(s6BuffPower(execute, 'B', 'FIGHT', { Jungle: 1000 }).bonus, 0);
});

test('S6: first turret awarded globally once, lane order and Nexus gates, no turret XP', () => {
  assert.equal(s6TowerDamageRatio('Top', 'OUTER', 299), 0.5);
  assert.equal(s6TowerDamageRatio('Bot', 'OUTER', 299), 1);
  assert.equal(s6TowerDamageRatio('Mid', 'OUTER', 300), 1);
  const first = tower(450, 'OUTER');
  const other = tower(450, 'OUTER', { team: 'B', nearby: ['ADC', 'Support'] });
  const events = [first, other, tower(500, 'INNER'), tower(530, 'INHIB'),
    tower(560, 'NEXUS', { index: 1 }), tower(600, 'NEXUS', { index: 2 })];
  const early = replayS6(events, 450);
  assert.equal(total(early, 'TOWER'), 1150);
  assert.equal(early.teams.A.players.Top.gold - 500 - early.passive, 650);
  assert.equal(total(early, 'TOWER', 'gold', 'B'), 750);
  const s = replayS6(events, 600);
  assert.equal(total(s, 'TOWER'), 1150 + 800 * 2 + 375 * 2);
  assert.equal(s.teams.A.xp, 0);
  invalid([first, first]);
  invalid([tower(500, 'INNER')]);
  invalid([first, tower(500, 'NEXUS', { index: 1 })]);
  assert.equal(total(replayS6([tower(450, 'OUTER', { nearby: [] })], 450), 'TOWER'), 625);
  verify(s);
});

test('S6: Herald is a single holder, persists through death, expires exactly and cannot be summoned', () => {
  const herald = at => epic(at, 'HERALD', { holder: 'Mid' });
  invalid([herald(359)]);
  invalid([herald(360), herald(660)]);
  invalid([herald(1185)]);
  invalid([{ ...herald(1195), engagedAt: 1184 }]);
  assert.equal(total(replayS6([{ ...herald(1194), engagedAt: 1184 }], 1194), 'HERALD'), 250);
  const events = [herald(360), death(361, 'Mid', 'Top')];
  const s = replayS6(events, 1559);
  assert.equal(total(s, 'HERALD', 'xp'), 200);
  assert.equal(s6BuffPower(s, 'A', 'DUEL', { Mid: 1000 }).bonus, 75);
  assert.equal(s6BuffPower(s, 'A', 'DUEL', { Jungle: 1000 }).bonus, 0);
  assert.equal(s6BuffPower(s, 'A', 'FIGHT', { Mid: 1000 }).bonus, 0);
  assert.equal(s6BuffPower(replayS6(events, 1560), 'A', 'DUEL', { Mid: 1000 }).bonus, 0);
  verify(s);
});

test('S6: elements use shared timers, three types per map, three stacks and local XP only', () => {
  const fire = t => dragon(t, 'INFERNAL', { dragonLevel: 6 });
  invalid([fire(149)]);
  invalid([fire(150), dragon(509, 'OCEAN', { team: 'B' })]);
  invalid([fire(150), fire(510), fire(870), fire(1230)]);
  invalid([fire(150), dragon(510, 'CLOUD'), dragon(870, 'MOUNTAIN'), dragon(1230, 'OCEAN', { team: 'B' })]);
  invalid([dragon(150, 'CLOUD', { dragonLevel: 6, xpPool: 150 })]);
  const s = replayS6([fire(150), dragon(510, 'CLOUD', { dragonLevel: 15 }), dragon(870, 'OCEAN')], 900);
  assert.equal(total(s, 'DRAGON'), 75);
  assert.equal(total(s, 'DRAGON', 'xp'), 75 + 300 + 150);
  assert.equal(s.teams.A.players.Top.xp, 0);
  const gain = scene => s6BuffPower(s, 'A', scene, { Mid: 1000 }).bonus;
  assert.deepEqual(['FIGHT','ROTATE','SUSTAIN','EPIC'].map(gain), [24,25,20,0]);
  verify(s);
});

test('S6: 35:00 does not replace an existing dragon; Elder amplification is per living holder', () => {
  const old = dragon(1739, 'MOUNTAIN');
  invalid([old, epic(2100, 'ELDER')]);
  const next = dragon(2110, 'INFERNAL');
  invalid([old, next, epic(2469, 'ELDER')]);
  const events = [old, next, epic(2470, 'ELDER', { alive: ['Jungle', 'Mid'] }), death(2471, 'Mid', 'Top')];
  invalid([...events, epic(3069, 'ELDER')]);
  assert.equal(replayS6([...events, epic(3070, 'ELDER')], 3070).teams.A.elders, 2);
  const s = replayS6(events, 2471), before = structuredClone(s);
  assert.equal(total(s, 'ELDER'), 25);
  const gain = (scene, role) => s6BuffPower(s, 'A', scene, { [role]: 1000 }).bonus;
  assert.equal(gain('SIEGE', 'Jungle'), 105);
  assert.equal(gain('SIEGE', 'Mid'), 70);
  assert.equal(gain('FIGHT', 'Top'), 24);
  assert.equal(gain('FIGHT', 'Jungle'), 81);
  assert.deepEqual(s, before);
  assert.equal(s6BuffPower(replayS6(events, 2590), 'A', 'FIGHT', { Jungle: 1000 }).bonus, 24);
  verify(s);
});

test('S6: Baron local and team rewards are separate; minions and deaths gate the temporary siege bonus', () => {
  const baron = at => epic(at, 'BARON', { alive: ['Jungle','Mid','Top'] });
  invalid([baron(1199)]);
  invalid([baron(1200), baron(1619)]);
  assert.equal(total(replayS6([baron(1200), baron(1620)], 1620), 'BARON'), 3050);
  const events = [baron(1200), death(1201, 'Jungle', 'Mid')];
  const s = replayS6(events, 1409);
  assert.equal(total(s, 'BARON'), 1525);
  assert.equal(total(s, 'BARON', 'xp'), 3800);
  assert.equal(s.teams.A.players.Jungle.xp, 1000);
  assert.equal(s.teams.A.players.Top.xp, 600);
  const bases = { Jungle: 1000, Mid: 1000, ADC: 1000 };
  assert.equal(s6BuffPower(s, 'A', 'SIEGE', bases).bonus, 40);
  assert.equal(s6BuffPower(s, 'A', 'SIEGE', bases, { hasWave: true }).bonus, 150);
  assert.equal(s6BuffPower(replayS6(events, 1410), 'A', 'SIEGE', bases, { hasWave: true }).bonus, 0);
  assert.throws(() => s6BuffPower(s, 'A', 'DUEL', bases));
  assert.throws(() => s6BuffPower(s, 'A', 'FIGHT', { Top: -1 }));
  verify(s);
});

test('S6: the same farm route replays without training CSV, team bias, residual payouts or state carryover', () => {
  const route = s6FarmRoute(), copy = structuredClone(route);
  const mirror = route.map(e => ({ ...e, team: 'B', ...(e.kind === 'CAMP' ? { owner: 'B' } : {}) }));
  for (const [at, cs, gold, xp] of [[600, 287, 13900, 18270], [900, 459, 21075, 28958]]) {
    const s = replayS6(route, at);
    assert.deepEqual([s.teams.A.cs, s.teams.A.gold, s.teams.A.xp], [cs, gold, xp]);
    assert.deepEqual(s.teams.A, replayS6(mirror, at).teams.B);
    assert.deepEqual(s, replayS6(route, at));
    assert(s.journal.every(e => e.at <= at && ['WAVE','CAMP','LOW_INCOME'].includes(e.kind)));
    verify(s);
  }
  assert.deepEqual(route, copy);
});

test('S6: first blood is 400g once; executes neither take first blood nor award economy', () => {
  const events = [
    death(100, 'Mid'),
    { ...death(120, 'Top', 'Top'), assists: ['Jungle'] },
    { ...death(150, 'Bot' in {} ? 'Bot' : 'ADC', 'ADC'), firstBlood: false },
  ];
  const s = replayS6(events, 160);
  assert.equal(total(s, 'KILL', 'gold', 'B'), 400 + 300);
  assert.equal(total(s, 'ASSIST', 'gold', 'B'), 200);
  assert.equal(s.teams.B.kills, 2);
  assert.equal(s.teams.B.assists, 1);
  assert.equal(s.teams.A.deaths, 3);
  assert.equal(s.teams.B.players.Top.kills, 1);
  assert.equal(s.teams.B.players.Jungle.assists, 1);
  assert.equal(s.teams.A.players.Mid.deathStreak, 0);
  invalid([death(100, 'Mid', 'Mid'), { ...death(120, 'Top', 'Top'), firstBlood: true }]);
  invalid([{ ...death(100, 'Mid'), assists: ['Jungle'] }]);
  invalid([{ ...death(100, 'Mid'), xpShare: ['Jungle'] }]);
  verify(s);
});

test('S6: 50% assist pool splits evenly with remainder conservation and rejects invalid assists', () => {
  const events = [
    { ...death(100, 'ADC', 'ADC'), firstBlood: false, assists: ['Support', 'Jungle', 'Mid'] },
    { ...death(110, 'Top', 'Top'), firstBlood: false, assists: ['Mid'] },
  ];
  const s = replayS6(events, 120);
  assert.equal(total(s, 'KILL', 'gold', 'B'), 600);
  assert.equal(total(s, 'ASSIST', 'gold', 'B'), 150 + 150);
  assert.equal(s.teams.B.players.Support.gold - 500, 50);
  assert.equal(s.teams.B.players.Jungle.gold - 500, 50);
  assert.equal(s.teams.B.players.Mid.gold - 500, 200);
  invalid([{ ...death(100, 'Mid', 'Mid'), assists: ['Mid'] }]);
  invalid([{ ...death(100, 'Mid', 'Mid'), assists: ['Top', 'Top'] }]);
  verify(s);
});

test('S6: 5.22 team bounty rewards 5x tier gold and drops bountyTier by 3 on death', () => {
  assert.deepEqual(BOUNTY_TEAM_GOLD, [0, 20, 30, 60, 70, 90]);
  const events = [
    { at: 100, team: 'B', kind: 'DEATH', role: 'Mid', killer: 'Mid', firstBlood: false },
    { at: 110, team: 'B', kind: 'DEATH', role: 'Top', killer: 'Mid', firstBlood: false },
    { at: 120, team: 'B', kind: 'DEATH', role: 'Jungle', killer: 'Mid', firstBlood: false },
    { at: 130, team: 'B', kind: 'DEATH', role: 'ADC', killer: 'Mid', firstBlood: false },
    { at: 140, team: 'A', kind: 'DEATH', role: 'Mid', killer: 'Mid', firstBlood: false },
    { at: 150, team: 'A', kind: 'DEATH', role: 'Mid', killer: 'Mid', firstBlood: false },
  ];
  const s = replayS6(events, 160);
  assert.equal(s.teams.A.players.Mid.kills, 4);
  assert.equal(s.teams.A.players.Mid.bountyTier, 0);
  assert.equal(s.teams.A.players.Mid.deaths, 2);
  // Tier 4 shutdown -> 70x5 = 350; remaining Tier 1 shutdown -> 20x5 = 100.
  assert.equal(total(s, 'BOUNTY', 'gold', 'B'), 350 + 100);
  verify(s);
});

test('S6: death streak gold decays to 50 floor and resets on kill or assist', () => {
  assert.deepEqual(DEATH_STREAK_GOLD, [300, 274, 220, 176, 140, 112, 90, 72, 58, 50]);
  const events = [
    { ...death(100, 'Top', 'Top'), firstBlood: false },
    { ...death(110, 'Top', 'Top'), firstBlood: false },
    { ...death(120, 'Top', 'Top'), firstBlood: false },
    { at: 130, team: 'B', kind: 'DEATH', role: 'Support', killer: 'Top', firstBlood: false },
    { ...death(140, 'Top', 'Top'), firstBlood: false },
  ];
  const s = replayS6(events, 150);
  assert.equal(total(s, 'KILL', 'gold', 'B'), 300 + 274 + 220 + 300);
  assert.equal(s.teams.A.players.Top.deathStreak, 1);
  verify(s);
});

test('S6: 6.13 kill XP formula handles early scale, level diff catch-up/decay, floor, xpShare and cap', () => {
  assert.equal(s6KillXp(1, 1, 1), Math.round((90 + 50) * 0.50));
  assert.equal(s6KillXp(9, 9, 1), 90 + 50 * 9);
  assert(s6KillXp(10, 6, 1) > s6KillXp(10, 10, 1));
  assert(s6KillXp(6, 10, 1) < s6KillXp(6, 6, 1));
  assert.equal(s6KillXp(1, 18, 1), Math.max(1, Math.round((140 * 0.50) * 0.20)));
  assert.throws(() => s6KillXp(0, 1, 1), /S6:/);
  assert.throws(() => s6KillXp(1, 19, 1), /S6:/);
  assert.throws(() => s6KillXp(1, 1, 6), /S6:/);

  const remote = replayS6([{ ...death(100, 'Mid', 'Mid'), firstBlood: false, xpShare: ['Jungle', 'Support'] }], 110);
  assert.equal(remote.teams.B.players.Mid.xp, 0);
  assert.equal(remote.teams.B.players.Mid.gold - 500, 300);
  assert(remote.teams.B.players.Jungle.xp > 0);
  assert(remote.teams.B.players.Support.xp > 0);
  verify(remote);
});

test('S6: SUPPORT_GOLD credits explicitly and rejects invalid arguments', () => {
  const events = [
    { at: 150, team: 'A', kind: 'SUPPORT_GOLD', role: 'Support', gold: 25, source: 'COIN' },
    { at: 180, team: 'A', kind: 'SUPPORT_GOLD', role: 'Support', gold: 40, source: 'TRIBUTE' },
    { at: 210, team: 'B', kind: 'SUPPORT_GOLD', role: 'Support', gold: 35, source: 'RELIC' },
  ];
  const s = replayS6(events, 220);
  assert.equal(total(s, 'SUPPORT_GOLD', 'gold', 'A'), 65);
  assert.equal(total(s, 'SUPPORT_GOLD', 'gold', 'B'), 35);
  invalid([{ at: 150, team: 'A', kind: 'SUPPORT_GOLD', role: 'Support', gold: 0, source: 'COIN' }]);
  invalid([{ at: 150, team: 'A', kind: 'SUPPORT_GOLD', role: 'Support', gold: 2001, source: 'COIN' }]);
  invalid([{ at: 150, team: 'A', kind: 'SUPPORT_GOLD', role: 'Support', gold: 10, source: 'UNKNOWN' }]);
  verify(s);
});
