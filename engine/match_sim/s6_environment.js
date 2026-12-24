// S6 世界赛 6.18 资源沙盘。独立于旧回合发薪与六格塔奖；不能把两套收入相加。
// 历史规则、拟合常量及适用范围见 docs/research/08_S6资源经济与战力.md。
import { ROLES, displayStats, split, sum } from './economy.js';

const TEAMS = ['A', 'B'];
const LANES = ['Top', 'Mid', 'Bot'];
const ELEMENTS = ['INFERNAL', 'MOUNTAIN', 'CLOUD', 'OCEAN'];
const MAX_XP = 18360;
const whole = n => Number.isSafeInteger(n) && n >= 0;
function requireRule(ok, message) {
  if (!ok) throw new Error(`S6: ${message}`);
}
function members(list) {
  requireRule(Array.isArray(list) && list.length && new Set(list).size === list.length &&
    list.every(r => ROLES.includes(r)), '受益人必须为不重复的合法位置');
  return ROLES.filter(r => list.includes(r));
}

export function s6Passive(atSec) {
  requireRule(whole(atSec), '时间须为非负整数秒');
  return Math.floor(Math.max(0, atSec - 120) * 204 / 100);
}

// 一波作为原子事件；按实际收线秒结算，不在出兵时发钱。价格与经验为取整模型。
export function s6Wave(number) {
  requireRule(whole(number) && number > 0, '兵线编号从 1 开始');
  const spawn = 75 + (number - 1) * 30;
  const period = spawn < 1200 ? 3 : spawn < 2100 ? 2 : 1;
  const cannon = Number(number % period === 0);
  const upgrades = Math.floor((number - 1) / 3);
  const gold = [20 + upgrades * 0.125, 17 + upgrades * 0.125, Math.min(90, 45 + upgrades * 0.35)];
  const baseXp = 3 * 64 + 3 * 32 + cannon * 100;
  return { spawn, count: [3, 3, cannon], gold, xp: baseXp * 0.92, sharedXp: baseXp * 1.20 };
}

// 各营地按整组结算，金额与基础 XP 可独立校准。营地等级差为外部确认值，不能从时间猜测。
const CAMPS = {
  GROMP:   [86, 160, 1, 100, 100],
  KRUGS:   [95, 160, 2, 100, 100],
  WOLVES:  [99, 155, 3, 100, 100],
  RAPTORS: [89, 150, 4, 100, 100],
  RED:     [98, 160, 3, 100, 300],
  BLUE:    [98, 160, 3, 100, 300],
  SCUTTLE: [70,  10, 1, 145, 180],
};
export function s6Camp(kind, { jungleItem = false, levelGap = 0 } = {}, opening = false) {
  requireRule(Object.hasOwn(CAMPS, kind) && typeof jungleItem === 'boolean' &&
    Number.isInteger(levelGap) && Math.abs(levelGap) <= 17, '野怪类型、打野装备或等级差无效');
  const [gold, xp, cs, spawn, respawn] = CAMPS[kind];
  // 首营是拟合补差，不与追赶经验相叠；整营同等级差时按实际野怪只数计。
  const catchUp = opening ? 80 : 30 * Math.max(0, levelGap) * cs;
  return { gold, xp: xp + (jungleItem ? 50 + catchUp : 0), cs, spawn, respawn };
}

// [每人全局金, 附近共享池]。首塔额外 25×5 + 275，首塔权是全图唯一的。
const TOWERS = { OUTER: [100, 250], INNER: [125, 175], INHIB: [150, 50], NEXUS: [75, 0] };
export function s6TowerDamageRatio(lane, tier, atSec) {
  requireRule(LANES.includes(lane) && Object.hasOwn(TOWERS, tier) && whole(atSec), '防御塔参数无效');
  return tier === 'OUTER' && lane !== 'Bot' && atSec < 300 ? 0.5 : 1;
}

// 全局金、击杀金、全局经验、附近经验池。经验池是回合制近似，非精确的等级表。
const EPIC = {
  HERALD: [50, 0, 0, 200], DRAGON: [0, 25, 0, 150],
  BARON: [300, 25, 600, 800], ELDER: [250, 25, 500, 0],
};

/** 输入按发生顺序排列的、已确认的资源事实。纯重放从零计算至 atSec（含）；不持久化或改写原局。
 * sides A/B 为稳定队伍键，nearby 为实际在场位置。所有经济均为已经获得，不代表已回城消费。
 */
export function replayS6(events, atSec, patch = '6.18') {
  requireRule(patch === '6.18' && Array.isArray(events) && whole(atSec) && atSec <= 10800, '只支持 6.18 与 0–10800 整数秒');
  const teams = {}, journal = [], taken = new Set(), ready = new Map(), elements = new Set();
  const passive = s6Passive(atSec);
  for (const key of TEAMS) {
    teams[key] = {
      elements: { INFERNAL: 0, MOUNTAIN: 0, CLOUD: 0, OCEAN: 0 },
      players: Object.fromEntries(ROLES.map(role => [role, { gold: 500 + passive, xp: 0, cs: 0, buffs: {} }])),
    };
  }
  // 自然金全员相同，不影响相对排名；用十分之一金留余，避免把 2.1 每次都截为 2。
  const remainder = Object.fromEntries(TEAMS.map(k => [k, Object.fromEntries(ROLES.map(r => [r, 0]))]));
  let tick = 725;
  function catchupUntil(second) {
    for (; tick <= second; tick += 5) {
      const tenths = 20 + Math.floor((tick - 725) / 60);
      for (const team of TEAMS) {
        const players = teams[team].players;
        const poorest = [...ROLES].sort((a,b) => players[a].gold - players[b].gold).slice(0, 2);
        for (const role of poorest) {
          const amount = remainder[team][role] + tenths;
          const gold = Math.floor(amount / 10);
          remainder[team][role] = amount % 10;
          players[role].gold += gold;
          journal.push({ at: tick, team, kind: 'LOW_INCOME', role, gold, xp: 0, absolute: gold, cs: 0 });
        }
      }
    }
  }
  let previous = 0, firstTower = true, dragon = 150, baron = 1200, herald = true;
  for (const event of events) {
    const { at, team, kind, role } = event;
    requireRule(whole(at) && at >= previous, '事件必须按时间顺序提供');
    previous = at;
    if (at > atSec) continue;
    catchupUntil(at);
    requireRule(TEAMS.includes(team), '队伍键无效');
    const side = teams[team];
    const credit = (recipient, gold, xp, cs = 0) => {
      requireRule(ROLES.includes(recipient) && [gold, xp, cs].every(whole), '收益参数无效');
      const p = side.players[recipient];
      const actual = Math.min(MAX_XP - p.xp, xp);
      const absolute = gold + Math.floor((p.xp + actual) / 4) - Math.floor(p.xp / 4);
      p.gold += gold; p.xp += actual; p.cs += cs;
      journal.push({ at, team, kind, role: recipient, gold, xp: actual, absolute, cs });
    };
    const share = (list, gold, xp) => {
      const recipients = members(list), weights = recipients.map(() => 1);
      const g = split(gold, weights), x = split(xp, weights);
      recipients.forEach((r, i) => credit(r, g[i], x[i]));
    };
    const once = id => {
      requireRule(!taken.has(id), `不能重复结算 ${id}`);
      taken.add(id);
    };
    if (kind === 'WAVE') {
      const { lane, number, lastHits = {}, nearby } = event;
      const wave = s6Wave(number), left = [...wave.count];
      requireRule(LANES.includes(lane) && at >= wave.spawn && lastHits && typeof lastHits === 'object' &&
        !Array.isArray(lastHits), '兵线尚未生成或参数错误');
      once(`${team}:${lane}:${number}`);
      const recipients = members(nearby);
      for (const [r, counts] of Object.entries(lastHits)) {
        requireRule(recipients.includes(r) && Array.isArray(counts) && counts.length === 3 &&
          counts.every((n, i) => whole(n) && (left[i] -= n) >= 0), '补刀越界或不在经验区');
        credit(r, Math.round(sum(counts.map((n, i) => n * wave.gold[i]))), 0, sum(counts));
      }
      // 漏刀只损失补刀金，不自动丢经验；多人分同一份放大后的经验池。
      share(recipients, 0, Math.round(recipients.length > 1 ? wave.sharedXp : wave.xp));
    } else if (kind === 'CAMP') {
      const { camp, owner } = event;
      const opening = camp !== 'SCUTTLE' && side.players[role]?.xp === 0;
      const r = s6Camp(camp, event, opening), id = `${owner}:${camp}`;
      requireRule((camp === 'SCUTTLE' ? ['Top', 'Bot'] : TEAMS).includes(owner), '营地所属区域无效');
      const first = !ready.has(id);
      requireRule(at >= (ready.get(id) ?? r.spawn), '营地未刷新');
      ready.set(id, at + r.respawn);
      credit(role, r.gold, r.xp, r.cs);
      if (camp === 'BLUE' || camp === 'RED') side.players[role].buffs[camp] = at + (first ? 120 : 90);
    } else if (kind === 'TOWER') {
      const { lane, tier, nearby } = event;
      requireRule(Object.hasOwn(TOWERS, tier), '防御塔种类无效');
      if (tier === 'NEXUS') {
        requireRule([1, 2].includes(event.index) && LANES.some(l => taken.has(`${team}:${l}:INHIB`)), '尚未突破高地或门牙编号无效');
        once(`${team}:NEXUS:${event.index}`);
      } else {
        const prior = { INNER: 'OUTER', INHIB: 'INNER' }[tier];
        requireRule(LANES.includes(lane) && (!prior || taken.has(`${team}:${lane}:${prior}`)), '不能越级拆塔');
        once(`${team}:${lane}:${tier}`);
      }
      const [global, local] = TOWERS[tier];
      share(ROLES, (global + (firstTower ? 25 : 0)) * 5, 0);
      if (local) share(nearby, local + (firstTower ? 275 : 0), 0);
      firstTower = false;
    } else if (Object.hasOwn(EPIC, kind)) {
      const nearby = members(event.nearby);
      requireRule(nearby.includes(role), '击杀者须在场');
      if (kind === 'HERALD') {
        const inCombat = whole(event.engagedAt) && event.engagedAt >= 360 && event.engagedAt < 1185;
        requireRule(herald && at >= 360 && at < (inCombat ? 1195 : 1185), '先锋不在场');
        herald = false;
        const holder = event.holder ?? role;
        requireRule(nearby.includes(holder), '先锋增益须由在场者拾取');
        side.players[holder].buffs.HERALD = at + 1200;
      } else if (kind === 'BARON') {
        requireRule(at >= baron, '男爵未刷新');
        baron = at + 420;
      } else {
        // 以刷新而非击杀时间判定种类；35:00 之前已刷出的龙不会在争夺中变成远古龙。
        requireRule(at >= dragon && (kind === 'ELDER') === (dragon >= 2100), '龙坑未刷新或龙种时段错误');
        if (kind === 'DRAGON') {
          elements.add(event.element);
          requireRule(ELEMENTS.includes(event.element) && elements.size <= 3 && side.elements[event.element] < 3, '元素无效、超过三种或已满三层');
          side.elements[event.element]++;
        }
        dragon = at + (kind === 'DRAGON' ? 360 : 600);
      }
      if (kind === 'BARON' || kind === 'ELDER') {
        const alive = members(event.alive ?? ROLES);
        requireRule(alive.includes(role), '击杀者状态矛盾');
        for (const r of alive) side.players[r].buffs[kind] = at + (kind === 'BARON' ? 210 : 120);
      }
      const [global, kill, xp, localXp] = EPIC[kind];
      if (global || xp) share(ROLES, global * 5, xp * 5);
      if (kill) credit(role, kill, 0);
      const pool = kind === 'DRAGON' ? (event.xpPool ?? localXp) : localXp;
      if (kind === 'DRAGON') requireRule(whole(pool) && pool >= 75 && pool <= 300, '小龙经验池越界');
      if (pool) share(nearby, 0, pool);
    } else if (kind === 'DEATH') {
      requireRule(ROLES.includes(role), '死亡位置无效');
      const buffs = side.players[role].buffs;
      for (const key of ['BARON', 'ELDER', 'RED', 'BLUE']) delete buffs[key];
    } else throw new Error('S6: 未支持的资源事件');
  }
  catchupUntil(atSec);
  for (const team of Object.values(teams)) {
    const players = Object.values(team.players);
    for (const p of players) {
      const study = Math.floor(p.xp / 4);
      p.absolute = p.gold + study;
      p.level = displayStats({ value: p.absolute, study }).level;
      for (const key of Object.keys(p.buffs)) if (p.buffs[key] <= atSec) delete p.buffs[key];
    }
    for (const field of ['gold', 'xp', 'cs', 'absolute']) team[field] = sum(players.map(p => p[field]));
  }
  return { patch, atSec, passive, teams, journal };
}

/** 只评估当前秒、当前参战者的场景等效战力，不回写资源或推进。传入值已扣口袋金、已算英雄档案，
 * 但尚未计地图 buff。不同场景不能相加；例如土龙影响打龙速度，不能增加龙坑打人的伤害。
 * 比率为模拟器的初始折算，不是客户端面板数值或比赛胜率。 */
export function s6BuffPower(snapshot, team, scene, bases, { hasWave = false } = {}) {
  requireRule(snapshot.patch === '6.18' && TEAMS.includes(team) &&
    ['FIGHT', 'DUEL', 'EPIC', 'SIEGE', 'ROTATE', 'SUSTAIN'].includes(scene), '场景或版本不符');
  const side = snapshot.teams[team], roles = members(Object.keys(bases));
  const playerCombat = scene === 'FIGHT' || scene === 'DUEL';
  const e = side.elements, detail = {};
  let base = 0, bonus = 0;
  for (const role of roles) {
    const value = bases[role], b = side.players[role].buffs;
    requireRule(Number.isFinite(value) && value >= 0, '参战者基础战力无效');
    const effects = {}, multiplier = b.ELDER ? 1.5 : 1;
    if (playerCombat) {
      if (e.INFERNAL) effects.INFERNAL = 0.08 * 0.30 * e.INFERNAL * multiplier;
      if (b.ELDER) effects.ELDER = 0.035 + 0.005 * sum(Object.values(e));
      if (b.RED) effects.RED = 0.035;
      if (b.BLUE) effects.BLUE = 0.025;
      if (scene === 'DUEL' && roles.length === 1 && b.HERALD) effects.HERALD = 0.075;
    }
    if ((scene === 'SIEGE' || scene === 'EPIC') && e.MOUNTAIN) effects.MOUNTAIN = 0.10 * 0.70 * e.MOUNTAIN * multiplier;
    if (b.BARON && (playerCombat || scene === 'SIEGE')) {
      effects.BARON = scene === 'SIEGE' && hasWave ? 0.15 : 0.04;
    }
    if (scene === 'ROTATE' && e.CLOUD) effects.CLOUD = 0.025 * e.CLOUD * multiplier;
    if (scene === 'SUSTAIN' && e.OCEAN) effects.OCEAN = 0.02 * e.OCEAN * multiplier;
    const gain = Math.round(value * sum(Object.values(effects)));
    detail[role] = { base: value, effects, bonus: gain };
    base += value;
    bonus += gain;
  }
  return { scene, base, bonus, power: base + bonus, detail };
}
