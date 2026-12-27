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

test('S7 全部 52 支预设 × 159 赛段包：精确匹配 OVR 档位、零重复、100% 当期 AVAILABLE', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const champs = loadJson('data/champions.json');
  const meta = loadJson('data/timeline_meta.json');
  const s7Stages = (meta.stages || meta).filter((s) => s.season === 'S7');
  const allS7Ids = s7Stages.map((s) => s.id);
  const poolByStage = new Map(s7Stages.map((s) => [s.id, buildStageChampionPool(champs, s)]));

  const s7Presets = presets.filter((p) => p.season === 'S7');
  assert.equal(s7Presets.length, 52);

  let stagePacks = 0;
  let playerStagePools = 0;
  let heroSlots = 0;

  for (const p of s7Presets) {
    assert.ok(p.stage_signatures && typeof p.stage_signatures === 'object', `${p.preset_id} 缺少 stage_signatures`);
    const expectedStages = Array.isArray(p.stage_ids) && p.stage_ids.length ? p.stage_ids : allS7Ids;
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

  assert.equal(stagePacks, 159);
  assert.equal(playerStagePools, 1142);
  assert.equal(heroSlots, 5077);
});

test('S7 经典版本禁用与名场面英雄池校验（MSI 禁霞洛 / 世界赛禁奥恩）', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const byId = new Map(presets.map((p) => [p.preset_id, p]));

  // SKT Faker 99→7：世界赛 Galio 领衔；MSI 无霞洛
  const sktMsi = applyStageSignaturesToTeam(byId.get('S7_SKT'), 'S7_MSI');
  const sktWorlds = applyStageSignaturesToTeam(byId.get('S7_SKT'), 'S7_WORLDS');
  assert.equal(sktMsi.players.Mid.signatures.length, 7);
  assert.ok(!sktMsi.players.ADC.signatures.includes('Xayah'));
  assert.ok(!sktMsi.players.Support.signatures.includes('Rakan'));
  assert.equal(sktWorlds.players.Mid.signatures[0], 'Galio');
  assert.equal(sktWorlds.players.Mid.signatures.length, 7);

  // SSG Crown 世界赛 Malzahar 首位、MSF IgNar 机器人&日女、GAM Levi 梦魇、AHQ Westdoor 小鱼人、GMB Diamondprox 旧寡妇
  const ssgWorlds = applyStageSignaturesToTeam(byId.get('S7_SSG'), 'S7_WORLDS');
  assert.equal(ssgWorlds.players.Mid.signatures[0], 'Malzahar');

  const msfWorlds = applyStageSignaturesToTeam(byId.get('S7_MSF'), 'S7_WORLDS');
  assert.ok(msfWorlds.players.Support.signatures.includes('Blitzcrank'));
  assert.ok(msfWorlds.players.Support.signatures.includes('Leona'));

  const gamWorlds = applyStageSignaturesToTeam(byId.get('S7_GAM'), 'S7_WORLDS');
  assert.ok(gamWorlds.players.Jungle.signatures.includes('Nocturne'));

  const ahqWorlds = applyStageSignaturesToTeam(byId.get('S7_AHQ'), 'S7_WORLDS');
  assert.ok(ahqWorlds.players.Mid.signatures.includes('Fizz'));

  const gmbWorlds = applyStageSignaturesToTeam(byId.get('S7_GMB'), 'S7_WORLDS');
  assert.ok(gmbWorlds.players.Jungle.signatures.includes('Evelynn'));

  // resolveEffectiveTeam 切换校验
  const rngWorlds = resolveEffectiveTeam(byId.get('S7_RNG'), {}, 'S7_WORLDS');
  assert.ok(rngWorlds.players.ADC.signatures.includes('Twitch'));
  assert.ok(rngWorlds.players.ADC.signatures.includes('Xayah'));
});
