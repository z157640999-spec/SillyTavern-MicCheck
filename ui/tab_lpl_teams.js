import { ROLES, ROLE_LABELS_CN } from '../engine/bp_board_state.js';
import {
  assertImportRuleValid,
  evaluateImportRule,
  getEffectiveResidency,
  getNearestTransferWindow,
  getTransferWindowForDate,
  normalizeTeamProfile,
  removeCustomProtagonist,
  resolveEffectiveTeam,
  swapBenchBetweenTeams,
  swapBenchWithStarter,
  swapPlayersBetweenTeams,
  swapStartersWithinTeam,
  syncSeatedTeams,
} from '../engine/roster_manager.js';
import { getSignaturePoolCap } from '../engine/stage_team_profile.js';
import { groupWorldbookPresets } from '../engine/worldbook_presets.js';
import {
  ARCHETYPE_LABELS_CN,
  ChampionPoolPicker,
  getChampionClasses,
  parseSignatureIds,
  renderSignatureAvatarStrip,
  signatureError,
} from './champion_pool_picker.js';
import { bindCommittedSearch, escapeHtml as esc } from './client_util.js';
import {
  buildPlayerDossier,
  getOvrTierMeta,
  renderPlayerRadarSvg,
  renderRoleCrestSvg,
} from './player_profiles_db.js';
import { CastersTab } from './tab_casters.js';
import { TalentMarketTab } from './tab_talent_market.js';
import { renderTeamLogo } from './team_logo.js';

const clone = (value) => structuredClone(value);
const avg = (team) => Math.round(ROLES.reduce((sum, role) => sum + (team.players[role]?.ovr || 0), 0) / ROLES.length);
const teamHasProtagonist = (team) => Boolean(
  team && (
    ROLES.some((r) => team.players?.[r]?.isCustomProtagonist)
    || (team.bench || []).some((p) => p?.isCustomProtagonist)
  ),
);

const RESIDENCY_OPTS = ['LPL', 'LCK', 'EU', 'NA', 'LMS', 'VCS', 'WILDCARD'];

function residencyOptionLabel(reg, teamRegion = 'LPL') {
  const home = teamRegion || 'LPL';
  if (reg === home) return `${reg}·本土`;
  if (home === 'LPL' && reg === 'LMS') return '港澳台·不占外援';
  return `${reg}·外援`;
}

function residencyBadgeInfo(player, teamRegion = 'LPL', currentDate = '') {
  const home = teamRegion || 'LPL';
  const rawRes = String(player?.residency || home).toUpperCase();
  const effRes = getEffectiveResidency(player, home, currentDate);
  const isImport = effRes !== home;
  const label = isImport
    ? `外援·${effRes}`
    : (rawRes === 'LMS' && home === 'LPL'
        ? '港澳台·本土'
        : (rawRes !== home && player?.resident_since ? `已转本土(${effRes})` : `本土·${home}`));
  return { rawRes, effRes, isImport, label };
}

const IDENTITY_HINT = '生涯主角的 ID 和赛区已锁定。如需更换身份，请在设置中管理自定义主角。';

// 大厅同步重绘会替换表单。只在当前战队的弹窗操作期间暂存输入，不跨队、不写存档。
function preserveRosterDraft(root, redraw, { keepProfile = false, committed = [] } = {}) {
  const teamId = () => root.querySelector('[data-team-form]')?.dataset.teamForm;
  const id = teamId();
  const fields = ['[data-team-form] [name]', '[data-new-bench]'];
  if (keepProfile) fields.push('[data-profile-field]');
  const inputs = () => root.querySelectorAll(fields.join(', '));
  const fieldKey = el => el.name || (el.dataset.newBench ? `bench:${el.dataset.newBench}` : `profile:${el.dataset.profileField}`);
  const draft = new Map();
  for (const field of inputs()) {
    const key = fieldKey(field);
    if (!committed.includes(key)) draft.set(key, field.value);
  }
  const folds = [...root.querySelectorAll('details.mc-pro-inline-edit')].map(el => el.open);
  const body = '[data-player-profile-modal] .mc-submodal-body';
  const scrollTop = keepProfile && root.querySelector(body)?.scrollTop;
  redraw();
  if (teamId() !== id) return;
  for (const field of inputs()) {
    const key = fieldKey(field);
    if (draft.has(key)) field.value = draft.get(key);
  }
  root.querySelectorAll('details.mc-pro-inline-edit').forEach((el, i) => { el.open = folds[i]; });
  const panel = keepProfile && root.querySelector(body);
  if (panel && scrollTop) panel.scrollTop = scrollTop;
}

export class TeamsTab {
  subTab = 'teams'; // 'teams' | 'casters' | 'talent'
  castersTab = new CastersTab();
  talentTab = new TalentMarketTab();
  region = 'ALL';
  selected = '';
  editSide = null;
  searchQuery = '';
  showTradePanel = false;
  showTeamConfig = false;
  tradeTeamA = '';
  tradeTeamB = '';
  tradeRole = 'Mid';
  propagateSeason = true;
  swapRoleA = 'Top';
  swapRoleB = 'Mid';
  benchTradeSource = '';
  benchTradeTargetTeam = '';
  benchTradeTargetSlot = 'Mid';
  newBenchDraft = { ign: '', role: 'Mid', ovr: 85, residency: '', signatures: [] };
  profileModal = null; // { kind: 'STARTER', role: 'Top' } | { kind: 'BENCH', index: 0 }
  champPicker = new ChampionPoolPicker();

  openCaster(casterId) {
    this.subTab = 'casters';
    this.castersTab.selectCaster(casterId);
  }

  openTeamPreset(presetId) {
    this.subTab = 'teams';
    this.editSide = null;
    this.region = 'ALL';
    this.searchQuery = '';
    this.selected = presetId || '';
  }

  #matchesTeamSearch(preset, profile) {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return true;
    if (String(profile.team_tag || '').toLowerCase().includes(q)) return true;
    if (String(profile.team_name || '').toLowerCase().includes(q)) return true;
    if (String(profile.coach_name || '').toLowerCase().includes(q)) return true;
    if (String(preset.lineage || '').toLowerCase().includes(q)) return true;
    for (const r of ROLES) {
      if (String(profile.players?.[r]?.ign || '').toLowerCase().includes(q)) return true;
    }
    for (const b of profile.bench || []) {
      if (String(b?.ign || '').toLowerCase().includes(q)) return true;
    }
    return false;
  }

  renderPlayerProfileModal({ team, stagePool, champions, allPresets, currentDate }) {
    if (!this.profileModal || !team) return '';
    const isBench = this.profileModal.kind === 'BENCH';
    let player = null;
    let role = 'Mid';
    let benchIndex = -1;

    if (isBench) {
      benchIndex = Number(this.profileModal.index);
      player = team.bench?.[benchIndex] || null;
      role = player?.role || 'Mid';
    } else {
      role = ROLES.includes(this.profileModal.role) ? this.profileModal.role : 'Top';
      player = team.players?.[role] || null;
    }
    if (!player) {
      this.profileModal = null;
      return '';
    }

    const champsDict = champions || stagePool?.byId || {};
    const dossier = buildPlayerDossier({
      player,
      role,
      team,
      allPresets,
      champions: champsDict,
      stagePool,
      isBench,
      benchIndex,
    });
    const resInfo = residencyBadgeInfo(player, team.region, currentDate);
    const splashStyle = dossier.primaryChamp?.splash_url
      ? ` style="background-image: linear-gradient(95deg, rgba(4, 12, 24, 0.96) 28%, rgba(6, 18, 36, 0.78) 68%, rgba(4, 12, 24, 0.94) 100%), url('${esc(dossier.primaryChamp.splash_url)}');"`
      : '';

    // 顶部同队成员快速切换栏（五路首发 + 替补席）
    const squadTabs = [
      ...ROLES.map((r) => {
        const p = team.players[r];
        const active = !isBench && role === r;
        return `<button type="button" class="mc-squad-switch-pill ${active ? 'is-active' : ''}" data-profile-switch="STARTER:${r}">
          ${renderRoleCrestSvg(r, 14)}<span>${esc(ROLE_LABELS_CN[r])} · ${esc(p?.ign || r)}</span>
        </button>`;
      }),
      ...(team.bench || []).map((b, idx) => {
        const active = isBench && benchIndex === idx;
        return `<button type="button" class="mc-squad-switch-pill is-bench ${active ? 'is-active' : ''}" data-profile-switch="BENCH:${idx}">
          <span>🪑 替补 · ${esc(b.ign)}</span>
        </button>`;
      }),
    ].join('');

    // 同位置替补/首发轮换快捷按钮
    const matchingBenchIdx = !isBench
      ? (team.bench || []).findIndex((b) => b.role === role)
      : benchIndex;
    const canQuickSwap = isBench
      ? ROLES.includes(player.role)
      : matchingBenchIdx >= 0;
    const quickSwapBtn = canQuickSwap
      ? `<button type="button" class="mc-tool-btn is-pick-ready" data-profile-swap-bench="${matchingBenchIdx}" data-profile-swap-role="${esc(isBench ? player.role : role)}">
          ⇅ ${isBench ? `顶替首发${esc(ROLE_LABELS_CN[player.role] || player.role)} (${esc(team.players[player.role]?.ign || '')})` : `与替补 ${esc(team.bench[matchingBenchIdx]?.ign || '')} 轮换`}
        </button>`
      : '';

    // 招牌英雄池详细卡片（含当期版本状态与重做形态解读）
    const sigIds = parseSignatureIds(player.signatures, champsDict);
    const sigDetailCards = sigIds.length
      ? sigIds.map((cid, idx) => {
          const champ = stagePool?.byId?.[cid] || champsDict[cid];
          if (!champ) {
            return `<div class="mc-dossier-sig-card is-unknown"><strong>${esc(cid)}</strong><small>未收录英雄 ID</small></div>`;
          }
          const status = stagePool?.byId?.[cid]?.status || 'AVAILABLE';
          const tier = stagePool?.byId?.[cid]?.best_tier || '';
          const classes = getChampionClasses(cid, champ.roles || []).map((k) => ARCHETYPE_LABELS_CN[k] || k).join(' / ');
          const formTitle = stagePool?.byId?.[cid]?.active_form || `${champ.name_cn}（常规赛场形态）`;
          const formNote = stagePool?.byId?.[cid]?.active_form_note || '';
          const statusBadge = status === 'AVAILABLE'
            ? `<span class="mc-dossier-sig-status is-ok">${tier && ['T0+', 'T0', 'T1'].includes(tier) ? `🔥 当期 ${esc(tier)}` : '✅ 当期可用'}</span>`
            : status === 'NOT_RELEASED'
              ? '<span class="mc-dossier-sig-status is-locked">⏳ 当前日期未上线</span>'
              : `<span class="mc-dossier-sig-status is-ban">🚫 ${esc(stagePool?.byId?.[cid]?.disabled_reason || '赛事禁用')}</span>`;

          return `<div class="mc-dossier-sig-card ${status !== 'AVAILABLE' ? 'is-unavailable' : ''}">
            <div class="mc-dossier-sig-avatar">
              <img src="${esc(champ.icon_url)}" width="40" height="40" loading="lazy" alt="${esc(champ.name_cn)}">
              ${idx === 0 ? '<span class="mc-dossier-ace-tag">★王牌</span>' : ''}
            </div>
            <div class="mc-dossier-sig-meta">
              <div class="mc-dossier-sig-top">
                <strong>${esc(champ.epithet_cn ? `${champ.epithet_cn} · ${champ.name_cn}` : champ.name_cn)}</strong>
                <small>${esc(classes)}</small>
                ${statusBadge}
              </div>
              <small class="mc-dossier-sig-form">${esc(formTitle)}${formNote ? ` — ${esc(formNote)}` : ''}</small>
            </div>
          </div>`;
        }).join('')
      : '<p class="mc-syscal-empty">该选手尚未录入招牌英雄，点击右上角「🎯 按头像分类选英雄池」即可可视化点选添加。</p>';

    // 跨赛季生涯效力轨迹
    const careerHtml = dossier.careerStints.length
      ? `<div class="mc-dossier-career-list">${dossier.careerStints.map((stint) => {
          const isCurrent = team.preset_id && stint.presetId === team.preset_id;
          return `<div class="mc-dossier-career-row ${isCurrent ? 'is-current' : ''}">
            <span class="mc-dossier-season-tag">${esc(stint.season)}</span>
            ${renderTeamLogo({ team_tag: stint.teamTag, region: stint.region }, { date: isCurrent ? currentDate : '', size: 22 })}
            <div class="mc-dossier-career-team">
              <strong>${esc(stint.teamTag)}</strong>
              <small>${esc(stint.teamName)}</small>
            </div>
            <span class="mc-dossier-career-role">${esc(ROLE_LABELS_CN[stint.role] || stint.role)}${stint.isBench ? '·替补' : ''}</span>
            <span class="mc-dossier-career-ovr">OVR ${stint.ovr}</span>
          </div>`;
        }).join('')}</div>`
      : `<p class="mc-syscal-empty">${player.isCustomProtagonist ? `⭐ 自定义生涯主角（${esc(player.joinedAtDate || currentDate || '当期')} 加盟 ${esc(team.team_tag)}）` : '当前为自定义或独立录入队员档案。'}</p>`;

    const pickerKey = isBench ? `PROFILE_BENCH:${benchIndex}` : `PROFILE_STARTER:${role}`;

    return `<div class="mc-submodal mc-player-profile-modal" data-player-profile-modal>
      <div class="mc-submodal-card mc-player-profile-card" role="dialog" aria-modal="true" aria-label="${esc(player.ign)} 选手详细资料面板">
        <div class="mc-submodal-head mc-profile-modal-topbar">
          <div class="mc-squad-switcher-bar" role="tablist" aria-label="同队队员切换">${squadTabs}</div>
          <button type="button" class="mc-tool-btn" data-profile-close>✕ 关闭档案</button>
        </div>

        <div class="mc-submodal-body mc-player-profile-body">
          <header class="mc-profile-hero-banner"${splashStyle}>
            <div class="mc-profile-hero-left">
              <div class="mc-profile-ovr-orb ${dossier.tierMeta.cls}">
                <strong>${dossier.ovr}</strong>
                <span>${dossier.tierMeta.grade}</span>
              </div>
              <div class="mc-profile-identity">
                <div class="mc-profile-eyebrow">
                  ${renderTeamLogo(team, { date: currentDate, size: 26 })}
                  <span>${esc(team.team_tag)} · ${esc(team.team_name)}</span>
                  <span class="mc-profile-pos-pill">${renderRoleCrestSvg(role, 14)} ${esc(ROLE_LABELS_CN[role] || role)} · ${isBench ? '替补席' : '首发主力'}</span>
                  <span class="mc-res-tag ${resInfo.isImport ? 'is-import' : 'is-resident'}">${esc(resInfo.label)}</span>
                </div>
                <h2 class="mc-profile-ign">
                  ${player.isCustomProtagonist ? '⭐ ' : ''}${esc(player.ign)}
                  ${dossier.realName ? `<small class="mc-profile-realname">${esc(dossier.realName)}</small>` : ''}
                </h2>
                <p class="mc-profile-title-line">${esc(dossier.title)}${dossier.debutDate ? ` ｜ 📅 满17周岁首秀解锁日：${esc(dossier.debutDate)}` : ''}</p>
                <div class="mc-profile-style-tags">
                  ${dossier.styleTags.map((t) => `<span class="mc-profile-tag-chip">${esc(t)}</span>`).join('')}
                </div>
              </div>
            </div>
            <div class="mc-profile-hero-actions">
              ${quickSwapBtn}
              <button type="button" class="mc-tool-btn is-pick-ready" data-open-champ-picker="${esc(pickerKey)}">🎯 按头像分类选英雄池</button>
            </div>
          </header>

          <div class="mc-profile-main-grid">
            <div class="mc-profile-col">
              <section class="mc-profile-section-card">
                <h4>📊 五维战术能力模型（${dossier.tierMeta.label}）</h4>
                <div class="mc-profile-radar-wrap">
                  ${renderPlayerRadarSvg(dossier.radarStats, 224)}
                  <div class="mc-profile-stat-bars">
                    ${dossier.radarStats.map((s) => `<div class="mc-profile-stat-row">
                      <div class="mc-profile-stat-label"><span>${esc(s.label)}</span><b>${s.value}</b></div>
                      <div class="mc-profile-stat-track"><div class="mc-profile-stat-fill ${s.value >= 92 ? 'is-elite' : s.value >= 86 ? 'is-good' : ''}" style="width:${Math.max(15, Math.min(100, (s.value - 50) * 2))}%"></div></div>
                    </div>`).join('')}
                  </div>
                </div>
              </section>

              <section class="mc-profile-section-card">
                <h4>🏆 S6–S9 赛场履历与效力轨迹</h4>
                ${dossier.honors ? `<p class="mc-profile-honors-banner">🎖️ ${esc(dossier.honors)}</p>` : ''}
                ${careerHtml}
              </section>
            </div>

            <div class="mc-profile-col">
              <section class="mc-profile-section-card">
                <h4>🎙️ 教练球探报告与队内语音（Mic Check）特质</h4>
                ${dossier.worldbookNotes.length ? `<div class="mc-profile-quote-box"><strong>📋 当期战队战术定位：</strong><ul>${dossier.worldbookNotes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
                ${dossier.micCheck ? `<div class="mc-profile-quote-box is-mic"><strong>🎧 赛场语音与性格锚点：</strong><p>${esc(dossier.micCheck)}</p></div>` : ''}
                ${dossier.customBio ? `<div class="mc-profile-quote-box is-custom"><strong>✍️ 个人专属词条备注：</strong><p>${esc(dossier.customBio)}</p></div>` : ''}
                ${!dossier.worldbookNotes.length && !dossier.micCheck && !dossier.customBio ? '<p class="mc-syscal-empty">暂无额外战术备注，可在下方编辑区补充该选手的对线风格与语音人设。</p>' : ''}
              </section>

              <section class="mc-profile-section-card">
                <div class="mc-profile-sec-head">
                  <h4>⚔️ 招牌英雄池与当期版本形态（共 ${sigIds.length} 位）</h4>
                  <button type="button" class="mc-tool-btn is-pick-ready" data-open-champ-picker="${esc(pickerKey)}">🎯 头像分类选英雄</button>
                </div>
                <div class="mc-dossier-sig-list">${sigDetailCards}</div>
              </section>
            </div>
          </div>

          <section class="mc-profile-section-card mc-profile-edit-card">
            <h4>✏️ 编辑选手具体资料（保存后自动同步至战队档案与 BP 席位）</h4>
            ${player.isCustomProtagonist ? `<p class="mc-syscal-empty">${IDENTITY_HINT}</p>` : ''}
            <div class="mc-profile-edit-grid">
              <label>选手 ID (IGN)
                <input class="mc-input" data-profile-field="ign" ${player.isCustomProtagonist ? 'readonly' : ''} maxlength="100" value="${esc(player.ign)}">
              </label>
              <label>综合能力 (OVR 60–99)
                <input class="mc-input" type="number" min="60" max="99" data-profile-field="ovr" value="${Number(player.ovr)}">
              </label>
              <label>赛区归属
                <select class="mc-select" data-profile-field="residency" ${player.isCustomProtagonist ? 'disabled' : ''}>
                  ${RESIDENCY_OPTS.map((reg) => `<option value="${reg}" ${resInfo.rawRes === reg ? 'selected' : ''}>${residencyOptionLabel(reg, team.region)}</option>`).join('')}
                </select>
              </label>
              ${isBench ? `<label>替补分路位置
                <select class="mc-select" data-profile-field="role">
                  ${ROLES.map((r) => `<option value="${r}" ${role === r ? 'selected' : ''}>${ROLE_LABELS_CN[r]}</option>`).join('')}
                </select>
              </label>` : ''}
              <label>真实姓名（选填）
                <input class="mc-input" data-profile-field="real_name" maxlength="60" placeholder="如：简自豪 / 姜承録" value="${esc(player.real_name || dossier.realName || '')}">
              </label>
              <label>选手称号 / 风格头衔（选填）
                <input class="mc-input" data-profile-field="title" maxlength="80" placeholder="如：狂小狗 · 下路统治力" value="${esc(player.title || dossier.title || '')}">
              </label>
            </div>
            <label class="mc-profile-bio-label">个人战术特征 / 队内语音人设备注（选填）
              <input class="mc-input" data-profile-field="bio" maxlength="240" placeholder="例如：对线压制力极强，团战敢闪现向前开团..." value="${esc(player.bio || '')}">
            </label>
          </section>
        </div>

        <div class="mc-submodal-foot">
          ${isBench ? `<button type="button" class="mc-tool-btn" data-profile-remove-bench="${benchIndex}">🗑️ 移出替补席</button>` : ''}
          <button type="button" class="mc-tool-btn" data-profile-close>取消</button>
          <button type="button" class="mc-lock-btn is-gold-cta" data-profile-save>💾 保存选手档案</button>
        </div>
      </div>
    </div>`;
  }

  render(options) {
    const { stage, stagePool, saved, presets, allPresets, champions, casterPreferences } = options;
    const subNavHtml = `<nav class="mc-personnel-subnav" role="tablist" aria-label="相关人员子板块">
      <button type="button" role="tab" class="mc-personnel-subtab ${this.subTab === 'teams' ? 'is-active' : ''}" data-personnel-subtab="teams" aria-selected="${this.subTab === 'teams'}">🛡️ 战队</button>
      <button type="button" role="tab" class="mc-personnel-subtab ${this.subTab === 'casters' ? 'is-active' : ''}" data-personnel-subtab="casters" aria-selected="${this.subTab === 'casters'}">🎙️ 解说档案</button>
      <button type="button" role="tab" class="mc-personnel-subtab ${this.subTab === 'talent' ? 'is-active' : ''}" data-personnel-subtab="talent" aria-selected="${this.subTab === 'talent'}">🌐 人才市场</button>
    </nav>`;
    if (this.subTab === 'casters') {
      return `<div class="mc-personnel-shell">${subNavHtml}${this.castersTab.render({ casterPreferences: casterPreferences ?? saved?.casterPreferences, stage, currentDate: saved?.currentDate })}</div>`;
    }
    const fullPresets = Array.isArray(allPresets) && allPresets.length ? allPresets : presets;
    if (this.subTab === 'talent') {
      return `<div class="mc-personnel-shell">${subNavHtml}${this.talentTab.render({
        presets: fullPresets,
        allPresets: fullPresets,
        stagePresets: presets,
        saved,
      })}</div>`;
    }
    const champsDict = champions || stagePool?.byId || {};
    const groups = groupWorldbookPresets(presets, stage, saved.showCrossEraPresets, saved.currentDate);
    const regionFiltered = groups.filter((g) => {
      if (this.region === 'ALL') return true;
      if (this.region === 'INTL') return !['LPL', 'LCK', 'WILDCARD'].includes(g.region);
      return g.region === this.region;
    });

    const visible = regionFiltered
      .map((g) => ({
        ...g,
        presets: g.presets.filter((p) => this.#matchesTeamSearch(p, resolveEffectiveTeam(p, saved.teamOverrides))),
      }))
      .filter((g) => g.presets.length > 0);

    const available = visible.flatMap((g) => g.presets);
    const allStagePresets = groups.flatMap((g) => g.presets);
    const picked = available.find((p) => p.preset_id === this.selected)
      ?? allStagePresets.find((p) => p.preset_id === this.selected)
      ?? available[0];
    const selected = this.editSide ? (this.editSide === 'BLUE' ? saved.blueTeam : saved.redTeam) : picked;
    const team = selected && (this.editSide
      ? normalizeTeamProfile(selected)
      : resolveEffectiveTeam(selected, saved.teamOverrides, stage?.id));

    if (!allStagePresets.some((p) => p.preset_id === this.tradeTeamA)) this.tradeTeamA = allStagePresets[0]?.preset_id || '';
    if (!allStagePresets.some((p) => p.preset_id === this.tradeTeamB) || this.tradeTeamB === this.tradeTeamA) {
      this.tradeTeamB = allStagePresets.find((p) => p.preset_id !== this.tradeTeamA)?.preset_id || '';
    }
    const tradeA = allStagePresets.find((p) => p.preset_id === this.tradeTeamA);
    const tradeB = allStagePresets.find((p) => p.preset_id === this.tradeTeamB);
    const effA = tradeA ? resolveEffectiveTeam(tradeA, saved.teamOverrides) : null;
    const effB = tradeB ? resolveEffectiveTeam(tradeB, saved.teamOverrides) : null;

    const tag = (id) => [saved.blueTeam, saved.redTeam]
      .map((t, i) => (t?.preset_id === id ? ` <small class="mc-seat-mini-tag ${i === 0 ? 'is-blue' : 'is-red'}">${i === 0 ? '蓝方' : '红方'}</small>` : ''))
      .join('');

    const teamImportInfo = team ? evaluateImportRule(team, saved.currentDate) : null;
    const teamAvgOvr = team ? avg(team) : 0;

    // 五大首发位置星卡 + 内嵌兼容表单控件
    const rows = team ? ROLES.map((role) => {
      const player = team.players[role];
      const resInfo = residencyBadgeInfo(player, team.region, saved.currentDate);
      const dossier = buildPlayerDossier({
        player,
        role,
        team,
        allPresets: fullPresets,
        champions: champsDict,
        stagePool,
      });
      const scoutLine = dossier.customBio || dossier.worldbookNotes[0] || dossier.micCheck || dossier.styleTags.join(' · ');
      const avatarStrip = renderSignatureAvatarStrip({
        signatures: player.signatures,
        stagePool,
        champions: champsDict,
        pickerKey: `STARTER:${role}`,
        pickerLabel: `🎯 英雄池 ${player.signatures.length}/${getSignaturePoolCap(player.ovr)}`,
        emptyText: '点击右侧按头像分类选英雄池',
      });

      return `<div class="mc-pro-player-card ${dossier.tierMeta.cls}">
        <div class="mc-pro-card-main">
          <button type="button" class="mc-pro-role-pillar" data-open-player-profile="STARTER:${role}" title="点击查看 ${esc(player.ign)} 详细资料面板">
            <span class="mc-pro-role-icon">${renderRoleCrestSvg(role, 22)}</span>
            <span class="mc-pro-role-name">${esc(ROLE_LABELS_CN[role])}</span>
          </button>

          <div class="mc-pro-identity-col">
            <div class="mc-pro-name-row">
              <button type="button" class="mc-pro-name-trigger" data-open-player-profile="STARTER:${role}" title="点击打开 ${esc(player.ign)} 具体资料档案面板">
                <strong class="mc-pro-ign">${player.isCustomProtagonist ? '⭐ ' : ''}${esc(player.ign)}</strong>
                ${dossier.realName ? `<span class="mc-pro-realname">${esc(dossier.realName)}</span>` : ''}
                <span class="mc-pro-dossier-cta">📋 资料面板</span>
              </button>
              <span class="mc-res-tag ${resInfo.isImport ? 'is-import' : 'is-resident'}">${esc(resInfo.label)}</span>
              ${dossier.title ? `<small class="mc-pro-title-badge">${esc(dossier.title)}</small>` : ''}
            </div>
            ${scoutLine ? `<p class="mc-pro-scout-line" title="${esc(scoutLine)}">${esc(scoutLine)}</p>` : ''}
            ${avatarStrip}
          </div>

          <button type="button" class="mc-pro-ovr-badge ${dossier.tierMeta.cls}" data-open-player-profile="STARTER:${role}" title="综合评分 OVR ${Number(player.ovr)} (${dossier.tierMeta.label}) · 点击查看五维雷达图">
            <strong>${Number(player.ovr)}</strong>
            <small>${dossier.tierMeta.grade}</small>
          </button>
        </div>

        <details class="mc-pro-inline-edit">
          <summary>✏️ 快捷改名 / OVR / 赛区与英雄 ID</summary>
          ${player.isCustomProtagonist && !this.editSide ? '<small>注意：整队保存时变更主角 ID 或赛区视为替换首发，将移除原主角档案。</small>' : ''}
          <div class="mc-hub-roster">
            <b>${ROLE_LABELS_CN[role]}</b>
            <input class="mc-input" name="${role}-ign" aria-label="${ROLE_LABELS_CN[role]}选手" value="${esc(player.ign)}" required maxlength="100">
            <input class="mc-input" name="${role}-ovr" type="number" aria-label="${ROLE_LABELS_CN[role]} OVR" min="60" max="99" value="${Number(player.ovr)}" required>
            <select class="mc-select" name="${role}-residency" aria-label="${ROLE_LABELS_CN[role]}赛区归属">
              ${RESIDENCY_OPTS.map((reg) => `<option value="${reg}" ${resInfo.rawRes === reg ? 'selected' : ''}>${residencyOptionLabel(reg, team.region)}</option>`).join('')}
            </select>
            <input class="mc-input" name="${role}-signatures" aria-label="${ROLE_LABELS_CN[role]}招牌英雄" value="${esc(player.signatures.join(','))}" placeholder="可点上方「🎯英雄池」按头像选">
          </div>
        </details>
      </div>`;
    }).join('') : '';

    // 替补席卡片
    const benchListHtml = team ? (team.bench.length ? team.bench.map((sub, idx) => {
      const safeRoleLabel = esc(ROLE_LABELS_CN[sub.role] || sub.role);
      const resInfo = residencyBadgeInfo(sub, team.region, saved.currentDate);
      const dossier = buildPlayerDossier({
        player: sub,
        role: ROLES.includes(sub.role) ? sub.role : 'Mid',
        team,
        allPresets: fullPresets,
        champions: champsDict,
        stagePool,
        isBench: true,
        benchIndex: idx,
      });
      return `<div class="mc-bench-card mc-pro-bench-card">
        <div class="mc-bench-info">
          <div class="mc-pro-name-row">
            <button type="button" class="mc-pro-name-trigger" data-open-player-profile="BENCH:${idx}">
              ${renderRoleCrestSvg(sub.role, 16)}
              <strong class="mc-pro-ign">${sub.isCustomProtagonist ? '⭐ ' : ''}${esc(sub.ign)}</strong>
              ${sub.isCustomProtagonist ? '<small class="mc-pro-title-badge">自定义主角</small>' : (dossier.realName ? `<span class="mc-pro-realname">${esc(dossier.realName)}</span>` : '')}
              <span class="mc-pro-dossier-cta">📋 资料面板</span>
            </button>
            <span class="mc-bench-meta-pill">位置 ${safeRoleLabel} · OVR <b>${Number(sub.ovr)}</b></span>
            <span class="mc-res-tag ${resInfo.isImport ? 'is-import' : 'is-resident'}">${esc(resInfo.label)}</span>
          </div>
          ${renderSignatureAvatarStrip({
            signatures: sub.signatures,
            stagePool,
            champions: champsDict,
            pickerKey: `BENCH:${idx}`,
            pickerLabel: `🎯 英雄池 ${sub.signatures.length}/${getSignaturePoolCap(sub.ovr)}`,
            emptyText: '无当期招牌 · 点击选英雄池',
          })}
        </div>
        <div class="mc-bench-actions">
          <button type="button" class="mc-tool-btn is-pick-ready" data-bench-promote="${idx}" data-bench-role="${esc(sub.role)}">⇅ 顶替首发${safeRoleLabel}</button>
          <button type="button" class="mc-tool-btn" data-bench-remove="${idx}" title="移出替补席">✕</button>
        </div>
      </div>`;
    }).join('') : '<p class="mc-syscal-empty">暂无替补选手，可在下方按头像点选英雄池快速添加替补（或在设置页创建自定义主角），队内可与相同位置首发随时互换。</p>') : '';

    const teamOptions = (chosenId) => allStagePresets.map((p) => {
      const eff = resolveEffectiveTeam(p, saved.teamOverrides);
      return `<option value="${esc(p.preset_id)}" ${p.preset_id === chosenId ? 'selected' : ''}>[${esc(p.region)}] ${esc(eff.team_tag)} · ${esc(eff.team_name)}</option>`;
    }).join('');

    const benchOptionsA = effA?.bench?.length
      ? effA.bench.map((b, i) => `<option value="${i}" ${String(i) === String(this.benchTradeSource) ? 'selected' : ''}>${esc(b.ign)}（${esc(ROLE_LABELS_CN[b.role] || b.role)} · OVR ${b.ovr}）</option>`).join('')
      : '<option value="">（战队 A 暂无替补）</option>';

    const targetOptionsB = effB
      ? `${ROLES.map((r) => `<option value="STARTER:${r}" ${this.benchTradeTargetSlot === `STARTER:${r}` ? 'selected' : ''}>首发 · ${ROLE_LABELS_CN[r]} ${esc(effB.players[r].ign)}</option>`).join('')}${(effB.bench || []).map((b, i) => `<option value="BENCH:${i}" ${this.benchTradeTargetSlot === `BENCH:${i}` ? 'selected' : ''}>替补 · ${esc(b.ign)} (${esc(ROLE_LABELS_CN[b.role] || b.role)})</option>`).join('')}`
      : '';

    const ledger = Array.isArray(saved.rosterLedger) ? saved.rosterLedger.slice(0, 5) : [];
    const currentDate = saved.currentDate || '';
    const activeWindow = getTransferWindowForDate(currentDate);
    const nearestWindow = getNearestTransferWindow(currentDate, stage?.season);
    const windowStatusHtml = activeWindow
      ? `<div class="mc-transfer-banner is-open"><strong>🟢 官方转会期开放中：${esc(activeWindow.label)}（${esc(activeWindow.start)} ~ ${esc(activeWindow.end)}）</strong><small>当前日历日期：${esc(currentDate)}，可执行跨队交易。</small></div>`
      : `<div class="mc-transfer-banner is-closed"><div><strong>🔒 转会窗已关闭（当前日历日期：${esc(currentDate || '未选')}）</strong><small>跨队同位置/替补交易仅限 LPL 官方转会期（春决后春季转会窗 / 11–12月冬季转会窗）；队内替补换人不受限制。</small></div><button type="button" class="mc-tool-btn is-pick-ready" data-jump-transfer="${esc(nearestWindow.start)}" data-jump-transfer-stage="${esc(nearestWindow.stageId)}">📅 跳转至 ${esc(nearestWindow.label.replace(/（.*）/, ''))}</button></div>`;

    const tradeOpen = Boolean(this.showTradePanel || activeWindow);
    const tradePanel = allStagePresets.length >= 2 ? `<details class="mc-hub-card mc-trade-panel mc-trade-fold" data-trade-drawer ${tradeOpen ? 'open' : ''}>
      <summary class="mc-trade-fold-summary">
        <span>🔄 跨战队转会与选手交换中心 <small class="${activeWindow ? 'is-open-pill' : 'is-closed-pill'}">${activeWindow ? `🟢 ${esc(activeWindow.label)}开放中` : '🔒 非转会期（点击展开或跳转转会窗）'}</small></span>
        <small>${ledger.length ? `近期调阵 ${ledger.length} 条` : '支持首发同位置互换 & 替补自由交易'}</small>
      </summary>
      <div class="mc-trade-fold-body">
        <div class="mc-trade-head">
          <label class="mc-trade-check"><input type="checkbox" data-trade-propagate ${this.propagateSeason ? 'checked' : ''}> 延续至本赛季后续赛段（下场开赛前持续生效，同步日历与 BP）</label>
        </div>
        ${windowStatusHtml}
        ${saved.timelineLock ? `<div class="mc-transfer-banner is-open"><small>🔒 转会与世界书锁定中：当前已锁定至 <strong>${esc(saved.timelineLock.resetAtDate || '赛季末')}</strong>（${esc(saved.timelineLock.nextWindowLabel || '')}），到达下一转会期后将自动校准回真实历史（含自定义主角）。</small></div>` : ''}
        <div class="mc-trade-grid">
          <label>战队 A<select class="mc-select" data-trade-team="A">${teamOptions(this.tradeTeamA)}</select></label>
          <label>交换位置<select class="mc-select" data-trade-role>${ROLES.map((r) => `<option value="${r}" ${r === this.tradeRole ? 'selected' : ''}>${ROLE_LABELS_CN[r]} ⇄ ${ROLE_LABELS_CN[r]}</option>`).join('')}</select></label>
          <label>战队 B<select class="mc-select" data-trade-team="B">${teamOptions(this.tradeTeamB)}</select></label>
          <button type="button" class="mc-lock-btn is-gold-cta" data-trade-exec ${activeWindow ? '' : 'disabled'}>⇄ 执行同位置交换</button>
        </div>
        ${effA && effB ? `<div class="mc-trade-preview">
          <span class="mc-team-inline">${renderTeamLogo(effA, { date: currentDate, size: 24 })}<b>${esc(effA.team_tag)}</b> ${ROLE_LABELS_CN[this.tradeRole]}：${esc(effA.players[this.tradeRole].ign)}（OVR ${effA.players[this.tradeRole].ovr}）</span>
          <strong>⇄</strong>
          <span class="mc-team-inline">${renderTeamLogo(effB, { date: currentDate, size: 24 })}<b>${esc(effB.team_tag)}</b> ${ROLE_LABELS_CN[this.tradeRole]}：${esc(effB.players[this.tradeRole].ign)}（OVR ${effB.players[this.tradeRole].ovr}）</span>
        </div>` : ''}
        <details class="mc-trade-bench-box"><summary>🔁 跨队替补自由交换（将战队 A 替补席与战队 B 任意首发/替补互换）</summary>
          <div class="mc-trade-grid">
            <label>战队 A 替补<select class="mc-select" data-bench-trade-src>${benchOptionsA}</select></label>
            <label>战队 B 目标位<select class="mc-select" data-bench-trade-dst>${targetOptionsB}</select></label>
            <button type="button" class="mc-tool-btn is-pick-ready" data-bench-trade-exec ${activeWindow && effA?.bench?.length ? '' : 'disabled'}>⇄ 执行跨队替补交换</button>
          </div>
        </details>
        ${ledger.length ? `<div class="mc-trade-ledger"><small>近期调阵记录：${ledger.map((item) => esc(item.summary)).join(' ｜ ')}</small></div>` : ''}
      </div>
    </details>` : '';

    const draftOwner = this.editSide || team?.preset_id;
    if (this.newBenchDraft.owner !== draftOwner) {
      this.newBenchDraft = { owner: draftOwner, ign: '', role: 'Mid', ovr: 85, residency: '', signatures: [] };
    }
    const draftBenchRes = this.newBenchDraft.residency || team?.region || 'LPL';
    const newBenchStrip = renderSignatureAvatarStrip({
      signatures: this.newBenchDraft.signatures,
      stagePool,
      champions: champsDict,
      pickerKey: 'NEW_BENCH',
      pickerLabel: '🎯 按头像选池',
      emptyText: '点击按头像分类选替补招牌',
      maxVisible: 5,
    });

    return `<div class="mc-personnel-shell">${subNavHtml}<div class="mc-teams-workspace">
      <div class="mc-cal-topbar mc-teams-topbar">
        <div class="mc-cal-subtabs" role="tablist" aria-label="赛区筛选">
          <button type="button" class="mc-cal-subtab ${this.region === 'ALL' ? 'is-active' : ''}" data-team-region="ALL">全部赛区</button>
          <button type="button" class="mc-cal-subtab ${this.region === 'LPL' ? 'is-active' : ''}" data-team-region="LPL">LPL</button>
          <button type="button" class="mc-cal-subtab ${this.region === 'LCK' ? 'is-active' : ''}" data-team-region="LCK">LCK</button>
          <button type="button" class="mc-cal-subtab ${this.region === 'INTL' ? 'is-active' : ''}" data-team-region="INTL">欧美/港澳台/越南</button>
          <button type="button" class="mc-cal-subtab ${this.region === 'WILDCARD' ? 'is-active' : ''}" data-team-region="WILDCARD">外卡赛区</button>
        </div>
        <div class="mc-teams-topbar-right">
          <input type="search" class="mc-search-input mc-team-search-input" data-team-search placeholder="搜索战队 / 教练 / 选手 ID..." value="${esc(this.searchQuery)}">
          <button type="button" class="mc-tool-btn is-blue-cta ${this.editSide === 'BLUE' ? 'is-pick-ready' : ''}" data-team-edit="BLUE">自定义蓝方</button>
          <button type="button" class="mc-tool-btn is-red-cta ${this.editSide === 'RED' ? 'is-pick-ready' : ''}" data-team-edit="RED">自定义红方</button>
          ${saved.currentDate ? `<small class="mc-team-date-pill">📅 ${esc(saved.currentDate)}</small>` : ''}
        </div>
      </div>

      ${tradePanel}

      <div class="mc-hub-team-layout">
        <aside class="mc-hub-card mc-hub-team-list">
          ${visible.length ? visible.map((g) => `<div class="mc-team-region-group">
            <h3 class="mc-team-region-head"><span>${esc(g.label)}</span><small>${g.presets.length} 队</small></h3>
            <div class="mc-hub-team-matrix">${g.presets.map((p) => {
              const profile = resolveEffectiveTeam(p, saved.teamOverrides);
              const modified = Boolean(saved.teamOverrides[p.preset_id]);
              const impCheck = evaluateImportRule(profile, saved.currentDate);
              const isPicked = picked?.preset_id === p.preset_id && !this.editSide;
              return `<button type="button" class="mc-tool-btn mc-team-card-btn ${isPicked ? 'is-pick-ready' : ''}" data-team-select="${esc(p.preset_id)}" title="${esc(p.lineage || profile.team_name)}">
                <div class="mc-team-card-head">
                  ${renderTeamLogo(profile, { date: currentDate, size: 36 })}
                  <div class="mc-team-card-titles">
                    <div class="mc-team-card-tagrow"><b>${esc(profile.team_tag)}</b>${modified ? ' <small class="mc-team-mod-tag">🔄已调阵</small>' : ''}${tag(p.preset_id)}</div>
                    <span class="mc-team-card-fullname">${esc(profile.team_name)}</span>
                  </div>
                </div>
                <div class="mc-team-card-foot">
                  <small>Avg <b>${avg(profile)}</b> · 外援 ${impCheck.importCount}/2${profile.bench.length ? ` · 替补${profile.bench.length}` : ''}</small>
                  ${p.active_from ? `<small class="mc-team-lineage">${esc(p.active_from)}~${esc(p.active_to)}</small>` : ''}
                </div>
              </button>`;
            }).join('')}</div>
          </div>`).join('') : '<p class="mc-syscal-empty">没有匹配的战队预设。可清空搜索框、切换全部赛区或自定义蓝红席位阵容。</p>'}
        </aside>

        <section class="mc-hub-card mc-team-detail-pane">
          ${!team ? '<p>请选择左侧战队查看详情。</p>' : `
          <form data-team-form="${esc(picked?.preset_id ?? '')}">
            <header class="mc-team-hero-banner">
              <div class="mc-team-hero-main">
                ${renderTeamLogo(team, { date: currentDate, size: 54, className: 'mc-team-hero-logo' })}
                <div class="mc-team-hero-info">
                  <div class="mc-team-hero-badges">
                    <span class="mc-team-tag-pill">${esc(team.team_tag)}</span>
                    ${team.region ? `<span class="mc-draw-region-pill is-reg-${esc(String(team.region).toLowerCase())}">${esc(team.region)}</span>` : ''}
                    ${team.season ? `<span class="mc-team-season-pill">${esc(team.season)}</span>` : ''}
                    <span class="mc-team-coach-pill">🎙️ 教练：${esc(team.coach_name)}</span>
                  </div>
                  <h3 class="mc-team-detail-head">
                    <span>${this.editSide ? (this.editSide === 'BLUE' ? `自定义蓝方 · ${esc(team.team_name)}` : `自定义红方 · ${esc(team.team_name)}`) : esc(team.team_name)}</span>
                  </h3>
                </div>
              </div>
              <div class="mc-team-hero-right">
                <div class="mc-team-avg-box">
                  <small>首发均评</small>
                  <strong>${teamAvgOvr}</strong>
                </div>
                <div class="mc-team-hero-ctas">
                  ${this.editSide
                    ? '<button type="button" class="mc-tool-btn" data-team-edit="">✕ 退出自定义</button>'
                    : `<button type="submit" class="mc-tool-btn is-blue-cta" value="BLUE">设为蓝方</button>
                       <button type="submit" class="mc-tool-btn is-red-cta" value="RED">设为红方</button>
                       <button type="button" class="mc-tool-btn" data-team-reset="${esc(picked.preset_id)}">↺ 恢复默认</button>`}
                </div>
              </div>
            </header>

            <div class="mc-team-status-strip">
              ${!this.editSide && (team.active_from || team.lineage) ? `<span class="mc-team-lineage-banner">📅 存续：<b>${esc(team.active_from || '')} ~ ${esc(team.active_to || '')}</b>${team.lineage ? ` ｜ ${esc(team.lineage)}` : ''}</span>` : ''}
              ${teamImportInfo ? `<span class="mc-import-banner ${teamImportInfo.valid ? 'is-ok' : 'is-violation'}">${teamImportInfo.valid ? `🛡️ 拳头外援名额：<b>${teamImportInfo.importCount} / 2</b>（合规）` : `⚠️ 外援违规：首发含 <b>${teamImportInfo.importCount} / 2</b> 名外援！`}</span>` : ''}
            </div>

            <details class="mc-team-config-fold" data-team-config-fold ${this.showTeamConfig || this.editSide ? 'open' : ''}>
              <summary>
                <span>⚙️ 战队名称、教练、队标 URL 与战术世界书设置</span>
                <small>点击展开编辑战术纲领（${esc(String(team.worldbook_entry || '').slice(0, 36))}${String(team.worldbook_entry || '').length > 36 ? '…' : ''}）</small>
              </summary>
              <div class="mc-team-config-body">
                <div class="mc-team-meta-grid">
                  <label>简称 <input class="mc-input" name="tag" required maxlength="40" value="${esc(team.team_tag)}"></label>
                  <label>队名 <input class="mc-input" name="name" required maxlength="100" value="${esc(team.team_name)}"></label>
                  <label>主教练 <input class="mc-input" name="coach" required maxlength="100" value="${esc(team.coach_name)}"></label>
                  <label>自定义队标 URL（留空使用内置标识） <input class="mc-input" name="logo_url" type="url" placeholder="https://..." value="${esc(team.logo_url || '')}"></label>
                </div>
                <label>教练战术体系与五人世界书词条
                  <textarea class="mc-textarea" name="worldbook" maxlength="2500">${esc(team.worldbook_entry)}</textarea>
                </label>
              </div>
            </details>

            <div class="mc-roster-section-head">
              <h4>⚔️ 首发五虎阵容（点击任意队员打开详细资料面板 · 点击「🎯 英雄池」按头像分类选英雄）</h4>
            </div>

            <div class="mc-pro-roster-list">
              ${rows}
            </div>

            <div class="mc-team-form-footer">
              <div class="mc-hub-actions mc-internal-swap-bar">
                <span>⇄ 队内换位：</span>
                <select class="mc-select" data-internal-role="A">${ROLES.map((r) => `<option value="${r}" ${r === this.swapRoleA ? 'selected' : ''}>${ROLE_LABELS_CN[r]} (${esc(team.players[r].ign)})</option>`).join('')}</select>
                <span>⇄</span>
                <select class="mc-select" data-internal-role="B">${ROLES.map((r) => `<option value="${r}" ${r === this.swapRoleB ? 'selected' : ''}>${ROLE_LABELS_CN[r]} (${esc(team.players[r].ign)})</option>`).join('')}</select>
                <button type="button" class="mc-tool-btn" data-internal-swap>执行换位</button>
              </div>
              <div class="mc-hub-actions">
                <button type="submit" class="mc-lock-btn is-gold-cta mc-team-save-btn" value="SAVE">💾 ${this.editSide ? '保存为自定义阵容' : '保存战队覆写'}</button>
              </div>
            </div>
          </form>

          <div class="mc-bench-section">
            <h4>🪑 替补席与轮换管理（点击替补队员同样可查看具体资料面板 · 同位置随时互换）</h4>
            <div class="mc-bench-list">${benchListHtml}</div>
            <div class="mc-bench-add-box">
              <div class="mc-bench-add-row">
                <input class="mc-input" data-new-bench="ign" placeholder="新替补 ID（如 Koro1 / Haro）" maxlength="100" value="${esc(this.newBenchDraft.ign)}">
                <select class="mc-select" data-new-bench="role">${ROLES.map((r) => `<option value="${r}" ${this.newBenchDraft.role === r ? 'selected' : ''}>${ROLE_LABELS_CN[r]}</option>`).join('')}</select>
                <input class="mc-input" data-new-bench="ovr" type="number" min="60" max="99" value="${Number(this.newBenchDraft.ovr) || 85}" title="OVR">
                <select class="mc-select" data-new-bench="residency" title="赛区归属">${RESIDENCY_OPTS.map((reg) => `<option value="${reg}" ${reg === draftBenchRes ? 'selected' : ''}>${residencyOptionLabel(reg, team.region)}</option>`).join('')}</select>
                <input class="mc-input" data-new-bench="signatures" placeholder="招牌 ID 或点下方按头像选" value="${esc(this.newBenchDraft.signatures.join(','))}">
                <button type="button" class="mc-tool-btn is-pick-ready" data-bench-add>➕ 加入替补</button>
              </div>
              <div class="mc-bench-add-pool-bar">
                <small>新替补英雄池：</small>
                ${newBenchStrip}
              </div>
            </div>
          </div>`}
        </section>
      </div>

      ${team ? this.renderPlayerProfileModal({ team, stagePool, champions: champsDict, allPresets: fullPresets, currentDate: saved.currentDate }) : ''}
      <div data-team-picker-host hidden></div>
    </div></div>`;
  }

  bind(root, options) {
    const { saved, stage, stagePool, timeline = [], presets, allPresets, champions, setDate, refresh, notify, persist, setTeam, casterPreferences, onSaveCasterPreferences, onJumpToDate, onOpenTeam, onSignTalentPlayer } = options;
    for (const btn of root?.querySelectorAll?.('[data-personnel-subtab]') || []) {
      btn.onclick = () => {
        const raw = btn.dataset.personnelSubtab;
        const next = raw === 'casters' ? 'casters' : (raw === 'talent' ? 'talent' : 'teams');
        if (this.subTab === next) return;
        this.subTab = next;
        refresh?.();
      };
    }
    if (this.subTab === 'casters') {
      this.castersTab.bind(root, {
        casterPreferences: casterPreferences ?? saved?.casterPreferences,
        onSaveCasterPreferences,
        onJumpToDate,
        refresh,
        notify,
      });
      return;
    }
    if (this.subTab === 'talent') {
      const fullPresets = Array.isArray(allPresets) && allPresets.length ? allPresets : presets;
      this.talentTab.bind(root, {
        refresh,
        presets: fullPresets,
        allPresets: fullPresets,
        saved,
        onOpenTeam: onOpenTeam || ((presetId) => {
          this.openTeamPreset(presetId);
          refresh?.();
        }),
        onSignTalentPlayer,
      });
      return;
    }
    const seasonPresets = Array.isArray(allPresets) && allPresets.length ? allPresets : presets;
    const champsDict = champions || stagePool?.byId || {};

    const commitTeamChange = (nextTeam, message) => {
      if (this.editSide) {
        delete nextTeam.preset_id; delete nextTeam.season; delete nextTeam.stage_ids;
        setTeam(this.editSide, nextTeam);
        if (message) notify(message);
        return;
      }
      const id = nextTeam.preset_id;
      if (!id) return;
      const updated = new Map([[id, nextTeam]]);
      saved.teamOverrides[id] = clone(nextTeam);
      syncSeatedTeams(saved, updated);
      persist();
      refresh();
      if (message) notify(message);
    };

    const getCurrentTeam = () => {
      if (this.editSide) return normalizeTeamProfile(this.editSide === 'BLUE' ? saved.blueTeam : saved.redTeam);
      const id = root.querySelector('[data-team-form]')?.dataset.teamForm;
      const base = presets.find((p) => p.preset_id === id) ?? seasonPresets.find((p) => p.preset_id === id);
      return base ? resolveEffectiveTeam(base, saved.teamOverrides, stage?.id) : null;
    };

    const syncNewBenchDraftFromDom = () => {
      const ignEl = root.querySelector('[data-new-bench="ign"]');
      const roleEl = root.querySelector('[data-new-bench="role"]');
      const ovrEl = root.querySelector('[data-new-bench="ovr"]');
      const resEl = root.querySelector('[data-new-bench="residency"]');
      const sigEl = root.querySelector('[data-new-bench="signatures"]');
      if (ignEl) this.newBenchDraft.ign = String(ignEl.value || '');
      if (roleEl) this.newBenchDraft.role = roleEl.value || 'Mid';
      if (ovrEl) this.newBenchDraft.ovr = Math.min(99, Math.max(60, Math.round(Number(ovrEl.value) || 85)));
      if (resEl) this.newBenchDraft.residency = resEl.value || '';
      if (sigEl) this.newBenchDraft.signatures = parseSignatureIds(sigEl.value, champsDict);
    };

    // 记住折叠面板开合状态
    root.querySelector('[data-trade-drawer]')?.addEventListener('toggle', (e) => {
      this.showTradePanel = Boolean(e.currentTarget?.open);
    });
    root.querySelector('[data-team-config-fold]')?.addEventListener('toggle', (e) => {
      this.showTeamConfig = Boolean(e.currentTarget?.open);
    });

    for (const button of root.querySelectorAll('[data-team-region]')) {
      button.onclick = () => { this.region = button.dataset.teamRegion; this.editSide = null; this.profileModal = null; refresh(); };
    }
    for (const button of root.querySelectorAll('[data-team-select]')) {
      button.onclick = () => { this.selected = button.dataset.teamSelect; this.editSide = null; this.profileModal = null; refresh(); };
    }
    for (const button of root.querySelectorAll('[data-team-edit]')) {
      button.onclick = () => { this.editSide = button.dataset.teamEdit || null; this.profileModal = null; refresh(); };
    }

    const searchInput = root.querySelector('[data-team-search]');
    if (searchInput) {
      bindCommittedSearch(searchInput, (val) => {
        this.searchQuery = val;
        refresh();
      });
    }

    // 打开队员具体资料面板（首发 / 替补）
    for (const trigger of root.querySelectorAll('[data-open-player-profile]')) {
      trigger.onclick = () => {
        const [kind, key] = String(trigger.dataset.openPlayerProfile || '').split(':');
        if (kind === 'STARTER' && ROLES.includes(key)) {
          this.profileModal = { kind: 'STARTER', role: key };
          preserveRosterDraft(root, refresh);
        } else if (kind === 'BENCH') {
          this.profileModal = { kind: 'BENCH', index: Number(key) };
          preserveRosterDraft(root, refresh);
        }
      };
    }

    // 选择器单独挂载。打开、取消和 Esc 均不替换外层表单；整页重绘后废弃旧回调。
    this.champPicker.close();
    const host = root.querySelector('[data-team-picker-host]');
    const pickerData = { stagePool, champions: champsDict };
    for (const btn of root.querySelectorAll('[data-open-champ-picker]')) {
      btn.onclick = () => {
        const spec = String(btn.dataset.openChampPicker || '');
        const [kind, rawKey] = spec.split(':');
        const current = getCurrentTeam();
        if (!current || !host) return;
        const isNew = spec === 'NEW_BENCH';
        const isBench = kind === 'BENCH' || kind === 'PROFILE_BENCH';
        const isStarter = (kind === 'STARTER' || kind === 'PROFILE_STARTER') && ROLES.includes(rawKey);
        if (isNew) syncNewBenchDraftFromDom();
        const playerAt = team => isNew ? this.newBenchDraft : isBench ? team?.bench?.[Number(rawKey)]
          : isStarter ? team?.players?.[rawKey] : null;
        const player = playerAt(current);
        if (!player) return;
        const role = isStarter ? rawKey : player.role;
        const label = isNew ? `新替补（${ROLE_LABELS_CN[role]}）` : `${current.team_tag} · ${isBench ? '替补' : ROLE_LABELS_CN[role]} ${player.ign}`;
        const live = isStarter ? root.querySelector(`[name="${role}-signatures"]`) : null;
        this.champPicker.open({
          targetKey: spec,
          playerTitle: `${label} — 按头像分类编辑英雄池`,
          playerRole: role || 'ALL',
          signatures: live?.value ?? player.signatures,
          champions: champsDict,
          onConfirm: ids => {
            const latest = getCurrentTeam();
            const target = playerAt(latest);
            if (!target || target.ign !== player.ign) return;
            target.signatures = ids;
            const commit = isNew ? refresh : () => commitTeamChange(latest, `已更新 ${label} 的招牌英雄池（共 ${ids.length} 位）。`);
            preserveRosterDraft(root, commit, {
              keepProfile: true,
              committed: isNew ? ['bench:signatures'] : isStarter ? [`${role}-signatures`] : [],
            });
          },
        });
        host.innerHTML = this.champPicker.renderModal(pickerData);
        host.hidden = false;
        this.champPicker.bindModal(host, {
          ...pickerData,
          onRender: () => {
            host.hidden = true;
            host.innerHTML = '';
            const trigger = btn.isConnected ? btn : root.querySelector(`[data-open-champ-picker="${spec}"]`);
            trigger?.focus?.({ preventScroll: true });
          },
        });
        host.querySelector('[data-pool-search]')?.focus({ preventScroll: true });
      };
    }

    // 绑定选手详细资料面板内部事件
    const profileModalEl = root.querySelector('[data-player-profile-modal]');
    if (profileModalEl && this.profileModal) {
      const closeProfile = () => { this.profileModal = null; preserveRosterDraft(root, refresh); };
      for (const b of profileModalEl.querySelectorAll('[data-profile-close]')) b.onclick = closeProfile;
      profileModalEl.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !e.isComposing && !this.champPicker.isOpen) {
          e.stopPropagation();
          closeProfile();
        }
      });
      for (const sw of profileModalEl.querySelectorAll('[data-profile-switch]')) {
        sw.onclick = () => {
          const [k, v] = String(sw.dataset.profileSwitch || '').split(':');
          this.profileModal = k === 'BENCH' ? { kind: 'BENCH', index: Number(v) } : { kind: 'STARTER', role: v };
          preserveRosterDraft(root, refresh);
        };
      }
      const quickSwap = profileModalEl.querySelector('[data-profile-swap-bench]');
      if (quickSwap) {
        quickSwap.onclick = () => {
          const current = getCurrentTeam();
          if (!current) return;
          const idx = Number(quickSwap.dataset.profileSwapBench);
          const targetRole = quickSwap.dataset.profileSwapRole || current.bench?.[idx]?.role || 'Mid';
          try {
            const res = swapBenchWithStarter(current, idx, targetRole, saved.currentDate);
            this.profileModal = { kind: 'STARTER', role: targetRole };
            commitTeamChange(res.team, `${res.summary}（已同步至日历对决名单与 BP）`);
          } catch (err) {
            notify(err.message);
          }
        };
      }
      const rmBenchBtn = profileModalEl.querySelector('[data-profile-remove-bench]');
      if (rmBenchBtn) {
        rmBenchBtn.onclick = () => {
          const current = getCurrentTeam();
          if (!current) return;
          const idx = Number(rmBenchBtn.dataset.profileRemoveBench);
          const target = current.bench?.[idx];
          if (!target) return;
          this.profileModal = null;
          if (target.isCustomProtagonist && !this.editSide) {
            const { warning } = removeCustomProtagonist({ saved, presets: seasonPresets });
            persist();
            refresh();
            notify(`已将自定义主角 ${target.ign} 移出替补席并同步清理主角档案。${warning}`);
            return;
          }
          const removed = current.bench.splice(idx, 1)[0];
          commitTeamChange(current, removed ? `已将 ${removed.ign} 移出替补席。` : '');
        };
      }
      const saveProfileBtn = profileModalEl.querySelector('[data-profile-save]');
      if (saveProfileBtn) {
        saveProfileBtn.onclick = () => {
          const current = getCurrentTeam();
          if (!current || !this.profileModal) return;
          const readField = (key) => String(profileModalEl.querySelector(`[data-profile-field="${key}"]`)?.value ?? '').trim();
          const ign = readField('ign');
          if (!ign) { notify('选手 ID 不能为空。'); return; }
          const ovr = Math.min(99, Math.max(60, Math.round(Number(readField('ovr')) || 85)));
          const residency = readField('residency') || current.region || 'LPL';
          const realName = readField('real_name');
          const title = readField('title');
          const bio = readField('bio');

          const bench = this.profileModal.kind === 'BENCH';
          const roster = bench ? current.bench : current.players;
          const slot = bench ? this.profileModal.index : this.profileModal.role;
          const prev = roster?.[slot];
          if (!prev) return;
          const role = bench ? readField('role') || prev.role : slot;
          // 档案编辑不是替换主角；即使绕过只读控件也不能把身份与生涯、世界书拆开。
          if (prev.isCustomProtagonist && (prev.ign !== ign || prev.residency !== residency)) {
            notify(IDENTITY_HINT);
            return;
          }
          const next = { ...prev, ign, role: ROLES.includes(role) ? role : 'Mid', ovr, residency, real_name: realName, title, bio };
          if (!realName) delete next.real_name;
          if (!title) delete next.title;
          if (!bio) delete next.bio;
          if (prev.ign?.toLowerCase() !== ign.toLowerCase() || prev.residency?.toUpperCase() !== residency.toUpperCase()) {
            delete next.resident_since;
            delete next.resident_region;
            delete next.joinedAtDate;
          }
          roster[slot] = next;
          if (!bench) {
            try { assertImportRuleValid(current, saved.currentDate); } catch (err) { notify(err.message); return; }
          }
          const committed = bench ? [] : ['ign', 'ovr', 'residency']
            .filter(key => prev[key] !== next[key]).map(key => `${slot}-${key}`);
          const label = bench ? '替补' : ROLE_LABELS_CN[role];
          preserveRosterDraft(root, () => commitTeamChange(current, `已保存 ${current.team_tag} ${label} ${ign} 的详细资料档案。`), { committed });
        };
      }
    }

    // 跨队同位置交换与替补交换控件
    root.querySelector('[data-trade-propagate]')?.addEventListener('change', (e) => { this.propagateSeason = e.target.checked; });
    for (const sel of root.querySelectorAll('[data-trade-team]')) sel.onchange = () => {
      if (sel.dataset.tradeTeam === 'A') this.tradeTeamA = sel.value;
      else this.tradeTeamB = sel.value;
      refresh();
    };
    root.querySelector('[data-trade-role]')?.addEventListener('change', (e) => { this.tradeRole = e.target.value; refresh(); });
    root.querySelector('[data-jump-transfer]')?.addEventListener('click', (e) => {
      const targetDate = e.currentTarget.dataset.jumpTransfer;
      const targetStage = e.currentTarget.dataset.jumpTransferStage;
      if (setDate && targetDate) {
        if (setDate(targetDate, targetStage)) {
          notify(`已将日历时间切换至官方转会期（${targetDate}），现在可执行跨队位置交换！`);
        }
      }
    });
    root.querySelector('[data-trade-exec]')?.addEventListener('click', () => {
      try {
        const res = swapPlayersBetweenTeams({
          presets: seasonPresets, saved, stage, timelineStages: timeline, currentDate: saved.currentDate,
          teamAId: this.tradeTeamA, teamBId: this.tradeTeamB,
          role: this.tradeRole, propagateSeason: this.propagateSeason,
        });
        persist();
        refresh();
        notify(`已完成位置交换：${res.summary}（已同步至日历对决名单与 BP 席位）`);
      } catch (err) {
        notify(err.message);
      }
    });

    root.querySelector('[data-bench-trade-src]')?.addEventListener('change', (e) => { this.benchTradeSource = e.target.value; });
    root.querySelector('[data-bench-trade-dst]')?.addEventListener('change', (e) => { this.benchTradeTargetSlot = e.target.value; });
    root.querySelector('[data-bench-trade-exec]')?.addEventListener('click', () => {
      try {
        const srcIdx = Number(root.querySelector('[data-bench-trade-src]')?.value);
        const dstVal = String(root.querySelector('[data-bench-trade-dst]')?.value || '');
        const [kind, key] = dstVal.split(':');
        const res = swapBenchBetweenTeams({
          presets: seasonPresets, saved, stage, timelineStages: timeline, currentDate: saved.currentDate,
          teamAId: this.tradeTeamA, benchIndexA: srcIdx, teamBId: this.tradeTeamB,
          targetRoleB: kind === 'STARTER' ? key : null,
          benchIndexB: kind === 'BENCH' ? Number(key) : null,
          propagateSeason: this.propagateSeason,
        });
        persist();
        refresh();
        notify(`已完成跨队替补交换：${res.summary}`);
      } catch (err) {
        notify(err.message);
      }
    });

    // 队内首发互换
    for (const sel of root.querySelectorAll('[data-internal-role]')) sel.onchange = () => {
      if (sel.dataset.internalRole === 'A') this.swapRoleA = sel.value;
      else this.swapRoleB = sel.value;
    };
    root.querySelector('[data-internal-swap]')?.addEventListener('click', () => {
      const current = getCurrentTeam();
      if (!current) return;
      try {
        const res = swapStartersWithinTeam(current, this.swapRoleA, this.swapRoleB);
        commitTeamChange(res.team, `${res.summary}（已同步日历与 BP）`);
      } catch (err) {
        notify(err.message);
      }
    });

    // 队内替补：换上首发 / 移出 / 新增替补
    for (const btn of root.querySelectorAll('[data-bench-promote]')) btn.onclick = () => {
      const current = getCurrentTeam();
      if (!current) return;
      const idx = Number(btn.dataset.benchPromote);
      const targetRole = btn.dataset.benchRole || current.bench?.[idx]?.role || 'Mid';
      try {
        const res = swapBenchWithStarter(current, idx, targetRole, saved.currentDate);
        commitTeamChange(res.team, `${res.summary}（已同步至日历对决名单与 BP）`);
      } catch (err) {
        notify(err.message);
      }
    };
    for (const btn of root.querySelectorAll('[data-bench-remove]')) btn.onclick = () => {
      const current = getCurrentTeam();
      if (!current) return;
      const idx = Number(btn.dataset.benchRemove);
      const target = current.bench[idx];
      if (!target) return;
      if (this.profileModal?.kind === 'BENCH' && this.profileModal.index === idx) this.profileModal = null;
      if (target.isCustomProtagonist && !this.editSide) {
        const { warning } = removeCustomProtagonist({ saved, presets: seasonPresets });
        persist();
        refresh();
        notify(`已将自定义主角 ${target.ign} 移出替补席并同步清理主角档案。${warning}`);
        return;
      }
      const removed = current.bench.splice(idx, 1)[0];
      commitTeamChange(current, removed ? `已将 ${removed.ign} 移出替补席。` : '');
    };
    root.querySelector('[data-bench-add]')?.addEventListener('click', () => {
      const current = getCurrentTeam();
      if (!current) return;
      const ign = String(root.querySelector('[data-new-bench="ign"]')?.value || '').trim();
      const role = root.querySelector('[data-new-bench="role"]')?.value || 'Mid';
      const ovr = Math.min(99, Math.max(60, Math.round(Number(root.querySelector('[data-new-bench="ovr"]')?.value) || 85)));
      const residency = root.querySelector('[data-new-bench="residency"]')?.value || current.region || 'LPL';
      const signatures = parseSignatureIds(root.querySelector('[data-new-bench="signatures"]')?.value || '', champsDict);
      if (!ign) { notify('请填写替补选手 ID。'); return; }
      const error = signatureError(signatures, champsDict);
      if (error) { notify(error); return; }
      current.bench.push({ ign, role, ovr, residency, signatures });
      this.newBenchDraft = { ign: '', role: 'Mid', ovr: 85, residency: current.region || 'LPL', signatures: [] };
      commitTeamChange(current, `已将 ${ign}（${ROLE_LABELS_CN[role]} · OVR ${ovr}）加入 ${current.team_tag} 替补席。`);
    });

    const reset = root.querySelector('[data-team-reset]');
    if (reset) reset.onclick = () => {
      const id = reset.dataset.teamReset;
      const fallback = presets.find((p) => p.preset_id === id);
      const ownsProtagonist = Boolean(
        saved.customProtagonist
        && (
          saved.customProtagonist.teamPresetId === id
          || saved.customProtagonist.affectedPresetIds?.includes(id)
          || teamHasProtagonist(saved.teamOverrides?.[id])
        ),
      );
      const warning = ownsProtagonist ? removeCustomProtagonist({ saved, presets: seasonPresets }).warning : '';
      delete saved.teamOverrides[id];
      if (fallback) {
        for (const key of ['blueTeam', 'redTeam']) if (saved[key]?.preset_id === id) saved[key] = clone(fallback);
      }
      this.profileModal = null;
      persist(); refresh();
      notify(`已恢复 ${fallback?.team_tag || id} 为默认阵容${ownsProtagonist ? '（已同步移除关联的自定义主角）' : ''}。${warning}`);
    };

    const form = root.querySelector('[data-team-form]');
    if (!form) return;
    form.onsubmit = (event) => {
      event.preventDefault();
      const values = new FormData(form);
      const text = (name) => String(values.get(name) || '').trim();
      const id = form.dataset.teamForm;
      const base = this.editSide
        ? normalizeTeamProfile(this.editSide === 'BLUE' ? saved.blueTeam : saved.redTeam)
        : resolveEffectiveTeam(presets.find((p) => p.preset_id === id), saved.teamOverrides, stage?.id);
      if (!base) return;
      const playerRows = ROLES.map((role) => {
        const prev = base.players?.[role];
        const ign = text(`${role}-ign`);
        const residency = text(`${role}-residency`) || prev?.residency || base.region || 'LPL';
        const samePlayer = prev && prev.ign?.toLowerCase() === ign.toLowerCase() && String(prev.residency || '').toUpperCase() === residency.toUpperCase();
        return [role, {
          ign,
          role,
          ovr: Math.min(99, Math.max(60, Math.round(Number(text(`${role}-ovr`)) || 85))),
          residency,
          ...(samePlayer && prev.resident_since ? { resident_since: prev.resident_since } : {}),
          ...(samePlayer && prev.resident_region ? { resident_region: prev.resident_region } : {}),
          ...(samePlayer && prev.isCustomProtagonist ? { isCustomProtagonist: true } : {}),
          ...(samePlayer && prev.joinedAtDate ? { joinedAtDate: prev.joinedAtDate } : {}),
          ...(samePlayer && prev.bio ? { bio: prev.bio } : {}),
          ...(samePlayer && prev.real_name ? { real_name: prev.real_name } : {}),
          ...(samePlayer && prev.title ? { title: prev.title } : {}),
          signatures: parseSignatureIds(text(`${role}-signatures`), champsDict),
        }];
      });
      const error = signatureError(playerRows.flatMap(([, p]) => p.signatures), champsDict);
      if (error) { notify(error); return; }
      if (![text('tag'), text('name'), text('coach'), ...playerRows.map(([, p]) => p.ign)].every(Boolean)) { notify('队名、教练和五名选手均不能为空。'); return; }
      const customLogoUrl = text('logo_url');
      const edited = {
        ...clone(base),
        team_tag: text('tag'),
        team_name: text('name'),
        coach_name: text('coach'),
        ...(customLogoUrl ? { logo_url: customLogoUrl } : {}),
        worldbook_entry: text('worldbook'),
        players: Object.fromEntries(playerRows),
        bench: clone(base.bench || []),
      };
      if (!customLogoUrl) delete edited.logo_url;
      try { assertImportRuleValid(edited, saved.currentDate); } catch (err) { notify(err.message); return; }
      if (this.editSide) {
        delete edited.preset_id; delete edited.season; delete edited.stage_ids;
        const sideLabel = this.editSide === 'BLUE' ? '蓝方' : '红方';
        setTeam(this.editSide, edited);
        notify(`已保存${sideLabel}自定义阵容：${edited.team_name}`);
      } else {
        const canonical = presets.find((p) => p.preset_id === id);
        const original = { ...canonical, ...edited, preset_id: id };
        // 让清理逻辑处理刚提交的世界书，避免用表单中的旧词条覆盖清理结果。
        saved.teamOverrides[id] = original;
        const warning = teamHasProtagonist(base) && !teamHasProtagonist(edited)
          ? removeCustomProtagonist({ saved, presets: seasonPresets }).warning : '';
        syncSeatedTeams(saved, new Map([[id, original]]));
        if (event.submitter?.value === 'BLUE' || event.submitter?.value === 'RED') {
          setTeam(event.submitter.value, clone(original));
          notify(`已将 ${original.team_tag} 设为本局${event.submitter.value === 'BLUE' ? '蓝方' : '红方'}。${warning}`);
          return;
        }
        persist(); refresh();
        notify(`已保存 ${original.team_tag} 的本地覆写档案。${warning}`);
      }
    };
  }
}
