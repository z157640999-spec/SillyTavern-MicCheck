// 规则层。账本单位是「绝对经济」；经验份额已经计入 value，不再给等级乘一次战力。
export const ROLES = Object.freeze(['Top', 'Jungle', 'Mid', 'ADC', 'Support']);
export const ALL = Object.freeze([0, 1, 2, 3, 4]);
export const UPPER = Object.freeze([0, 1, 2]);
export const LOWER = Object.freeze([1, 2, 3, 4]);
export const sum = values => values.reduce((a, b) => a + b, 0);
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

const PHASES = [
  // 自然金币是面板拟合目标；压力、交锋、节点结算均按绝对值。
  { phase: 'EARLY',   gold: 7000, enter: 1600, release: 1000, pot: 600,  tower: 450, cap: 1, push: 1 },
  { phase: 'MID',     gold: 7750, enter: 2700, release: 1800, pot: 1000, tower: 550, cap: 2, push: 1 },
  { phase: 'LATE',    gold: 8250, enter: 4000, release: 2700, pot: 1450, tower: 650, cap: 6, push: 2 },
  { phase: 'ENDGAME', gold: 8750, enter: 5200, release: 3500, pot: 1800, tower: 750, cap: 6, push: 3 },
];

export function phaseAt(minute) {
  const index = minute < 13 ? 0 : minute < 23 ? 1 : minute < 33 ? 2 : 3;
  const opening = minute === 0;
  return {
    ...PHASES[index], index, minute, end: minute + (opening ? 3 : 5), final: minute >= 48,
    ...(opening ? { gold: 3150, pot: 450, cap: 0, push: 0 } : {}),
  };
}

export function pressure(last, difference, phase) {
  if (phase.final) return null;
  if (Math.abs(difference) >= phase.enter) return difference > 0 ? 'A' : 'B';
  if (last === 'A' && difference > phase.release) return last;
  if (last === 'B' && difference < -phase.release) return last;
  return null;
}

// 1 绝对单位可显示为 1 金或 4 XP。累计升级表：1→2 需要 280，之后每级 +100。
const XP_RATE = 4;
const LEVELS = Array.from({ length: 18 }, (_, i) => 280 * i + 50 * i * (i - 1));
const MAX_STUDY = LEVELS.at(-1) / XP_RATE;
const SHARE = [21, 18, 23, 25, 13];
const OPEN_STUDY = [174, 180, 180, 120, 110];
const FIVE_MIN_STUDY = [625, 514, 640, 502, 439];

export function displayStats(player) {
  const xp = player.study * XP_RATE;
  const i = LEVELS.findLastIndex(threshold => xp >= threshold);
  return {
    gold: player.value - player.study, xp, level: i + 1,
    xpInLevel: xp - LEVELS[i], xpToNext: i === 17 ? 0 : LEVELS[i + 1] - xp,
  };
}

// 最大余数法，不把每个人各自四舍五入。并列时按固定角色序。
export function split(amount, weights) {
  const total = sum(weights);
  const parts = weights.map(w => Math.floor(amount * w / total));
  const order = weights.map((w, i) => ({ i, rem: amount * w % total }))
    .sort((a, b) => b.rem - a.rem || a.i - b.i);
  const rest = amount - sum(parts);
  for (let j = 0; j < rest; j++) parts[order[j].i]++;
  return parts;
}

export const teamValue = team => sum(team.players.map(p => p.value));
export const visibleGold = team => sum(team.players.map(p => p.value - p.study));

// 交锋预览只按已过时间线性估算发育。使用同一套收入表，满级在插值之后截断。
function naturalGains(team, phase, atSec = phase.end * 60) {
  const duration = (phase.end - phase.minute) * 60;
  const elapsed = atSec - phase.minute * 60;
  if (!Number.isInteger(atSec) || elapsed < 0 || elapsed > duration) throw new Error('发育时间越界');
  const gold = split(phase.gold, SHARE);
  const weights = phase.minute === 0 ? OPEN_STUDY : FIVE_MIN_STUDY;
  return team.players.map((p, i) => ({
    gold: Math.floor(gold[i] * elapsed / duration),
    study: Math.min(Math.floor(weights[i] * elapsed / duration), MAX_STUDY - p.study),
  }));
}

export function projectTeam(team, phase, atSec) {
  const gains = naturalGains(team, phase, atSec);
  const players = team.players.map((p, i) => ({
    ...p, value: p.value + gains[i].gold + gains[i].study, study: p.study + gains[i].study,
  }));
  return { ...team, players };
}

// 一轮内的流水只留在内核。截止满级，超额的战利品转为金币；自然经验停止发放。
export function openLedger(team) {
  const start = teamValue(team);
  const entries = new Map();
  let natural;
  const book = (key, amount) => {
    if (entries.has(key) || !Number.isSafeInteger(amount) || amount < 0) throw new Error(`非法入账 ${key}`);
    entries.set(key, amount);
  };
  return {
    accrue(phase) {
      natural = naturalGains(team, phase);
      book('natural', phase.gold + sum(natural.map(g => g.study)));
      team.players.forEach((p, i) => {
        p.value += natural[i].gold + natural[i].study;
        p.study += natural[i].study;
      });
    },
    // 让线只搬本轮收入，不转账已有装备。满级接收者不能靠队友让经验变现。
    transfer(from, to, percent) {
      const source = team.players[from], target = team.players[to];
      const gold = Math.floor(natural[from].gold * percent / 100);
      const study = Math.min(MAX_STUDY - target.study, Math.floor(natural[from].study * percent / 200));
      book('transfer', 0);
      source.value -= gold + study;
      source.study -= study;
      target.value += gold + study;
      target.study += study;
      return { from: ROLES[from], to: ROLES[to], gold, xp: study * XP_RATE };
    },
    award(source, units, participants = ALL) {
      book(source, units);
      // 1/2 全队均分，1/2 在参战者间均分；交锋收益约 1/5 以经验呈现。
      const shares = split(units, ALL.map(i => participants.length + (participants.includes(i) ? 5 : 0)));
      team.players.forEach((p, i) => {
        p.value += shares[i];
        if (source === 'clash') p.study = Math.min(MAX_STUDY, p.study + Math.floor(shares[i] / 5));
      });
    },
    verify() {
      if (start + sum([...entries.values()]) !== teamValue(team)) throw new Error('本轮经济不守恒');
      for (const p of team.players) {
        if (!Number.isSafeInteger(p.value) || !Number.isSafeInteger(p.study) || p.study < 0 ||
            p.study > MAX_STUDY || p.value < p.study) throw new Error('个人经济或等级越界');
      }
    },
  };
}

const TIERS = new Map([['T0+', 1.045], ['T0', 1.03], ['T1', 1.015], ['T2', 1], ['T3', 0.985]]);
const CURVES = {
  EARLY: [1.08, 1.04, 0.96, 0.92], MID: [1, 1.08, 1.01, 0.91], FLAT: [1, 1, 1, 1],
  TEAMFIGHT: [0.94, 0.99, 1.07, 1], LATE: [0.92, 0.96, 1.04, 1.08],
};

// 少量按位置设置的游戏平衡模板，不用英雄最高梯度代替实际分路。未收录形态中性。
const PROFILES = new Map();
for (const [role, curve, ids] of [
  ['Top', 'EARLY', ['Renekton', 'Pantheon']], ['Top', 'LATE', ['Nasus', 'Fiora']],
  ['Jungle', 'EARLY', ['LeeSin', 'Elise', 'XinZhao', 'RekSai']], ['Jungle', 'LATE', ['MasterYi', 'Karthus']],
  ['Mid', 'EARLY', ['Renekton', 'Pantheon']], ['Mid', 'MID', ['TwistedFate', 'Ahri', 'Zed', 'Taliyah']],
  ['Mid', 'LATE', ['Kassadin', 'Azir', 'Vladimir']], ['Mid', 'TEAMFIGHT', ['Orianna', 'Anivia']],
  ['ADC', 'EARLY', ['Draven', 'Lucian']], ['ADC', 'MID', ['Varus', 'Ziggs', 'Syndra']],
  ['ADC', 'LATE', ['Vayne', 'KogMaw', 'Twitch', 'Jinx']], ['ADC', 'TEAMFIGHT', ['Sivir', 'Sona']],
  ['Support', 'EARLY', ['Blitzcrank', 'Leona']], ['Support', 'TEAMFIGHT', ['Janna', 'Lulu', 'Sona']],
]) for (const id of ids) PROFILES.set(`${role}:${id}`, curve);

export function combatProfile(role, champId, tier, curve) {
  const name = curve ?? PROFILES.get(`${role}:${champId}`) ?? 'FLAT';
  if (typeof name !== 'string' || !Object.hasOwn(CURVES, name)) throw new Error('未知发力曲线');
  return { curve: name, tier: TIERS.get(tier) ?? 1 };
}

export function curvePower(p, phase, base = p.value) {
  return base * p.tier * CURVES[p.curve][phase.index];
}

export function power(team, indices, phase, evaluate = null) {
  const value = sum(indices.map(i => {
    const p = team.players[i];
    return evaluate ? evaluate(p) : curvePower(p, phase);
  }));
  const drakes = Math.min(team.dragons, 4) * 0.01;
  const buff = (team.elderUntil > phase.minute ? 0.05 : 0) + (team.heraldUntil > phase.minute ? 0.02 : 0);
  return Math.round(value * (1 + drakes + buff));
}
