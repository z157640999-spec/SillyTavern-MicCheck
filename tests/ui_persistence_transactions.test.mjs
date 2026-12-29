import assert from 'node:assert/strict';
import test from 'node:test';

import { createApiKeyStore } from '../ui/client_util.js';
import { createHubStorage, readHubPreferences } from '../ui/hub_storage.js';
import { SettingsTab } from '../ui/tab_settings_launch.js';

const V3 = 'st_miccheck_v3_config';
const V4 = 'st_miccheck_v4_preferences';

function createStorage() {
  const records = new Map();
  return {
    records,
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => { records.set(key, String(value)); },
    removeItem: (key) => { records.delete(key); },
  };
}

function baseConfig() {
  return {
    currentDate: '2016-03-10',
    blueTeam: { team_tag: 'X' },
    redTeam: { team_tag: 'Y' },
    controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
    povConfig: { enabled: true, side: 'BLUE' },
    teamOverrides: {},
    soundEnabled: true,
    apiPresets: [],
    activeApiPresetIds: { A: '', B: '' },
    apiChannels: { A: { baseUrl: 'https://example.org/v1', model: 'demo', temperature: 0.6, apiKey: 'sk-test-fictional-123456' } },
    enableChannelB: false,
  };
}

function createBoundTab({ saved, persist, persistPreferences, persistLinked, keyStore = null }) {
  const messages = [];
  let refreshed = 0;
  const launchButton = { disabled: false };
  const warnings = { textContent: '' };
  const swapButton = {
    onclick: null,
    addEventListener(type, handler) { if (type === 'click') this.onclick = handler; },
  };
  const saveButton = { dataset: { apiPresetSave: 'A' }, onclick: null };
  const updateButton = { dataset: { apiPresetUpdate: 'A' }, onclick: null };
  const deleteButton = { dataset: { apiPresetDelete: 'A' }, onclick: null };
  const nameInput = { value: 'Audit preset' };
  const remember = { checked: true };
  const keyInput = { value: saved.apiChannels?.A?.apiKey || '' };
  const single = new Map([
    ['[data-hub-launch]', launchButton],
    ['[data-launch-issues]', warnings],
    ['[data-swap-seats]', swapButton],
    ['[data-api-preset-name="A"]', nameInput],
    ['[data-remember-api-key="A"]', remember],
    ['[data-api="A.apiKey"]', keyInput],
  ]);
  const lists = new Map([
    ['[data-api-preset-save]', [saveButton]],
    ['[data-api-preset-update]', [updateButton]],
    ['[data-api-preset-delete]', [deleteButton]],
  ]);
  const root = {
    querySelector: (selector) => single.get(selector) ?? null,
    querySelectorAll: (selector) => lists.get(selector) ?? [],
  };
  const tab = new SettingsTab(keyStore);
  tab.bind(root, {
    saved,
    stage: { id: 'S6_SPRING_REG', season: 'S6', currentDate: '2016-03-10' },
    presets: [],
    bridgeAvailable: false,
    seatDateIssues: () => [],
    persist,
    persistPreferences,
    persistLinked,
    refresh: () => { refreshed += 1; },
    notify: (message) => { messages.push(message); },
    updateSummary: () => {},
    setTeam: () => {},
    customize: () => {},
    launch: () => {},
  });
  return {
    tab, messages, launchButton, swapButton, saveButton, updateButton, deleteButton, keyInput, nameInput,
    get refreshed() { return refreshed; },
  };
}

test('设置页换边在偏好冲突时不改内存配置，也不落下半份存档', () => {
  const storage = createStorage();
  const initial = baseConfig();
  const first = createHubStorage(storage, initial);
  const second = createHubStorage(storage, initial);
  first.save({ ...initial, soundEnabled: false }, { preferencesOnly: true });
  const beforeV3 = storage.records.get(V3);
  const beforeV4 = storage.records.get(V4);
  const saved = structuredClone(initial);
  let receipt;
  const ui = createBoundTab({
    saved,
    persist: () => { receipt = second.save(saved); return receipt; },
    persistPreferences: () => { receipt = second.save(saved, { preferencesOnly: true }); return receipt; },
    persistLinked: () => { receipt = second.saveLinked(saved); return receipt; },
  });

  ui.swapButton.onclick();

  assert.equal(receipt.status, 'conflict');
  assert.equal(saved.blueTeam.team_tag, 'X');
  assert.equal(saved.redTeam.team_tag, 'Y');
  assert.deepEqual(saved.controllers, { BLUE: 'HUMAN', RED: 'LOCAL_SMART' });
  assert.equal(saved.povConfig.side, 'BLUE');
  assert.equal(storage.records.get(V3), beforeV3);
  assert.equal(storage.records.get(V4), beforeV4);
  assert.ok(ui.messages.some((message) => /换边未保存/.test(message)));
});

test('保存新 API 预设遇到偏好冲突时回滚预设，不记住密钥', () => {
  const storage = createStorage();
  const initial = baseConfig();
  const first = createHubStorage(storage, initial);
  const second = createHubStorage(storage, initial);
  first.save({ ...initial, soundEnabled: false }, { preferencesOnly: true });
  const saved = structuredClone(initial);
  const keyStore = createApiKeyStore(storage);
  let receipt;
  const ui = createBoundTab({
    saved,
    keyStore,
    persist: () => { receipt = second.save(saved); return receipt; },
    persistPreferences: () => { receipt = second.save(saved, { preferencesOnly: true }); return receipt; },
    persistLinked: () => { receipt = second.saveLinked(saved); return receipt; },
  });

  ui.saveButton.onclick();

  assert.equal(receipt.status, 'conflict');
  assert.equal(saved.apiPresets.length, 0);
  assert.equal(saved.activeApiPresetIds.A, '');
  assert.ok(ui.messages.some((message) => /API 预设未保存/.test(message)));
  assert.equal([...storage.records.values()].some((value) => value.includes('sk-test-fictional-123456')), false);
  assert.equal(readHubPreferences(storage).soundEnabled, false);
});

test('API 预设更新和删除遇到偏好冲突时也回滚，不动密钥', () => {
  const storage = createStorage();
  const initial = baseConfig();
  initial.apiPresets = [{
    id: 'preset-one', name: 'Original', baseUrl: 'https://example.org/v1', model: 'demo', temperature: 0.6,
  }];
  initial.activeApiPresetIds = { A: 'preset-one', B: '' };
  const first = createHubStorage(storage, initial);
  const second = createHubStorage(storage, initial);
  first.save({ ...initial, soundEnabled: false }, { preferencesOnly: true });
  const saved = structuredClone(initial);
  const keyStore = createApiKeyStore(storage);
  const ui = createBoundTab({
    saved,
    keyStore,
    persist: () => second.save(saved),
    persistPreferences: () => second.save(saved, { preferencesOnly: true }),
    persistLinked: () => second.saveLinked(saved),
  });

  ui.nameInput.value = 'Changed';
  ui.updateButton.onclick();
  assert.equal(saved.apiPresets[0].name, 'Original');
  assert.equal(saved.apiPresets[0].model, 'demo');
  assert.ok(ui.messages.some((message) => /API 预设未更新/.test(message)));

  ui.deleteButton.onclick();
  assert.equal(saved.apiPresets.length, 1);
  assert.equal(saved.apiPresets[0].id, 'preset-one');
  assert.equal(saved.activeApiPresetIds.A, 'preset-one');
  assert.ok(ui.messages.some((message) => /API 预设未删除/.test(message)));
  assert.equal([...storage.records.values()].some((value) => value.includes('sk-test-fictional-123456')), false);
});