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

test('S8 全部 61 支预设 × 165 赛段包：精确匹配 OVR 档位、零重复、100% 当期 AVAILABLE', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const champs = loadJson('data/champions.json');
  const meta = loadJson('data/timeline_meta.json');
  const s8Stages = (meta.stages || meta).filter((s) => s.season === 'S8');
  const allS8Ids = s8Stages.map((s) => s.id);
  const poolByStage = new Map(s8Stages.map((s) => [s.id, buildStageChampionPool(champs, s)]));

  const s8Presets = presets.filter((p) => p.season === 'S8');
  assert.equal(s8Presets.length, 61);

  let stagePacks = 0;
  let playerStagePools = 0;
  let heroSlots = 0;

  for (const p of s8Presets) {
    assert.ok(p.stage_signatures && typeof p.stage_signatures === 'object', `${p.preset_id} 缺少 stage_signatures`);
    const expectedStages = Array.isArray(p.stage_ids) && p.stage_ids.length ? p.stage_ids : allS8Ids;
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

  assert.equal(stagePacks, 165);
  assert.equal(playerStagePools, 1184);
  assert.equal(heroSlots, 5361);
});

test('S8 经典跨版本英雄池切换与名场面绝活校验（8.4 无卡莎 / 8.19 iG & G2 & AFS & DFM）', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const byId = new Map(presets.map((p) => [p.preset_id, p]));

  // 8.4 春常规无 Kaisa，8.6/8.8 起 Kaisa 解禁
  const rngSpring = applyStageSignaturesToTeam(byId.get('S8_RNG_SPRING'), 'S8_SPRING_REG');
  const rngMsi = applyStageSignaturesToTeam(byId.get('S8_RNG_SPRING'), 'S8_MSI');
  assert.ok(!rngSpring.players.ADC.signatures.includes('Kaisa'));
  assert.equal(rngMsi.players.ADC.signatures[0], 'Kaisa');
  assert.equal(rngMsi.players.ADC.signatures.length, 7);

  // iG 世界赛：TheShy 99→7 (Aatrox/Jayce/Irelia/Fiora/Akali)、Rookie 98→7 (Leblanc/Lissandra/...)
  const igWorlds = resolveEffectiveTeam(byId.get('S8_IG'), {}, 'S8_WORLDS');
  assert.equal(igWorlds.players.Top.signatures.length, 7);
  assert.equal(igWorlds.players.Top.signatures[0], 'Aatrox');
  assert.ok(igWorlds.players.Mid.signatures.includes('Leblanc'));
  assert.ok(igWorlds.players.Mid.signatures.includes('Akali'));

  // G2 Hjarnan 大头下路、DFM Ceros 大头中单、AFS Kiin 上单维克托、RW Doinb 克烈中单、C9 Licorice 赫卡林
  const g2Worlds = applyStageSignaturesToTeam(byId.get('S8_G2'), 'S8_WORLDS');
  assert.equal(g2Worlds.players.ADC.signatures[0], 'Heimerdinger');
  assert.equal(g2Worlds.players.Mid.signatures[0], 'Leblanc');

  const dfmWorlds = applyStageSignaturesToTeam(byId.get('S8_DFM'), 'S8_WORLDS');
  assert.equal(dfmWorlds.players.Mid.signatures[0], 'Heimerdinger');

  const afsWorlds = applyStageSignaturesToTeam(byId.get('S8_AFS'), 'S8_WORLDS');
  assert.equal(afsWorlds.players.Top.signatures[0], 'Viktor');

  const rwSummer = applyStageSignaturesToTeam(byId.get('S8_RW_SUMMER'), 'S8_SUMMER_PO');
  assert.equal(rwSummer.players.Mid.signatures[0], 'Kled');

  const c9Worlds = applyStageSignaturesToTeam(byId.get('S8_C9'), 'S8_WORLDS');
  assert.ok(c9Worlds.players.Top.signatures.includes('Hecarim'));
});
