import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { getSignaturePoolCap } from '../engine/stage_team_profile.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

const VALID_ROLES = new Set(['Top', 'Jungle', 'Mid', 'ADC', 'Support']);
const ALIAS = {
  clearlove7: 'clearlove',
  zet: 'cry',
  aodi: 'audi',
  duan: 'caveman',
  langx: 'xiaoal',
  y1han: 'pepper',
  genthix: 'arce',
  patrik: 'sheriff',
  exile: 'exileh',
  kold: 'trashy',
  promisq: 'sprattel',
  mowgli: 'sylph',
  lava: 'taehoon',
  natural: 'ale',
};
const canon = (ign) => {
  const k = String(ign || '').trim().toLowerCase();
  return ALIAS[k] || k;
};

test('worldbook_presets.json 中 S7/S8/S9 预设均已合入真实替补席且零重名、零非法英雄 ID', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const champsRaw = loadJson('data/champions.json');
  const champList = Array.isArray(champsRaw) ? champsRaw : Object.values(champsRaw);
  const validChamps = new Set(champList.flatMap((c) => [c.id, c.name, c.key].filter(Boolean)));

  assert.equal(presets.length, 227);

  const counts = {
    S7: { total: 0, withBench: 0, players: 0 },
    S8: { total: 0, withBench: 0, players: 0 },
    S9: { total: 0, withBench: 0, players: 0 },
  };

  for (const preset of presets) {
    if (!counts[preset.season]) continue;
    counts[preset.season].total += 1;
    const bench = Array.isArray(preset.bench) ? preset.bench : [];
    if (!bench.length) continue;

    counts[preset.season].withBench += 1;
    counts[preset.season].players += bench.length;

    const starters = new Set(
      Object.values(preset.players || {}).map((p) => canon(p?.ign)),
    );
    const seen = new Set();

    for (const b of bench) {
      assert.ok(b.ign && String(b.ign).trim(), `${preset.preset_id} 存在空 IGN 替补`);
      const ck = canon(b.ign);
      assert.ok(!starters.has(ck), `${preset.preset_id} 替补 ${b.ign} 与首发重名`);
      assert.ok(!seen.has(ck), `${preset.preset_id} 替补 ${b.ign} 重复`);
      seen.add(ck);
      assert.ok(VALID_ROLES.has(b.role), `${preset.preset_id}/${b.ign} 位置非法: ${b.role}`);
      assert.ok(Number.isFinite(b.ovr) && b.ovr >= 60 && b.ovr <= 99, `${preset.preset_id}/${b.ign} OVR 非法: ${b.ovr}`);
      const minSigs = Math.min(2, getSignaturePoolCap(b.ovr));
      assert.ok(Array.isArray(b.signatures) && b.signatures.length >= minSigs, `${preset.preset_id}/${b.ign} 招牌英雄不足`);
      for (const sig of b.signatures) {
        assert.ok(validChamps.has(sig), `${preset.preset_id}/${b.ign} 非法英雄 ID: ${sig}`);
      }
    }
  }

  assert.equal(counts.S7.withBench, 49);
  assert.equal(counts.S7.players, 113);
  assert.equal(counts.S8.withBench, 54);
  assert.equal(counts.S8.players, 122);
  assert.equal(counts.S9.withBench, 59);
  assert.equal(counts.S9.players, 130);

  // 关键代表队抽查
  const byId = new Map(presets.map((p) => [p.preset_id, p]));
  assert.ok(byId.get('S7_SKT').bench.some((b) => b.ign === 'Blank'));
  assert.ok(byId.get('S7_JDG').bench.some((b) => b.ign === 'Clid'));
  assert.ok(byId.get('S8_RNG').bench.some((b) => b.ign === 'Mlxg'));
  assert.ok(byId.get('S8_IG').bench.some((b) => b.ign === 'Duke'));
  assert.ok(byId.get('S9_FPX').bench.some((b) => b.ign === 'Xinyi'));
  assert.ok(byId.get('S9_G2').bench.some((b) => b.ign === 'Promisq'));
  assert.ok(byId.get('S9_GRF').bench.some((b) => b.ign === 'Doran'));
  assert.ok(byId.get('S9_SKT').bench.some((b) => b.ign === 'Mata'));
});
