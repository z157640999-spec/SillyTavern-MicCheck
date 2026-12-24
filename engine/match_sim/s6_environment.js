// S6 世界赛 6.18 资源沙盘。独立于旧回合发薪与六格塔奖；不能把两套收入相加。
// 历史规则、拟合常量及适用范围见 docs/research/08_S6资源经济与战力.md。
import { ROLES, displayStats, split, sum } from './economy.js';

const TEAMS = ['A', 'B'];
const LANES = ['Top', 'Mid', 'Bot'];
const ELEMENTS = ['INFERNAL', 'MOUNTAIN', 'CLOUD', 'OCEAN'];
const MAX_XP = 18360;
const RIVERS = ['Top', 'Bot'];
export const DEATH_STREAK_GOLD = [300, 274, 220, 176, 140, 112, 90, 72, 58, 50];
export const BOUNTY_TEAM_GOLD = [0, 20, 30, 60, 70, 90];
const SUPPORT_SOURCES = ['PASSIVE', 'COIN', 'RELIC', 'TRIBUTE'];
const whole = n => Number.isSafeInteger(n) && n >= 0;
const record = v => v !== null && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v));
function requireRule(ok, message) {
  if (!ok) throw new Error(`S6: ${message}`);
}
function members(list) {
  requireRule(Array.isArray(list) && list.length && new Set(list).size === list.length &&
    [...list].every(r => ROLES.includes(r)), '受益人必须为不重复的合法位置');
  return ROLES.filter(r => list.includes(r));
}

export function s6Passive(atSec) {
  requireRule(whole(atSec), '时间须为非负整数秒');
  return Math.floor(Math.max(0, atSec - 120) * 204 / 100);
}

// S6 6.13 击杀/助攻经验公式（earlyScale 为 6.13 前期压低拟合缩放，1 级 0.50 线性升至 9 级起 1.00）。
export function s6KillXp(victimLevel, recipientLevel, shareCount = 1) {
  requireRule(Number.isInteger(victimLevel) && victimLevel >= 1 && victimLevel <= 18 &&
    Number.isInteger(recipientLevel) && recipientLevel >= 1 && recipientLevel <= 18 &&
    Number.isInteger(shareCount) && shareCount >= 1 && shareCount <= 5, '击杀经验等级或人数无效');
  const base = 90 + 50 * victimLevel;
  const earlyScale = victimLevel <= 8 ? 0.50 + (victimLevel - 1) * (0.50 / 8) : 1;
  const diffMod = Math.max(0.20, 1 + (victimLevel - recipientLevel) * 0.07);
  return Math.max(1, Math.round((base * earlyScale / shareCount) * diffMod));
}

// 一波作为原子事件；按实际收线秒结算，不在出兵时发钱。价格与经验为取整模型。
export function s6Wave(number) {
  requireRule(whole(number) && number > 0, '兵线编号从 1 开始');
  const spawn = 75 + (number - 1) * 30;
  // 20 分钟后从第一波（第 39 波）起隔波出车，避免切换时出现连续 3 波空档。
  const cannon = Number(spawn < 1200 ? number % 3 === 0 : spawn >= 2100 || number % 2 === 1);
  const upgrades = Math.floor((number - 1) / 3);
  const gold = [20 + upgrades * 0.125, 17 + upgrades * 0.125, Math.min(90, 45 + upgrades * 0.35)];
  const baseXp = 3 * 64 + 3 * 32 + cannon * 100;
  return { spawn, count: [3, 3, cannon], gold, xp: baseXp * 0.92, sharedXp: baseXp * 1.20 };
}

// 2016 年 9 月资料的整营 [金, 表列 XP, 实际只数, 首刷, 重生]。表列值与对局拟合分开。
const CAMPS = {
  GROMP:   [86, 190, 1, 100, 100],
  KRUGS:   [95, 190, 2, 100, 100],
  WOLVES: [100, 216, 3, 100, 100],
  RAPTORS: [89, 214, 4, 100, 100],
  RED:     [98, 240, 3, 100, 300],
  BLUE:    [98, 240, 3, 100, 300],
  SCUTTLE: [70,  75, 1, 150, 180],
};
export function s6Camp(kind, { jungleItem = false, levelGap = 0 } = {}, opening = false) {
  requireRule(typeof kind === 'string' && Object.hasOwn(CAMPS, kind) && typeof jungleItem === 'boolean' && typeof opening === 'boolean' &&
    Number.isInteger(levelGap) && Math.abs(levelGap) <= 17, '野怪类型、打野装备或等级差无效');
  const [gold, listedXp, cs, spawn, respawn] = CAMPS[kind];
  // 普通六营用小组赛整营路线拟合有效经验，河蟹不在拟合路线中。0.75 并非历史客户端常数。
  let xp = kind === 'SCUTTLE' ? listedXp : Math.round(listedXp * 0.75);
  if (jungleItem) {
    xp += 50;
    xp = opening && kind !== 'SCUTTLE' ? Math.max(xp, 280) : xp + 30 * Math.max(0, levelGap) * cs;
  }
  return { gold, listedXp, xp, cs, spawn, respawn };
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
  // 远古只记 2016 同期表列奖励，不把 8.22 的 250 金 / 500 XP 全局收益倒灌至 S6。
  BARON: [300, 25, 600, 800], ELDER: [0, 25, 0, 300],
};

// 同一波所有补刀者先合并再取整，避免分给两个人多领 1 金。经验保留个人小数余量，
// 例如两人共享普通波各 172.8，不让同一个位置每波都拿走舍入余数。
function settleWave(event, once, credit, xpRemainder) {
  const { lane, number, lastHits = {}, nearby, team, at } = event;
  const wave = s6Wave(number), left = [...wave.count];
  requireRule(LANES.includes(lane) && at >= wave.spawn && record(lastHits), '兵线尚未生成或参数错误');
  once(`${team}:${lane}:${number}`);
  if (Array.isArray(nearby) && !nearby.length && !Object.keys(lastHits).length) return; // 全队漏掉
  const recipients = members(nearby);
  requireRule(Object.keys(lastHits).every(r => recipients.includes(r)), '补刀者不在经验区');
  const counts = recipients.map(r => Object.hasOwn(lastHits, r) ? lastHits[r] : [0, 0, 0]);
  const weights = counts.map(group => {
    requireRule(Array.isArray(group) && group.length === 3 && left.every((n, i) =>
      whole(group[i]) && group[i] <= n), '补刀越界');
    return sum(group.map((n, i) => {
      left[i] -= n;
      return n * Math.round(wave.gold[i] * 1000);
    }));
  });
  const total = Math.round(sum(weights) / 1000);
  const gold = total ? split(total, weights) : weights;
  const xp100 = Math.round(100 * (recipients.length === 1 ? wave.xp : wave.sharedXp / recipients.length));
  recipients.forEach((r, i) => {
    const key = `${team}:${r}`;
    const raw = (xpRemainder.get(key) ?? 0) + xp100;
    const xp = Math.round(raw / 100);
    xpRemainder.set(key, raw - xp * 100);
    credit(r, gold[i], xp, sum(counts[i]));
  });
}

/** 输入按发生顺序排列的、已确认的资源事实。纯重放从零计算至 atSec（含）；不持久化或改写原局。
 * sides A/B 为稳定队伍键，nearby 为实际在场位置。所有经济均为已经获得，不代表已回城消费。
 */
export function replayS6(events, atSec, patch = '6.18') {
  requireRule(patch === '6.18' && Array.isArray(events) && whole(atSec) && atSec <= 10800, '只支持 6.18 与 0–10800 整数秒');
  const teams = {}, journal = [], taken = new Set(), ready = new Map(), elements = new Set();
  const passive = s6Passive(atSec), xpRemainder = new Map();
  for (const key of TEAMS) {
    teams[key] = {
      shrines: {}, elders: 0,
      elements: { INFERNAL: 0, MOUNTAIN: 0, CLOUD: 0, OCEAN: 0 },
      players: Object.fromEntries(ROLES.map(role => [role, {
        gold: 500 + passive, xp: 0, cs: 0, buffs: {},
        kills: 0, deaths: 0, assists: 0, killSpree: 0, deathStreak: 0, bountyTier: 0,
      }])),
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
  let previous = 0, firstTower = true, firstBloodTaken = false, dragon = 150, baron = 1200, herald = true;
  for (const event of events) {
    requireRule(record(event), '资源事件须为对象');
    const { at, team, kind, role } = event;
    requireRule(whole(at) && at >= previous, '事件必须按时间顺序提供');
    previous = at;
    if (at > atSec) continue;
    catchupUntil(at);
    requireRule(TEAMS.includes(team) && typeof kind === 'string', '队伍键或事件类型无效');
    const side = teams[team];
    const creditTo = (targetTeam, entryKind, recipient, gold, xp, cs = 0) => {
      requireRule(TEAMS.includes(targetTeam) && ROLES.includes(recipient) && [gold, xp, cs].every(whole), '收益参数无效');
      const p = teams[targetTeam].players[recipient];
      const actual = Math.min(MAX_XP - p.xp, xp);
      const absolute = gold + Math.floor((p.xp + actual) / 4) - Math.floor(p.xp / 4);
      p.gold += gold; p.xp += actual; p.cs += cs;
      journal.push({ at, team: targetTeam, kind: entryKind, role: recipient, gold, xp: actual, absolute, cs });
    };
    const credit = (recipient, gold, xp, cs = 0) => creditTo(team, kind, recipient, gold, xp, cs);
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
      settleWave(event, once, credit, xpRemainder);
    } else if (kind === 'CAMP') {
      const { camp, owner } = event;
      const opening = camp !== 'SCUTTLE' && side.players[role]?.xp === 0;
      const r = s6Camp(camp, event, opening), id = `${owner}:${camp}`;
      requireRule((camp === 'SCUTTLE' ? RIVERS : TEAMS).includes(owner), '营地所属区域无效');
      const first = !ready.has(id);
      requireRule(at >= (ready.get(id) ?? r.spawn), '营地未刷新');
      ready.set(id, at + r.respawn);
      credit(role, r.gold, r.xp, r.cs);
      if (camp === 'BLUE' || camp === 'RED') side.players[role].buffs[camp] = at + (first ? 120 : 90);
      if (camp === 'SCUTTLE') side.shrines[owner] = at + 75;
    } else if (kind === 'TOWER') {
      const { lane, tier, nearby } = event;
      requireRule(typeof tier === 'string' && Object.hasOwn(TOWERS, tier), '防御塔种类无效');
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
      // 明确空数组表示纯兵线拆塔，无人领本地池；缺失在场记录不能当作无人。
      if (local && !(Array.isArray(nearby) && nearby.length === 0)) share(nearby, local + (firstTower ? 275 : 0), 0);
      firstTower = false;
    } else if (Object.hasOwn(EPIC, kind)) {
      const nearby = members(event.nearby);
      requireRule(nearby.includes(role), '击杀者须在场');
      if (kind === 'HERALD') {
        const inCombat = whole(event.engagedAt) && event.engagedAt >= 360 && event.engagedAt < 1185 && event.engagedAt <= at;
        requireRule(event.engagedAt === undefined || inCombat, '先锋开战时间错误');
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
        } else side.elders++;
        dragon = at + (kind === 'DRAGON' ? 360 : 600);
      }
      if (kind === 'BARON' || kind === 'ELDER') {
        const alive = members(event.alive === undefined ? ROLES : event.alive);
        requireRule(nearby.every(r => alive.includes(r)), '在场分经验者须在存活名单内');
        for (const r of alive) side.players[r].buffs[kind] = at + (kind === 'BARON' ? 210 : 120);
      }
      const [global, kill, xp, localXp] = EPIC[kind];
      if (global || xp) share(ROLES, global * 5, xp * 5);
      if (kill) credit(role, kill, 0);
      if (kind === 'DRAGON' || kind === 'ELDER') {
        // 等级由交锋模块提供，不按分钟猜测。直接给总池时不能再按等级换算。
        const level = event.dragonLevel;
        requireRule(level === undefined || (whole(level) && level >= 6 && level <= 15 && event.xpPool === undefined),
          '龙等级须在 6–15，且与经验池互斥');
        const pool = level !== undefined ? 75 + 25 * (level - 6) : event.xpPool === undefined ? localXp : event.xpPool;
        requireRule(whole(pool) && pool >= 75 && pool <= 300, '龙经验池越界');
        share(nearby, 0, pool);
      } else share(nearby, 0, localXp);
    } else if (kind === 'DEATH') {
      requireRule(ROLES.includes(role), '死亡位置无效');
      const victim = side.players[role];
      const buffs = victim.buffs;
      // 仅明确死于对方英雄时转移红蓝；刷新时长按后续营地拟合，不继承首轮 120 秒。
      if (event.killer !== undefined) {
        requireRule(ROLES.includes(event.killer), '击杀者位置无效');
        requireRule(event.firstBlood === undefined || typeof event.firstBlood === 'boolean', '首杀标记须为布尔值');
        requireRule(event.awardEconomy === undefined || typeof event.awardEconomy === 'boolean', '经济结算标记须为布尔值');
        const enemy = team === 'A' ? 'B' : 'A';
        const killerPlayer = teams[enemy].players[event.killer];
        for (const key of ['RED', 'BLUE']) if (buffs[key] > at) killerPlayer.buffs[key] = at + 90;
        const assistList = event.assists === undefined ? [] : (
          Array.isArray(event.assists) && event.assists.length === 0 ? [] : members(event.assists)
        );
        requireRule(!assistList.includes(event.killer), '助攻名单不能包含击杀者');
        const xpShareList = event.xpShare === undefined ? [event.killer, ...assistList] : members(event.xpShare);
        if (event.firstBlood === true) requireRule(!firstBloodTaken, '首杀不能重复触发');
        if (event.awardEconomy !== false) {
          const getLevel = p => {
            const study = Math.floor(p.xp / 4);
            return displayStats({ value: p.gold + study, study }).level;
          };
          const victimLevel = getLevel(victim);
          const isFirstBlood = event.firstBlood !== undefined ? event.firstBlood : !firstBloodTaken;
          if (isFirstBlood) firstBloodTaken = true;
          const baseGold = DEATH_STREAK_GOLD[Math.min(victim.deathStreak, DEATH_STREAK_GOLD.length - 1)];
          const killGold = baseGold + (isFirstBlood ? 100 : 0);
          const teamBounty = BOUNTY_TEAM_GOLD[Math.min(victim.bountyTier, BOUNTY_TEAM_GOLD.length - 1)];
          const shareCount = xpShareList.length;
          const xpMap = new Map(xpShareList.map(r => [r, s6KillXp(victimLevel, getLevel(teams[enemy].players[r]), shareCount)]));
          creditTo(enemy, 'KILL', event.killer, killGold, xpMap.get(event.killer) ?? 0);
          const assistPool = Math.floor(killGold / 2);
          const assistGolds = assistList.length ? split(assistPool, assistList.map(() => 1)) : [];
          const assistGoldMap = new Map(assistList.map((r, i) => [r, assistGolds[i]]));
          const others = ROLES.filter(r => r !== event.killer && (assistGoldMap.has(r) || xpMap.has(r)));
          for (const r of others) {
            creditTo(enemy, 'ASSIST', r, assistGoldMap.get(r) ?? 0, xpMap.get(r) ?? 0);
          }
          if (teamBounty > 0) {
            for (const r of ROLES) creditTo(enemy, 'BOUNTY', r, teamBounty, 0);
          }
          killerPlayer.kills++;
          killerPlayer.killSpree++;
          killerPlayer.deathStreak = 0;
          killerPlayer.bountyTier = Math.min(5, Math.max(killerPlayer.bountyTier, killerPlayer.killSpree >= 2 ? killerPlayer.killSpree : 0));
          for (const r of assistList) {
            teams[enemy].players[r].assists++;
            teams[enemy].players[r].deathStreak = 0;
          }
          victim.deaths++;
          victim.killSpree = 0;
          victim.deathStreak++;
          victim.bountyTier = Math.max(0, victim.bountyTier - 3);
        } else {
          victim.deaths++;
          victim.killSpree = 0;
        }
      } else {
        requireRule(event.assists === undefined && event.xpShare === undefined, '处决不能指定助攻或经验分享名单');
        victim.deaths++;
        victim.killSpree = 0;
      }
      for (const key of ['BARON', 'ELDER', 'RED', 'BLUE']) delete buffs[key];
    } else if (kind === 'SUPPORT_GOLD') {
      requireRule(ROLES.includes(role) && whole(event.gold) && event.gold > 0 && event.gold <= 2000 &&
        (event.source === undefined || SUPPORT_SOURCES.includes(event.source)), '工资装参数无效');
      credit(role, event.gold, 0, 0);
    } else throw new Error('S6: 未支持的资源事件');
  }
  catchupUntil(atSec);
  for (const team of Object.values(teams)) {
    const players = Object.values(team.players);
    for (const river of RIVERS) if (team.shrines[river] <= atSec) delete team.shrines[river];
    for (const p of players) {
      p.study = Math.floor(p.xp / 4);
      p.absolute = p.gold + p.study;
      p.level = displayStats({ value: p.absolute, study: p.study }).level;
      for (const key of Object.keys(p.buffs)) if (p.buffs[key] <= atSec) delete p.buffs[key];
    }
    for (const field of ['gold', 'xp', 'cs', 'absolute', 'kills', 'deaths', 'assists']) team[field] = sum(players.map(p => p[field]));
  }
  return { patch, atSec, passive, teams, journal };
}

/** 只评估当前秒、当前参战者的场景等效战力，不回写资源或推进。传入值已扣口袋金、已算英雄档案，
 * 但尚未计地图 buff。不同场景不能相加；例如土龙影响打龙速度，不能增加龙坑打人的伤害。
 * 比率为模拟器的初始折算，不是客户端面板数值或比赛胜率。 */
export function s6BuffPower(snapshot, team, scene, bases, { hasWave = false, river } = {}) {
  requireRule(snapshot?.patch === '6.18' && TEAMS.includes(team) && record(bases) &&
    typeof hasWave === 'boolean' && (river === undefined || RIVERS.includes(river)) &&
    ['FIGHT', 'DUEL', 'EPIC', 'SIEGE', 'ROTATE', 'SUSTAIN'].includes(scene), '参战者、场景或版本不符');
  const side = snapshot.teams[team], roles = members(Object.keys(bases));
  requireRule(scene !== 'DUEL' || roles.length === 1, '单挑须指定一名己方英雄');
  const playerCombat = scene === 'FIGHT' || scene === 'DUEL';
  const e = side.elements, detail = {};
  let base = 0, bonus = 0;
  for (const role of roles) {
    const value = bases[role], b = side.players[role].buffs;
    requireRule(Number.isFinite(value) && value >= 0, '参战者基础战力无效');
    const effects = {}, multiplier = b.ELDER ? 1.5 : 1;
    if (playerCombat) {
      if (e.INFERNAL) effects.INFERNAL = 0.08 * 0.30 * e.INFERNAL * multiplier;
      if (b.RED) effects.RED = 0.035;
      if (b.BLUE) effects.BLUE = 0.025;
      if (scene === 'DUEL' && b.HERALD) effects.HERALD = 0.075;
    }
    if (scene === 'SIEGE' && b.HERALD && roles.length === 1) effects.HERALD = 0.025;
    if (b.ELDER && (playerCombat || scene === 'EPIC')) {
      effects.ELDER = 0.03 + 0.005 * (side.elders + sum(Object.values(e)));
    }
    if ((scene === 'SIEGE' || scene === 'EPIC') && e.MOUNTAIN) effects.MOUNTAIN = 0.10 * 0.70 * e.MOUNTAIN * multiplier;
    if (b.BARON && (playerCombat || scene === 'SIEGE')) {
      effects.BARON = scene === 'SIEGE' && hasWave ? 0.15 : 0.04;
    }
    if (scene === 'ROTATE' && e.CLOUD) effects.CLOUD = 0.025 * e.CLOUD * multiplier;
    if (scene === 'ROTATE' && river && side.shrines[river] > snapshot.atSec) effects.SCUTTLE = 0.03;
    if (scene === 'SUSTAIN' && e.OCEAN) effects.OCEAN = 0.02 * e.OCEAN * multiplier;
    const gain = Math.round(value * sum(Object.values(effects)));
    detail[role] = { base: value, effects, bonus: gain };
    base += value;
    bonus += gain;
  }
  return { scene, base, bonus, power: base + bonus, detail };
}
