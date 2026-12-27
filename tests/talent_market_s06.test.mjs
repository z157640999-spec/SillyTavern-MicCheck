import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { ROLES } from '../engine/bp_board_state.js';
import {
  getS6TalentStats,
  queryS6TalentMembers,
  queryS6TalentTeams,
  S6_TALENT_MEMBERS,
  S6_TALENT_REGIONS,
  S6_TALENT_TEAMS,
} from '../engine/talent_pool/index.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { TeamsTab } from '../ui/tab_lpl_teams.js';
import { TalentMarketTab } from '../ui/tab_talent_market.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

const VALID_ROLES = new Set(ROLES);
const VALID_STATUSES = new Set(['STARTER', 'SUB', 'ROTATION', 'SPRING_ONLY', 'SUMMER_ONLY']);
const TIME_TRAVEL_RE = /\b(201[7-9]|202\d|S[7-9]|S1[0-6])\b/i;

test('S6 人才市场聚合引擎：5 大赛区全量导入（73 队 / 503 条记录）与数据完整性校验', () => {
  assert.deepEqual(Object.keys(S6_TALENT_REGIONS), ['LPL', 'LCK', 'EU', 'NA', 'WILDCARD']);
  assert.equal(S6_TALENT_TEAMS.length, 73);
  assert.equal(S6_TALENT_MEMBERS.length, 503);

  const stats = getS6TalentStats();
  assert.equal(stats.totalTeams, 73);
  assert.equal(stats.totalPlayers, 503);
  assert.ok(stats.uniqueIgns > 0 && stats.uniqueIgns <= 503);
  assert.ok(stats.startersCount > 0);
  assert.ok(stats.subsCount > 0);

  assert.equal(stats.byRegion.LPL.teamsCount, 16);
  assert.equal(stats.byRegion.LPL.playersCount, 123);
  assert.equal(stats.byRegion.LCK.teamsCount, 12);
  assert.equal(stats.byRegion.LCK.playersCount, 90);
  assert.equal(stats.byRegion.EU.teamsCount, 11);
  assert.equal(stats.byRegion.EU.playersCount, 88);
  assert.equal(stats.byRegion.NA.teamsCount, 13);
  assert.equal(stats.byRegion.NA.playersCount, 88);
  assert.equal(stats.byRegion.WILDCARD.teamsCount, 21);
  assert.equal(stats.byRegion.WILDCARD.playersCount, 114);

  const uidSet = new Set();
  for (const team of S6_TALENT_TEAMS) {
    assert.ok(team.region, `战队 ${team.teamTag} 缺少 region`);
    assert.ok(team.regionLabel, `战队 ${team.teamTag} 缺少 regionLabel`);
    assert.ok(team.teamTag && team.teamName, '战队缺少 teamTag 或 teamName');
    assert.doesNotMatch(
      String(team.lineageNote || ''),
      TIME_TRAVEL_RE,
      `战队 ${team.teamTag} lineageNote 疑似包含 S7+ 穿越信息: ${team.lineageNote}`,
    );
  }

  for (const m of S6_TALENT_MEMBERS) {
    assert.ok(m.uid && !uidSet.has(m.uid), `成员 uid 缺失或重复: ${m.uid}`);
    uidSet.add(m.uid);
    assert.ok(m.ign, `成员缺少 ign: ${m.uid}`);
    assert.ok(VALID_ROLES.has(m.role), `成员 ${m.ign} 存在非法位置: ${m.role}`);
    assert.ok(VALID_STATUSES.has(m.status), `成员 ${m.ign} 存在非法状态: ${m.status}`);
    assert.ok(
      typeof m.ovrEstimate === 'number' && Number.isFinite(m.ovrEstimate) && m.ovrEstimate >= 55 && m.ovrEstimate <= 99,
      `成员 ${m.ign} 存在非法 ovrEstimate: ${m.ovrEstimate}`,
    );
    assert.ok(m.teamTag && m.teamName && m.region && m.subRegion, `成员 ${m.ign} 缺少战队/赛区附加字段`);
    assert.doesNotMatch(
      String(m.note || ''),
      TIME_TRAVEL_RE,
      `成员 ${m.ign} (${m.teamTag}) note 疑似包含 S7+ 穿越信息: ${m.note}`,
    );
  }
});

test('queryS6TalentTeams 与 queryS6TalentMembers 多维度筛选正确', () => {
  const lplTeams = queryS6TalentTeams({ region: 'LPL' });
  assert.equal(lplTeams.length, 16);

  const lmsTeams = queryS6TalentTeams({ region: 'WILDCARD', subRegion: 'LMS' });
  assert.ok(lmsTeams.length >= 6);
  assert.ok(lmsTeams.every((t) => t.region === 'WILDCARD' && t.subRegion === 'LMS'));

  const summerTeams = queryS6TalentTeams({ region: 'WILDCARD', subRegion: 'LMS', split: 'SUMMER' });
  assert.ok(summerTeams.some((t) => t.teamTag === 'JT'));
  assert.ok(!summerTeams.some((t) => t.teamTag === 'TPA'));

  const searchTeams = queryS6TalentTeams({ search: 'Faker' });
  assert.ok(searchTeams.some((t) => t.teamTag === 'SKT'));

  const fakerList = queryS6TalentMembers({ region: 'LCK', teamTag: 'SKT', role: 'Mid', status: 'STARTER', search: 'Faker' });
  assert.equal(fakerList.length, 1);
  assert.equal(fakerList[0].ign, 'Faker');

  const summerOnlyLpl = queryS6TalentMembers({ region: 'LPL', status: 'SUMMER_ONLY', split: 'SUMMER' });
  assert.ok(summerOnlyLpl.length > 0);
  assert.ok(summerOnlyLpl.every((m) => m.region === 'LPL' && m.status === 'SUMMER_ONLY' && m.splits.includes('SUMMER')));

  const sigMatch = queryS6TalentMembers({ region: 'WILDCARD', subRegion: 'LMS', search: 'AurelionSol' });
  assert.ok(sigMatch.some((m) => m.ign === 'Maple' && m.teamTag === 'FW'));
});

test('TeamsTab 渲染第 3 个子页「人才市场」，切换后正常渲染各大赛区卡片并完成 XSS 转义', () => {
  const timelineStages = loadJson('data/timeline_meta.json');
  const worldbookPresets = loadJson('data/worldbook_presets.json');
  const champions = loadJson('data/champions.json');
  const stage = timelineStages.find((s) => s.id === 'S6_SUMMER_REG') || timelineStages[0];

  const teamsTab = new TeamsTab();
  const baseOpts = {
    stage,
    stagePool: buildStageChampionPool(champions, stage),
    saved: { currentDate: '2016-07-01', showCrossEraPresets: false, teamOverrides: {}, blueTeam: null, redTeam: null, rosterLedger: [] },
    presets: worldbookPresets,
    allPresets: worldbookPresets,
    champions,
    casterPreferences: {},
  };

  const teamsHtml = teamsTab.render(baseOpts);
  assert.match(teamsHtml, /data-personnel-subtab="teams"/);
  assert.match(teamsHtml, /data-personnel-subtab="casters"/);
  assert.match(teamsHtml, /data-personnel-subtab="talent"/);
  assert.match(teamsHtml, /人才市场/);

  teamsTab.subTab = 'talent';
  // 默认 showStarters === false：隐藏现役首发（Clearlove / Faker），保留替补与轮换
  assert.equal(teamsTab.talentTab.showStarters, false);
  const defaultTalentHtml = teamsTab.render(baseOpts);
  assert.match(defaultTalentHtml, /mc-talent-workspace/);
  assert.match(defaultTalentHtml, /data-talent-show-starters/);
  assert.match(defaultTalentHtml, /data-talent-open-team=/);
  assert.match(defaultTalentHtml, /data-talent-toggle-sign=/);
  assert.doesNotMatch(defaultTalentHtml, /<strong class="mc-talent-ign">Clearlove<\/strong>/);
  assert.doesNotMatch(defaultTalentHtml, /<strong class="mc-talent-ign">Faker<\/strong>/);
  assert.match(defaultTalentHtml, /Fireloli/);
  assert.match(defaultTalentHtml, /Blank/);
  assert.match(defaultTalentHtml, /Scout/);
  assert.doesNotMatch(defaultTalentHtml, /\bonerror\s*=/i);

  // 勾选「显示现役首发选手」后，展示全部 503 条记录（含五大主要赛区现役首发）
  teamsTab.talentTab.showStarters = true;
  const talentHtml = teamsTab.render(baseOpts);
  assert.match(talentHtml, /mc-talent-workspace/);
  assert.match(talentHtml, /503 条记录/);
  assert.match(talentHtml, /Clearlove/); // LPL
  assert.match(talentHtml, /Faker/); // LCK
  assert.match(talentHtml, /Perkz/); // EU
  assert.match(talentHtml, /Bjergsen/); // NA
  assert.match(talentHtml, /Karsa/); // WILDCARD (LMS)
  assert.doesNotMatch(talentHtml, /\bonerror\s*=/i);

  // TeamsTab.openTeamPreset 切回 teams 子页并选中目标战队
  teamsTab.openTeamPreset('S6_RNG_SUMMER');
  assert.equal(teamsTab.subTab, 'teams');
  assert.equal(teamsTab.selected, 'S6_RNG_SUMMER');
  assert.equal(teamsTab.editSide, null);
  assert.equal(teamsTab.region, 'ALL');
  assert.equal(teamsTab.searchQuery, '');

  // 外卡细分子赛区渲染与 XSS 转义检查
  const market = new TalentMarketTab();
  market.region = 'WILDCARD';
  market.searchQuery = '<img src=x onerror="alert(1)">';
  const xssHtml = market.render();
  assert.match(xssHtml, /data-talent-subregion="LMS"/);
  assert.match(xssHtml, /data-talent-subregion="LCL"/);
  assert.doesNotMatch(xssHtml, /<img src=x/i);
  assert.doesNotMatch(xssHtml.replace(/="[^"]*"/g, '=""'), /\bonerror\s*=/i);
  assert.match(xssHtml, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
});

test('data/worldbook_presets.json 中 S6 预设已拥有真实 bench 替补且无首发重名、无非法英雄 ID', () => {
  const worldbookPresets = loadJson('data/worldbook_presets.json');
  const champions = loadJson('data/champions.json');
  const validChampIds = new Set(Object.keys(champions));
  const s6Presets = worldbookPresets.filter((p) => p.season === 'S6');
  assert.ok(s6Presets.length >= 51, `预期至少 51 份 S6 预设，实际为 ${s6Presets.length}`);

  let teamsWithBench = 0;
  let totalBenchPlayers = 0;
  for (const preset of s6Presets) {
    const starterIgns = new Set(
      ROLES.map((r) => String(preset.players?.[r]?.ign || '').trim().toLowerCase()).filter(Boolean),
    );
    const bench = Array.isArray(preset.bench) ? preset.bench : [];
    if (bench.length > 0) teamsWithBench += 1;
    for (const sub of bench) {
      totalBenchPlayers += 1;
      const ignLower = String(sub.ign || '').trim().toLowerCase();
      assert.ok(ignLower, `预设 ${preset.preset_id} 存在空替补 IGN`);
      assert.ok(!starterIgns.has(ignLower), `预设 ${preset.preset_id} 替补 ${sub.ign} 与首发重名`);
      assert.ok(VALID_ROLES.has(sub.role), `预设 ${preset.preset_id} 替补 ${sub.ign} 位置非法: ${sub.role}`);
      for (const sig of sub.signatures || []) {
        assert.ok(validChampIds.has(sig), `预设 ${preset.preset_id} 替补 ${sub.ign} 含非法英雄 ID: ${sig}`);
      }
    }
  }
  assert.ok(teamsWithBench > 0, 'S6 预设中应有包含真实替补席的战队');
  assert.ok(totalBenchPlayers > 0, 'S6 预设中应包含真实替补选手');
});
