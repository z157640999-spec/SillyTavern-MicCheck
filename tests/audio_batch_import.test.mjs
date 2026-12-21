import assert from 'node:assert/strict';
import test from 'node:test';

import { parseAudioFiles } from '../ui/audio_zip_import.js';
import {
  clearImportedAudioPools,
  dispose,
  getImportedAudioPools,
  getManagedObjectUrlCount,
  importAudioFiles,
  importAudioZipArchive,
} from '../ui/bp_sound.js';
import { SettingsTab } from '../ui/tab_settings_launch.js';

function makeAudioFile(name, path, size = 1024) {
  return {
    name,
    webkitRelativePath: path || name,
    size,
    type: name.endsWith('.flac') ? 'audio/flac' : name.endsWith('.mp3') ? 'audio/mpeg' : 'text/plain',
  };
}

function buildStoredZip(entries) {
  const crcTable = Uint32Array.from({ length: 256 }, (_, idx) => {
    let c = idx;
    for (let i = 0; i < 8; i += 1) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    return c;
  });
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xff];
    return (c ^ 0xffffffff) >>> 0;
  };
  const locals = [];
  const cds = [];
  let offset = 0;
  for (const entry of entries) {
    const nameBytes = Buffer.from(entry.name, 'utf8');
    const rawData = Buffer.from(entry.data || 'MOCK_AUDIO');
    const sum = crc32(rawData);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt32LE(sum, 14);
    local.writeUInt32LE(rawData.length, 18);
    local.writeUInt32LE(rawData.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBytes, rawData);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(0, 10);
    cd.writeUInt32LE(sum, 16);
    cd.writeUInt32LE(rawData.length, 20);
    cd.writeUInt32LE(rawData.length, 24);
    cd.writeUInt16LE(nameBytes.length, 28);
    cd.writeUInt32LE(offset, 42);
    cds.push(cd, nameBytes);
    offset += 30 + nameBytes.length + rawData.length;
  }
  const cdBuf = Buffer.concat(cds);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...locals, cdBuf, eocd]));
}

function mockObjectUrls(t) {
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  let seq = 0;
  const created = [];
  const revoked = [];
  URL.createObjectURL = () => {
    const url = `blob:batch-test-${++seq}`;
    created.push(url);
    return url;
  };
  URL.revokeObjectURL = (url) => {
    revoked.push(url);
  };
  t.after(() => {
    dispose();
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  });
  return { created, revoked };
}

test('1. 批处理与进度回调：25 个文件按 batchSize=5 分批让出主线程，百分比单调递增至 100% 且计数精确', async (t) => {
  mockObjectUrls(t);
  clearImportedAudioPools();

  // 25 个文件：18 首唯一音频 + 4 个重复项 + 3 个非音频 .txt
  const files = [];
  for (let i = 1; i <= 10; i += 1) {
    files.push(makeAudioFile(`BP Track ${i}.mp3`, `大合集/bp/BP Track ${i}.mp3`, 2000 + i));
  }
  for (let i = 1; i <= 8; i += 1) {
    files.push(makeAudioFile(`Theme Song ${i}.flac`, `大合集/主题曲/Theme Song ${i}.flac`, 4000 + i));
  }
  // 4 个重复项（含大小写与路径差异）
  files.push(makeAudioFile('bp track 1.mp3', '大合集/bp/sub/bp track 1.mp3', 2001));
  files.push(makeAudioFile('BP Track 2.mp3', '大合集/bp/copy/BP Track 2.mp3', 2002));
  files.push(makeAudioFile('theme song 1.flac', '大合集/主题曲/sub/theme song 1.flac', 4001));
  files.push(makeAudioFile('Theme Song 2.flac', '大合集/主题曲/copy/Theme Song 2.flac', 4002));
  // 3 个非音频 .txt 文件
  files.push(makeAudioFile('readme.txt', '大合集/readme.txt', 120));
  files.push(makeAudioFile('notes.txt', '大合集/bp/notes.txt', 240));
  files.push(makeAudioFile('playlist.txt', '大合集/主题曲/playlist.txt', 360));
  assert.equal(files.length, 25);

  let yieldCount = 0;
  const progressEvents = [];
  const result = await importAudioFiles(files, {
    append: false,
    batchSize: 5,
    yieldFn: async () => {
      yieldCount += 1;
      await Promise.resolve();
    },
    onProgress: (info) => {
      progressEvents.push({ ...info });
    },
  });

  assert.equal(result.aborted, false);
  assert.equal(yieldCount, 4, '25 个文件按 batchSize=5 应在 5 批之间让出 4 次');
  assert.equal(progressEvents.length, 5, '应按批次触发 5 次进度回调');

  // 百分比单调递增直至 100%
  for (let i = 1; i < progressEvents.length; i += 1) {
    assert.ok(
      progressEvents[i].percent > progressEvents[i - 1].percent,
      `进度百分比应单调递增：${progressEvents[i - 1].percent} -> ${progressEvents[i].percent}`,
    );
  }
  const last = progressEvents.at(-1);
  assert.equal(last.processed, 25);
  assert.equal(last.total, 25);
  assert.equal(last.percent, 100);
  assert.equal(last.imported, 18);
  assert.equal(last.skipped, 4);
  assert.equal(last.ignored, 3);

  // 最终结果与曲库状态精确一致
  assert.equal(result.imported, 18);
  assert.equal(result.addedCount, 18);
  assert.equal(result.skipped, 4);
  assert.equal(result.duplicateCount, 4);
  assert.equal(result.ignored, 3);
  assert.equal(result.skippedCount, 3);
  assert.equal(result.bpCount, 10);
  assert.equal(result.themeCount, 8);
  assert.equal(getImportedAudioPools().totalCount, 18);
  assert.equal(getManagedObjectUrlCount(), 18);

  // parseAudioFiles 同样支持 batchSize + yieldFn + onProgress
  let scanYields = 0;
  const scanTicks = [];
  const parsed = await parseAudioFiles(files, {
    batchSize: 5,
    yieldFn: async () => {
      scanYields += 1;
    },
    onProgress: (info) => scanTicks.push(info.percent),
  });
  assert.equal(scanYields, 4);
  assert.deepEqual(scanTicks, [20, 40, 60, 80, 100]);
  assert.equal(parsed.entries.length, 22);
  assert.equal(parsed.ignoredCount, 3);
});

test('2. 中途取消完整回滚：第 2 批回调中 abort 后返回 aborted=true，100% 回收本轮临时 URL 且旧曲库零改动', async (t) => {
  const { created, revoked } = mockObjectUrls(t);
  clearImportedAudioPools();

  // 先建立原有曲库（2 首）
  await importAudioFiles([
    makeAudioFile('Warriors - Imagine Dragons.flac', '旧曲库/主题曲/Warriors - Imagine Dragons.flac', 5000),
    makeAudioFile('Face Off - Alexander Hitchens.mp3', '旧曲库/bp/Face Off - Alexander Hitchens.mp3', 3000),
  ], { append: false, archiveName: '旧曲库', yieldFn: async () => {} });

  const snapshotBefore = getImportedAudioPools();
  const oldUrls = [...snapshotBefore.themeTracks, ...snapshotBefore.bpTracks].map((track) => track.url);
  assert.equal(snapshotBefore.totalCount, 2);
  assert.equal(getManagedObjectUrlCount(), 2);
  const createdBeforeCancelRun = created.length;

  // 准备 20 个新文件，在第 2 批回调中触发 abort()
  const incoming = Array.from({ length: 20 }, (_, i) =>
    makeAudioFile(`Incoming_${i + 1}.flac`, `新大包/bp/Incoming_${i + 1}.flac`, 6000 + i),
  );
  const ac = new AbortController();
  let batchTick = 0;

  const cancelled = await importAudioFiles(incoming, {
    append: true,
    archiveName: '新大包',
    batchSize: 5,
    signal: ac.signal,
    yieldFn: async () => {
      await Promise.resolve();
    },
    onProgress: () => {
      batchTick += 1;
      if (batchTick === 2) ac.abort();
    },
  });

  assert.equal(cancelled.aborted, true, '取消导入应返回明确的 aborted: true 结果');
  assert.equal(batchTick, 2, '第 2 批中止后不应继续处理后续批次');

  const newlyCreatedUrls = created.slice(createdBeforeCancelRun);
  assert.equal(newlyCreatedUrls.length, 10, '前 2 批（每批 5 首）应已创建 10 个临时 ObjectURL');
  for (const tempUrl of newlyCreatedUrls) {
    assert.ok(revoked.includes(tempUrl), `临时 ObjectURL 必须 100% 回收：${tempUrl}`);
  }
  for (const oldUrl of oldUrls) {
    assert.ok(!revoked.includes(oldUrl), `原有曲库 ObjectURL 绝不能被误释放：${oldUrl}`);
  }

  const snapshotAfter = getImportedAudioPools();
  assert.equal(snapshotAfter.totalCount, 2);
  assert.equal(snapshotAfter.archiveName, '旧曲库');
  assert.deepEqual(
    [...snapshotAfter.themeTracks, ...snapshotAfter.bpTracks].map((track) => track.url),
    oldUrls,
    '取消后原有曲库曲目与 URL 必须零改动',
  );
  assert.equal(getManagedObjectUrlCount(), 2);

  // ZIP 导入同样支持透传 signal & onProgress 并在取消时完整回滚
  const zipBytes = buildStoredZip(
    Array.from({ length: 12 }, (_, i) => ({
      name: `bp/ZipTrack_${i + 1}.mp3`,
      data: `ZIP_AUDIO_${i + 1}`,
    })),
  );
  const zipCreatedStart = created.length;
  const zipAc = new AbortController();
  const zipPhases = [];
  const zipCancelled = await importAudioZipArchive(zipBytes, {
    archiveName: 'big.zip',
    append: true,
    batchSize: 4,
    signal: zipAc.signal,
    yieldFn: async () => {
      await Promise.resolve();
    },
    onProgress: (info) => {
      zipPhases.push(info.phase);
      if (info.phase === 'link') zipAc.abort();
    },
  });
  assert.equal(zipCancelled.aborted, true);
  assert.ok(zipPhases.includes('unpack') && zipPhases.includes('link'));
  const zipTempUrls = created.slice(zipCreatedStart);
  assert.ok(zipTempUrls.length > 0);
  for (const u of zipTempUrls) assert.ok(revoked.includes(u), `ZIP 取消时临时链接必须回收：${u}`);
  assert.equal(getImportedAudioPools().totalCount, 2);
  assert.equal(getManagedObjectUrlCount(), 2);
});

test('3. 竞态保护：旧导入任务挂起时启动新导入任务，旧任务自动取消且只有新任务写入曲库', async (t) => {
  const { created, revoked } = mockObjectUrls(t);
  clearImportedAudioPools();

  let releaseOldBatch;
  let oldYieldCalls = 0;
  const oldFiles = Array.from({ length: 10 }, (_, i) =>
    makeAudioFile(`Old_${i + 1}.mp3`, `旧任务/bp/Old_${i + 1}.mp3`, 1000 + i),
  );
  const newFiles = Array.from({ length: 6 }, (_, i) =>
    makeAudioFile(`New_${i + 1}.flac`, `新任务/主题曲/New_${i + 1}.flac`, 2000 + i),
  );

  const oldTask = importAudioFiles(oldFiles, {
    archiveName: '旧任务',
    append: false,
    batchSize: 5,
    yieldFn: async () => {
      oldYieldCalls += 1;
      await new Promise((resolve) => {
        releaseOldBatch = resolve;
      });
    },
  });

  // 等待旧任务完成第 1 批并挂起在 yieldFn
  await Promise.resolve();
  assert.equal(oldYieldCalls, 1);
  const oldStagedUrls = [...created];
  assert.equal(oldStagedUrls.length, 5);

  // 在旧任务未完成时启动新任务
  const newResult = await importAudioFiles(newFiles, {
    archiveName: '新任务',
    append: false,
    batchSize: 3,
    yieldFn: async () => {},
  });

  assert.equal(newResult.aborted, false);
  assert.equal(newResult.archiveName, '新任务');
  assert.equal(newResult.themeCount, 6);

  // 唤醒旧任务，确认其以 aborted: true 结束、回收自身临时 URL、且绝不覆盖新曲库
  releaseOldBatch?.();
  const oldResult = await oldTask;
  assert.equal(oldResult.aborted, true);
  for (const u of oldStagedUrls) {
    assert.ok(revoked.includes(u), `被顶替的旧任务临时 URL 应全部回收：${u}`);
  }
  const pools = getImportedAudioPools();
  assert.equal(pools.archiveName, '新任务');
  assert.equal(pools.themeCount, 6);
  assert.equal(pools.bpCount, 0);
  assert.equal(getManagedObjectUrlCount(), 6);
});

test('4. UI 渲染与交互：SettingsTab 渲染进度条与取消按钮，点击取消立即中止任务、保留旧库且不整页 refresh', async (t) => {
  mockObjectUrls(t);
  clearImportedAudioPools();

  // 预置 1 首旧曲目，验证取消导入后旧曲库完整保留
  await importAudioFiles([
    makeAudioFile('Warriors.flac', '原曲库/主题曲/Warriors.flac', 4096),
  ], { append: false, archiveName: '原曲库', yieldFn: async () => {} });

  const tab = new SettingsTab();
  tab.subTab = 'display';
  const saved = {
    blueTeam: { team_name: 'SKT', players: {} },
    redTeam: { team_name: 'RNG', players: {} },
    controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
    apiChannels: { A: { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini', temperature: 0.6 }, B: {} },
    povConfig: { enabled: false, side: 'BLUE', role: 'Mid' },
    soundEnabled: true,
    bgmEnabled: true,
  };
  const stage = { id: 'S7_WORLDS', season: 'S7', patch: '7.18' };

  const html = tab.render({ saved, stage, presets: [], bridgeAvailable: false });
  assert.match(html, /data-audio-import-progress-wrap/);
  assert.match(html, /data-audio-import-progress-bar/);
  assert.match(html, /data-audio-import-progress-text/);
  assert.match(html, /data-audio-import-cancel/);
  assert.match(html, /aria-live="polite"/);

  // 构造最小可交互 mock DOM 绑定 SettingsTab
  const makeEl = (initial = {}) => {
    const listeners = new Map();
    const classes = new Set();
    const attrs = new Map();
    return {
      hidden: false,
      disabled: false,
      checked: true,
      value: '',
      textContent: '',
      dataset: {},
      classList: {
        toggle: (name, force) => {
          if (force === undefined) {
            if (classes.has(name)) classes.delete(name);
            else classes.add(name);
          } else if (force) classes.add(name);
          else classes.delete(name);
        },
        contains: (name) => classes.has(name),
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k),
      addEventListener: (type, fn) => {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      dispatch: (type, event = {}) => {
        const list = listeners.get(type) || [];
        return Promise.all(list.map((fn) => fn(event)));
      },
      ...initial,
    };
  };

  const elements = {
    '[data-launch-issues]': makeEl(),
    '[data-hub-launch]': makeEl(),
    '[data-audio-append]': makeEl({ checked: true }),
    '[data-audio-folder-input]': makeEl(),
    '[data-audio-files-input]': makeEl(),
    '[data-audio-zip-input]': makeEl(),
    '[data-audio-import-cancel]': makeEl({ hidden: true, disabled: true }),
    '[data-audio-zip-clear]': makeEl(),
    '[data-audio-import-progress-wrap]': makeEl({ hidden: true }),
    '[data-audio-import-progress-bar]': makeEl({ value: 0 }),
    '[data-audio-import-progress-text]': makeEl({ textContent: '' }),
    '[data-audio-import-progress-pct]': makeEl({ textContent: '0%' }),
  };

  const root = {
    querySelector: (sel) => elements[sel] || null,
    querySelectorAll: () => [],
  };

  const notifications = [];
  let refreshCount = 0;

  tab.bind(root, {
    saved,
    stage,
    presets: [],
    allPresets: [],
    bridgeAvailable: false,
    refresh: () => { refreshCount += 1; },
    persist: () => {},
    notify: (msg) => { notifications.push(msg); },
    updateSummary: () => {},
    setTeam: () => {},
    customize: () => {},
    launch: () => {},
  });

  // 触发大文件夹导入（20 首，每批 8 首需 3 批，前两批间会 setTimeout(0) 让出）
  const folderFiles = Array.from({ length: 20 }, (_, i) =>
    makeAudioFile(`Track_${i + 1}.flac`, `大曲包/bp/Track_${i + 1}.flac`, 8192 + i),
  );
  const folderInput = elements['[data-audio-folder-input]'];
  folderInput.files = folderFiles;

  const importPromise = folderInput.dispatch('change', { target: folderInput });

  // 导入刚开始（第 1 批同步处理后在 setTimeout(0) 处让出）：验证进度条展开、取消按钮可见、AbortController 存在
  const activeAbort = tab.audioImportAbort;
  assert.ok(activeAbort instanceof AbortController, '导入中应持有有效的 AbortController');
  assert.equal(activeAbort.signal.aborted, false);
  assert.equal(elements['[data-audio-import-cancel]'].hidden, false, '导入进行中应显示独立取消按钮');
  assert.equal(elements['[data-audio-import-progress-wrap]'].hidden, false, '导入进行中应展开进度条');
  assert.equal(refreshCount, 0, '进度更新期间不得触发整页 refresh()');

  // 点击独立「取消导入」按钮
  await elements['[data-audio-import-cancel]'].dispatch('click');
  assert.equal(activeAbort.signal.aborted, true, '点击取消按钮应立即 abort 当前任务');
  assert.equal(elements['[data-audio-import-cancel]'].hidden, true, '取消后应隐藏取消按钮');
  assert.equal(elements['[data-audio-import-cancel]'].disabled, true, '取消后应禁用取消按钮');
  assert.equal(elements['[data-audio-import-progress-text]'].textContent, '已取消导入，原有曲库保持不变。');
  assert.ok(notifications.some((m) => m.includes('已取消导入，原有曲库保持不变')));

  // 等待底层异步任务结束
  await importPromise;
  assert.equal(refreshCount, 0, '取消导入不应触发整页 refresh() 以避免表单闪烁丢失');
  assert.equal(getImportedAudioPools().totalCount, 1, '取消导入后原有曲库应完整保留');
  assert.equal(getImportedAudioPools().archiveName, '原曲库');
  assert.equal(getManagedObjectUrlCount(), 1, '本轮临时 ObjectURL 应全部释放');
});
