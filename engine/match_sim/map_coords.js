// S6（6.18.1）召唤师峡谷归一化坐标与回合制移动轨迹纯函数引擎
// 坐标约定：{ x, y } ∈ [0, 1]，左上角 (0, 0)，蓝方基地左下角，红方基地右上角，对齐官方 map11.png。

const ROLES = Object.freeze(['Top', 'Jungle', 'Mid', 'ADC', 'Support']);

function freezePoint(x, y) {
  return Object.freeze({ x, y });
}

function clampCoord(v, min = 0.04, max = 0.96) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0.5;
  return Math.max(min, Math.min(max, n));
}

function round3(v) {
  return Math.round(clampCoord(v) * 1000) / 1000;
}

function lerpPoint(a, b, t) {
  return {
    x: round3(a.x + (b.x - a.x) * t),
    y: round3(a.y + (b.y - a.y) * t),
  };
}

function mirrorPoint(pt) {
  return freezePoint(
    Math.round((1 - pt.x) * 1000) / 1000,
    Math.round((1 - pt.y) * 1000) / 1000,
  );
}

export const MAP_LANDMARKS = Object.freeze({
  BLUE_BASE: freezePoint(0.09, 0.91),
  RED_BASE: freezePoint(0.91, 0.09),
  BLUE_NEXUS: freezePoint(0.13, 0.87),
  RED_NEXUS: freezePoint(0.87, 0.13),
  BARON_PIT: freezePoint(0.34, 0.31),
  HERALD_PIT: freezePoint(0.34, 0.31),
  DRAGON_PIT: freezePoint(0.66, 0.69),
  TOP_LANE: freezePoint(0.16, 0.22),
  MID_LANE: freezePoint(0.50, 0.50),
  BOT_LANE: freezePoint(0.84, 0.78),
  UPPER_RIVER: freezePoint(0.38, 0.35),
  LOWER_RIVER: freezePoint(0.62, 0.65),
  BLUE_TOP_JG: freezePoint(0.26, 0.44),
  BLUE_BOT_JG: freezePoint(0.54, 0.76),
  RED_TOP_JG: freezePoint(0.46, 0.24),
  RED_BOT_JG: freezePoint(0.74, 0.56),
});

const BLUE_TURRETS = Object.freeze([
  Object.freeze({ id: 'BLUE_TOP_OUTER', lane: 'TOP', tier: 'OUTER', x: 0.09, y: 0.34 }),
  Object.freeze({ id: 'BLUE_TOP_INNER', lane: 'TOP', tier: 'INNER', x: 0.10, y: 0.54 }),
  Object.freeze({ id: 'BLUE_TOP_INHIB', lane: 'TOP', tier: 'INHIB', x: 0.09, y: 0.72 }),
  Object.freeze({ id: 'BLUE_MID_OUTER', lane: 'MID', tier: 'OUTER', x: 0.40, y: 0.60 }),
  Object.freeze({ id: 'BLUE_MID_INNER', lane: 'MID', tier: 'INNER', x: 0.31, y: 0.69 }),
  Object.freeze({ id: 'BLUE_MID_INHIB', lane: 'MID', tier: 'INHIB', x: 0.24, y: 0.76 }),
  Object.freeze({ id: 'BLUE_BOT_OUTER', lane: 'BOT', tier: 'OUTER', x: 0.66, y: 0.91 }),
  Object.freeze({ id: 'BLUE_BOT_INNER', lane: 'BOT', tier: 'INNER', x: 0.46, y: 0.90 }),
  Object.freeze({ id: 'BLUE_BOT_INHIB', lane: 'BOT', tier: 'INHIB', x: 0.28, y: 0.91 }),
  Object.freeze({ id: 'BLUE_NEXUS_1', lane: 'BASE', tier: 'NEXUS_1', x: 0.15, y: 0.83 }),
  Object.freeze({ id: 'BLUE_NEXUS_2', lane: 'BASE', tier: 'NEXUS_2', x: 0.17, y: 0.85 }),
]);

const RED_TURRETS = Object.freeze([
  Object.freeze({ id: 'RED_TOP_OUTER', lane: 'TOP', tier: 'OUTER', x: 0.34, y: 0.09 }),
  Object.freeze({ id: 'RED_TOP_INNER', lane: 'TOP', tier: 'INNER', x: 0.54, y: 0.10 }),
  Object.freeze({ id: 'RED_TOP_INHIB', lane: 'TOP', tier: 'INHIB', x: 0.72, y: 0.09 }),
  Object.freeze({ id: 'RED_MID_OUTER', lane: 'MID', tier: 'OUTER', x: 0.60, y: 0.40 }),
  Object.freeze({ id: 'RED_MID_INNER', lane: 'MID', tier: 'INNER', x: 0.69, y: 0.31 }),
  Object.freeze({ id: 'RED_MID_INHIB', lane: 'MID', tier: 'INHIB', x: 0.76, y: 0.24 }),
  Object.freeze({ id: 'RED_BOT_OUTER', lane: 'BOT', tier: 'OUTER', x: 0.91, y: 0.66 }),
  Object.freeze({ id: 'RED_BOT_INNER', lane: 'BOT', tier: 'INNER', x: 0.90, y: 0.46 }),
  Object.freeze({ id: 'RED_BOT_INHIB', lane: 'BOT', tier: 'INHIB', x: 0.91, y: 0.28 }),
  Object.freeze({ id: 'RED_NEXUS_1', lane: 'BASE', tier: 'NEXUS_1', x: 0.83, y: 0.15 }),
  Object.freeze({ id: 'RED_NEXUS_2', lane: 'BASE', tier: 'NEXUS_2', x: 0.85, y: 0.17 }),
]);

export const TURRET_COORDS = Object.freeze({
  BLUE: BLUE_TURRETS,
  RED: RED_TURRETS,
});

const BLUE_HOME = Object.freeze({
  Top: freezePoint(0.13, 0.26),
  Jungle: freezePoint(0.28, 0.46),
  Mid: freezePoint(0.45, 0.55),
  ADC: freezePoint(0.74, 0.86),
  Support: freezePoint(0.78, 0.83),
});

// 召唤师峡谷沿河道对角线（x=y）对称：上路两队在上半区相遇，下路两队在下半区相遇。
const RED_HOME = Object.freeze({
  Top: freezePoint(0.26, 0.13),
  Jungle: freezePoint(0.72, 0.54),
  Mid: freezePoint(0.55, 0.45),
  ADC: freezePoint(0.86, 0.74),
  Support: freezePoint(0.83, 0.78),
});

export const HOME_POSITIONS = Object.freeze({
  BLUE: BLUE_HOME,
  RED: RED_HOME,
});

function buildSideTurretStates(turrets, enemyProgress) {
  const p = Math.max(0, Math.min(6, Math.floor(Number(enemyProgress) || 0)));
  return turrets.map((t) => {
    let alive = true;
    let damaged = false;
    if (t.lane === 'MID') {
      if (t.tier === 'OUTER') {
        alive = p < 1;
      } else if (t.tier === 'INNER') {
        alive = p < 2;
        damaged = alive && p >= 1;
      } else if (t.tier === 'INHIB') {
        alive = p < 3;
        damaged = alive && p >= 2;
      }
    } else if (t.lane === 'TOP') {
      if (t.tier === 'OUTER') {
        alive = p < 2;
        damaged = alive && p >= 1;
      } else if (t.tier === 'INNER') {
        alive = p < 4;
        damaged = alive && p >= 3;
      } else if (t.tier === 'INHIB') {
        alive = p < 6;
        damaged = alive && p >= 5;
      }
    } else if (t.lane === 'BOT') {
      if (t.tier === 'OUTER') {
        alive = p < 3;
        damaged = alive && p >= 1;
      } else if (t.tier === 'INNER') {
        alive = p < 5;
        damaged = alive && p >= 3;
      } else if (t.tier === 'INHIB') {
        alive = p < 6;
        damaged = alive && p >= 5;
      }
    } else if (t.tier === 'NEXUS_1') {
      alive = p < 4;
      damaged = alive && p >= 3;
    } else if (t.tier === 'NEXUS_2') {
      alive = p < 5;
      damaged = alive && p >= 4;
    }
    return {
      id: t.id,
      lane: t.lane,
      tier: t.tier,
      x: t.x,
      y: t.y,
      alive,
      damaged,
    };
  });
}

export function computeTurretStates(blueProgress = 0, redProgress = 0) {
  return {
    BLUE: buildSideTurretStates(TURRET_COORDS.BLUE, redProgress),
    RED: buildSideTurretStates(TURRET_COORDS.RED, blueProgress),
  };
}

function inferZone(event) {
  const rawZone = String(event?.zone ?? '').toUpperCase();
  if (rawZone === 'U' || rawZone === 'TOP' || rawZone === 'UPPER') return 'U';
  if (rawZone === 'L' || rawZone === 'BOT' || rawZone === 'LOWER') return 'L';
  if (rawZone === 'M' || rawZone === 'MID') return 'M';
  const blueAct = String(event?.sides?.BLUE?.action ?? '').toUpperCase();
  const redAct = String(event?.sides?.RED?.action ?? '').toUpperCase();
  if (blueAct.startsWith('U') || redAct.startsWith('U') || blueAct.includes('TOP') || redAct.includes('TOP')) return 'U';
  if (blueAct.startsWith('L') || redAct.startsWith('L') || blueAct.includes('BOT') || redAct.includes('BOT')) return 'L';
  return 'M';
}

export function resolveClashPoint(event = {}) {
  const kind = String(event?.kind ?? '').toUpperCase();
  const objKind = String(event?.objective?.kind ?? '').toUpperCase();

  if (kind === 'FINAL') {
    return { x: MAP_LANDMARKS.MID_LANE.x, y: MAP_LANDMARKS.MID_LANE.y, zone: 'ALL', label: '决胜团战' };
  }
  if (objKind === 'HERALD') {
    return { x: MAP_LANDMARKS.BARON_PIT.x, y: MAP_LANDMARKS.BARON_PIT.y, zone: 'U', label: '先锋争夺' };
  }
  if (objKind === 'BARON') {
    return { x: MAP_LANDMARKS.BARON_PIT.x, y: MAP_LANDMARKS.BARON_PIT.y, zone: 'U', label: '大龙争夺' };
  }
  if (objKind === 'DRAGON' || objKind === 'ELDER') {
    return {
      x: MAP_LANDMARKS.DRAGON_PIT.x,
      y: MAP_LANDMARKS.DRAGON_PIT.y,
      zone: 'L',
      label: objKind === 'ELDER' ? '远古龙争夺' : '元素龙争夺',
    };
  }
  if (kind === 'RACE') {
    return {
      x: MAP_LANDMARKS.UPPER_RIVER.x,
      y: MAP_LANDMARKS.UPPER_RIVER.y,
      zone: 'RACE',
      label: '双线交换',
      secondary: {
        x: MAP_LANDMARKS.LOWER_RIVER.x,
        y: MAP_LANDMARKS.LOWER_RIVER.y,
        zone: 'L',
        label: '下河道',
      },
    };
  }

  const zone = inferZone(event);
  if (zone === 'U') {
    return { x: MAP_LANDMARKS.UPPER_RIVER.x, y: MAP_LANDMARKS.UPPER_RIVER.y, zone: 'U', label: '上半区交锋' };
  }
  if (zone === 'L') {
    return { x: MAP_LANDMARKS.LOWER_RIVER.x, y: MAP_LANDMARKS.LOWER_RIVER.y, zone: 'L', label: '下半区交锋' };
  }
  return { x: MAP_LANDMARKS.MID_LANE.x, y: MAP_LANDMARKS.MID_LANE.y, zone: 'M', label: '中路交锋' };
}

const ROLE_OFFSETS = Object.freeze({
  Top: { x: -0.025, y: -0.025 },
  Jungle: { x: -0.015, y: 0.015 },
  Mid: { x: 0, y: 0 },
  ADC: { x: 0.022, y: 0.022 },
  Support: { x: 0.012, y: -0.020 },
});

function withRoleOffset(center, side, role) {
  const base = ROLE_OFFSETS[role] ?? { x: 0, y: 0 };
  const sign = side === 'BLUE' ? -1 : 1;
  return {
    x: round3(center.x + base.x + sign * 0.022),
    y: round3(center.y + base.y - sign * 0.022),
  };
}

function makeSideFrame(side, positions) {
  const out = {};
  for (const role of ROLES) {
    const p = positions[role];
    out[role] = {
      x: round3(p.x),
      y: round3(p.y),
      role,
      state: p.state,
    };
  }
  return out;
}

export function buildTurnFramePositions(event = {}, progressAfter = { BLUE: 0, RED: 0 }) {
  const kind = String(event?.kind ?? 'FIGHT').toUpperCase();
  const winner = event?.winner === 'BLUE' || event?.winner === 'RED' ? event.winner : null;
  const loser = winner === 'BLUE' ? 'RED' : winner === 'RED' ? 'BLUE' : null;
  const objKind = String(event?.objective?.kind ?? '').toUpperCase();
  const clashPoint = resolveClashPoint(event);
  const secondaryPoint = clashPoint.secondary ?? MAP_LANDMARKS.LOWER_RIVER;

  const blueProgress = Number(progressAfter?.BLUE ?? 0);
  const redProgress = Number(progressAfter?.RED ?? 0);

  const approachBlue = {};
  const approachRed = {};
  const clashBlue = {};
  const clashRed = {};
  const aftermathBlue = {};
  const aftermathRed = {};

  for (const role of ROLES) {
    const bHome = HOME_POSITIONS.BLUE[role];
    const rHome = HOME_POSITIONS.RED[role];

    if (kind === 'FARM') {
      approachBlue[role] = { ...bHome, state: 'lane' };
      approachRed[role] = { ...rHome, state: 'lane' };
      clashBlue[role] = { ...lerpPoint(bHome, MAP_LANDMARKS.MID_LANE, 0.08), state: 'lane' };
      clashRed[role] = { ...lerpPoint(rHome, MAP_LANDMARKS.MID_LANE, 0.08), state: 'lane' };
      aftermathBlue[role] = { ...bHome, state: 'lane' };
      aftermathRed[role] = { ...rHome, state: 'lane' };
      continue;
    }

    const blueTarget = kind === 'RACE' && (role === 'ADC' || role === 'Support')
      ? secondaryPoint
      : clashPoint;
    const redTarget = kind === 'RACE' && (role === 'Top' || role === 'Jungle')
      ? secondaryPoint
      : clashPoint;

    const bClashPt = withRoleOffset(blueTarget, 'BLUE', role);
    const rClashPt = withRoleOffset(redTarget, 'RED', role);

    approachBlue[role] = { ...lerpPoint(bHome, bClashPt, 0.52), state: 'moving' };
    approachRed[role] = { ...lerpPoint(rHome, rClashPt, 0.52), state: 'moving' };

    const activeFight = kind === 'FIGHT' || kind === 'COUNTER' || kind === 'FINAL' || kind === 'SQUEEZE' || kind === 'RACE' || kind === 'TRADE';
    clashBlue[role] = { ...bClashPt, state: activeFight ? 'fighting' : 'moving' };
    clashRed[role] = { ...rClashPt, state: activeFight ? 'fighting' : 'moving' };

    const bEnemyBase = MAP_LANDMARKS.RED_NEXUS;
    const rEnemyBase = MAP_LANDMARKS.BLUE_NEXUS;
    const bDead = loser === 'BLUE' && (kind === 'FINAL' || (kind === 'FIGHT' && (role === 'Support' || role === 'Jungle')) || (kind === 'COUNTER' && role === 'Mid'));
    const rDead = loser === 'RED' && (kind === 'FINAL' || (kind === 'FIGHT' && (role === 'Support' || role === 'Jungle')) || (kind === 'COUNTER' && role === 'Mid'));

    if (winner === 'BLUE') {
      aftermathBlue[role] = { ...lerpPoint(bClashPt, bEnemyBase, kind === 'FINAL' ? 0.55 : 0.25), state: 'push' };
      aftermathRed[role] = {
        ...lerpPoint(rClashPt, MAP_LANDMARKS.RED_BASE, 0.35),
        state: rDead ? 'dead' : 'retreat',
      };
    } else if (winner === 'RED') {
      aftermathRed[role] = { ...lerpPoint(rClashPt, rEnemyBase, kind === 'FINAL' ? 0.55 : 0.25), state: 'push' };
      aftermathBlue[role] = {
        ...lerpPoint(bClashPt, MAP_LANDMARKS.BLUE_BASE, 0.35),
        state: bDead ? 'dead' : 'retreat',
      };
    } else {
      aftermathBlue[role] = { ...lerpPoint(bClashPt, bHome, 0.4), state: 'retreat' };
      aftermathRed[role] = { ...lerpPoint(rClashPt, rHome, 0.4), state: 'retreat' };
    }
  }

  const fx = [];
  if (kind === 'FARM') {
    fx.push({
      kind: 'PING',
      x: round3(clashPoint.x),
      y: round3(clashPoint.y),
      side: winner,
      label: clashPoint.label,
    });
  } else {
    fx.push({
      kind: 'CLASH',
      x: round3(clashPoint.x),
      y: round3(clashPoint.y),
      side: winner,
      label: clashPoint.label,
    });
    if (kind === 'RACE') {
      fx.push({
        kind: 'CLASH',
        x: round3(secondaryPoint.x),
        y: round3(secondaryPoint.y),
        side: loser,
        label: secondaryPoint.label,
      });
    }
  }

  if (objKind && objKind !== 'TOWER') {
    const objPt = (objKind === 'DRAGON' || objKind === 'ELDER')
      ? MAP_LANDMARKS.DRAGON_PIT
      : MAP_LANDMARKS.BARON_PIT;
    fx.push({
      kind: 'OBJECTIVE',
      x: round3(objPt.x),
      y: round3(objPt.y),
      side: winner,
      label: objKind,
    });
  }

  if (objKind === 'TOWER' || (winner && (kind === 'SQUEEZE' || kind === 'TRADE'))) {
    const targetPt = winner === 'BLUE' ? MAP_LANDMARKS.RED_MID_OUTER ?? { x: 0.60, y: 0.40 } : { x: 0.40, y: 0.60 };
    fx.push({
      kind: 'TOWER',
      x: round3(targetPt.x),
      y: round3(targetPt.y),
      side: winner,
      label: '防御塔',
    });
  }

  if (winner && (kind === 'FIGHT' || kind === 'COUNTER' || kind === 'FINAL')) {
    fx.push({
      kind: 'KILL',
      x: round3(clashPoint.x),
      y: round3(clashPoint.y),
      side: winner,
      label: kind === 'FINAL' ? '团灭' : '击杀',
    });
  }

  if (winner === 'BLUE' && blueProgress >= 6) {
    fx.push({
      kind: 'NEXUS',
      x: round3(MAP_LANDMARKS.RED_NEXUS.x),
      y: round3(MAP_LANDMARKS.RED_NEXUS.y),
      side: 'BLUE',
      label: '摧毁水晶',
    });
  } else if (winner === 'RED' && redProgress >= 6) {
    fx.push({
      kind: 'NEXUS',
      x: round3(MAP_LANDMARKS.BLUE_NEXUS.x),
      y: round3(MAP_LANDMARKS.BLUE_NEXUS.y),
      side: 'RED',
      label: '摧毁水晶',
    });
  }

  return {
    approach: {
      BLUE: makeSideFrame('BLUE', approachBlue),
      RED: makeSideFrame('RED', approachRed),
    },
    clash: {
      BLUE: makeSideFrame('BLUE', clashBlue),
      RED: makeSideFrame('RED', clashRed),
    },
    aftermath: {
      BLUE: makeSideFrame('BLUE', aftermathBlue),
      RED: makeSideFrame('RED', aftermathRed),
    },
    fx,
  };
}
