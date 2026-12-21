import { ALL, LOWER, ROLES, UPPER, displayStats, visibleGold } from './economy.js';

// 每个用途固定一条随机流。读牌、切边、重复预览或开启解说都不消耗随机数。
export function draw(seed, turn, stream, team = 'A') {
  let x = seed ^ Math.imul(turn, 0x9e3779b1) ^ Math.imul(2 * stream + Number(team === 'B'), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export const participants = zone => zone === 'U' ? UPPER : zone === 'L' ? LOWER : ALL;
const GOALS = ['HERALD', 'DRAGON', 'BARON', 'ELDER'];
const FIELDS = ['style', 'focus', 'priority', 'skip', 'transfer'];

function checkObject(obj, fields) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || ![Object.prototype, null].includes(Object.getPrototypeOf(obj)) ||
      Object.keys(obj).some(k => !fields.includes(k))) throw new Error('战术字段不合法');
}

function validateOrders(order, patch) {
  checkObject(order, FIELDS);
  const { style = 'BALANCED', focus = null, priority = null, skip = [], transfer = null } = order;
  if (!['BALANCED', 'PRESS', 'FARM', 'COUNTER'].includes(style) || ![null, 'U', 'L'].includes(focus) ||
      (priority !== null && !GOALS.includes(priority)) || !Array.isArray(skip) || skip.length > 4 ||
      !skip.every(o => GOALS.includes(o))) throw new Error('无效的战术方向或目标');
  if (transfer !== null) {
    checkObject(transfer, ['from', 'to', 'percent']);
    const { from, to, percent } = transfer;
    if (!['Top', 'Mid', 'ADC'].includes(from) || !ROLES.includes(to) || from === to ||
        !Number.isInteger(percent) || percent < 1 || percent > 50) throw new Error('让线必须指定不同位置及 1–50% 的份额');
  }
  // 暂无逐兵补刀和打野装状态，不假设惩罚为零；只禁用此项，其他战术继续执行。
  const restricted = transfer?.to === 'Jungle' && ((patch >= 814 && patch < 823) || patch >= 901);
  return { ...order, ...(restricted ? { transfer: null, warning: 'HUNTER_STATE_REQUIRED' } : {}) };
}

// 自然语言须由外层战术板确认后才传入。rules 按顺序匹配第一条，then 覆盖基础计划。
export function normalizePlan(input, patch) {
  checkObject(input, [...FIELDS, 'rules']);
  const { rules = [], ...base } = structuredClone(input);
  if (!Array.isArray(rules) || rules.length > 16) throw new Error('战术条件过多');
  const orders = validateOrders(base, patch);
  const branches = rules.map(rule => {
    checkObject(rule, ['when', 'then']);
    const { when, then } = rule;
    checkObject(when, ['fromMinute', 'beforeMinute', 'minLead', 'maxLead', 'levelBelow', 'objective']);
    checkObject(then, FIELDS);
    for (const key of ['fromMinute', 'beforeMinute', 'minLead', 'maxLead']) {
      if (Object.hasOwn(when, key) && !Number.isSafeInteger(when[key])) throw new Error('条件必须使用整数');
    }
    if (when.fromMinute >= when.beforeMinute || when.minLead > when.maxLead ||
        (when.objective !== undefined && !GOALS.includes(when.objective))) throw new Error('战术条件无效');
    if (when.levelBelow !== undefined) {
      checkObject(when.levelBelow, ['role', 'level']);
      const { role, level } = when.levelBelow;
      if (!ROLES.includes(role) || !Number.isInteger(level) || level < 2 || level > 18) throw new Error('等级条件无效');
    }
    return { when, orders: validateOrders({ ...base, ...then }, patch) };
  });
  return { orders, branches };
}

function currentOrders(team, enemy, frame) {
  // 教练写的「领先 2,000 金」参照可见计分板；压制权与交锋仍只读内部账本。
  const lead = visibleGold(team) - visibleGold(enemy);
  const branch = team.plan.branches.find(({ when: w }) => {
    if (frame.minute < w.fromMinute || frame.minute >= w.beforeMinute || lead < w.minLead || lead > w.maxLead) return false;
    if (w.objective && !frame.windows.some(o => o.kind === w.objective)) return false;
    if (!w.levelBelow) return true;
    const { role, level } = w.levelBelow;
    return displayStats(team.players[ROLES.indexOf(role)]).level < level;
  });
  return branch?.orders ?? team.plan.orders;
}

const SPOTLIGHTS = ['FLANK', 'CONTEST', 'INTERCEPT', 'CLEANUP', 'PEEL'];
function spotlight(team, frame, actions, seed) {
  if (frame.final || team.offered.length >= 2 || draw(seed, frame.turn, 1, team.key) >= 0.20) return null;
  const candidates = ALL.filter(i => !team.offered.includes(i) && actions.some(a => a.zone && participants(a.zone).includes(i)));
  if (!candidates.length) return null;
  const actor = candidates[Math.floor(draw(seed, frame.turn, 2, team.key) * candidates.length)];
  const options = actions.filter(a => a.zone && participants(a.zone).includes(actor));
  const base = options[Math.floor(draw(seed, frame.turn, 3, team.key) * options.length)];
  const player = team.players[actor];
  return {
    ...base, id: `H_${player.role}_${base.id}`, base: base.id, actor, role: player.role,
    ign: player.ign, champId: player.champId, move: SPOTLIGHTS[actor], risk: 'HIGH',
  };
}

// 三张团队牌。均势的「防守」可二选一，两个方向共享卡槽，不占个人机会。
export function makeOptions(team, enemy, frame, seed, enableSpotlights) {
  const order = currentOrders(team, enemy, frame);
  const forcedDefense = frame.leader && frame.leader !== team.key;
  const farm = order.style === 'FARM';
  const objective = frame.windows.find(o => o.kind === order.priority && !order.skip?.includes(o.kind));
  const preferred = objective?.zone ?? order.focus;
  let ids;
  if (frame.final) ids = [['ENGAGE'], ['PEEL'], ['FLANK']];
  else if (forcedDefense || farm) ids = [['DU'], ['DL'], ['T']];
  else if (frame.leader) ids = [['AU'], ['AL'], ['S']];
  else if (preferred) ids = [['A' + preferred], ['D' + preferred], ['T']];
  else ids = [['AU'], ['AL'], ['DU', 'DL']];

  const cards = ids.map(group => group.map(id => {
    const zone = id.length === 2 ? id[1] : null;
    const available = frame.windows.filter(o => o.zone === zone && !order.skip?.includes(o.kind));
    const requested = available.find(o => o.kind === order.priority);
    // 关键窗口给先锋选项；普通回合在拆塔与控资源间取舍，不让随机池覆盖指定目标。
    const keyHerald = frame.keyTurn === 'HERALD' && available.find(o => o.kind === 'HERALD');
    const takeRate = [0.45, 0.45, 0.20, 0.08][frame.index];
    const canFinish = frame.cap === 6 && team.progress + frame.push >= 6;
    const take = !canFinish && draw(seed, frame.turn, zone === 'U' ? 6 : 7, team.key) < takeRate;
    const window = requested ?? (keyHerald || (take ? available.at(-1) : null));
    const target = window?.kind ?? (zone ? (frame.minute ? 'LANE' : 'JUNGLE') : id);
    return { id, zone, target, ...(window ? { objectiveId: window.id } : {}) };
  }));
  const actions = cards.flat();
  const special = enableSpotlights ? spotlight(team, frame, actions, seed) : null;
  const zone = preferred || (draw(seed, frame.turn, 4, team.key) < 0.5 ? 'U' : 'L');
  const roll = draw(seed, frame.turn, 5, team.key);
  const finish = frame.cap === 6 && team.progress + frame.push >= 6;
  let pick;
  if (frame.final) {
    const base = { PRESS: 'ENGAGE', FARM: 'PEEL', COUNTER: 'FLANK' }[order.style];
    pick = base || actions[Math.floor(roll * 3)].id;
  } else if (forcedDefense || farm) {
    // 落后且防线濒临失守时，托管减少主动放空防区；主动避战计划仍允许置换。
    const tradeRate = farm ? 0.22 : enemy.progress + frame.push >= 6 ? 0 : 0.08;
    pick = !preferred && roll < tradeRate ? 'T' : 'D' + zone;
  } else if (frame.leader) {
    pick = !finish && !preferred && roll < 0.12 && order.style !== 'PRESS' ? 'S' : 'A' + zone;
  } else {
    const guard = order.style === 'COUNTER' || (!finish && !preferred && order.style !== 'PRESS' && roll < 0.23);
    pick = (guard ? 'D' : 'A') + zone;
  }
  // 已指定战术优先于探索；不把本方计划或推荐动作发给对方。
  cards.sort((a, b) => Number(b.some(o => o.id === pick)) - Number(a.some(o => o.id === pick)));
  const transfer = frame.final || team.routeCut ? null : order.transfer ?? null;
  return {
    cards, spotlight: special, recommended: pick, transfer,
    warning: order.warning ?? (team.routeCut && order.transfer ? 'ROUTE_DENIED' : null),
  };
}

export function selectAction(options, id) {
  const key = id === 'AUTO' ? options.recommended : id;
  if (options.spotlight?.id === key && options.spotlight) return options.spotlight;
  const action = options.cards.flat().find(a => a.id === key);
  if (!action) throw new Error('未提供双方有效行动或当前行动不合法');
  return action;
}
