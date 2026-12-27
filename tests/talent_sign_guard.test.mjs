import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { AppShell } from '../ui/app_shell.js';
import { TalentMarketTab } from '../ui/tab_talent_market.js';
import { getTalentPassports } from '../engine/talent_pool/index.js';

const presets = JSON.parse(fs.readFileSync(new URL('../data/worldbook_presets.json', import.meta.url), 'utf8'));
const timeline = JSON.parse(fs.readFileSync(new URL('../data/timeline_meta.json', import.meta.url), 'utf8'));

function isInSeasonRoster(ign, season = 'S6') {
  const key = String(ign || '').trim().toLowerCase();
  if (!key) return false;
  return presets
    .filter((preset) => preset.season === season)
    .some((preset) => Object.values(preset.players || {})
      .some((player) => String(player?.ign || '').trim().toLowerCase() === key)
      || (preset.bench || []).some((player) => String(player?.ign || '').trim().toLowerCase() === key));
}

function createSigningShell() {
  const messages = [];
  const shell = Object.create(AppShell.prototype);
  shell.presets = presets;
  shell.config = { teamOverrides: {}, blueTeam: null, redTeam: null };
  shell.selection = {
    stage: timeline.find((stage) => stage.id === 'S6_SUMMER_REG') || timeline[0],
    currentDate: '2016-07-15',
  };
  shell.isSeriesInProgress = () => true;
  shell.notify = (message) => { messages.push(message); };
  shell.persist = () => {};
  shell.render = () => {};
  return { shell, messages };
}

test('人才市场只为未入册选手显示签入按钮，现役待补选手仍可签入', () => {
  const allS6 = getTalentPassports({ seasonView: 'S6', showStarters: true });
  const activePlaced = allS6.find((member) => member.state === 'ACTIVE' && isInSeasonRoster(member.ign, 'S6'));
  const activeMissing = allS6.find((member) => member.state === 'ACTIVE' && !isInSeasonRoster(member.ign, 'S6'));
  const amateur = allS6.find((member) => member.state === 'AMATEUR');
  assert.ok(activePlaced, 'S6 应至少有一名已入册的现役选手');
  assert.ok(activeMissing, 'S6 应至少有一名数据中现役但预设未入册的选手');
  assert.ok(amateur, 'S6 应至少有一名未来新秀');

  const market = new TalentMarketTab();
  market.showStarters = true;
  const html = market.render({ saved: { currentDate: '2016-07-01' }, presets, allPresets: presets });
  const signButton = (member) => html.includes(`data-talent-toggle-sign="${member.uid}"`);

  assert.equal(signButton(activePlaced), false, '已在本赛季阵容中的选手不应再显示签入按钮');
  assert.equal(signButton(activeMissing), true, '未入册的现役选手仍应可签入，不能只按 ACTIVE 一刀切');
  assert.equal(signButton(amateur), true, '未入册新秀仍应可签入');
});

test('人才市场签入会拦截跨队重复，并允许未入册选手正常签入', () => {
  const { shell, messages } = createSigningShell();
  const target = presets.find((preset) => preset.preset_id === 'S6_RNG_SUMMER');
  const source = presets.find((preset) => preset.preset_id === 'S6_EDG');
  const existing = source?.bench?.find((player) => String(player?.ign || '').toLowerCase() === 'fireloli')
    || source?.bench?.[0]
    || Object.values(source?.players || {})[0];
  assert.ok(target && source && existing, '测试预设或 EDG 选手缺失');

  const blocked = AppShell.prototype.signTalentPlayer.call(shell, {
    player: { ign: existing.ign, role: existing.role, ovr: 80, state: 'ACTIVE' },
    targetPresetId: target.preset_id,
  });
  assert.equal(blocked.ok, false, '已在本赛季其他预设中的选手不应被重复签入');
  assert.equal(blocked.reason, 'already_rostered');
  assert.equal(shell.config.teamOverrides[target.preset_id], undefined);
  assert.match(messages.at(-1) || '', /不能重复签入/);

  let uniqueIgn = 'AuditRookieS6';
  while (isInSeasonRoster(uniqueIgn, 'S6')) uniqueIgn += 'X';
  const signed = AppShell.prototype.signTalentPlayer.call(shell, {
    player: { ign: uniqueIgn, role: 'Mid', ovr: 82, residency: 'LPL', signatures: ['Ahri'], state: 'ACTIVE' },
    targetPresetId: target.preset_id,
  });
  assert.equal(signed.ok, true);
  assert.ok(signed.team.bench.some((player) => player.ign === uniqueIgn));

  const duplicate = AppShell.prototype.signTalentPlayer.call(shell, {
    player: { ign: uniqueIgn, role: 'Mid', ovr: 82, state: 'ACTIVE' },
    targetPresetId: source.preset_id,
  });
  assert.equal(duplicate.ok, false, '同一选手不应能同时签入本赛季两支队伍');
  assert.equal(duplicate.reason, 'already_rostered');
});
