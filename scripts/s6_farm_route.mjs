// 可复查的 0–15 分钟经济基准，非客户端逐帧重建、非自动打法。参数只取小组赛均值。
import { s6Wave } from '../engine/match_sim/s6_environment.js';

// 整营按清完的秒数计。两次蹭中线约在 5:05、14:05，不使用 7.22 以后的统一 4 刀。
const route = {
  GROMP: [115, 255, 470, 620, 775],
  BLUE: [136, 453, 755],
  WOLVES: [155, 278, 495, 645, 802],
  RAPTORS: [177, 335, 520, 670, 863],
  RED: [201, 545],
  KRUGS: [223, 365, 570, 698, 888],
};

// 以小组赛的经验缺口拟合整数波：上路回城漏线，中路分经验，下路既有辅助游走也有双人回城。
function receivers(lane, number) {
  if (lane === 'Top') return [8, 19].includes(number) ? [] : ['Top'];
  if (lane === 'Mid') {
    if ([7, 25].includes(number)) return ['Mid', 'Jungle'];
    if ([10, 22].includes(number)) return ['Mid', 'Support'];
    return ['Mid'];
  }
  if ([14, 20].includes(number)) return [];
  return [7, 10, 16, 18, 22, 24, 26].includes(number) ? ['ADC'] : ['ADC', 'Support'];
}

/** 补刀按收线机会分摊，优先炮车；同一个兵不能同时计给辅助和 ADC。 */
function distribute(waves, role, target) {
  const available = waves.filter(w => w.nearby.includes(role));
  const capacity = available.flatMap(w => w.remaining.flatMap((n, i) => Array(n).fill([w, i])));
  if (!Number.isInteger(target) || target < 0 || target > capacity.length) throw new Error(`${role} 补刀目标超过可得兵数`);
  const take = ([wave, i]) => {
    wave.remaining[i]--;
    (wave.lastHits[role] ??= [0, 0, 0])[i]++;
  };
  const cannons = role === 'Support' ? [] : capacity.filter(([, i]) => i === 2).slice(0, target);
  cannons.forEach(take);
  const rest = role === 'Support' ? capacity : capacity.filter(([, i]) => i !== 2);
  const count = target - cannons.length;
  for (let i = 0; i < count; i++) take(rest[Math.floor((i + 0.5) * rest.length / count)]);
}

export function s6FarmRoute(targets = {
  10: { Top: 76, Mid: 82, ADC: 80, Support: 7 },
  15: { Top: 121, Mid: 131, ADC: 130, Support: 12 },
}) {
  const events = Object.entries(route).flatMap(([camp, times]) => times.map(at => ({
    kind: 'CAMP', at, team: 'A', owner: 'A', camp, role: 'Jungle', jungleItem: true,
  })));
  for (const [lane, roles] of [['Top', ['Top']], ['Mid', ['Mid']], ['Bot', ['Support', 'ADC']]]) {
    let number = 1;
    for (const minute of [10, 15]) {
      const waves = [];
      while (s6Wave(number).spawn + 50 <= minute * 60) {
        const { spawn, count } = s6Wave(number);
        waves.push({ kind: 'WAVE', team: 'A', lane, at: spawn + 50, number,
          nearby: receivers(lane, number), lastHits: {}, remaining: count });
        number++;
      }
      for (const role of roles) {
        const previous = minute === 10 ? 0 : targets[10][role];
        distribute(waves, role, targets[minute][role] - previous);
      }
      for (const wave of waves) {
        delete wave.remaining;
        events.push(wave);
      }
    }
  }
  return events.sort((a, b) => a.at - b.at);
}
