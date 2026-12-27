import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  getTalentPassports,
  getTalentSeasonStats,
  getTalentTeamsForSeason,
  S6_TALENT_TEAMS,
  S7_TALENT_TEAMS,
  S8_TALENT_TEAMS,
  S9_POST_S8_ACTIVITIES,
  S9_TALENT_MEMBERS,
  S9_TALENT_REGIONS,
  S9_TALENT_TEAMS,
  TALENT_PASSPORTS,
} from '../engine/talent_pool/index.js';
import { TalentMarketTab } from '../ui/tab_talent_market.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

test('S9 聚合导出（60 队 / 416 条记录 / 136 条原始 postS8Activities）与四季连续 TALENT_PASSPORTS 校验', () => {
  assert.deepEqual(Object.keys(S9_TALENT_REGIONS), ['LPL', 'LCK', 'EU', 'NA', 'WILDCARD']);
  assert.equal(S9_TALENT_TEAMS.length, 60);
  assert.equal(S9_TALENT_MEMBERS.length, 416);

  const rawPostS8Count = Object.values(S9_TALENT_REGIONS).reduce(
    (sum, pack) => sum + Object.keys(pack?.postS8Activities || {}).length,
    0,
  );
  assert.equal(rawPostS8Count, 136);
  assert.ok(Object.keys(S9_POST_S8_ACTIVITIES).length >= 120);

  const idSet = new Set();
  const keySet = new Set();
  for (const p of TALENT_PASSPORTS) {
    assert.match(p.passportId, /^P-\d{4}$/, `passportId 格式非法: ${p.passportId}`);
    assert.ok(!idSet.has(p.passportId), `重复 passportId: ${p.passportId}`);
    assert.ok(!keySet.has(p.canonicalKey), `重复 canonicalKey: ${p.canonicalKey}`);
    idSet.add(p.passportId);
    keySet.add(p.canonicalKey);
    assert.ok(p.views?.S6 && p.views?.S7 && p.views?.S8 && p.views?.S9, `${p.ign} 缺少 S6–S9 视图`);
    assert.equal(p.trajectory.length, 4, `${p.ign} 轨迹应包含 S6/S7/S8/S9 四步`);
    assert.deepEqual(
      p.trajectory.map((t) => t.season),
      ['S6', 'S7', 'S8', 'S9'],
    );
  }

  const s6Stats = getTalentSeasonStats('S6');
  const s7Stats = getTalentSeasonStats('S7');
  const s8Stats = getTalentSeasonStats('S8');
  const s9Stats = getTalentSeasonStats('S9');
  assert.equal(s6Stats.totalPassports, TALENT_PASSPORTS.length);
  assert.equal(s7Stats.totalPassports, TALENT_PASSPORTS.length);
  assert.equal(s8Stats.totalPassports, TALENT_PASSPORTS.length);
  assert.equal(s9Stats.totalPassports, TALENT_PASSPORTS.length);
  assert.equal(s6Stats.totalTeams, S6_TALENT_TEAMS.length);
  assert.equal(s7Stats.totalTeams, S7_TALENT_TEAMS.length);
  assert.equal(s8Stats.totalTeams, S8_TALENT_TEAMS.length);
  assert.equal(s9Stats.totalTeams, S9_TALENT_TEAMS.length);
  assert.ok(s9Stats.inactiveCount > 0);
  assert.ok(s9Stats.transfersCount > 0);
  assert.equal(getTalentTeamsForSeason('S9').length, 60);
  assert.equal(getTalentPassports({ seasonView: 'S9', showStarters: true }).length, TALENT_PASSPORTS.length);
});

test('S6 → S7 → S8 → S9 四段履历轨迹与重磅转会追踪', () => {
  const s6All = getTalentPassports({ seasonView: 'S6', showStarters: true });
  const s7All = getTalentPassports({ seasonView: 'S7', showStarters: true });
  const s8All = getTalentPassports({ seasonView: 'S8', showStarters: true });
  const s9All = getTalentPassports({ seasonView: 'S9', showStarters: true });

  for (const [ign, t6, t7, t8, t9] of [
    ['Caps', null, 'FNC', 'FNC', 'G2'],
    ['CoreJJ', 'SSG', 'SSG', 'GEN', 'TL'],
    ['Karsa', 'FW', 'FW', 'RNG', 'RNG'],
    ['Clid', null, 'JDG', 'JDG', 'SKT'],
    ['Maple', 'FW', 'FW', 'FW', 'SN'],
  ]) {
    const key = ign.toLowerCase();
    const p6 = s6All.find((p) => p.canonicalKey === key);
    const p7 = s7All.find((p) => p.canonicalKey === key);
    const p8 = s8All.find((p) => p.canonicalKey === key);
    const p9 = s9All.find((p) => p.canonicalKey === key);
    assert.ok(p6 && p7 && p8 && p9, `缺少 ${ign} 四季档案`);
    assert.equal(p6.passportId, p9.passportId);
    if (t6) assert.equal(p6.teamTag, t6);
    assert.equal(p7.teamTag, t7);
    assert.equal(p8.teamTag, t8);
    assert.equal(p9.teamTag, t9);
    assert.match(p9.trajectory[3].label, new RegExp(t9));
  }
});

test('S9 首次出道新秀在 S6/S7/S8 均显示为 AMATEUR 素人态，S9 自动转为 ACTIVE', () => {
  const s9Rookies = [
    ['Nuguri', 'DWG'],
    ['Canyon', 'DWG'],
    ['ShowMaker', 'DWG'],
    ['BeryL', 'DWG'],
    ['369', 'TES'],
    ['Jiejie', 'EDG'],
    ['Kanavi', 'JDG'],
    ['Nemesis', 'FNC'],
    ['Selfmade', 'SK'],
    ['Humanoid', 'SPY'],
    ['Larssen', 'RGE'],
  ];

  const s6Def = getTalentPassports({ seasonView: 'S6', showStarters: false });
  const s7Def = getTalentPassports({ seasonView: 'S7', showStarters: false });
  const s8Def = getTalentPassports({ seasonView: 'S8', showStarters: false });
  const s9All = getTalentPassports({ seasonView: 'S9', showStarters: true });

  for (const [ign, expectedTeam] of s9Rookies) {
    const key = ign.toLowerCase();
    const p6 = s6Def.find((p) => p.canonicalKey === key);
    const p7 = s7Def.find((p) => p.canonicalKey === key);
    const p8 = s8Def.find((p) => p.canonicalKey === key);
    const p9 = s9All.find((p) => p.canonicalKey === key);
    assert.ok(p6 && p7 && p8 && p9, `缺少 S9 新秀 ${ign} 四季档案`);
    assert.equal(p6.passportId, p9.passportId);
    assert.equal(p6.state, 'AMATEUR');
    assert.equal(p7.state, 'AMATEUR');
    assert.equal(p8.state, 'AMATEUR');
    assert.equal(p6.debutSeason, 'S9');
    assert.equal(p8.debutTeamTag, expectedTeam);
    assert.ok(p8.activityNote.trim().length > 0);
    assert.equal(p9.state, 'ACTIVE');
    assert.equal(p9.teamTag, expectedTeam);
  }
});

test('S9 改名老将共用唯一身份证（Langx / Duan / Patrik / Exile / Pepper）', () => {
  const checks = [
    { key: 'xiaoal', s7: 'SNG', s8: 'SNG', s9: 'RNG' },
    { key: 'caveman', s6: 'VG', s7: 'VG', s8: 'VG', s9: 'LNG' },
    { key: 'sheriff', s8: 'H2K', s9: 'OG' },
    { key: 'exileh', s6: 'UOL', s7: 'UOL', s8: 'UOL', s9: 'XL' },
    { key: 'pepper', s8State: 'ACTIVE', s9: 'V5' },
  ];

  for (const c of checks) {
    const matches = TALENT_PASSPORTS.filter((p) => p.canonicalKey === c.key);
    assert.equal(matches.length, 1, `canonicalKey ${c.key} 应唯一`);
    const p = matches[0];
    if (c.s6) assert.equal(p.views.S6.teamTag, c.s6);
    if (c.s7) assert.equal(p.views.S7.teamTag, c.s7);
    if (c.s8) assert.equal(p.views.S8.teamTag, c.s8);
    if (c.s8State) assert.equal(p.views.S8.state, c.s8State);
    assert.equal(p.views.S9.state, 'ACTIVE');
    assert.equal(p.views.S9.teamTag, c.s9);
  }
});

test('S9 视角下退役/离场老将永久留存（Mlxg / Ambition / BeBe / NaMei）', () => {
  const s9Default = getTalentPassports({ seasonView: 'S9', showStarters: false });
  const s9Inactive = getTalentPassports({ seasonView: 'S9', status: 'INACTIVE', showStarters: false });

  for (const ign of ['Mlxg', 'Ambition', 'BeBe', 'NaMei']) {
    const key = ign.toLowerCase();
    const pDef = s9Default.find((p) => p.canonicalKey === key);
    const pInact = s9Inactive.find((p) => p.canonicalKey === key);
    assert.ok(pDef && pInact, `S9 默认与离场筛选应永久保留 ${ign}`);
    assert.equal(pInact.state, 'INACTIVE');
    assert.ok(pInact.lastTeamTag);
    assert.ok(pInact.activityNote.trim().length > 0);
  }
});

test('TalentMarketTab 在 S9 视角渲染、日期自动同步与 dev_server 白名单校验', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const market = new TalentMarketTab();

  const s6Html = market.render({ presets, allPresets: presets, saved: { currentDate: '2016-07-01', teamOverrides: {} } });
  assert.doesNotMatch(s6Html, /data-talent-season="/);
  assert.match(s6Html, /data-talent-season-view="S6"/);
  assert.match(s6Html, /素人 · S9出道→DWG/);

  const s9Html = market.render({ presets, allPresets: presets, saved: { currentDate: '2019-08-01', teamOverrides: {} } });
  assert.equal(market.seasonView, 'S9');
  assert.match(s9Html, /data-talent-season-view="S9"/);
  assert.match(s9Html, /2019 当时在干什么/);
  assert.match(s9Html, /<strong class="mc-talent-ign">Mlxg<\/strong>/);
  assert.doesNotMatch(s9Html, /<strong class="mc-talent-ign">Faker<\/strong>/);
  assert.doesNotMatch(s9Html, /\bonerror\s*=/i);

  const serverSource = fs.readFileSync(path.join(ROOT, 'dev_server.mjs'), 'utf8');
  for (const name of [
    's09_lpl_a.js', 's09_lpl_b.js',
    's09_lck_a.js', 's09_lck_b.js',
    's09_eu_a.js', 's09_eu_b.js',
    's09_na_a.js', 's09_na_b.js',
    's09_wildcard_a.js', 's09_wildcard_b.js',
  ]) {
    assert.ok(serverSource.includes(`'/engine/talent_pool/${name}'`), `dev_server.mjs 缺少 ${name}`);
  }
});
