/**
 * 全局音效与双曲库音频引擎（零外部依赖，100% 离线可用）
 * 1. 全局 BP 禁选音效：Ban（低沉金属封锁重击）、Pick（海克斯晶亮锁定和弦）、Hover（轻触音）— 全局生效于所有模式；
 * 2. 10 首英雄联盟电竞 BP 专用音乐池：每小局随机抽取且单场系列赛（BO3/BO5）绝不重复，仅在 BP 期间循环播放；
 * 3. 16 首英雄联盟主题曲库：日历切换至比赛日时自动随机播放，进入 BP 时自动切回 BP 音乐。
 */

import { DEFAULT_AUDIO_IMPORT_BATCH_SIZE, inspectAudioFile, parseAudioZipArchive } from './audio_zip_import.js';

let sharedCtx = null;
let globalSoundEnabled = true;
const missingBuiltInAudioUrls = new Set();
const managedObjectUrls = new Set();
const audioStateListeners = new Set();
let audioStateQueued = false;
let lastAudioState = null;

export function getAudioPlaybackState() {
  return {
    bp: { track: getCurrentBpBgmTrack(), status: bgmState.status },
    anthem: { track: getCurrentAnthem(), status: anthemState.status },
  };
}

export function subscribeAudioState(listener) {
  audioStateListeners.add(listener);
  return () => audioStateListeners.delete(listener);
}

function notifyAudioState() {
  if (audioStateQueued) return;
  audioStateQueued = true;
  queueMicrotask(() => {
    audioStateQueued = false;
    const next = getAudioPlaybackState();
    if (lastAudioState && ['bp', 'anthem'].every((kind) =>
      lastAudioState[kind].track === next[kind].track && lastAudioState[kind].status === next[kind].status)) return;
    lastAudioState = next;
    for (const listener of audioStateListeners) {
      try { listener(next); } catch (err) { console.error('音频状态监听器异常', err); }
    }
  });
}

function setPlaybackStatus(state, status) {
  state.status = status;
  notifyAudioState();
}

function createManagedObjectUrl(blob) {
  if (!blob || typeof globalThis.URL?.createObjectURL !== 'function') return '';
  const url = URL.createObjectURL(blob);
  if (typeof url !== 'string' || !url || managedObjectUrls.has(url)) return '';
  managedObjectUrls.add(url);
  return url;
}

function revokeManagedObjectUrl(url) {
  if (!managedObjectUrls.delete(url)) return;
  try { globalThis.URL?.revokeObjectURL?.(url); } catch { /* ignore */ }
}

export function getManagedObjectUrlCount() {
  return managedObjectUrls.size;
}

function isAutoplayNotAllowedError(err) {
  if (!err) return false;
  const name = String(err.name || '');
  const msg = String(err.message || '');
  return name === 'NotAllowedError' || /NotAllowedError|user didn't interact|autoplay/i.test(msg);
}

function detachManagedAudio(state) {
  const audio = state.audioEl;
  state.audioEl = null;
  const cleanup = state.cleanupAudio;
  state.cleanupAudio = null;
  if (cleanup) cleanup();
  else if (audio) {
    try { audio.pause(); } catch { /* ignore */ }
  }
}

function attachManagedAudio(state, audio, { onError, onEnded }) {
  let cleaned = false;
  let retryTarget = null;
  let inFlight = false;
  const retryEvents = ['pointerdown', 'keydown', 'click'];
  const isCurrent = () => !cleaned && state.active && state.audioEl === audio;

  const removeRetryListeners = () => {
    for (const ev of retryEvents) retryTarget?.removeEventListener?.(ev, tryPlay, true);
    retryTarget = null;
  };
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    removeRetryListeners();
    audio.removeEventListener?.('error', handleError);
    if (onEnded) audio.removeEventListener?.('ended', handleEnded);
    try { audio.pause(); } catch { /* ignore */ }
    try {
      audio.removeAttribute?.('src');
      audio.load?.();
    } catch { /* ignore */ }
  };
  const handleError = () => {
    if (!isCurrent()) return;
    detachManagedAudio(state);
    onError();
  };
  const handleEnded = () => {
    if (isCurrent()) onEnded();
  };
  const handleSuccess = () => {
    inFlight = false;
    if (!isCurrent()) return;
    removeRetryListeners();
    setPlaybackStatus(state, 'playing');
  };
  const handlePlayError = (err) => {
    inFlight = false;
    if (!isCurrent()) return;
    if (!isAutoplayNotAllowedError(err)) {
      handleError();
      return;
    }
    setPlaybackStatus(state, 'blocked');
    if (!retryTarget) {
      retryTarget = globalThis.document || globalThis.window;
      for (const ev of retryEvents) retryTarget?.addEventListener?.(ev, tryPlay, { capture: true, passive: true });
    }
  };
  function tryPlay() {
    if (inFlight || !isCurrent()) return;
    inFlight = true;
    try {
      const play = audio.play();
      if (play && typeof play.then === 'function') Promise.resolve(play).then(handleSuccess, handlePlayError);
      else handleSuccess();
    } catch (err) {
      // Handle synchronous browser errors after the caller has installed its playback state.
      queueMicrotask(() => handlePlayError(err));
    }
  }

  state.audioEl = audio;
  state.cleanupAudio = cleanup;
  audio.addEventListener?.('error', handleError, { once: true });
  if (onEnded) audio.addEventListener?.('ended', handleEnded, { once: true });
  setPlaybackStatus(state, 'pending');
  tryPlay();
}

function fadeOutAndDisconnectGain(stateObj, { immediate = false } = {}) {
  if (stateObj.disconnectTimer) {
    clearTimeout(stateObj.disconnectTimer);
    stateObj.disconnectTimer = null;
    try { stateObj.fadingGain?.disconnect?.(); } catch { /* ignore */ }
    stateObj.fadingGain = null;
  }
  const gainNode = stateObj.masterGain;
  stateObj.masterGain = null;
  if (!gainNode) return;
  if (immediate || !sharedCtx) {
    try { gainNode.disconnect?.(); } catch { /* ignore */ }
    return;
  }
  try {
    const now = sharedCtx.currentTime;
    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(gainNode.gain.value || 0.001, now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  } catch { /* ignore */ }
  const timer = setTimeout(() => {
    if (stateObj.disconnectTimer === timer) {
      stateObj.disconnectTimer = null;
      stateObj.fadingGain = null;
    }
    try { gainNode.disconnect?.(); } catch { /* ignore */ }
  }, 200);
  timer.unref?.();
  stateObj.disconnectTimer = timer;
  stateObj.fadingGain = gainNode;
}

export function clearMissingAudioCache() {
  missingBuiltInAudioUrls.clear();
}

export function setGlobalSoundEnabled(enabled) {
  globalSoundEnabled = enabled !== false;
  if (!globalSoundEnabled) {
    stopBpBgm();
    stopAnthem();
  }
  return globalSoundEnabled;
}

export function isGlobalSoundEnabled() {
  return globalSoundEnabled;
}

function getAudioContext() {
  const Ctx = globalThis.window?.AudioContext || globalThis.window?.webkitAudioContext || globalThis.AudioContext;
  if (!Ctx) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

/**
 * Ban 人音效（全局音效）：低频下潜重击 + 金属冷冽余震
 */
export function playBanSound({ force = false } = {}) {
  if (!force && !globalSoundEnabled) return false;
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    const now = ctx.currentTime;

    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(145, now);
    subOsc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.32, now + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    subOsc.connect(subGain).connect(ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.36);

    for (const [freq, dur, vol] of [[440, 0.24, 0.09], [622.25, 0.28, 0.07], [220, 0.32, 0.1]]) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.86, now + dur);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(260, now + dur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    const noiseLen = Math.floor(ctx.sampleRate * 0.09);
    const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (noiseLen * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(900, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.16, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    noise.connect(nFilter).connect(nGain).connect(ctx.destination);
    noise.start(now);
    return true;
  } catch {
    return false;
  }
}

/**
 * Pick 选人锁定音效（全局音效）：海克斯清亮五度上扬和弦 + 晶体锁定余韵
 */
export function playPickSound({ force = false } = {}) {
  if (!force && !globalSoundEnabled) return false;
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    const now = ctx.currentTime;

    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(196, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(261.63, now + 0.12);
    bodyGain.gain.setValueAtTime(0.001, now);
    bodyGain.gain.linearRampToValueAtTime(0.22, now + 0.015);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    bodyOsc.connect(bodyGain).connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.45);

    const notes = [
      { freq: 523.25, delay: 0.0, dur: 0.46, vol: 0.13, type: 'triangle' },
      { freq: 783.99, delay: 0.045, dur: 0.50, vol: 0.12, type: 'triangle' },
      { freq: 1046.5, delay: 0.09, dur: 0.56, vol: 0.10, type: 'sine' },
      { freq: 1567.98, delay: 0.11, dur: 0.40, vol: 0.05, type: 'sine' },
    ];
    for (const n of notes) {
      const start = now + n.delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(n.vol, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, start + n.dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + n.dur + 0.02);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * 轻触预亮英雄的细微点击音（全局音效）
 */
export function playHoverSound({ force = false } = {}) {
  if (!force && !globalSoundEnabled) return false;
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.035);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
    return true;
  } catch {
    return false;
  }
}

/* ==================== 10 首英雄联盟电竞 BP 专用音乐池（单场系列赛每局不重复） ==================== */
export const BP_BGM_TRACKS = Object.freeze([
  { id: 'BP_01', title: 'Way Too Long',                       artist: '高允贞',                                    source: '高允贞 · BP 专用曲',                                 file: 'audio/bp/01_way_too_long.mp3',      sourceFile: 'Way Too Long - 高允贞.mp3',                                        bpm: 118, bass: [73.42, 58.27, 65.41, 55.00], arp: [293.66, 349.23, 440.00, 523.25] },
  { id: 'BP_02', title: 'BLG Vs GEN (s16总决赛 第二局BP音乐)', artist: '浠沥沥',                                    source: '浠沥沥 · S16 总决赛 G2 BP',                          file: 'audio/bp/02_blg_vs_gen_s16_g2.mp3', sourceFile: 'BLG Vs GEN (s16总决赛 第二局BP音乐) - 浠沥沥.mp3',                 bpm: 126, bass: [82.41, 65.41, 73.42, 61.74], arp: [329.63, 392.00, 493.88, 659.25] },
  { id: 'BP_03', title: 'Face Off',                           artist: 'Alexander Hitchens',                        source: 'Alexander Hitchens · BP 专用曲',                     file: 'audio/bp/03_face_off.mp3',          sourceFile: 'Face Off - Alexander Hitchens.mp3',                                bpm: 130, bass: [65.41, 51.91, 58.27, 49.00], arp: [261.63, 311.13, 392.00, 466.16] },
  { id: 'BP_04', title: 'Going 4 Gold - Insturmental',        artist: 'LWatcher',                                  source: 'LWatcher · BP 专用曲',                               file: 'audio/bp/04_going_4_gold.mp3',      sourceFile: 'Going 4 Gold - Insturmental - LWatcher.mp3',                       bpm: 114, bass: [69.30, 55.00, 61.74, 51.91], arp: [277.18, 329.63, 415.30, 554.37] },
  { id: 'BP_05', title: 'Let Em Know',                        artist: 'Alexander Hitchens、Brandon Terrill Lowe',  source: 'Alexander Hitchens、Brandon Terrill Lowe · BP 专用曲', file: 'audio/bp/05_let_em_know.mp3',       sourceFile: 'Let Em Know - Alexander Hitchens、Brandon Terrill Lowe.mp3',        bpm: 124, bass: [77.78, 61.74, 69.30, 58.27], arp: [311.13, 369.99, 466.16, 622.25] },
  { id: 'BP_06', title: 'Prevail',                            artist: 'Lost Heroes、JayXTurbo、CFlow',             source: 'Lost Heroes、JayXTurbo、CFlow · BP 专用曲',           file: 'audio/bp/06_prevail.mp3',           sourceFile: 'Prevail - Lost Heroes、JayXTurbo、CFlow.mp3',                       bpm: 128, bass: [61.74, 49.00, 55.00, 46.25], arp: [246.94, 293.66, 369.99, 493.88] },
  { id: 'BP_07', title: 'Re-Up',                              artist: 'Chris Dececio、J Nolan',                    source: 'Chris Dececio、J Nolan · BP 专用曲',                 file: 'audio/bp/07_re_up.mp3',             sourceFile: 'Re-Up - Chris Dececio、J Nolan.mp3',                               bpm: 120, bass: [87.31, 69.30, 77.78, 65.41], arp: [349.23, 415.30, 523.25, 698.46] },
  { id: 'BP_08', title: 'Runaway',                            artist: 'Glen Check',                                source: 'Glen Check · BP 专用曲',                             file: 'audio/bp/08_runaway.mp3',           sourceFile: 'Runaway - Glen Check.mp3',                                         bpm: 116, bass: [55.00, 65.41, 73.42, 61.74], arp: [220.00, 261.63, 329.63, 440.00] },
  { id: 'BP_09', title: 'Whole Lot of Money',                 artist: 'Alexander Hitchens、Brandon Terrill Lowe',  source: 'Alexander Hitchens、Brandon Terrill Lowe · BP 专用曲', file: 'audio/bp/09_whole_lot_of_money.mp3', sourceFile: 'Whole Lot of Money - Alexander Hitchens、Brandon Terrill Lowe.mp3', bpm: 134, bass: [73.42, 65.41, 58.27, 55.00], arp: [293.66, 329.63, 440.00, 587.33] },
  { id: 'BP_10', title: 'Worlds 2023',                        artist: '紧跟党的思想',                               source: '紧跟党的思想 · Worlds 2023 BP',                      file: 'audio/bp/10_worlds_2023.mp3',       sourceFile: 'Worlds 2023 - 紧跟党的思想.mp3',                                    bpm: 122, bass: [65.41, 73.42, 82.41, 55.00], arp: [261.63, 329.63, 392.00, 523.25] },
]);

export const DEFAULT_ENABLED_BP_BGM = Object.freeze(BP_BGM_TRACKS.map((t) => t.id));

function emptyImportedPools() {
  return { archiveName: '', theme: [], bp: [], bpCursor: -1, themeCursor: -1, failedUrls: new Set() };
}

let importedPools = emptyImportedPools();
let pendingAudioImport = null;
const SYNTH_BP_TRACK = Object.freeze({ id: 'SYNTH_BP', title: '离线合成 BP 音乐', source: '离线合成 · 非原曲', isSynthetic: true });
const SYNTH_THEME_TRACK = Object.freeze({ id: 'SYNTH_THEME', title: '离线合成主题音乐', artist: '离线合成 · 非原曲', isSynthetic: true });

const bgmState = {
  active: false,
  mode: null, // 'custom' | 'synth'
  status: 'stopped',
  currentTrack: null,
  requestedTrackId: '',
  lastTrackId: '',
  customUrl: '',
  uploadedTrackUrls: new Map(),
  uploadedTrackNames: new Map(),
  audioEl: null,
  cleanupAudio: null,
  autoplayBlocked: false,
  timer: null,
  masterGain: null,
  disconnectTimer: null,
  step: 0,
};

export function setUploadedBpTrackFile(trackId, file) {
  if (!trackId || !file) return '';
  const prev = bgmState.uploadedTrackUrls.get(trackId);
  const url = createManagedObjectUrl(file);
  if (!url) return '';
  revokeManagedObjectUrl(prev);
  bgmState.uploadedTrackUrls.set(trackId, url);
  const name = String(file.name || `${trackId}.mp3`);
  bgmState.uploadedTrackNames.set(trackId, name);
  return name;
}

export function clearUploadedBpTrackFile(trackId) {
  if (!trackId) return false;
  const prev = bgmState.uploadedTrackUrls.get(trackId);
  if (prev) revokeManagedObjectUrl(prev);
  bgmState.uploadedTrackUrls.delete(trackId);
  bgmState.uploadedTrackNames.delete(trackId);
  return Boolean(prev);
}

export function getUploadedBpTrackFileName(trackId) {
  return bgmState.uploadedTrackNames.get(trackId) || '';
}

export function setUploadedBpBgmFile(file) {
  return setUploadedBpTrackFile('BP_01', file);
}

export function getUploadedBpBgmFileName() {
  return getUploadedBpTrackFileName('BP_01');
}

export function getCurrentBpBgmTrack() {
  return bgmState.active ? bgmState.currentTrack : null;
}

/**
 * 为当前小局抽取一首随机且本场系列赛未播放过的 BP 背景音乐
 */
export function pickUniqueBpBgmTrack({ enabledIds = DEFAULT_ENABLED_BP_BGM, excludeIds = [], rng = Math.random } = {}) {
  const excludeSet = new Set(excludeIds || []);
  if (importedPools.bp.length > 0) {
    const usable = importedPools.bp.filter((t) => !importedPools.failedUrls.has(t.url));
    if (!usable.length) return null;
    let candidates = usable.filter((t) => !excludeSet.has(t.id));
    if (!candidates.length) {
      candidates = usable.length > 1 ? usable.filter((t) => t.id !== bgmState.lastTrackId) : usable;
    }
    const chosen = candidates[Math.floor(rng() * candidates.length)] || usable[0];
    bgmState.lastTrackId = chosen.id;
    importedPools.bpCursor = importedPools.bp.indexOf(chosen);
    return chosen;
  }
  const validSet = new Set(Array.isArray(enabledIds) && enabledIds.length ? enabledIds : DEFAULT_ENABLED_BP_BGM);
  const pool = BP_BGM_TRACKS.filter((t) => validSet.has(t.id));
  const usable = pool.length ? pool : [...BP_BGM_TRACKS];
  let candidates = usable.filter((t) => !excludeSet.has(t.id));
  if (!candidates.length) {
    candidates = usable.length > 1 ? usable.filter((t) => t.id !== bgmState.lastTrackId) : usable;
  }
  const chosen = candidates[Math.floor(rng() * candidates.length)] || usable[0];
  bgmState.lastTrackId = chosen.id;
  return chosen;
}

function startSynthLoop(track = BP_BGM_TRACKS[0], volume = 0.22) {
  const ctx = getAudioContext();
  if (!ctx) return false;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, ctx.currentTime);
  master.gain.linearRampToValueAtTime(Math.max(0.05, Math.min(0.6, volume)), ctx.currentTime + 0.75);
  master.connect(ctx.destination);
  bgmState.masterGain = master;
  bgmState.mode = 'synth';
  bgmState.step = 0;

  const bpm = track?.bpm || 118;
  const stepMs = Math.round((60 / bpm / 4) * 1000);
  const bassRoots = track?.bass || [73.42, 58.27, 65.41, 55.0];
  const arpBase = track?.arp || [293.66, 349.23, 440.0, 523.25];
  const arpSeq = [arpBase[0], arpBase[1], arpBase[2], arpBase[3], arpBase[2], arpBase[1], arpBase[0], arpBase[2]];

  const tick = () => {
    if (!bgmState.active || bgmState.mode !== 'synth' || !bgmState.masterGain) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const step = bgmState.step;
    const bar = Math.floor(step / 16) % 4;
    const beatInBar = step % 16;

    if (beatInBar % 4 === 0 || beatInBar === 14) {
      const bass = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      bass.type = 'sawtooth';
      bass.frequency.setValueAtTime(bassRoots[bar], now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(beatInBar === 0 ? 340 : 230, now);
      filter.frequency.exponentialRampToValueAtTime(95, now + 0.24);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(beatInBar === 0 ? 0.34 : 0.22, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      bass.connect(filter).connect(gain).connect(bgmState.masterGain);
      bass.start(now);
      bass.stop(now + 0.3);
    }

    const arp = ctx.createOscillator();
    const arpFilter = ctx.createBiquadFilter();
    const arpGain = ctx.createGain();
    arp.type = 'triangle';
    arp.frequency.setValueAtTime(arpSeq[step % 8], now);
    arpFilter.type = 'bandpass';
    arpFilter.frequency.setValueAtTime(1100 + (beatInBar % 4) * 180, now);
    arpFilter.Q.setValueAtTime(1.4, now);
    arpGain.gain.setValueAtTime(0.001, now);
    arpGain.gain.linearRampToValueAtTime(beatInBar % 4 === 0 ? 0.16 : 0.095, now + 0.008);
    arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    arp.connect(arpFilter).connect(arpGain).connect(bgmState.masterGain);
    arp.start(now);
    arp.stop(now + 0.12);

    if (beatInBar === 0) {
      const root = bassRoots[bar] * 2;
      for (const freq of [root, root * 1.5, arpBase[1]]) {
        const pad = ctx.createOscillator();
        const padFilter = ctx.createBiquadFilter();
        const padGain = ctx.createGain();
        pad.type = 'sine';
        pad.frequency.setValueAtTime(freq, now);
        padFilter.type = 'lowpass';
        padFilter.frequency.setValueAtTime(750, now);
        padGain.gain.setValueAtTime(0.001, now);
        padGain.gain.linearRampToValueAtTime(0.08, now + 0.45);
        padGain.gain.exponentialRampToValueAtTime(0.001, now + 1.95);
        pad.connect(padFilter).connect(padGain).connect(bgmState.masterGain);
        pad.start(now);
        pad.stop(now + 2.0);
      }
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(110, now);
      kick.frequency.exponentialRampToValueAtTime(36, now + 0.18);
      kGain.gain.setValueAtTime(0.001, now);
      kGain.gain.linearRampToValueAtTime(0.32, now + 0.008);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      kick.connect(kGain).connect(bgmState.masterGain);
      kick.start(now);
      kick.stop(now + 0.24);
    }

    bgmState.step = (step + 1) % 64;
  };

  tick();
  bgmState.timer = setInterval(tick, stepMs);
  return true;
}

// A broken local media file is skipped for the life of this pool. Each attempt
// walks the pool at most once, and never replaces an imported song with fake audio.
function playImportedPoolTrack(kind, preferred, volume, { overrideUrl = '', advance = false } = {}) {
  const library = importedPools;
  const pool = library[kind];
  const isBp = kind === 'bp';
  const state = isBp ? bgmState : anthemState;
  const stop = isBp ? stopBpBgm : stopAnthem;
  const stopOther = isBp ? stopAnthem : stopBpBgm;
  const cursor = isBp ? 'bpCursor' : 'themeCursor';
  const index = pool.findIndex((item) => item.id === preferred?.id && item.url === preferred.url);
  if (index < 0) return null; // stale track object, possibly holding a revoked ObjectURL
  const current = isBp ? state.currentTrack : state.current;
  // Only a state sync may keep playing the fallback. Ended/Next must walk the pool.
  if (!advance && !overrideUrl && state.active && state.audioEl && !state.audioEl.ended && current?.isImportedPool && (
    current === pool[index] || (library.failedUrls.has(preferred.url) && pool.includes(current))
  )) return current;
  stopOther();
  stop();
  if (typeof globalThis.Audio !== 'function') {
    setPlaybackStatus(state, 'failed');
    return null;
  }
  state.active = true;
  const attempts = Array.from({ length: pool.length }, (_, offset) => pool[(index + offset) % pool.length]);
  if (overrideUrl && overrideUrl !== preferred.url) attempts.unshift(preferred);
  else overrideUrl = '';
  let offset = 0;

  function tryNext() {
    while (library === importedPools && state.active && offset < attempts.length) {
      const track = attempts[offset++];
      const url = overrideUrl || track.url;
      overrideUrl = '';
      if (library.failedUrls.has(url)) continue;
      try {
        const audio = new globalThis.Audio(url);
        const shouldAdvance = pool.some((item) => item !== track && !library.failedUrls.has(item.url));
        audio.loop = !shouldAdvance;
        audio.volume = Math.max(0.05, Math.min(1, volume * 1.6));
        library[cursor] = pool.indexOf(track);
        if (isBp) {
          state.mode = 'custom';
          state.currentTrack = track;
          state.lastTrackId = track.id;
        } else {
          state.current = track;
          state.lastId = track.id;
        }
        attachManagedAudio(state, audio, {
          onError: () => {
            if (url === track.url) library.failedUrls.add(url);
            tryNext();
          },
          onEnded: shouldAdvance ? () => {
            if (isBp) playNextBpBgmTrack({ volume, force: true });
            else playNextAnthemTrack({ volume, force: true });
          } : null,
        });
        return track;
      } catch {
        detachManagedAudio(state);
        if (url === track.url) library.failedUrls.add(url);
      }
    }
    stop();
    setPlaybackStatus(state, 'failed');
    return null;
  }

  return tryNext();
}

export function startBpBgm({ track = null, trackId = '', customUrl = '', customUrls = {}, volume = 0.24, force = false } = {}) {
  if (!force && !globalSoundEnabled) return false;
  if (track?.isSynthetic && bgmState.active && bgmState.mode === 'synth') return true;
  const resolvedTrack = (track?.isSynthetic ? null : track)
    || (trackId ? (importedPools.bp.find((t) => t.id === trackId) || BP_BGM_TRACKS.find((t) => t.id === trackId)) : null)
    || (importedPools.bp.length > 0 ? pickUniqueBpBgmTrack() : BP_BGM_TRACKS[0]);
  if (!resolvedTrack) return false;
  const explicitUrl = String(customUrl || customUrls?.[resolvedTrack.id] || '').trim();
  if (resolvedTrack.isImportedPool) return Boolean(playImportedPoolTrack('bp', resolvedTrack, volume, { overrideUrl: explicitUrl }));

  const uploadedUrl = bgmState.uploadedTrackUrls.get(resolvedTrack.id) || '';
  const defaultFileUrl = resolvedTrack.file ? new URL(`../${resolvedTrack.file}`, import.meta.url).href : '';
  const isBuiltInDefault = !explicitUrl && !uploadedUrl;
  const targetUrl = explicitUrl || uploadedUrl || (defaultFileUrl && !missingBuiltInAudioUrls.has(defaultFileUrl) ? defaultFileUrl : '');
  const synthKey = `synth:${resolvedTrack.id}`;
  const stateKey = targetUrl || synthKey;

  if (bgmState.active && bgmState.requestedTrackId === resolvedTrack.id && bgmState.customUrl === stateKey) return true;
  stopAnthem();
  stopBpBgm();
  bgmState.active = true;
  bgmState.currentTrack = resolvedTrack;
  bgmState.requestedTrackId = resolvedTrack.id;
  bgmState.lastTrackId = resolvedTrack.id;
  bgmState.customUrl = stateKey;

  const fallbackToSynth = () => {
    try {
      if (startSynthLoop(resolvedTrack, volume)) {
        bgmState.currentTrack = SYNTH_BP_TRACK;
        if (isBuiltInDefault) bgmState.customUrl = synthKey;
        setPlaybackStatus(bgmState, 'playing');
        return true;
      }
    } catch { /* A failed Web Audio context must not leave a false playing state. */ }
    stopBpBgm({ immediate: true });
    setPlaybackStatus(bgmState, 'failed');
    return false;
  };
  if (targetUrl && typeof globalThis.Audio === 'function') {
    const onError = () => {
      if (isBuiltInDefault) missingBuiltInAudioUrls.add(defaultFileUrl);
      return fallbackToSynth();
    };
    try {
      const audio = new globalThis.Audio(targetUrl);
      audio.loop = true;
      audio.volume = Math.max(0.05, Math.min(1, volume * 1.6));
      bgmState.mode = 'custom';
      attachManagedAudio(bgmState, audio, { onError });
      return true;
    } catch {
      detachManagedAudio(bgmState);
      return onError();
    }
  }
  return fallbackToSynth();
}

export function playNextBpBgmTrack({ random = false, volume = 0.24, force = true, enabledIds = DEFAULT_ENABLED_BP_BGM, rng = Math.random } = {}) {
  if (!force && !globalSoundEnabled) return null;
  if (importedPools.bp.length > 0) {
    const pool = importedPools.bp;
    let nextTrack;
    if (random && pool.length > 1) {
      const candidates = pool.filter((t) => t.id !== bgmState.currentTrack?.id);
      nextTrack = candidates[Math.floor(rng() * candidates.length)] || pool[0];
    } else {
      const curIdx = bgmState.currentTrack
        ? pool.findIndex((t) => t.id === bgmState.currentTrack.id)
        : importedPools.bpCursor;
      const nextIdx = curIdx >= 0 ? (curIdx + 1) % pool.length : 0;
      nextTrack = pool[nextIdx];
    }
    return playImportedPoolTrack('bp', nextTrack, volume, { advance: true });
  }

  const validSet = new Set(Array.isArray(enabledIds) && enabledIds.length ? enabledIds : DEFAULT_ENABLED_BP_BGM);
  const pool = BP_BGM_TRACKS.filter((t) => validSet.has(t.id));
  const usable = pool.length ? pool : [...BP_BGM_TRACKS];
  const curIdx = usable.findIndex((t) => t.id === bgmState.requestedTrackId);
  const nextTrack = usable[curIdx >= 0 ? (curIdx + 1) % usable.length : 0];
  return startBpBgm({ track: nextTrack, volume, force }) ? getCurrentBpBgmTrack() : null;
}

/**
 * 立即停止 BP 背景音乐（仅在 BP 期间播放，结束/收起/静音时立刻停播）
 */
export function stopBpBgm({ immediate = false } = {}) {
  bgmState.active = false;
  bgmState.mode = null;
  bgmState.currentTrack = null;
  bgmState.requestedTrackId = '';
  bgmState.customUrl = '';
  if (bgmState.timer) {
    clearInterval(bgmState.timer);
    bgmState.timer = null;
  }
  detachManagedAudio(bgmState);
  fadeOutAndDisconnectGain(bgmState, { immediate });
  setPlaybackStatus(bgmState, 'stopped');
}

export function isBpBgmPlaying() {
  return bgmState.active;
}

/* ==================== 16 首英雄联盟主题曲库（日历比赛日随机播放） ==================== */
export const WORLDS_ANTHEMS = Object.freeze([
  { id: 'S2',     year: 2012, title: 'Silver Scrapes',               artist: 'Danny McCarthy',                                                                            file: 'audio/anthems/s2_silver_scrapes.flac',      sourceFile: 'Silver Scrapes(As Featured In League Of Legends Season 2 World Championship) - Danny McCarthy.flac',                          bpm: 140, notes: [293.66, 349.23, 440.00, 523.25] },
  { id: 'S4',     year: 2014, title: 'Warriors',                     artist: 'Imagine Dragons',                                                                           file: 'audio/anthems/s4_warriors.flac',            sourceFile: 'Warriors - Imagine Dragons.flac',                                                                                              bpm: 128, notes: [220.00, 261.63, 329.63, 392.00] },
  { id: 'S5',     year: 2015, title: 'Worlds Collide',               artist: '英雄联盟、Nicki Taylor',                                                                       file: 'audio/anthems/s5_worlds_collide.flac',      sourceFile: 'Worlds Collide - 英雄联盟、Nicki Taylor.flac',                                                                                   bpm: 132, notes: [246.94, 293.66, 369.99, 440.00] },
  { id: 'S6',     year: 2016, title: 'Ignite',                       artist: 'Zedd',                                                                                      file: 'audio/anthems/s6_ignite.flac',              sourceFile: 'Ignite (2016 League Of Legends World Championship) - Zedd.flac',                                                               bpm: 128, notes: [261.63, 329.63, 392.00, 523.25] },
  { id: 'S7',     year: 2017, title: 'Legends Never Die',            artist: '英雄联盟、Against the Current',                                                              file: 'audio/anthems/s7_legends_never_die.flac',   sourceFile: 'Legends Never Die (Single Version) - 英雄联盟、Against the Current.flac',                                                       bpm: 140, notes: [293.66, 349.23, 440.00, 587.33] },
  { id: 'S8',     year: 2018, title: 'RISE 登峰造极境 (Remix)',        artist: '英雄联盟、BOBBY、Mako',                                                                      file: 'audio/anthems/s8_rise.flac',                sourceFile: 'RISE 登峰造极境 (Remix) - 英雄联盟、BOBBY、Mako.flac',                                                                          bpm: 112, notes: [220.00, 261.63, 329.63, 440.00] },
  { id: 'S9',     year: 2019, title: '涅槃 (Phoenix)',                artist: '英雄联盟',                                                                                  file: 'audio/anthems/s9_phoenix.flac',             sourceFile: '涅槃 (Phoenix) - 英雄联盟.flac',                                                                                                bpm: 120, notes: [246.94, 293.66, 369.99, 493.88] },
  { id: 'S10',    year: 2020, title: '所向无前 (Take Over)',           artist: '英雄联盟',                                                                                  file: 'audio/anthems/s10_take_over.flac',          sourceFile: '所向无前 (Take Over) (Ford. Remix) - 英雄联盟.flac',                                                                            bpm: 124, notes: [196.00, 246.94, 293.66, 392.00] },
  { id: 'S11',    year: 2021, title: '不可阻挡 (Burn It All Down)',    artist: '英雄联盟',                                                                                  file: 'audio/anthems/s11_burn_it_all_down.flac',   sourceFile: '不可阻挡 (Burn It All Down) - 英雄联盟.flac',                                                                                   bpm: 132, notes: [233.08, 293.66, 349.23, 466.16] },
  { id: 'S12',    year: 2022, title: "STAR WALKIN'",                 artist: 'Lil Nas X',                                                                                 file: 'audio/anthems/s12_star_walkin.flac',        sourceFile: "STAR WALKIN' (Explicit) - Lil Nas X.flac",                                                                                     bpm: 142, notes: [277.18, 329.63, 415.30, 554.37] },
  { id: 'S13',    year: 2023, title: '登神 (GODS)',                   artist: 'Noli',                                                                                      file: 'audio/anthems/s13_gods.flac',               sourceFile: '登神 (GODS) - Noli.flac',                                                                                                      bpm: 116, notes: [207.65, 246.94, 311.13, 415.30] },
  { id: 'S14',    year: 2024, title: 'Heavy Is the Crown',           artist: 'Linkin Park',                                                                               file: 'audio/anthems/s14_heavy_is_the_crown.flac', sourceFile: 'Heavy Is the Crown - Linkin Park.flac',                                                                                        bpm: 136, notes: [185.00, 220.00, 277.18, 369.99] },
  { id: 'S15',    year: 2025, title: 'Sacrifice (争)',               artist: '英雄联盟、G.E.M.邓紫棋',                                                                     file: 'audio/anthems/s15_sacrifice.flac',          sourceFile: 'Sacrifice (争) - 英雄联盟、G.E.M.邓紫棋.flac',                                                                                   bpm: 118, notes: [261.63, 311.13, 392.00, 523.25] },
  { id: 'S16',    year: 2026, title: 'Know My Name (以我之名)',        artist: 'True Damage、英雄联盟、Sofia Reyes、Vic Mensa、Coco Jones、田小娟 (SOYEON)、i-dle (아이들)', file: 'audio/anthems/s16_know_my_name.flac',       sourceFile: 'Know My Name (以我之名) - True Damage、英雄联盟、Sofia Reyes、Vic Mensa、Coco Jones、田小娟 (SOYEON)、i-dle (아이들).flac',       bpm: 122, notes: [293.66, 329.63, 440.00, 587.33] },
  { id: 'NUMB',   year: 2003, title: 'Numb',                         artist: 'Linkin Park',                                                                               file: 'audio/anthems/numb.flac',                   sourceFile: 'Numb - Linkin Park.flac',                                                                                                      bpm: 110, notes: [220.00, 277.18, 329.63, 440.00] },
  { id: 'HYBRID', year: 2015, title: 'Hybrid Worlds',                artist: 'Riot Games、Wes Borland',                                                                   file: 'audio/anthems/hybrid_worlds.mp3',           sourceFile: 'Hybrid Worlds - Riot Games、Wes Borland.mp3',                                                                                  bpm: 126, notes: [196.00, 233.08, 293.66, 392.00] },
]);

export const DEFAULT_ENABLED_ANTHEMS = Object.freeze(WORLDS_ANTHEMS.map((a) => a.id));

const anthemState = {
  active: false,
  status: 'stopped',
  current: null,
  lastId: '',
  audioEl: null,
  cleanupAudio: null,
  autoplayBlocked: false,
  timer: null,
  masterGain: null,
  disconnectTimer: null,
  step: 0,
  uploadedUrls: new Map(),
  uploadedNames: new Map(),
};

export function setUploadedAnthemFile(anthemId, file) {
  if (!anthemId || !file) return '';
  const prev = anthemState.uploadedUrls.get(anthemId);
  const url = createManagedObjectUrl(file);
  if (!url) return '';
  revokeManagedObjectUrl(prev);
  anthemState.uploadedUrls.set(anthemId, url);
  const name = String(file.name || `${anthemId}.mp3`);
  anthemState.uploadedNames.set(anthemId, name);
  return name;
}

export function clearUploadedAnthemFile(anthemId) {
  if (!anthemId) return false;
  const prev = anthemState.uploadedUrls.get(anthemId);
  if (prev) revokeManagedObjectUrl(prev);
  anthemState.uploadedUrls.delete(anthemId);
  anthemState.uploadedNames.delete(anthemId);
  return Boolean(prev);
}

export function getUploadedAnthemFileName(anthemId) {
  return anthemState.uploadedNames.get(anthemId) || '';
}

export function getCurrentAnthem() {
  return anthemState.active ? anthemState.current : null;
}

export function isAnthemPlaying() {
  return anthemState.active;
}

function startAnthemSynthFallback(anthem, volume = 0.2) {
  const ctx = getAudioContext();
  if (!ctx) return false;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, ctx.currentTime);
  master.gain.linearRampToValueAtTime(Math.max(0.05, Math.min(0.5, volume)), ctx.currentTime + 0.6);
  master.connect(ctx.destination);
  anthemState.masterGain = master;
  anthemState.step = 0;

  const stepMs = Math.round((60 / (anthem.bpm || 124) / 2) * 1000);
  const notes = anthem.notes || [261.63, 329.63, 392.0, 523.25];
  const tick = () => {
    if (!anthemState.active || !anthemState.masterGain) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const step = anthemState.step;
    const freq = notes[step % notes.length];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = step % 4 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(step % 4 === 0 ? 0.22 : 0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain).connect(anthemState.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);

    if (step % 8 === 0) {
      const bass = ctx.createOscillator();
      const bGain = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(notes[0] / 2, now);
      bGain.gain.setValueAtTime(0.001, now);
      bGain.gain.linearRampToValueAtTime(0.24, now + 0.03);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      bass.connect(bGain).connect(anthemState.masterGain);
      bass.start(now);
      bass.stop(now + 0.92);
    }

    anthemState.step = (step + 1) % 32;
  };
  tick();
  anthemState.timer = setInterval(tick, stepMs);
  return true;
}

export function playAnthemById(anthemId, { customUrls = {}, volume = 0.26, force = false } = {}) {
  if (!force && !globalSoundEnabled) return null;
  const anthem = WORLDS_ANTHEMS.find((a) => a.id === anthemId);
  if (!anthem) return null;
  stopBpBgm();
  stopAnthem();

  anthemState.active = true;
  anthemState.current = anthem;
  anthemState.lastId = anthem.id;

  const customUrl = String(customUrls?.[anthem.id] || '').trim();
  const uploadedUrl = anthemState.uploadedUrls.get(anthem.id) || '';
  const defaultUrl = new URL(`../${anthem.file}`, import.meta.url).href;
  const isBuiltInDefault = !customUrl && !uploadedUrl;
  const targetUrl = customUrl || uploadedUrl || (missingBuiltInAudioUrls.has(defaultUrl) ? '' : defaultUrl);

  const fallbackToSynth = () => {
    try {
      if (startAnthemSynthFallback(anthem, volume * 0.85)) {
        anthemState.current = SYNTH_THEME_TRACK;
        setPlaybackStatus(anthemState, 'playing');
        return SYNTH_THEME_TRACK;
      }
    } catch { /* stop if Web Audio is unavailable */ }
    stopAnthem({ immediate: true });
    setPlaybackStatus(anthemState, 'failed');
    return null;
  };
  if (targetUrl && typeof globalThis.Audio === 'function') {
    const onError = () => {
      if (isBuiltInDefault) missingBuiltInAudioUrls.add(defaultUrl);
      return fallbackToSynth();
    };
    try {
      const audio = new globalThis.Audio(targetUrl);
      audio.loop = true;
      audio.volume = Math.max(0.05, Math.min(1, volume * 1.6));
      attachManagedAudio(anthemState, audio, { onError });
      return anthem;
    } catch {
      detachManagedAudio(anthemState);
      return onError();
    }
  }
  return fallbackToSynth();
}

export function playImportedThemeTrack(trackOrId, { volume = 0.26, force = false } = {}) {
  if (!force && !globalSoundEnabled) return null;
  const track = typeof trackOrId === 'object' && trackOrId
    ? trackOrId
    : importedPools.theme.find((t) => t.id === trackOrId);
  return playImportedPoolTrack('theme', track, volume);
}

export function playRandomMatchDayAnthem({ enabledIds = DEFAULT_ENABLED_ANTHEMS, customUrls = {}, rng = Math.random, volume = 0.26, force = false } = {}) {
  if (!force && !globalSoundEnabled) return null;
  if (importedPools.theme.length > 0) {
    const pool = importedPools.theme;
    const candidates = pool.length > 1 ? pool.filter((t) => t.id !== anthemState.lastId) : pool;
    const pick = candidates[Math.floor(rng() * candidates.length)] || pool[0];
    return playImportedThemeTrack(pick, { volume, force });
  }
  const validSet = new Set(Array.isArray(enabledIds) ? enabledIds : DEFAULT_ENABLED_ANTHEMS);
  const pool = WORLDS_ANTHEMS.filter((a) => validSet.has(a.id));
  if (!pool.length) return null;
  const candidates = pool.length > 1 ? pool.filter((a) => a.id !== anthemState.lastId) : pool;
  const pick = candidates[Math.floor(rng() * candidates.length)] || pool[0];
  return playAnthemById(pick.id, { customUrls, volume, force });
}

export function playNextAnthemTrack({ enabledIds = DEFAULT_ENABLED_ANTHEMS, customUrls = {}, volume = 0.26, force = true } = {}) {
  if (!force && !globalSoundEnabled) return null;
  if (importedPools.theme.length > 0) {
    const pool = importedPools.theme;
    const curIdx = anthemState.current
      ? pool.findIndex((t) => t.id === anthemState.current.id)
      : importedPools.themeCursor;
    const nextIdx = curIdx >= 0 ? (curIdx + 1) % pool.length : 0;
    return playImportedPoolTrack('theme', pool[nextIdx], volume, { advance: true });
  }
  const validSet = new Set(Array.isArray(enabledIds) ? enabledIds : DEFAULT_ENABLED_ANTHEMS);
  const pool = WORLDS_ANTHEMS.filter((a) => validSet.has(a.id));
  const usable = pool.length ? pool : [...WORLDS_ANTHEMS];
  const curIdx = anthemState.current ? usable.findIndex((a) => a.id === anthemState.lastId) : -1;
  const next = usable[curIdx >= 0 ? (curIdx + 1) % usable.length : 0];
  return playAnthemById(next.id, { customUrls, volume, force });
}

export function stopAnthem({ immediate = false } = {}) {
  anthemState.active = false;
  anthemState.current = null;
  if (anthemState.timer) {
    clearInterval(anthemState.timer);
    anthemState.timer = null;
  }
  detachManagedAudio(anthemState);
  fadeOutAndDisconnectGain(anthemState, { immediate });
  setPlaybackStatus(anthemState, 'stopped');
}

export function getImportedAudioPools() {
  const allTracks = [...importedPools.theme, ...importedPools.bp];
  return {
    archiveName: importedPools.archiveName,
    themeTracks: [...importedPools.theme],
    bpTracks: [...importedPools.bp],
    themeCount: importedPools.theme.length,
    bpCount: importedPools.bp.length,
    totalCount: allTracks.length,
    totalBytes: allTracks.reduce((sum, track) => sum + (Number.isSafeInteger(track.size) ? track.size : 0), 0),
  };
}

function cancelAudioImport() {
  const pending = pendingAudioImport;
  pendingAudioImport = null;
  pending?.abort();
}

function releaseImportedPools(library) {
  for (const track of [...library.theme, ...library.bp]) revokeManagedObjectUrl(track.url);
}

function swapImportedPools(next) {
  const old = importedPools;
  const wasPlayingBp = Boolean(bgmState.active && bgmState.currentTrack?.isImportedPool);
  const wasPlayingTheme = Boolean(anthemState.active && anthemState.current?.isImportedPool);
  importedPools = next;
  if (wasPlayingBp || (old.bp.length && bgmState.status === 'failed')) stopBpBgm({ immediate: true });
  if (wasPlayingTheme || (old.theme.length && anthemState.status === 'failed')) stopAnthem({ immediate: true });
  releaseImportedPools(old);
  return { wasPlayingBp, wasPlayingTheme };
}

export function clearImportedAudioPools() {
  cancelAudioImport();
  swapImportedPools(emptyImportedPools());
}

function normalizeAudioFileName(fileName) {
  return String(fileName || '').trim().normalize('NFC').toLowerCase();
}

function makeAudioTrackKey(category, fileName, size) {
  if (!Number.isSafeInteger(size) || size <= 0) return '';
  return `${category}\u0000${normalizeAudioFileName(fileName)}\u0000${size}`;
}

function trackKey(track) {
  return makeAudioTrackKey(track?.category, track?.fileName, track?.size);
}

function nextImportedTrackId(pool, category) {
  const prefix = category === 'bp' ? 'ZIP_BP' : 'ZIP_THEME';
  const used = new Set(pool.map((track) => track.id));
  let seq = pool.length + 1;
  let id = `${prefix}_${String(seq).padStart(2, '0')}`;
  while (used.has(id)) {
    seq += 1;
    id = `${prefix}_${String(seq).padStart(2, '0')}`;
  }
  return id;
}

function mergeArchiveLabel(existing, nextName) {
  const name = String(nextName || '').trim();
  if (!existing) return name;
  if (!name || existing.split(' + ').includes(name)) return existing;
  return `${existing} + ${name}`;
}

const defaultYieldToMain = () => new Promise((resolve) => setTimeout(resolve, 0));

function normalizeImportBatchSize(batchSize) {
  return Number.isSafeInteger(batchSize) && batchSize > 0 ? batchSize : DEFAULT_AUDIO_IMPORT_BATCH_SIZE;
}

function isAbortError(err, signal) {
  return Boolean(signal?.aborted || err?.name === 'AbortError');
}

function buildAbortedImportResult() {
  return {
    ...getImportedAudioPools(),
    aborted: true,
    addedCount: 0,
    duplicateCount: 0,
    skippedCount: 0,
    ignoredCount: 0,
    imported: 0,
    skipped: 0,
    ignored: 0,
    skippedEncrypted: [],
    skippedUnsupported: [],
  };
}

async function importAudioLibrary(stageEntries, {
  archiveName = '',
  append = false,
  fallbackArchiveName = '本地音乐',
  sourceKind = '本地音频',
  sourceLabel = '本地音频导入',
  signal: externalSignal = null,
  batchSize = DEFAULT_AUDIO_IMPORT_BATCH_SIZE,
  onProgress = null,
  yieldFn = null,
  returnAborted = false,
} = {}) {
  if (externalSignal?.aborted) {
    if (returnAborted) return buildAbortedImportResult();
    throw externalSignal.reason ?? new DOMException('已取消音频导入。', 'AbortError');
  }
  const previous = pendingAudioImport;
  const controller = new AbortController();
  pendingAudioImport = controller;
  previous?.abort();
  const { signal } = controller;
  const onExternalAbort = () => controller.abort(externalSignal.reason ?? new DOMException('已取消音频导入。', 'AbortError'));
  if (externalSignal) {
    if (externalSignal.aborted) onExternalAbort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const chunkSize = normalizeImportBatchSize(batchSize);
  const yieldToMain = typeof yieldFn === 'function' ? yieldFn : defaultYieldToMain;
  const reportProgress = typeof onProgress === 'function' ? onProgress : null;
  const stagedUrls = [];
  const playingBpBefore = bgmState.active && bgmState.currentTrack?.isImportedPool ? bgmState.currentTrack : null;
  const playingThemeBefore = anthemState.active && anthemState.current?.isImportedPool ? anthemState.current : null;

  try {
    signal.throwIfAborted();
    const current = importedPools;
    const existingKeys = new Set();
    if (append) {
      for (const track of [...current.theme, ...current.bp]) {
        const key = trackKey(track);
        if (key) existingKeys.add(key);
      }
    }

    const staged = append
      ? {
          archiveName: current.archiveName,
          theme: [...current.theme],
          bp: [...current.bp],
          bpCursor: current.bpCursor,
          themeCursor: current.themeCursor,
          failedUrls: new Set(current.failedUrls),
        }
      : emptyImportedPools();
    const batchKeys = new Set();
    const addedByCategory = { theme: 0, bp: 0 };
    let addedCount = 0;
    let duplicateCount = 0;

    const addEntry = (entry) => {
      signal.throwIfAborted();
      const key = makeAudioTrackKey(entry.category, entry.fileName, entry.size);
      if ((append && existingKeys.has(key)) || batchKeys.has(key)) {
        duplicateCount += 1;
        return 'duplicate';
      }
      batchKeys.add(key);
      const url = createManagedObjectUrl(entry.blob);
      if (!url) throw new Error(`无法创建本地音频链接（${entry.fileName}）。`);
      stagedUrls.push(url);
      const pool = staged[entry.category];
      const isBp = entry.category === 'bp';
      pool.push(Object.freeze({
        id: nextImportedTrackId(pool, entry.category),
        title: entry.title || entry.fileName,
        artist: entry.artist || (isBp ? 'BP 专用曲' : '英雄联盟主题曲'),
        ...(isBp ? { source: `${sourceLabel} · BP 专用曲池` } : {}),
        fileName: entry.fileName,
        path: entry.path,
        mimeType: entry.mimeType,
        category: entry.category,
        size: entry.size,
        isImportedPool: true,
        url,
      }));
      addedByCategory[entry.category] += 1;
      addedCount += 1;
      return 'added';
    };

    const summary = await stageEntries({
      signal,
      chunkSize,
      yieldToMain,
      reportProgress,
      addEntry,
      getAddedCount: () => addedCount,
      getDuplicateCount: () => duplicateCount,
      sourceKind,
    });

    signal.throwIfAborted();
    const nextName = String(archiveName || fallbackArchiveName);
    if (append) {
      if (addedCount > 0) {
        staged.archiveName = mergeArchiveLabel(staged.archiveName, nextName);
        importedPools = staged;
        // 旧音频的回调/循环标记是在旧曲池长度下创建的。若正在播放的曲池新增了曲目，
        // 重新载入当前曲目，刷新曲池列表，避免单曲池永远 loop 或出错后停在 failed。
        if (addedByCategory.bp > 0 && playingBpBefore && staged.bp.includes(playingBpBefore)) {
          stopBpBgm({ immediate: true });
          playImportedPoolTrack('bp', playingBpBefore, 0.24);
        }
        if (addedByCategory.theme > 0 && playingThemeBefore && staged.theme.includes(playingThemeBefore)) {
          stopAnthem({ immediate: true });
          playImportedPoolTrack('theme', playingThemeBefore, 0.26);
        }
      }
    } else {
      staged.archiveName = nextName;
      const { wasPlayingBp, wasPlayingTheme } = swapImportedPools(staged);
      if (wasPlayingBp && staged.bp.length) startBpBgm({ force: true });
      else if (wasPlayingTheme && staged.theme.length) playRandomMatchDayAnthem({ force: true });
    }
    stagedUrls.length = 0; // ownership transferred to importedPools
    const ignoredCount = Number.isSafeInteger(summary?.ignoredCount) ? summary.ignoredCount : 0;
    return {
      ...getImportedAudioPools(),
      aborted: false,
      addedCount,
      duplicateCount,
      skippedCount: ignoredCount,
      ignoredCount,
      imported: addedCount,
      skipped: duplicateCount,
      ignored: ignoredCount,
      skippedEncrypted: summary?.skippedEncrypted || [],
      skippedUnsupported: summary?.skippedUnsupported || [],
    };
  } catch (err) {
    for (const url of stagedUrls) revokeManagedObjectUrl(url);
    stagedUrls.length = 0;
    if (isAbortError(err, signal)) {
      if (returnAborted) return buildAbortedImportResult();
      signal.throwIfAborted();
    }
    throw err;
  } finally {
    externalSignal?.removeEventListener?.('abort', onExternalAbort);
    if (pendingAudioImport === controller) pendingAudioImport = null;
  }
}

export async function importAudioFiles(files, options = {}) {
  const selected = Array.from(files ?? []);
  const firstPath = selected[0]?.webkitRelativePath || selected[0]?.name || '';
  const folderName = String(firstPath).includes('/') ? String(firstPath).split('/').filter(Boolean)[0] : '';
  return importAudioLibrary(
    async ({ signal, chunkSize, yieldToMain, reportProgress, addEntry, getAddedCount, getDuplicateCount, sourceKind }) => {
      const total = selected.length;
      if (!total) {
        throw new Error(`${sourceKind}内未找到支持的非空音频文件（.mp3 / .flac / .wav / .ogg / .m4a / .aac / .opus）。`);
      }
      let processed = 0;
      let ignoredCount = 0;
      for (let start = 0; start < total; start += chunkSize) {
        signal.throwIfAborted();
        const end = Math.min(start + chunkSize, total);
        let currentName = '';
        for (let i = start; i < end; i += 1) {
          signal.throwIfAborted();
          const inspected = inspectAudioFile(selected[i]);
          currentName = inspected.fileName;
          processed += 1;
          if (!inspected.entry) {
            ignoredCount += 1;
            continue;
          }
          addEntry(inspected.entry);
        }
        signal.throwIfAborted();
        const percent = Math.min(100, Math.round((processed / total) * 100));
        reportProgress?.({
          phase: end >= total ? 'done' : 'import',
          processed,
          total,
          imported: getAddedCount(),
          skipped: getDuplicateCount(),
          ignored: ignoredCount,
          percent,
          currentName,
        });
        signal.throwIfAborted();
        if (end < total) {
          await yieldToMain();
          signal.throwIfAborted();
        }
      }
      signal.throwIfAborted();
      if (getAddedCount() === 0 && getDuplicateCount() === 0) {
        throw new Error(`${sourceKind}内未找到支持的非空音频文件（.mp3 / .flac / .wav / .ogg / .m4a / .aac / .opus）。`);
      }
      return { ignoredCount, skippedEncrypted: [], skippedUnsupported: [] };
    },
    {
      archiveName: options.archiveName || folderName || '本地音频',
      append: options.append === true,
      fallbackArchiveName: options.archiveName || folderName || '本地音频',
      sourceKind: '所选文件夹或文件',
      sourceLabel: '本地音频导入',
      signal: options.signal || null,
      batchSize: options.batchSize,
      onProgress: options.onProgress,
      yieldFn: options.yieldFn,
      returnAborted: true,
    },
  );
}

export async function importAudioZipArchive(zipInput, {
  archiveName = '',
  append = false,
  signal = null,
  batchSize = DEFAULT_AUDIO_IMPORT_BATCH_SIZE,
  onProgress = null,
  yieldFn = null,
} = {}) {
  return importAudioLibrary(
    async ({ signal: innerSignal, chunkSize, yieldToMain, reportProgress, addEntry, getAddedCount, getDuplicateCount, sourceKind }) => {
      const parsed = await parseAudioZipArchive(zipInput, {
        signal: innerSignal,
        batchSize: chunkSize,
        onProgress: reportProgress,
        yieldFn: yieldToMain,
      });
      innerSignal.throwIfAborted();
      if (!parsed.entries.length) {
        throw new Error(`${sourceKind}内未找到支持的非空音频文件（.mp3 / .flac / .wav / .ogg / .m4a / .aac / .opus）。`);
      }
      const total = parsed.entries.length;
      const ignoredCount = Number.isSafeInteger(parsed.skippedCount) ? parsed.skippedCount : 0;
      let processed = 0;
      for (let start = 0; start < total; start += chunkSize) {
        innerSignal.throwIfAborted();
        const end = Math.min(start + chunkSize, total);
        let currentName = '';
        for (let i = start; i < end; i += 1) {
          innerSignal.throwIfAborted();
          const entry = parsed.entries[i];
          currentName = entry.fileName || '';
          processed += 1;
          addEntry(entry);
        }
        innerSignal.throwIfAborted();
        const percent = Math.min(100, 70 + Math.round((processed / total) * 30));
        reportProgress?.({
          phase: end >= total ? 'done' : 'link',
          processed,
          total,
          imported: getAddedCount(),
          skipped: getDuplicateCount(),
          ignored: ignoredCount,
          percent,
          currentName,
        });
        innerSignal.throwIfAborted();
        if (end < total) {
          await yieldToMain();
          innerSignal.throwIfAborted();
        }
      }
      return {
        ignoredCount,
        skippedEncrypted: parsed.skippedEncrypted || [],
        skippedUnsupported: parsed.skippedUnsupported || [],
      };
    },
    {
      archiveName,
      append: append === true,
      fallbackArchiveName: zipInput?.name || '游戏音乐.zip',
      sourceKind: '压缩包',
      sourceLabel: 'ZIP 批量导入',
      signal,
      batchSize,
      onProgress,
      yieldFn,
      returnAborted: Boolean(signal),
    },
  );
}

export function revokeAllUploadedAudio() {
  cancelAudioImport();
  stopBpBgm({ immediate: true });
  stopAnthem({ immediate: true });
  importedPools = emptyImportedPools();
  bgmState.uploadedTrackUrls.clear();
  bgmState.uploadedTrackNames.clear();
  anthemState.uploadedUrls.clear();
  anthemState.uploadedNames.clear();
  for (const url of [...managedObjectUrls]) revokeManagedObjectUrl(url);
}

export function dispose() {
  revokeAllUploadedAudio();
}

if (typeof globalThis.window?.addEventListener === 'function' && !globalThis.__miccheckAudioUnloadHooked) {
  globalThis.__miccheckAudioUnloadHooked = true;
  globalThis.window.addEventListener('pagehide', (event) => {
    if (event.persisted) {
      stopBpBgm({ immediate: true });
      stopAnthem({ immediate: true });
    } else {
      dispose();
    }
  });
}
