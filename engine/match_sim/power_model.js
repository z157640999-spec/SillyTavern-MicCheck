import { patchToOrdinal } from '../timeline_rules.js';
import { ROLES, clamp, curvePower, displayStats, power, projectTeam } from './economy.js';
import { stackPowerDelta, validateStackCurve, validateStacks } from './stack_power.js';

// 只接收本地规则数据。每份档案替代该英雄的粗粒度 T 级和分钟曲线，不与它们相乘。
// 补丁、日期、等级均为闭区间；条件 AND，同 group 首条命中优先，delta 是个人战力比例。
const text = s => typeof s === 'string' && s.trim().length > 0;
const level = n => Number.isInteger(n) && n >= 1 && n <= 18;
const items = ids => Array.isArray(ids) && ids.length <= 6 && ids.every(text) && new Set(ids).size === ids.length;
function check(obj, keys) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.keys(obj).some(k => !keys.includes(k))) {
    throw new Error('战力规则字段不合法');
  }
}
function ordinal(s) {
  if (typeof s !== 'string' || !/^\d+\.\d{1,2}b?$/.test(s)) throw new Error('补丁须为版本字符串');
  return patchToOrdinal(s);
}

function validateEffect(effect) {
  check(effect, ['id', 'group', 'delta', 'stack', 'when']);
  const { id, group, delta, when: w } = effect;
  if (Object.hasOwn(effect, 'stack') === Object.hasOwn(effect, 'delta')) throw new Error('效果须且只能指定 delta 或 stack');
  if (Object.hasOwn(effect, 'stack')) validateStackCurve(effect.stack);
  else if (!Number.isFinite(delta) || Math.abs(delta) > 0.20) throw new Error('战力修正值无效');
  check(w, ['minLevel', 'maxLevel', 'scene', 'coreItems', 'ultReady', 'keystoneId', 'vs']);
  if (!text(id) || !text(group) ||
      ('minLevel' in w && !level(w.minLevel)) || ('maxLevel' in w && !level(w.maxLevel)) || w.minLevel > w.maxLevel ||
      ('scene' in w && !['LANE', 'SKIRMISH', 'OBJECTIVE', 'TEAMFIGHT', 'RACE'].includes(w.scene)) ||
      ('coreItems' in w && (!items(w.coreItems) || !w.coreItems.length)) ||
      ('ultReady' in w && (typeof w.ultReady !== 'boolean' || !level(w.minLevel))) ||
      ('keystoneId' in w && !text(w.keystoneId))) throw new Error('战力条件或修正值无效');
  if ('vs' in w) {
    check(w.vs, ['champId', 'role', 'form', 'minLevelLead']);
    if ((!text(w.vs.champId) && !ROLES.includes(w.vs.role)) ||
        ('minLevelLead' in w.vs && !Number.isInteger(w.vs.minLevelLead))) throw new Error('缺少明确克制对象');
  }
}

/** options.powerProfiles：只编译本局比赛服补丁和日期可用的档案。不接受同一实际分路重叠命中。 */
export function compilePowerProfiles(input, patch, date) {
  if (!Array.isArray(input)) throw new Error('战力档案必须为数组');
  const active = [];
  for (const p of structuredClone(input)) {
    check(p, ['champId', 'role', 'form', 'fromPatch', 'toPatch', 'fromDate', 'toDate', 'mix', 'effects']);
    const start = ordinal(p.fromPatch), end = ordinal(p.toPatch);
    if (!text(p.champId) || !ROLES.includes(p.role) || start > end || !Array.isArray(p.effects) ||
        ('form' in p && !text(p.form)) || p.fromDate > p.toDate ||
        [p.fromDate, p.toDate].some(d => d !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(d))) throw new Error('战力档案范围无效');
    if (p.mix !== undefined) {
      check(p.mix, ['referenceGoldShare', 'sensitivity']);
      const { referenceGoldShare, sensitivity } = p.mix;
      if (!(referenceGoldShare > 0 && referenceGoldShare < 1) || !Number.isFinite(referenceGoldShare) ||
          !Number.isFinite(sensitivity) || Math.abs(sensitivity) > 1) throw new Error('资源偏好无效');
    }
    p.effects.forEach(validateEffect);
    if (new Set(p.effects.map(e => e.id)).size !== p.effects.length) throw new Error('战力规则 ID 重复');
    if (patch < start || patch > end || (p.fromDate && (!date || date < p.fromDate)) ||
        (p.toDate && (!date || date > p.toDate))) continue;
    active.push(p);
  }
  return (champId, role, form) => {
    const matches = active.filter(p => p.champId === champId && p.role === role && (!p.form || p.form === form));
    if (matches.length > 1) throw new Error('战力档案重叠');
    return matches[0] ?? null;
  };
}

function matches(w, p, facts, scene, enemies) {
  if (('minLevel' in w || 'maxLevel' in w) && !level(p.level)) return false;
  if (p.level < w.minLevel || p.level > w.maxLevel || (w.scene && scene !== w.scene)) return false;
  if ('ultReady' in w && (scene === 'RACE' || facts.ultReady !== w.ultReady)) return false;
  if (w.keystoneId && p.keystoneId !== w.keystoneId) return false;
  if (w.coreItems && !w.coreItems.every(id => facts.coreItems?.includes(id))) return false;
  const v = w.vs;
  return !v || (scene !== 'RACE' && enemies.some(e => (!v.champId || v.champId === e.champId) &&
    (!v.role || v.role === e.role) && (!v.form || v.form === e.form) &&
    (v.minLevelLead === undefined || p.level - e.level >= v.minLevelLead)));
}

/** 纯评估入口，原因仅供引擎调试，不进入公开日志。p 使用实际等级、累计金币、经验价值 study。
 * facts 由可信装备/技能模块提供：spentGold 为当前持有装备投入（不含口袋金），coreItems 仅列完成的核心装备 ID。
 * 未提供购买记录时退回经济代理，不按总金猜件数。未知大招状态不等于大招可用或冷却中。
 */
export function evaluatePlayerPower(profile, p, facts, scene, enemies = []) {
  check(facts, ['spentGold', 'coreItems', 'ultReady', 'stacks']);
  if (Object.hasOwn(facts, 'stacks')) validateStacks(facts.stacks);
  const gold = facts.spentGold ?? p.gold;
  if (!Number.isSafeInteger(gold) || gold < 0 || gold > p.gold ||
      ('coreItems' in facts && (!items(facts.coreItems) || (facts.coreItems.length && !facts.spentGold))) ||
      ('ultReady' in facts && typeof facts.ultReady !== 'boolean')) throw new Error('交锋时装备或技能状态无效');
  const base = gold + p.study;
  if (!profile) return { base, power: base, applied: [], delta: 0 };
  const mix = profile.mix;
  let delta = mix && base ? mix.sensitivity * (gold / base - mix.referenceGoldShare) : 0;
  const groups = new Set(), usedStacks = new Set(), applied = [];
  for (const effect of profile.effects) {
    if (groups.has(effect.group) || !matches(effect.when, p, facts, scene, enemies)) continue;
    let contribution = effect.delta;
    if (effect.stack) {
      // 同一计数器可按场景分别适配，但本次交锋最多兑现一次。
      if (usedStacks.has(effect.stack.key)) continue;
      contribution = stackPowerDelta(effect.stack, facts.stacks, base);
      if (!contribution) continue;
      usedStacks.add(effect.stack.key);
    }
    groups.add(effect.group);
    applied.push(effect.id);
    delta += contribution;
  }
  delta = clamp(delta, -0.20, 0.20);
  return { base, delta, applied, power: base * (1 + delta) };
}

/** 双方共用交锋时钟。资源战取引擎的目标窗口；普通遭遇无时间证据时保守地用轮初。
 * 现有上/下半区是多人事件，不伪装成单线对决。LANE 留给后续单线模拟调用纯评估入口。
 */
export function encounterPower(teams, group, frame, actions, kind, state = {}) {
  if (!group.some(i => teams.A.players[i].profile || teams.B.players[i].profile)) return null;
  check(state, ['atSec', 'A', 'B']);
  const targets = frame.windows.filter(o => o.id === actions.A.objectiveId || o.id === actions.B.objectiveId);
  const objective = kind !== 'RACE' && targets.length > 0;
  const anchor = objective ? Math.min(...targets.map(o => o.at)) : null;
  const atSec = state.atSec ?? anchor ?? frame.minute * 60;
  if (!Number.isInteger(atSec) || atSec < frame.minute * 60 || atSec >= frame.end * 60 ||
      (objective && atSec !== anchor)) throw new Error('交锋快照与窗口时间不符');
  const scene = kind === 'RACE' ? 'RACE' : kind === 'FINAL' ? 'TEAMFIGHT' : objective ? 'OBJECTIVE' : 'SKIRMISH';
  const sides = { A: projectTeam(teams.A, frame, atSec), B: projectTeam(teams.B, frame, atSec) };
  const strength = {};
  for (const key of ['A', 'B']) {
    const enemy = sides[key === 'A' ? 'B' : 'A'];
    const enemies = group.map(i => ({ ...enemy.players[i], ...displayStats(enemy.players[i]) }));
    check(state[key] ?? {}, ROLES);
    strength[key] = power(sides[key], group, { ...frame, minute: atSec / 60 }, p => {
      const facts = state[key]?.[p.role] ?? {};
      const result = evaluatePlayerPower(p.profile, { ...p, ...displayStats(p) }, facts, scene, enemies);
      return p.profile ? result.power : curvePower(p, frame, result.base);
    });
  }
  return strength;
}
