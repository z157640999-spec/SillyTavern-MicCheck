import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  classifyLPLPlayoffBracket, classifyLPLWorldsQualification, classifyMSIKnockoutAndPool1,
  classifyWorldsPools, createSeededRng, drawPlayInKnockoutPairs, drawWorldsMainGroups,
  drawWorldsPlayInGroups,
} from '../engine/tournament_draw_scripts.js';
import { CalendarTab } from '../ui/tab_calendar_draw.js';
import { isPresetAvailable } from '../engine/worldbook_presets.js';

const json = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const history = json('tournament_history');
const timelineStages = json('timeline_meta');
const worldbookPresets = json('worldbook_presets');
const asTeam = (value) => { const [region, teamId] = value.split(':'); return { region, teamId }; };

const groups = [...'ABCD'].map((group) => ({
  group,
  first: { teamId: `${group}1` },
  second: { teamId: `${group}2` },
}));

test('LPL 资格：缺少名次表、夏冠或积分记录时提示缺少的输入', () => {
  assert.throws(() => classifyLPLWorldsQualification('S9', null, {}), /需要春季、夏季名次表/);
  assert.throws(() => classifyLPLWorldsQualification('S9', {}, {}), /夏季赛必须决出第 1 名/);
  assert.throws(() => classifyLPLWorldsQualification('S9', { CHAMP: 1 }, { CHAMP: 1 }),
    /至少需要 4 支有积分的非夏冠战队.*当前仅 0 支/);
});

test('LPL 资格：存在二号种子但冒泡队伍不足时不返回残缺对阵', () => {
  const shortField = { CHAMP: 1, SEED2: 2, FIRST: 3, SECOND: 4, THIRD: 5 };
  assert.throws(() => classifyLPLWorldsQualification('S6', {}, shortField),
    /至少需要 5 支有积分的非夏冠战队.*4 支冒泡赛队伍.*当前仅 4 支/);
  const { THIRD, ...shorterField } = shortField;
  assert.throws(() => classifyLPLWorldsQualification('S9', {}, { ...shorterField, ZERO1: 7, ZERO2: 8 }),
    /至少需要 4 支有积分的非夏冠战队.*3 支冒泡赛队伍.*当前仅 3 支/);
});

test('LPL 资格：刚好满足两种赛制的输入仍生成完整种子与阶梯', () => {
  const fourNonWinners = { CHAMP: 1, SEED2: 2, FIRST: 3, SECOND: 4, THIRD: 5 };
  const s6 = classifyLPLWorldsQualification('S6', {}, { ...fourNonWinners, FOURTH: 7 });
  assert.deepEqual(s6.gauntletContenders.map((team) => team.teamId), ['FIRST', 'SECOND', 'THIRD', 'FOURTH']);
  assert.deepEqual([s6.gauntletBracket.round1.highSeed, s6.gauntletBracket.round1.lowSeed], ['THIRD', 'FOURTH']);
  assert.equal(s6.gauntletBracket.round2.highSeed, 'SECOND');
  const s9 = classifyLPLWorldsQualification('S9', {}, fourNonWinners);
  assert.deepEqual(s9.gauntletContenders.map((team) => team.teamId), ['FIRST', 'SECOND', 'THIRD']);
  assert.deepEqual([s9.gauntletBracket.round1.highSeed, s9.gauntletBracket.round1.lowSeed], ['SECOND', 'THIRD']);
  for (const result of [s6, s9]) {
    assert.equal(result.seed1.teamId, 'CHAMP');
    assert.equal(result.seed2.teamId, 'SEED2');
    assert.equal(result.gauntletBracket.final.highSeed, 'FIRST');
  }
});

test('入围赛淘汰抽签拒绝缺失、少于或超过四组及重复组名', () => {
  for (const input of [undefined, [], groups.slice(0, 3), [...groups, { ...groups[0], group: 'E' }]]) {
    assert.throws(() => drawPlayInKnockoutPairs(input), /恰好 4 个小组/);
  }
  assert.throws(() => drawPlayInKnockoutPairs([...groups.slice(0, 3), groups[0]]), /四个不同的小组/);
});

test('入围赛恰四组时四场 BO5 使用各组头名与次名且不撞同组', () => {
  for (let seed = 0; seed < 32; seed++) {
    const pairs = drawPlayInKnockoutPairs(groups, createSeededRng(seed));
    assert.equal(pairs.length, 4);
    assert.deepEqual(pairs.map((pair) => pair.highSeed.teamId).sort(), ['A1', 'B1', 'C1', 'D1']);
    assert.deepEqual(pairs.map((pair) => pair.lowSeed.teamId).sort(), ['A2', 'B2', 'C2', 'D2']);
    assert.ok(pairs.every(({ format, highSeed, lowSeed }) => format === 'BO5' && highSeed.fromGroup !== lowSeed.fromGroup));
  }
});

test('八个历史常规赛的成员与同期 LPL 世界书一致，第四名以后仍可查阅', () => {
  assert.equal(Object.keys(history.lpl).length, 8);
  for (const [stageId, standings] of Object.entries(history.lpl)) {
    const stage = timelineStages.find((entry) => entry.id === stageId);
    const active = worldbookPresets.filter((preset) => preset.region === 'LPL' && isPresetAvailable(preset, stage));
    assert.deepEqual(Object.values(standings).flat().sort(), active.map((p) => p.team_tag).sort(), stageId);
  }
});

test('历史季后赛对阵复现 S6/S7/S8 跨区半区及 S9 单榜半区', () => {
  for (const [id, expected] of [
    ['S6_SPRING_REG', ['VG', 'LGD', 'WE', 'RNG', 'SS', 'iG', 'EDG', 'QG']],
    ['S6_SUMMER_REG', ['IM', 'iG', 'SS', 'RNG', 'GT', 'VG', 'WE', 'EDG']],
    ['S7_SPRING_REG', ['QG', 'IM', 'OMG', 'WE', 'iG', 'NB', 'EDG', 'RNG']],
    ['S7_SUMMER_REG', ['NB', 'SS', 'WE', 'RNG', 'iG', 'SNG', 'OMG', 'EDG']],
    ['S8_SPRING_REG', ['BLG', 'JDG', 'RW', 'EDG', 'RNG', 'WE', 'SS', 'iG']],
    ['S8_SUMMER_REG', ['TOP', 'SNG', 'RNG', 'RW', 'JDG', 'FPX', 'EDG', 'iG']],
    ['S9_SPRING_REG', ['WE', 'JDG', 'RNG', 'FPX', 'SDG', 'EDG', 'TOP', 'iG']],
    ['S9_SUMMER_REG', ['EDG', 'SN', 'BLG', 'FPX', 'iG', 'LNG', 'RNG', 'TES']],
  ]) {
    const split = id.includes('_SUMMER_') ? 'summer' : 'spring';
    const bracket = classifyLPLPlayoffBracket(id.slice(0, 2), history.lpl[id], { split });
    assert.deepEqual([bracket.upperHalf, bracket.lowerHalf].flatMap((half) => [
      half.round1.highSeed, half.round1.lowSeed, half.quarterfinal.highSeed, half.semifinal.highSeed,
    ]), expected, id);
    assert.equal(bracket.upperHalf.round1.startingScore?.[expected[0]] ?? 0, id.startsWith('S9') ? 0 : 1);
    assert.equal(bracket.seedingMatch?.format, id === 'S6_SUMMER_REG' ? 'BO3' : undefined);
  }
});

test('历史积分复现四年直接种子与冒泡赛参赛顺序', () => {
  const expected = {
    S6: ['EDG', 'RNG', 600, ['IM', 'WE', 'SS', 'VG']],
    S7: ['EDG', 'RNG', 160, ['WE', 'iG', 'OMG']],
    S8: ['RNG', 'iG', 120, ['RW', 'EDG', 'JDG']],
    S9: ['FPX', 'RNG', 100, ['TES', 'iG', 'JDG']],
  };
  for (const [season, ranks] of Object.entries(history.lplPlaces)) {
    const result = classifyLPLWorldsQualification(season, ranks.spring, ranks.summer);
    assert.deepEqual([result.seed1.teamId, result.seed2.teamId, result.seed2.points.totalPoints, result.gauntletContenders.map((item) => item.teamId)], expected[season]);
  }
});

test('MSI 默认前六复现四届实际半决赛', () => {
  const expected = { S6: ['RNG', 'SKT', 'CLG', 'FW'], S7: ['SKT', 'FW', 'WE', 'G2'], S8: ['RNG', 'FNC', 'FW', 'KZ'], S9: ['iG', 'TL', 'SKT', 'G2'] };
  for (const [season, item] of Object.entries(history.msi)) {
    const standings = item.standings.map(asTeam);
    const result = classifyMSIKnockoutAndPool1(season, standings, item.choice ? standings[Number(item.choice) - 1].teamId : null);
    assert.deepEqual([result.semifinal1.highSeed, result.semifinal1.lowSeed, result.semifinal2.highSeed, result.semifinal2.lowSeed].map((team) => team.teamId), expected[season]);
  }
});

test('世界赛四届历史种子分池与编辑默认池一致，并产生合法抽签', () => {
  for (const [season, item] of Object.entries(history.worlds)) {
    const regional = Object.fromEntries(Object.entries(item.regional).map(([key, value]) => [key,
      ['IWC', 'PLAYIN_POOL2', 'PLAYIN_POOL3'].includes(key) ? value.map(asTeam) : value,
    ]));
    const result = classifyWorldsPools(season, regional);
    const flat = (list) => list.map(({ region, teamId }) => `${region}:${teamId}`).sort();
    assert.deepEqual(flat(result.mainPool1), [...item.main[0]].sort());
    assert.deepEqual(flat(result.mainPool2), [...item.main[1]].sort());
    if (season === 'S6') assert.deepEqual(flat(result.mainPool3), [...item.main[2]].sort());
    else {
      assert.deepEqual(Object.values(result.playInPools).map(flat), item.playIn.map((list) => [...list].sort()));
      const draw = drawWorldsPlayInGroups(result.playInPools, createSeededRng(35));
      assert.deepEqual(Object.values(draw).map((teams) => teams.length), [3, 3, 3, 3]);
    }
    const { groups } = drawWorldsMainGroups(...item.main.map((list) => list.map(asTeam)), createSeededRng(89));
    assert.ok(Object.values(groups).every((teams) => teams.length === 4 && new Set(teams.map((team) => team.region)).size === 4));
  }
});

test('日历渲染赛程、历史默认名次、MSI 与开箱可用的 Worlds 正赛池', () => {
  const tab = new CalendarTab({ timelineStages, worldbookPresets, history });
  const render = (id) => tab.render(timelineStages.find((stage) => stage.id === id), { byId: {} });
  assert.match(render('S7_SPRING_REG'), /<li>RNG<\/li><li>OMG<\/li><li>iG<\/li>/);
  assert.match(render('S8_SUMMER_PO'), /iG RNG JDG SNG LGD BLG VG/);
  assert.match(render('S8_MSI'), /RNG vs FNC/);
  assert.match(render('S9_WORLDS'), /LCK:GRF LPL:RNG LPL:iG/);
  assert.doesNotMatch(render('S6_WORLDS'), /data-cal-action="playin"/);
});
