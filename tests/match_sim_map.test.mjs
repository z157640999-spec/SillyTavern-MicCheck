import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  S6_MAP_PUBLIC_PATH,
  S6_MAP_URL,
  S6_CHAMPION_ICON_IDS,
  S6_MATCH_ASSET_PUBLIC_PATHS,
  getS6ChampionIconUrl,
  s6ChampionAvatarHtml,
} from '../ui/match_sim_assets.js';

import {
  MAP_LANDMARKS,
  TURRET_COORDS,
  HOME_POSITIONS,
  computeTurretStates,
  resolveClashPoint,
  buildTurnFramePositions,
} from '../engine/match_sim/map_coords.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function assertValidCoord(pt, label) {
  assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `${label} must be finite numbers`);
  assert.ok(pt.x >= 0 && pt.x <= 1 && pt.y >= 0 && pt.y <= 1, `${label} out of [0,1]: (${pt.x}, ${pt.y})`);
}

test('offline map and all 30 champion icon files exist and are non-empty', () => {
  assert.equal(S6_CHAMPION_ICON_IDS.length, 30);
  assert.equal(S6_MAP_PUBLIC_PATH, '/assets/match_sim/map11_6_18.png');
  assert.equal(S6_MAP_URL, './assets/match_sim/map11_6_18.png');
  assert.equal(S6_MATCH_ASSET_PUBLIC_PATHS.length, 31);

  for (const pubPath of S6_MATCH_ASSET_PUBLIC_PATHS) {
    const absPath = path.join(ROOT, pubPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(absPath), `missing asset: ${pubPath}`);
    const stat = fs.statSync(absPath);
    assert.ok(stat.size > 0, `empty asset: ${pubPath}`);
  }
});

test('getS6ChampionIconUrl normalizes champion names and rejects unknown ones', () => {
  assert.equal(getS6ChampionIconUrl('Lee Sin'), './assets/match_sim/champions/LeeSin.png');
  assert.equal(getS6ChampionIconUrl("Rek'Sai"), './assets/match_sim/champions/RekSai.png');
  assert.equal(getS6ChampionIconUrl('rumble'), './assets/match_sim/champions/Rumble.png');
  assert.equal(getS6ChampionIconUrl('UnknownChamp'), null);
  assert.equal(getS6ChampionIconUrl(''), null);
});

test('s6ChampionAvatarHtml escapes XSS characters safely', () => {
  const known = s6ChampionAvatarHtml('Lee Sin', 'Lee"<script>alert(1)</script>');
  assert.ok(known.includes('<img '));
  assert.ok(known.includes('loading="lazy"'));
  assert.ok(known.includes('draggable="false"'));
  assert.ok(!known.includes('<script>'));

  const unknown = s6ChampionAvatarHtml('NotAChamp', '<img src=x onerror=alert(1)>');
  assert.ok(unknown.startsWith('<span '));
  assert.ok(!unknown.includes('<img '));
  assert.ok(unknown.includes('&lt;'));
});

test('MAP_LANDMARKS, TURRET_COORDS, HOME_POSITIONS are within [0,1] with no NaN', () => {
  for (const [k, pt] of Object.entries(MAP_LANDMARKS)) {
    assertValidCoord(pt, `MAP_LANDMARKS.${k}`);
  }
  for (const side of ['BLUE', 'RED']) {
    assert.equal(TURRET_COORDS[side].length, 11);
    for (const t of TURRET_COORDS[side]) {
      assertValidCoord(t, `TURRET_COORDS.${side}.${t.id}`);
      assert.ok(t.x >= 0.08 && t.x <= 0.92 && t.y >= 0.08 && t.y <= 0.92);
    }
    for (const role of ['Top', 'Jungle', 'Mid', 'ADC', 'Support']) {
      assertValidCoord(HOME_POSITIONS[side][role], `HOME_POSITIONS.${side}.${role}`);
    }
  }
});

test('computeTurretStates is monotonically decreasing and symmetric', () => {
  let prevRedAlive = Infinity;
  let prevBlueAlive = Infinity;
  for (let p = 0; p <= 6; p += 1) {
    const state = computeTurretStates(p, p);
    const redAlive = state.RED.filter((t) => t.alive).length;
    const blueAlive = state.BLUE.filter((t) => t.alive).length;
    assert.equal(redAlive, blueAlive, `symmetry mismatch at progress ${p}`);
    assert.ok(redAlive <= prevRedAlive, `RED alive increased at ${p}`);
    assert.ok(blueAlive <= prevBlueAlive, `BLUE alive increased at ${p}`);
    prevRedAlive = redAlive;
    prevBlueAlive = blueAlive;
  }
  const finalState = computeTurretStates(6, 0);
  const redNexusDown = finalState.RED.filter((t) => t.lane === 'BASE').every((t) => !t.alive);
  assert.ok(redNexusDown, 'progress 6 should destroy enemy nexus turrets');
});

test('buildTurnFramePositions produces valid deterministic frames for all event kinds', () => {
  const cases = [
    { kind: 'FARM', winner: null },
    { kind: 'FIGHT', winner: 'BLUE', objective: { kind: 'HERALD' } },
    { kind: 'COUNTER', winner: 'RED', objective: { kind: 'DRAGON' } },
    { kind: 'TRADE', winner: 'BLUE', objective: { kind: 'TOWER' } },
    { kind: 'MISS', winner: null },
    { kind: 'SQUEEZE', winner: 'BLUE', objective: { kind: 'BARON' } },
    { kind: 'RACE', winner: 'RED' },
    { kind: 'FINAL', winner: 'BLUE', progressAfter: { BLUE: 6, RED: 2 } },
  ];

  for (const c of cases) {
    const progressAfter = c.progressAfter ?? { BLUE: 1, RED: 1 };
    const r1 = buildTurnFramePositions(c, progressAfter);
    const r2 = buildTurnFramePositions(c, progressAfter);
    assert.deepEqual(r1, r2, `non-deterministic output for ${c.kind}`);

    const cp = resolveClashPoint(c);
    assertValidCoord(cp, `resolveClashPoint(${c.kind})`);

    for (const frameName of ['approach', 'clash', 'aftermath']) {
      for (const side of ['BLUE', 'RED']) {
        for (const role of ['Top', 'Jungle', 'Mid', 'ADC', 'Support']) {
          const p = r1[frameName][side][role];
          assertValidCoord(p, `${c.kind}.${frameName}.${side}.${role}`);
          assert.ok(p.x >= 0.04 && p.x <= 0.96 && p.y >= 0.04 && p.y <= 0.96);
        }
      }
    }
    assert.ok(Array.isArray(r1.fx) && r1.fx.length >= 1, `missing fx for ${c.kind}`);
    for (const fx of r1.fx) {
      assertValidCoord(fx, `${c.kind}.fx.${fx.kind}`);
    }
    if (c.kind === 'FINAL') {
      assert.ok(r1.fx.some((f) => f.kind === 'NEXUS'), 'FINAL with progress 6 must include NEXUS fx');
    }
  }
});
