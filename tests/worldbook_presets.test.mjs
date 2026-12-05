import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import {
  applyAiFinalAssignment, commitTurnAction, completeBPBoard, createBPBoardState,
  getCurrentTurn, isChampionSelectable, ROLES, swapSideChampions,
} from '../engine/bp_board_state.js';
import { buildTavernBPDirective } from '../engine/directive_builder.js';
import { computeSmartFallbackMove, requestOpponentFinalSwap, requestOpponentMove } from '../engine/opponent_ai_client.js';
import { groupWorldbookPresets, isPresetAvailable, PRESET_REGIONS } from '../engine/worldbook_presets.js';
import { LoLClientBPApp } from '../ui/bp_client_app.js';

const readData = (file) => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), 'utf8'));
const champions = readData('champions');
const stages = readData('timeline_meta');
const presets = readData('worldbook_presets');
const stageById = new Map(stages.map((stage) => [stage.id, stage]));
const stageIndex = new Map(stages.map((stage, index) => [stage.id, index]));
const key = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0;

// 以首次顶级联赛登场和 17 岁门槛中较晚者为准。时间线每段只有一个节点，
// 无法精确到赛段中途的生日/提拔日；这种情况不把该选手放入较早的代表预设。
const FIRST_STAGE = new Map(Object.entries({
  caps: 'S7_SPRING_REG', knight: 'S8_SPRING_REG', knight9: 'S8_SPRING_REG',
  iboy: 'S7_SUMMER_PO', showmaker: 'S9_SPRING_REG', tian: 'S8_SPRING_REG',
  viper: 'S8_SUMMER_REG', jackeylove: 'S8_SPRING_REG', able: 'S8_SPRING_REG',
  gala: 'S9_SPRING_REG', chovy: 'S8_SUMMER_REG', canyon: 'S9_SPRING_REG',
  '369': 'S9_SPRING_REG', jiejie: 'S9_SUMMER_REG', leyan: 'S9_SUMMER_PO', bin: null,
}));

const regionRosters = (stage, region) => presets.filter((p) => p.region === region && isPresetAvailable(p, stage));
const presetIds = (groups) => groups.flatMap((group) => group.presets.map((p) => p.preset_id));
const teamTags = (stageId) => regionRosters(stageById.get(stageId), 'LPL').map((p) => p.team_tag).sort();

// Split standings from Games of Legends, cross-checked against Leaguepedia/Liquipedia.
// Distinguish NB (Newbee) from the unrelated S7 QG Reapers (the later JDG seat).
const LPL_SPLITS = {
  S6_SPRING_REG: 'EDG RNG WE iG OMG LGD SS VG QG EPA M3 HYG',
  S6_SUMMER_REG: 'EDG RNG WE iG OMG LGD SS VG NB IM GT SAT',
  S7_SPRING_REG: 'EDG RNG WE iG OMG LGD SS VG NB IM QG GT',
  S7_SUMMER_REG: 'EDG RNG WE iG OMG LGD SS NB IM JDG SNG DAN',
  S8_SPRING_REG: 'EDG RNG WE iG OMG LGD SS VG FPX BLG JDG SNG TOP RW',
  S8_SUMMER_REG: 'EDG RNG WE iG OMG LGD SS VG FPX BLG JDG SNG TOP RW',
  S9_SPRING_REG: 'EDG RNG WE iG OMG LGD SS VG FPX BLG JDG SN TOP RW SDG V5',
  S9_SUMMER_REG: 'EDG RNG WE iG OMG LGD LNG VG FPX BLG JDG SN TES RW DMO V5',
};

const LPL_LINEAGES = [
  { seasons: ['S6'], tags: ['QG', 'NB'] },
  { seasons: ['S7'], tags: ['QG', 'JDG'] },
  { seasons: ['S6', 'S7', 'S8', 'S9'], tags: ['IM', 'BLG'] },
  { seasons: ['S6', 'S7', 'S8', 'S9'], tags: ['SS', 'LNG'] },
  { seasons: ['S6', 'S7', 'S8', 'S9'], tags: ['DAN', 'TOP', 'TES'] },
  { seasons: ['S6', 'S7', 'S8', 'S9'], tags: ['SDG', 'DMO'] },
  { seasons: ['S6', 'S7', 'S8', 'S9'], tags: ['SNG', 'SN'] },
];

// Use the historical tags in the shipped data for the handoff's international scope.
const INTERNATIONAL = {
  S6: 'SKT ROX SSG KT G2 H2K SPY TSM CLG C9 FW AHQ ANX',
  S7: 'SSG SKT LZ KT G2 MSF FNC TSM C9 IMT FW AHQ GAM',
  S8: 'KT AFs GEN KZ GRF SKT FNC G2 VIT C9 TL 100T FW MAD',
  S9: 'SKT GRF DWG G2 FNC SPY TL C9 CG JT AHQ GAM',
};

test('预设 ID、赛段、词条、出场选手及 Riot 英雄 ID 与时间线一致', () => {
  const issues = [];
  const expect = (condition, issue) => { if (!condition) issues.push(issue); };
  const ids = new Set();
  const occupied = new Set();
  for (const preset of presets) {
    const { preset_id: id, season, team_tag: tag, players = {}, worldbook_entry: entry = '' } = preset;
    expect(nonEmpty(id) && id.startsWith(`${season}_`) && !ids.has(id), `ID 错误或重复: ${id}`);
    ids.add(id);
    expect(Object.hasOwn(PRESET_REGIONS, preset.region), `${id}: 未知赛区 ${preset.region}`);
    expect([tag, preset.team_name, preset.coach_name].every(nonEmpty), `${id}: 队名/简称/教练字段不完整`);
    expect(nonEmpty(entry) && entry.length >= 100, `${id}: 缺少具体 BP 词条`);
    const stageIdsValid = preset.stage_ids === undefined || (
      Array.isArray(preset.stage_ids) && preset.stage_ids.length > 0 &&
      new Set(preset.stage_ids).size === preset.stage_ids.length &&
      preset.stage_ids.every((stageId) => stageById.get(stageId)?.season === season)
    );
    expect(stageIdsValid, `${id}: stage_ids 包含重复、未知或跨季节点`);
    const applicable = stageIdsValid ? stages.filter((stage) => isPresetAvailable(preset, stage)) : [];
    expect(applicable.length > 0, `${id}: 没有可用赛段`);
    for (const stage of applicable) {
      const slot = `${stage.id}/${preset.region}/${String(tag).toLowerCase()}`;
      expect(!occupied.has(slot), `${id}: 同队在同一节点有多个档案 (${slot})`);
      occupied.add(slot);
    }
    const lastPatch = Math.max(...applicable.map((stage) => stage.patch_ordinal));
    expect(JSON.stringify(Object.keys(players).sort()) === JSON.stringify([...ROLES].sort()), `${id}: 首发必须有五个不同位置`);
    const starters = new Set();
    for (const role of ROLES) {
      const { ign, ovr, signatures } = players[role] || {};
      expect(nonEmpty(ign) && !starters.has(key(ign)), `${id}/${role}: 选手缺失或重复 (${ign})`);
      starters.add(key(ign));
      expect(nonEmpty(ign) && String(entry).toLowerCase().includes(ign.toLowerCase()), `${id}/${role}: 词条没有提到 ${ign}`);
      expect(Number.isInteger(ovr) && ovr >= 60 && ovr <= 99, `${id}/${role}: 非法 OVR ${ovr}`);
      if (FIRST_STAGE.has(key(ign))) {
        const first = FIRST_STAGE.get(key(ign));
        expect(first !== null && applicable.every((s) => stageIndex.get(s.id) >= stageIndex.get(first)),
          `${id}/${role}: ${ign} 提前出场 (最早: ${first ?? 'S10'})`);
      }
      expect(Array.isArray(signatures) && signatures.length > 0 && new Set(signatures).size === signatures.length,
        `${id}/${role}: 缺少招牌英雄或招牌重复`);
      for (const champId of Array.isArray(signatures) ? signatures : []) {
        const champion = Object.hasOwn(champions, champId) ? champions[champId] : null;
        expect(champion?.id === champId && applicable.some((stage) =>
          champion.release_ordinal <= stage.patch_ordinal && !(stage.event_disabled || []).includes(champId)),
          `${id}/${role}: 招牌 ${champId} ID 错误，或未在任何开放节点上线且可用 (最晚补丁 ${lastPatch})`);
      }
    }
  }
  assert.equal(Object.keys(champions).length, 147);
  assert.ok(!Object.hasOwn(champions, 'Sett'));
  assert.deepEqual(issues, [], issues.join('\n'));
});

test('LPL 八个常规赛完整覆盖，改名前后档案不能在同一节点并存', () => {
  for (const [id, tags] of Object.entries(LPL_SPLITS)) {
    assert.deepEqual(teamTags(id), tags.split(' ').sort(), id);
  }
  for (const stage of stages) {
    const active = teamTags(stage.id);
    for (const { seasons, tags } of LPL_LINEAGES) {
      if (seasons.includes(stage.season)) {
        assert.ok(tags.filter((tag) => active.includes(tag)).length <= 1, `${stage.id}: ${tags.join('/')} 同时出现`);
      }
    }
  }
});

test('重点交接阵容只在正确节点出现', () => {
  const profile = (stageId, region, tag) => regionRosters(stageById.get(stageId), region).find((p) => p.team_tag === tag);
  assert.equal(profile('S6_SPRING_REG', 'LPL', 'RNG').players.ADC.ign.toLowerCase(), 'wuxx');
  assert.equal(profile('S6_SUMMER_REG', 'LPL', 'RNG').players.ADC.ign.toLowerCase(), 'uzi');
  assert.equal(profile('S7_SPRING_REG', 'LPL', 'EDG').players.ADC.ign.toLowerCase(), 'zet');
  assert.equal(profile('S7_SUMMER_PO', 'LPL', 'EDG').players.ADC.ign.toLowerCase(), 'iboy');
  assert.equal(profile('S7_SUMMER_REG', 'LPL', 'iG').players.ADC.ign.toLowerCase(), 'west');
  assert.equal(profile('S8_SPRING_REG', 'LPL', 'iG').players.ADC.ign.toLowerCase(), 'jackeylove');
  assert.equal(profile('S8_SPRING_REG', 'LPL', 'iG').coach_name, 'Mafa');
  assert.match(profile('S8_WORLDS', 'LPL', 'iG').coach_name, /Kim/i);
  assert.equal(profile('S9_SPRING_REG', 'LPL', 'TOP').players.Top.ign, '369');
  assert.equal(profile('S8_SPRING_REG', 'LCK', 'GRF'), undefined);
  assert.match(profile('S9_SUMMER_PO', 'LCK', 'GRF').coach_name, /cvMax/i);
  assert.match(profile('S9_WORLDS', 'LCK', 'GRF').coach_name, /Chaos/i);
});

test('各季指定国际强队均有档案', () => {
  for (const [season, expected] of Object.entries(INTERNATIONAL)) {
    const actual = new Set(presets.filter((p) => p.season === season && p.region !== 'LPL').map((p) => p.team_tag.toLowerCase()));
    assert.deepEqual(expected.split(' ').filter((tag) => !actual.has(tag.toLowerCase())), [], season);
  }
});

test('默认赛季及赛段过滤，跨时代模式按赛区恢复所有预设', () => {
  for (const stage of stages) {
    const groups = groupWorldbookPresets(presets, stage);
    const active = presetIds(groups);
    const crossEra = presetIds(groupWorldbookPresets(presets, stage, true));
    assert.ok(groups.map((entry) => entry.region).includes('LPL'));
    assert.deepEqual(new Set(active), new Set(presets.filter((p) => isPresetAvailable(p, stage)).map((p) => p.preset_id)));
    assert.equal(crossEra.length, presets.length);
    assert.equal(new Set(crossEra).size, presets.length);
  }
  assert.equal(groupWorldbookPresets([], stages[0]).length, 0);
});

test('摆盘编辑草稿不会被赛段过滤覆盖，旧档案用当前阶段元数据核对', () => {
  const app = new LoLClientBPApp({ championsDict: champions, timelineStages: stages, worldbookPresets: presets, mountRoot: {} });
  app.openSetup();
  app.setupDraft.blueTeam.team_name = '自定义 <蓝方>';
  app.setupDraft.stageId = 'S9_WORLDS';
  const markup = app.renderSubmodal();
  assert.match(markup, /<optgroup label="LPL/);
  assert.match(markup, /<option value="S9_FPX">/);
  assert.doesNotMatch(markup, /<option value="S7_SKT">/);
  assert.match(markup, /自定义 &lt;蓝方&gt;/);
  assert.match(markup, /mc-save-and-start" disabled/);
  assert.notEqual(app.config.blueTeam.team_name, app.setupDraft.blueTeam.team_name);
  app.setupDraft.showCrossEraPresets = true;
  const crossEraMarkup = app.renderSubmodal();
  assert.match(crossEraMarkup, /<option value="S7_SKT">/);
  assert.doesNotMatch(crossEraMarkup, /mc-save-and-start" disabled/);

  // v2 旧存档里的 S6 EDG 不带 stage_ids，仍应该识别其夏阵而不误认成春阵。
  const { stage_ids, ...legacyEdg } = presets.find((p) => p.preset_id === 'S6_EDG');
  assert.ok(stage_ids);
  app.setupDraft.blueTeam = legacyEdg;
  assert.match(app.setupPresetWarnings(stageById.get('S6_SPRING_REG'), app.setupDraft, false)[0], /不属于此赛段/);
});

test('筛选变更更新两边下拉，不丢表单或提交未保存摆盘', () => {
  const app = new LoLClientBPApp({ championsDict: champions, timelineStages: stages, worldbookPresets: presets, mountRoot: {} });
  app.openSetup();
  const el = (props = {}) => ({
    ...props,
    addEventListener(event, callback) { this[event] = callback; },
    trigger(event) { this[event]?.({ currentTarget: this, target: this }); },
  });
  const stage = el({ value: 'S7_WORLDS' });
  const crossEra = el({ checked: false });
  const save = el();
  const cancel = el();
  const blueName = el({ value: '尚未保存的蓝方', dataset: { teamField: 'blueTeam.team_name' } });
  const pickers = [el({ dataset: { presetTarget: 'blueTeam' } }), el({ dataset: { presetTarget: 'redTeam' } })];
  const warnings = [el(), el()];
  const fields = {
    '#mc-cfg-stage': stage, '#mc-cfg-cross-era': crossEra, '#mc-save-and-start': save,
    '.mc-submodal-body': el(), '#mc-cfg-side': el({ value: 'RED' }), '#mc-cfg-pov': el({ value: 'Mid' }),
    '#mc-api-mode': el({ value: 'local_smart' }), '#mc-api-url': el({ value: '' }),
    '#mc-api-key': el({ value: '' }), '#mc-api-model': el({ value: '临时模型' }),
  };
  const lists = {
    '[data-preset-target]': pickers, '[data-preset-warning]': warnings,
    '[data-close-modal]': [cancel], '[data-team-field]': [blueName],
  };
  app.overlayEl = { querySelector: (q) => fields[q] || null, querySelectorAll: (q) => lists[q] || [] };
  app.render = () => {};
  app.maybeRunOpponentTurn = () => {};
  app.bindEvents();
  stage.value = 'S9_WORLDS';
  stage.trigger('change');
  for (const select of pickers) {
    assert.match(select.innerHTML, /value="S9_FPX"/);
    assert.doesNotMatch(select.innerHTML, /value="S7_SKT"/);
  }
  assert.equal(app.setupDraft.blueTeam.team_name, blueName.value);
  assert.equal(app.setupDraft.api.model, '临时模型');
  assert.equal(save.disabled, true);
  assert.ok(warnings.every((w) => !w.hidden));
  save.trigger('click');
  assert.equal(app.config.stageId, 'S7_WORLDS');
  crossEra.checked = true;
  crossEra.trigger('change');
  assert.equal(save.disabled, false);
  assert.match(pickers[0].innerHTML, /value="S7_SKT"/);
  crossEra.checked = false;
  crossEra.trigger('change');
  fields['.mc-submodal-body'].input({ target: blueName });
  assert.equal(app.setupDraft.blueTeam.preset_id, undefined);
  assert.equal(app.setupDraft.blueTeam.season, undefined);
  assert.equal(warnings[0].hidden, true);
  assert.equal(save.disabled, true, 'untouched red preset remains out of era');
  fields['.mc-submodal-body'].input({ target: { dataset: { playerField: 'redTeam.Top.ign' } } });
  assert.equal(save.disabled, false, 'both manually customized teams may launch');
  cancel.trigger('click');
  assert.equal(app.setupDraft, null);
  assert.notEqual(app.config.blueTeam.team_name, blueName.value);
});

test('跨时代档案不改变棋盘英雄锁', () => {
  const stagePool = buildStageChampionPool(champions, stageById.get('S7_WORLDS'));
  const board = createBPBoardState({
    stagePool,
    userSide: 'BLUE',
    povRole: 'ADC',
    blueTeam: presets.find((p) => p.preset_id === 'S8_IG'),
    redTeam: presets.find((p) => p.preset_id === 'S7_RNG'),
  });
  assert.ok(board.blueTeam.players.ADC.signatures.includes('Kaisa'));
  assert.equal(stagePool.byId.Kaisa.status, 'NOT_RELEASED');
  assert.equal(isChampionSelectable(board, 'Kaisa'), false);
  assert.equal(isChampionSelectable(board, 'Ashe'), true);
});

test('对手请求携带双方新世界书，且只列出当期合法英雄', async (context) => {
  const stage = stageById.get('S6_SPRING_REG');
  const active = regionRosters(stage, 'LPL');
  const blueTeam = active.find((p) => p.team_tag === 'RNG');
  const redTeam = active.find((p) => p.team_tag === 'QG');
  const stagePool = buildStageChampionPool(champions, stage);
  const board = createBPBoardState({ stagePool, blueTeam, redTeam, userSide: 'RED' });
  const fetchMock = context.mock.method(globalThis, 'fetch', async (_, options) => {
    const { messages } = JSON.parse(options.body);
    assert.ok(messages[0].content.includes(blueTeam.coach_name));
    for (const team of [blueTeam, redTeam]) assert.ok(messages[1].content.includes(team.worldbook_entry));
    assert.ok(!messages[1].content.includes('Kaisa:'));
    return { ok: true, json: async () => ({ choices: [{ message: { content: '{"championIds":["Ashe"]}' } }] }) };
  });
  const move = await requestOpponentMove(board, { mode: 'openai_compat', baseUrl: 'https://example.invalid', model: 'test-model' });
  assert.deepEqual(move.championIds, ['Ashe']);
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('6Ban 与 10Ban 仍可离线对弈、交换并导出载入的阵容', async () => {
  for (const [id, blueId, redId, rounds, used] of [
    ['S6_WORLDS', 'S6_EDG', 'S6_ROX', 12, 16],
    ['S9_WORLDS', 'S9_FPX', 'S9_G2', 17, 20],
  ]) {
    const stage = stageById.get(id);
    const stagePool = buildStageChampionPool(champions, stage);
    const blueTeam = presets.find((p) => p.preset_id === blueId);
    const redTeam = presets.find((p) => p.preset_id === redId);
    const board = createBPBoardState({ stagePool, blueTeam, redTeam, userSide: 'BLUE', povRole: 'ADC' });
    for (let turn; (turn = getCurrentTurn(board)); ) {
      const move = turn.side === board.aiSide ? computeSmartFallbackMove(board) : {
        championIds: stagePool.available.filter((c) => isChampionSelectable(board, c.id)).slice(0, turn.slots.length).map((c) => c.id),
      };
      commitTurnAction(board, move);
    }
    assert.equal(board.phase, 'SWAP');
    assert.equal(board.history.length, rounds);
    assert.equal(board.usedChampionIds.size, used);
    const formerTop = board.slots.BLUE[0].lockedChampId;
    swapSideChampions(board, 'BLUE', 0, 1);
    assert.equal(board.slots.BLUE[1].lockedChampId, formerTop);
    const opponent = await requestOpponentFinalSwap(board, { mode: 'local_smart' });
    applyAiFinalAssignment(board, opponent.roleMap, opponent.swapExplanation);
    completeBPBoard(board);
    assert.equal(board.phase, 'COMPLETE');
    const directive = buildTavernBPDirective(board);
    for (const text of [blueTeam.team_name, redTeam.team_name, blueTeam.players.ADC.ign, '最后 20 秒分路落位揭秘']) {
      assert.ok(directive.includes(text), `missing ${text} from ${id} directive`);
    }
  }
});
