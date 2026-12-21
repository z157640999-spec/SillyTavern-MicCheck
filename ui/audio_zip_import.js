/**
 * 零第三方依赖纯 JS ZIP 压缩包解析与游戏音乐自动分类器（ES Modules）
 * - 支持 Stored (method 0) 与 Deflate (method 8，基于原生 DecompressionStream('deflate-raw'))
 * - 正确解码 UTF-8 (bit 11) 与 Windows GBK/GB18030 中文文件名
 * - 自动识别子目录或文件名关键词，精准划分为「英雄联盟主题曲池 (theme)」与「BP 专用曲池 (bp)」
 */

export const AUDIO_MIME_BY_EXT = Object.freeze({
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.opus': 'audio/opus',
});

const EOCD_SIG = 0x06054b50;
const CD_HEADER_SIG = 0x02014b50;
const LOCAL_HEADER_SIG = 0x04034b50;

const THEME_TITLE_PATTERNS = Object.freeze([
  /\bwarriors\b/i,
  /worlds\s*collide/i,
  /\bignite\b/i,
  /legends\s*never\s*die/i,
  /(?:^|[\s([\-_])rise(?:$|[\s)\]\-_])|登峰造极境/i,
  /\bphoenix\b|涅槃/i,
  /take\s*over|所向无前/i,
  /burn\s*it\s*all\s*down|不可阻挡/i,
  /star\s*walkin/i,
  /(?:^|[\s([\-_])gods(?:$|[\s)\]\-_])|登神/i,
  /heavy\s*is\s*the\s*crown/i,
  /\bsacrifice\b/i,
  /know\s*my\s*name|以我之名/i,
  /silver\s*scrapes/i,
  /(?:^|[\s([\-_])numb(?:$|[\s)\]\-_])/i,
  /hybrid\s*worlds/i,
]);

const BP_DIR_PATTERN = /^(?:bp|bp专用|bp音乐|bp曲库|champ[\s_-]*select|ban[\s_-]*pick|选人)$/i;
const BP_DIR_PARTIAL_PATTERN = /bp专用|champ[\s_-]*select|ban[\s_-]*pick/i;
const THEME_DIR_PATTERN = /^(?:theme|themes|anthem|anthems|worlds|主题|主题曲|全球总决赛|大厅)$/i;
const THEME_DIR_PARTIAL_PATTERN = /主题曲|主题|anthem|worlds/i;

export function getAudioMimeType(fileName) {
  const lower = String(fileName || '').toLowerCase();
  const dot = lower.lastIndexOf('.');
  if (dot < 0) return '';
  return AUDIO_MIME_BY_EXT[lower.slice(dot)] || '';
}

export function decodeZipEntryName(nameBytes, generalPurposeBitFlag = 0) {
  const isUtf8Flag = (generalPurposeBitFlag & 0x0800) !== 0;
  if (isUtf8Flag) {
    return new TextDecoder('utf-8', { fatal: false }).decode(nameBytes);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(nameBytes);
  } catch {
    for (const encoding of ['gbk', 'gb18030']) {
      try {
        return new TextDecoder(encoding, { fatal: false }).decode(nameBytes);
      } catch {
        // try next encoding
      }
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(nameBytes);
  }
}

export function parseTrackMetadata(fileName) {
  const cleanName = String(fileName || '').trim();
  const dot = cleanName.lastIndexOf('.');
  const stem = dot > 0 ? cleanName.slice(0, dot).trim() : cleanName;
  const sepIdx = stem.lastIndexOf(' - ');
  if (sepIdx > 0) {
    return {
      title: stem.slice(0, sepIdx).trim() || stem,
      artist: stem.slice(sepIdx + 3).trim(),
    };
  }
  return { title: stem || cleanName, artist: '' };
}

export function classifyAudioEntry(entryPath) {
  const normalized = String(entryPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
  const segments = normalized.split('/').filter(Boolean);
  const fileName = segments.at(-1) || normalized;
  const dirSegments = segments.slice(0, -1);

  for (let i = dirSegments.length - 1; i >= 0; i -= 1) {
    const trimmed = dirSegments[i].trim();
    if (BP_DIR_PATTERN.test(trimmed) || BP_DIR_PARTIAL_PATTERN.test(trimmed)) {
      return 'bp';
    }
    if (THEME_DIR_PATTERN.test(trimmed) || THEME_DIR_PARTIAL_PATTERN.test(trimmed)) {
      return 'theme';
    }
  }

  const dot = fileName.lastIndexOf('.');
  const stem = dot > 0 ? fileName.slice(0, dot) : fileName;
  for (const pattern of THEME_TITLE_PATTERNS) {
    if (pattern.test(stem)) {
      return 'theme';
    }
  }

  return 'bp';
}

function describeAudioPath(rawPath, directory = false) {
  const path = String(rawPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
  const segments = path.split('/').filter(Boolean);
  const fileName = segments.at(-1) || '';
  const isDirectory = directory || path.endsWith('/');
  const ignored = isDirectory || segments.includes('__MACOSX') || fileName.startsWith('._');
  return { path, fileName, isDirectory, mimeType: ignored ? '' : getAudioMimeType(fileName) };
}

function audioEntry({ path, fileName, mimeType }, blob, size) {
  return { path, fileName, ...parseTrackMetadata(fileName), mimeType, category: classifyAudioEntry(path), blob, size };
}

export const DEFAULT_AUDIO_IMPORT_BATCH_SIZE = 8;

const defaultYieldToMain = () => new Promise((resolve) => setTimeout(resolve, 0));

function normalizeBatchSize(batchSize) {
  return Number.isSafeInteger(batchSize) && batchSize > 0 ? batchSize : DEFAULT_AUDIO_IMPORT_BATCH_SIZE;
}

export function inspectAudioFile(file) {
  const info = describeAudioPath(file?.webkitRelativePath || file?.name);
  if (!info.mimeType || !Number.isSafeInteger(file?.size) || file.size <= 0) {
    return { entry: null, fileName: info.fileName || String(file?.name || ''), ignored: true };
  }
  return { entry: audioEntry(info, file, file.size), fileName: info.fileName, ignored: false };
}

// Snapshot live FileLists before the input is reset. Only inspect metadata: the
// original File is the playback source, even for files larger than ZIP limits.
export async function parseAudioFiles(files, {
  signal,
  batchSize = DEFAULT_AUDIO_IMPORT_BATCH_SIZE,
  onProgress,
  yieldFn,
} = {}) {
  const selected = Array.from(files ?? []);
  const total = selected.length;
  const chunkSize = normalizeBatchSize(batchSize);
  const yieldToMain = typeof yieldFn === 'function' ? yieldFn : defaultYieldToMain;
  const entries = [];
  let ignored = 0;
  let processed = 0;

  for (let start = 0; start < total; start += chunkSize) {
    throwIfAborted(signal);
    const end = Math.min(start + chunkSize, total);
    let currentName = '';
    for (let i = start; i < end; i += 1) {
      throwIfAborted(signal);
      const inspected = inspectAudioFile(selected[i]);
      currentName = inspected.fileName;
      processed += 1;
      if (!inspected.entry) {
        ignored += 1;
        continue;
      }
      entries.push(inspected.entry);
    }
    throwIfAborted(signal);
    const percent = total > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 100;
    onProgress?.({
      phase: end >= total ? 'done' : 'scan',
      processed,
      total,
      imported: entries.length,
      skipped: 0,
      ignored,
      percent,
      currentName,
    });
    throwIfAborted(signal);
    if (end < total) {
      await yieldToMain();
      throwIfAborted(signal);
    }
  }
  return {
    entries,
    skippedCount: ignored,
    ignoredCount: ignored,
    skippedEncrypted: [],
    skippedUnsupported: [],
  };
}

// A browser File stays on disk. Limits bound work and retained decoded Blob data.
// On replacement, old and new libraries intentionally coexist until commit.
const MiB = 1024 * 1024;
export const MAX_ZIP_ARCHIVE_BYTES = 512 * MiB;
export const MAX_ENTRY_COMPRESSED_BYTES = 64 * MiB;
export const MAX_ENTRY_UNCOMPRESSED_BYTES = 64 * MiB;
export const MAX_TOTAL_UNCOMPRESSED_BYTES = 256 * MiB;
export const MAX_CENTRAL_DIRECTORY_BYTES = 2 * MiB;
export const MAX_ZIP_ENTRIES = 1024;
export const MAX_AUDIO_ENTRIES = 100;

const PAYLOAD_CHUNK_BYTES = 16 * 1024;
const DESCRIPTOR_SIG = 0x08074b50;
const DESCRIPTOR_FLAG = 0x0008;
const ENCRYPTED_FLAGS = 0x2041;
const STANDARD_FLAGS = 0x284f;
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let crc = index;
  for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  return crc;
});

function abortReason(signal) {
  return signal.reason ?? new DOMException('已取消 ZIP 导入。', 'AbortError');
}

function throwIfAborted(signal) {
  if (signal?.aborted) throw abortReason(signal);
}

function lowerLimit(requested, hardLimit) {
  return Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, hardLimit) : hardLimit;
}

function dataView(bytes) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function readBlobSlice(blob, signal) {
  throwIfAborted(signal);
  if (!signal) return blob.arrayBuffer();
  if (typeof FileReader === 'function' && blob instanceof Blob) {
    // Unlike Blob.arrayBuffer(), FileReader can cancel an in-progress slice.
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      const abort = () => reader.abort();
      const finish = (settle, result) => {
        signal.removeEventListener('abort', abort);
        settle(result);
      };
      reader.onload = () => finish(resolve, reader.result);
      reader.onerror = () => finish(reject, reader.error);
      reader.onabort = () => finish(reject, abortReason(signal));
      signal.addEventListener('abort', abort, { once: true });
      try { reader.readAsArrayBuffer(blob); } catch (err) { finish(reject, err); }
    });
  }
  // Without FileReader, only a bounded, obsolete slice may remain in flight.
  return new Promise((resolve, reject) => {
    const abort = () => reject(abortReason(signal));
    signal.addEventListener('abort', abort, { once: true });
    Promise.resolve().then(() => {
      throwIfAborted(signal);
      return blob.arrayBuffer();
    }).then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

function zipSource(input, signal) {
  let bytes;
  if (ArrayBuffer.isView(input)) bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  else if (input instanceof ArrayBuffer) bytes = new Uint8Array(input);
  const blobLike = !bytes && Number.isSafeInteger(input?.size) && input.size >= 0 && typeof input.slice === 'function';
  if (!bytes && !blobLike) throw new Error('不支持的 ZIP 输入类型，请选择标准 .zip 文件。');
  const size = bytes?.byteLength ?? input.size;
  return {
    size,
    storedBlob: typeof Blob === 'function' && input instanceof Blob ? input : null,
    async read(start, length) {
      throwIfAborted(signal);
      if (start < 0 || length < 0 || start + length > size) throw new Error('ZIP 读取范围越界。');
      const slice = bytes ? bytes.subarray(start, start + length) : new Uint8Array(await readBlobSlice(input.slice(start, start + length), signal));
      throwIfAborted(signal);
      if (slice.byteLength !== length) throw new Error('ZIP 切片读取不完整。');
      return slice;
    },
  };
}

async function readDirectory(source, { maxDirectoryBytes, maxZipEntries }) {
  if (source.size < 22) throw new Error('ZIP 文件过小或格式已损坏。');
  const tailStart = Math.max(0, source.size - 65557);
  const tail = dataView(await source.read(tailStart, source.size - tailStart));
  let eocd = tail.byteLength - 22;
  let lengthMatched = false;
  for (; eocd >= 0; eocd -= 1) {
    if (tail.getUint32(eocd, true) !== EOCD_SIG || eocd + 22 + tail.getUint16(eocd + 20, true) !== tail.byteLength) continue;
    lengthMatched = true;
    const size = tail.getUint32(eocd + 12, true);
    const offset = tail.getUint32(eocd + 16, true);
    if (size === 0xffffffff || offset === 0xffffffff || size + offset === tailStart + eocd) break;
  }
  if (eocd < 0) {
    throw new Error(lengthMatched ? 'ZIP 中央目录边界与结束标记不一致。' : '未找到有效的 ZIP 中央目录结束标记（EOCD）。');
  }
  const disk = tail.getUint16(eocd + 4, true);
  const directoryDisk = tail.getUint16(eocd + 6, true);
  const diskEntries = tail.getUint16(eocd + 8, true);
  const count = tail.getUint16(eocd + 10, true);
  const size = tail.getUint32(eocd + 12, true);
  const start = tail.getUint32(eocd + 16, true);
  if ([disk, directoryDisk, diskEntries, count].includes(0xffff) || size === 0xffffffff || start === 0xffffffff) {
    throw new Error('暂不支持 ZIP64，请拆分为标准 ZIP 压缩包后导入。');
  }
  if (disk !== 0 || directoryDisk !== 0 || diskEntries !== count) throw new Error('不支持分卷 ZIP，或 ZIP 中央目录记录数不一致。');
  if (size > maxDirectoryBytes) throw new Error('ZIP 中央目录体积超出安全上限。');
  if (count > maxZipEntries) throw new Error('ZIP 中央目录记录数超过安全上限。');
  if (count * 46 > size) throw new Error('ZIP 中央目录记录数或长度不一致。');
  const bytes = await source.read(start, size);
  return { bytes, count, start };
}

function checkExtraFields(view, start, end) {
  for (let i = start; i < end;) {
    if (i + 4 > end) throw new Error('ZIP 扩展字段不完整。');
    if (view.getUint16(i, true) === 0x0001) throw new Error('暂不支持 ZIP64 扩展字段。');
    i += 4 + view.getUint16(i + 2, true);
    if (i > end) throw new Error('ZIP 扩展字段长度越界。');
  }
}

function parseDirectory({ bytes, count, start }, limits) {
  const view = dataView(bytes);
  const records = [];
  let cursor = 0;
  let totalBytes = 0;
  let audioCount = 0;
  for (let i = 0; i < count; i += 1) {
    if (cursor + 46 > bytes.length || view.getUint32(cursor, true) !== CD_HEADER_SIG) throw new Error('ZIP 中央目录记录不完整或签名异常。');
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const crc = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const size = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const disk = view.getUint16(cursor + 34, true);
    const attrs = view.getUint32(cursor + 38, true);
    const localOffset = view.getUint32(cursor + 42, true);
    if ([compressedSize, size, localOffset].includes(0xffffffff) || disk === 0xffff) throw new Error('暂不支持 ZIP64 记录。');
    if (disk !== 0) throw new Error('不支持分卷 ZIP。');
    if (flags & ~STANDARD_FLAGS) throw new Error('ZIP 记录使用不支持的通用标记。');
    const nameStart = cursor + 46;
    const nameEnd = nameStart + nameLength;
    cursor = nameEnd + extraLength + commentLength;
    if (!nameLength || cursor > bytes.length || localOffset + 30 > start) throw new Error('ZIP 中央目录字段或本地文件头偏移越界。');
    checkExtraFields(view, nameEnd, nameEnd + extraLength);

    const name = bytes.subarray(nameStart, nameEnd);
    const info = describeAudioPath(decodeZipEntryName(name, flags), Boolean(attrs & 0x10));
    const { fileName, mimeType } = info;
    const encrypted = Boolean(flags & ENCRYPTED_FLAGS);
    const supported = method === 0 || method === 8;
    if (!encrypted && method === 0 && (compressedSize !== size || flags & 0x0006)) throw new Error(`ZIP Stored 记录长度或标记不一致（${fileName}）。`);
    if (size > limits.maxEntryBytes || compressedSize > limits.maxCompressedBytes) throw new Error(`ZIP 单条记录压缩或解压体积超出安全上限（${fileName}）。`);
    totalBytes += size;
    if (totalBytes > limits.maxTotalBytes) throw new Error(`ZIP 累计解压体积超出安全上限（${fileName}）。`);
    if (mimeType && ++audioCount > limits.maxAudioEntries) throw new Error(`ZIP 内音频文件数量超过安全上限（最多支持 ${limits.maxAudioEntries} 首）。`);
    records.push({ flags, method, crc, compressedSize, size, localOffset, name, ...info, encrypted, supported });
  }
  if (cursor !== bytes.length) throw new Error('ZIP 中央目录记录数与目录长度不一致。');
  return records;
}

async function validateLocalRecords(source, records, directoryStart) {
  const localOrder = [...records].sort((a, b) => a.localOffset - b.localOffset);
  if ((localOrder[0]?.localOffset ?? directoryStart) !== 0) throw new Error('ZIP 本地记录起始偏移异常。');
  for (let i = 0; i < localOrder.length; i += 1) {
    const record = localOrder[i];
    const { localOffset, flags, method, crc, compressedSize, size, name, fileName } = record;
    const nextOffset = localOrder[i + 1]?.localOffset ?? directoryStart;
    if (localOffset + 30 > nextOffset) throw new Error(`ZIP 本地记录重叠或越界（${fileName}）。`);
    const local = dataView(await source.read(localOffset, 30));
    if (local.getUint32(0, true) !== LOCAL_HEADER_SIG || local.getUint16(6, true) !== flags || local.getUint16(8, true) !== method) {
      throw new Error(`ZIP 本地文件头与中央目录不一致（${fileName}）。`);
    }
    const hasDescriptor = Boolean(flags & DESCRIPTOR_FLAG);
    for (const [offset, expected] of [[14, crc], [18, compressedSize], [22, size]]) {
      const value = local.getUint32(offset, true);
      if (value !== expected && !(hasDescriptor && value === 0)) throw new Error(`ZIP 本地文件头的 CRC32 或长度不一致（${fileName}）。`);
    }
    const nameLength = local.getUint16(26, true);
    const extraLength = local.getUint16(28, true);
    const dataStart = localOffset + 30 + nameLength + extraLength;
    const dataEnd = dataStart + compressedSize;
    const descriptorLength = nextOffset - dataEnd;
    if (nameLength !== name.length || (hasDescriptor ? descriptorLength !== 12 && descriptorLength !== 16 : descriptorLength !== 0)) {
      throw new Error(`ZIP 本地文件数据或描述符边界不一致（${fileName}）。`);
    }
    const localFields = await source.read(localOffset + 30, nameLength + extraLength);
    if (!name.every((value, index) => localFields[index] === value)) throw new Error(`ZIP 本地文件名与中央目录不一致（${fileName}）。`);
    checkExtraFields(dataView(localFields), nameLength, localFields.length);
    if (hasDescriptor) {
      const descriptor = dataView(await source.read(dataEnd, descriptorLength));
      const offset = descriptorLength - 12;
      if ((offset && descriptor.getUint32(0, true) !== DESCRIPTOR_SIG) || descriptor.getUint32(offset, true) !== crc
        || descriptor.getUint32(offset + 4, true) !== compressedSize || descriptor.getUint32(offset + 8, true) !== size) {
        throw new Error(`ZIP 数据描述符 CRC32 或长度不一致（${fileName}）。`);
      }
    }
    record.dataStart = dataStart;
  }
}

async function* readPayload(source, { dataStart, compressedSize }) {
  for (let offset = 0; offset < compressedSize; offset += PAYLOAD_CHUNK_BYTES) {
    yield await source.read(dataStart + offset, Math.min(PAYLOAD_CHUNK_BYTES, compressedSize - offset));
  }
}

async function* inflatePayload(chunks, signal) {
  if (typeof DecompressionStream !== 'function') throw new Error('当前运行环境不支持原生 DecompressionStream("deflate-raw") 解压。');
  const decompressor = new DecompressionStream('deflate-raw');
  const input = new ReadableStream({
    async pull(controller) {
      const { done, value } = await chunks.next();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel() { return chunks.return(); },
  });
  const reader = input.pipeThrough(decompressor, { signal }).getReader();
  try {
    while (true) {
      throwIfAborted(signal);
      const { value, done } = await reader.read();
      if (done) return;
      yield value;
    }
  } finally {
    try { await reader.cancel(); } catch { /* decompressor may already be errored */ }
    reader.releaseLock();
  }
}

async function validatePayload(source, record, signal) {
  const { dataStart, compressedSize, size, method, crc, fileName, mimeType } = record;
  const storedBlob = method === 0 && source.storedBlob;
  const parts = mimeType && size && !storedBlob ? [] : null;
  const raw = readPayload(source, record);
  const payload = method === 0 ? raw : inflatePayload(raw, signal);
  let actualLength = 0;
  let actualCrc = 0xffffffff;
  try {
    for await (const chunk of payload) {
      throwIfAborted(signal);
      actualLength += chunk.byteLength;
      // Bound actual output by the pre-validated declared entry and cumulative budgets.
      if (actualLength > size) throw new Error('实际解压长度超过声明长度');
      for (let i = 0; i < chunk.byteLength; i += 1) actualCrc = (actualCrc >>> 8) ^ CRC_TABLE[(actualCrc ^ chunk[i]) & 0xff];
      if (parts) parts.push(new Blob([chunk]));
    }
    throwIfAborted(signal);
    if (actualLength !== size) throw new Error('实际解压长度与声明长度不一致');
    if (((actualCrc ^ 0xffffffff) >>> 0) !== crc) throw new Error('CRC32 校验失败');
  } catch (err) {
    throwIfAborted(signal);
    throw new Error(`ZIP 文件数据已损坏或解压失败（${fileName}）：${err?.message || '未知错误'}`, { cause: err });
  }
  if (!mimeType || !size) return null;
  return storedBlob ? storedBlob.slice(dataStart, dataStart + compressedSize, mimeType) : new Blob(parts, { type: mimeType });
}

export async function parseAudioZipArchive(input, options = {}) {
  const signal = options?.signal;
  const onProgress = typeof options?.onProgress === 'function' ? options.onProgress : null;
  const chunkSize = normalizeBatchSize(options?.batchSize);
  const yieldToMain = typeof options?.yieldFn === 'function' ? options.yieldFn : defaultYieldToMain;
  const limits = {
    maxArchiveBytes: lowerLimit(options?.maxArchiveBytes, MAX_ZIP_ARCHIVE_BYTES),
    maxCompressedBytes: lowerLimit(options?.maxCompressedBytes, MAX_ENTRY_COMPRESSED_BYTES),
    maxEntryBytes: lowerLimit(options?.maxEntryBytes, MAX_ENTRY_UNCOMPRESSED_BYTES),
    maxTotalBytes: lowerLimit(options?.maxTotalBytes, MAX_TOTAL_UNCOMPRESSED_BYTES),
    maxDirectoryBytes: lowerLimit(options?.maxDirectoryBytes, MAX_CENTRAL_DIRECTORY_BYTES),
    maxZipEntries: lowerLimit(options?.maxZipEntries, MAX_ZIP_ENTRIES),
    maxAudioEntries: lowerLimit(options?.maxAudioEntries, MAX_AUDIO_ENTRIES),
  };
  throwIfAborted(signal);
  const source = zipSource(input, signal);
  if (source.size > limits.maxArchiveBytes) throw new Error(`ZIP 压缩包体积超出安全上限（${limits.maxArchiveBytes} 字节）。`);
  const directory = await readDirectory(source, limits);
  const records = parseDirectory(directory, limits);
  const totalNonDir = records.filter((record) => !record.isDirectory).length;
  onProgress?.({
    phase: 'unpack',
    processed: 0,
    total: totalNonDir,
    imported: 0,
    skipped: 0,
    ignored: 0,
    percent: 5,
    currentName: '',
  });
  throwIfAborted(signal);
  await validateLocalRecords(source, records, directory.start);

  const entries = [];
  const skippedEncrypted = [];
  const skippedUnsupported = [];
  let processedNonDir = 0;
  let batchCounter = 0;
  let ignored = 0;

  for (const record of records) {
    throwIfAborted(signal);
    const { fileName, mimeType, size, encrypted, supported, isDirectory } = record;
    if (encrypted || !supported) {
      // Unsupported payloads are never imported; their record boundaries are still validated.
      if (mimeType) (encrypted ? skippedEncrypted : skippedUnsupported).push(fileName);
      if (!isDirectory) {
        processedNonDir += 1;
        batchCounter += 1;
        ignored += 1;
      }
    } else {
      const blob = await validatePayload(source, record, signal);
      if (blob) {
        entries.push(audioEntry(record, blob, size));
      } else if (!isDirectory) {
        ignored += 1;
      }
      if (!isDirectory) {
        processedNonDir += 1;
        batchCounter += 1;
      }
    }

    if (!isDirectory && (batchCounter >= chunkSize || processedNonDir === totalNonDir)) {
      batchCounter = 0;
      const percent = totalNonDir > 0 ? Math.min(70, 5 + Math.round((processedNonDir / totalNonDir) * 65)) : 70;
      onProgress?.({
        phase: 'unpack',
        processed: processedNonDir,
        total: totalNonDir,
        imported: entries.length,
        skipped: 0,
        ignored,
        percent,
        currentName: fileName || '',
      });
      throwIfAborted(signal);
      if (processedNonDir < totalNonDir) {
        await yieldToMain();
        throwIfAborted(signal);
      }
    }
  }
  throwIfAborted(signal);
  const skippedCount = totalNonDir - entries.length;
  return {
    entries,
    themeEntries: entries.filter((entry) => entry.category === 'theme'),
    bpEntries: entries.filter((entry) => entry.category === 'bp'),
    skippedEncrypted,
    skippedUnsupported,
    skippedCount,
    ignoredCount: skippedCount,
  };
}
