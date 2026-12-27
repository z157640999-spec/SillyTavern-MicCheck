import {
  getTalentPassports,
  getTalentSeasonStats,
  getTalentTeamsForSeason,
  S6_TALENT_MEMBERS,
  TALENT_PASSPORTS,
} from '../engine/talent_pool/index.js';
import { bindCommittedSearch, escapeHtml as esc } from './client_util.js';

const REGION_FILTERS = Object.freeze([
  ['ALL', '全部'],
  ['LPL', 'LPL'],
  ['LCK', 'LCK'],
  ['EU', '欧洲 EU'],
  ['NA', '美洲 NA'],
  ['WILDCARD', '外卡'],
]);

const WILDCARD_SUBREGION_FILTERS = Object.freeze([
  ['ALL', '全部'],
  ['LMS', 'LMS'],
  ['VCS', 'VCS'],
  ['LCL', 'LCL'],
  ['TCL', 'TCL'],
  ['CBLOL', 'CBLOL'],
  ['OPL', 'OPL'],
  ['SEA', 'SEA'],
  ['LAN', 'LAN'],
  ['LAS', 'LAS'],
  ['LJL', 'LJL'],
]);

const ROLE_FILTERS = Object.freeze([
  ['ALL', '全部'],
  ['Top', '上单'],
  ['Jungle', '打野'],
  ['Mid', '中单'],
  ['ADC', '下路'],
  ['Support', '辅助'],
]);

const STATUS_FILTERS = Object.freeze([
  ['ALL', '全部'],
  ['STARTER', '首发'],
  ['SUB', '替补'],
  ['ROTATION', '轮换'],
  ['SPRING_ONLY', '仅春'],
  ['SUMMER_ONLY', '仅夏'],
  ['AMATEUR', '素人'],
  ['INACTIVE', '退役/离场'],
]);

const ROLE_LABEL_MAP = Object.freeze({
  Top: '上单',
  Jungle: '打野',
  Mid: '中单',
  ADC: '下路',
  Support: '辅助',
});

const STATUS_LABEL_MAP = Object.freeze({
  STARTER: '首发',
  SUB: '替补',
  ROTATION: '轮换',
  SPRING_ONLY: '仅春',
  SUMMER_ONLY: '仅夏',
  AMATEUR: '素人',
  INACTIVE: '退役/离场',
});

const INACTIVE_LABEL_MAP = Object.freeze({
  RETIRED: '已退役',
  LSPL: '次级联赛',
  LDL: '次级联赛',
  CK: '次级联赛',
  EU_CS: '次级联赛',
  NA_CS: '次级联赛',
  NA_ACADEMY: '学院联赛',
  LMS_OTHER: '次级联赛',
  VCS_OTHER: '次级联赛',
  LCL_OTHER: '次级联赛',
  TCL_OTHER: '次级联赛',
  CBLOL_OTHER: '次级联赛',
  OPL_OTHER: '次级联赛',
  SEA_OTHER: '次级联赛',
  LAN_OTHER: '次级联赛',
  LAS_OTHER: '次级联赛',
  LJL_OTHER: '次级联赛',
  STREAMER: '全职直播',
  COACH: '转型教练',
  CASTER: '转型解说',
  MANAGEMENT: '俱乐部管理',
  FREE_AGENT: '自由人',
  OVERSEAS: '海外征战',
  PART_TIME: '半休整',
  EU_LCS: '海外征战',
  SUB: '替补/青训',
  INACTIVE: '退役/离场',
});

function formatSplitsLabel(splits = [], seasonTag = 'S6') {
  const hasSpring = splits.includes('SPRING');
  const hasSummer = splits.includes('SUMMER');
  if (hasSpring && hasSummer) return '春 / 夏';
  if (hasSpring) return '仅春';
  if (hasSummer) return '仅夏';
  return seasonTag;
}

function getOvrTierClass(ovr) {
  const n = Number(ovr) || 0;
  if (n >= 92) return 'is-tier-splus';
  if (n >= 87) return 'is-tier-s';
  if (n >= 81) return 'is-tier-a';
  return 'is-tier-b';
}

function formatPresetOptionLabel(preset) {
  const tag = preset.team_tag || preset.preset_id;
  const name = preset.team_name || '';
  const season = preset.season ? `[${preset.season}] ` : '';
  const splitSuffix = /SPRING/i.test(preset.preset_id || '')
    ? '（春）'
    : (/SUMMER/i.test(preset.preset_id || '') ? '（夏）' : '');
  return name ? `${season}${tag} · ${name}${splitSuffix}` : `${season}${tag}${splitSuffix}`;
}

function findPresetByTeamTag(tag, member, candidatePresets, stagePresetIds) {
  const tagKey = String(tag || '').trim().toLowerCase();
  if (!tagKey || !candidatePresets.length) return null;
  const candidates = candidatePresets.filter(
    (p) => String(p.team_tag || '').trim().toLowerCase() === tagKey,
  );
  if (!candidates.length) return null;
  if (candidates.length === 1) return candidates[0];

  const splits = Array.isArray(member?.splits) ? member.splits : [];
  const wantsSummer = member?.status === 'SUMMER_ONLY' || (splits.includes('SUMMER') && !splits.includes('SPRING'));
  const wantsSpring = member?.status === 'SPRING_ONLY' || (splits.includes('SPRING') && !splits.includes('SUMMER'));
  if (wantsSummer) {
    const summer = candidates.find((p) => /SUMMER/i.test(p.preset_id))
      || candidates.find((p) => !/SPRING/i.test(p.preset_id));
    if (summer) return summer;
  }
  if (wantsSpring) {
    const spring = candidates.find((p) => /SPRING/i.test(p.preset_id));
    if (spring) return spring;
  }
  if (stagePresetIds?.size) {
    const active = candidates.find((p) => stagePresetIds.has(p.preset_id));
    if (active) return active;
  }
  return candidates.find((p) => !/SPRING/i.test(p.preset_id)) || candidates[0];
}

function findLastActiveSeason(member) {
  const traj = Array.isArray(member?.trajectory) ? member.trajectory : [];
  for (let i = traj.length - 1; i >= 0; i -= 1) {
    if (traj[i]?.state === 'ACTIVE' && traj[i]?.season) {
      return traj[i].season;
    }
  }
  return '';
}

function matchPresetForMember(member, seasonPresets, presetsBySeason, stagePresetIds) {
  if (member.state === 'AMATEUR') {
    const debutPresets = presetsBySeason?.[member.debutSeason] || [];
    return findPresetByTeamTag(member.debutTeamTag, member, debutPresets, stagePresetIds)
      || findPresetByTeamTag(member.debutTeamTag, member, presetsBySeason?.S9 || [], stagePresetIds)
      || findPresetByTeamTag(member.debutTeamTag, member, presetsBySeason?.S8 || [], stagePresetIds)
      || findPresetByTeamTag(member.debutTeamTag, member, presetsBySeason?.S7 || [], stagePresetIds)
      || findPresetByTeamTag(member.debutTeamTag, member, seasonPresets, stagePresetIds);
  }
  if (member.state === 'INACTIVE') {
    const lastSeason = findLastActiveSeason(member);
    const lastPresets = lastSeason ? (presetsBySeason?.[lastSeason] || []) : [];
    return findPresetByTeamTag(member.lastTeamTag, member, lastPresets, stagePresetIds)
      || findPresetByTeamTag(member.lastTeamTag, member, presetsBySeason?.S8 || [], stagePresetIds)
      || findPresetByTeamTag(member.lastTeamTag, member, presetsBySeason?.S7 || [], stagePresetIds)
      || findPresetByTeamTag(member.lastTeamTag, member, presetsBySeason?.S6 || [], stagePresetIds)
      || findPresetByTeamTag(member.lastTeamTag, member, seasonPresets, stagePresetIds);
  }
  return findPresetByTeamTag(member.teamTag, member, seasonPresets, stagePresetIds);
}

function buildRosterLookup(presets, teamOverrides = {}) {
  const map = new Map();
  const push = (ign, entry) => {
    const k = String(ign || '').trim().toLowerCase();
    if (!k) return;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(entry);
  };
  for (const preset of presets) {
    const eff = (preset.preset_id && teamOverrides?.[preset.preset_id]) || preset;
    const teamTag = eff.team_tag || preset.team_tag || preset.preset_id;
    const players = eff.players || {};
    for (const role of Object.keys(players)) {
      const p = players[role];
      if (p?.ign) push(p.ign, { kind: 'STARTER', teamTag, presetId: preset.preset_id });
    }
    for (const b of eff.bench || []) {
      if (b?.ign) push(b.ign, { kind: 'BENCH', teamTag, presetId: preset.preset_id });
    }
  }
  return map;
}

function findRosterPlacement(member, rosterLookup, matchedPreset) {
  const ignKey = String(member?.ign || '').trim().toLowerCase();
  const entries = ignKey ? rosterLookup.get(ignKey) : null;
  if (!entries || !entries.length) return null;
  const tagKey = String(member?.teamTag || '').trim().toLowerCase();
  if (matchedPreset?.preset_id && member.state === 'ACTIVE') {
    const exactStarter = entries.find((e) => e.presetId === matchedPreset.preset_id && e.kind === 'STARTER');
    if (exactStarter) return exactStarter;
    const exactBench = entries.find((e) => e.presetId === matchedPreset.preset_id && e.kind === 'BENCH');
    if (exactBench) return exactBench;
  }
  if (tagKey) {
    const sameTeamStarter = entries.find((e) => e.teamTag.toLowerCase() === tagKey && e.kind === 'STARTER');
    if (sameTeamStarter) return sameTeamStarter;
    const sameTeamBench = entries.find((e) => e.teamTag.toLowerCase() === tagKey && e.kind === 'BENCH');
    if (sameTeamBench) return sameTeamBench;
  }
  return entries.find((e) => e.kind === 'STARTER') || entries[0];
}

function resolvePassportByUid(uid, fallbackSeasonView = 'S6') {
  const raw = String(uid || '');
  const [passportId, viewPart] = raw.split(':');
  const passport = TALENT_PASSPORTS.find((p) => p.passportId === passportId);
  if (!passport) return null;
  const viewKey = viewPart === 'S9' || viewPart === 'S8' || viewPart === 'S7' || viewPart === 'S6'
    ? viewPart
    : fallbackSeasonView;
  const view = passport.views[viewKey] || passport.views.S6;
  return {
    passportId: passport.passportId,
    canonicalKey: passport.canonicalKey,
    uid: `${passport.passportId}:${viewKey}`,
    seasonView: viewKey,
    ign: passport.ign,
    realName: passport.realName,
    ...view,
    trajectory: passport.trajectory,
  };
}

export class TalentMarketTab {
  seasonView = 'S6';
  region = 'ALL';
  subRegion = 'ALL';
  teamTag = 'ALL';
  role = 'ALL';
  status = 'ALL';
  searchQuery = '';
  showStarters = false;
  signingUid = '';

  #renderKpiBar(stats) {
    const thirdCard = stats.seasonView === 'S6'
      ? `<div class="mc-talent-kpi-item">
          <span class="mc-talent-kpi-label">素人（未来新秀）</span>
          <strong class="mc-talent-kpi-value is-kpi-cyan">${stats.amateursCount}</strong>
          <small class="mc-talent-kpi-sub">本季转会流动 ${stats.transfersCount} 人</small>
        </div>`
      : `<div class="mc-talent-kpi-item">
          <span class="mc-talent-kpi-label">转会流动</span>
          <strong class="mc-talent-kpi-value is-kpi-cyan">${stats.transfersCount}</strong>
          <small class="mc-talent-kpi-sub">跨季与同季转会合计</small>
        </div>`;

    return `<section class="mc-talent-kpi-bar is-five-col" aria-label="${esc(stats.seasonView)} 人才市场概览">
      <div class="mc-talent-kpi-item">
        <span class="mc-talent-kpi-label">${esc(stats.seasonView)} 收录战队</span>
        <strong class="mc-talent-kpi-value">${stats.totalTeams}</strong>
        <small class="mc-talent-kpi-sub">5 大赛区全覆盖</small>
      </div>
      <div class="mc-talent-kpi-item">
        <span class="mc-talent-kpi-label">终身档案总数</span>
        <strong class="mc-talent-kpi-value">${stats.totalPassports}</strong>
        <small class="mc-talent-kpi-sub">含退役与素人永久保留</small>
      </div>
      ${thirdCard}
      <div class="mc-talent-kpi-item">
        <span class="mc-talent-kpi-label">退役 / 离场</span>
        <strong class="mc-talent-kpi-value is-kpi-rose">${stats.inactiveCount}</strong>
        <small class="mc-talent-kpi-sub">保留完整去向档案</small>
      </div>
      <div class="mc-talent-kpi-item">
        <span class="mc-talent-kpi-label">首发 / 替补</span>
        <strong class="mc-talent-kpi-value">${stats.startersCount} <span class="mc-talent-kpi-slash">/</span> ${stats.subsCount}</strong>
        <small class="mc-talent-kpi-sub">另含轮换与单季登台</small>
      </div>
    </section>`;
  }

  #renderFilterBar() {
    const subRegionRow = this.region === 'WILDCARD'
      ? `<div class="mc-talent-filter-row mc-talent-subregion-row">
          <span class="mc-talent-filter-label">外卡子赛区</span>
          <div class="mc-cal-subtabs mc-talent-filter-group" role="tablist" aria-label="外卡细分子赛区筛选">
            ${WILDCARD_SUBREGION_FILTERS.map(([id, label]) => `<button type="button" class="mc-cal-subtab ${this.subRegion === id ? 'is-active' : ''}" data-talent-subregion="${esc(id)}">${esc(label)}</button>`).join('')}
          </div>
        </div>`
      : '';

    return `<div class="mc-cal-topbar mc-talent-topbar">
      <div class="mc-talent-filters-col">
        <div class="mc-talent-filter-row">
          <span class="mc-talent-filter-label">赛区</span>
          <div class="mc-cal-subtabs mc-talent-filter-group" role="tablist" aria-label="人才市场赛区筛选">
            ${REGION_FILTERS.map(([id, label]) => `<button type="button" class="mc-cal-subtab ${this.region === id ? 'is-active' : ''}" data-talent-region="${esc(id)}">${esc(label)}</button>`).join('')}
          </div>
        </div>
        ${subRegionRow}
        <div class="mc-talent-filter-row">
          <span class="mc-talent-filter-label">位置</span>
          <div class="mc-cal-subtabs mc-talent-filter-group" role="tablist" aria-label="选手位置筛选">
            ${ROLE_FILTERS.map(([id, label]) => `<button type="button" class="mc-cal-subtab ${this.role === id ? 'is-active' : ''}" data-talent-role="${esc(id)}">${esc(label)}</button>`).join('')}
          </div>
          <span class="mc-talent-filter-label">状态</span>
          <div class="mc-cal-subtabs mc-talent-filter-group" role="tablist" aria-label="选手状态筛选">
            ${STATUS_FILTERS.map(([id, label]) => `<button type="button" class="mc-cal-subtab ${this.status === id ? 'is-active' : ''}" data-talent-status="${esc(id)}">${esc(label)}</button>`).join('')}
          </div>
          <label class="mc-talent-starter-toggle">
            <input type="checkbox" data-talent-show-starters ${this.showStarters ? 'checked' : ''}>
            <span>显示现役首发选手</span>
          </label>
        </div>
      </div>
      <div class="mc-talent-topbar-right">
        <input type="search" class="mc-search-input mc-talent-search-input" data-talent-search placeholder="搜索 IGN / 编号 / 姓名 / 队标 / 英雄 / 当时动态..." value="${esc(this.searchQuery)}">
      </div>
    </div>`;
  }

  #renderTeamSidebar(teams) {
    const allActive = this.teamTag === 'ALL';
    return `<aside class="mc-hub-card mc-talent-team-list" aria-label="${esc(this.seasonView)} 战队列表">
      <div class="mc-talent-list-head">
        <strong>${esc(this.seasonView)} 战队目录</strong>
        <small>${teams.length} 支</small>
      </div>
      <div class="mc-talent-team-stack">
        <button type="button" class="mc-talent-team-item is-all-teams ${allActive ? 'is-selected' : ''}" data-talent-team="ALL" aria-pressed="${allActive}">
          <div class="mc-talent-team-top">
            <strong>全部战队 / 档案</strong>
            <span class="mc-talent-count-pill">${teams.length} 队</span>
          </div>
          <div class="mc-talent-team-sub">取消单队筛选，浏览含素人与退役老将的完整名册</div>
        </button>
        ${teams.length
          ? teams.map((team) => {
              const isSelected = this.teamTag === team.teamTag;
              const memberCount = Array.isArray(team.members) ? team.members.length : 0;
              const regKey = String(team.region || '').toLowerCase();
              return `<button type="button" class="mc-talent-team-item ${isSelected ? 'is-selected' : ''}" data-talent-team="${esc(team.teamTag)}" aria-pressed="${isSelected}">
                <div class="mc-talent-team-top">
                  <div class="mc-talent-team-title">
                    <strong class="mc-talent-team-tag">${esc(team.teamTag)}</strong>
                    <span class="mc-talent-subreg-pill is-reg-${esc(regKey)}">${esc(team.subRegion || team.region)}</span>
                  </div>
                  <span class="mc-talent-split-pill">${esc(formatSplitsLabel(team.splits, this.seasonView))}</span>
                </div>
                <div class="mc-talent-team-sub">
                  <span class="mc-talent-team-name">${esc(team.teamName)}</span>
                  <span class="mc-talent-member-count">${memberCount} 人</span>
                </div>
              </button>`;
            }).join('')
          : '<p class="mc-syscal-empty">当前条件下暂无匹配战队。</p>'}
      </div>
    </aside>`;
  }

  #renderTrajectory(trajectory = []) {
    if (!Array.isArray(trajectory) || !trajectory.length) return '';
    return `<div class="mc-talent-trajectory" aria-label="终身履历轨迹">
      ${trajectory.map((node, idx) => {
        const isCurrent = node.season === this.seasonView;
        const stateCls = `is-state-${String(node.state || 'active').toLowerCase()}`;
        const arrow = idx > 0 ? '<span class="mc-talent-traj-arrow" aria-hidden="true">→</span>' : '';
        return `${arrow}<span class="mc-talent-traj-node ${stateCls} ${isCurrent ? 'is-current' : ''}" title="${esc(node.detail || node.label)}">${esc(node.label)}</span>`;
      }).join('')}
    </div>`;
  }

  #renderMemberCard(member, ctx = {}) {
    const {
      seasonPresets = [],
      presetsBySeason = {},
      rosterLookup = null,
      stagePresetIds = null,
    } = ctx;
    const s6Presets = presetsBySeason.S6 || [];
    const s7Presets = presetsBySeason.S7 || [];
    const s8Presets = presetsBySeason.S8 || [];
    const s9Presets = presetsBySeason.S9 || [];

    const roleLabel = ROLE_LABEL_MAP[member.role] || member.role || '未知';
    const roleKey = String(member.role || '').toLowerCase();
    const statusKey = String(member.status || '').toLowerCase();
    const regKey = String(member.region || '').toLowerCase();
    const ovrClass = getOvrTierClass(member.ovrEstimate);
    const signatures = Array.isArray(member.signatures) ? member.signatures : [];
    const matchedPreset = matchPresetForMember(member, seasonPresets, presetsBySeason, stagePresetIds);
    const signTargetPresets = seasonPresets.length
      ? seasonPresets
      : (s6Presets.length ? s6Presets : (s7Presets.length ? s7Presets : (s8Presets.length ? s8Presets : s9Presets)));
    const placement = rosterLookup ? findRosterPlacement(member, rosterLookup, matchedPreset) : null;

    let stateBadgeHtml = '';
    let teamRowMetaHtml = '';
    let cardStateClass = '';
    const placementPill = placement
      ? `<span class="mc-talent-in-team-pill ${placement.kind === 'STARTER' ? 'is-starter' : 'is-bench'}">${placement.kind === 'STARTER' ? `已在 ${esc(placement.teamTag)} 首发` : `已在 ${esc(placement.teamTag)} 替补`}</span>`
      : (member.state === 'ACTIVE' ? '<span class="mc-talent-in-team-pill is-free">待签入 / 自由候选</span>' : '');

    if (member.state === 'AMATEUR') {
      cardStateClass = 'is-card-amateur';
      stateBadgeHtml = `<span class="mc-talent-amateur-pill">素人 · ${esc(member.debutSeason || 'S7')}出道→${esc(member.debutTeamTag || '待定')}</span>${placementPill}`;
      teamRowMetaHtml = `<span class="mc-talent-card-team">未在顶级联赛注册${member.debutTeamTag ? ` · 未来加盟 ${esc(member.debutTeamTag)}` : ''}</span>`;
    } else if (member.state === 'INACTIVE') {
      cardStateClass = 'is-card-inactive';
      const inactiveLabel = INACTIVE_LABEL_MAP[member.status] || '退役/离场';
      stateBadgeHtml = `<span class="mc-talent-inactive-pill is-status-${esc(statusKey)}">${esc(inactiveLabel)}</span>${placementPill}`;
      teamRowMetaHtml = `<span class="mc-talent-card-team">原效力 ${esc(member.lastTeamTag || '—')}${member.lastTeamName ? ` · ${esc(member.lastTeamName)}` : ''}</span>`;
    } else {
      const statusLabel = STATUS_LABEL_MAP[member.status] || member.status || '在册';
      const splitsText = formatSplitsLabel(member.splits, this.seasonView);
      stateBadgeHtml = `<span class="mc-talent-status-pill is-status-${esc(statusKey)}">${esc(statusLabel)}</span>${placementPill}`;
      teamRowMetaHtml = `<span class="mc-talent-card-team">${esc(member.teamTag)} · ${esc(member.teamName)}</span>
        <span class="mc-talent-split-pill">${esc(splitsText)}</span>`;
    }

    const activityYearLabel = this.seasonView === 'S9'
      ? '2019 当时在干什么'
      : (this.seasonView === 'S8'
        ? '2018 当时在干什么'
        : (this.seasonView === 'S7' ? '2017 当时在干什么' : '2016 当时在干什么'));
    const activityText = member.activityNote || member.note || '';

    const isSigning = this.signingUid === member.uid;
    const defaultTargetId = (matchedPreset && signTargetPresets.some((p) => p.preset_id === matchedPreset.preset_id))
      ? matchedPreset.preset_id
      : (signTargetPresets[0]?.preset_id || '');
    const signPanelHtml = isSigning
      ? `<div class="mc-talent-sign-panel">
          <label class="mc-talent-sign-label">目标战队（${esc(this.seasonView)}）</label>
          <select class="mc-select mc-talent-sign-select" data-talent-sign-target="${esc(member.uid)}">
            ${signTargetPresets.map((p) => `<option value="${esc(p.preset_id)}" ${p.preset_id === defaultTargetId ? 'selected' : ''}>${esc(formatPresetOptionLabel(p))}</option>`).join('')}
          </select>
          <div class="mc-talent-sign-btns">
            <button type="button" class="mc-tool-btn is-pick-ready" data-talent-confirm-sign="${esc(member.uid)}" ${signTargetPresets.length ? '' : 'disabled'}>确认签入</button>
            <button type="button" class="mc-tool-btn" data-talent-cancel-sign>取消</button>
          </div>
        </div>`
      : '';

    const openTeamLabel = member.state === 'AMATEUR'
      ? '🛡️ 查看出道队'
      : (member.state === 'INACTIVE' ? '🛡️ 查看老东家' : '🛡️ 查看战队');

    return `<article class="mc-talent-card ${cardStateClass}" data-talent-uid="${esc(member.uid)}" data-passport-id="${esc(member.passportId)}">
      <div class="mc-talent-card-head">
        <div class="mc-talent-card-identity">
          <div class="mc-talent-card-name-row">
            <strong class="mc-talent-ign">${esc(member.ign)}</strong>
            ${member.realName ? `<span class="mc-talent-realname">${esc(member.realName)}</span>` : ''}
            <span class="mc-talent-passport-id" title="终身唯一身份证编号">${esc(member.passportId)}</span>
          </div>
          <div class="mc-talent-card-team-row">
            <span class="mc-talent-subreg-pill is-reg-${esc(regKey)}">${esc(member.subRegion || member.region)}</span>
            ${teamRowMetaHtml}
          </div>
        </div>
        <div class="mc-talent-ovr-badge ${ovrClass}" title="${esc(this.seasonView)} 估值 OVR">
          <small>OVR</small>
          <strong>${esc(member.ovrEstimate)}</strong>
        </div>
      </div>
      <div class="mc-talent-card-badges">
        <span class="mc-talent-role-pill is-role-${esc(roleKey)}">${esc(roleLabel)}</span>
        ${stateBadgeHtml}
        ${member.nationality ? `<span class="mc-talent-meta-pill">国籍 ${esc(member.nationality)}</span>` : ''}
        ${member.residency ? `<span class="mc-talent-meta-pill">赛区归属 ${esc(member.residency)}</span>` : ''}
      </div>
      ${this.#renderTrajectory(member.trajectory)}
      ${signatures.length
        ? `<div class="mc-talent-sigs" aria-label="招牌英雄">
            ${signatures.map((sig) => `<span class="mc-talent-sig-tag">${esc(sig)}</span>`).join('')}
          </div>`
        : ''}
      ${activityText
        ? `<div class="mc-talent-activity-box ${cardStateClass}">
            <small class="mc-talent-activity-label">${esc(activityYearLabel)}</small>
            <p class="mc-talent-note">${esc(activityText)}</p>
          </div>`
        : ''}
      <div class="mc-talent-card-actions">
        ${matchedPreset ? `<button type="button" class="mc-tool-btn mc-talent-action-btn" data-talent-open-team="${esc(matchedPreset.preset_id)}">${openTeamLabel}</button>` : ''}
        ${placement ? '' : `<button type="button" class="mc-tool-btn is-pick-ready mc-talent-action-btn" data-talent-toggle-sign="${esc(member.uid)}">➕ 签入替补</button>`}
      </div>
      ${signPanelHtml}
    </article>`;
  }

  render(options = {}) {
    const { presets = [], allPresets = [], stagePresets = [], saved = null, teamOverrides = null } = options || {};

    // 赛季视角完全跟随主控日历（saved.currentDate），不设独立切换开关
    if (typeof saved?.currentDate === 'string') {
      const yearMatch = saved.currentDate.match(/^(\d{4})-/);
      if (yearMatch) {
        const year = Number(yearMatch[1]);
        const nextSeason = year >= 2019
          ? 'S9'
          : (year === 2018 ? 'S8' : (year === 2017 ? 'S7' : 'S6'));
        if (this.seasonView !== nextSeason) {
          this.seasonView = nextSeason;
          this.teamTag = 'ALL';
          this.signingUid = '';
        }
      }
    }

    const sourcePresets = Array.isArray(allPresets) && allPresets.length
      ? allPresets
      : (Array.isArray(presets) && presets.length ? presets : (Array.isArray(stagePresets) ? stagePresets : []));
    const s6Presets = sourcePresets.filter((p) => p && p.preset_id && String(p.season || '').toUpperCase() === 'S6');
    const s7Presets = sourcePresets.filter((p) => p && p.preset_id && String(p.season || '').toUpperCase() === 'S7');
    const s8Presets = sourcePresets.filter((p) => p && p.preset_id && String(p.season || '').toUpperCase() === 'S8');
    const s9Presets = sourcePresets.filter((p) => p && p.preset_id && String(p.season || '').toUpperCase() === 'S9');
    const presetsBySeason = { S6: s6Presets, S7: s7Presets, S8: s8Presets, S9: s9Presets };
    const seasonPresets = this.seasonView === 'S9'
      ? (s9Presets.length ? s9Presets : (s8Presets.length ? s8Presets : (s7Presets.length ? s7Presets : s6Presets)))
      : (this.seasonView === 'S8'
        ? (s8Presets.length ? s8Presets : (s7Presets.length ? s7Presets : s6Presets))
        : (this.seasonView === 'S7' ? (s7Presets.length ? s7Presets : s6Presets) : s6Presets));
    const overrides = teamOverrides ?? saved?.teamOverrides ?? {};
    const rosterLookup = buildRosterLookup(seasonPresets, overrides);
    const stagePresetIds = new Set(
      (Array.isArray(stagePresets) && stagePresets.length ? stagePresets : presets)
        .map((p) => p?.preset_id)
        .filter(Boolean),
    );

    const stats = getTalentSeasonStats(this.seasonView);
    const activeSubRegion = this.region === 'WILDCARD' ? this.subRegion : 'ALL';

    const teams = getTalentTeamsForSeason(this.seasonView, {
      region: this.region,
      subRegion: activeSubRegion,
    });

    if (this.teamTag !== 'ALL' && !teams.some((t) => t.teamTag === this.teamTag)) {
      this.teamTag = 'ALL';
    }

    const selectedTeam = this.teamTag !== 'ALL'
      ? teams.find((t) => t.teamTag === this.teamTag) || null
      : null;

    const allMatching = getTalentPassports({
      seasonView: this.seasonView,
      region: this.region,
      subRegion: activeSubRegion,
      teamTag: this.teamTag,
      role: this.role,
      status: this.status,
      showStarters: true,
      search: this.searchQuery,
    });

    const members = this.showStarters
      ? allMatching
      : allMatching.filter((m) => !(m.state === 'ACTIVE' && m.status === 'STARTER'));

    const hiddenStartersCount = allMatching.length - members.length;

    const hasActiveFilters = this.region !== 'ALL'
      || activeSubRegion !== 'ALL'
      || this.teamTag !== 'ALL'
      || this.role !== 'ALL'
      || this.status !== 'ALL'
      || this.searchQuery.trim() !== '';

    const starterHintHtml = !this.showStarters && hiddenStartersCount > 0
      ? `<span class="mc-talent-starter-hint">默认已隐藏 ${hiddenStartersCount} 位当期首发（素人与退役老将保持显示），勾选「显示现役首发选手」查看</span>`
      : '';

    const s6ArchiveHintHtml = this.seasonView === 'S6' && !hasActiveFilters && this.showStarters
      ? `<span class="mc-talent-starter-hint">含 S6 注册原册 ${S6_TALENT_MEMBERS.length} 条记录</span>`
      : '';

    const membersPaneHeader = `<div class="mc-talent-members-head">
      <div class="mc-talent-members-title">
        <strong>${selectedTeam ? `${esc(selectedTeam.teamTag)} · ${esc(selectedTeam.teamName)}` : `${esc(this.seasonView)} 全球人才身份证档案`}</strong>
        <span class="mc-talent-count-pill">${members.length} 位档案</span>
        ${s6ArchiveHintHtml}
        ${starterHintHtml}
        ${selectedTeam?.lineageNote ? `<p class="mc-talent-lineage">${esc(selectedTeam.lineageNote)}</p>` : ''}
      </div>
      ${hasActiveFilters ? '<button type="button" class="mc-tool-btn mc-talent-reset-btn" data-talent-reset>↺ 重置筛选</button>' : ''}
    </div>`;

    const cardCtx = { seasonPresets, presetsBySeason, rosterLookup, stagePresetIds };
    const membersGrid = members.length
      ? `<div class="mc-talent-card-grid">${members.map((m) => this.#renderMemberCard(m, cardCtx)).join('')}</div>`
      : `<p class="mc-syscal-empty">没有符合当前筛选条件的 ${esc(this.seasonView)} 选手档案，可尝试放宽条件、勾选「显示现役首发选手」或清空搜索关键词。</p>`;

    return `<div class="mc-talent-workspace" data-talent-season-view="${esc(this.seasonView)}">
      ${this.#renderKpiBar(stats)}
      ${this.#renderFilterBar()}
      <div class="mc-talent-layout">
        ${this.#renderTeamSidebar(teams)}
        <section class="mc-hub-card mc-talent-members-pane" aria-label="${esc(this.seasonView)} 选手身份证卡片网格">
          ${membersPaneHeader}
          ${membersGrid}
        </section>
      </div>
    </div>`;
  }

  bind(root, { refresh, onOpenTeam, onSignTalentPlayer } = {}) {
    if (!root) return;

    root.querySelectorAll?.('[data-talent-region]').forEach((btn) => {
      btn.onclick = () => {
        const next = btn.dataset.talentRegion || 'ALL';
        if (this.region === next) return;
        this.region = next;
        this.subRegion = 'ALL';
        this.teamTag = 'ALL';
        refresh?.();
      };
    });

    root.querySelectorAll?.('[data-talent-subregion]').forEach((btn) => {
      btn.onclick = () => {
        const next = btn.dataset.talentSubregion || 'ALL';
        if (this.subRegion === next) return;
        this.subRegion = next;
        this.teamTag = 'ALL';
        refresh?.();
      };
    });

    root.querySelectorAll?.('[data-talent-role]').forEach((btn) => {
      btn.onclick = () => {
        const next = btn.dataset.talentRole || 'ALL';
        if (this.role === next) return;
        this.role = next;
        refresh?.();
      };
    });

    root.querySelectorAll?.('[data-talent-status]').forEach((btn) => {
      btn.onclick = () => {
        const next = btn.dataset.talentStatus || 'ALL';
        if (this.status === next) return;
        this.status = next;
        if (next === 'STARTER') this.showStarters = true;
        refresh?.();
      };
    });

    const starterToggle = root.querySelector?.('[data-talent-show-starters]');
    if (starterToggle) {
      starterToggle.onchange = () => {
        this.showStarters = Boolean(starterToggle.checked);
        if (!this.showStarters && this.status === 'STARTER') this.status = 'ALL';
        refresh?.();
      };
    }

    root.querySelectorAll?.('[data-talent-team]').forEach((btn) => {
      btn.onclick = () => {
        const next = btn.dataset.talentTeam || 'ALL';
        if (this.teamTag === next) return;
        this.teamTag = next;
        refresh?.();
      };
    });

    root.querySelectorAll?.('[data-talent-open-team]').forEach((btn) => {
      btn.onclick = () => {
        const presetId = btn.dataset.talentOpenTeam || '';
        if (presetId) onOpenTeam?.(presetId);
      };
    });

    root.querySelectorAll?.('[data-talent-toggle-sign]').forEach((btn) => {
      btn.onclick = () => {
        const uid = btn.dataset.talentToggleSign || '';
        this.signingUid = this.signingUid === uid ? '' : uid;
        refresh?.();
      };
    });

    root.querySelectorAll?.('[data-talent-cancel-sign]').forEach((btn) => {
      btn.onclick = () => {
        this.signingUid = '';
        refresh?.();
      };
    });

    root.querySelectorAll?.('[data-talent-confirm-sign]').forEach((btn) => {
      btn.onclick = () => {
        const uid = btn.dataset.talentConfirmSign || '';
        const panel = btn.closest?.('.mc-talent-sign-panel');
        const select = panel?.querySelector?.('[data-talent-sign-target]')
          || root.querySelector?.(`[data-talent-sign-target="${uid}"]`);
        const targetPresetId = select?.value || '';
        const member = resolvePassportByUid(uid, this.seasonView)
          || S6_TALENT_MEMBERS.find((m) => m.uid === uid);
        if (!member || !targetPresetId) return;
        const prevSigning = this.signingUid;
        this.signingUid = '';
        const result = onSignTalentPlayer?.({ player: member, targetPresetId });
        if (result?.ok === false) {
          this.signingUid = prevSigning;
          refresh?.();
        }
      };
    });

    const resetBtn = root.querySelector?.('[data-talent-reset]');
    if (resetBtn) {
      resetBtn.onclick = () => {
        this.region = 'ALL';
        this.subRegion = 'ALL';
        this.teamTag = 'ALL';
        this.role = 'ALL';
        this.status = 'ALL';
        this.searchQuery = '';
        this.signingUid = '';
        refresh?.();
      };
    }

    const searchInput = root.querySelector?.('[data-talent-search]');
    if (searchInput) {
      bindCommittedSearch(searchInput, (val) => {
        this.searchQuery = val;
        refresh?.();
      });
    }
  }
}
