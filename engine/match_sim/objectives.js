// 时间单位秒，窗口为 [start, end)。按赛事锁版选择机制，效果数值是回合制折算。
export function createMap(patch) {
  return {
    patch, firstHeraldSeen: false,
    herald: patch >= 923 ? 480 : patch >= 722 ? 590 : patch >= 622 ? 600 : patch >= 609 ? 360 : 240,
    dragon: patch >= 823 ? 300 : 150, baron: 1200,
    heralds: 0, elders: 0, soul: null,
  };
}

export function objectiveWindows(map, phase) {
  if (!phase.minute || phase.final) return [];
  const start = phase.minute * 60, end = phase.end * 60;
  const events = [];
  function add(kind, zone, ready, expires = Infinity) {
    const at = Math.max(ready, start);
    if (at < end && at < expires) events.push({ kind, zone, at, id: `${kind}:${ready}` });
  }
  add('HERALD', 'U', map.herald, 1190);
  // 18–23 同回合只派一次上半区行动，有未过期先锋时可改打 20 分钟男爵。
  add('BARON', 'U', map.baron);
  const elder = map.patch >= 923 ? Boolean(map.soul) : map.patch >= 609 && Math.max(start, map.dragon) >= 2100;
  add(elder ? 'ELDER' : 'DRAGON', 'L', map.dragon);
  return events;
}

// 一次交锋只有一个胜方。资源消耗一点推进，不能同时领全部节点和对象奖励。
// 先锋眼与男爵转换为一次下一回合的推进窗口，并非把原版秒数当成整轮。
export function claim(map, team, objective, ledger, phase) {
  const { at, kind } = objective;
  if (kind === 'HERALD') {
    map.heralds++;
    map.herald = map.patch < 609 ? at + 300 : map.patch >= 923 && map.heralds === 1 ? at + 360 : Infinity;
    if (map.patch >= 709) team.siegeUntil = phase.end + 5;
    else team.heraldUntil = phase.end + (map.patch >= 609 ? 20 : 5);
  } else if (kind === 'BARON') {
    map.baron = at + (map.patch >= 823 ? 360 : 420);
    ledger.award('baron', 900);
    team.siegeUntil = phase.end + 5;
  } else if (kind === 'ELDER') {
    map.elders++;
    team.elderUntil = phase.end + 5;
    map.dragon = at + (map.patch >= 823 ? 360 : map.patch >= 804 ? 480 : 600);
  } else {
    team.dragons++;
    if (map.patch >= 923 && team.dragons === 4) map.soul = team.key;
    if (map.patch < 609 && team.dragons >= 5) team.elderUntil = phase.end + 5;
    map.dragon = at + (map.soul ? 360 : map.patch >= 823 ? 300 : 360);
  }
  team.claims.push(objective.id);
}

export function push(team, phase, ledger, counter, objective) {
  const before = team.progress;
  let steps = counter ? 1 : phase.push;
  if (objective) steps--;
  if (steps > 0 && team.siegeUntil > phase.minute && before < phase.cap && !counter) {
    steps++;
    team.siegeUntil = 0;
  }
  const end = phase.final ? 6 : Math.min(phase.cap, before + steps);
  for (let i = before + 1; i <= end; i++) {
    if (i < 6) ledger.award(`tower:${i}`, phase.tower);
  }
  team.progress = end;
  return end - before;
}
