import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bindCommittedSearch, copyText, createApiKeyStore, withoutApiKeys } from '../ui/client_util.js';
import { LoLClientBPApp } from '../ui/bp_client_app.js';
import { AppShell } from '../ui/app_shell.js';

const data = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const fixtures = { championsDict: data('champions'), timelineStages: data('timeline_meta'), worldbookPresets: data('worldbook_presets'), mountRoot: {} };

test('拼音组词期间不更新；确认后搜索完整中文', () => {
  const input = new EventTarget();
  const values = [];
  bindCommittedSearch(input, (value) => values.push(value));
  input.dispatchEvent(new Event('compositionstart'));
  input.value = 'huabanxie';
  input.dispatchEvent(new Event('input'));
  assert.deepEqual(values, []);
  input.value = '滑板鞋';
  input.dispatchEvent(new Event('compositionend'));
  assert.deepEqual(values, ['滑板鞋']);
});

test('非安全环境复制只有真正成功才返回成功', async () => {
  const failing = { writeText: async () => { throw new Error('Permission denied'); } };
  assert.equal(await copyText('正文', { clipboard: failing, doc: null }), false);
  const textarea = { style: {}, select() { this.selected = true; }, remove() { this.removed = true; } };
  const doc = { body: { appendChild: () => {} }, createElement: () => textarea, execCommand: () => false };
  assert.equal(await copyText('正文', { doc, clipboard: failing }), false);
  assert.equal(textarea.removed, true);
  doc.execCommand = () => textarea.selected;
  assert.equal(await copyText('正文', { doc, clipboard: failing }), true);
});

test('从旧 localStorage 清除 API Key，新密钥仅在内存', () => {
  const saved = { api: { apiKey: 'old-key', model: 'old-model' }, userSide: 'BLUE' };
  let persisted = JSON.stringify(saved);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => persisted, setItem: (_key, value) => { persisted = value; } } });
  try {
    const app = new LoLClientBPApp(fixtures);
    assert.equal(app.config.userSide, 'BLUE');
    assert.equal(app.config.api.apiKey, '');
    assert.equal(app.config.api.model, 'old-model');
    assert.ok(!persisted.includes('old-key'));
    app.config.api.apiKey = 'new-key';
    app.saveConfig();
    assert.ok(!persisted.includes('new-key'));
    assert.equal(app.config.api.apiKey, 'new-key');
    assert.deepEqual(withoutApiKeys({ apiChannels: { A: { apiKey: 'x', model: 'm' } } }), { apiChannels: { A: { model: 'm' } } });
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('A/B 通道仅在明确勾选后记住 Key，刷新恢复且换地址或清除不会串用', (t) => {
  const records = new Map();
  const storage = { getItem: (id) => records.get(id) ?? null, setItem: (id, value) => records.set(id, value), removeItem: (id) => records.delete(id) };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => previous ? Object.defineProperty(globalThis, 'localStorage', previous) : delete globalThis.localStorage);
  const fresh = () => new AppShell({ ...fixtures, tournamentHistory: {}, lplSchedule: [] });
  const bind = (app) => {
    const each = ['A', 'B'].map((id) => ({
      id, baseUrl: { dataset: { api: `${id}.baseUrl` } }, key: { dataset: { api: `${id}.apiKey` } },
      remember: { checked: false, dataset: { rememberApiKey: id } }, clear: { dataset: { clearApiKey: id } }, status: {},
    }));
    const nodes = new Map([['[data-launch-issues]', {}], ['[data-hub-launch]', {}]]);
    for (const { id, key, remember, status } of each) {
      nodes.set(`[data-api="${id}.apiKey"]`, key);
      nodes.set(`[data-remember-api-key="${id}"]`, remember);
      nodes.set(`[data-api-key-status="${id}"]`, status);
    }
    const lists = new Map([
      ['[data-api]', each.flatMap(({ baseUrl, key }) => [baseUrl, key])],
      ['[data-remember-api-key]', each.map(({ remember }) => remember)],
      ['[data-clear-api-key]', each.map(({ clear }) => clear)],
    ]);
    app.tabs.settings.bind({ querySelector: (selector) => nodes.get(selector) ?? null, querySelectorAll: (selector) => lists.get(selector) ?? [] }, {
      saved: app.config, stage: app.stage, presets: app.profiles, persist: () => app.persist(),
    });
    return each;
  };
  const fill = (input, value) => { input.value = value; input.oninput(); };
  const remember = (input, checked = true) => { input.checked = checked; input.onchange(); };
  const original = fresh();
  const [a, b] = bind(original);
  fill(a.baseUrl, 'https://alpha.example/v1');
  fill(b.baseUrl, 'https://beta.example/v1');
  fill(a.key, 'mock-only-A');
  fill(b.key, 'mock-only-B');
  assert.equal(fresh().config.apiChannels.A.apiKey, '', 'typing alone does not remember');
  remember(a.remember);
  remember(b.remember);
  assert.equal(a.remember.checked, true);
  assert.equal(b.remember.checked, true);
  assert.equal(records.has('st_miccheck_v3_config'), false, 'changing API settings does not write the career lane');
  assert.doesNotMatch(records.get('st_miccheck_v4_preferences'), /apiKey|mock-only/);

  const resumed = fresh();
  const [a2, b2] = bind(resumed);
  assert.equal(a2.key.value, 'mock-only-A');
  assert.equal(b2.key.value, 'mock-only-B');
  assert.doesNotMatch(resumed.tabs.settings.render({ saved: resumed.config, stage: resumed.stage, presets: resumed.profiles }), /mock-only/);
  remember(a2.remember, false);
  assert.equal(a2.key.value, 'mock-only-A', 'unchecking only forgets the stored copy');
  assert.equal(fresh().config.apiChannels.A.apiKey, '');
  remember(a2.remember);
  fill(a2.baseUrl, 'https://alpha.example/v1/');
  assert.equal(a2.key.value, 'mock-only-A', 'equivalent trailing slash preserves the binding');
  fill(a2.baseUrl, 'https://replacement.example/v1');
  assert.equal(a2.key.value, '');
  assert.equal(a2.remember.checked, false);
  assert.equal(fresh().config.apiChannels.A.apiKey, '');
  assert.equal(fresh().config.apiChannels.B.apiKey, 'mock-only-B');
  b2.clear.onclick();
  assert.equal(b2.key.value, '');
  assert.equal(b2.remember.checked, false);
  assert.equal(fresh().config.apiChannels.B.apiKey, '');
});

test('Key 绑定端点和通道，拒绝不安全地址并处理被禁用的浏览器存储', () => {
  const records = new Map();
  const store = createApiKeyStore({ getItem: (id) => records.get(id), setItem: (id, value) => records.set(id, value), removeItem: (id) => records.delete(id) });
  assert.equal(store.remember('A', 'http://not-loopback.example/v1', 'test-secret'), false);
  assert.equal(store.remember('A', 'https://user:pass@example.invalid/v1', 'test-secret'), false);
  assert.equal(store.remember('A', 'https://example.invalid/v1?token=x', 'test-secret'), false);
  assert.equal(store.remember('A', 'https://example.invalid/v1', 'test-secret'), true);
  assert.equal(store.load('B', 'https://example.invalid/v1'), '');
  assert.equal(store.load('A', 'https://example.invalid/other'), '');
  assert.equal(store.load('A', 'https://EXAMPLE.invalid/v1/'), 'test-secret');
  assert.equal(store.remember('B', 'http://127.0.0.1:8080/v1', 'test-local'), true);
  assert.equal(store.load('B', 'http://127.0.0.1:8080/v1'), 'test-local');
  assert.equal(store.forget('A'), true);
  assert.equal(store.load('A', 'https://example.invalid/v1'), '');
  const unavailable = () => { throw new Error('storage disabled'); };
  const disabled = createApiKeyStore({ getItem: unavailable, setItem: unavailable, removeItem: unavailable });
  assert.equal(disabled.load('B', 'https://example.invalid/v1'), '');
  assert.equal(disabled.remember('B', 'https://example.invalid/v1', 'test-secret'), false);
  assert.equal(disabled.forget('B'), false);
});

test('异步回合更新不会覆盖摆盘弹窗或中断拼音组合', () => {
  const app = new LoLClientBPApp(fixtures);
  let renders = 0;
  app.render = () => { renders++; };
  app.activeModal = 'SETUP';
  app.renderCoachUpdate();
  assert.equal(renders, 0);
  app.activeModal = null;
  app.searchComposing = true;
  app.renderCoachUpdate();
  assert.ok(app.pendingCoachRender);
  assert.equal(renders, 0);
  app.searchComposing = false;
  app.renderCoachUpdate();
  assert.equal(renders, 1);
});
