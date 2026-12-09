import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { deflateRawSync } from 'node:zlib';

import { parseAudioZipArchive } from '../ui/audio_zip_import.js';
import { CalendarTab } from '../ui/tab_calendar_draw.js';
import {
  classifyLPLPlayoffBracket,
  createSeededRng,
  drawWorldsMainGroups,
} from '../engine/tournament_draw_scripts.js';

const loadJson = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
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

function buildRawZip(entries, { comment = Buffer.alloc(0) } = {}) {
  const localChunks = [];
  const cdChunks = [];
  let localOffset = 0;

  for (const entry of entries) {
    const nameBytes = Buffer.from(entry.name, 'utf8');
    const flags = entry.flags ?? 0x0800;
    const rawData = Buffer.from(entry.data || '');
    const method = entry.method ?? 0;
    const compressedData = entry.rawCompressed
      ? Buffer.from(entry.rawCompressed)
      : (method === 8 ? deflateRawSync(rawData) : rawData);
    const declaredUncompressed = rawData.length;
    const sum = crc32(rawData);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(flags, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt32LE(sum, 14);
    localHeader.writeUInt32LE(compressedData.length, 18);
    localHeader.writeUInt32LE(declaredUncompressed, 22);
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localHeader.writeUInt16LE(0, 28);
    localChunks.push(localHeader, nameBytes, compressedData);

    const cdHeader = Buffer.alloc(46);
    cdHeader.writeUInt32LE(0x02014b50, 0);
    cdHeader.writeUInt16LE(20, 4);
    cdHeader.writeUInt16LE(20, 6);
    cdHeader.writeUInt16LE(flags, 8);
    cdHeader.writeUInt16LE(method, 10);
    cdHeader.writeUInt32LE(sum, 16);
    cdHeader.writeUInt32LE(compressedData.length, 20);
    cdHeader.writeUInt32LE(declaredUncompressed, 24);
    cdHeader.writeUInt16LE(nameBytes.length, 28);
    cdHeader.writeUInt16LE(0, 30);
    cdHeader.writeUInt16LE(0, 32);
    cdHeader.writeUInt32LE(0, 38);
    cdHeader.writeUInt32LE(localOffset, 42);
    cdChunks.push(cdHeader, nameBytes);

    localOffset += 30 + nameBytes.length + compressedData.length;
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
  eocd.writeUInt16LE(comment.length, 20);

  return new Uint8Array(Buffer.concat([...localChunks, cdBuffer, eocd, comment]));
}

test('P1-1: ZIP 的各项预算对正常小包生效，不按声明的常量值推测容量', async () => {
  const zip = buildRawZip([
    { name: 'BP/t1.mp3', data: 'first song', method: 8 },
    { name: 'BP/t2.mp3', data: 'second song' },
    { name: 'README.txt', data: 'notes' },
  ], { comment: Buffer.from('archive comment') });
  assert.equal((await parseAudioZipArchive(zip, { maxArchiveBytes: zip.length, maxEntryBytes: 11, maxTotalBytes: 26 })).entries.length, 2);
  for (const [limits, error] of [
    [{ maxArchiveBytes: zip.length - 1 }, /压缩包体积/],
    [{ maxCompressedBytes: 9 }, /单条记录/],
    [{ maxEntryBytes: 10 }, /单条记录/],
    [{ maxTotalBytes: 25 }, /累计解压体积/],
    [{ maxDirectoryBytes: 100 }, /中央目录体积/],
    [{ maxZipEntries: 2 }, /中央目录记录数/],
    [{ maxAudioEntries: 1 }, /音频文件数量/],
  ]) {
    await assert.rejects(() => parseAudioZipArchive(zip, limits), error);
  }
});

test('P1-1: 损坏 deflate 流抛错时不得触发 Unhandled Promise Rejection', async () => {
  const unhandled = [];
  const onUnhandled = (reason) => unhandled.push(reason);
  process.on('unhandledRejection', onUnhandled);

  try {
    const corruptZip = buildRawZip([
      {
        name: 'BP/corrupt.mp3',
        method: 8,
        data: 'a short audio fixture',
        rawCompressed: deflateRawSync('a short audio fixture').subarray(0, -2),
      },
    ]);
    await assert.rejects(() => parseAudioZipArchive(corruptZip));
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(unhandled.length, 0, `不应出现未捕获 Promise 拒绝，实际收到: ${unhandled.length}`);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});

test('P1-2: reconcileSchedule 恢复自定义季后赛对阵树后标记 manualBracket 且不被 renderPlayoffs 覆盖', () => {
  const tab = new CalendarTab({
    timelineStages,
    worldbookPresets,
    lplSchedule,
    history: tournamentHistory,
  });

  const stage = timelineStages.find((s) => s.id === 'S7_SPRING_PO');
  assert.ok(stage);

  const customBoard = classifyLPLPlayoffBracket(
    'S7',
    {
      groupA: ['OMG', 'RNG', 'IM', 'IG'],
      groupB: ['QG', 'WE', 'EDG', 'NB'],
    },
    { split: 'spring' },
  );

  const config = {
    currentDate: '2017-04-20',
    matchResults: {},
    calendarDrawOverrides: {},
    calendarDerivedDrawKeys: [],
    calendarBracketBoards: { S7_SPRING_PO: customBoard },
    calendarWorldsDecisions: {},
    careerMode: null,
  };

  tab.reconcileSchedule(config);
  const draft = tab.getDraft(stage);
  assert.equal(draft.manualBracket, true, '恢复持久化自定义对阵树时必须同步设置 manualBracket=true');
  assert.equal(draft.bracket.upperHalf.semifinal.highSeed, 'QG');

  const html = tab.renderPlayoffs(stage, draft, tournamentHistory, false);
  assert.equal(draft.bracket.upperHalf.semifinal.highSeed, 'QG', 'renderPlayoffs 不应覆盖已恢复的自定义对阵树');
  assert.match(html, /QG/);
});

test('P1-3: drawWorldsMainGroups 对 5 支同赛区队伍秒级拒绝且无卡顿', () => {
  const pool1 = [
    { teamId: 'LCK1', region: 'LCK' },
    { teamId: 'LPL1', region: 'LPL' },
    { teamId: 'EU1', region: 'EU' },
    { teamId: 'NA1', region: 'NA' },
  ];
  const pool2 = [
    { teamId: 'LCK2', region: 'LCK' },
    { teamId: 'LCK3', region: 'LCK' },
    { teamId: 'LPL2', region: 'LPL' },
    { teamId: 'LPL3', region: 'LPL' },
    { teamId: 'EU2', region: 'EU' },
    { teamId: 'NA2', region: 'NA' },
    { teamId: 'LMS1', region: 'LMS' },
    { teamId: 'LMS2', region: 'LMS' },
  ];
  // 额外塞入 2 支 LCK 使 LCK 总数达到 5 支（>4 必无解）
  const pool3 = [
    { teamId: 'LCK4', region: 'LCK' },
    { teamId: 'LCK5', region: 'LCK' },
    { teamId: 'VCS1', region: 'VCS' },
    { teamId: 'IWC1', region: 'IWC' },
  ];

  const t0 = Date.now();
  assert.throws(
    () => drawWorldsMainGroups(pool1, pool2, pool3, createSeededRng(20261208)),
    /超过 4 支队伍/,
  );
  const elapsed = Date.now() - t0;
  assert.ok(elapsed < 50, `应毫秒级拒绝无解同赛区超限分池，实际耗时 ${elapsed}ms`);

  // 无 region 的历史/入围赛占位条目应向后兼容，不抛出异常
  const placeholderPool3 = [
    { teamId: 'PLAYIN_1', region: '' },
    { teamId: 'EU3', region: 'EU' },
    { teamId: 'VCS1', region: 'VCS' },
    { teamId: 'IWC1', region: 'IWC' },
  ];
  const compatDraw = drawWorldsMainGroups(pool1, pool2, placeholderPool3, createSeededRng(20261208));
  assert.equal(Object.values(compatDraw.groups).flat().length, 16);
});
