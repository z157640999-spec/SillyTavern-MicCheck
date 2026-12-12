import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { AppShell } from '../ui/app_shell.js';
import { apiPresetKeyId } from '../ui/client_util.js';
import { calibrateTimelineOnDateChange, createCustomProtagonist, removeCustomProtagonist, swapBenchWithStarter } from '../engine/roster_manager.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { createBPBoardState } from '../engine/bp_board_state.js';
import { requestAICoachMove } from '../engine/ai_coach_client.js';

const data = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const options = {
  championsDict: data('champions'), timelineStages: data('timeline_meta'), worldbookPresets: data('worldbook_presets'),
  calendarData: data('calendar_config'), lplSchedule: [], tournamentHistory: {}, mountRoot: {},
};
const app = () => new AppShell(options);
function storageFor(t) {
  const records = new Map();
  const storage = {
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
    removeItem: (key) => records.delete(key),
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => previous ? Object.defineProperty(globalThis, 'localStorage', previous) : delete globalThis.localStorage);
  return storage;
}

const tactics = '手写战术：中野先手。\n【转会锁定至赛季末】保留这笔交易。';
const stage = options.timelineStages.find((s) => s.id === 'S7_WORLDS');
const team = (id) => structuredClone(options.worldbookPresets.find((p) => p.preset_id === id));
const presets = [
  { ...team('S7_SKT'), worldbook_entry: tactics, stage_ids: ['S7_MSI'] },
  { ...team('S7_SKT'), worldbook_entry: tactics, preset_id: 'skt_later', stage_ids: [stage.id] },
  team('S7_RNG'),
];
function join(saved, teamPresetId = 'S7_SKT', ign = 'OldHero42') {
  return createCustomProtagonist({
    saved, presets, stage: { id: 'S7_MSI' }, timelineStages: options.timelineStages, currentDate: '2017-05-18',
    schedule: [], teamPresetId, ign, bio: `BIO_${ign}`, residency: 'LCK',
  });
}
function roster() {
  const saved = app().config;
  [saved.blueTeam, saved.redTeam] = structuredClone(presets);
  join(saved);
  assert.deepEqual(saved.customProtagonist.affectedPresetIds, ['S7_SKT', 'skt_later']);
  return saved;
}

test('P2-1：移除替补后重载，快速与战略请求均不再带主角词条，保留手写战术和转会记录', async (t) => {
  storageFor(t);
  const first = app();
  first.config = roster();
  first.persist();
  const reopened = app();
  assert.match(reopened.config.redTeam.worldbook_entry, /BIO_OldHero42/);
  removeCustomProtagonist({ saved: reopened.config, presets });
  reopened.persist();
  const saved = app().config;
  const stagePool = buildStageChampionPool(options.championsDict, stage, '2017-10-28');
  const board = createBPBoardState({ stagePool, blueTeam: saved.blueTeam, redTeam: saved.redTeam });
  const prompts = [];
  t.mock.method(globalThis, 'fetch', async (_, { body }) => {
    prompts.push(JSON.parse(body).messages[1].content);
    return Response.json({ choices: [{ message: { content: '{"championIds":["Galio"]}' } }] });
  });
  for (const thinkingMode of ['fast', 'strategic']) {
    await requestAICoachMove(board, 'BLUE', { mode: 'openai_compat', baseUrl: 'https://example.invalid/v1', model: 'mock', thinkingMode });
  }
  assert.equal(prompts.length, 2);
  for (const prompt of prompts) {
    assert.ok(!/OldHero42|BIO_OldHero42|自定义主角 ·/.test(prompt), '请求中残留已删除主角');
    assert.ok(prompt.includes('手写战术') && prompt.includes('保留这笔交易'));
  }
  for (const profile of [saved.blueTeam, saved.redTeam, ...Object.values(saved.teamOverrides)]) {
    assert.equal(profile.worldbook_entry, tactics);
    assert.ok(!profile.bench.some((p) => p.isCustomProtagonist));
  }
});

test('P2-1：旧档晋升首发再换角色，只删除所属队伍的完整自动段，不按昵称删除正文', (t) => {
  storageFor(t);
  const saved = roster();
  // v4.3.4 没有自动段元数据，固定其原始文本，防止生成和匹配一起变更时误通过。
  delete saved.customProtagonist.worldbookNote;
  assert.equal(saved.blueTeam.worldbook_entry, `${tactics}\n【自定义主角 · 2017-05-18 替补加盟（锁定至 2017-11-21）】OldHero42（中单 · OVR 85 · LCK）以替补身份加入 SKT，可与队内同位置首发随时互换；人设与打法：BIO_OldHero42。`);
  const promoted = swapBenchWithStarter(saved.blueTeam, 0).team;
  const handwritten = '\nOldHero42 是手写战术中的示例，不能删除。';
  promoted.worldbook_entry += handwritten;
  saved.blueTeam = structuredClone(promoted);
  saved.teamOverrides.S7_SKT = promoted;
  const unrelated = { ...presets[2], preset_id: 'unrelated', worldbook_entry: promoted.worldbook_entry };
  saved.teamOverrides.unrelated = structuredClone(unrelated);
  join(saved, 'S7_RNG', 'NextHero');
  assert.equal(saved.blueTeam.players.Mid.ign, presets[0].players.Mid.ign);
  assert.equal(saved.blueTeam.worldbook_entry, tactics + handwritten);
  assert.equal(saved.teamOverrides.skt_later.worldbook_entry, tactics);
  assert.equal(saved.teamOverrides.unrelated.worldbook_entry, unrelated.worldbook_entry);
  assert.match(saved.teamOverrides.S7_RNG.worldbook_entry, /BIO_NextHero/);
});

test('P2-1：战队页恢复默认同时清理后续赛段和已脱离预设的入座副本', (t) => {
  storageFor(t);
  const saved = roster();
  delete saved.redTeam.preset_id;
  saved.redTeam.worldbook_entry += '\n手写红方。';
  const reset = { dataset: { teamReset: 'S7_SKT' } };
  app().tabs.teams.bind({ querySelector: (s) => s === '[data-team-reset]' ? reset : null, querySelectorAll: () => [] },
    { saved, presets, persist() {}, refresh() {}, notify() {} });
  reset.onclick();
  assert.equal(saved.customProtagonist, null);
  assert.equal(saved.blueTeam.worldbook_entry, tactics);
  assert.equal(saved.redTeam.worldbook_entry, `${tactics}\n手写红方。`);
  assert.equal(saved.teamOverrides.skt_later.worldbook_entry, tactics);
});

test('P2-1：转会校准也清理自定义入座阵容，不能遗留旧主角词条', (t) => {
  storageFor(t);
  const saved = roster();
  delete saved.redTeam.preset_id;
  calibrateTimelineOnDateChange(saved, saved.customProtagonist.resetAtDate);
  assert.equal(saved.redTeam.worldbook_entry, tactics);
  assert.ok(!saved.redTeam.bench.some((p) => p.isCustomProtagonist));
});

test('P2-1：在战队表单替换主角首发时，旧词条不能被表单写回', (t) => {
  storageFor(t);
  const saved = roster();
  const promoted = swapBenchWithStarter(saved.blueTeam, 0).team;
  saved.teamOverrides.S7_SKT = promoted;
  const form = { dataset: { teamForm: 'S7_SKT' } };
  const values = { tag: 'SKT', name: 'SKT', coach: 'coach', worldbook: `${promoted.worldbook_entry}\n新手写内容。` };
  for (const [role, player] of Object.entries(promoted.players)) values[`${role}-ign`] = role === 'Mid' ? 'NewStarter' : player.ign;
  t.mock.method(globalThis, 'FormData', function () { return new Map(Object.entries(values)); });
  app().tabs.teams.bind({ querySelector: (s) => s === '[data-team-form]' ? form : null, querySelectorAll: () => [] },
    { saved, presets, persist() {}, refresh() {}, notify() {} });
  form.onsubmit({ preventDefault() {} });
  assert.equal(saved.customProtagonist, null);
  assert.equal(saved.blueTeam.players.Mid.ign, 'NewStarter');
  assert.equal(saved.teamOverrides.S7_SKT.worldbook_entry, `${tactics}\n新手写内容。`);
});

test('P2-1：已经手改的主角段落不能误删，设置页提示人工检查', (t) => {
  storageFor(t);
  const saved = roster();
  const edited = saved.teamOverrides.S7_SKT.worldbook_entry + '（教练手改）';
  saved.teamOverrides.S7_SKT.worldbook_entry = edited;
  saved.blueTeam.worldbook_entry = edited;
  let clear, notice;
  const button = { addEventListener: (_, fn) => { clear = fn; } };
  app().tabs.settings.bind({
    querySelector: (s) => s === '[data-protagonist-clear]' ? button : s === '[data-hub-launch]' ? {} : null,
    querySelectorAll: () => [],
  }, { saved, presets, persist() {}, refresh() {}, notify: (message) => { notice = message; } });
  clear();
  assert.equal(saved.teamOverrides.S7_SKT.worldbook_entry, edited);
  assert.match(notice, /检查.*世界书|世界书.*检查/);
});

const url1 = 'https://example.invalid/manual';
const url2 = 'https://example.invalid/preset';
const fake = ['fixture-manual-a', 'fixture-manual-b', 'fixture-preset', 'fixture-change'];
function keyFixture(t, manualUrl = url1) {
  const storage = storageFor(t);
  const target = app();
  const saved = target.config;
  const store = target.tabs.settings.apiKeyStore;
  Object.assign(saved.apiChannels.A, { baseUrl: manualUrl, apiKey: fake[0] });
  assert.ok(store.remember('A', manualUrl, fake[0]));
  assert.ok(store.remember('B', url2, fake[1]));
  assert.ok(store.rememberPreset('p', url2, fake[2]));
  saved.apiPresets = [{ id: 'p', baseUrl: url2, model: 'mock', name: '预设' }];
  const select = { dataset: { apiPresetSelect: 'A' }, value: 'p' };
  const key = { dataset: { api: 'A.apiKey' } };
  const address = { dataset: { api: 'A.baseUrl' } };
  const remember = { dataset: { rememberApiKey: 'A' }, checked: false };
  const clear = { dataset: { clearApiKey: 'A' } };
  const status = {};
  const controls = {
    '[data-launch-issues]': {}, '[data-hub-launch]': {}, '[data-api="A.apiKey"]': key,
    '[data-api-key-status="A"]': status, '[data-remember-api-key="A"]': remember,
    '[data-api-preset-select]': [select], '[data-api]': [key, address],
    '[data-remember-api-key]': [remember], '[data-clear-api-key]': [clear],
  };
  target.tabs.settings.bind({ querySelector: (s) => controls[s] ?? null, querySelectorAll: (s) => controls[s] ?? [] },
    { saved, stage: target.stage, presets: target.profiles, persist: () => target.persist() });
  select.onchange();
  assert.ok(saved.apiChannels.A.apiKey === fake[2]);
  return { storage, saved, key, address, remember, clear, status, store };
}

for (const action of ['编辑', '取消记住', '清除']) {
  test(`P2-2：${action}预设 Key 不误删同通道另一地址或另一通道的记录`, (t) => {
    const { storage, saved, key, remember, clear, status, store } = keyFixture(t);
    if (action === '编辑') { key.value = fake[3]; key.oninput(); }
    if (action === '取消记住') remember.onchange();
    if (action === '清除') clear.onclick();
    const sessionValue = action === '编辑' ? fake[3] : action === '清除' ? '' : fake[2];
    assert.ok(saved.apiChannels.A.apiKey === sessionValue && store.loadPreset('p', url2) === sessionValue);
    const fresh = app();
    assert.ok(!fresh.config.apiChannels.A.apiKey, '未记住的预设不恢复 Key');
    assert.ok(fresh.tabs.settings.apiKeyStore.load('A', url1) === fake[0], '手动副本丢失');
    assert.ok(fresh.tabs.settings.apiKeyStore.load('B', url2) === fake[1]);
    const publicData = [status.textContent, storage.getItem('st_miccheck_v3_config'), storage.getItem('st_miccheck_v4_preferences')].join('');
    assert.ok(!fake.some((value) => publicData.includes(value)));
  });
}

test('P2-2：同端点取消记住仅删除预设，显式清除才一并删除同通道手动副本', (t) => {
  const { remember, clear, store } = keyFixture(t, 'https://EXAMPLE.invalid:443/preset///');
  remember.onchange();
  assert.ok(store.load('A', url2) === fake[0]);
  clear.onclick();
  assert.ok(!store.load('A', url2) && !store.loadPreset('p', url2));
  assert.ok(store.load('B', url2) === fake[1]);
});

test('P2-2：只有预设删除失败时仍尝试手动副本，不能假报成功或暴露错误中的 Key', (t) => {
  const { storage, clear, status, store } = keyFixture(t, url2);
  const remove = storage.removeItem;
  storage.removeItem = (name) => {
    if (name.includes('_preset_')) throw new Error(fake[2]);
    remove(name);
  };
  clear.onclick();
  assert.ok(!store.load('A', url2));
  assert.ok(app().config.apiChannels.A.apiKey === fake[2]);
  assert.ok(/失败|无法|未能/.test(status.textContent) && !status.textContent.includes(fake[2]));
});

test('P2-2：另一个页面已将同 ID 预设改到别处，清除时未命中不冒报成功', (t) => {
  const { clear, status, store } = keyFixture(t);
  const other = app().tabs.settings.apiKeyStore;
  other.rememberPreset('p', url1, fake[3]);
  clear.onclick();
  assert.ok(!store.loadPreset('p', url2));
  assert.ok(app().tabs.settings.apiKeyStore.loadPreset('p', url1) === fake[3]);
  assert.ok(status.textContent.includes('未找到'));
});

test('P2-2：编辑时删除失败，不得将新会话 Key 错标为已保存', (t) => {
  const { storage, key, remember, status, store } = keyFixture(t);
  storage.removeItem = () => { throw new Error(fake[2]); };
  key.value = fake[3];
  key.oninput();
  assert.equal(remember.checked, false);
  assert.ok(store.loadPreset('p', url2) === fake[3]);
  assert.ok(app().config.apiChannels.A.apiKey === fake[2]);
  assert.ok(status.textContent.includes('未能') && !status.textContent.includes(fake[2]));
});

test('P2-2：无效地址不能互认，切换地址后清除不影响旧预设或其他地址手动 Key', (t) => {
  const { address, clear, saved, store } = keyFixture(t);
  const invalid = 'https://example.invalid/?query=yes';
  address.value = invalid;
  address.oninput();
  assert.ok(!saved.apiChannels.A.apiKey);
  clear.onclick();
  assert.ok(store.load('A', url1) === fake[0] && store.loadPreset('p', url2) === fake[2]);
  assert.equal(apiPresetKeyId({ id: 'p', baseUrl: invalid }, invalid), '');
});
