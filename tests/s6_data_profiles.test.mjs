import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compilePowerProfiles, evaluatePlayerPower } from '../engine/match_sim/power_model.js';
import { patchToOrdinal } from '../engine/timeline_rules.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function loadJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
}

const profiles = loadJson('data/s6_power_profiles.json');
const itemsData = loadJson('data/items_s6_6_18.json');
const championsData = loadJson('data/champions.json');
const benchmarkData = loadJson('data/s6_worlds_benchmark.json');

const validItemIds = new Set(itemsData.items.map(i => String(i.id)));
const validChampIds = new Set(
  Array.isArray(championsData)
    ? championsData.map(c => c.id || c.champId)
    : Object.keys(championsData.data || championsData)
);

const ALLOWED_KEYSTONES = new Set([
  'warlords_bloodlust',
  'fervor_of_battle',
  'deathfire_touch',
  'stormraiders_surge',
  'thunderlords_decree',
  'windspeakers_blessing',
  'grasp_of_the_undying',
  'strength_of_the_ages',
  'bond_of_stone',
]);

test('s6_power_profiles covers 30 core champions, 6 per role', () => {
  assert.equal(Array.isArray(profiles), true);
  assert.equal(profiles.length, 30);

  const byRole = new Map();
  const seen = new Set();
  for (const p of profiles) {
    assert.equal(seen.has(`${p.champId}:${p.role}`), false, `duplicate ${p.champId}:${p.role}`);
    seen.add(`${p.champId}:${p.role}`);
    byRole.set(p.role, (byRole.get(p.role) || 0) + 1);
  }

  for (const role of ['Top', 'Jungle', 'Mid', 'ADC', 'Support']) {
    assert.equal(byRole.get(role), 6, `role ${role} should have 6 profiles`);
  }

  // Ensure benchmark data has matching role keys
  for (const role of ['Top', 'Jungle', 'Mid', 'ADC', 'Support']) {
    assert.ok(benchmarkData.roles[role], `benchmark missing role ${role}`);
  }
});

test('compilePowerProfiles compiles all 30 profiles with zero errors and no overlaps', () => {
  const patch = patchToOrdinal('6.18');
  const lookup = compilePowerProfiles(profiles, patch);
  assert.equal(typeof lookup, 'function');

  for (const p of profiles) {
    const found = lookup(p.champId, p.role);
    assert.ok(found, `profile not found for ${p.champId}:${p.role}`);
    assert.equal(found.champId, p.champId);
  }
});

test('all coreItems, champIds, and keystoneIds are valid S6 entities', () => {
  for (const p of profiles) {
    assert.equal(validChampIds.has(p.champId), true, `invalid champId: ${p.champId}`);
    for (const e of p.effects) {
      if (e.when?.coreItems) {
        for (const itemId of e.when.coreItems) {
          assert.equal(validItemIds.has(itemId), true, `invalid itemId ${itemId} in ${e.id}`);
        }
      }
      if (e.when?.keystoneId) {
        assert.equal(ALLOWED_KEYSTONES.has(e.when.keystoneId), true, `invalid keystoneId ${e.when.keystoneId} in ${e.id}`);
      }
    }
  }
});

test('evaluatePlayerPower triggers expected coreItem effects and skips on empty items', () => {
  const lookup = compilePowerProfiles(profiles, patchToOrdinal('6.18'));

  const cases = [
    { champId: 'Viktor', role: 'Mid', coreItems: ['3198', '3116'], expectedId: 'viktor_perfect_hex_core' },
    { champId: 'Ezreal', role: 'ADC', coreItems: ['3042', '3025'], expectedId: 'ezreal_muramana_ibg' },
    { champId: 'Jhin', role: 'ADC', coreItems: ['3142', '3147'], expectedId: 'jhin_youmuu_duskblade' },
  ];

  for (const c of cases) {
    const profile = lookup(c.champId, c.role);
    const p = { level: 13, gold: 10000, study: 2000 };

    const withItems = evaluatePlayerPower(profile, p, { spentGold: 8500, coreItems: c.coreItems }, 'TEAMFIGHT');
    assert.ok(withItems.delta > 0, `${c.champId} expected positive delta with coreItems`);
    assert.ok(withItems.applied.includes(c.expectedId), `${c.champId} expected ${c.expectedId} in applied`);

    const withoutItems = evaluatePlayerPower(profile, p, { spentGold: 8500, coreItems: [] }, 'TEAMFIGHT');
    assert.equal(withoutItems.applied.includes(c.expectedId), false, `${c.champId} should not trigger ${c.expectedId} without items`);
  }
});
