import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createCustomProtagonist, swapBenchWithStarter } from '../engine/roster_manager.js';
import { resolveMatchPerspective } from '../engine/bp_board_state.js';
import { TeamsTab } from '../ui/tab_lpl_teams.js';

const load = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const presets = load('worldbook_presets');
const champions = load('champions');
const id = 'S8_IG';
const ig = presets.find(p => p.preset_id === id);
const stage = load('timeline_meta').find(s => s.id === 'S8_WORLDS');

function setup() {
  const tab = new TeamsTab();
  tab.selected = id;
  const saved = { currentDate: '2018-10-20', blueTeam: structuredClone(ig), teamOverrides: {} };
  const calls = { saves: 0, renders: 0, notice: '' };
  const options = {
    saved, champions, presets, stage,
    notify(msg) { calls.notice = msg; },
    persist() { calls.saves++; },
    refresh() { calls.renders++; },
  };
  return { tab, saved, calls, options };
}

function bindProfile(tab, options, profile, values) {
  const save = {};
  tab.profileModal = profile;
  const modal = {
    querySelector(s) {
      if (s === '[data-profile-save]') return save;
      const key = s.match(/data-profile-field="(\w+)"/)?.[1];
      return key ? { value: values[key] } : null;
    },
    querySelectorAll: () => [], addEventListener() {},
  };
  const form = { dataset: { teamForm: id } };
  tab.bind({
    querySelector: s => s === '[data-team-form]' ? form : s === '[data-player-profile-modal]' ? modal : null,
    querySelectorAll: () => [],
  }, options);
  return save.onclick;
}

for (const promoted of [false, true]) {
  test(`主角${promoted ? '首发' : '替补'}详情：阻止单独修改身份，普通编辑后仍能匹配 BP 视角`, () => {
    const { tab, saved, calls, options } = setup();
    createCustomProtagonist({ presets, saved, stage, schedule: [], currentDate: saved.currentDate,
      teamPresetId: id, ign: 'Alpha', role: 'Mid', residency: 'LPL' });
    if (promoted) {
      saved.teamOverrides[id] = swapBenchWithStarter(saved.blueTeam, 0, 'Mid', saved.currentDate).team;
      saved.blueTeam = structuredClone(saved.teamOverrides[id]);
    }
    const before = structuredClone(saved);
    const profile = promoted ? { kind: 'STARTER', role: 'Mid' } : { kind: 'BENCH', index: 0 };
    const fields = { ign: 'Alpha', residency: 'LPL', role: 'Mid', ovr: 96, bio: '游走' };
    const save = bindProfile(tab, options, profile, fields);
    const html = tab.renderPlayerProfileModal({ team: saved.blueTeam, champions, allPresets: presets, currentDate: saved.currentDate });
    assert.match(html, /data-profile-field="ign" readonly/);
    assert.match(html, /data-profile-field="residency" disabled/);
    for (const [ign, residency] of [['Beta', 'LPL'], ['Alpha', 'LCK'], ['alpha', 'LPL']]) {
      Object.assign(fields, { ign, residency });
      save();
      assert.match(calls.notice, /主角.*锁定/);
      assert.deepEqual(saved, before);
    }
    assert.equal(calls.saves, 0);
    fields.ign = 'Alpha';
    save();
    assert.equal(calls.saves, 1);
    const team = promoted ? saved.blueTeam : swapBenchWithStarter(saved.blueTeam, 0, 'Mid', saved.currentDate).team;
    assert.equal(team.players.Mid.bio, '游走');
    assert.equal(team.players.Mid.ovr, 96);
    assert.equal(team.players.Mid.joinedAtDate, saved.currentDate);
    assert.equal(team.worldbook_entry, before.blueTeam.worldbook_entry);
    assert.deepEqual(resolveMatchPerspective({ enabled: true }, saved.customProtagonist, team, null),
      { enabled: true, side: 'BLUE', role: 'Mid' });
  });
}

test('普通替补仍可更名；换人时清除旧选手的加盟日和本土化记录', () => {
  const { tab, saved, options } = setup();
  saved.teamOverrides[id] = structuredClone(ig);
  saved.teamOverrides[id].bench = [{ ign: 'Old', role: 'Mid', ovr: 80, residency: 'LCK',
    joinedAtDate: '2018-01-01', resident_since: '2018-02-02', resident_region: 'LPL' }];
  bindProfile(tab, options, { kind: 'BENCH', index: 0 }, { ign: 'New', role: 'Mid', ovr: 91, residency: 'LPL' })();
  assert.deepEqual(saved.blueTeam.bench[0], { ign: 'New', role: 'Mid', ovr: 91, residency: 'LPL', signatures: [] });
});

// 用真实的 bind 回调模拟大厅整页重绘：重绘后每一个输入框都是新节点。
function editor(ids) {
  const ctx = setup();
  const { tab, saved, options, calls } = ctx;
  const open = { dataset: { openChampPicker: 'PROFILE_STARTER:Top' } };
  const form = { dataset: { teamForm: id } };
  const confirm = {}, error = {}, close = {}, clear = {};
  const modal = {
    querySelector: s => ({ '[data-pool-confirm]': confirm, '[data-pool-error]': error, '[data-pool-clear]': clear })[s],
    querySelectorAll: s => s === '[data-pool-close]' ? [close] : [],
    addEventListener(event, cb) { this[event] = cb; },
  };
  const host = { querySelector: s => s === '[data-champ-picker-modal]' ? modal : null };
  const inputs = (sigs, text) => [
    { name: 'Top-signatures', value: sigs }, { name: 'worldbook', value: text }, { name: 'Mid-ovr', value: text },
    { dataset: { newBench: 'ign' }, value: text }, { dataset: { profileField: 'bio' }, value: text },
  ];
  let fields = inputs(ids, 'draft');
  options.refresh = () => {
    calls.renders++;
    fields = inputs(saved.blueTeam.players.Top.signatures.join(','), 'rendered');
  };
  tab.bind({
    querySelector: s => ({ '[data-team-form]': form, '[data-team-picker-host]': host, '[name="Top-signatures"]': fields[0] })[s],
    querySelectorAll: s => s === '[data-open-champ-picker]' ? [open] : s.includes('[data-team-form] [name]') ? fields : [],
  }, options);
  return { ...ctx, open: open.onclick, host, modal, close, clear, confirm, error, values: () => fields.map(f => f.value) };
}

test('英雄池：取消与 Esc 不重绘、不写入；确认只刷新对应英雄栏，草稿不进入存档', () => {
  const e = editor('jayce，Jayce');
  const draft = e.values();
  e.open();
  e.tab.champPicker.toggleChampion('Ahri');
  e.close.onclick();
  e.open();
  e.modal.keydown({ key: 'Escape', stopPropagation() {} });
  assert.ok(e.host.hidden && !e.tab.champPicker.isOpen);
  assert.equal(e.calls.renders, 0);
  assert.equal(e.calls.saves, 0);
  assert.deepEqual(e.values(), draft);
  e.open();
  e.tab.champPicker.toggleChampion('Aatrox');
  e.confirm.onclick();
  assert.equal(e.calls.renders, 1);
  assert.equal(e.calls.saves, 1);
  assert.deepEqual(e.values(), ['Jayce,Aatrox', ...draft.slice(1)]);
  assert.deepEqual(e.saved.blueTeam.players.Top.signatures, ['Jayce', 'Aatrox']);
  assert.equal(e.saved.teamOverrides[id].worldbook_entry, ig.worldbook_entry);
  assert.notEqual(e.saved.blueTeam.players.Top.bio, 'draft');
});

test('英雄池：未知 ID、继承属性均不能提交；修正后允许确认', () => {
  const e = editor('Jayce,NotAChampion,constructor,__proto__');
  e.open();
  assert.match(e.error.textContent, /NotAChampion、constructor、__proto__/);
  assert.equal(e.confirm.disabled, true);
  e.confirm.onclick();
  assert.equal(e.calls.saves, 0);
  assert.ok(e.tab.champPicker.isOpen);
  assert.deepEqual(e.saved.teamOverrides, {});
  e.clear.onclick();
  assert.equal(e.error.hidden, true);
  assert.equal(e.confirm.disabled, false);
  e.tab.champPicker.toggleChampion('Jayce');
  e.confirm.onclick();
  assert.equal(e.calls.saves, 1);
  assert.deepEqual(e.saved.teamOverrides[id].players.Top.signatures, ['Jayce']);
});
