import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { deflateRawSync } from 'node:zlib';

const loadJson = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const championsDict = loadJson('champions');
const timelineStages = loadJson('timeline_meta');
const worldbookPresets = loadJson('worldbook_presets');
const calendarData = loadJson('calendar_config');

import { parseAudioZipArchive } from '../ui/audio_zip_import.js';
import {
  BP_BGM_TRACKS,
  WORLDS_ANTHEMS,
  clearImportedAudioPools,
  clearMissingAudioCache,
  clearUploadedAnthemFile,
  clearUploadedBpTrackFile,
  dispose,
  getAudioPlaybackState,
  getCurrentAnthem,
  getCurrentBpBgmTrack,
  getImportedAudioPools,
  getManagedObjectUrlCount,
  importAudioFiles,
  importAudioZipArchive,
  isBpBgmPlaying,
  playNextAnthemTrack,
  playNextBpBgmTrack,
  playRandomMatchDayAnthem,
  setGlobalSoundEnabled,
  setUploadedAnthemFile,
  setUploadedBpTrackFile,
  startBpBgm,
  stopAnthem,
  stopBpBgm,
  subscribeAudioState,
} from '../ui/bp_sound.js';
import { AppShell } from '../ui/app_shell.js';
import { PureBPStage } from '../ui/pure_bp_stage.js';
import { SettingsTab } from '../ui/tab_settings_launch.js';

const THEME_FILES_16 = [
  'Warriors - Imagine Dragons.flac',
  'Worlds Collide - 英雄联盟、Nicki Taylor.flac',
  'Ignite (2016 League Of Legends World Championship) - Zedd.flac',
  'Legends Never Die (Single Version) - 英雄联盟、Against the Current.flac',
  'RISE 登峰造极境 (Remix) - 英雄联盟、BOBBY、Mako.flac',
  '涅槃 (Phoenix) - 英雄联盟.flac',
  '所向无前 (Take Over) (Ford. Remix) - 英雄联盟.flac',
  '不可阻挡 (Burn It All Down) - 英雄联盟.flac',
  "STAR WALKIN' (Explicit) - Lil Nas X.flac",
  '登神 (GODS) - Noli.flac',
  'Heavy Is the Crown - Linkin Park.flac',
  'Sacrifice (争) - 英雄联盟、G.E.M.邓紫棋.flac',
  'Know My Name (以我之名) - True Damage、英雄联盟、Sofia Reyes、Vic Mensa、Coco Jones、田小娟 (SOYEON)、i-dle (아이들).flac',
  'Silver Scrapes(As Featured In League Of Legends Season 2 World Championship) - Danny McCarthy.flac',
  'Numb - Linkin Park.flac',
  'Hybrid Worlds - Riot Games、Wes Borland.mp3',
];

const BP_FILES_10 = [
  'BLG Vs GEN (s16总决赛 第二局BP音乐) - 浠沥沥.mp3',
  'Face Off - Alexander Hitchens.mp3',
  'Going 4 Gold - Insturmental - LWatcher.mp3',
  'Let Em Know - Alexander Hitchens、Brandon Terrill Lowe.mp3',
  'Prevail - Lost Heroes、JayXTurbo、CFlow.mp3',
  'Re-Up - Chris Dececio、J Nolan.mp3',
  'Runaway - Glen Check.mp3',
  'Way Too Long - 高允贞.mp3',
  'Whole Lot of Money - Alexander Hitchens、Brandon Terrill Lowe.mp3',
  'Worlds 2023 - 紧跟党的思想.mp3',
];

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

/**
 * 构造真实二进制 ZIP 字节流（支持 Stored method=0 与 Deflate method=8，以及自定义文件名编码与标志位）
 */
function buildTestZip(entries) {
  const localChunks = [];
  const cdChunks = [];
  let localOffset = 0;

  for (const entry of entries) {
    const nameBytes = entry.nameBytes || Buffer.from(entry.name, 'utf8');
    const flags = (entry.flags ?? 0x0800) | (entry.descriptor ? 8 : 0); // UTF-8 bit 11
    const isDir = entry.name.endsWith('/');
    const rawData = isDir ? Buffer.alloc(0) : Buffer.from(entry.data || 'MOCK_AUDIO_FRAME');
    const method = isDir ? 0 : (entry.method ?? 0);
    const compressedData = method === 8 ? deflateRawSync(rawData) : rawData;
    const sum = isDir ? 0 : crc32(rawData);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(flags, 6);
    localHeader.writeUInt16LE(method, 8);
    const descriptor = Buffer.alloc(entry.descriptor === 'signed' ? 16 : entry.descriptor === 'unsigned' ? 12 : 0);
    if (descriptor.length) {
      const offset = descriptor.length - 12;
      if (offset) descriptor.writeUInt32LE(0x08074b50, 0);
      descriptor.writeUInt32LE(sum, offset);
      descriptor.writeUInt32LE(compressedData.length, offset + 4);
      descriptor.writeUInt32LE(rawData.length, offset + 8);
    } else {
      localHeader.writeUInt32LE(sum, 14);
      localHeader.writeUInt32LE(compressedData.length, 18);
      localHeader.writeUInt32LE(rawData.length, 22);
    }
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, nameBytes, compressedData, descriptor);

    const cdHeader = Buffer.alloc(46);
    cdHeader.writeUInt32LE(0x02014b50, 0);
    cdHeader.writeUInt16LE(20, 4);
    cdHeader.writeUInt16LE(20, 6);
    cdHeader.writeUInt16LE(flags, 8);
    cdHeader.writeUInt16LE(method, 10);
    cdHeader.writeUInt32LE(sum, 16);
    cdHeader.writeUInt32LE(compressedData.length, 20);
    cdHeader.writeUInt32LE(rawData.length, 24);
    cdHeader.writeUInt16LE(nameBytes.length, 28);
    cdHeader.writeUInt16LE(0, 30);
    cdHeader.writeUInt16LE(0, 32);
    cdHeader.writeUInt32LE(isDir ? 0x10 : 0, 38);
    cdHeader.writeUInt32LE(localOffset, 42);

    cdChunks.push(cdHeader, nameBytes);
    localOffset += 30 + nameBytes.length + compressedData.length + descriptor.length;
  }

  const cdBuffer = Buffer.concat(cdChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuffer.length, 12);
  eocd.writeUInt32LE(localOffset, 16);
  eocd.writeUInt16LE(0, 20);

  return new Uint8Array(Buffer.concat([...localChunks, cdBuffer, eocd]));
}

test('ZIP 解析器：同时支持 Stored 与 Deflate 压缩流、跳过非音频项，并 100% 精准归类 16 首主题曲与 10 首 BP 专用曲', async () => {
  const zipEntries = [
    { name: '游戏音乐/' },
    { name: '游戏音乐/readme.txt', data: '说明文档', method: 0 },
    { name: '__MACOSX/._Warriors - Imagine Dragons.flac', data: 'junk', method: 0 },
    ...THEME_FILES_16.map((name, i) => ({
      name: `游戏音乐/${name}`,
      data: `THEME_PAYLOAD_${i}_${name}`,
      method: i % 2 === 0 ? 0 : 8,
    })),
    ...BP_FILES_10.map((name, i) => ({
      name: `游戏音乐/${name}`,
      data: `BP_PAYLOAD_${i}_${name}`,
      method: i % 2 === 0 ? 8 : 0,
    })),
  ];

  const zipBytes = buildTestZip(zipEntries);
  const parsed = await parseAudioZipArchive(zipBytes);

  assert.equal(parsed.entries.length, 26, '应过滤目录与非音频文件，精准提取全部 26 首音频');
  assert.equal(parsed.themeEntries.length, 16, '16 首英雄联盟主题曲应全部归入 theme 池');
  assert.equal(parsed.bpEntries.length, 10, '10 首 BP 专用曲（含 Worlds 2023 - 紧跟党的思想.mp3）应全部归入 bp 池');

  assert.deepEqual(
    parsed.themeEntries.map((e) => e.fileName),
    THEME_FILES_16,
  );
  assert.deepEqual(
    parsed.bpEntries.map((e) => e.fileName),
    BP_FILES_10,
  );

  const flacEntry = parsed.themeEntries.find((e) => e.fileName.endsWith('.flac'));
  const mp3Entry = parsed.bpEntries.find((e) => e.fileName.endsWith('.mp3'));
  assert.equal(flacEntry?.mimeType, 'audio/flac');
  assert.equal(mp3Entry?.mimeType, 'audio/mpeg');
  assert.equal(await flacEntry.blob.text(), `THEME_PAYLOAD_0_${THEME_FILES_16[0]}`);
});

test('内置双曲库严格对齐 26 首曲目清单（16 首主题曲 + 10 首 BP 专用曲，不含已删旧曲目）', () => {
  assert.equal(WORLDS_ANTHEMS.length, 16, 'WORLDS_ANTHEMS 应严格包含 16 首英雄联盟主题曲');
  assert.equal(BP_BGM_TRACKS.length, 10, 'BP_BGM_TRACKS 应严格包含 10 首 BP 专用曲');

  // 保留原有 S6–S16 ID 兼容既有配置
  for (let s = 6; s <= 16; s += 1) {
    assert.ok(WORLDS_ANTHEMS.some((a) => a.id === `S${s}`), `WORLDS_ANTHEMS 应保留既有 ID: S${s}`);
  }
  assert.deepEqual(
    BP_BGM_TRACKS.map((t) => t.id),
    ['BP_01', 'BP_02', 'BP_03', 'BP_04', 'BP_05', 'BP_06', 'BP_07', 'BP_08', 'BP_09', 'BP_10'],
  );

  // 严格核对 16 首主题曲与 10 首 BP 专用曲清单（集合完全一致）
  assert.deepEqual(
    new Set(WORLDS_ANTHEMS.map((a) => a.sourceFile)),
    new Set(THEME_FILES_16),
    'WORLDS_ANTHEMS 清单必须与 16 首英雄联盟主题曲完全一致',
  );
  assert.deepEqual(
    new Set(BP_BGM_TRACKS.map((t) => t.sourceFile)),
    new Set(BP_FILES_10),
    'BP_BGM_TRACKS 清单必须与 10 首 BP 专用曲完全一致',
  );

  // 确认已删除的 8 首旧 BP 曲目不残留于内置曲库
  const removedOldTitles = [
    'High Jump',
    'Neon Anarchy',
    'Dragon Of The West',
    'Level Up',
    'Viper',
    'Always Ready',
    'Aerolite',
    'Crossroads',
  ];
  const allBuiltInTitles = new Set([...BP_BGM_TRACKS, ...WORLDS_ANTHEMS].map((t) => t.title));
  for (const oldTitle of removedOldTitles) {
    assert.equal(allBuiltInTitles.has(oldTitle), false, `已删除旧曲目不应残留于内置曲库：${oldTitle}`);
  }
});

test('ZIP 解析器：子目录分类规则优先于文件名，且兼容 Windows GBK 编码中文文件名', async () => {
  // GBK 字节序列："主题曲/涅盘.mp3" (D6F7=主 CCE2=题 C7FA=曲 2F=/ C4F9=涅 C5CC=盘)
  const gbkNameBytes = Buffer.from([
    0xd6, 0xf7, 0xcc, 0xe2, 0xc7, 0xfa, 0x2f,
    0xc4, 0xf9, 0xc5, 0xcc, 0x2e, 0x6d, 0x70, 0x33,
  ]);
  const zipBytes = buildTestZip([
    { name: 'BP专用曲/Warriors - Imagine Dragons.flac', data: 'BP_OVERRIDE', method: 8 },
    { name: 'gbk_placeholder', nameBytes: gbkNameBytes, flags: 0x0000, data: 'GBK_THEME', method: 0 },
  ]);

  const parsed = await parseAudioZipArchive(zipBytes);
  assert.equal(parsed.entries.length, 2);
  assert.equal(parsed.bpEntries.length, 1, '子目录名为 BP专用曲 时应优先归入 bp 池');
  assert.equal(parsed.bpEntries[0].fileName, 'Warriors - Imagine Dragons.flac');
  assert.equal(parsed.themeEntries.length, 1, 'GBK 编码的 主题曲/涅盘.mp3 应正确解码并归入 theme 池');
  assert.equal(parsed.themeEntries[0].fileName, '涅盘.mp3');
});

test('ObjectURL 统一管理：单曲替换/删除、ZIP 批量替换/清空与 AppShell.unmount() 自动释放全部 blob URL', async (t) => {
  let seq = 0;
  const created = [];
  const revoked = [];
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  const prevDocument = globalThis.document;

  globalThis.document = {
    body: { append() {}, appendChild() {} },
    createElement: () => ({ className: '', style: {}, classList: { add() {}, remove() {}, contains: () => false }, addEventListener() {}, remove() {} }),
    getElementById: () => null,
  };
  URL.createObjectURL = () => {
    seq += 1;
    const url = `blob:miccheck-test-${seq}`;
    created.push(url);
    return url;
  };
  URL.revokeObjectURL = (url) => {
    revoked.push(url);
  };

  t.after(() => {
    dispose();
    clearMissingAudioCache();
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  });

  // 1. 单曲上传与替换释放
  setUploadedBpTrackFile('BP_01', new Blob(['a'], { type: 'audio/mpeg' }));
  assert.equal(getManagedObjectUrlCount(), 1);
  setUploadedBpTrackFile('BP_01', new Blob(['b'], { type: 'audio/mpeg' }));
  assert.equal(getManagedObjectUrlCount(), 1);
  assert.deepEqual(revoked, ['blob:miccheck-test-1'], '替换单曲应立即 revoke 旧 ObjectURL');

  setUploadedAnthemFile('S6', new Blob(['c'], { type: 'audio/mpeg' }));
  assert.equal(getManagedObjectUrlCount(), 2);
  clearUploadedBpTrackFile('BP_01');
  clearUploadedAnthemFile('S6');
  assert.equal(getManagedObjectUrlCount(), 0);

  // 2. ZIP 批量导入与二次导入自动替换释放
  const zip1 = buildTestZip([
    { name: 'Warriors - Imagine Dragons.flac', data: '1' },
    { name: 'Face Off - Alexander Hitchens.mp3', data: '2' },
  ]);
  const res1 = await importAudioZipArchive(zip1, { archiveName: 'pack1.zip' });
  assert.equal(res1.totalCount, 2);
  assert.equal(getManagedObjectUrlCount(), 2);

  const zip2 = buildTestZip([
    { name: 'Numb - Linkin Park.flac', data: '3' },
  ]);
  const res2 = await importAudioZipArchive(zip2, { archiveName: 'pack2.zip' });
  assert.equal(res2.totalCount, 1);
  assert.equal(getManagedObjectUrlCount(), 1, '重新导入新 ZIP 应自动 revoke 上一批 ZIP 的全部 ObjectURL');

  // 3. AppShell.unmount() 统一释放剩余资源
  const shell = new AppShell({
    championsDict,
    timelineStages,
    worldbookPresets,
    calendarData,
    lplSchedule: [],
    tournamentHistory: {},
    mountRoot: { append() {} },
  });
  shell.unmount();
  assert.equal(getManagedObjectUrlCount(), 0, 'AppShell.unmount() 应调用 dispose() 释放所有残留 ObjectURL');
});

test('歌单池自动轮播（ended 切下一首）与手动切歌，以及 NotAllowedError 不误判为音频加载失败', async (t) => {
  const prevAudio = globalThis.Audio;
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  let urlSeq = 0;
  URL.createObjectURL = () => `blob:pool-${++urlSeq}`;
  URL.revokeObjectURL = () => {};

  const instances = [];
  let nextPlayRejectError = null;

  class MockAudio {
    constructor(src) {
      this.src = src;
      this.loop = false;
      this.volume = 1;
      this.currentTime = 0;
      this.paused = false;
      this.listeners = new Map();
      this.playCalls = 0;
      instances.push(this);
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this.listeners.get(type)?.delete(fn);
    }
    emit(type, payload = {}) {
      for (const fn of [...(this.listeners.get(type) || [])]) {
        fn(payload);
      }
    }
    play() {
      this.playCalls += 1;
      this.paused = false;
      if (nextPlayRejectError) {
        const err = nextPlayRejectError;
        nextPlayRejectError = null;
        return Promise.reject(err);
      }
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
    }
  }

  globalThis.Audio = MockAudio;
  setGlobalSoundEnabled(true);
  clearMissingAudioCache();

  t.after(() => {
    dispose();
    clearMissingAudioCache();
    globalThis.Audio = prevAudio;
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  });

  // 1. NotAllowedError 自动播放拦截不应标记 built-in URL 为缺失，也不应回退合成器
  nextPlayRejectError = new DOMException('The play() request was interrupted / NotAllowedError', 'NotAllowedError');
  startBpBgm({ trackId: 'BP_01', force: true });
  await Promise.resolve();
  assert.equal(isBpBgmPlaying(), true);
  assert.equal(instances.length, 1);
  assert.equal(instances[0].paused, false, 'NotAllowedError 时不应销毁 Audio 实例');
  stopBpBgm();

  // 再次播放 BP_01 仍应请求真实音频 URL（未被错误加入 missingBuiltInAudioUrls）
  startBpBgm({ trackId: 'BP_01', force: true });
  assert.equal(instances.length, 2, 'NotAllowedError 不应被缓存为资源缺失');
  stopBpBgm();

  // 2. 导入 ZIP 曲池后自动轮播（ended 触发切下一首）与手动切歌
  const zipBytes = buildTestZip([
    { name: 'Warriors - Imagine Dragons.flac', data: 't1' },
    { name: 'Numb - Linkin Park.flac', data: 't2' },
    { name: 'Face Off - Alexander Hitchens.mp3', data: 'b1' },
    { name: 'Runaway - Glen Check.mp3', data: 'b2' },
  ]);
  await importAudioZipArchive(zipBytes, { archiveName: 'test_pack.zip' });

  startBpBgm({ trackId: 'ZIP_BP_01', force: true });
  const firstBpAudio = instances.at(-1);
  assert.equal(getCurrentBpBgmTrack()?.id, 'ZIP_BP_01');
  assert.equal(firstBpAudio.loop, false, '多首导入 BP 曲池播放时应关闭单曲 loop 以支持 ended 自动轮播');

  // 触发 ended 事件，自动切到下一首 ZIP_BP_02
  firstBpAudio.emit('ended');
  assert.equal(getCurrentBpBgmTrack()?.id, 'ZIP_BP_02', 'ended 事件后应自动轮播切至下一首 BP 曲目');
  assert.equal(firstBpAudio.listeners.get('error')?.size || 0, 0, '切歌后旧 Audio 的 error 监听器应已清理');
  assert.equal(firstBpAudio.listeners.get('ended')?.size || 0, 0, '切歌后旧 Audio 的 ended 监听器应已清理');

  // 手动切歌回到 ZIP_BP_01
  const switchedBp = playNextBpBgmTrack({ force: true });
  assert.equal(switchedBp?.id, 'ZIP_BP_01');
  stopBpBgm();

  // 主题曲池同样支持自动轮播与手动切歌
  const anthem1 = playRandomMatchDayAnthem({ rng: () => 0, force: true });
  assert.equal(anthem1?.id, 'ZIP_THEME_01');
  const anthemAudio1 = instances.at(-1);
  anthemAudio1.emit('ended');
  assert.equal(getCurrentAnthem()?.id, 'ZIP_THEME_02', '主题曲 ended 后应自动轮播切至下一首主题曲');
  const anthemNext = playNextAnthemTrack({ force: true });
  assert.equal(anthemNext?.id, 'ZIP_THEME_01');
  stopAnthem();
});

function mockPlayback(t) {
  const prevAudio = globalThis.Audio, players = [];
  globalThis.Audio = class extends EventTarget {
    constructor(src) { super(); this.src = src; players.push(this); }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
    emit(type) { this.dispatchEvent(new Event(type)); }
  };
  setGlobalSoundEnabled(true);
  t.after(() => { dispose(); globalThis.Audio = prevAudio; });
  return players;
}

test('BO3 进入 BP 后收起不重播，恢复时只有一个播放器并遵守静音', async t => {
  const players = mockPlayback(t), previous = globalThis.document;
  globalThis.document = { createElement: () => ({}) };
  const pure = new PureBPStage({ championsDict, timelineStages, worldbookPresets, mountRoot: {} });
  t.after(() => { pure.close(); if (previous === undefined) delete globalThis.document; else globalThis.document = previous; });
  const classes = new Set();
  pure.overlayEl = { classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
    querySelector: () => null, querySelectorAll: () => [], insertAdjacentHTML() {} };
  pure.start({ blueTeam: worldbookPresets[0], redTeam: worldbookPresets[1], controllers: { BLUE: 'HUMAN', RED: 'HUMAN' },
    soundEnabled: true, bgmEnabled: true, pace: 0 }, timelineStages[0], { format: 'BO3' });
  pure.runSeriesCoinToss(() => 0); pure.confirmSeriesSide('BLUE');
  const active = () => players.filter(p => !p.paused).length;
  assert.equal(active(), 1);
  const count = players.length;
  pure.hide(); await Promise.resolve();
  assert.equal(players.length, count); assert.equal(active(), 0); assert.equal(getAudioPlaybackState().bp.status, 'stopped');
  pure.resume(); await Promise.resolve(); assert.equal(active(), 1); assert.equal(players.length, count + 1);
  pure.hide(); pure.settings.bgmEnabled = false; pure.resume(); await Promise.resolve(); assert.equal(active(), 0);
});

for (const kind of ['bp', 'anthem']) test(`${kind} 多轮跳过坏歌、单曲循环和全坏停止`, async t => {
  const players = mockPlayback(t), current = () => players.at(-1);
  const next = kind === 'bp' ? playNextBpBgmTrack : playNextAnthemTrack;
  const files = kind === 'bp' ? BP_FILES_10 : THEME_FILES_16;
  const zip = buildTestZip(files.slice(0, 3).map(name => ({ name, data: 'audio' })));
  await importAudioZipArchive(zip); next();
  const a = current(); a.emit('ended'); const broken = current(); broken.emit('error'); const b = current();
  assert.notEqual(b.src, a.src); assert.notEqual(b.src, broken.src);
  b.emit('ended'); assert.equal(current().src, a.src);
  current().emit('ended'); assert.equal(current().src, b.src);
  next(); assert.equal(current().src, a.src); next(); assert.equal(current().src, b.src);
  current().emit('error'); assert.equal(current().src, a.src); assert.equal(current().loop, true);
  current().emit('error'); await Promise.resolve();
  assert.equal(getAudioPlaybackState()[kind].status, 'failed'); assert.equal(next(), null);
  assert.ok(players.every(p => p.paused));
  await importAudioZipArchive(zip); next();
  const fresh = current(); a.emit('ended'); broken.emit('error'); assert.equal(current(), fresh);
  clearImportedAudioPools(); fresh.emit('ended'); await Promise.resolve();
  assert.equal(getAudioPlaybackState()[kind].status, 'stopped');
});

test('导入事务：损坏包不替换旧库，后选 ZIP 胜出，清空取消未完成的导入', async (t) => {
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  let seq = 0;
  URL.createObjectURL = () => `blob:txn-${++seq}`;
  URL.revokeObjectURL = () => {};
  t.after(() => {
    dispose();
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  });

  const goodZip = buildTestZip([{ name: 'Warriors - Imagine Dragons.flac', data: 'good-theme' }]);
  await importAudioZipArchive(goodZip, { archiveName: 'good.zip' });
  const goodUrl = getImportedAudioPools().themeTracks[0].url;

  // 1. 中央目录与 CRC 都正确以外的损坏数据：只翻转音频字节，CRC 必须拒绝提交
  const corruptZip = buildTestZip([{ name: 'Numb - Linkin Park.flac', data: 'corrupt-theme' }]);
  const corruptCopy = Uint8Array.from(corruptZip);
  // Stored entry: payload starts after the 30-byte local header and its file name.
  const payloadAt = 30 + Buffer.byteLength('Numb - Linkin Park.flac');
  corruptCopy[payloadAt] ^= 0xff;
  await assert.rejects(() => importAudioZipArchive(corruptCopy, { archiveName: 'corrupt.zip' }), /CRC32/);
  assert.equal(getImportedAudioPools().archiveName, 'good.zip', '损坏包不得替换原有曲库');
  assert.equal(getImportedAudioPools().themeTracks[0].url, goodUrl);

  // 2. 先开始的慢导入被后选 ZIP 取代，慢导入以 AbortError 结束且不能覆盖新库
  const slowBytes = buildTestZip([{ name: 'RISE 登峰造极境 (Remix) - 英雄联盟、BOBBY、Mako.flac', data: 'slow-theme' }]);
  let releaseSlow;
  let blocked = false;
  const slowSource = {
    size: slowBytes.length,
    slice(start, length) {
      const part = slowBytes.subarray(start, start + length);
      return {
        arrayBuffer: async () => {
          if (!blocked) {
            blocked = true;
            await new Promise((resolve) => { releaseSlow = resolve; });
          }
          return part.buffer.slice(part.byteOffset, part.byteOffset + part.byteLength);
        },
      };
    },
  };
  const slowImport = importAudioZipArchive(slowSource, { archiveName: 'slow.zip' });
  await Promise.resolve();
  const fastZip = buildTestZip([{ name: 'Face Off - Alexander Hitchens.mp3', data: 'fast-bp' }]);
  const fastResult = await importAudioZipArchive(fastZip, { archiveName: 'fast.zip' });
  assert.equal(fastResult.archiveName, 'fast.zip');
  releaseSlow?.();
  assert.equal(await slowImport.then(() => 'resolved', (error) => error.name), 'AbortError');
  assert.equal(getImportedAudioPools().archiveName, 'fast.zip', '迟到的旧导入不得覆盖后选曲库');

  // 3. 清空会取消挂起导入，迟到数据不得复活曲库
  const pendingImport = importAudioZipArchive(slowSource, { archiveName: 'pending.zip' });
  clearImportedAudioPools();
  assert.equal(getImportedAudioPools().totalCount, 0);
  releaseSlow?.();
  assert.equal(await pendingImport.then(() => 'resolved', (error) => error.name), 'AbortError');
  assert.equal(getImportedAudioPools().totalCount, 0, '清空后的旧任务不得重建曲库');
});

test('主设置页 UI 渲染一键导入 ZIP 入口与分类计数展示，BP 舞台支持切歌', async (t) => {
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  const prevDocument = globalThis.document;
  let seq = 0;
  globalThis.document = {
    body: { append() {}, appendChild() {} },
    createElement: () => ({ className: '', style: {}, classList: { add() {}, remove() {}, contains: () => false }, addEventListener() {}, remove() {} }),
    getElementById: () => null,
  };
  URL.createObjectURL = () => `blob:ui-${++seq}`;
  URL.revokeObjectURL = () => {};

  t.after(() => {
    dispose();
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  });

  const zipBytes = buildTestZip([
    ...THEME_FILES_16.map((name) => ({ name, data: 'T' })),
    ...BP_FILES_10.map((name) => ({ name, data: 'B' })),
  ]);
  await importAudioZipArchive(zipBytes, { archiveName: '游戏音乐.zip' });

  const tab = new SettingsTab();
  tab.subTab = 'display';
  const html = tab.render({
    saved: {
      blueTeam: { team_name: 'SKT', players: {} },
      redTeam: { team_name: 'RNG', players: {} },
      controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
      apiChannels: { A: { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini', temperature: 0.6 }, B: {} },
      povConfig: { enabled: false, side: 'BLUE', role: 'Mid' },
      soundEnabled: true,
      bgmEnabled: true,
    },
    stage: { id: 'S7_WORLDS', season: 'S7', patch: '7.18' },
    presets: [],
    bridgeAvailable: false,
  });

  assert.match(html, /一键导入音乐压缩包 \(\.zip\)/);
  assert.match(html, /data-audio-folder-input/);
  assert.match(html, /data-audio-files-input/);
  assert.match(html, /data-audio-append/);
  assert.match(html, /已导入 16 首英雄联盟主题曲 \+ 10 首 BP 专用曲/);
  assert.match(html, /MiB/);

  const pure = new PureBPStage({
    championsDict,
    timelineStages,
    worldbookPresets,
    mountRoot: { append() {} },
  });
  pure.settings = { bgmEnabled: true, soundEnabled: true };
  let hidden = false;
  pure.overlayEl = { classList: { contains: (name) => name === 'mc-hidden' && hidden } };
  pure.board = { phase: 'DRAFTING' };
  assert.match(pure.stageToolsPanelMarkup(), /id="mc-next-bp-bgm"/);
  pure.board.phase = 'COMPLETE';
  assert.doesNotMatch(pure.stageToolsPanelMarkup(), /id="mc-next-bp-bgm"/);
  assert.equal(pure.switchNextBpBgm(), null);
  pure.board.phase = 'DRAFTING';
  hidden = true;
  assert.doesNotMatch(pure.stageToolsPanelMarkup(), /id="mc-next-bp-bgm"/);
  assert.equal(pure.switchNextBpBgm(), null);
});

test('本地音乐文件夹/多选导入：不读取大文件字节，追加保留旧链接并自动去重', async (t) => {
  let seq = 0;
  let failNewUrl = false;
  let urlCalls = 0;
  const created = [];
  const revoked = [];
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  URL.createObjectURL = () => {
    urlCalls += 1;
    if (failNewUrl && urlCalls === 2) return '';
    const url = `blob:local-${++seq}`;
    created.push(url);
    return url;
  };
  URL.revokeObjectURL = (url) => { revoked.push(url); };
  t.after(() => {
    dispose();
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  });
  clearImportedAudioPools();
  const MiB = 1024 * 1024;
  const file = (name, path, size = 8) => ({ name, webkitRelativePath: path, size, type: 'audio/mpeg' });

  const first = await importAudioFiles([
    file('Face Off.mp3', '我的音乐包/bp/Face Off.mp3'),
    file('Warriors.flac', '我的音乐包/主题曲/Warriors.flac'),
  ], { append: false });
  assert.equal(first.addedCount, 2);
  assert.equal(first.duplicateCount, 0);
  assert.equal(first.themeCount, 1);
  assert.equal(first.bpCount, 1);
  assert.equal(first.totalBytes, 16);
  assert.equal(getManagedObjectUrlCount(), 2);
  const oldBpUrl = getImportedAudioPools().bpTracks[0].url;
  const oldThemeUrl = getImportedAudioPools().themeTracks[0].url;

  const appended = await importAudioFiles([
    file('Face Off.mp3', '另一路径/bp/Face Off.mp3'),
    file('Legends Never Die.flac', '我的音乐包/主题曲/Legends Never Die.flac'),
  ], { append: true });
  assert.equal(appended.addedCount, 1);
  assert.equal(appended.duplicateCount, 1);
  assert.equal(appended.totalCount, 3);
  assert.equal(appended.totalBytes, 24);
  assert.equal(getManagedObjectUrlCount(), 3);
  assert.deepEqual(revoked, [], '追加导入不得撤销仍在播放/保留的旧 ObjectURL');
  assert.equal(getImportedAudioPools().bpTracks[0].url, oldBpUrl);
  assert.equal(getImportedAudioPools().themeTracks[0].url, oldThemeUrl);

  const duplicateOnly = await importAudioFiles([
    file('Face Off.mp3', '第三份/bp/Face Off.mp3'),
  ], { append: true, archiveName: '重复包' });
  assert.equal(duplicateOnly.addedCount, 0);
  assert.equal(duplicateOnly.duplicateCount, 1);
  assert.equal(duplicateOnly.totalCount, 3);
  assert.equal(getManagedObjectUrlCount(), 3);
  assert.ok(!getImportedAudioPools().archiveName.includes('重复包'), '全重复导入不应改动来源记录');

  const large = await importAudioFiles([
    file('Lossless.flac', '我的音乐包/主题曲/Lossless.flac', 650 * MiB),
  ], { append: true });
  assert.equal(large.addedCount, 1);
  assert.equal(large.totalBytes, 24 + 650 * MiB);
  assert.equal(getImportedAudioPools().totalCount, 4, '本地文件不受 ZIP 单文件 64 MiB 或累计 256 MiB 的限制');

  const beforeFailureUrls = [
    ...getImportedAudioPools().themeTracks,
    ...getImportedAudioPools().bpTracks,
  ].map((track) => track.url);
  failNewUrl = true;
  urlCalls = 0;
  await assert.rejects(() => importAudioFiles([
    file('new1.mp3', 'x/bp/new1.mp3'),
    file('new2.mp3', 'x/bp/new2.mp3'),
  ], { append: true }), /无法创建本地音频链接/);
  failNewUrl = false;
  urlCalls = 0;
  assert.equal(getImportedAudioPools().totalCount, 4, '失败导入不得改动原曲库');
  assert.equal(getManagedObjectUrlCount(), 4, '失败导入创建的临时链接必须释放');
  assert.ok(beforeFailureUrls.every((url) => !revoked.includes(url)), '失败导入不得释放原曲库链接');

  const replaced = await importAudioFiles([
    file('Only.mp3', '新包/bp/Only.mp3'),
  ], { append: false, archiveName: '新包' });
  assert.equal(replaced.totalCount, 1);
  assert.equal(replaced.addedCount, 1);
  assert.equal(replaced.archiveName, '新包');
  assert.equal(getManagedObjectUrlCount(), 1);
  assert.ok(revoked.includes(oldBpUrl) && revoked.includes(oldThemeUrl), '替换整个库才释放旧链接');

  const zip = buildTestZip([
    { name: 'bp/A.mp3', data: 'abcd' },
    { name: 'bp/B.mp3', data: 'efgh' },
  ]);
  const zipFirst = await importAudioZipArchive(zip, { archiveName: 'zipA.zip', append: false });
  assert.equal(zipFirst.totalCount, 2);
  const zipSecond = await importAudioZipArchive(buildTestZip([
    { name: 'bp/A.mp3', data: 'abcd' },
    { name: 'bp/C.mp3', data: 'ijkl' },
  ]), { archiveName: 'zipB.zip', append: true });
  assert.equal(zipSecond.addedCount, 1);
  assert.equal(zipSecond.duplicateCount, 1);
  assert.equal(zipSecond.totalCount, 3);
});

test('追加到正在播放的单曲池后刷新播放器并纳入新曲轮播', async (t) => {
  const prevAudio = globalThis.Audio;
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  let seq = 0;
  URL.createObjectURL = () => `blob:append-refresh-${++seq}`;
  URL.revokeObjectURL = () => {};
  const instances = [];
  class MockAudio {
    constructor(src) {
      this.src = src;
      this.loop = false;
      this.volume = 1;
      this.listeners = new Map();
      instances.push(this);
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this.listeners.get(type)?.delete(fn);
    }
    emit(type, payload = {}) {
      for (const fn of [...(this.listeners.get(type) || [])]) fn(payload);
    }
    play() { return Promise.resolve(); }
    pause() {}
    load() {}
    removeAttribute() {}
  }
  globalThis.Audio = MockAudio;
  setGlobalSoundEnabled(true);
  t.after(() => {
    dispose();
    globalThis.Audio = prevAudio;
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  });
  clearImportedAudioPools();
  const audioFile = (name, size) => ({ name, size, type: 'audio/flac' });
  await importAudioFiles([audioFile('Warriors.flac', 10)], { append: false });
  const firstTrack = getImportedAudioPools().themeTracks[0];
  assert.equal(playRandomMatchDayAnthem({ force: true, rng: () => 0 })?.id, firstTrack.id);
  await Promise.resolve();
  assert.equal(instances.length, 1);
  assert.equal(instances[0].loop, true, '单曲池原本应循环当前曲目');

  await importAudioFiles([audioFile('Legends Never Die.flac', 20)], { append: true });
  assert.equal(instances.length, 2, '正在播放的曲池追加新曲后应重建当前播放器');
  assert.equal(instances[1].src, instances[0].src, '仍应播放追加前的当前曲目');
  assert.equal(getCurrentAnthem()?.id, firstTrack.id);
  assert.equal(instances[1].loop, false, '曲池变为多首后应关闭单曲循环以支持轮播');

  instances[1].emit('ended');
  await Promise.resolve();
  assert.equal(getCurrentAnthem()?.title, 'Legends Never Die', '刷新后的播放器应能切到新追加的主题曲');
});
