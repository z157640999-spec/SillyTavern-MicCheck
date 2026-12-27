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
  S8_POST_S7_ACTIVITIES,
  S8_TALENT_MEMBERS,
  S8_TALENT_REGIONS,
  S8_TALENT_TEAMS,
  TALENT_PASSPORTS,
} from '../engine/talent_pool/index.js';
import { TalentMarketTab } from '../ui/tab_talent_market.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

test('S8 聚合导出（62 队 / 377 条记录 / 139 条原始 postS7Activities）与三季连续 TALENT_PASSPORTS 校验', () => {
  assert.deepEqual(Object.keys(S8_TALENT_REGIONS), ['LPL', 'LCK', 'EU', 'NA', 'WILDCARD']);
  assert.equal(S8_TALENT_TEAMS.length, 62);
  assert.equal(S8_TALENT_MEMBERS.length, 377);

  // 5 个 B 组原始条目合计 139 条（MrRalleZ 与 Crash 各跨两赛区出现，去重键为 137）
  const rawPostS7Count = Object.values(S8_TALENT_REGIONS).reduce(
    (sum, pack) => sum + Object.keys(pack?.postS7Activities || {}).length,
    0,
  );
  assert.equal(rawPostS7Count, 139);
  assert.equal(Object.keys(S8_POST_S7_ACTIVITIES).length, 137);

  const idSet = new Set();
  const keySet = new Set();
  for (const p of TALENT_PASSPORTS) {
    assert.match(p.passportId, /^P-\d{4}$/, `passportId 格式非法: ${p.passportId}`);
    assert.ok(!idSet.has(p.passportId), `重复 passportId: ${p.passportId}`);
    assert.ok(!keySet.has(p.canonicalKey), `重复 canonicalKey: ${p.canonicalKey}`);
    idSet.add(p.passportId);
    keySet.add(p.canonicalKey);
    assert.ok(p.views?.S6 && p.views?.S7 && p.views?.S8 && p.views?.S9, `${p.ign} 缺少 S6/S7/S8/S9 视图`);
    assert.ok(p.trajectory.length >= 3, `${p.ign} 轨迹应至少包含 S6/S7/S8 三步`);
    assert.deepEqual(
      p.trajectory.slice(0, 3).map((t) => t.season),
      ['S6', 'S7', 'S8'],
    );
  }

  // 三视角终身档案总数完全一致（退役与素人永久留存）
  const s6Stats = getTalentSeasonStats('S6');
  const s7Stats = getTalentSeasonStats('S7');
  const s8Stats = getTalentSeasonStats('S8');
  assert.equal(s6Stats.totalPassports, TALENT_PASSPORTS.length);
  assert.equal(s7Stats.totalPassports, TALENT_PASSPORTS.length);
  assert.equal(s8Stats.totalPassports, TALENT_PASSPORTS.length);
  assert.equal(s6Stats.totalTeams, S6_TALENT_TEAMS.length);
  assert.equal(s7Stats.totalTeams, S7_TALENT_TEAMS.length);
  assert.equal(s8Stats.totalTeams, S8_TALENT_TEAMS.length);
  assert.ok(s8Stats.inactiveCount > 0);
  assert.ok(s8Stats.transfersCount > 0);

  assert.equal(getTalentTeamsForSeason('S8').length, 62);
  assert.equal(getTalentPassports({ seasonView: 'S8', showStarters: true }).length, TALENT_PASSPORTS.length);
});

test('S6 → S7 → S8 三段履历轨迹与 S8 新秀素人态追踪', () => {
  const s6All = getTalentPassports({ seasonView: 'S6', showStarters: true });
  const s7All = getTalentPassports({ seasonView: 'S7', showStarters: true });
  const s8All = getTalentPassports({ seasonView: 'S8', showStarters: true });

  // 跨季转会老将：Peanut / Karsa
  for (const [ign, t6, t7, t8] of [
    ['Peanut', 'ROX', 'SKT', 'KZ'],
    ['Karsa', 'FW', 'FW', 'RNG'],
  ]) {
    const key = ign.toLowerCase();
    const p6 = s6All.find((p) => p.canonicalKey === key);
    const p7 = s7All.find((p) => p.canonicalKey === key);
    const p8 = s8All.find((p) => p.canonicalKey === key);
    assert.ok(p6 && p7 && p8, `缺少 ${ign} 三季档案`);
    assert.equal(p6.passportId, p7.passportId);
    assert.equal(p7.passportId, p8.passportId);
    assert.equal(p6.state, 'ACTIVE');
    assert.equal(p7.state, 'ACTIVE');
    assert.equal(p8.state, 'ACTIVE');
    assert.equal(p6.teamTag, t6);
    assert.equal(p7.teamTag, t7);
    assert.equal(p8.teamTag, t8);
    assert.equal(p8.isCrossSeasonTransfer, true);
    assert.match(p8.trajectory[0].label, new RegExp(t6));
    assert.match(p8.trajectory[1].label, new RegExp(t7));
    assert.match(p8.trajectory[2].label, new RegExp(t8));
  }

  // S8 首次注册新秀：在 S6 与 S7 视角均归入 AMATEUR，S8 变为 ACTIVE
  const s8Rookies = [
    ['Tarzan', 'GRF'],
    ['Chovy', 'GRF'],
    ['Viper', 'GRF'],
    ['Lehends', 'GRF'],
    ['Knight', 'SNG'],
    ['Bwipo', 'FNC'],
  ];
  const s6Default = getTalentPassports({ seasonView: 'S6', showStarters: false });
  const s7Default = getTalentPassports({ seasonView: 'S7', showStarters: false });

  for (const [ign, expectedTeam] of s8Rookies) {
    const key = ign.toLowerCase();
    const p6 = s6Default.find((p) => p.canonicalKey === key);
    const p7 = s7Default.find((p) => p.canonicalKey === key);
    const p8 = s8All.find((p) => p.canonicalKey === key);
    assert.ok(p6 && p7 && p8, `缺少 S8 新秀 ${ign} 的三季档案`);
    assert.equal(p6.passportId, p7.passportId);
    assert.equal(p7.passportId, p8.passportId);

    assert.equal(p6.state, 'AMATEUR');
    assert.equal(p6.status, 'AMATEUR');
    assert.equal(p6.debutSeason, 'S8');
    assert.equal(p6.debutTeamTag, expectedTeam);
    assert.ok(p6.activityNote.trim().length > 0);

    assert.equal(p7.state, 'AMATEUR');
    assert.equal(p7.status, 'AMATEUR');
    assert.equal(p7.debutSeason, 'S8');
    assert.equal(p7.debutTeamTag, expectedTeam);
    assert.ok(p7.activityNote.trim().length > 0);

    assert.equal(p8.state, 'ACTIVE');
    assert.equal(p8.teamTag, expectedTeam);
    assert.match(p8.trajectory[2].label, new RegExp(`S8 出道·${expectedTeam}`));
  }
});

test('S6→S7→S8 改名老将共用唯一身份证（绝不误判为退役或分叉）', () => {
  const checks = [
    { key: 'clearlove', s6: 'EDG', s7: 'EDG', s8: 'EDG', s8State: 'ACTIVE' },
    { key: 'trashy', s6: 'SPY', s7: 'SPY', s8: 'UOL', s8State: 'ACTIVE' },
    { key: 'cry', s6: 'ROX', s7: 'EDG', s8State: 'INACTIVE' },
    { key: 'sylph', s6: 'ROX', s7: 'AFs', s8: 'AFS', s8State: 'ACTIVE' },
    { key: 'pridestalker', s6State: 'AMATEUR', s7: 'ROC', s8: 'S04', s8State: 'ACTIVE' },
    { key: 'sprattel', s6State: 'ACTIVE', s7: 'NIP', s8: 'H2K', s8State: 'ACTIVE' },
    { key: 'audi', s6State: 'AMATEUR', s7: 'EDG', s8: 'VG', s8State: 'ACTIVE' },
  ];

  for (const c of checks) {
    const matches = TALENT_PASSPORTS.filter((p) => p.canonicalKey === c.key);
    assert.equal(matches.length, 1, `canonicalKey ${c.key} 应唯一`);
    const p = matches[0];
    if (c.s6) {
      assert.equal(p.views.S6.state, 'ACTIVE');
      assert.equal(p.views.S6.teamTag, c.s6);
    } else if (c.s6State) {
      assert.equal(p.views.S6.state, c.s6State);
    }
    assert.equal(p.views.S7.state, 'ACTIVE');
    assert.equal(p.views.S7.teamTag, c.s7);
    assert.equal(p.views.S8.state, c.s8State);
    if (c.s8) {
      assert.equal(p.views.S8.teamTag, c.s8);
    }
  }
});

test('S8 视角下退役/离场老将永久留存且带非空 activityNote；MaRin 依史实记录为 TOP 春季赛 ACTIVE', () => {
  const s8Default = getTalentPassports({ seasonView: 'S8', showStarters: false });
  const s8Inactive = getTalentPassports({ seasonView: 'S8', status: 'INACTIVE', showStarters: false });

  for (const ign of ['NaMei', 'BeBe', 'Looper', 'Bengi']) {
    const key = ign.toLowerCase();
    const pDefault = s8Default.find((p) => p.canonicalKey === key);
    const pInactive = s8Inactive.find((p) => p.canonicalKey === key);
    assert.ok(pDefault, `S8 默认视图应永久保留 ${ign}`);
    assert.ok(pInactive, `S8 INACTIVE 筛选应包含 ${ign}`);
    assert.equal(pInactive.state, 'INACTIVE');
    assert.ok(pInactive.lastTeamTag, `${ign} 应保留 lastTeamTag`);
    assert.ok(pInactive.activityNote.trim().length > 0, `${ign} 缺少 2018 去向说明`);
  }

  // NaMei 在 S7 已离场且未列入 S8 postS7Activities，应沿用 S7 退役/淡出记录
  const namei = s8Inactive.find((p) => p.canonicalKey === 'namei');
  assert.match(namei.activityNote, /沿用 S7/);

  // MaRin 2018 春季实际效力于 LPL TOP（s08_lpl_b.js），故 S8 视角应为 ACTIVE on TOP
  const marin = getTalentPassports({ seasonView: 'S8', showStarters: true }).find((p) => p.canonicalKey === 'marin');
  assert.ok(marin, '应保留 MaRin 终身档案');
  assert.equal(marin.state, 'ACTIVE');
  assert.equal(marin.teamTag, 'TOP');
  assert.equal(marin.status, 'SPRING_ONLY');
  assert.match(marin.trajectory[0].label, /LGD/);
  assert.match(marin.trajectory[1].label, /AFs/);
  assert.match(marin.trajectory[2].label, /TOP/);
});

test('TalentMarketTab 在 S6 / S7 / S8 三视角均正常渲染、日期自动同步与零 XSS', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const market = new TalentMarketTab();

  // S6 视角无手动赛季切换按钮，完全跟随主控日历，并展示 S8 新秀素人徽章
  const s6Html = market.render({ presets, allPresets: presets, saved: { currentDate: '2016-07-01', teamOverrides: {} } });
  assert.doesNotMatch(s6Html, /data-talent-season="/);
  assert.match(s6Html, /data-talent-season-view="S6"/);
  assert.match(s6Html, /素人 · S8出道→GRF/);
  assert.doesNotMatch(s6Html, /\bonerror\s*=/i);

  // 未锁定时，2017 → S7
  const s7Html = market.render({ presets, allPresets: presets, saved: { currentDate: '2017-07-01', teamOverrides: {} } });
  assert.equal(market.seasonView, 'S7');
  assert.match(s7Html, /data-talent-season-view="S7"/);
  assert.match(s7Html, /2017 当时在干什么/);
  assert.doesNotMatch(s7Html, /\bonerror\s*=/i);

  // 未锁定时，2018+ → S8
  const s8Html = market.render({ presets, allPresets: presets, saved: { currentDate: '2018-06-01', teamOverrides: {} } });
  assert.equal(market.seasonView, 'S8');
  assert.match(s8Html, /data-talent-season-view="S8"/);
  assert.match(s8Html, /2018 当时在干什么/);
  assert.match(s8Html, /mc-talent-inactive-pill/);
  assert.match(s8Html, /<strong class="mc-talent-ign">BeBe<\/strong>/);
  assert.match(s8Html, /<strong class="mc-talent-ign">Looper<\/strong>/);
  assert.match(s8Html, /<strong class="mc-talent-ign">NaMei<\/strong>/);
  assert.doesNotMatch(s8Html, /<strong class="mc-talent-ign">Faker<\/strong>/);
  assert.doesNotMatch(s8Html, /\bonerror\s*=/i);

  // 切回 2016-05-01 时自动随主控日历切换至 S6
  market.render({ presets, allPresets: presets, saved: { currentDate: '2016-05-01', teamOverrides: {} } });
  assert.equal(market.seasonView, 'S6');

  // XSS 转义
  market.searchQuery = '<script>alert("s8")</script><img src=x onerror="alert(1)">';
  const xssHtml = market.render({ presets, allPresets: presets, saved: { currentDate: '2018-06-01', teamOverrides: {} } });
  assert.doesNotMatch(xssHtml, /<script>/i);
  assert.doesNotMatch(xssHtml, /<img src=x/i);
  assert.doesNotMatch(xssHtml.replace(/="[^"]*"/g, '=""'), /\bonerror\s*=/i);
});

test('dev_server PUBLIC_ASSETS 白名单包含全部 10 个 S8 数据模块', () => {
  const serverSource = fs.readFileSync(path.join(ROOT, 'dev_server.mjs'), 'utf8');
  for (const name of [
    's08_lpl_a.js', 's08_lpl_b.js',
    's08_lck_a.js', 's08_lck_b.js',
    's08_eu_a.js', 's08_eu_b.js',
    's08_na_a.js', 's08_na_b.js',
    's08_wildcard_a.js', 's08_wildcard_b.js',
  ]) {
    assert.ok(serverSource.includes(`'/engine/talent_pool/${name}'`), `dev_server.mjs 缺少 ${name}`);
  }
});
