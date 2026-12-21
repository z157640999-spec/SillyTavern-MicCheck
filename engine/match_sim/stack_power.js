// 英雄自己的计数器，不是金币、经验或装备。快照是交锋前的当前总数，绝不是本轮增量。
// 档案里的 points 为 [层数, 战力值]；以 (0,0) 起步，最后一个点之后封顶。
const count = n => Number.isSafeInteger(n) && n >= 0;
const keyName = k => typeof k === 'string' && k.trim().length > 0;
const record = obj => obj && typeof obj === 'object' &&
  [Object.prototype, null].includes(Object.getPrototypeOf(obj));

export function validateStacks(stacks) {
  if (!record(stacks) || Object.entries(stacks).some(([key, n]) => !keyName(key) || !count(n))) {
    throw new Error('英雄层数须为具名的非负安全整数');
  }
}

export function validateStackCurve(curve) {
  if (!record(curve) || Object.keys(curve).some(k => !['key', 'mode', 'unit', 'points'].includes(k)) ||
      !keyName(curve.key) || !['LINEAR', 'STEP'].includes(curve.mode) || !['POWER', 'RATIO'].includes(curve.unit) ||
      !Array.isArray(curve.points) || !curve.points.length) throw new Error('英雄层数曲线无效');
  let previous = 0;
  for (const point of curve.points) {
    if (!Array.isArray(point) || point.length !== 2) throw new Error('层数节点须为 [层数, 战力值]');
    const [n, value] = point;
    if (!count(n) || n <= previous || !Number.isFinite(value) || value < 0 ||
        value > (curve.unit === 'RATIO' ? 0.20 : Number.MAX_SAFE_INTEGER)) throw new Error('层数须严格递增且战力值须合法');
    previous = n;
  }
}

/** 只换算已验证的当前英雄曲线。LINEAR 分段线性，STEP 取已达到的最高档。
 * POWER 是固定战力点，RATIO 是个人基础战力比例；返回比例以共用个人修正上限。
 * 无记录、未达门槛或基础战力为零均不占用效果组。不会存储、累加或消耗层数。
 */
export function stackPowerDelta(curve, stacks, base) {
  if (!stacks || !Object.hasOwn(stacks, curve.key) || !base) return 0;
  const n = stacks[curve.key];
  let prev = 0, value = 0;
  for (const [threshold, target] of curve.points) {
    if (n < threshold) {
      if (curve.mode === 'LINEAR') value += (target - value) * ((n - prev) / (threshold - prev));
      break;
    }
    prev = threshold;
    value = target;
  }
  return curve.unit === 'POWER' ? value / base : value;
}
