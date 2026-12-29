import { ROLES, ROLE_LABELS_CN } from '../engine/bp_board_state.js';
import { fetchOnlineModels, testOnlineConnection } from '../engine/opponent_ai_client.js';
import { CAREER_SCHEDULE_UNAVAILABLE, createCustomProtagonist, evaluateImportRule, getNextTransferWindowAfter, removeCustomProtagonist } from '../engine/roster_manager.js';
import { groupWorldbookPresets, isPresetAvailable } from '../engine/worldbook_presets.js';
import { ChampionPoolPicker, parseSignatureIds, renderSignatureAvatarStrip } from './champion_pool_picker.js';
import { apiKeyEndpoint, apiPresetKeyId, escapeHtml as esc } from './client_util.js';
import { renderTeamLogo } from './team_logo.js';
import { BP_BGM_TRACKS, DEFAULT_ENABLED_ANTHEMS, DEFAULT_ENABLED_BP_BGM, WORLDS_ANTHEMS, clearImportedAudioPools, getAudioPlaybackState, getImportedAudioPools, getUploadedAnthemFileName, getUploadedBpTrackFileName, importAudioFiles, importAudioZipArchive, isAnthemPlaying, isBpBgmPlaying, playAnthemById, playBanSound, playImportedThemeTrack, playNextAnthemTrack, playNextBpBgmTrack, playPickSound, playRandomMatchDayAnthem, setGlobalSoundEnabled, setUploadedAnthemFile, setUploadedBpTrackFile, startBpBgm, stopAnthem, stopBpBgm } from './bp_sound.js';

export const CONTROLLER_LABELS = { HUMAN: '玩家手动', OPENAI_A: '线上 API · 通道 A', OPENAI_B: '线上 API · 通道 B', SILLYTAVERN: '酒馆当前连接', LOCAL_SMART: '本地模拟棋手', SESSION_BRIDGE: '本机回合桥（大肥龙）' };
export const SIDES = ['BLUE', 'RED'];
const sideName = (side) => side === 'BLUE' ? '蓝方' : '红方';
const sideKey = (side) => side === 'BLUE' ? 'blueTeam' : 'redTeam';
const chosen = (a, b) => a === b ? 'selected' : '';
const bool = (value) => value ? 'checked' : '';

function formatAudioBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KiB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MiB`;
}

function formatAudioImportProgress(progress) {
  const phase = progress?.phase || 'import';
  const processed = Number(progress?.processed) || 0;
  const total = Number(progress?.total) || 0;
  const imported = Number(progress?.imported) || 0;
  const skipped = Number(progress?.skipped) || 0;
  const ignored = Number(progress?.ignored) || 0;
  const percent = Math.max(0, Math.min(100, Number(progress?.percent) || 0));
  const verb = phase === 'unpack' ? '正在解压' : phase === 'link' ? '正在载入' : '正在导入';
  const countPart = total > 0 ? `${processed}/${total}（${percent}%）` : `${percent}%`;
  return `${verb} ${countPart} · 新增 ${imported} · 跳过重复 ${skipped} · 忽略非音频 ${ignored}`;
}

function audioDisplayLabel(playback) {
  const bp = playback?.bp || { track: null, status: 'stopped' };
  const anthem = playback?.anthem || { track: null, status: 'stopped' };
  const current = bp.track ? bp : anthem;
  if (!current.track) return bp.status === 'failed' || anthem.status === 'failed' ? '曲库没有可播放的音频，请检查文件或浏览器支持。' : '当前未播放音乐';
  const prefix = current.status === 'blocked' ? '浏览器已阻止自动播放，请点击播放' : current.status === 'pending' ? '正在载入' : '当前播放';
  const track = current.track;
  return `${prefix}${current === bp ? ' BP 音乐' : '主题曲'}：${track.title}${track.artist ? ` — ${track.artist}` : ''}`;
}

export function launchIssues(saved, stage, presets, bridgeAvailable, seatDateIssues) {
  const errors = [];
  for (const side of SIDES) {
    const team = saved[sideKey(side)];
    const canonical = team?.preset_id && presets.find((p) => p.preset_id === team.preset_id);
    if (!team?.team_name?.trim() || !ROLES.every((r) => team.players?.[r]?.ign?.trim())) errors.push(`${sideName(side)}未设置完整首发。`);
    else {
      const impCheck = evaluateImportRule(team, saved.currentDate);
      if (!impCheck.valid) errors.push(`${sideName(side)}违反拳头外援规则：首发含 ${impCheck.importCount} 名外援（最多允许 2 名）。`);
      if (seatDateIssues) errors.push(...seatDateIssues(team, side));
      else if (!saved.showCrossEraPresets && canonical && !isPresetAvailable(canonical, stage, saved.currentDate)) errors.push(`${sideName(side)}不属于当前赛段或日历日期，请重选、自定义或允许跨时代。`);
    }
    const controller = saved.controllers[side];
    if (controller === 'SESSION_BRIDGE' && !bridgeAvailable) errors.push(`${sideName(side)}的本机回合桥未启用。`);
    if (controller === 'OPENAI_A' || controller === 'OPENAI_B') {
      const which = controller === 'OPENAI_B' && saved.enableChannelB ? 'B' : 'A';
      const channel = saved.apiChannels[which];
      if (!channel.apiKey.trim()) errors.push(`${sideName(side)}需要通道 ${which} 的 API Key。`);
      if (!channel.model.trim()) errors.push(`请设置通道 ${which} 的模型。`);
      try {
        const endpoint = new URL(channel.baseUrl);
        if (!['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) throw new Error();
      } catch { errors.push(`通道 ${which} 的 Base URL 需为不含内嵌凭据的 HTTP(S) 地址。`); }
    }
  }
  return [...new Set(errors)];
}

export class SettingsTab {
  pending = new Map();
  models = {};
  feedback = {};
  keyFeedback = {};
  audioImportTask = null;
  audioImportAbort = null;
  audioImportProgress = null;
  subTab = 'match'; // 'match' | 'display' | 'career' | 'api'
  protagonistDraft = null;
  champPicker = new ChampionPoolPicker();

  constructor(apiKeyStore = null) {
    this.apiKeyStore = apiKeyStore;
  }

  syncAudioDisplay(root, playback) {
    if (!root || !playback?.bp || !playback?.anthem) return;
    const label = root.querySelector?.('[data-audio-now-playing]');
    if (label) label.textContent = audioDisplayLabel(playback);
    const stop = root.querySelector?.('[data-audio-stop-all]');
    if (stop) stop.disabled = !(playback.bp.track || playback.anthem.track);
    for (const [kind, state] of [['bp', playback.bp], ['theme', playback.anthem]]) {
      for (const button of root.querySelectorAll?.(`[data-zip-${kind}-play]`) || []) {
        const active = state.status === 'playing' && state.track?.id === button.getAttribute?.(`data-zip-${kind}-play`);
        button.closest?.('.mc-zip-track-row')?.classList.toggle('is-playing', active);
        button.textContent = active ? '🔊 播放中' : '▶ 播放';
      }
    }
  }

  isKeyRemembered(id, config, preset = null) {
    if (!config?.apiKey) return false;
    const presetId = apiPresetKeyId(preset, config.baseUrl);
    if (!presetId) return this.apiKeyStore?.load(id, config.baseUrl) === config.apiKey;
    return Boolean(this.apiKeyStore?.isPresetRemembered?.(presetId, config.baseUrl, config.apiKey));
  }

  abort() {
    for (const controller of this.pending.values()) controller.abort();
    this.pending.clear();
    if (this.audioImportAbort) {
      this.audioImportAbort.abort(new DOMException('设置页已中止音频导入。', 'AbortError'));
      this.audioImportAbort = null;
    }
    this.audioImportTask = null;
  }

  render({ saved, stage, stagePool = null, champions = null, presets, bridgeAvailable, seatDateIssues, profilesResolved, careerScheduleReady = true, seriesInProgress = false, activeMatch = false }) {
    const champsDict = champions || stagePool?.byId || {};
    const groups = groupWorldbookPresets(presets, stage, profilesResolved || saved.showCrossEraPresets, saved.currentDate);
    const seatsLocked = Boolean(seriesInProgress);
    const errors = launchIssues(saved, stage, presets, bridgeAvailable, seatDateIssues);
    const thinkingMode = saved.thinkingMode === 'strategic' ? 'strategic' : 'fast';
    const apiPresets = Array.isArray(saved.apiPresets) ? saved.apiPresets : [];
    const activePresetIds = saved.activeApiPresetIds && typeof saved.activeApiPresetIds === 'object' ? saved.activeApiPresetIds : { A: '', B: '' };
    const presetSelectOptions = (id) => {
      const currentId = activePresetIds[id] || '';
      return `<option value="">— 手动输入 / 选择已保存预设 (${apiPresets.length}) —</option>${apiPresets.map((p) => `<option value="${esc(p.id)}" ${chosen(currentId, p.id)}>${esc(p.name)}（${esc(p.model)}）</option>`).join('')}`;
    };
    const renderThinkingCard = ({ showQuickApiBar = false } = {}) => `<div class="mc-hub-card">
      <h3>🧠 AI 思考模式${showQuickApiBar ? '与快捷 API 切换' : ''}</h3>
      <div class="mc-thinking-grid" role="group" aria-label="AI 思考模式选择">
        <button type="button" class="mc-thinking-option ${thinkingMode === 'fast' ? 'is-active' : ''}" data-thinking-mode="fast" aria-pressed="${thinkingMode === 'fast'}">
          <div class="mc-thinking-head"><strong>⚡ 快速思考</strong><span class="mc-thinking-badge">轻量化世界书 · 50s 限时</span></div>
          <small>将双方世界书智能压缩至核心战术纲领（≤220 字）并精简提示词，限制回复时间 50 秒，有效避免修改世界书后大模型长考超时断连，适合日常流畅 BP。</small>
        </button>
        <button type="button" class="mc-thinking-option ${thinkingMode === 'strategic' ? 'is-active' : ''}" data-thinking-mode="strategic" aria-pressed="${thinkingMode === 'strategic'}">
          <div class="mc-thinking-head"><strong>♟️ 战略审视</strong><span class="mc-thinking-badge">略长世界书 · 90s 宽限</span></div>
          <small>保留更丰富的战队世界书与战术细节（≤1800 字），启用四步法深度博弈推演并给予 90 秒宽泛响应时间，适合慢思考推理模型或关键局深度审视。</small>
        </button>
      </div>
      ${showQuickApiBar ? `<div class="mc-api-preset-bar is-compact">
        ${apiPresets.length ? `
          <label>快捷切换通道 A 预设<select class="mc-select" data-api-preset-select="A">${presetSelectOptions('A')}</select></label>
          ${saved.enableChannelB ? `<label>快捷切换通道 B 预设<select class="mc-select" data-api-preset-select="B">${presetSelectOptions('B')}</select></label>` : ''}
          <button type="button" class="mc-tool-btn" data-goto-api-subtab>🔌 管理 API 预设</button>
        ` : `<small>💡 可在「🔌 模型与 API」中保存多套常用模型/反代配置，保存后即可在此处一键切换。</small><button type="button" class="mc-tool-btn" data-goto-api-subtab>🔌 前往配置并保存预设</button>`}
      </div>` : ''}
    </div>`;
    const seats = SIDES.map((side) => {
      const team = saved[sideKey(side)];
      const list = groups.map((g) => `<optgroup label="${esc(g.label)}">${g.presets.map((p) => `<option value="${esc(p.preset_id)}" ${chosen(team?.preset_id, p.preset_id)}>[${esc(p.season)}] ${esc(p.team_name)}</option>`).join('')}</optgroup>`).join('');
      const hasActive = groups.some((g) => g.presets.some((p) => p.preset_id === team?.preset_id));
      const controls = Object.entries(CONTROLLER_LABELS).filter(([id]) => id !== 'SESSION_BRIDGE' || bridgeAvailable);
      const lockAttr = seatsLocked ? ' disabled title="当前系列赛进行中，蓝红阵容与执子方已锁定"' : '';
      const isBlue = side === 'BLUE';
      const displayTag = team?.team_tag || team?.team_name || '未选战队';
      const displaySub = team?.team_name && team.team_name !== displayTag ? team.team_name : '';
      const sideRoleLabel = isBlue ? '蓝色方 · 先禁先选' : '红色方 · 后手 Counter';
      return `<div class="mc-hub-card mc-seat-card ${isBlue ? 'is-seat-blue' : 'is-seat-red'}" data-seat-card="${side}"><h3 class="mc-team-inline mc-seat-card-head">${team ? renderTeamLogo(team, { date: saved.currentDate, size: 28 }) : ''}<span class="mc-seat-card-title"><strong>${esc(displayTag)}</strong>${displaySub ? `<small>${esc(displaySub)}</small>` : ''}</span><span class="mc-seat-side-tag ${isBlue ? 'is-blue' : 'is-red'}">${sideRoleLabel}</span></h3><label>阵容<select class="mc-select" data-seat="${side}"${lockAttr}><option value="" ${hasActive ? '' : 'selected'}>${team?.preset_id && !hasActive ? '请选择当日阵容' : esc(team?.team_name || '请选择阵容')}</option>${list}</select></label>
        <label>执子方<select class="mc-select" data-controller="${side}"${lockAttr}>${controls.map(([id, label]) => `<option value="${id}" ${chosen(saved.controllers[side], id)}>${esc(label)}</option>`).join('')}</select></label><button type="button" class="mc-tool-btn" data-customize="${side}"${lockAttr}>自定义阵容</button></div>`;
    }).join('');
    const channel = (id) => {
      const cfg = saved.apiChannels[id];
      const activePresetId = activePresetIds[id] || '';
      const activePreset = apiPresets.find((p) => p.id === activePresetId) || null;
      const remembered = this.isKeyRemembered(id, cfg, activePreset);
      return `<div class="mc-hub-card"><h3>API 通道 ${id}</h3>
      <div class="mc-api-preset-bar">
        <label>已保存预设（快速切换）<select class="mc-select" data-api-preset-select="${id}">${presetSelectOptions(id)}</select></label>
        <label>预设名称<input class="mc-input" data-api-preset-name="${id}" maxlength="48" placeholder="如：DeepSeek 快速 / Gemini 战略" value="${esc(activePreset?.name || '')}"></label>
        <div class="mc-hub-actions">
          <button type="button" class="mc-tool-btn is-pick-ready" data-api-preset-save="${id}">💾 保存为新预设</button>
          <button type="button" class="mc-tool-btn" data-api-preset-update="${id}" ${activePreset ? '' : 'disabled'}>🔄 更新此预设</button>
          <button type="button" class="mc-tool-btn" data-api-preset-delete="${id}" ${activePreset ? '' : 'disabled'}>🗑️ 删除预设</button>
        </div>
      </div>
      <label>Base URL<input class="mc-input" data-api="${id}.baseUrl" value="${esc(cfg.baseUrl)}"></label>
      <label>API Key<input class="mc-input" data-api="${id}.apiKey" type="password" autocomplete="off" spellcheck="false" aria-describedby="mc-api-key-help mc-api-key-status-${id}"></label>
      <div class="mc-hub-actions"><label class="mc-switch-inline"><input type="checkbox" data-remember-api-key="${id}" ${bool(remembered)} aria-describedby="mc-api-key-help"> 在此浏览器记住 Key</label><button type="button" class="mc-tool-btn" data-clear-api-key="${id}">清除 Key</button></div>
      <small id="mc-api-key-status-${id}" data-api-key-status="${id}" role="status">${esc(this.keyFeedback[id] || (remembered ? '此浏览器已记住。' : 'Key 默认只在当前页面有效。'))}</small>
      <label>Model<input class="mc-input" data-api="${id}.model" list="mc-model-options-${id}" value="${esc(cfg.model)}"></label><datalist id="mc-model-options-${id}">${(this.models[id] || []).map((name) => `<option value="${esc(name)}"></option>`).join('')}</datalist>
      <label>Temperature<input class="mc-input" type="number" min="0" max="2" step="0.1" data-api="${id}.temperature" value="${Number(cfg.temperature)}"></label>
      <div class="mc-hub-actions"><button type="button" class="mc-tool-btn" data-api-action="${id}.models" ${this.pending.has(id) ? 'disabled' : ''}>拉取模型</button><button type="button" class="mc-tool-btn" data-api-action="${id}.test" ${this.pending.has(id) ? 'disabled' : ''}>测试连通</button></div><small data-api-feedback="${id}" role="status">${esc(this.feedback[id] || '')}</small><p><small>测试连通会向你填写的端点发送一条最小请求，可能计费；仅使用可信端点，建议 HTTPS。</small></p></div>`;
    };
    const protagonistCard = (() => {
      const cp = saved.customProtagonist;
      const lock = saved.timelineLock;
      const nextWin = getNextTransferWindowAfter(saved.currentDate);
      const flatPresets = groups.flatMap((g) => g.presets);
      const defaultTeamId = cp?.teamPresetId || saved.blueTeam?.preset_id || flatPresets[0]?.preset_id || '';
      const RESIDENCY_OPTS = ['LPL', 'LCK', 'EU', 'NA', 'LMS', 'VCS', 'WILDCARD'];
      const draft = this.protagonistDraft;
      const effIgn = draft?.ign ?? cp?.ign ?? '';
      const effRole = draft?.role ?? cp?.role ?? saved.povConfig?.role ?? 'Mid';
      const effOvr = Number(draft?.ovr ?? cp?.ovr ?? 85);
      const effRes = draft?.residency ?? cp?.residency ?? 'LPL';
      const effTeam = draft?.teamPresetId || defaultTeamId;
      const effSigs = draft?.signatures ?? cp?.signatures ?? [];
      const effBio = draft?.bio ?? cp?.bio ?? '';
      const protStrip = renderSignatureAvatarStrip({
        signatures: effSigs,
        stagePool,
        champions: champsDict,
        pickerKey: 'PROTAGONIST',
        pickerLabel: '🎯 按头像分类选英雄池',
        emptyText: '点击右侧按钮按分路与定位头像选择主角招牌英雄',
      });
      return `<div class="mc-hub-card">
        <h3>🧑‍💻 自定义主角与生涯模式（当前日期 ${esc(saved.currentDate || '')}）</h3>
        ${lock ? `<p class="mc-transfer-banner is-open"><small>🔒 时间线锁定生效中：当前转会/自定义主角与战队世界书将锁定保存至 <strong>${esc(lock.resetAtDate || '赛季末')}</strong>（${esc(lock.nextWindowLabel || '')}），到达下一转会期后将自动校准重置回真实历史状态。</small></p>` : `<p><small>创建后以<strong>替补身份</strong>加入所选战队（队内可随时与<strong>同位置</strong>首发互换）；世界书与自定义主角将锁定保存至下个转会期（${esc(nextWin ? `${nextWin.start} · ${nextWin.label}` : '赛季末')}）后自动校准归位。</small></p>`}
        ${saved.careerMode?.enabled ? `<p class="mc-transfer-banner is-open"><small>🧭 <strong>生涯模式已开启</strong>（注入起点：${esc(saved.careerMode.startedAtDate)}）：时间轴只能前进不能后退，不可跳过关键比赛节点，${esc(saved.careerMode.startedAtDate)} 之前的真实历史积分与赛果已全部锁定。</small> <button type="button" class="mc-tool-btn" data-career-exit>✕ 退出生涯模式</button></p>` : ''}
        ${cp ? `<p><strong>⭐ 当前自定义主角：</strong>${esc(cp.ign)}（${ROLE_LABELS_CN[cp.role] || cp.role} · OVR ${Number(cp.ovr)} · ${esc(cp.residency)}）→ 已于 ${esc(cp.joinedAtDate)} 以替补身份加入 <b>${esc(cp.teamTag)}</b> <button type="button" class="mc-tool-btn" data-protagonist-clear>✕ 移除自定义主角</button></p>` : ''}
        <div class="mc-hub-actions">
          <label>主角 ID <input class="mc-input" data-protagonist="ign" placeholder="例如：LinChen" maxlength="40" value="${esc(effIgn)}"></label>
          <label>位置 <select class="mc-select" data-protagonist="role">${ROLES.map((r) => `<option value="${r}" ${chosen(effRole, r)}>${ROLE_LABELS_CN[r]}</option>`).join('')}</select></label>
          <label>OVR <input class="mc-input" type="number" min="60" max="99" data-protagonist="ovr" value="${effOvr}"></label>
          <label>赛区 <select class="mc-select" data-protagonist="residency">${RESIDENCY_OPTS.map((reg) => `<option value="${reg}" ${chosen(effRes, reg)}>${reg}</option>`).join('')}</select></label>
          <label>加入战队 <select class="mc-select" data-protagonist="team">${flatPresets.map((p) => `<option value="${esc(p.preset_id)}" ${chosen(effTeam, p.preset_id)}>[${esc(p.region)}] ${esc(p.team_tag)} · ${esc(p.team_name)}</option>`).join('')}</select></label>
        </div>
        <div class="mc-protagonist-pool-row">
          <span class="mc-protagonist-pool-label">主角招牌英雄池：</span>
          ${protStrip}
        </div>
        <div class="mc-hub-actions">
          <label>招牌英雄 ID <input class="mc-input" data-protagonist="signatures" placeholder="可点上方按头像选，或填英文ID如 LeeSin,Syndra" value="${esc(effSigs.join(','))}"></label>
          <label>个人世界书/打法词条 <input class="mc-input" data-protagonist="bio" placeholder="例如：青训提拔的新人中单，擅长刺客游走..." maxlength="200" value="${esc(effBio)}"></label>
          <button type="button" class="mc-tool-btn is-pick-ready" data-protagonist-create ${careerScheduleReady ? '' : 'disabled'}>➕ 创建并加入替补席</button>
        </div>
        ${careerScheduleReady ? '' : `<p role="status"><small>${esc(CAREER_SCHEDULE_UNAVAILABLE)}</small></p>`}
      </div>`;
    })();

    const active = ['match', 'display', 'career', 'api'].includes(this.subTab) ? this.subTab : 'match';
    const subTabs = [
      ['match', '⚔️ 对阵与赛制'],
      ['display', '🎨 画面与音效'],
      ['career', '🧑‍💻 主角与生涯'],
      ['api', '🔌 模型与 API'],
    ];
    const soundOn = saved.soundEnabled !== false;
    const bgmOn = saved.bgmEnabled !== false;
    const matchDayAnthemOn = saved.matchDayAnthemEnabled !== false;
    const enabledAnthemSet = new Set(Array.isArray(saved.enabledAnthems) ? saved.enabledAnthems : DEFAULT_ENABLED_ANTHEMS);
    const enabledBpSet = new Set(Array.isArray(saved.enabledBpBgmIds) && saved.enabledBpBgmIds.length ? saved.enabledBpBgmIds : DEFAULT_ENABLED_BP_BGM);
    const playback = getAudioPlaybackState();
    const activeAnthem = playback.anthem.status === 'playing' ? playback.anthem.track : null;
    const activeBpTrack = playback.bp.status === 'playing' ? playback.bp.track : null;
    const importedPools = getImportedAudioPools();
    const nowPlayingLabel = audioDisplayLabel(playback);
    const importProgress = this.audioImportProgress;
    const importProgressPercent = Math.max(0, Math.min(100, Number(importProgress?.percent) || 0));

    return `<section class="mc-settings-workspace" aria-label="设置与启动">
      <div class="mc-cal-topbar">
        <div class="mc-cal-subtabs" role="tablist" aria-label="设置模块分类">${subTabs.map(([id, label]) => `<button type="button" role="tab" class="mc-cal-subtab ${active === id ? 'is-active' : ''}" data-settings-subtab="${id}" aria-selected="${active === id}">${label}</button>`).join('')}</div>
      </div>

      <div class="mc-cal-panel" data-settings-panel="match" ${active === 'match' ? '' : 'hidden'}>
        <div class="mc-cal-stack">
          ${seatsLocked ? `<p class="mc-series-lock-note" role="status">🔒 当前系列赛进行中：蓝红阵容、执子方与换边已锁定，避免与当前对局不一致。请返回当前对局完成系列赛后再修改。</p>` : ''}
          <div class="mc-hub-card">
            <h3>🎮 对战模式与赛制</h3>
            <div class="mc-hub-actions">
              <button type="button" class="mc-tool-btn" data-match-mode="SINGLE"${seatsLocked ? ' disabled' : ''}>单人执子</button>
              <button type="button" class="mc-tool-btn" data-match-mode="DUEL"${seatsLocked ? ' disabled' : ''}>双 AI 斗蛐蛐</button>
              <button type="button" class="mc-tool-btn" data-match-mode="MANUAL"${seatsLocked ? ' disabled' : ''}>双人手动</button>
              <button type="button" class="mc-tool-btn" data-swap-seats${seatsLocked ? ' disabled' : ''}>⇄ 互换蓝红席位</button>
              <label>比赛赛制<select class="mc-select" data-setting="seriesFormat"><option value="BO1" ${chosen(saved.seriesFormat || 'BO3', 'BO1')}>BO1（一局定胜负）</option><option value="BO3" ${chosen(saved.seriesFormat || 'BO3', 'BO3')}>BO3（三局两胜）</option><option value="BO5" ${chosen(saved.seriesFormat || 'BO3', 'BO5')}>BO5（五局三胜）</option></select></label>
              <label class="mc-switch-inline"><input type="checkbox" data-setting="showCrossEraPresets" ${bool(saved.showCrossEraPresets)}> 允许跨赛季或赛段的国际阵容（LPL 始终按日期）</label>
            </div>
          </div>
          <div class="mc-hub-grid mc-seat-matchup-grid">${seats}</div>
          ${renderThinkingCard({ showQuickApiBar: true })}
          <div class="mc-hub-card">
            <h3>📅 日历进程</h3>
            <p><small id="mc-calendar-reset-help">恢复所有赛季的默认赛程，清除已登记赛果、抽签和晋级进度，并退出当前生涯。日期、战队与主角配置、API Key 和画面设置不变。</small></p>
            <button type="button" class="mc-tool-btn" data-reset-calendar-progress aria-describedby="mc-calendar-reset-help">↺ 日历一键还原</button>
          </div>
        </div>
      </div>

      <div class="mc-cal-panel" data-settings-panel="display" ${active === 'display' ? '' : 'hidden'}>
        <div class="mc-cal-stack">
          <div class="mc-hub-card">
            <h3>🎨 BP 舞台画面与音效</h3>
            <div class="mc-settings-toggles">
              <label class="mc-toggle-card">
                <input type="checkbox" data-setting="nativeCleanMode" ${bool(saved.nativeCleanMode)}>
                <div>
                  <strong>🎮 原生游戏 BP 纯净模式</strong>
                  <small>开启后隐藏版本生态锚点、绝活/T0 角标、教练暗线和备注栏，还原原版客户端纯净选人界面（BP 舞台顶部也可随时一键切换）。</small>
                </div>
              </label>
              <label class="mc-toggle-card">
                <input type="checkbox" data-setting="mobileBpMode" ${bool(saved.mobileBpMode)}>
                <div>
                  <strong>📱 手机端紧凑 BP 布局模式</strong>
                  <small>将蓝红五人选位收拢为顶部双排紧凑头像条、中央改为 4 列大触控网格与底部单手锁定按钮（手机窄屏自动生效，桌面端开启亦可体验竖屏紧凑布局）。</small>
                </div>
              </label>
              <label class="mc-toggle-card">
                <input type="checkbox" data-setting="soundEnabled" ${bool(soundOn)}>
                <div>
                  <strong>🔊 全局音效总开关（Ban / Pick 音效 + 全部模式通用）</strong>
                  <small>对单人执子、双 AI 斗蛐蛐、双人手动、本地桥接与传统模式全部生效：Ban 低沉重击、Pick 晶亮锁定、预亮轻触音。</small>
                </div>
              </label>
              <label class="mc-toggle-card">
                <input type="checkbox" data-setting="bgmEnabled" ${bool(bgmOn)}>
                <div>
                  <strong>🎵 BP 通用背景音乐（10 首 BP 专用曲 · 每局随机不重复）</strong>
                  <small>仅在 BP 期间播放，BO3/BO5 一场比赛内每一局都会随机切换不同曲目、绝不重复；结束 BP 或返回大厅自动停播。</small>
                </div>
              </label>
            </div>
            <div class="mc-hub-actions" style="margin-top:10px;">
              <button type="button" class="mc-tool-btn" data-sound-preview="ban">🔊 试听 Ban 人音效</button>
              <button type="button" class="mc-tool-btn" data-sound-preview="pick">🔊 试听 Pick 选人音效</button>
              <button type="button" class="mc-tool-btn" data-sound-preview="bgm">${isBpBgmPlaying() ? '⏹ 停止试听 BP 音乐' : '🎵 试听 BP 音乐'}</button>
            </div>
          </div>
          <div class="mc-hub-card mc-zip-import-box">
            <h3>🎵 一键导入游戏音乐（文件夹 / 多选 / ZIP）</h3>
            <p><small>直接把本地音乐文件夹（推荐）或多首音频加入曲库：<strong>直接读取文件，不上传、不解压，不受 ZIP 解压大小上限影响，保留 FLAC 无损音质</strong>。也可使用 <code>.zip</code> 批量导入，自动识别目录或曲名归类至<strong>英雄联盟主题曲池</strong>与<strong>BP 专用曲池</strong>。支持追加、重复曲目过滤、自动轮播与手动切歌；纯本地引用，清空或替换时释放旧链接。</small></p>
            <p><small>ZIP 限制：压缩包 ≤ 512 MiB、单文件 ≤ 64 MiB、累计解压 ≤ 256 MiB、最多 100 首音频；仅支持标准 ZIP。文件夹批量导入不受这些 ZIP 解压上限影响。</small></p>
            <label class="mc-audio-append-option"><input type="checkbox" data-audio-append checked> 追加到现有曲库（取消勾选则替换整个批量曲库；按分类、文件名和大小自动跳过重复）</label>
            <div class="mc-hub-actions">
              <label class="mc-tool-btn is-pick-ready" style="cursor:pointer;">📁 导入音乐文件夹<input type="file" webkitdirectory multiple data-audio-folder-input style="display:none;"></label>
              <label class="mc-tool-btn" style="cursor:pointer;">🎶 多选音频文件<input type="file" accept="audio/*,.mp3,.flac,.wav,.ogg,.m4a,.aac,.opus" multiple data-audio-files-input style="display:none;"></label>
              <label class="mc-tool-btn" style="cursor:pointer;">📦 一键导入音乐压缩包 (.zip)<input type="file" accept=".zip,application/zip,application/x-zip-compressed" data-audio-zip-input style="display:none;"></label>
              <button type="button" class="mc-tool-btn" data-audio-import-cancel ${this.audioImportTask ? '' : 'hidden'}>✕ 取消导入</button>
              <button type="button" class="mc-tool-btn" data-audio-zip-clear ${importedPools.totalCount || this.audioImportTask ? '' : 'disabled'}>${this.audioImportTask ? '取消导入并清空曲库' : '🗑️ 清空导入曲库'}</button>
              <button type="button" class="mc-tool-btn" data-audio-next-track>⏭ 切歌（下一首）</button>
              <button type="button" class="mc-tool-btn" data-audio-stop-all ${playback.bp.track || playback.anthem.track ? '' : 'disabled'}>⏹ 停止播放</button>
            </div>
            <div class="mc-audio-import-progress ${importProgress?.state ? `is-${importProgress.state}` : ''}" data-audio-import-progress-wrap role="status" aria-live="polite" ${importProgress?.visible ? '' : 'hidden'}>
              <div class="mc-audio-import-progress-head">
                <span class="mc-audio-import-progress-text" data-audio-import-progress-text>${esc(importProgress?.text || '')}</span>
                <span class="mc-audio-import-progress-pct" data-audio-import-progress-pct>${importProgressPercent}%</span>
              </div>
              <progress class="mc-audio-import-progress-bar" data-audio-import-progress-bar max="100" value="${importProgressPercent}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${importProgressPercent}"></progress>
            </div>
            <div class="mc-now-playing-bar">
              <span data-audio-now-playing role="status">${esc(nowPlayingLabel)}</span>
            </div>
            ${importedPools.totalCount ? `
              <div class="mc-zip-summary-banner" data-audio-zip-summary>
                ✅ <strong>已导入 ${importedPools.themeCount} 首英雄联盟主题曲 + ${importedPools.bpCount} 首 BP 专用曲</strong>（共 ${importedPools.totalCount} 首 · ${formatAudioBytes(importedPools.totalBytes)} · 来源：${esc(importedPools.archiveName)}）
              </div>
              <div class="mc-zip-pool-columns">
                <div class="mc-zip-pool-col">
                  <strong>🎶 英雄联盟主题曲池（${importedPools.themeCount} 首 · 比赛日自动轮播）</strong>
                  <div class="mc-zip-track-list">${importedPools.themeTracks.length ? importedPools.themeTracks.map((t, i) => {
                    const isAct = activeAnthem?.id === t.id;
                    return `<div class="mc-zip-track-row ${isAct ? 'is-playing' : ''}">
                      <span class="mc-zip-track-name"><b>${i + 1}.</b> ${esc(t.title)}${t.artist ? ` <small>— ${esc(t.artist)}</small>` : ''}</span>
                      <button type="button" class="mc-tool-btn" data-zip-theme-play="${esc(t.id)}">${isAct ? '🔊 播放中' : '▶ 播放'}</button>
                    </div>`;
                  }).join('') : '<small>暂无主题曲</small>'}</div>
                </div>
                <div class="mc-zip-pool-col">
                  <strong>🎧 BP 专用曲池（${importedPools.bpCount} 首 · BP 期间自动轮播切歌）</strong>
                  <div class="mc-zip-track-list">${importedPools.bpTracks.length ? importedPools.bpTracks.map((t, i) => {
                    const isAct = activeBpTrack?.id === t.id;
                    return `<div class="mc-zip-track-row ${isAct ? 'is-playing' : ''}">
                      <span class="mc-zip-track-name"><b>${i + 1}.</b> ${esc(t.title)}${t.artist ? ` <small>— ${esc(t.artist)}</small>` : ''}</span>
                      <button type="button" class="mc-tool-btn" data-zip-bp-play="${esc(t.id)}">${isAct ? '🔊 播放中' : '▶ 播放'}</button>
                    </div>`;
                  }).join('') : '<small>暂无 BP 专用曲</small>'}</div>
                </div>
              </div>
            ` : `<p data-audio-zip-summary><small>尚未导入批量音乐；未导入时默认使用下方内置合成器或单曲绑定音频。</small></p>`}
          </div>
          <div class="mc-hub-card">
            <h3>🎧 BP 背景音乐曲池（10 首 BP 专用曲 · 单场系列赛每局不重复）</h3>
            <div class="mc-anthem-grid">${BP_BGM_TRACKS.map((t, idx) => {
              const checked = enabledBpSet.has(t.id);
              const playing = activeBpTrack?.id === t.id;
              const uploaded = getUploadedBpTrackFileName(t.id);
              return `<div class="mc-anthem-item ${playing ? 'is-playing' : ''}">
                <label class="mc-anthem-check"><input type="checkbox" data-bp-bgm-toggle="${t.id}" ${checked ? 'checked' : ''}><span><b>#${idx + 1}</b> ${esc(t.title)}</span></label>
                <small class="mc-anthem-artist">${esc(t.source)}${uploaded ? ` · 已选: ${esc(uploaded)}` : ` · ${esc(t.file)}`}</small>
                <div class="mc-anthem-item-actions">
                  <button type="button" class="mc-tool-btn" data-bp-bgm-play="${t.id}">${playing ? '🔊 播放中' : '▶ 试听'}</button>
                  <label class="mc-tool-btn" style="cursor:pointer;">📂 选 MP3<input type="file" accept="audio/*" data-bp-bgm-file="${t.id}" style="display:none;"></label>
                </div>
              </div>`;
            }).join('')}</div>
          </div>
          <div class="mc-hub-card">
            <h3>🎶 日历比赛日主题曲（16 首英雄联盟主题曲随机播放）</h3>
            <div class="mc-hub-actions" style="margin-bottom:10px;">
              <label class="mc-switch-inline"><input type="checkbox" data-setting="matchDayAnthemEnabled" ${bool(matchDayAnthemOn)}> 日历切换至比赛日时随机播放已勾选主题曲（进入 BP 时自动切回 BP 音乐）</label>
              <button type="button" class="mc-tool-btn" data-anthem-preset="all">全选 16 首主题曲</button>
              <button type="button" class="mc-tool-btn" data-anthem-preset="classic">经典 S2–S9</button>
              <button type="button" class="mc-tool-btn" data-anthem-preset="modern">近年 S10–S16 / 衍生</button>
              <button type="button" class="mc-tool-btn is-pick-ready" data-anthem-random>🔀 随机试听</button>
              <button type="button" class="mc-tool-btn" data-anthem-stop>⏹ 停止</button>
            </div>
            <div class="mc-anthem-grid">${WORLDS_ANTHEMS.map((a) => {
              const checked = enabledAnthemSet.has(a.id);
              const playing = activeAnthem?.id === a.id;
              const uploaded = getUploadedAnthemFileName(a.id);
              return `<div class="mc-anthem-item ${playing ? 'is-playing' : ''}">
                <label class="mc-anthem-check"><input type="checkbox" data-anthem-toggle="${a.id}" ${checked ? 'checked' : ''}><span><b>${a.id} (${a.year})</b> 《${esc(a.title)}》</span></label>
                <small class="mc-anthem-artist">${esc(a.artist)}${uploaded ? ` · 已选: ${esc(uploaded)}` : ` · ${esc(a.file)}`}</small>
                <div class="mc-anthem-item-actions">
                  <button type="button" class="mc-tool-btn" data-anthem-play="${a.id}">${playing ? '🔊 播放中' : '▶ 试听'}</button>
                  <label class="mc-tool-btn" style="cursor:pointer;">📂 选 MP3<input type="file" accept="audio/*" data-anthem-file="${a.id}" style="display:none;"></label>
                </div>
              </div>`;
            }).join('')}</div>
          </div>
          <div class="mc-hub-card">
            <h3>🎙️ 观战节奏与酒馆叙事视角</h3>
            <div class="mc-hub-actions">
              <label>导出视角<select class="mc-select" data-setting="povSide"><option value="ALL" ${!saved.povConfig.enabled ? 'selected' : ''}>赛事解说（全知）</option><option value="BLUE" ${saved.povConfig.enabled ? chosen(saved.povConfig.side, 'BLUE') : ''}>蓝方选手</option><option value="RED" ${saved.povConfig.enabled ? chosen(saved.povConfig.side, 'RED') : ''}>红方选手</option></select></label>
              <label>主角分路<select class="mc-select" data-setting="povRole">${ROLES.map((r) => `<option value="${r}" ${chosen(saved.povConfig.role, r)}>${ROLE_LABELS_CN[r]}</option>`).join('')}</select></label>
              <label>AI 对弈节奏<select class="mc-select" data-setting="pace"><option value="0" ${chosen(saved.pace, 0)}>单步手动推进</option><option value="500" ${chosen(saved.pace, 500)}>极速 0.5 s</option><option value="1200" ${chosen(saved.pace, 1200)}>标准 1.2 s</option><option value="2500" ${chosen(saved.pace, 2500)}>沉浸 2.5 s</option></select></label>
              <label class="mc-switch-inline"><input type="checkbox" data-setting="revealReasoning" ${bool(saved.revealReasoning)}> 双 AI 实时显示教练暗线</label>
            </div>
          </div>
        </div>
      </div>

      <div class="mc-cal-panel" data-settings-panel="career" ${active === 'career' ? '' : 'hidden'}>
        <div class="mc-cal-stack">${protagonistCard}</div>
      </div>

      <div class="mc-cal-panel" data-settings-panel="api" ${active === 'api' ? '' : 'hidden'}>
        <div class="mc-cal-stack">
          ${renderThinkingCard({ showQuickApiBar: false })}
          <div class="mc-hub-card">
            <h3>🔌 线上大模型 API 通道</h3>
            <label class="mc-switch-inline"><input type="checkbox" data-setting="enableChannelB" ${bool(saved.enableChannelB)}> 启用独立 API 通道 B（双 AI 各自独立模型时开启，否则复用通道 A）</label>
            <p><small id="mc-api-key-help">勾选后，下次打开同一浏览器的此站点会恢复 Key。浏览器中的副本未加密，同站点脚本可读取；共用设备请勿启用。仅支持 HTTPS 或本机回环地址。取消勾选只移除保存的副本；「清除 Key」也会清空输入框。</small></p>
          </div>
          <div class="mc-hub-grid">${channel('A')}${saved.enableChannelB ? channel('B') : ''}</div>
        </div>
      </div>

      <div class="mc-hub-launch"><p data-launch-issues role="status">${esc(errors.join(' '))}</p><button class="mc-lock-btn is-gold-cta" data-hub-launch ${errors.length && !activeMatch ? 'disabled' : ''}>${activeMatch ? '▶ 返回当前对局' : '⚔️ 启动 BP 模拟器'}</button></div>
      ${this.champPicker.renderModal({ stagePool, champions: champsDict })}
    </section>`;
  }

  bind(root, { saved, stage, stagePool = null, timeline = [], schedule = null, presets, allPresets, champions, bridgeAvailable, seatDateIssues, refresh, persist, persistPreferences = persist, persistLinked = persist, notify, updateSummary, setTeam, customize, launch, resume = null, activeMatch = false, resetCalendarProgress, seriesInProgress = false }) {
    const seasonPresets = Array.isArray(allPresets) && allPresets.length ? allPresets : presets;
    const champsDict = champions || stagePool?.byId || {};
    const warnings = root.querySelector('[data-launch-issues]');
    const launchButton = root.querySelector('[data-hub-launch]');
    const resetCalendarButton = root.querySelector('[data-reset-calendar-progress]');
    if (resetCalendarButton && resetCalendarProgress) resetCalendarButton.onclick = () => {
      const confirmMessage = '确定还原所有赛季的日历比赛进程？\n\n已登记赛果、抽签、晋级和排名改写将清除；当前生涯会退出，未完成的日历对局会关闭。\n当前日期、战队与主角配置及其他设置会保留。此操作不能撤销。';
      if (globalThis.confirm?.(confirmMessage) === true) resetCalendarProgress();
    };
    const switchSubTab = (next) => {
      if (!['match', 'display', 'career', 'api'].includes(next) || this.subTab === next) return;
      this.subTab = next;
      root.querySelectorAll('[data-settings-subtab]').forEach((b) => {
        const isAct = b.dataset.settingsSubtab === next;
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-selected', String(isAct));
      });
      root.querySelectorAll('[data-settings-panel]').forEach((panel) => {
        panel.hidden = panel.dataset.settingsPanel !== next;
      });
    };
    root.querySelectorAll('[data-settings-subtab]').forEach((button) => button.addEventListener('click', () => {
      switchSubTab(button.dataset.settingsSubtab);
    }));
    for (const button of root.querySelectorAll('[data-goto-api-subtab]')) button.onclick = () => switchSubTab('api');
    for (const button of root.querySelectorAll('[data-thinking-mode]')) button.onclick = () => {
      const mode = button.dataset.thinkingMode === 'strategic' ? 'strategic' : 'fast';
      if ((saved.thinkingMode || 'fast') === mode) return;
      saved.thinkingMode = mode;
      persistPreferences?.();
      notify?.(mode === 'strategic'
        ? '已切换为「♟️ 战略审视」：启用略长世界书（≤1800字）与 90 秒宽裕思考时限。'
        : '已切换为「⚡ 快速思考」：启用轻量化世界书（≤220字）与 50 秒防断连限时。');
      if (refresh) refresh();
      else {
        for (const opt of root.querySelectorAll('[data-thinking-mode]')) {
          const isAct = opt.dataset.thinkingMode === mode;
          opt.classList?.toggle?.('is-active', isAct);
          opt.setAttribute?.('aria-pressed', String(isAct));
        }
      }
    };
    root.querySelectorAll('[data-sound-preview]').forEach((button) => button.addEventListener('click', () => {
      const kind = button.dataset.soundPreview;
      if (kind === 'ban') playBanSound({ force: true });
      else if (kind === 'pick') playPickSound({ force: true });
      else if (kind === 'bgm') {
        if (isBpBgmPlaying()) {
          stopBpBgm();
          button.textContent = '🎵 试听 BP 音乐';
        } else {
          startBpBgm({ force: true });
          button.textContent = '⏹ 停止试听 BP 音乐';
        }
        refresh?.();
      }
    }));
    const clearAudioZip = root.querySelector('[data-audio-zip-clear]');
    const cancelAudioImportBtn = root.querySelector('[data-audio-import-cancel]');
    const progressWrap = root.querySelector('[data-audio-import-progress-wrap]');
    const progressBar = root.querySelector('[data-audio-import-progress-bar]');
    const progressText = root.querySelector('[data-audio-import-progress-text]');
    const progressPct = root.querySelector('[data-audio-import-progress-pct]');
    const renderAudioImportProgress = ({ visible = false, percent = 0, text = '', state = 'running' } = {}) => {
      const clamped = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
      this.audioImportProgress = visible ? { visible: true, percent: clamped, text, state } : null;
      if (progressWrap) {
        progressWrap.hidden = !visible;
        progressWrap.classList?.toggle?.('is-running', state === 'running');
        progressWrap.classList?.toggle?.('is-done', state === 'done');
        progressWrap.classList?.toggle?.('is-cancelled', state === 'cancelled');
        progressWrap.classList?.toggle?.('is-error', state === 'error');
      }
      if (progressBar) {
        progressBar.value = clamped;
        progressBar.setAttribute?.('value', String(clamped));
        progressBar.setAttribute?.('aria-valuenow', String(clamped));
      }
      if (progressText) progressText.textContent = text;
      if (progressPct) progressPct.textContent = `${clamped}%`;
    };
    const updateImportControls = () => {
      const busy = Boolean(this.audioImportTask);
      if (clearAudioZip) {
        clearAudioZip.disabled = !busy && !getImportedAudioPools().totalCount;
        clearAudioZip.textContent = busy ? '取消导入并清空曲库' : '🗑️ 清空导入曲库';
      }
      if (cancelAudioImportBtn) {
        cancelAudioImportBtn.hidden = !busy;
        cancelAudioImportBtn.disabled = !busy;
      }
    };
    const beginAudioImport = async (startMessage, failPrefix, load) => {
      if (this.audioImportAbort) {
        this.audioImportAbort.abort(new DOMException('已启动新的音频导入任务。', 'AbortError'));
      }
      const controller = new AbortController();
      this.audioImportAbort = controller;
      const task = this.audioImportTask = Symbol();
      updateImportControls();
      renderAudioImportProgress({ visible: true, percent: 0, text: startMessage, state: 'running' });
      notify?.(startMessage);
      let aborted = false;
      try {
        const res = await load({
          signal: controller.signal,
          onProgress: (info) => {
            if (this.audioImportTask !== task || controller.signal.aborted) return;
            renderAudioImportProgress({
              visible: true,
              percent: info?.percent ?? 0,
              text: formatAudioImportProgress(info),
              state: 'running',
            });
          },
        });
        if (this.audioImportTask !== task) return;
        if (res?.aborted || controller.signal.aborted) {
          aborted = true;
          renderAudioImportProgress({
            visible: true,
            percent: 0,
            text: '已取消导入，原有曲库保持不变。',
            state: 'cancelled',
          });
          notify?.('已取消导入，原有曲库保持不变。');
        } else {
          const skippedText = res.skippedCount ? `，跳过 ${res.skippedCount} 个不支持或非音频文件` : '';
          const duplicateText = res.duplicateCount ? `，跳过 ${res.duplicateCount} 首重复曲目` : '';
          const noChange = res.addedCount === 0 ? '（曲库未改动）' : '';
          renderAudioImportProgress({
            visible: true,
            percent: 100,
            text: `导入完成（100%）· 新增 ${res.addedCount} · 跳过重复 ${res.duplicateCount} · 忽略非音频 ${res.skippedCount}`,
            state: 'done',
          });
          notify?.(`已导入：新增 ${res.addedCount} 首${duplicateText}${skippedText}。当前共 ${res.themeCount} 首主题曲 + ${res.bpCount} 首 BP 音乐${noChange}。`);
        }
      } catch (err) {
        aborted = err?.name === 'AbortError' || controller.signal.aborted;
        if (this.audioImportTask !== task) return;
        if (aborted) {
          renderAudioImportProgress({
            visible: true,
            percent: 0,
            text: '已取消导入，原有曲库保持不变。',
            state: 'cancelled',
          });
          notify?.('已取消导入，原有曲库保持不变。');
        } else {
          const errText = `${failPrefix}失败：${err?.message || '未知错误'}。原曲库未改动。`;
          renderAudioImportProgress({ visible: true, percent: 0, text: errText, state: 'error' });
          notify?.(errText);
        }
      } finally {
        if (this.audioImportTask === task) {
          this.audioImportTask = null;
          if (this.audioImportAbort === controller) this.audioImportAbort = null;
          updateImportControls();
          if (!aborted) refresh?.();
        }
      }
    };
    const audioAppendChecked = () => root.querySelector('[data-audio-append]')?.checked !== false;
    root.querySelector('[data-audio-folder-input]')?.addEventListener('change', async (e) => {
      const input = e.target;
      const files = Array.from(input?.files || []);
      if (!files.length) return;
      input.value = '';
      await beginAudioImport(
        `正在读取所选音乐文件夹（${files.length} 个文件，不上传、不解压）…`,
        '导入音乐文件夹',
        ({ signal, onProgress }) => importAudioFiles(files, { append: audioAppendChecked(), signal, onProgress }),
      );
    });
    root.querySelector('[data-audio-files-input]')?.addEventListener('change', async (e) => {
      const input = e.target;
      const files = Array.from(input?.files || []);
      if (!files.length) return;
      input.value = '';
      await beginAudioImport(
        `正在读取所选音频文件（${files.length} 个）…`,
        '导入音频文件',
        ({ signal, onProgress }) => importAudioFiles(files, { append: audioAppendChecked(), signal, onProgress }),
      );
    });
    root.querySelector('[data-audio-zip-input]')?.addEventListener('change', async (e) => {
      const input = e.target;
      const file = input?.files?.[0];
      if (!file) return;
      input.value = '';
      const append = audioAppendChecked();
      await beginAudioImport(
        `正在解压并验证音乐压缩包：${file.name}…`,
        '导入压缩包',
        ({ signal, onProgress }) => importAudioZipArchive(file, { archiveName: file.name, append, signal, onProgress }),
      );
    });
    cancelAudioImportBtn?.addEventListener('click', () => {
      if (!this.audioImportTask && !this.audioImportAbort) return;
      const controller = this.audioImportAbort;
      this.audioImportTask = null;
      this.audioImportAbort = null;
      controller?.abort(new DOMException('用户取消音频导入。', 'AbortError'));
      updateImportControls();
      renderAudioImportProgress({
        visible: true,
        percent: 0,
        text: '已取消导入，原有曲库保持不变。',
        state: 'cancelled',
      });
      notify?.('已取消导入，原有曲库保持不变。');
    });
    clearAudioZip?.addEventListener('click', () => {
      const controller = this.audioImportAbort;
      this.audioImportTask = null;
      this.audioImportAbort = null;
      controller?.abort(new DOMException('用户清空曲库并取消音频导入。', 'AbortError'));
      clearImportedAudioPools();
      renderAudioImportProgress({ visible: false });
      notify?.('已取消待处理的导入并清空批量导入曲库。');
      updateImportControls();
      refresh?.();
    });
    root.querySelector('[data-audio-next-track]')?.addEventListener('click', () => {
      if (isAnthemPlaying()) {
        const next = playNextAnthemTrack({ enabledIds: saved.enabledAnthems, customUrls: saved.customAnthemUrls, force: true });
        if (next) notify?.(`尝试切换主题曲：${next.title}${next.artist ? ` — ${next.artist}` : ''}`);
      } else {
        const next = playNextBpBgmTrack({ enabledIds: saved.enabledBpBgmIds, force: true });
        if (next) notify?.(`尝试切换 BP 音乐：${next.title}${next.artist ? ` — ${next.artist}` : ''}`);
      }
      refresh?.();
    });
    root.querySelector('[data-audio-stop-all]')?.addEventListener('click', () => {
      stopBpBgm();
      stopAnthem();
      refresh?.();
    });
    for (const btn of root.querySelectorAll('[data-zip-theme-play]')) btn.onclick = () => {
      const track = playImportedThemeTrack(btn.dataset.zipThemePlay, { force: true });
      if (track) {
        notify?.(`已选择主题曲：${track.title}${track.artist ? ` — ${track.artist}` : ''}`);
        refresh?.();
      }
    };
    for (const btn of root.querySelectorAll('[data-zip-bp-play]')) btn.onclick = () => {
      const track = getImportedAudioPools().bpTracks.find((t) => t.id === btn.dataset.zipBpPlay);
      if (track) {
        startBpBgm({ track, force: true });
        notify?.(`已选择 BP 专用曲：${track.title}${track.artist ? ` — ${track.artist}` : ''}`);
        refresh?.();
      }
    };
    for (const box of root.querySelectorAll('[data-bp-bgm-toggle]')) box.onchange = () => {
      const id = box.dataset.bpBgmToggle;
      const next = new Set(Array.isArray(saved.enabledBpBgmIds) && saved.enabledBpBgmIds.length ? saved.enabledBpBgmIds : DEFAULT_ENABLED_BP_BGM);
      if (box.checked) next.add(id);
      else if (next.size > 1) next.delete(id);
      else { box.checked = true; notify?.('至少保留 1 首 BP 背景音乐。'); return; }
      saved.enabledBpBgmIds = BP_BGM_TRACKS.map((t) => t.id).filter((k) => next.has(k));
      persistPreferences();
    };
    for (const btn of root.querySelectorAll('[data-bp-bgm-play]')) btn.onclick = () => {
      const id = btn.dataset.bpBgmPlay;
      const track = BP_BGM_TRACKS.find((t) => t.id === id);
      if (track) {
        startBpBgm({ track, force: true });
        notify?.(`正在试听 BP 音乐：${track.title}（${track.source}）`);
        refresh();
      }
    };
    for (const input of root.querySelectorAll('[data-bp-bgm-file]')) input.onchange = () => {
      const file = input.files?.[0];
      const id = input.dataset.bpBgmFile;
      if (!file || !id) return;
      const name = setUploadedBpTrackFile(id, file);
      if (name) {
        notify?.(`已为 BP 曲目 ${id} 绑定本地音频：${name}`);
        refresh();
      }
    };
    for (const box of root.querySelectorAll('[data-anthem-toggle]')) box.onchange = () => {
      const id = box.dataset.anthemToggle;
      const next = new Set(Array.isArray(saved.enabledAnthems) ? saved.enabledAnthems : DEFAULT_ENABLED_ANTHEMS);
      if (box.checked) next.add(id);
      else next.delete(id);
      saved.enabledAnthems = WORLDS_ANTHEMS.map((a) => a.id).filter((k) => next.has(k));
      persistPreferences();
    };
    for (const btn of root.querySelectorAll('[data-anthem-preset]')) btn.onclick = () => {
      const kind = btn.dataset.anthemPreset;
      saved.enabledAnthems = kind === 'classic'
        ? ['S2', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9']
        : kind === 'modern'
          ? ['S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'NUMB', 'HYBRID']
          : [...DEFAULT_ENABLED_ANTHEMS];
      persistPreferences();
      refresh();
    };
    for (const btn of root.querySelectorAll('[data-anthem-play]')) btn.onclick = () => {
      const a = playAnthemById(btn.dataset.anthemPlay, { customUrls: saved.customAnthemUrls, force: true });
      if (a) { notify?.(`正在试听 ${a.id} 主题曲《${a.title}》`); refresh(); }
    };
    root.querySelector('[data-anthem-random]')?.addEventListener('click', () => {
      const a = playRandomMatchDayAnthem({ enabledIds: saved.enabledAnthems, customUrls: saved.customAnthemUrls, force: true });
      if (a) { notify?.(`随机试听：${a.id}《${a.title}》— ${a.artist}`); refresh(); }
      else notify?.('请先至少勾选一首英雄联盟主题曲。');
    });
    root.querySelector('[data-anthem-stop]')?.addEventListener('click', () => {
      stopAnthem();
      refresh();
    });
    for (const input of root.querySelectorAll('[data-anthem-file]')) input.onchange = () => {
      const file = input.files?.[0];
      const id = input.dataset.anthemFile;
      if (!file || !id) return;
      const name = setUploadedAnthemFile(id, file);
      if (name) {
        notify?.(`已为 ${id} 主题曲绑定本地音频：${name}`);
        refresh();
      }
    };
    const validate = () => {
      const issues = launchIssues(saved, stage, presets, bridgeAvailable, seatDateIssues);
      launchButton.disabled = Boolean(issues.length) && !(activeMatch && resume);
      warnings.textContent = issues.join(' ');
      return !issues.length;
    };
    for (const picker of root.querySelectorAll('[data-seat]')) picker.onchange = () => {
      if (seriesInProgress) return;
      const profile = presets.find((p) => p.preset_id === picker.value);
      if (profile) setTeam(picker.dataset.seat, saved.teamOverrides[profile.preset_id] ?? profile);
    };
    for (const button of root.querySelectorAll('[data-customize]')) button.onclick = () => {
      if (seriesInProgress) return;
      customize(button.dataset.customize);
    };
    for (const input of root.querySelectorAll('[data-controller]')) input.onchange = () => {
      if (seriesInProgress) return;
      saved.controllers[input.dataset.controller] = input.value;
      persistPreferences(); updateSummary(); validate();
    };
    for (const button of root.querySelectorAll('[data-match-mode]')) button.onclick = () => {
      if (seriesInProgress) return;
      const mode = button.dataset.matchMode;
      const keep = ['BLUE', 'RED'].includes(saved.povConfig.side) ? saved.povConfig.side : 'RED';
      saved.controllers = mode === 'DUEL' ? { BLUE: 'LOCAL_SMART', RED: 'LOCAL_SMART' } : mode === 'MANUAL' ? { BLUE: 'HUMAN', RED: 'HUMAN' } : { BLUE: keep === 'BLUE' ? 'HUMAN' : 'LOCAL_SMART', RED: keep === 'RED' ? 'HUMAN' : 'LOCAL_SMART' };
      saved.povConfig.enabled = mode !== 'DUEL';
      if (mode === 'DUEL') saved.revealReasoning = true;
      persistPreferences(); refresh();
    };
    root.querySelector('[data-swap-seats]')?.addEventListener('click', () => {
      if (seriesInProgress) return;
      const before = {
        blueTeam: saved.blueTeam,
        redTeam: saved.redTeam,
        controllers: { ...saved.controllers },
        povConfig: saved.povConfig ? { ...saved.povConfig } : saved.povConfig,
      };
      [saved.blueTeam, saved.redTeam] = [saved.redTeam, saved.blueTeam];
      [saved.controllers.BLUE, saved.controllers.RED] = [saved.controllers.RED, saved.controllers.BLUE];
      if (saved.povConfig?.enabled && ['BLUE', 'RED'].includes(saved.povConfig.side)) {
        saved.povConfig.side = saved.povConfig.side === 'BLUE' ? 'RED' : 'BLUE';
      }
      const linked = JSON.stringify(before.controllers) !== JSON.stringify(saved.controllers)
        || JSON.stringify(before.povConfig) !== JSON.stringify(saved.povConfig);
      const receipt = (linked ? persistLinked : (persist || persistPreferences))?.();
      if (linked && receipt && !['saved', 'unchanged'].includes(receipt.status)) {
        saved.blueTeam = before.blueTeam;
        saved.redTeam = before.redTeam;
        saved.controllers = before.controllers;
        saved.povConfig = before.povConfig;
        notify?.('换边未保存：另一页面已更改设置，本页未覆盖并已恢复原席位，请刷新后重试。');
      }
      updateSummary?.();
      refresh?.();
    });
    for (const input of root.querySelectorAll('[data-setting]')) input.onchange = () => {
      const key = input.dataset.setting;
      if (key === 'povSide') {
        saved.povConfig.enabled = input.value !== 'ALL';
        if (saved.povConfig.enabled) saved.povConfig.side = input.value;
      } else if (key === 'povRole') saved.povConfig.role = input.value;
      else if (key === 'pace') saved.pace = Number(input.value);
      else if (key === 'seriesFormat') saved.seriesFormat = ['BO1', 'BO3', 'BO5'].includes(input.value) ? input.value : 'BO3';
      else {
        saved[key] = input.checked;
        if (key === 'soundEnabled') setGlobalSoundEnabled(saved.soundEnabled);
      }
      persistPreferences();
      if (key === 'showCrossEraPresets' || key === 'enableChannelB') refresh();
    };
    const ensurePresetState = () => {
      if (!Array.isArray(saved.apiPresets)) saved.apiPresets = [];
      if (!saved.activeApiPresetIds || typeof saved.activeApiPresetIds !== 'object') saved.activeApiPresetIds = { A: '', B: '' };
    };
    const activePresetFor = (id) => {
      const pid = saved.activeApiPresetIds?.[id] || '';
      return pid && Array.isArray(saved.apiPresets) ? saved.apiPresets.find((p) => p.id === pid) || null : null;
    };
    const parseSafeHttpEndpoint = (baseUrl) => {
      try {
        const endpoint = new URL(String(baseUrl || '').trim());
        if (!['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) return null;
        return endpoint;
      } catch { return null; }
    };
    const apiKeyInput = (id) => root.querySelector(`[data-api="${id}.apiKey"]`);
    const keyStatus = (id, message) => {
      this.keyFeedback[id] = message;
      const status = root.querySelector(`[data-api-key-status="${id}"]`);
      const checkbox = root.querySelector(`[data-remember-api-key="${id}"]`);
      if (status) status.textContent = message;
      if (checkbox) checkbox.checked = this.isKeyRemembered(id, saved.apiChannels[id], activePresetFor(id));
    };
    const forgetKeyCopy = (id, baseUrl, presetId, { clear = false, sessionKey = '' } = {}) => {
      // 编辑和取消记住只处理当前来源；显式清除才同时检查同通道同端点的手动副本。
      const result = this.apiKeyStore?.forgetForEndpoint(id, baseUrl, { presetId, includeManual: clear }) ?? 'failed';
      if (presetId && sessionKey) this.apiKeyStore?.setSessionPreset?.(presetId, baseUrl, sessionKey);
      return result;
    };
    const resetApiFeedback = (id) => {
      this.pending.get(id)?.abort();
      this.pending.delete(id);
      delete this.feedback[id];
      delete this.models[id];
      root.querySelector(`[data-api-feedback="${id}"]`)?.replaceChildren();
      root.querySelector(`#mc-model-options-${id}`)?.replaceChildren();
      for (const control of root.querySelectorAll(`[data-api-action^="${id}."]`)) control.disabled = false;
    };
    for (const input of root.querySelectorAll('[data-api]')) {
      const [id, field] = input.dataset.api.split('.');
      const channel = saved.apiChannels[id];
      if (field === 'apiKey') input.value = channel.apiKey;
      input.oninput = () => {
        const value = field === 'temperature' ? Math.max(0, Math.min(2, Number(input.value) || 0)) : input.value.trim();
        if (channel[field] === value) return;
        const oldEndpoint = field === 'baseUrl' ? apiKeyEndpoint(channel.baseUrl) : null;
        const activePreset = activePresetFor(id);
        const presetId = apiPresetKeyId(activePreset, channel.baseUrl);
        const wasRemembered = this.isKeyRemembered(id, channel, activePreset);
        if (field !== 'temperature') resetApiFeedback(id);
        channel[field] = value;
        if (field === 'baseUrl' && (!oldEndpoint || oldEndpoint !== apiKeyEndpoint(value))) {
          channel.apiKey = '';
          const input = apiKeyInput(id);
          if (input) input.value = '';
          const failed = !presetId && wasRemembered && forgetKeyCopy(id, oldEndpoint, '') === 'failed';
          keyStatus(id, failed
            ? '当前 Key 已清空，但浏览器未能删除旧地址的保存记录。'
            : 'API 地址已变更，旧 Key 不会发往新地址。请重新填写。');
        } else if (field === 'apiKey' && (presetId || wasRemembered)) {
          const result = forgetKeyCopy(id, channel.baseUrl, presetId, { sessionKey: value });
          if (result === 'failed') keyStatus(id, '未能移除旧保存记录。新 Key 只在当前页面有效。');
          else if (result === 'removed') keyStatus(id, '旧 Key 已从浏览器移除。要保存新 Key，请重新勾选。');
          else if (wasRemembered) keyStatus(id, '未找到匹配的浏览器副本。要保存新 Key，请重新勾选。');
        }
        if (field !== 'apiKey') persistPreferences();
        validate();
      };
    }
    for (const checkbox of root.querySelectorAll('[data-remember-api-key]')) checkbox.onchange = () => {
      const id = checkbox.dataset.rememberApiKey;
      const channel = saved.apiChannels[id];
      const presetId = apiPresetKeyId(activePresetFor(id), channel.baseUrl);
      if (!checkbox.checked) {
        const result = forgetKeyCopy(id, channel.baseUrl, presetId, { sessionKey: channel.apiKey });
        keyStatus(id, result === 'failed' ? '未能移除浏览器副本，请检查浏览器存储权限。'
          : result === 'removed' ? '已移除浏览器副本，当前页面仍可使用。' : '未找到匹配的浏览器副本，当前页面仍可使用。');
      } else if (!channel.apiKey) {
        keyStatus(id, '请先填写 API Key。');
      } else if (!apiKeyEndpoint(channel.baseUrl)) {
        keyStatus(id, '要记住 Key，请使用 HTTPS 或本机回环地址，去掉地址里的凭据、参数及锚点。');
      } else if (presetId
        ? this.apiKeyStore?.rememberPreset?.(presetId, channel.baseUrl, channel.apiKey)
        : this.apiKeyStore?.remember(id, channel.baseUrl, channel.apiKey)) {
        keyStatus(id, '此浏览器已记住。下次打开同一站点可恢复。');
      } else {
        keyStatus(id, '浏览器未能保存 Key；当前页面仍可使用。');
      }
    };
    for (const button of root.querySelectorAll('[data-clear-api-key]')) button.onclick = () => {
      const id = button.dataset.clearApiKey;
      const channel = saved.apiChannels[id];
      const presetId = apiPresetKeyId(activePresetFor(id), channel.baseUrl);
      resetApiFeedback(id);
      channel.apiKey = '';
      const input = apiKeyInput(id);
      if (input) input.value = '';
      const result = forgetKeyCopy(id, channel.baseUrl, presetId, { clear: true });
      keyStatus(id, result === 'failed' ? '已清空输入，但未能删除全部匹配的浏览器副本。'
        : result === 'removed' ? '已清除当前 Key 和匹配的浏览器副本。' : '已清空输入，未找到匹配的浏览器副本。');
      validate();
    };
    for (const select of root.querySelectorAll('[data-api-preset-select]')) select.onchange = () => {
      const id = select.dataset.apiPresetSelect;
      if (id !== 'A' && id !== 'B') return;
      ensurePresetState();
      const targetId = String(select.value || '').trim();
      if (!targetId) {
        if (!saved.activeApiPresetIds[id]) return;
        resetApiFeedback(id);
        saved.activeApiPresetIds[id] = '';
        const ch = saved.apiChannels[id];
        ch.apiKey = this.apiKeyStore?.load(id, ch.baseUrl) || '';
        delete this.keyFeedback[id];
        persistPreferences?.();
        validate();
        refresh?.();
        return;
      }
      const preset = saved.apiPresets.find((p) => p.id === targetId);
      if (!preset) return;
      resetApiFeedback(id);
      saved.activeApiPresetIds[id] = preset.id;
      const ch = saved.apiChannels[id];
      ch.baseUrl = preset.baseUrl;
      ch.model = preset.model;
      ch.temperature = Number.isFinite(Number(preset.temperature)) ? Number(preset.temperature) : 0.6;
      const restoredKey = this.apiKeyStore?.loadPreset?.(preset.id, preset.baseUrl) || '';
      ch.apiKey = restoredKey;
      if (restoredKey && this.apiKeyStore?.isPresetRemembered?.(preset.id, preset.baseUrl, restoredKey)) {
        this.keyFeedback[id] = `已切换至预设「${preset.name}」并恢复浏览器记住的 Key。`;
      } else {
        this.keyFeedback[id] = restoredKey ? `已切换至预设「${preset.name}」（当前页面会话 Key）。` : `已切换至预设「${preset.name}」（未保存 Key，请按需填写）。`;
      }
      persistPreferences?.();
      updateSummary?.();
      validate();
      notify?.(`通道 ${id} 已切换至 API 预设「${preset.name}」（${preset.model}）。`);
      refresh?.();
    };
    for (const button of root.querySelectorAll('[data-api-preset-save]')) button.onclick = () => {
      const id = button.dataset.apiPresetSave;
      if (id !== 'A' && id !== 'B') return;
      ensurePresetState();
      const ch = saved.apiChannels[id];
      const parsed = parseSafeHttpEndpoint(ch.baseUrl);
      if (!parsed) {
        notify?.('保存预设前请先填写不含内嵌凭据的合法 HTTP(S) Base URL。');
        return;
      }
      if (saved.apiPresets.length >= 24) {
        notify?.('最多可保存 24 套 API 预设，请先删除不再使用的旧预设。');
        return;
      }
      const nameInput = root.querySelector(`[data-api-preset-name="${id}"]`);
      const rawName = String(nameInput?.value || '').trim();
      const model = String(ch.model || 'gpt-4o-mini').trim() || 'gpt-4o-mini';
      const name = (rawName || `${model} · ${parsed.host}`).slice(0, 48);
      const presetId = `ap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const baseUrl = ch.baseUrl.trim();
      const temperature = Math.max(0, Math.min(2, Number(ch.temperature ?? 0.6)));
      const wantRemember = Boolean(root.querySelector(`[data-remember-api-key="${id}"]`)?.checked || this.isKeyRemembered(id, ch, activePresetFor(id)));
      const previousActivePresetId = saved.activeApiPresetIds[id];
      saved.apiPresets.push({ id: presetId, name, baseUrl, model, temperature });
      saved.activeApiPresetIds[id] = presetId;
      const receipt = persistPreferences?.();
      const preferenceStatus = receipt?.preferences ?? receipt?.status;
      if (receipt && preferenceStatus && !['saved', 'unchanged'].includes(preferenceStatus)) {
        const index = saved.apiPresets.findIndex((preset) => preset.id === presetId);
        if (index >= 0) saved.apiPresets.splice(index, 1);
        if (previousActivePresetId === undefined) delete saved.activeApiPresetIds[id];
        else saved.activeApiPresetIds[id] = previousActivePresetId;
        notify?.('API 预设未保存：另一页面已更改设置，本页未覆盖；可刷新后重试。');
        refresh?.();
        return;
      }
      let keyWarning = '';
      if (ch.apiKey) {
        this.apiKeyStore?.setSessionPreset?.(presetId, baseUrl, ch.apiKey);
        if (wantRemember && !this.apiKeyStore?.rememberPreset?.(presetId, baseUrl, ch.apiKey)) {
          keyWarning = '浏览器未能记住 Key。';
        }
      }
      notify?.(`已保存 API 预设「${name}」，可在主设置或通道栏随时切换。${keyWarning}`);
      refresh?.();
    };
    for (const button of root.querySelectorAll('[data-api-preset-update]')) button.onclick = () => {
      const id = button.dataset.apiPresetUpdate;
      if (id !== 'A' && id !== 'B') return;
      ensurePresetState();
      const preset = activePresetFor(id);
      if (!preset) return;
      const ch = saved.apiChannels[id];
      const parsed = parseSafeHttpEndpoint(ch.baseUrl);
      if (!parsed) {
        notify?.('更新预设前请先填写不含内嵌凭据的合法 HTTP(S) Base URL。');
        return;
      }
      const nameInput = root.querySelector(`[data-api-preset-name="${id}"]`);
      const rawName = String(nameInput?.value || '').trim();
      const wantRemember = Boolean(root.querySelector(`[data-remember-api-key="${id}"]`)?.checked || this.isKeyRemembered(id, ch, preset));
      const previous = { name: preset.name, baseUrl: preset.baseUrl, model: preset.model, temperature: preset.temperature };
      const previousUrl = preset.baseUrl;
      preset.name = (rawName || preset.name).slice(0, 48);
      preset.baseUrl = ch.baseUrl.trim();
      preset.model = String(ch.model || 'gpt-4o-mini').trim() || 'gpt-4o-mini';
      preset.temperature = Math.max(0, Math.min(2, Number(ch.temperature ?? 0.6)));
      const receipt = persistPreferences?.();
      const preferenceStatus = receipt?.preferences ?? receipt?.status;
      if (receipt && preferenceStatus && !['saved', 'unchanged'].includes(preferenceStatus)) {
        Object.assign(preset, previous);
        notify?.('API 预设未更新：另一页面已更改设置，本页未覆盖；可刷新后重试。');
        refresh?.();
        return;
      }
      let warning = '';
      if (ch.apiKey && wantRemember && apiKeyEndpoint(preset.baseUrl)) {
        if (!this.apiKeyStore?.rememberPreset?.(preset.id, preset.baseUrl, ch.apiKey)) warning = '浏览器未能保存 Key。';
      } else {
        if (forgetKeyCopy(id, previousUrl, preset.id) === 'failed') warning = '未能移除预设的旧 Key 副本。';
        if (ch.apiKey) this.apiKeyStore?.setSessionPreset?.(preset.id, preset.baseUrl, ch.apiKey);
      }
      notify?.(`已更新 API 预设「${preset.name}」。${warning}`);
      refresh?.();
    };
    for (const button of root.querySelectorAll('[data-api-preset-delete]')) button.onclick = () => {
      const id = button.dataset.apiPresetDelete;
      if (id !== 'A' && id !== 'B') return;
      ensurePresetState();
      const presetId = saved.activeApiPresetIds[id];
      const idx = saved.apiPresets.findIndex((p) => p.id === presetId);
      if (idx < 0) return;
      const previousActive = { ...saved.activeApiPresetIds };
      const [removed] = saved.apiPresets.splice(idx, 1);
      for (const channelId of ['A', 'B']) {
        if (saved.activeApiPresetIds[channelId] === presetId) saved.activeApiPresetIds[channelId] = '';
      }
      const receipt = persistPreferences?.();
      const preferenceStatus = receipt?.preferences ?? receipt?.status;
      if (receipt && preferenceStatus && !['saved', 'unchanged'].includes(preferenceStatus)) {
        saved.apiPresets.splice(idx, 0, removed);
        for (const channelId of ['A', 'B']) {
          if (Object.hasOwn(previousActive, channelId)) saved.activeApiPresetIds[channelId] = previousActive[channelId];
          else delete saved.activeApiPresetIds[channelId];
        }
        notify?.('API 预设未删除：另一页面已更改设置，本页未覆盖；可刷新后重试。');
        refresh?.();
        return;
      }
      for (const channelId of ['A', 'B']) {
        if (previousActive[channelId] !== presetId) continue;
        const channel = saved.apiChannels[channelId];
        if (apiPresetKeyId(removed, channel.baseUrl)) channel.apiKey = this.apiKeyStore?.load(channelId, channel.baseUrl) || '';
        delete this.keyFeedback[channelId];
        resetApiFeedback(channelId);
      }
      const result = forgetKeyCopy(id, removed.baseUrl, presetId);
      notify?.(`已删除 API 预设「${removed.name}」。${result === 'failed' ? '未能移除预设的 Key 副本。' : ''}`);
      refresh?.();
    };
    for (const button of root.querySelectorAll('[data-api-action]')) button.onclick = async () => {
      const [id, action] = button.dataset.apiAction.split('.');
      if (this.pending.has(id)) return;
      const config = { ...saved.apiChannels[id] };
      try {
        const endpoint = new URL(config.baseUrl);
        if (!['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) throw new Error();
      } catch {
        const status = root.querySelector(`[data-api-feedback="${id}"]`);
        if (status) status.textContent = '请填写不含内嵌凭据的 HTTP(S) API 地址。';
        return;
      }
      const req = new AbortController();
      this.pending.set(id, req);
      const showFeedback = (disabled) => {
        const status = root.querySelector(`[data-api-feedback="${id}"]`);
        if (!status) return;
        status.textContent = this.feedback[id] || '';
        for (const control of root.querySelectorAll(`[data-api-action^="${id}."]`)) control.disabled = disabled;
        const list = root.querySelector(`#mc-model-options-${id}`);
        if (list) list.innerHTML = (this.models[id] || []).map((name) => `<option value="${esc(name)}"></option>`).join('');
      };
      this.feedback[id] = '连接中…';
      showFeedback(true);
      try {
        if (action === 'test') {
          const result = await testOnlineConnection(config, { signal: req.signal });
          if (req.signal.aborted) return;
          this.feedback[id] = `对话接口连通正常（模型：${result.model}）。`;
        } else {
          const models = await fetchOnlineModels(config, { signal: req.signal });
          if (req.signal.aborted) return;
          this.feedback[id] = `接口可达；模型列表返回 ${models.length} 项。`;
          this.models[id] = models;
        }
      } catch (err) {
        if (!req.signal.aborted) this.feedback[id] = err.message;
      } finally {
        if (this.pending.get(id) === req) { this.pending.delete(id); showFeedback(false); }
      }
    };
    root.querySelector('[data-open-champ-picker="PROTAGONIST"]')?.addEventListener('click', () => {
      const ign = String(root.querySelector('[data-protagonist="ign"]')?.value ?? '');
      const role = root.querySelector('[data-protagonist="role"]')?.value || 'Mid';
      const ovr = Number(root.querySelector('[data-protagonist="ovr"]')?.value) || 85;
      const residency = root.querySelector('[data-protagonist="residency"]')?.value || 'LPL';
      const teamPresetId = root.querySelector('[data-protagonist="team"]')?.value || '';
      const signatures = parseSignatureIds(root.querySelector('[data-protagonist="signatures"]')?.value || '', champsDict);
      const bio = String(root.querySelector('[data-protagonist="bio"]')?.value ?? '');
      this.protagonistDraft = { ign, role, ovr, residency, teamPresetId, signatures, bio };
      this.champPicker.open({
        targetKey: 'PROTAGONIST',
        playerTitle: `选择自定义主角${ign ? ` ${ign}` : ''}（${ROLE_LABELS_CN[role] || role}）招牌英雄池`,
        playerRole: role,
        signatures,
        champions: champsDict,
        onConfirm: (selectedIds) => {
          this.protagonistDraft = { ...this.protagonistDraft, signatures: selectedIds };
        },
      });
      refresh?.();
    });
    this.champPicker.bindModal(root, {
      stagePool,
      champions: champsDict,
      onRender: () => refresh?.(),
    });
    root.querySelector('[data-protagonist-create]')?.addEventListener('click', () => {
      try {
        const ign = String(root.querySelector('[data-protagonist="ign"]')?.value || '').trim();
        const role = root.querySelector('[data-protagonist="role"]')?.value || 'Mid';
        const ovr = Number(root.querySelector('[data-protagonist="ovr"]')?.value) || 85;
        const residency = root.querySelector('[data-protagonist="residency"]')?.value || 'LPL';
        const teamPresetId = root.querySelector('[data-protagonist="team"]')?.value || '';
        const signatures = parseSignatureIds(root.querySelector('[data-protagonist="signatures"]')?.value || '', champsDict);
        const bio = String(root.querySelector('[data-protagonist="bio"]')?.value || '').trim();
        if (champions) {
          const unknown = signatures.filter((c) => !Object.hasOwn(champions, c));
          if (unknown.length) throw new Error(`未知英雄 ID：${unknown.join('、')}`);
        }
        const res = createCustomProtagonist({
          presets: seasonPresets, saved, stage, timelineStages: timeline, schedule,
          currentDate: saved.currentDate, teamPresetId, ign, role, ovr, residency, signatures, bio,
        });
        this.protagonistDraft = null;
        persist();
        refresh();
        notify?.(`已创建自定义主角并默认开启生涯模式：${res.summary}（时间轴单向前进，${saved.currentDate} 前真实历史积分与赛果已锁定）${res.warning}`);
      } catch (err) {
        notify?.(err.message);
      }
    });
    root.querySelector('[data-career-exit]')?.addEventListener('click', () => {
      saved.careerMode = null;
      persist();
      refresh();
      notify?.('已退出生涯模式，时间轴已恢复自由浏览。');
    });
    root.querySelector('[data-protagonist-clear]')?.addEventListener('click', () => {
      const res = removeCustomProtagonist({ saved, presets: seasonPresets });
      if (res.removed) {
        persist();
        refresh();
        notify?.(`已移除自定义主角（含首发/替补与已入座阵容）。${res.warning}`);
      }
    });
    launchButton.onclick = () => {
      if (activeMatch && resume) { resume(); return; }
      if (validate()) launch();
    };
  }
}
