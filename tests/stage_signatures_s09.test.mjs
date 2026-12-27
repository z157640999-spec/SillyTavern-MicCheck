import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { resolveEffectiveTeam } from '../engine/roster_manager.js';
import { applyStageSignaturesToTeam, getSignaturePoolCap } from '../engine/stage_team_profile.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

test('S9 全部 63 支预设 × 182 赛段包及 S6–S9 全库 227/227 大满贯校验', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const champs = loadJson('data/champions.json');
  const meta = loadJson('data/timeline_meta.json');
  const s9Stages = (meta.stages || meta).filter((s) => s.season === 'S9');
  const allS9Ids = s9Stages.map((s) => s.id);
  const poolByStage = new Map(s9Stages.map((s) => [s.id, buildStageChampionPool(champs, s)]));

  const s9Presets = presets.filter((p) => p.season === 'S9');
  assert.equal(s9Presets.length, 63);

  let stagePacks = 0;
  let playerStagePools = 0;
  let heroSlots = 0;

  for (const p of s9Presets) {
    assert.ok(p.stage_signatures && typeof p.stage_signatures === 'object', `${p.preset_id} 缺少 stage_signatures`);
    const expectedStages = Array.isArray(p.stage_ids) && p.stage_ids.length ? p.stage_ids : allS9Ids;
    for (const sid of expectedStages) {
      const entry = p.stage_signatures[sid];
      assert.ok(entry, `${p.preset_id} 缺少赛段 ${sid}`);
      const stagePool = poolByStage.get(sid);

      for (const [role, pl] of Object.entries(p.players || {})) {
        const sigs = entry.players?.[role];
        const cap = getSignaturePoolCap(pl.ovr);
        assert.equal(sigs?.length, cap, `${p.preset_id}/${sid}/${role}(${pl.ign}) 长度应为 ${cap}`);
        assert.equal(new Set(sigs).size, sigs.length, `${p.preset_id}/${sid}/${role} 存在重复英雄`);
        for (const cid of sigs) {
          assert.equal(stagePool.byId[cid]?.status, 'AVAILABLE', `${p.preset_id}/${sid}/${role} 含不可用英雄 ${cid}`);
        }
        playerStagePools += 1;
        heroSlots += sigs.length;
      }

      for (const b of (p.bench || [])) {
        const sigs = entry.bench?.[b.ign];
        const cap = getSignaturePoolCap(b.ovr);
        assert.equal(sigs?.length, cap, `${p.preset_id}/${sid}/bench/${b.ign} 长度应为 ${cap}`);
        assert.equal(new Set(sigs).size, sigs.length, `${p.preset_id}/${sid}/bench/${b.ign} 存在重复英雄`);
        for (const cid of sigs) {
          assert.equal(stagePool.byId[cid]?.status, 'AVAILABLE', `${p.preset_id}/${sid}/bench/${b.ign} 含不可用英雄 ${cid}`);
        }
        playerStagePools += 1;
        heroSlots += sigs.length;
      }

      stagePacks += 1;
    }
  }

  assert.equal(stagePacks, 182);
  assert.equal(playerStagePools, 1347);
  assert.equal(heroSlots, 6140);

  // 全库 227/227 预设大满贯统计断言
  assert.equal(presets.filter((p) => p.stage_signatures && Object.keys(p.stage_signatures).length > 0).length, 227);
  let grandPacks = 0;
  let grandPools = 0;
  let grandSlots = 0;
  for (const p of presets) {
    for (const entry of Object.values(p.stage_signatures)) {
      grandPacks += 1;
      for (const sigs of [...Object.values(entry.players || {}), ...Object.values(entry.bench || {})]) {
        grandPools += 1;
        grandSlots += sigs.length;
      }
    }
  }
  assert.equal(grandPacks, 673);
  assert.equal(grandPools, 4923);
  assert.equal(grandSlots, 21739);
});

test('S9 经典版本禁用与名场面绝活校验（9.13 禁奇亚娜 / 9.19 FPX & G2 & iG & DWG & FNC）', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const byId = new Map(presets.map((p) => [p.preset_id, p]));

  // FPX Doinb 9.19 泰坦中单首位、Tian 盲僧首位；9.13 禁用 Qiyana
  const fpxSummerReg = applyStageSignaturesToTeam(byId.get('S9_FPX'), 'S9_SUMMER_REG');
  const fpxWorlds = resolveEffectiveTeam(byId.get('S9_FPX'), {}, 'S9_WORLDS');
  assert.ok(!fpxSummerReg.players.Jungle.signatures.includes('Qiyana'));
  assert.equal(fpxWorlds.players.Mid.signatures[0], 'Nautilus');
  assert.equal(fpxWorlds.players.Jungle.signatures[0], 'LeeSin');
  assert.ok(fpxWorlds.players.Jungle.signatures.includes('Qiyana'));
  assert.equal(fpxWorlds.players.Mid.signatures.length, 7);
  assert.equal(fpxWorlds.players.Jungle.signatures.length, 7);

  // G2 Wunder & Caps Pyke、Perkz 下路 Syndra/Yasuo/Xayah/Kaisa；FNC Rekkles 盖伦+Hylissang 悠米
  const g2Worlds = applyStageSignaturesToTeam(byId.get('S9_G2'), 'S9_WORLDS');
  assert.equal(g2Worlds.players.Top.signatures[0], 'Pyke');
  assert.equal(g2Worlds.players.Mid.signatures[0], 'Pyke');
  assert.ok(g2Worlds.players.ADC.signatures.includes('Syndra'));
  assert.ok(g2Worlds.players.ADC.signatures.includes('Yasuo'));

  const fncWorlds = applyStageSignaturesToTeam(byId.get('S9_FNC'), 'S9_WORLDS');
  assert.ok(fncWorlds.players.ADC.signatures.includes('Garen'));
  assert.ok(fncWorlds.players.Support.signatures.includes('Yuumi'));

  // iG TheShy 天使/吸血鬼、DWG Nuguri 凯南、DFM Ceros 大头、FLA brTT 德莱文
  const igWorlds = applyStageSignaturesToTeam(byId.get('S9_IG'), 'S9_WORLDS');
  assert.equal(igWorlds.players.Top.signatures[0], 'Kayle');
  assert.ok(igWorlds.players.Top.signatures.includes('Vladimir'));

  const dwgWorlds = applyStageSignaturesToTeam(byId.get('S9_DWG'), 'S9_WORLDS');
  assert.equal(dwgWorlds.players.Top.signatures[0], 'Kennen');

  const dfmWorlds = applyStageSignaturesToTeam(byId.get('S9_DFM'), 'S9_WORLDS');
  assert.equal(dfmWorlds.players.Mid.signatures[0], 'Heimerdinger');

  const flaWorlds = applyStageSignaturesToTeam(byId.get('S9_FLA'), 'S9_WORLDS');
  assert.equal(flaWorlds.players.ADC.signatures[0], 'Draven');
});
