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
  S7_POST_S6_ACTIVITIES,
  S7_TALENT_MEMBERS,
  S7_TALENT_REGIONS,
  S7_TALENT_TEAMS,
  TALENT_PASSPORTS,
} from '../engine/talent_pool/index.js';
import { TalentMarketTab } from '../ui/tab_talent_market.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

test('S7 聚合导出与 TALENT_PASSPORTS 唯一编号、永久留存校验', () => {
  assert.deepEqual(Object.keys(S7_TALENT_REGIONS), ['LPL', 'LCK', 'EU', 'NA', 'WILDCARD']);
  assert.ok(S7_TALENT_TEAMS.length >= 50);
  assert.ok(S7_TALENT_MEMBERS.length >= 350);
  assert.ok(Object.keys(S7_POST_S6_ACTIVITIES).length >= 100);
  assert.ok(TALENT_PASSPORTS.length > S6_TALENT_TEAMS.length);

  const idSet = new Set();
  const keySet = new Set();
  for (const p of TALENT_PASSPORTS) {
    assert.match(p.passportId, /^P-\d{4}$/, `passportId 格式非法: ${p.passportId}`);
    assert.ok(!idSet.has(p.passportId), `重复 passportId: ${p.passportId}`);
    assert.ok(!keySet.has(p.canonicalKey), `重复 canonicalKey: ${p.canonicalKey}`);
    idSet.add(p.passportId);
    keySet.add(p.canonicalKey);
    assert.ok(p.views?.S6 && p.views?.S7, `${p.ign} 缺少 S6/S7 视图`);
    assert.ok(p.trajectory.length >= 2, `${p.ign} 缺少连续赛季轨迹`);
  }

  // 终身档案总数在 S6 与 S7 视角下完全一致（退役选手永不消失）
  const s6Stats = getTalentSeasonStats('S6');
  const s7Stats = getTalentSeasonStats('S7');
  assert.equal(s6Stats.totalPassports, TALENT_PASSPORTS.length);
  assert.equal(s7Stats.totalPassports, TALENT_PASSPORTS.length);
  assert.equal(s6Stats.totalTeams, S6_TALENT_TEAMS.length);
  assert.equal(s7Stats.totalTeams, S7_TALENT_TEAMS.length);
  assert.ok(s6Stats.amateursCount > 0);
  assert.ok(s7Stats.inactiveCount > 0);
  assert.ok(s7Stats.transfersCount > 0);

  const s6All = getTalentPassports({ seasonView: 'S6', showStarters: true });
  const s7All = getTalentPassports({ seasonView: 'S7', showStarters: true });
  assert.equal(s6All.length, TALENT_PASSPORTS.length);
  assert.equal(s7All.length, TALENT_PASSPORTS.length);

  assert.equal(getTalentTeamsForSeason('S6').length, S6_TALENT_TEAMS.length);
  assert.equal(getTalentTeamsForSeason('S7').length, S7_TALENT_TEAMS.length);
});

test('S6 视角下未来新秀归入 AMATEUR（素人），带非空当时动态与出道队，切至 S7 自动变为 ACTIVE', () => {
  const expectedAmateurs = [
    ['Ming', 'RNG'],
    ['TheShy', 'iG'],
    ['Ning', 'iG'],
    ['iBoy', 'EDG'],
    ['Caps', 'FNC'],
    ['Contractz', 'C9'],
    ['Betty', 'FW'],
    ['Levi', 'GAM'],
  ];

  // 默认 showStarters === false 时素人依然全部可见
  const s6Default = getTalentPassports({ seasonView: 'S6', showStarters: false });
  const s6Amateurs = getTalentPassports({ seasonView: 'S6', status: 'AMATEUR', showStarters: false });
  const s7All = getTalentPassports({ seasonView: 'S7', showStarters: true });

  for (const [ign, expectedTeam] of expectedAmateurs) {
    const key = ign.toLowerCase();
    const inS6Default = s6Default.find((p) => p.canonicalKey === key);
    const inS6Amateur = s6Amateurs.find((p) => p.canonicalKey === key);
    assert.ok(inS6Default, `S6 默认视图应保留素人 ${ign}`);
    assert.ok(inS6Amateur, `S6 AMATEUR 筛选应包含 ${ign}`);
    assert.equal(inS6Amateur.state, 'AMATEUR');
    assert.equal(inS6Amateur.status, 'AMATEUR');
    assert.equal(inS6Amateur.debutSeason, 'S7');
    assert.equal(inS6Amateur.debutTeamTag, expectedTeam);
    assert.ok(inS6Amateur.activityNote.trim().length > 0, `${ign} 缺少 2016 当时动态`);

    const inS7 = s7All.find((p) => p.canonicalKey === key);
    assert.ok(inS7, `S7 视图应包含 ${ign}`);
    assert.equal(inS7.state, 'ACTIVE');
    assert.equal(inS7.teamTag, expectedTeam);
    assert.equal(inS7.passportId, inS6Amateur.passportId, `${ign} 跨季身份证编号必须保持一致`);
  }
});

test('跨季转会轨迹追踪：Peanut / Deft / Smeb', () => {
  const cases = [
    ['Peanut', 'ROX', 'SKT'],
    ['Deft', 'EDG', 'KT'],
    ['Smeb', 'ROX', 'KT'],
  ];

  const s6All = getTalentPassports({ seasonView: 'S6', showStarters: true });
  const s7All = getTalentPassports({ seasonView: 'S7', showStarters: true });

  for (const [ign, s6Team, s7Team] of cases) {
    const key = ign.toLowerCase();
    const p6 = s6All.find((p) => p.canonicalKey === key);
    const p7 = s7All.find((p) => p.canonicalKey === key);
    assert.ok(p6 && p7, `缺少 ${ign} 的双季档案`);
    assert.equal(p6.passportId, p7.passportId);
    assert.equal(p6.state, 'ACTIVE');
    assert.equal(p6.teamTag, s6Team);
    assert.equal(p7.state, 'ACTIVE');
    assert.equal(p7.teamTag, s7Team);
    assert.equal(p7.isCrossSeasonTransfer, true);
    assert.match(p7.trajectory[0].label, new RegExp(s6Team));
    assert.match(p7.trajectory[1].label, new RegExp(s7Team));
  }
});

test('S7 视角下退役/离场老将永久留存且 state === INACTIVE、带非空当时动态', () => {
  const veterans = ['NaMei', 'inSec', 'YellOwStaR', 'NL', 'Raydere'];
  const s7Default = getTalentPassports({ seasonView: 'S7', showStarters: false });
  const s7Inactive = getTalentPassports({ seasonView: 'S7', status: 'INACTIVE', showStarters: false });

  for (const ign of veterans) {
    const key = ign.toLowerCase();
    const pDefault = s7Default.find((p) => p.canonicalKey === key);
    const pInactive = s7Inactive.find((p) => p.canonicalKey === key);
    assert.ok(pDefault, `S7 默认视图应保留退役/离场老将 ${ign}`);
    assert.ok(pInactive, `S7 INACTIVE 筛选应包含 ${ign}`);
    assert.equal(pInactive.state, 'INACTIVE');
    assert.ok(pInactive.lastTeamTag, `${ign} 应保留原效力战队 lastTeamTag`);
    assert.ok(pInactive.activityNote.trim().length > 0, `${ign} 缺少 2017 当时动态`);
  }
});

test('TalentMarketTab 在 S6 与 S7 视角下均正常渲染、默认隐藏首发但保留素人/退役老将、零 XSS', () => {
  const presets = loadJson('data/worldbook_presets.json');
  const market = new TalentMarketTab();
  assert.equal(market.showStarters, false);

  // S6 视角：无独立赛季切换按钮，完全跟随主控日历；隐藏 Clearlove / Faker，保留素人 Ming / TheShy 与轨迹条、当时动态
  const s6Html = market.render({ presets, allPresets: presets, saved: { currentDate: '2016-07-01', teamOverrides: {} } });
  assert.doesNotMatch(s6Html, /data-talent-season="/);
  assert.match(s6Html, /data-talent-season-view="S6"/);
  assert.match(s6Html, /data-talent-status="AMATEUR"/);
  assert.match(s6Html, /data-talent-status="INACTIVE"/);
  assert.match(s6Html, /mc-talent-passport-id/);
  assert.match(s6Html, /mc-talent-amateur-pill/);
  assert.match(s6Html, /mc-talent-trajectory/);
  assert.match(s6Html, /2016 当时在干什么/);
  assert.doesNotMatch(s6Html, /<strong class="mc-talent-ign">Clearlove<\/strong>/);
  assert.doesNotMatch(s6Html, /<strong class="mc-talent-ign">Faker<\/strong>/);
  assert.match(s6Html, /<strong class="mc-talent-ign">Ming<\/strong>/);
  assert.match(s6Html, /<strong class="mc-talent-ign">TheShy<\/strong>/);
  assert.doesNotMatch(s6Html, /\bonerror\s*=/i);

  // 未手动锁定时，2017-xx-xx 日期自动同步至 S7 视角
  const autoS7Html = market.render({ presets, allPresets: presets, saved: { currentDate: '2017-06-15', teamOverrides: {} } });
  assert.equal(market.seasonView, 'S7');
  assert.match(autoS7Html, /data-talent-season-view="S7"/);
  assert.match(autoS7Html, /2017 当时在干什么/);
  assert.match(autoS7Html, /mc-talent-inactive-pill/);
  assert.doesNotMatch(autoS7Html, /<strong class="mc-talent-ign">Faker<\/strong>/);
  assert.match(autoS7Html, /<strong class="mc-talent-ign">NaMei<\/strong>/);
  assert.match(autoS7Html, /<strong class="mc-talent-ign">inSec<\/strong>/);
  assert.match(autoS7Html, /<strong class="mc-talent-ign">NL<\/strong>/);
  assert.doesNotMatch(autoS7Html, /\bonerror\s*=/i);

  // 主控日历切回 2016-07-01 时自动回到 S6（无锁定机制）
  market.render({ presets, allPresets: presets, saved: { currentDate: '2016-07-01', teamOverrides: {} } });
  assert.equal(market.seasonView, 'S6');

  // XSS 转义校验
  market.searchQuery = '<script>alert("xss")</script><img src=x onerror="alert(1)">';
  const xssHtml = market.render({ presets, allPresets: presets, saved: { currentDate: '2016-07-01', teamOverrides: {} } });
  assert.doesNotMatch(xssHtml, /<script>/i);
  assert.doesNotMatch(xssHtml, /<img src=x/i);
  assert.doesNotMatch(xssHtml.replace(/="[^"]*"/g, '=""'), /\bonerror\s*=/i);
});

test('S6→S7 改名老将共用同一张终身身份证（绝不误判为退役）', () => {
  const clearlove = TALENT_PASSPORTS.find((p) => p.canonicalKey === 'clearlove');
  assert.ok(clearlove, 'Clearlove 身份证存在');
  assert.equal(clearlove.views.S6.state, 'ACTIVE');
  assert.equal(clearlove.views.S7.state, 'ACTIVE');
  assert.equal(clearlove.views.S7.teamTag, 'EDG');
  assert.equal(TALENT_PASSPORTS.filter((p) => p.ign.toLowerCase().startsWith('clearlove')).length, 1);

  const zet = TALENT_PASSPORTS.find((p) => p.canonicalKey === 'cry');
  assert.equal(zet?.views.S6.teamTag, 'ROX');
  assert.equal(zet?.views.S7.teamTag, 'EDG');

  const mowgli = TALENT_PASSPORTS.find((p) => p.canonicalKey === 'sylph');
  assert.equal(mowgli?.views.S6.teamTag, 'ROX');
  assert.equal(mowgli?.views.S7.teamTag, 'AFs');

  const lava = TALENT_PASSPORTS.find((p) => p.canonicalKey === 'taehoon');
  assert.equal(lava?.views.S6.teamTag, 'SKT');
  assert.equal(lava?.views.S7.teamTag, 'ROX');

  const genthix = TALENT_PASSPORTS.find((p) => p.canonicalKey === 'arce');
  assert.equal(genthix?.views.S6.teamTag, 'LYN');
  assert.equal(genthix?.views.S7.teamTag, 'LYN');
});
