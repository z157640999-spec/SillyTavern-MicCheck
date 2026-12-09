import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { classifyAudioEntry, parseAudioZipArchive } from '../ui/audio_zip_import.js';
import {
  clearImportedAudioPools,
  dispose as disposeSound,
  getCurrentAnthem,
  getCurrentBpBgmTrack,
  importAudioZipArchive,
  setGlobalSoundEnabled,
  stopAnthem,
  stopBpBgm,
} from '../ui/bp_sound.js';
import { SettingsTab } from '../ui/tab_settings_launch.js';
import { PureBPStage } from '../ui/pure_bp_stage.js';
import { CalendarTab } from '../ui/tab_calendar_draw.js';
import { TeamsTab } from '../ui/tab_lpl_teams.js';
import { createSeededRng, drawWorldsKnockoutBracket } from '../engine/tournament_draw_scripts.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';

const loadJson = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const championsDict = loadJson('champions');
const timelineStages = loadJson('timeline_meta');
const worldbookPresets = loadJson('worldbook_presets');
const lplSchedule = loadJson('lpl_schedule');
const tournamentHistory = loadJson('tournament_history');

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZip(entries) {
  const localChunks = [];
  const cdChunks = [];
  let localOffset = 0;

  for (const entry of entries) {
    const nameBytes = Buffer.from(entry.name, 'utf8');
    const flags = entry.flags ?? 0x0800;
    const rawData = Buffer.from(entry.data || 'MOCK_AUDIO');
    const sum = crc32(rawData);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(flags, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt32LE(sum, 14);
    localHeader.writeUInt32LE(rawData.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localChunks.push(localHeader, nameBytes, rawData);

    const cdHeader = Buffer.alloc(46);
    cdHeader.writeUInt32LE(0x02014b50, 0);
    cdHeader.writeUInt16LE(20, 4);
    cdHeader.writeUInt16LE(20, 6);
    cdHeader.writeUInt16LE(flags, 8);
    cdHeader.writeUInt16LE(0, 10);
    cdHeader.writeUInt32LE(sum, 16);
    cdHeader.writeUInt32LE(rawData.length, 20);
    cdHeader.writeUInt32LE(rawData.length, 24);
    cdHeader.writeUInt16LE(nameBytes.length, 28);
    cdHeader.writeUInt32LE(localOffset, 42);
    cdChunks.push(cdHeader, nameBytes);

    localOffset += 30 + nameBytes.length + rawData.length;
  }

  const cdBuffer = Buffer.concat(cdChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuffer.length, 12);
  eocd.writeUInt32LE(localOffset, 16);

  return new Uint8Array(Buffer.concat([...localChunks, cdBuffer, eocd]));
}

test('P2-1: classifyAudioEntry 倒序遍历目录优先采信最内层子目录，且跳过加密音频条目与拒绝 ZIP64', async () => {
  assert.equal(classifyAudioEntry('Worlds 2024 音乐/BP/track.mp3'), 'bp');
  assert.equal(classifyAudioEntry('英雄联盟主题曲合集/BP专用/rise_remix.mp3'), 'bp');
  assert.equal(classifyAudioEntry('BP音乐包/主题曲/song.mp3'), 'theme');

  const zipBytes = buildZip([
    { name: 'BP/encrypted.mp3', flags: 0x0801, data: 'ENCRYPTED_BYTES' },
    { name: 'BP/plain.mp3', flags: 0x0800, data: 'PLAIN_AUDIO' },
  ]);
  const parsed = await parseAudioZipArchive(zipBytes);
  assert.equal(parsed.entries.length, 1);
  assert.equal(parsed.entries[0].fileName, 'plain.mp3');
  assert.deepEqual(parsed.skippedEncrypted, ['encrypted.mp3']);

  // 构造 EOCD totalEntries = 0xFFFF 的 ZIP64 哨兵包
  const zip64 = buildZip([{ name: 'BP/a.mp3', data: 'AAA' }]);
  const view = new DataView(zip64.buffer, zip64.byteOffset, zip64.byteLength);
  view.setUint16(zip64.length - 12, 0xffff, true);
  await assert.rejects(() => parseAudioZipArchive(zip64), /ZIP64/);
});

test('P2-2: 设置页 BP 试听优先走导入曲池并触发刷新，主题曲试听在全局静音时仍可强制试听', async () => {
  const prevAudio = globalThis.Audio;
  const prevCreate = URL.createObjectURL;
  const prevRevoke = URL.revokeObjectURL;
  let seq = 0;
  URL.createObjectURL = () => `blob:mock-p2-${++seq}`;
  URL.revokeObjectURL = () => {};
  globalThis.Audio = class MockAudio {
    constructor(src) { this.src = src; this.loop = false; this.volume = 1; }
    addEventListener() {}
    removeEventListener() {}
    play() { return Promise.resolve(); }
    pause() {}
  };

  try {
    const zipBytes = buildZip([{ name: 'BP/CustomBP.mp3', data: 'BP_DATA' }]);
    await importAudioZipArchive(zipBytes, { archiveName: 'test.zip' });
    setGlobalSoundEnabled(false);

    const bgmBtn = Object.assign(new EventTarget(), { dataset: { soundPreview: 'bgm' }, textContent: '🎵 试听 BP 音乐' });
    const anthemRandBtn = Object.assign(new EventTarget(), { dataset: {} });
    const launchBtn = { disabled: false, onclick: null };
    const warnings = { textContent: '' };

    const mockRoot = {
      querySelector: (sel) => {
        if (sel === '[data-hub-launch]') return launchBtn;
        if (sel === '[data-launch-issues]') return warnings;
        if (sel === '[data-anthem-random]') return anthemRandBtn;
        return null;
      },
      querySelectorAll: (sel) => {
        if (sel === '[data-sound-preview]') return [bgmBtn];
        return [];
      },
    };

    const tab = new SettingsTab();
    let refreshed = 0;
    const notices = [];
    const saved = {
      blueTeam: worldbookPresets[0],
      redTeam: worldbookPresets[1],
      controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
      apiChannels: { A: { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini', temperature: 0.6 }, B: { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini', temperature: 0.6 } },
      povConfig: { enabled: true, side: 'BLUE', role: 'Mid' },
      enabledAnthems: ['S7'],
      enabledBpBgmIds: ['BP_01'],
      customAnthemUrls: {},
      soundEnabled: false,
    };

    tab.bind(mockRoot, {
      saved,
      stage: timelineStages[0],
      presets: worldbookPresets,
      bridgeAvailable: false,
      refresh: () => { refreshed += 1; },
      persist: () => {},
      notify: (msg) => notices.push(msg),
      updateSummary: () => {},
      setTeam: () => {},
      customize: () => {},
      launch: () => {},
    });

    bgmBtn.dispatchEvent(new Event('click'));
    assert.equal(getCurrentBpBgmTrack()?.isImportedPool, true, 'BP 试听应优先播放 ZIP 导入曲池');
    assert.equal(refreshed, 1, 'BP 试听后应触发 refresh 同步播放栏');

    anthemRandBtn.dispatchEvent(new Event('click'));
    assert.equal(getCurrentAnthem()?.id, 'S7', '全局静音状态下随机试听主题曲应通过 force:true 正常试听');
    assert.ok(notices.some((m) => /随机试听：S7/.test(m)));
  } finally {
    stopBpBgm({ immediate: true });
    stopAnthem({ immediate: true });
    disposeSound();
    setGlobalSoundEnabled(true);
    globalThis.Audio = prevAudio;
    URL.createObjectURL = prevCreate;
    URL.revokeObjectURL = prevRevoke;
  }
});

test('P2-3: 清空 ZIP 导入曲库后恢复暂停对局时自动重置失效 Blob 曲目', async () => {
  const prevAudio = globalThis.Audio;
  const prevCreate = URL.createObjectURL;
  const prevRevoke = URL.revokeObjectURL;
  let seq = 0;
  URL.createObjectURL = () => `blob:mock-resume-${++seq}`;
  URL.revokeObjectURL = () => {};
  globalThis.Audio = class MockAudio {
    constructor(src) { this.src = src; this.loop = false; this.volume = 1; }
    addEventListener() {}
    removeEventListener() {}
    play() { return Promise.resolve(); }
    pause() {}
  };

  try {
    setGlobalSoundEnabled(true);
    const zipBytes = buildZip([{ name: 'BP/ImportedTrack.mp3', data: 'BP_DATA' }]);
    await importAudioZipArchive(zipBytes, { archiveName: 'pack.zip' });

    const stage = new PureBPStage({
      championsDict,
      timelineStages,
      worldbookPresets,
      mountRoot: null,
    });
    const fakeOverlay = {
      classList: {
        hidden: false,
        contains: (cls) => cls === 'mc-hidden' && fakeOverlay.classList.hidden,
        remove: (cls) => { if (cls === 'mc-hidden') fakeOverlay.classList.hidden = false; },
        add: (cls) => { if (cls === 'mc-hidden') fakeOverlay.classList.hidden = true; },
      },
      querySelector: () => null,
      querySelectorAll: () => [],
    };
    stage.overlayEl = fakeOverlay;
    stage.ensureOverlay = () => {};
    stage.render = () => {};
    stage.settings = { soundEnabled: true, bgmEnabled: true, enabledBpBgmIds: ['BP_01'] };
    stage.board = { phase: 'DRAFTING' };
    stage.director = { paused: true, play() {} };
    stage.currentGameBgmTrack = {
      id: 'ZIP_BP_01',
      title: 'ImportedTrack',
      isImportedPool: true,
      url: 'blob:mock-resume-1',
    };

    clearImportedAudioPools();
    stage.resume();

    assert.notEqual(stage.currentGameBgmTrack?.isImportedPool, true, '清空导入曲库后恢复对局不应继续持有已失效导入曲目');
    assert.equal(stage.currentGameBgmTrack?.id, 'BP_01');
  } finally {
    disposeSound();
    globalThis.Audio = prevAudio;
    URL.createObjectURL = prevCreate;
    URL.revokeObjectURL = prevRevoke;
  }
});

test('P2-4: CalendarTab lazyPanels 仅渲染当前激活子面板，且手动结算支持含特殊字符 matchId', () => {
  const stage = timelineStages.find((s) => s.id === 'S7_SPRING_REG');
  const stagePool = buildStageChampionPool(championsDict, stage);
  const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule, history: tournamentHistory });

  const lazyCalHtml = tab.render(stage, stagePool, {}, '2017-01-19', {}, {}, null, '', null, { lazyPanels: true });
  assert.match(lazyCalHtml, /class="mc-syscal"/);
  assert.match(lazyCalHtml, /data-cal-panel="points" data-cal-panel-lazy="true" hidden/);
  assert.match(lazyCalHtml, /data-cal-panel="draw" data-cal-panel-lazy="true" hidden/);
  assert.doesNotMatch(lazyCalHtml, /📊 S7 LPL 春季常规赛积分榜/);

  // 手动结算含引号的特殊 matchId 不触发 querySelector SyntaxError
  const trickyId = 'MATCH_"SPECIAL"[1]';
  const scoreSelect = { dataset: { calManualScore: trickyId }, value: '2:1' };
  const winBtn = Object.assign(new EventTarget(), {
    dataset: { calSkipManualWin: trickyId, calSkipWinner: 'RNG' },
  });
  let skipped = null;
  tab.lplSchedule = [{ id: trickyId, blue: 'RNG', red: 'EDG', date: '2017-01-19' }];
  tab.renderedStage = stage;
  tab.bind(
    {
      querySelector: (sel) => {
        if (String(sel).includes('data-cal-manual-score')) {
          throw new Error('不应直接将未转义 matchId 拼入 querySelector');
        }
        return null;
      },
      querySelectorAll: (sel) => {
        if (sel === '[data-cal-skip-manual-win]') return [winBtn];
        if (sel === '[data-cal-manual-score]') return [scoreSelect];
        return [];
      },
    },
    { onSkipMatch: (match, choice) => { skipped = { match, choice }; } },
  );
  winBtn.dispatchEvent(new Event('click'));
  assert.equal(skipped?.choice?.score, '2:1');
  assert.equal(skipped?.choice?.winner, 'RNG');
});

test('P2-5: TeamsTab 转义替补异常 role 且恢复默认阵容缺省 fallback 不抛错', () => {
  const stage = timelineStages.find((s) => s.id === 'S7_SPRING_REG');
  const stagePool = buildStageChampionPool(championsDict, stage);
  const baseTeam = structuredClone(worldbookPresets.find((p) => p.preset_id === 'S7_RNG') || worldbookPresets[0]);
  baseTeam.bench = [{ ign: 'SubX', role: '<img src=x onerror=alert(1)>', ovr: 80, residency: 'LPL', signatures: [] }];

  const tab = new TeamsTab();
  tab.selected = baseTeam.preset_id;
  const html = tab.render({
    stage,
    stagePool,
    saved: {
      currentDate: '2017-01-19',
      blueTeam: baseTeam,
      redTeam: worldbookPresets[1],
      teamOverrides: { [baseTeam.preset_id]: baseTeam },
      showCrossEraPresets: false,
      rosterLedger: [],
    },
    presets: [baseTeam, worldbookPresets[1]],
  });
  assert.doesNotMatch(html, /<img src=x onerror=alert\(1\)>/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);

  // fallback 缺失时点击恢复默认不覆盖为 undefined
  const resetBtn = { dataset: { teamReset: 'MISSING_ID' }, onclick: null };
  const saved = {
    blueTeam: { preset_id: 'MISSING_ID', team_tag: 'OLD' },
    redTeam: { preset_id: 'OTHER', team_tag: 'OTH' },
    teamOverrides: { MISSING_ID: { preset_id: 'MISSING_ID' } },
  };
  tab.bind(
    {
      querySelector: (sel) => (sel === '[data-team-reset]' ? resetBtn : null),
      querySelectorAll: () => [],
    },
    {
      saved,
      stage,
      presets: [],
      champions: championsDict,
      refresh: () => {},
      notify: () => {},
      persist: () => {},
      setTeam: () => {},
    },
  );
  resetBtn.onclick();
  assert.equal(saved.blueTeam?.team_tag, 'OLD', '找不到 fallback 预设时不应将已入座战队覆盖为 undefined');
});

test('P2-6: drawWorldsKnockoutBracket 拒绝重复或缺失 A/B/C/D 小组', () => {
  const dupGroups = [
    { group: 'A', first: { teamId: 'T1' }, second: { teamId: 'T2' } },
    { group: 'A', first: { teamId: 'T3' }, second: { teamId: 'T4' } },
    { group: 'C', first: { teamId: 'T5' }, second: { teamId: 'T6' } },
    { group: 'D', first: { teamId: 'T7' }, second: { teamId: 'T8' } },
  ];
  assert.throws(
    () => drawWorldsKnockoutBracket(dupGroups, createSeededRng(12345)),
    /A\/B\/C\/D 四个不同的小组/,
  );
});
