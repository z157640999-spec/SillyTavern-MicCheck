import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { resolveEffectiveTeam } from '../engine/roster_manager.js';
import { AppShell } from '../ui/app_shell.js';
import { applyStageSignaturesToTeam, getSignaturePoolCap } from '../engine/stage_team_profile.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

test('getSignaturePoolCap 精确对齐 95+=7、每低 5 分减 1、保底 1', () => {
  const cases = [
    [99, 7], [95, 7],
    [94, 6], [90, 6],
    [89, 5], [85, 5],
    [84, 4], [80, 4],
    [79, 3], [75, 3],
    [74, 2], [70, 2],
    [69, 1], [60, 1],
  ];
  for (const [ovr, expected] of cases) {
    assert.equal(getSignaturePoolCap(ovr), expected, `OVR ${ovr} 应为 ${expected}`);
  }
});

test('S6 全部 51 支预设 × 167 赛段包：精确匹配 OVR 档位、零重复、100% 当期 AVAILABLE', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const champs = loadJson('data/champions.json');
  const meta = loadJson('data/timeline_meta.json');
  const s6Stages = (meta.stages || meta).filter((s) => s.season === 'S6');
  const allS6Ids = s6Stages.map((s) => s.id);
  const poolByStage = new Map(s6Stages.map((s) => [s.id, buildStageChampionPool(champs, s)]));

  const s6Presets = presets.filter((p) => p.season === 'S6');
  assert.equal(s6Presets.length, 51);

  let stagePacks = 0;
  let playerStagePools = 0;
  let heroSlots = 0;

  for (const p of s6Presets) {
    assert.ok(p.stage_signatures && typeof p.stage_signatures === 'object', `${p.preset_id} 缺少 stage_signatures`);
    const expectedStages = Array.isArray(p.stage_ids) && p.stage_ids.length ? p.stage_ids : allS6Ids;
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

  assert.equal(stagePacks, 167);
  assert.equal(playerStagePools, 1250);
  assert.equal(heroSlots, 5161);
});

test('S6 经典跨版本英雄池切换与手动覆写保护校验', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const byId = new Map(presets.map((p) => [p.preset_id, p]));

  const sktSpring = applyStageSignaturesToTeam(byId.get('S6_SKT'), 'S6_SPRING_REG');
  const sktWorlds = applyStageSignaturesToTeam(byId.get('S6_SKT'), 'S6_WORLDS');
  assert.equal(sktSpring.players.Mid.signatures.length, 7);
  assert.equal(sktWorlds.players.Mid.signatures.length, 7);
  assert.ok(!sktSpring.players.Mid.signatures.includes('AurelionSol'));
  assert.ok(!sktSpring.players.Mid.signatures.includes('Taliyah'));
  assert.ok(sktWorlds.players.Mid.signatures.includes('Syndra'));
  assert.ok(sktWorlds.players.Mid.signatures.includes('AurelionSol'));

  // ROX GorillA 世界赛女枪辅助首位、CLG Huhi 世界赛龙王首位、ANX Likkrit 火男辅助
  const roxWorlds = applyStageSignaturesToTeam(byId.get('S6_ROX'), 'S6_WORLDS');
  assert.equal(roxWorlds.players.Support.signatures[0], 'MissFortune');
  assert.equal(roxWorlds.players.Top.signatures.length, 7);
  assert.equal(roxWorlds.players.Support.signatures.length, 7);

  const clgWorlds = applyStageSignaturesToTeam(byId.get('S6_CLG'), 'S6_WORLDS');
  assert.equal(clgWorlds.players.Mid.signatures[0], 'AurelionSol');

  const anxWorlds = applyStageSignaturesToTeam(byId.get('S6_ANX'), 'S6_WORLDS');
  assert.ok(anxWorlds.players.Support.signatures.includes('Brand'));

  // resolveEffectiveTeam：无覆写时应用赛段精修，有手动覆写时尊重玩家自定义
  const resolved = resolveEffectiveTeam(byId.get('S6_SKT'), {}, 'S6_MSI');
  assert.deepEqual(resolved.players.Mid.signatures, byId.get('S6_SKT').stage_signatures.S6_MSI.players.Mid);

  const customOverride = structuredClone(byId.get('S6_SKT'));
  customOverride.players.Mid.signatures = ['Ahri', 'Zed'];
  const kept = resolveEffectiveTeam(byId.get('S6_SKT'), { S6_SKT: customOverride }, 'S6_MSI');
  assert.deepEqual(kept.players.Mid.signatures, ['Ahri', 'Zed']);
});

test('设置页选队、换日和舞台启动统一按当前赛段解析招牌英雄池', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const timeline = loadJson('data/timeline_meta.json');
  const spring = timeline.find((stage) => stage.id === 'S6_SPRING_REG');
  const worlds = timeline.find((stage) => stage.id === 'S6_WORLDS');
  const blue = presets.find((preset) => preset.preset_id === 'S6_SKT');
  const red = presets.find((preset) => preset.preset_id === 'S6_ROX');
  const shell = Object.assign(Object.create(AppShell.prototype), {
    presets,
    selection: { stage: spring, currentDate: '2016-03-10' },
    config: {
      teamOverrides: {}, blueTeam: null, redTeam: null,
      controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
      povConfig: { enabled: true, side: 'BLUE' },
    },
    isSeriesInProgress: () => false,
    seatDateIssues: () => [],
    persist: () => {},
    render: () => {},
    notify: () => {},
  });

  shell.setTeam('BLUE', blue);
  shell.setTeam('RED', red);
  const expectedSpring = resolveEffectiveTeam(blue, {}, spring.id);
  assert.deepEqual(shell.config.blueTeam.players.Mid.signatures, expectedSpring.players.Mid.signatures);
  assert.deepEqual(shell.config.blueTeam.players.Mid.signatures.slice(0, 3), ['Lulu', 'Ryze', 'Corki']);

  shell.selection = { stage: worlds, currentDate: '2016-10-21' };
  shell.config.blueTeam = structuredClone(blue);
  shell.syncSeatProfilesToStage();
  const expectedWorlds = resolveEffectiveTeam(blue, {}, worlds.id);
  assert.deepEqual(shell.config.blueTeam.players.Mid.signatures, expectedWorlds.players.Mid.signatures);
  assert.ok(shell.config.blueTeam.players.Mid.signatures.includes('Syndra'));
});
