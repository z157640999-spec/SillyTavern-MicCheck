import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bindCommittedSearch, copyText, withoutApiKeys } from '../ui/client_util.js';
import { LoLClientBPApp } from '../ui/bp_client_app.js';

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
