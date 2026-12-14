import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { AppShell } from '../ui/app_shell.js';
import {
  CHAMPION_CLASS_MAP,
  ChampionPoolPicker,
  getChampionClasses,
  renderSignatureAvatarStrip,
} from '../ui/champion_pool_picker.js';
import {
  buildPlayerDossier,
  collectPlayerCareerTimeline,
  renderPlayerRadarSvg,
} from '../ui/player_profiles_db.js';
import { TeamsTab } from '../ui/tab_lpl_teams.js';
import { REAL_WORLD_TEAM_SVGS, TEAM_LOGO_FILES, getTeamLogoUrl, renderTeamLogo } from '../ui/team_logo.js';

const loadJson = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const championsDict = loadJson('champions');
const timelineStages = loadJson('timeline_meta');
const worldbookPresets = loadJson('worldbook_presets');
const calendarData = loadJson('calendar_config');

test('全库 98 个战队简称与 227 份历史档案 使用本地队徽或明确的示意图', () => {
  for (const tag of Object.keys(TEAM_LOGO_FILES)) {
    assert.ok(Object.hasOwn(REAL_WORLD_TEAM_SVGS, tag), `缺少 ${tag} 的备用图`);
    const uri = getTeamLogoUrl(tag);
    if (uri.startsWith('file:')) {
      assert.equal(readFileSync(new URL(uri)).toString('ascii', 8, 12), 'WEBP', tag);
    } else {
      assert.match(uri, /^data:image\/svg\+xml;utf8,/);
      assert.match(renderTeamLogo(tag), /队标示意图/);
    }
    assert.doesNotMatch(uri, /lol\.fandom\.com/, `${tag} 不应再依赖会 403 的 Fandom 外链`);
  }
  for (const preset of worldbookPresets) {
    const rendered = renderTeamLogo(preset, { size: 36 });
    assert.match(rendered, /class="mc-team-logo-img"/);
    assert.match(rendered, /viewBox="0 0 64 64"/);
  }
  const skt = getTeamLogoUrl('SKT');
  assert.match(skt, /team_marks\/SKT\.webp$/);
  assert.equal(createHash('sha256').update(readFileSync(new URL(skt))).digest('hex'), '345c816235c2f4571c1cbf2665afa68f7040cb5be7b98f5ac85e6720a8f34064');
  assert.equal(getTeamLogoUrl('SKT', '2019-10-07'), skt);
  assert.match(getTeamLogoUrl('SKT', '2019-10-08'), /team_marks\/T1\.webp$/);
  for (const team of worldbookPresets.filter(p => p.team_tag === 'SKT' && p.preset_id !== 'S9_SKT')) {
    assert.equal(getTeamLogoUrl(team, '2019-10-20'), skt);
  }
  assert.equal(getTeamLogoUrl({ team_tag: 'SKT', logo_url: 'https://example.com/own.png' }, '2019-10-20'), 'https://example.com/own.png');
  assert.match(getTeamLogoUrl('RW'), /team_marks\/RW\.webp$/);
  assert.match(getTeamLogoUrl('FPX', '2018-07-01'), /FPX18\.webp$/);
  assert.match(getTeamLogoUrl('FPX', '2019-11-10'), /FPX\.webp$/);
  assert.deepEqual(worldbookPresets.filter(p => !getTeamLogoUrl(p).startsWith('file:')).map(p => p.preset_id), ['S6_SAT']);
  assert.notEqual(getTeamLogoUrl('RNG'), getTeamLogoUrl('EDG'));
  assert.notEqual(getTeamLogoUrl('IG'), getTeamLogoUrl('FPX'));
  assert.notEqual(getTeamLogoUrl('SKT'), getTeamLogoUrl('G2'));
});

test('147 位英雄 100% 映射战术定位分类，且英雄池头像选择器支持分路、定位、外号搜索与王牌置顶', () => {
  for (const champ of Object.values(championsDict)) {
    assert.ok(Object.hasOwn(CHAMPION_CLASS_MAP, champ.id), `英雄 ${champ.id} 缺少职业定位分类`);
    const classes = getChampionClasses(champ.id, champ.roles);
    assert.ok(classes.length >= 1);
  }

  const s8Worlds = timelineStages.find((s) => s.id === 'S8_WORLDS');
  const stagePool = buildStageChampionPool(championsDict, s8Worlds);
  const picker = new ChampionPoolPicker();
  let committed = null;

  picker.open({
    targetKey: 'STARTER:Top',
    playerTitle: 'iG · 上单 TheShy',
    playerRole: 'Top',
    signatures: ['Aatrox', 'Jayce'],
    champions: championsDict,
    onConfirm: (ids) => { committed = ids; },
  });

  // 默认按选手所在分路（上单）筛选
  assert.equal(picker.roleFilter, 'Top');
  const topFighters = (() => {
    picker.classFilter = 'FIGHTER';
    return picker.filterChampions({ stagePool, champions: championsDict });
  })();
  assert.ok(topFighters.some((c) => c.id === 'Aatrox'));
  assert.ok(topFighters.some((c) => c.id === 'Fiora'));
  assert.ok(!topFighters.some((c) => c.id === 'Janna'), '上单战士筛选不应混入软辅风女');

  // 切换全部分路 + 外号搜索「瞎子」或「剑魔」
  picker.roleFilter = 'ALL';
  picker.classFilter = 'ALL';
  picker.searchQuery = '剑魔';
  const searchRes = picker.filterChampions({ stagePool, champions: championsDict });
  assert.equal(searchRes.length, 1);
  assert.equal(searchRes[0].id, 'Aatrox');

  // 点选新增刀妹并将刀妹置顶为第一王牌绝活
  picker.searchQuery = '';
  picker.toggleChampion('Irelia');
  assert.deepEqual(picker.selectedIds, ['Aatrox', 'Jayce', 'Irelia']);
  picker.promoteChampion('Irelia');
  assert.deepEqual(picker.selectedIds, ['Irelia', 'Aatrox', 'Jayce']);

  const modalHtml = picker.renderModal({ stagePool, champions: championsDict });
  assert.match(modalHtml, /data-champ-picker-modal/);
  assert.match(modalHtml, /★ 艾瑞莉娅/);

  // 确认写回
  const confirmBtn = {};
  const fakeModal = {
    querySelector: (sel) => (sel === '[data-pool-confirm]' ? confirmBtn : null),
    querySelectorAll: () => [],
    addEventListener: () => {},
  };
  picker.bindModal({ querySelector: (s) => (s === '[data-champ-picker-modal]' ? fakeModal : null) }, {
    stagePool,
    champions: championsDict,
    onRender: () => {},
  });
  confirmBtn.onclick();
  assert.equal(picker.isOpen, false);
  assert.deepEqual(committed, ['Irelia', 'Aatrox', 'Jayce']);

  // 渲染招牌头像带区分当期可用与未上线锁版（如 S8 世界赛时塞拉斯尚未上线）
  const stripHtml = renderSignatureAvatarStrip({
    signatures: ['Aatrox', 'Sylas'],
    stagePool,
    champions: championsDict,
    pickerKey: 'STARTER:Top',
  });
  assert.match(stripHtml, /is-ace-sig/);
  assert.match(stripHtml, /is-locked-era/);
  assert.match(stripHtml, /data-open-champ-picker="STARTER:Top"/);
});

test('选手百科与五维雷达档案：自动追踪跨赛季效力履历、点击队员展开详细资料面板并支持编辑保存', () => {
  // 1. Doinb 跨赛季四队轨迹自动聚合（QG -> JDG -> RW -> FPX）
  const doinbTimeline = collectPlayerCareerTimeline('Doinb', worldbookPresets);
  const doinbTags = [...new Set(doinbTimeline.map((s) => s.teamTag))];
  for (const expectedTag of ['QG', 'JDG', 'RW', 'FPX']) {
    assert.ok(doinbTags.includes(expectedTag), `Doinb 生涯轨迹应包含 ${expectedTag}`);
  }

  const s8Worlds = timelineStages.find((s) => s.id === 'S8_WORLDS');
  const stagePool = buildStageChampionPool(championsDict, s8Worlds);
  const ig = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S8_IG'));
  const theShyDossier = buildPlayerDossier({
    player: ig.players.Top,
    role: 'Top',
    team: ig,
    allPresets: worldbookPresets,
    champions: championsDict,
    stagePool,
  });
  assert.match(theShyDossier.realName, /姜承録/);
  assert.equal(theShyDossier.radarStats.length, 5);
  assert.match(renderPlayerRadarSvg(theShyDossier.radarStats), /<polygon points="/);

  // 2. 在 TeamsTab 点击队员打开具体资料面板、切换同队队员并修改保存选手资料
  const shell = new AppShell({
    championsDict,
    timelineStages,
    worldbookPresets,
    calendarData,
    lplSchedule: [],
    tournamentHistory: {},
    mountRoot: {},
  });
  shell.setDate('2018-10-20');
  const tab = new TeamsTab();
  tab.selected = 'S8_IG';

  let html = tab.render({
    stage: shell.stage,
    stagePool,
    saved: shell.config,
    presets: shell.profiles,
    allPresets: worldbookPresets,
    champions: championsDict,
  });
  assert.match(html, /data-open-player-profile="STARTER:Top"/);
  assert.match(html, /姜承録/);
  assert.doesNotMatch(html, /data-player-profile-modal/, '未点击队员前不展开资料弹窗');

  // 模拟点击上单 TheShy 打开资料面板
  const openTopTrigger = { dataset: { openPlayerProfile: 'STARTER:Top' }, onclick: null };
  const formStub = { dataset: { teamForm: 'S8_IG' }, onsubmit: null };
  tab.bind({
    querySelector: (s) => (s === '[data-team-form]' ? formStub : null),
    querySelectorAll: (s) => (s === '[data-open-player-profile]' ? [openTopTrigger] : []),
  }, {
    saved: shell.config,
    stage: shell.stage,
    stagePool,
    presets: shell.profiles,
    allPresets: worldbookPresets,
    champions: championsDict,
    refresh: () => {},
    persist: () => {},
    notify: () => {},
    setTeam: () => {},
  });
  openTopTrigger.onclick();
  assert.deepEqual(tab.profileModal, { kind: 'STARTER', role: 'Top' });

  html = tab.render({
    stage: shell.stage,
    stagePool,
    saved: shell.config,
    presets: shell.profiles,
    allPresets: worldbookPresets,
    champions: championsDict,
  });
  assert.match(html, /data-player-profile-modal/, '点击队员后应渲染具体资料面板');
  assert.match(html, /五维战术能力模型/);
  assert.match(html, /赛场履历与效力轨迹/);
  assert.match(html, /重做天神下凡剑魔/);

  // 模拟在资料面板内编辑并保存该选手的 OVR 与个人打法备注
  const fieldValues = {
    ign: 'TheShy',
    ovr: '98',
    residency: 'LCK',
    real_name: '姜承録',
    title: '仁川剑魔 · 天神下凡',
    bio: '河道剑魔一砍四名场面缔造者',
  };
  const saveBtn = { onclick: null };
  const profileModalStub = {
    querySelector: (sel) => {
      if (sel === '[data-profile-save]') return saveBtn;
      const m = /^\[data-profile-field="(.+)"\]$/.exec(sel);
      return m ? { value: fieldValues[m[1]] ?? '' } : null;
    },
    querySelectorAll: () => [],
    addEventListener: () => {},
  };
  tab.bind({
    querySelector: (sel) => {
      if (sel === '[data-team-form]') return formStub;
      if (sel === '[data-player-profile-modal]') return profileModalStub;
      return null;
    },
    querySelectorAll: () => [],
  }, {
    saved: shell.config,
    stage: shell.stage,
    stagePool,
    presets: shell.profiles,
    allPresets: worldbookPresets,
    champions: championsDict,
    refresh: () => {},
    persist: () => {},
    notify: () => {},
    setTeam: () => {},
  });
  saveBtn.onclick();

  const updatedTop = shell.config.teamOverrides.S8_IG.players.Top;
  assert.equal(updatedTop.ovr, 98);
  assert.equal(updatedTop.title, '仁川剑魔 · 天神下凡');
  assert.equal(updatedTop.bio, '河道剑魔一砍四名场面缔造者');
});
