/**
 * 全局音效与双曲库音频引擎（零外部依赖，100% 离线可用）
 * 1. 全局 BP 禁选音效：Ban（低沉金属封锁重击）、Pick（海克斯晶亮锁定和弦）、Hover（轻触音）— 全局生效于所有模式；
 * 2. 9 首英雄联盟电竞 BP 背景音乐池：每小局随机抽取且单场系列赛（BO3/BO5）绝不重复，仅在 BP 期间循环播放；
 * 3. S6–S16 全球总决赛主题曲库（11 首）：日历切换至比赛日时自动随机播放，进入 BP 时自动切回 BP 音乐。
 */

let sharedCtx = null;
let globalSoundEnabled = true;
const missingBuiltInAudioUrls = new Set();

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

/* ==================== 9 首英雄联盟电竞 BP 背景音乐池（单场系列赛每局不重复） ==================== */
export const BP_BGM_TRACKS = Object.freeze([
  { id: 'BP_01', title: 'Way Too Long',       source: 'Worlds 2026 Champ Select',      file: 'audio/bp/01_way_too_long.mp3',       bpm: 118, bass: [73.42, 58.27, 65.41, 55.00], arp: [293.66, 349.23, 440.00, 523.25] },
  { id: 'BP_02', title: 'High Jump',          source: 'Worlds 2026 Champ Select',      file: 'audio/bp/02_high_jump.mp3',          bpm: 126, bass: [82.41, 65.41, 73.42, 61.74], arp: [329.63, 392.00, 493.88, 659.25] },
  { id: 'BP_03', title: 'Neon Anarchy',       source: 'Worlds 2026 Champ Select',      file: 'audio/bp/03_neon_anarchy.mp3',       bpm: 130, bass: [65.41, 51.91, 58.27, 49.00], arp: [261.63, 311.13, 392.00, 466.16] },
  { id: 'BP_04', title: 'Dragon Of The West', source: 'Worlds 2026 Champ Select',      file: 'audio/bp/04_dragon_of_the_west.mp3', bpm: 114, bass: [69.30, 55.00, 61.74, 51.91], arp: [277.18, 329.63, 415.30, 554.37] },
  { id: 'BP_05', title: 'Level Up',           source: 'Worlds 2024 Champ Select',      file: 'audio/bp/05_level_up.mp3',           bpm: 124, bass: [77.78, 61.74, 69.30, 58.27], arp: [311.13, 369.99, 466.16, 622.25] },
  { id: 'BP_06', title: 'Viper',              source: 'Worlds 2024 Champ Select',      file: 'audio/bp/06_viper.mp3',              bpm: 128, bass: [61.74, 49.00, 55.00, 46.25], arp: [246.94, 293.66, 369.99, 493.88] },
  { id: 'BP_07', title: 'Always Ready',       source: 'Worlds 2024 Champ Select',      file: 'audio/bp/07_always_ready.mp3',       bpm: 120, bass: [87.31, 69.30, 77.78, 65.41], arp: [349.23, 415.30, 523.25, 698.46] },
  { id: 'BP_08', title: 'Aerolite',           source: 'LCK Grand Final Champ Select',  file: 'audio/bp/08_aerolite.mp3',           bpm: 116, bass: [55.00, 65.41, 73.42, 61.74], arp: [220.00, 261.63, 329.63, 440.00] },
  { id: 'BP_09', title: 'Crossroads',         source: 'LCK Game 5 Final Set BP',       file: 'audio/bp/09_crossroads.mp3',         bpm: 134, bass: [73.42, 65.41, 58.27, 55.00], arp: [293.66, 329.63, 440.00, 587.33] },
]);

export const DEFAULT_ENABLED_BP_BGM = Object.freeze(BP_BGM_TRACKS.map((t) => t.id));

const bgmState = {
  active: false,
  mode: null, // 'custom' | 'synth'
  currentTrack: null,
  lastTrackId: '',
  customUrl: '',
  uploadedTrackUrls: new Map(),
  uploadedTrackNames: new Map(),
  audioEl: null,
  timer: null,
  masterGain: null,
  step: 0,
};

export function setUploadedBpTrackFile(trackId, file) {
  if (!trackId || !file || typeof URL?.createObjectURL !== 'function') return '';
  const prev = bgmState.uploadedTrackUrls.get(trackId);
  if (prev) {
    try { URL.revokeObjectURL(prev); } catch { /* ignore */ }
  }
  const url = URL.createObjectURL(file);
  bgmState.uploadedTrackUrls.set(trackId, url);
  const name = String(file.name || `${trackId}.mp3`);
  bgmState.uploadedTrackNames.set(trackId, name);
  return name;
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
  const validSet = new Set(Array.isArray(enabledIds) && enabledIds.length ? enabledIds : DEFAULT_ENABLED_BP_BGM);
  const pool = BP_BGM_TRACKS.filter((t) => validSet.has(t.id));
  const usable = pool.length ? pool : [...BP_BGM_TRACKS];
  const excludeSet = new Set(excludeIds || []);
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

/**
 * 启动 BP 专属背景音乐（支持传入指定曲目对象/ID，优先播放本地/上传 MP3，未找到则自动回退该曲目风格的离线合成循环）
 */
export function startBpBgm({ track = null, trackId = '', customUrl = '', customUrls = {}, volume = 0.24, force = false } = {}) {
  if (!force && !globalSoundEnabled) return false;
  const resolvedTrack = track || BP_BGM_TRACKS.find((t) => t.id === trackId) || BP_BGM_TRACKS[0];
  const uploadedUrl = bgmState.uploadedTrackUrls.get(resolvedTrack.id) || '';
  const explicitUrl = String(customUrl || customUrls?.[resolvedTrack.id] || '').trim();
  const defaultFileUrl = new URL(`../${resolvedTrack.file}`, import.meta.url).href;
  const isBuiltInDefault = !explicitUrl && !uploadedUrl;
  const targetUrl = explicitUrl || uploadedUrl || (missingBuiltInAudioUrls.has(defaultFileUrl) ? '' : defaultFileUrl);
  const stateKey = targetUrl || `synth:${resolvedTrack.id}`;

  if (bgmState.active && bgmState.currentTrack?.id === resolvedTrack.id && bgmState.customUrl === stateKey) return true;
  stopAnthem();
  stopBpBgm();
  bgmState.active = true;
  bgmState.currentTrack = resolvedTrack;
  bgmState.lastTrackId = resolvedTrack.id;
  bgmState.customUrl = stateKey;

  if (targetUrl && typeof globalThis.Audio === 'function') {
    try {
      const audio = new globalThis.Audio(targetUrl);
      audio.loop = true;
      audio.volume = Math.max(0.05, Math.min(1, volume * 1.6));
      bgmState.mode = 'custom';
      bgmState.audioEl = audio;
      const fallbackToSynth = () => {
        if (bgmState.active && bgmState.audioEl === audio) {
          bgmState.audioEl = null;
          startSynthLoop(resolvedTrack, volume);
        }
      };
      audio.addEventListener?.('error', () => {
        if (isBuiltInDefault) missingBuiltInAudioUrls.add(defaultFileUrl);
        fallbackToSynth();
      }, { once: true });
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(fallbackToSynth);
      }
      return true;
    } catch {
      // 回退到该曲目对应风格的合成循环
    }
  }

  return startSynthLoop(resolvedTrack, volume);
}

/**
 * 立即停止 BP 背景音乐（仅在 BP 期间播放，结束/收起/静音时立刻停播）
 */
export function stopBpBgm() {
  bgmState.active = false;
  bgmState.mode = null;
  bgmState.currentTrack = null;
  bgmState.customUrl = '';
  if (bgmState.timer) {
    clearInterval(bgmState.timer);
    bgmState.timer = null;
  }
  if (bgmState.audioEl) {
    try {
      bgmState.audioEl.pause();
      bgmState.audioEl.currentTime = 0;
    } catch { /* ignore */ }
    bgmState.audioEl = null;
  }
  if (bgmState.masterGain && sharedCtx) {
    try {
      const now = sharedCtx.currentTime;
      bgmState.masterGain.gain.cancelScheduledValues(now);
      bgmState.masterGain.gain.setValueAtTime(bgmState.masterGain.gain.value || 0.001, now);
      bgmState.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    } catch { /* ignore */ }
    bgmState.masterGain = null;
  }
}

export function isBpBgmPlaying() {
  return bgmState.active;
}

/* ==================== S6–S16 英雄联盟全球总决赛主题曲库（日历比赛日随机播放） ==================== */
export const WORLDS_ANTHEMS = Object.freeze([
  { id: 'S6',  year: 2016, title: 'Ignite',              artist: 'Zedd',                                                     file: 'audio/anthems/s6_ignite.mp3',              bpm: 128, notes: [261.63, 329.63, 392.00, 523.25] },
  { id: 'S7',  year: 2017, title: 'Legends Never Die',   artist: 'Against The Current',                                      file: 'audio/anthems/s7_legends_never_die.mp3',   bpm: 140, notes: [293.66, 349.23, 440.00, 587.33] },
  { id: 'S8',  year: 2018, title: 'RISE',                artist: 'The Glitch Mob, Mako & The Word Alive',                    file: 'audio/anthems/s8_rise.mp3',                bpm: 112, notes: [220.00, 261.63, 329.63, 440.00] },
  { id: 'S9',  year: 2019, title: 'Phoenix',             artist: 'Cailin Russo & Chrissy Costanza',                          file: 'audio/anthems/s9_phoenix.mp3',             bpm: 120, notes: [246.94, 293.66, 369.99, 493.88] },
  { id: 'S10', year: 2020, title: 'Take Over',           artist: 'Jeremy McKinnon, MAX & Henry',                             file: 'audio/anthems/s10_take_over.mp3',          bpm: 124, notes: [196.00, 246.94, 293.66, 392.00] },
  { id: 'S11', year: 2021, title: 'Burn It All Down',    artist: 'PVRIS',                                                    file: 'audio/anthems/s11_burn_it_all_down.mp3',   bpm: 132, notes: [233.08, 293.66, 349.23, 466.16] },
  { id: 'S12', year: 2022, title: "STAR WALKIN'",        artist: 'Lil Nas X',                                                file: 'audio/anthems/s12_star_walkin.mp3',        bpm: 142, notes: [277.18, 329.63, 415.30, 554.37] },
  { id: 'S13', year: 2023, title: 'GODS',                artist: 'NewJeans',                                                 file: 'audio/anthems/s13_gods.mp3',               bpm: 116, notes: [207.65, 246.94, 311.13, 415.30] },
  { id: 'S14', year: 2024, title: 'Heavy Is The Crown',  artist: 'Linkin Park',                                              file: 'audio/anthems/s14_heavy_is_the_crown.mp3', bpm: 136, notes: [185.00, 220.00, 277.18, 369.99] },
  { id: 'S15', year: 2025, title: 'Sacrifice',           artist: 'G.E.M. 邓紫棋',                                             file: 'audio/anthems/s15_sacrifice.mp3',          bpm: 118, notes: [261.63, 311.13, 392.00, 523.25] },
  { id: 'S16', year: 2026, title: 'Know My Name',        artist: 'True Damage (SOYEON, Coco Jones, Vic Mensa, Sofía Reyes)', file: 'audio/anthems/s16_know_my_name.mp3',       bpm: 122, notes: [293.66, 329.63, 440.00, 587.33] },
]);

export const DEFAULT_ENABLED_ANTHEMS = Object.freeze(WORLDS_ANTHEMS.map((a) => a.id));

const anthemState = {
  active: false,
  current: null,
  lastId: '',
  audioEl: null,
  timer: null,
  masterGain: null,
  step: 0,
  uploadedUrls: new Map(),
  uploadedNames: new Map(),
};

export function setUploadedAnthemFile(anthemId, file) {
  if (!anthemId || !file || typeof URL?.createObjectURL !== 'function') return '';
  const prev = anthemState.uploadedUrls.get(anthemId);
  if (prev) {
    try { URL.revokeObjectURL(prev); } catch { /* ignore */ }
  }
  const url = URL.createObjectURL(file);
  anthemState.uploadedUrls.set(anthemId, url);
  const name = String(file.name || `${anthemId}.mp3`);
  anthemState.uploadedNames.set(anthemId, name);
  return name;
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

  if (targetUrl && typeof globalThis.Audio === 'function') {
    try {
      const audio = new globalThis.Audio(targetUrl);
      audio.loop = true;
      audio.volume = Math.max(0.05, Math.min(1, volume * 1.6));
      anthemState.audioEl = audio;
      const fallback = () => {
        if (anthemState.active && anthemState.audioEl === audio) {
          anthemState.audioEl = null;
          startAnthemSynthFallback(anthem, volume * 0.85);
        }
      };
      audio.addEventListener?.('error', () => {
        if (isBuiltInDefault) missingBuiltInAudioUrls.add(defaultUrl);
        fallback();
      }, { once: true });
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(fallback);
      return anthem;
    } catch {
      // fallback below
    }
  }
  startAnthemSynthFallback(anthem, volume * 0.85);
  return anthem;
}

export function playRandomMatchDayAnthem({ enabledIds = DEFAULT_ENABLED_ANTHEMS, customUrls = {}, rng = Math.random, volume = 0.26, force = false } = {}) {
  if (!force && !globalSoundEnabled) return null;
  const validSet = new Set(Array.isArray(enabledIds) ? enabledIds : DEFAULT_ENABLED_ANTHEMS);
  const pool = WORLDS_ANTHEMS.filter((a) => validSet.has(a.id));
  if (!pool.length) return null;
  const candidates = pool.length > 1 ? pool.filter((a) => a.id !== anthemState.lastId) : pool;
  const pick = candidates[Math.floor(rng() * candidates.length)] || pool[0];
  return playAnthemById(pick.id, { customUrls, volume, force });
}

export function stopAnthem() {
  anthemState.active = false;
  anthemState.current = null;
  if (anthemState.timer) {
    clearInterval(anthemState.timer);
    anthemState.timer = null;
  }
  if (anthemState.audioEl) {
    try {
      anthemState.audioEl.pause();
      anthemState.audioEl.currentTime = 0;
    } catch { /* ignore */ }
    anthemState.audioEl = null;
  }
  if (anthemState.masterGain && sharedCtx) {
    try {
      const now = sharedCtx.currentTime;
      anthemState.masterGain.gain.cancelScheduledValues(now);
      anthemState.masterGain.gain.setValueAtTime(anthemState.masterGain.gain.value || 0.001, now);
      anthemState.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    } catch { /* ignore */ }
    anthemState.masterGain = null;
  }
}
