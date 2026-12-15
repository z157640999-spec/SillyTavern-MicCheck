import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { AppShell } from '../ui/app_shell.js';
import { TacticalBoard } from '../ui/tactical_board.js';
import { readReserveStore } from '../ui/tactical_board_store.js';
import {
  buildTacticalContextSnapshot,
  requestTacticalReply,
  resolveTacticalChannel,
} from '../engine/tactical_board_client.js';
import { createBPBoardState, commitTurnAction } from '../engine/bp_board_state.js';
import { createCalendarMaster } from '../engine/calendar_master.js';
import {
  createDefaultSlotLoadout,
  formatSlotLoadoutDirective,
  getLoadoutSchemaForStage,
} from '../engine/loadout_rules.js';
import {
  getActiveRealmPatches,
  getRealmEventsForDate,
  getRealmDateForPatch,
  SYSTEM_PATCH_EVENTS,
} from '../engine/rift_patches.js';
import {
  buildStageChampionPool,
  patchToOrdinal,
  resolveActiveRiftMechanics,
  resolveChampionEraForm,
} from '../engine/timeline_rules.js';
import {
  CalendarTab,
  DEFAULT_CALENDAR_DISPLAY_FILTERS,
  normalizeCalendarDisplayFilters,
} from '../ui/tab_calendar_draw.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const timeline = load('timeline_meta');
const presets = load('worldbook_presets');
const champions = load('champions');
const schedule = load('lpl_schedule');
const history = load('tournament_history');
const calendar = createCalendarMaster(timeline, presets, load('calendar_config'), champions);

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    map,
  };
}

test('战术板：关闭独立通道 B 后只使用 A；切换 API 地址会清空旧密钥', async () => {
  const apiChannels = {
    A: { baseUrl: 'https://a.invalid/v1', apiKey: 'placeholder-a', model: 'model-a' },
    B: { baseUrl: 'https://b.invalid/v1', apiKey: 'placeholder-b', model: 'model-b' },
  };
  const resolved = resolveTacticalChannel('OPENAI_B', { enableChannelB: false, apiChannels });
  assert.equal(resolved.channel, 'OPENAI_A');
  assert.equal(resolved.apiConfig.baseUrl, 'https://a.invalid/v1');
  assert.match(resolved.label, /独立 B 已关闭/);

  let seenUrl = '';
  let seenAuth = '';
  const reply = await requestTacticalReply({
    channel: 'OPENAI_B',
    enableChannelB: false,
    apiChannels,
    messages: [{ role: 'user', text: '测试通道' }],
    fetchImpl: async (url, init) => {
      seenUrl = String(url);
      seenAuth = init.headers.Authorization || '';
      return { ok: true, json: async () => ({ choices: [{ message: { content: '使用 A' } }] }) };
    },
  });
  assert.equal(reply.channel, 'OPENAI_A');
  assert.equal(seenUrl, 'https://a.invalid/v1/chat/completions');
  assert.equal(seenAuth, 'Bearer placeholder-a');

  const shell = Object.create(AppShell.prototype);
  shell.config = { tacticalBoardApi: { baseUrl: '', model: '', temperature: 0.5, systemPromptExtra: '' } };
  shell.tacticalApiKey = '';
  shell.persist = () => true;
  const board = new TacticalBoard({
    getApiState: () => ({
      apiChannels: {},
      enableChannelB: false,
      tacticalApiConfig: { ...shell.config.tacticalBoardApi, apiKey: shell.tacticalApiKey },
    }),
    onTacticalApiChange: (patch) => shell.updateTacticalBoardApi(patch),
  });
  board.updateTacticalApi({ baseUrl: 'https://one.invalid/v1', apiKey: 'placeholder-old' });
  assert.equal(shell.tacticalApiKey, 'placeholder-old');
  board.updateTacticalApi({ baseUrl: 'https://two.invalid/v1' });
  assert.equal(shell.tacticalApiKey, '', 'AppShell 内存中的旧地址密钥必须清空');
  assert.equal(board.getTacticalApiConfig().apiKey, '', '战术板配置也不能保留旧地址密钥');

  board.updateTacticalApi({ baseUrl: 'https://three.invalid/v1', apiKey: 'placeholder-new' });
  assert.equal(board.getTacticalApiConfig().apiKey, 'placeholder-new', '同次设置的新地址新密钥应当保留');
});

test('战术板：实时上下文只推荐未禁选的英雄，并使用真实 turnIndex', () => {
  const date = '2016-02-05';
  const stage = calendar.resolve(date).stage;
  const pool = buildStageChampionPool(champions, stage);
  const blueTeam = structuredClone(presets.find((p) => p.season === 'S6'));
  const redTeam = structuredClone(presets.find((p) => p.season === 'S6' && p.preset_id !== blueTeam.preset_id));
  const board = createBPBoardState({ stagePool: pool, blueTeam, redTeam });
  const available = board.stagePool.available;
  for (let i = 0; i < 6; i++) commitTurnAction(board, { championIds: [available[i].id] });
  commitTurnAction(board, { championIds: [available[6].id] });
  const app = {
    pure: {
      board,
      overlayEl: { classList: { contains: () => false } },
      settings: { currentDate: date },
    },
    selection: { currentDate: date },
  };
  const snapshot = buildTacticalContextSnapshot(app);
  assert.equal(snapshot.bp.turn.step, board.turns[board.turnCursor].turnIndex);
  assert.ok(snapshot.bp.topAvailable[0].startsWith(`${available[7].name_cn}(`));
  for (let i = 0; i <= 6; i++) {
    assert.ok(!snapshot.bp.topAvailable.some((item) => item.startsWith(`${available[i].name_cn}(`)));
  }
  assert.match(snapshot.promptText, /第 8 手/);
  assert.doesNotMatch(snapshot.promptText, /NaN/);
});

test('战术储备：跨页迟到回复不会覆盖另一页问答；写入失败会显示警告并保留本页记录', async () => {
  const storage = makeMemoryStorage();
  let finishA;
  const boardA = new TacticalBoard({
    storage,
    requestReply: () => new Promise((resolve) => { finishA = resolve; }),
  });
  const pendingA = boardA.sendMessage('A 页面的问题');
  assert.equal(typeof finishA, 'function');

  const boardB = new TacticalBoard({
    storage,
    requestReply: async () => ({ text: 'B 页面回答', channelLabel: '测试' }),
  });
  boardB.createNewReserveSession('B 页面储备');
  await boardB.sendMessage('B 页面问题');
  finishA({ text: 'A 页面迟到回答', channelLabel: '测试' });
  await pendingA;

  const saved = readReserveStore(storage);
  const texts = saved.sessions.flatMap((session) => session.messages.map((message) => message.text));
  for (const expected of ['A 页面的问题', 'A 页面迟到回答', 'B 页面问题', 'B 页面回答']) {
    assert.ok(texts.includes(expected), `合并后缺少：${expected}`);
  }
  assert.ok(saved.sessions.some((session) => session.title === 'B 页面储备'));

  const brokenStorage = {
    getItem: () => null,
    setItem: () => { throw new Error('QuotaExceededError'); },
  };
  const boardC = new TacticalBoard({
    storage: brokenStorage,
    requestReply: async () => ({ text: '未保存的回答' }),
  });
  await boardC.sendMessage('未保存的问题');
  assert.match(boardC.reserveStorageWarning, /未能写入浏览器存储/);
  assert.deepEqual(boardC.getActiveReserveSession().messages.map((message) => message.text), ['未保存的问题', '未保存的回答']);
});

test('版本统一：比赛服机制、英雄状态与整备台使用同一生效版本，9.23 不再推荐行窃预兆', () => {
  for (let t = Date.UTC(2016, 0, 1); t <= Date.UTC(2019, 11, 31); t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10);
    const stage = calendar.resolve(date).stage;
    assert.equal(
      resolveActiveRiftMechanics(date, stage).effectivePatch,
      getActiveRealmPatches(date, stage).TR.patch,
      `${date} 的机制版本必须与比赛服一致`,
    );
  }

  const schemaAt = (date) => getLoadoutSchemaForStage(calendar.resolve(date).stage);
  const keysAt = (date) => schemaAt(date).trees.flatMap((tree) => tree.keystones.map((key) => key.nameCn));

  assert.equal(schemaAt('2017-11-14').systemType, 'mastery_s7');
  assert.notEqual(schemaAt('2017-11-15').systemType, 'mastery_s7', '比赛服 7.22 上线后应切换为符文重铸');
  assert.ok(keysAt('2018-03-29').includes('征服者'), '比赛服 8.6 后应开放征服者');
  assert.equal(schemaAt('2018-11-29').hasStatShards, true, '8.23 季前赛即应提供属性碎片');
  assert.ok(!keysAt('2019-11-28').includes('行窃预兆'), '9.23 后旧基石必须移除');
  assert.ok(keysAt('2019-11-28').includes('原型：全能石'));

  const date = '2019-11-28';
  const stage = calendar.resolve(date).stage;
  const ezreal = createDefaultSlotLoadout({ assignedRole: 'ADC', lockedChampId: 'Ezreal' }, stage, champions.Ezreal);
  const directive = formatSlotLoadoutDirective(ezreal, stage);
  assert.notEqual(ezreal.keystoneId, 'kleptomancy');
  assert.doesNotMatch(directive, /行窃预兆/);
  assert.match(resolveActiveRiftMechanics(date, stage).itemRune.keystoneRule, /移除「行窃预兆」/);
});

test('四服日历：同日详情合并所有服务器并去重，月份列表和编年史按所选服务器判断', () => {
  const tab = new CalendarTab({ timelineStages: timeline, worldbookPresets: presets, history, lplSchedule: schedule });
  const chronicleBlock = (html, id) => {
    const idIndex = html.indexOf(`data-sys-id="${id}"`);
    assert.notEqual(idIndex, -1, `未找到编年史条目 ${id}`);
    const start = html.lastIndexOf('<article', idIndex);
    const end = html.indexOf('</article>', idIndex);
    return html.slice(start, end);
  };
  const date = '2018-02-22';
  const stage = calendar.resolve(date).stage;
  const html = tab.renderSystemCalendar(stage, {}, date);
  const shown = [...html.matchAll(/data-cal-change="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(shown.includes('SYS_8_3_TURRET'), '国服 8.3 事件不能因同日韩服 8.4 更新而消失');
  assert.ok(shown.includes('SYS_8_4_ITEM_MAGE_ITEMS84'));
  assert.equal(new Set(shown).size, shown.length, '同一事件多个服务器同日更新只显示一次');
  assert.match(html, /国服 Patch 8\.3/);
  assert.match(html, /韩服 Patch 8\.4/);

  tab.displayFilters = normalizeCalendarDisplayFilters({
    ...DEFAULT_CALENDAR_DISPLAY_FILTERS,
    realmPBE: false,
    realmTR: false,
    realmKR: false,
    realmCN: true,
  });
  const cnOnlyMonth = tab.renderSystemCalendar(stage, {}, date).split('aria-label="本月版本"')[1].split('</section>')[0];
  assert.match(cnOnlyMonth, /2018-02-22/);
  assert.match(cnOnlyMonth, /2018-02-28/);
  assert.doesNotMatch(cnOnlyMonth, /2018-02-07/, '仅选国服时不得混入韩/美更新日期');

  tab.displayFilters = normalizeCalendarDisplayFilters(DEFAULT_CALENDAR_DISPLAY_FILTERS);
  tab.metaRealm = 'CN';
  const cnMeta = tab.renderMetaAndMechanicsPanel(calendar.resolve('2019-05-14').stage,
    buildStageChampionPool(champions, calendar.resolve('2019-05-14').stage), '2019-05-14');
  const cn99 = chronicleBlock(cnMeta, 'SYS_9_9_ITEM_AFTERSHOCK99');
  assert.match(cn99, /is-applied/);
  assert.doesNotMatch(cn99, /is-locked/);

  tab.metaRealm = 'TR';
  const trMeta = tab.renderMetaAndMechanicsPanel(calendar.resolve('2019-05-14').stage,
    buildStageChampionPool(champions, calendar.resolve('2019-05-14').stage), '2019-05-14');
  const tr99 = chronicleBlock(trMeta, 'SYS_9_9_ITEM_AFTERSHOCK99');
  assert.match(tr99, /is-locked/);
  assert.match(tr99, /锁定版本未启用/);

  tab.metaRealm = 'CN';
  const cnFeb = tab.renderMetaAndMechanicsPanel(calendar.resolve('2018-02-22').stage,
    buildStageChampionPool(champions, calendar.resolve('2018-02-22').stage), '2018-02-22');
  const cn84 = chronicleBlock(cnFeb, 'SYS_8_4_ITEM_MAGE_ITEMS84');
  assert.match(cn84, /is-future/);
  assert.doesNotMatch(cn84, /is-applied/);
  assert.equal(getRealmDateForPatch('CN', '8.4'), '2018-02-28');
  assert.ok(getRealmEventsForDate('2018-02-22').some((entry) => entry.realm === 'CN' && entry.patch === '8.3'));
});

test('战术储备二次回归：多页交替问答不膨胀，迟到回复不复活已清空或已删除的会话', async () => {
  let raw = null;
  const storage = {
    getItem: () => raw,
    setItem: (_key, value) => { raw = value; },
  };
  const page = (requestReply = async () => ({ text: 'answer' })) => new TacticalBoard({ storage, requestReply });
  const boardA = page();
  await boardA.sendMessage('Q1');
  const boardB = page();
  for (let i = 2; i <= 25; i++) {
    await (i % 2 ? boardB : boardA).sendMessage(`Q${i}`);
  }
  let saved = readReserveStore(storage);
  assert.equal(saved.sessions.length, 1);
  assert.equal(saved.sessions[0].messages.length, 50, '25 轮问答只应保存 50 条消息');
  assert.equal(new Set(saved.sessions[0].messages.map((m) => m.id)).size, 50, '相同消息不能反复换 ID 复制');
  assert.equal(saved.sessions[0].messages.filter((m) => m.role === 'user').length, 25);
  assert.equal(saved.sessions[0].messages.filter((m) => m.role === 'assistant').length, 25);
  assert.equal(new Set(saved.sessions[0].messages.filter((m) => m.role === 'user').map((m) => m.text)).size, 25);
  assert.equal(JSON.parse(raw).sessions[0].messages.length, 50, '落盘 JSON 不应堆积重复消息');

  await boardA.sendMessage('Q26');
  await boardB.sendMessage('Q27');
  saved = readReserveStore(storage);
  assert.equal(saved.sessions[0].messages.length, 54, '继续交替保存仍应恰好 27 轮 × 2 条');

  // 兼容旧版 bug 留在存储中的 `_cHASH` 重复后缀与三份同内容副本，读取时归一为一条。
  const healthyRaw = raw;
  const legacyStore = JSON.parse(raw);
  const first = legacyStore.sessions[0].messages[0];
  const [rootId, hash] = first.id.split('::');
  legacyStore.sessions[0].messages = [
    { ...first, id: `${rootId}_c${hash}` },
    { ...first, id: `${rootId}_c${hash}_c${hash}` },
    first,
    ...legacyStore.sessions[0].messages.slice(1),
  ];
  raw = JSON.stringify(legacyStore);
  const migrated = readReserveStore(storage);
  assert.equal(migrated.sessions[0].messages.length, 54, '旧版重复副本应在读取时去重');
  assert.equal(new Set(migrated.sessions[0].messages.map((m) => m.id)).size, 54);
  assert.equal(migrated.sessions[0].messages.filter((m) => m.text === first.text).length, 1);
  raw = healthyRaw;

  let resolveLate;
  const late = page(() => new Promise((resolve) => { resolveLate = resolve; }));
  const pendingClear = late.sendMessage('另一页即将清空的提问');
  const clearer = page();
  clearer.clearMessages();
  resolveLate({ text: '清空之后才到达的回答' });
  assert.equal(await pendingClear, null);
  assert.match(late.reserveError, /已被另一页删除或清空/);
  saved = readReserveStore(storage);
  assert.equal(saved.sessions.length, 1);
  assert.ok(!saved.sessions.flatMap((s) => s.messages).some((m) => /另一页即将清空|清空之后才到达/.test(m.text)));

  let resolveDeleted;
  const lateDelete = page(() => new Promise((resolve) => { resolveDeleted = resolve; }));
  const oldSessionId = lateDelete.getActiveReserveSession().id;
  const pendingDelete = lateDelete.sendMessage('已删除会话的提问');
  const owner = page();
  owner.createNewReserveSession('保留的新会话');
  owner.deleteSession(oldSessionId);
  resolveDeleted({ text: '已删除会话的迟到回答' });
  assert.equal(await pendingDelete, null);
  saved = readReserveStore(storage);
  assert.ok(!saved.sessions.some((s) => s.id === oldSessionId), '已删除会话不得被迟到回复复活');
  assert.ok(saved.sessions.some((s) => s.title === '保留的新会话'));
  assert.ok(!saved.sessions.flatMap((s) => s.messages).some((m) => /已删除会话/.test(m.text)));
});

test('英雄形态二次回归：可选英雄的重做形态严格跟随比赛服生效补丁', () => {
  const poolAt = (date) => buildStageChampionPool(champions, calendar.resolve(date).stage);
  assert.doesNotMatch(poolAt('2018-06-27').byId.Aatrox.active_form, /天神下凡/);
  assert.match(poolAt('2018-07-04').byId.Aatrox.active_form, /天神下凡/);
  assert.match(poolAt('2016-11-16').byId.Leblanc.active_form, /经典瞬发QR/);
  assert.match(poolAt('2016-11-17').byId.Leblanc.active_form, /延迟印记/);

  for (let t = Date.UTC(2016, 0, 1); t < Date.UTC(2020, 0, 1); t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10);
    const stage = calendar.resolve(date).stage;
    const mechanics = resolveActiveRiftMechanics(date, stage);
    const effectiveOrdinal = patchToOrdinal(mechanics.effectivePatch);
    const pool = buildStageChampionPool(champions, stage);
    for (const champ of Object.values(pool.byId)) {
      if (champ.status === 'NOT_RELEASED') continue;
      const expected = resolveChampionEraForm(champions[champ.id], effectiveOrdinal).form;
      assert.equal(champ.active_form, expected, `${date} ${champ.id} 形态应与比赛服补丁一致`);
    }
  }
});

test('整备台二次回归：6.22 起换巨像，9.23 起征服者说明改为十层无真伤', () => {
  const schemaAt = (date) => getLoadoutSchemaForStage(calendar.resolve(date).stage);
  const keysAt = (date) => schemaAt(date).trees.flatMap((tree) => tree.keystones.map((key) => key.id));
  const gragasAt = (date) => {
    const stage = calendar.resolve(date).stage;
    return createDefaultSlotLoadout({ lockedChampId: 'Gragas', assignedRole: 'Jungle' }, stage, champions.Gragas);
  };

  assert.equal(keysAt('2016-11-16').includes('strength_of_the_ages'), true);
  assert.equal(keysAt('2016-11-16').includes('courage_of_the_colossus'), false);
  assert.equal(gragasAt('2016-11-16').keystoneId, 'strength_of_the_ages');
  assert.equal(keysAt('2016-11-17').includes('strength_of_the_ages'), false);
  assert.equal(keysAt('2016-11-17').includes('courage_of_the_colossus'), true);
  assert.equal(gragasAt('2016-11-17').keystoneId, 'courage_of_the_colossus');
  assert.match(formatSlotLoadoutDirective(gragasAt('2016-11-17'), calendar.resolve('2016-11-17').stage), /巨像的勇气/);

  const jan2017 = schemaAt('2017-01-01');
  assert.equal(jan2017.season, 'S7');
  assert.ok(!keysAt('2017-01-01').includes('strength_of_the_ages'));
  assert.ok(keysAt('2017-01-01').includes('courage_of_the_colossus'));
  assert.equal(gragasAt('2017-01-01').keystoneId, 'courage_of_the_colossus');

  const s923 = schemaAt('2019-11-28');
  const precision = s923.trees.find((tree) => tree.id === 'PRECISION');
  const conqueror = precision.keystones.find((key) => key.id === 'conqueror');
  assert.match(precision.desc, /9\.23.*十层.*无真实伤害/);
  assert.match(conqueror.shortDesc, /9\.23.*10 层.*已移除真实伤害/);
  assert.doesNotMatch(conqueror.shortDesc, /5 层|9\.4–9\.22|战斗 4 秒/);

  for (let t = Date.UTC(2016, 0, 1); t < Date.UTC(2020, 0, 1); t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10);
    const stage = calendar.resolve(date).stage;
    const ordinal = patchToOrdinal(getActiveRealmPatches(date, stage).TR.patch);
    const schema = getLoadoutSchemaForStage(stage);
    const keys = schema.trees.flatMap((tree) => tree.keystones.map((key) => key.id));
    if (ordinal >= 622 && ordinal < 722) {
      assert.ok(!keys.includes('strength_of_the_ages'), `${date} 6.22 后时光之力应已被替换`);
      assert.ok(keys.includes('courage_of_the_colossus'), `${date} 应提供巨像的勇气`);
      assert.notEqual(createDefaultSlotLoadout({ lockedChampId: 'Gragas', assignedRole: 'Jungle' }, stage, champions.Gragas).keystoneId,
        'strength_of_the_ages');
    }
    if (ordinal >= 923) {
      const conq = schema.trees.find((tree) => tree.id === 'PRECISION').keystones.find((key) => key.id === 'conqueror');
      assert.match(conq.shortDesc, /10 层/, `${date} 征服者应为 10 层版本`);
      assert.match(conq.shortDesc, /已移除真实伤害/, `${date} 征服者不得保留真伤`);
    }
  }
});

test('战术储备空白双页回归：尚未落盘的两个页面同时发送仍完整保留各自问答', async () => {
  let raw = null;
  const storage = {
    getItem: () => raw,
    setItem: (_key, value) => { raw = value; },
  };
  const page = () => new TacticalBoard({
    storage,
    requestReply: async ({ messages }) => {
      const text = messages.filter((m) => m.role === 'user').at(-1)?.text || '';
      return { text: `reply-${text}` };
    },
  });
  const boardA = page();
  const boardB = page();
  assert.notEqual(boardA.getActiveReserveSession().id, boardB.getActiveReserveSession().id);

  const [replyA, replyB] = await Promise.all([boardA.sendMessage('A'), boardB.sendMessage('B')]);
  assert.equal(replyA?.text, 'reply-A');
  assert.equal(replyB?.text, 'reply-B');
  let saved = readReserveStore(storage);
  assert.equal(saved.sessions.length, 2, '两个空白页各自的问答都应保存，不能把另一页当成已删除会话');
  const aSession = saved.sessions.find((s) => s.messages.some((m) => m.text === 'A'));
  const bSession = saved.sessions.find((s) => s.messages.some((m) => m.text === 'B'));
  assert.deepEqual(aSession.messages.map((m) => m.text), ['A', 'reply-A']);
  assert.deepEqual(bSession.messages.map((m) => m.text), ['B', 'reply-B']);
  assert.equal(boardA.reserveError, '');
  assert.equal(boardB.reserveError, '');
  assert.equal(boardA.reserveStorageWarning, '');
  assert.equal(boardB.reserveStorageWarning, '');

  await boardA.sendMessage('A2');
  await boardB.sendMessage('B2');
  saved = readReserveStore(storage);
  assert.equal(saved.sessions.length, 2);
  assert.deepEqual(saved.sessions.find((s) => s.id === aSession.id).messages.map((m) => m.text),
    ['A', 'reply-A', 'A2', 'reply-A2']);
  assert.deepEqual(saved.sessions.find((s) => s.id === bSession.id).messages.map((m) => m.text),
    ['B', 'reply-B', 'B2', 'reply-B2']);
  assert.equal(new Set(saved.sessions.flatMap((s) => s.messages.map((m) => m.id))).size, 8);
});

test('战术储备写入失败回归：配额不足时保留迟到回答，存储恢复后补齐且不丢失', async () => {
  let raw = null;
  let blocked = false;
  const storage = {
    getItem: () => raw,
    setItem: (_key, value) => {
      if (blocked) throw new Error('QuotaExceededError');
      raw = value;
    },
  };
  const page = () => new TacticalBoard({
    storage,
    requestReply: async ({ messages }) => {
      const text = messages.filter((m) => m.role === 'user').at(-1)?.text || '';
      return { text: `reply-${text}` };
    },
  });

  const board = page();
  await board.sendMessage('Q1');
  blocked = true;
  const secondReply = await board.sendMessage('Q2');
  assert.equal(secondReply?.text, 'reply-Q2', '写入失败不能把正常的 AI 回答误判为会话已删除');
  assert.equal(board.reserveError, '');
  assert.deepEqual(board.getActiveReserveSession().messages.map((m) => m.text),
    ['Q1', 'reply-Q1', 'Q2', 'reply-Q2']);
  assert.match(board.reserveStorageWarning, /未能写入/);
  assert.deepEqual(readReserveStore(storage).sessions[0].messages.map((m) => m.text), ['Q1', 'reply-Q1']);

  blocked = false;
  const thirdReply = await board.sendMessage('Q3');
  assert.equal(thirdReply?.text, 'reply-Q3');
  const recovered = readReserveStore(storage).sessions[0].messages;
  assert.deepEqual(recovered.map((m) => m.text),
    ['Q1', 'reply-Q1', 'Q2', 'reply-Q2', 'Q3', 'reply-Q3']);
  assert.equal(new Set(recovered.map((m) => m.id)).size, 6);
  assert.equal(board.reserveStorageWarning, '');
  assert.equal(board.reserveError, '');
});

test('战术储备会话 ID 回归：两个独立模块实例同一毫秒创建的会话不会碰撞', async () => {
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const storeA = await import(`../ui/tactical_board_store.js?instance=a-${suffix}`);
  const storeB = await import(`../ui/tactical_board_store.js?instance=b-${suffix}`);
  const now = 1_797_333_000_000;
  const empty = { version: 1, activeSessionId: '', sessions: [] };
  const firstA = storeA.createReserveSession(empty, { now });
  const firstB = storeB.createReserveSession(empty, { now });
  const secondA = storeA.createReserveSession(empty, { now });
  assert.notEqual(firstA.session.id, firstB.session.id, '两个页面模块同一毫秒的会话 ID 必须不同');
  assert.notEqual(firstA.session.id, secondA.session.id, '同一页连续新建会话也必须不同');
  assert.equal(new Set([firstA.session.id, firstB.session.id, secondA.session.id]).size, 3);
});

test('战术储备新建会话写入失败回归：配额中断时切回旧会话后仍补齐新会话回答', async () => {
  let raw = null;
  let blocked = false;
  const storage = {
    getItem: () => raw,
    setItem: (_key, value) => {
      if (blocked) throw new Error('QuotaExceededError');
      raw = value;
    },
  };
  const board = new TacticalBoard({
    storage,
    requestReply: async ({ messages }) => {
      const text = messages.filter((m) => m.role === 'user').at(-1)?.text || '';
      return { text: `reply-${text}` };
    },
  });
  await board.sendMessage('old');
  const oldSessionId = board.getActiveReserveSession().id;

  blocked = true;
  const created = board.createNewReserveSession('new');
  const reply = await board.sendMessage('second');
  assert.equal(reply?.text, 'reply-second', '未成功写入的新会话不能把回答误判为已删除');
  assert.equal(board.reserveError, '');
  assert.deepEqual(board.getActiveReserveSession().messages.map((m) => m.text), ['second', 'reply-second']);
  assert.equal(readReserveStore(storage).sessions.some((s) => s.id === created.id), false);

  blocked = false;
  board.selectReserveSession(oldSessionId);
  const saved = readReserveStore(storage);
  const savedNew = saved.sessions.find((s) => s.id === created.id);
  assert.ok(savedNew, '恢复存储后新会话应完整补齐');
  assert.deepEqual(savedNew.messages.map((m) => m.text), ['second', 'reply-second']);
  assert.deepEqual(saved.sessions.find((s) => s.id === oldSessionId).messages.map((m) => m.text),
    ['old', 'reply-old']);
  assert.equal(board.reserveStorageWarning, '');
});

test('四服编年史二次回归：年末 b 版在各自生效日前保持后续版本，生效日才计入历史', () => {
  const tab = new CalendarTab({ timelineStages: timeline, worldbookPresets: presets, history, lplSchedule: schedule });
  const previousDate = (date) => new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const block = (html, id) => {
    const idx = html.indexOf(`data-sys-id="${id}"`);
    assert.notEqual(idx, -1, `缺少编年史条目 ${id}`);
    return html.slice(html.lastIndexOf('<article', idx), html.indexOf('</article>', idx));
  };
  for (const realm of ['PBE', 'TR', 'CN', 'KR']) {
    tab.metaRealm = realm;
    for (const patch of ['7.24b', '8.24b', '9.24b']) {
      const activeDate = getRealmDateForPatch(realm, patch);
      const beforeDate = previousDate(activeDate);
      const events = SYSTEM_PATCH_EVENTS.filter((ev) => ev.patch === patch);
      assert.ok(events.length > 0);
      const beforeHtml = tab.renderMetaAndMechanicsPanel(calendar.resolve(beforeDate).stage,
        buildStageChampionPool(champions, calendar.resolve(beforeDate).stage), beforeDate);
      const activeHtml = tab.renderMetaAndMechanicsPanel(calendar.resolve(activeDate).stage,
        buildStageChampionPool(champions, calendar.resolve(activeDate).stage), activeDate);
      for (const ev of events) {
        const before = block(beforeHtml, ev.id);
        assert.doesNotMatch(before, /is-applied/, `${realm} ${beforeDate} 不应提前应用 ${ev.id}`);
        assert.match(before, /is-future/);
        const active = block(activeHtml, ev.id);
        assert.match(active, /is-applied/, `${realm} ${activeDate} 应已应用 ${ev.id}`);
        assert.doesNotMatch(active, /is-locked/);
      }
    }
  }
});
