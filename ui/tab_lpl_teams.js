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
import { getStageSignatures } from '../engine/stage_team_profile.js';
import { groupWorldbookPresets } from '../engine/worldbook_presets.js';
import { escapeHtml as esc } from './client_util.js';
import { renderTeamLogo } from './team_logo.js';

const clone = (value) => structuredClone(value);
const avg = (team) => Math.round(ROLES.reduce((sum, role) => sum + (team.players[role]?.ovr || 0), 0) / ROLES.length);
const teamHasProtagonist = (team) => Boolean(
  team && (
    ROLES.some((r) => team.players?.[r]?.isCustomProtagonist)
    || (team.bench || []).some((p) => p?.isCustomProtagonist)
  ),
);

export class TeamsTab {
  region = 'ALL';
  selected = '';
  editSide = null;
  tradeTeamA = '';
  tradeTeamB = '';
  tradeRole = 'Mid';
  propagateSeason = true;
  swapRoleA = 'Top';
  swapRoleB = 'Mid';
  benchTradeSource = '';
  benchTradeTargetTeam = '';
  benchTradeTargetSlot = 'Mid';

  render({ stage, stagePool, saved, presets }) {
    const groups = groupWorldbookPresets(presets, stage, saved.showCrossEraPresets, saved.currentDate);
    const visible = groups.filter((g) => {
      if (this.region === 'ALL') return true;
      if (this.region === 'INTL') return !['LPL', 'LCK', 'WILDCARD'].includes(g.region);
      return g.region === this.region;
    });
    const available = visible.flatMap((g) => g.presets);
    const allStagePresets = groups.flatMap((g) => g.presets);
    const picked = available.find((p) => p.preset_id === this.selected) ?? available[0];
    const selected = this.editSide ? (this.editSide === 'BLUE' ? saved.blueTeam : saved.redTeam) : picked;
    const team = selected && normalizeTeamProfile(this.editSide ? selected : saved.teamOverrides[selected.preset_id] ?? selected);

    if (!allStagePresets.some((p) => p.preset_id === this.tradeTeamA)) this.tradeTeamA = allStagePresets[0]?.preset_id || '';
    if (!allStagePresets.some((p) => p.preset_id === this.tradeTeamB) || this.tradeTeamB === this.tradeTeamA) {
      this.tradeTeamB = allStagePresets.find((p) => p.preset_id !== this.tradeTeamA)?.preset_id || '';
    }
    const tradeA = allStagePresets.find((p) => p.preset_id === this.tradeTeamA);
    const tradeB = allStagePresets.find((p) => p.preset_id === this.tradeTeamB);
    const effA = tradeA ? resolveEffectiveTeam(tradeA, saved.teamOverrides) : null;
    const effB = tradeB ? resolveEffectiveTeam(tradeB, saved.teamOverrides) : null;

    const tag = (id) => [saved.blueTeam, saved.redTeam].map((t, i) => t?.preset_id === id ? ` <small>${i === 0 ? '🟦 蓝方' : '🟥 红方'}</small>` : '').join('');
    const portraitsHtml = (sigs) => getStageSignatures(stagePool, sigs)
      .map((id) => `<img src="${esc(stagePool.byId[id].icon_url)}" width="26" height="26" loading="lazy" alt="${esc(stagePool.byId[id].name_cn)}" title="${esc(stagePool.byId[id].name_cn)}">`)
      .join('');

    const RESIDENCY_OPTS = ['LPL', 'LCK', 'EU', 'NA', 'LMS', 'VCS', 'WILDCARD'];
    const teamImportInfo = team ? evaluateImportRule(team, saved.currentDate) : null;
    const rows = team ? ROLES.map((role) => {
      const player = team.players[role];
      const rawRes = String(player.residency || team.region || 'LPL').toUpperCase();
      const effRes = getEffectiveResidency(player, team.region, saved.currentDate);
      const isImport = effRes !== (team.region || 'LPL');
      const portraits = portraitsHtml(player.signatures);
      const resOptLabel = (reg) => {
        if (reg === (team.region || 'LPL')) return `${reg}·本土`;
        if ((team.region || 'LPL') === 'LPL' && reg === 'LMS') return '港澳台·不占外援';
        return `${reg}·外援`;
      };
      return `<div class="mc-hub-roster"><b>${ROLE_LABELS_CN[role]}</b><input class="mc-input" name="${role}-ign" aria-label="${ROLE_LABELS_CN[role]}选手" value="${esc(player.ign)}" required maxlength="100"><input class="mc-input" name="${role}-ovr" type="number" aria-label="${ROLE_LABELS_CN[role]} OVR" min="60" max="99" value="${Number(player.ovr)}" required><select class="mc-select" name="${role}-residency" aria-label="${ROLE_LABELS_CN[role]}赛区归属">${RESIDENCY_OPTS.map((reg) => `<option value="${reg}" ${rawRes === reg ? 'selected' : ''}>${resOptLabel(reg)}</option>`).join('')}</select><input class="mc-input" name="${role}-signatures" aria-label="${ROLE_LABELS_CN[role]}招牌英雄" value="${esc(player.signatures.join(','))}"><div class="mc-hub-portraits"><span class="mc-res-tag ${isImport ? 'is-import' : 'is-resident'}">${isImport ? `外援·${esc(effRes)}` : (rawRes === 'LMS' && (team.region || 'LPL') === 'LPL' ? '港澳台·本土' : '本土')}</span>${portraits || '<small>本赛段无可用招牌</small>'}</div></div>`;
    }).join('') : '';

    const benchListHtml = team ? (team.bench.length ? team.bench.map((sub, idx) => `<div class="mc-bench-card">
      <div class="mc-bench-info">
        <strong>${sub.isCustomProtagonist ? '⭐ ' : ''}${esc(sub.ign)}${sub.isCustomProtagonist ? ' <small>自定义主角</small>' : ''}</strong>
        <small>位置 ${esc(ROLE_LABELS_CN[sub.role] || sub.role)}（同位置互换）· OVR ${Number(sub.ovr)} · ${getEffectiveResidency(sub, team.region, saved.currentDate) === (team.region || 'LPL') ? '本土' : `外援(${esc(sub.residency)})`}</small>
        <div class="mc-hub-portraits">${portraitsHtml(sub.signatures) || '<small>无当期招牌</small>'}</div>
      </div>
      <div class="mc-bench-actions">
        <button type="button" class="mc-tool-btn is-pick-ready" data-bench-promote="${idx}" data-bench-role="${esc(sub.role)}">⇅ 顶替首发${esc(ROLE_LABELS_CN[sub.role] || sub.role)}</button>
        <button type="button" class="mc-tool-btn" data-bench-remove="${idx}">✕</button>
      </div>
    </div>`).join('') : '<p class="mc-syscal-empty">暂无替补选手，可在下方添加替补（或在设置页创建自定义主角），队内可与相同位置首发随时互换。</p>') : '';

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

    const tradePanel = allStagePresets.length >= 2 ? `<section class="mc-hub-card mc-trade-panel">
      <div class="mc-trade-head">
        <h3>🔄 战队间模块化选手交换（严格受 LPL 官方转会期限制）</h3>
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
        <span class="mc-team-inline">${renderTeamLogo(effA, { size: 22 })}<b>${esc(effA.team_tag)}</b> ${ROLE_LABELS_CN[this.tradeRole]}：${esc(effA.players[this.tradeRole].ign)}（OVR ${effA.players[this.tradeRole].ovr}）</span>
        <strong>⇄</strong>
        <span class="mc-team-inline">${renderTeamLogo(effB, { size: 22 })}<b>${esc(effB.team_tag)}</b> ${ROLE_LABELS_CN[this.tradeRole]}：${esc(effB.players[this.tradeRole].ign)}（OVR ${effB.players[this.tradeRole].ovr}）</span>
      </div>` : ''}
      <details class="mc-trade-bench-box"><summary>🔁 跨队替补自由交换（将战队 A 替补席与战队 B 任意首发/替补互换）</summary>
        <div class="mc-trade-grid">
          <label>战队 A 替补<select class="mc-select" data-bench-trade-src>${benchOptionsA}</select></label>
          <label>战队 B 目标位<select class="mc-select" data-bench-trade-dst>${targetOptionsB}</select></label>
          <button type="button" class="mc-tool-btn is-pick-ready" data-bench-trade-exec ${activeWindow && effA?.bench?.length ? '' : 'disabled'}>⇄ 执行跨队替补交换</button>
        </div>
      </details>
      ${ledger.length ? `<div class="mc-trade-ledger"><small>近期调阵记录：${ledger.map((item) => esc(item.summary)).join(' ｜ ')}</small></div>` : ''}
    </section>` : '';

    return `<div class="mc-hub-actions"><button class="mc-tool-btn ${this.region === 'LPL' ? 'is-pick-ready' : ''}" data-team-region="LPL">LPL</button><button class="mc-tool-btn ${this.region === 'LCK' ? 'is-pick-ready' : ''}" data-team-region="LCK">LCK</button><button class="mc-tool-btn ${this.region === 'INTL' ? 'is-pick-ready' : ''}" data-team-region="INTL">欧美/港澳台/越南</button><button class="mc-tool-btn ${this.region === 'WILDCARD' ? 'is-pick-ready' : ''}" data-team-region="WILDCARD">外卡赛区</button><button class="mc-tool-btn ${this.region === 'ALL' ? 'is-pick-ready' : ''}" data-team-region="ALL">全部</button><button class="mc-tool-btn" data-team-edit="BLUE">自定义蓝方阵容</button><button class="mc-tool-btn" data-team-edit="RED">自定义红方阵容</button>${saved.currentDate ? `<small class="mc-team-date-pill">📅 按日历时间 ${esc(saved.currentDate)} 实时筛选存续与改名战队</small>` : ''}</div>
      ${tradePanel}
      <div class="mc-hub-team-layout"><div class="mc-hub-card mc-hub-team-list">${visible.length ? visible.map((g) => `<h3>${esc(g.label)}</h3><div class="mc-hub-team-matrix">${g.presets.map((p) => {
        const profile = resolveEffectiveTeam(p, saved.teamOverrides);
        const modified = Boolean(saved.teamOverrides[p.preset_id]);
        const impCheck = evaluateImportRule(profile, saved.currentDate);
        return `<button class="mc-tool-btn mc-team-card-btn ${picked?.preset_id === p.preset_id && !this.editSide ? 'is-pick-ready' : ''}" data-team-select="${esc(p.preset_id)}" title="${esc(p.lineage || '')}"><div class="mc-team-card-head">${renderTeamLogo(profile, { size: 30 })}<div><b>${esc(profile.team_tag)}</b>${modified ? ' <small>🔄已调阵</small>' : ''}${tag(p.preset_id)}<span>${esc(profile.team_name)}</span></div></div><small>${esc(profile.coach_name)} · Avg ${avg(profile)} · 外援 ${impCheck.importCount}/2${profile.bench.length ? ` · 替补${profile.bench.length}` : ''}</small>${p.active_from ? `<small class="mc-team-lineage">${esc(p.active_from)}~${esc(p.active_to)}</small>` : ''}</button>`;
      }).join('')}</div>`).join('') : '<p>本赛段没有该筛选的预设。可改用国际赛区，或自定义席位阵容。</p>'}</div>
      <section class="mc-hub-card">${!team ? '<p>请选择战队。</p>' : `<h3 class="mc-team-detail-head">${renderTeamLogo(team, { size: 38 })}<span>${this.editSide ? (this.editSide === 'BLUE' ? '自定义蓝方' : '自定义红方') : esc(team.team_name)}</span></h3>
      ${!this.editSide && (team.active_from || team.lineage) ? `<p class="mc-team-lineage-banner">📅 存续时间：<b>${esc(team.active_from || '')} 至 ${esc(team.active_to || '')}</b>${team.lineage ? ` ｜ 谱系与改名：${esc(team.lineage)}` : ''}</p>` : ''}
      ${teamImportInfo ? `<p class="mc-import-banner ${teamImportInfo.valid ? 'is-ok' : 'is-violation'}">${teamImportInfo.valid ? `🛡️ 拳头外援名额：<b>${teamImportInfo.importCount} / 2</b>（合规，单场首发最多 2 名非本赛区外援）` : `⚠️ 违反拳头外援规则：首发已含 <b>${teamImportInfo.importCount} / 2</b> 名外援，请换下外援！`}</p>` : ''}
      <form data-team-form="${esc(picked?.preset_id ?? '')}"><div class="mc-hub-actions"><label>简称 <input class="mc-input" name="tag" required maxlength="40" value="${esc(team.team_tag)}"></label><label>队名 <input class="mc-input" name="name" required maxlength="100" value="${esc(team.team_name)}"></label><label>教练 <input class="mc-input" name="coach" required maxlength="100" value="${esc(team.coach_name)}"></label><label>队标 URL（留空自动用官方队标） <input class="mc-input" name="logo_url" type="url" placeholder="https://..." value="${esc(team.logo_url || '')}"></label></div>
      <label>教练战术词条<textarea class="mc-textarea" name="worldbook" maxlength="2500">${esc(team.worldbook_entry)}</textarea></label>${rows}
      <small>头像按当前补丁过滤；招牌输入可填写档案中的标准英文 ID，以逗号或空格分隔。</small>
      <div class="mc-hub-actions mc-internal-swap-bar">
        <span>队内首发互换：</span>
        <select class="mc-select" data-internal-role="A">${ROLES.map((r) => `<option value="${r}" ${r === this.swapRoleA ? 'selected' : ''}>${ROLE_LABELS_CN[r]} (${esc(team.players[r].ign)})</option>`).join('')}</select>
        <span>⇄</span>
        <select class="mc-select" data-internal-role="B">${ROLES.map((r) => `<option value="${r}" ${r === this.swapRoleB ? 'selected' : ''}>${ROLE_LABELS_CN[r]} (${esc(team.players[r].ign)})</option>`).join('')}</select>
        <button type="button" class="mc-tool-btn" data-internal-swap>队内换位</button>
      </div>
      <div class="mc-hub-actions"><button type="submit" class="mc-tool-btn" value="SAVE">${this.editSide ? '保存为自定义阵容' : '保存本地覆写'}</button>
      ${this.editSide ? '<button type="button" class="mc-tool-btn" data-team-edit="">退出自定义</button>' : `<button type="button" class="mc-tool-btn" data-team-reset="${esc(picked.preset_id)}">恢复默认</button><button type="submit" class="mc-tool-btn" value="BLUE">设为本局蓝方</button><button type="submit" class="mc-tool-btn" value="RED">设为本局红方</button>`}</div></form>
      <div class="mc-bench-section">
        <h4>🪑 替补席管理（队内相同位置可随时互换）</h4>
        <div class="mc-bench-list">${benchListHtml}</div>
        <div class="mc-bench-add-row">
          <input class="mc-input" data-new-bench="ign" placeholder="新替补 ID（如 Clearlove7）" maxlength="100">
          <select class="mc-select" data-new-bench="role">${ROLES.map((r) => `<option value="${r}">${ROLE_LABELS_CN[r]}</option>`).join('')}</select>
          <input class="mc-input" data-new-bench="ovr" type="number" min="60" max="99" value="85" title="OVR">
          <select class="mc-select" data-new-bench="residency" title="赛区归属">${RESIDENCY_OPTS.map((reg) => `<option value="${reg}" ${reg === (team.region || 'LPL') ? 'selected' : ''}>${reg === (team.region || 'LPL') ? `${reg}·本土` : ((team.region || 'LPL') === 'LPL' && reg === 'LMS' ? '港澳台·不占外援' : `${reg}·外援`)}</option>`).join('')}</select>
          <input class="mc-input" data-new-bench="signatures" placeholder="招牌 ID 如 LeeSin,Elise">
          <button type="button" class="mc-tool-btn is-pick-ready" data-bench-add>➕ 加入替补</button>
        </div>
      </div>`}</section></div>`;
  }

  bind(root, { saved, stage, timeline = [], presets, allPresets, champions, setDate, refresh, notify, persist, setTeam }) {
    const seasonPresets = Array.isArray(allPresets) && allPresets.length ? allPresets : presets;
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
      const base = presets.find((p) => p.preset_id === id);
      return base ? resolveEffectiveTeam(base, saved.teamOverrides) : null;
    };

    for (const button of root.querySelectorAll('[data-team-region]')) button.onclick = () => { this.region = button.dataset.teamRegion; this.editSide = null; refresh(); };
    for (const button of root.querySelectorAll('[data-team-select]')) button.onclick = () => { this.selected = button.dataset.teamSelect; this.editSide = null; refresh(); };
    for (const button of root.querySelectorAll('[data-team-edit]')) button.onclick = () => { this.editSide = button.dataset.teamEdit || null; refresh(); };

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
      const signatures = [...new Set(String(root.querySelector('[data-new-bench="signatures"]')?.value || '').split(/[,，\s]+/).filter(Boolean))];
      if (!ign) { notify('请填写替补选手 ID。'); return; }
      const unknown = signatures.filter((c) => !Object.hasOwn(champions, c));
      if (unknown.length) { notify(`未知英雄 ID：${unknown.join('、')}`); return; }
      current.bench.push({ ign, role, ovr, residency, signatures });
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
        : resolveEffectiveTeam(presets.find((p) => p.preset_id === id), saved.teamOverrides);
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
          signatures: [...new Set(text(`${role}-signatures`).split(/[,，\s]+/).filter(Boolean))],
        }];
      });
      const unknown = playerRows.flatMap(([, p]) => p.signatures).filter((champion) => !Object.hasOwn(champions, champion));
      if (unknown.length) { notify(`未知英雄 ID：${[...new Set(unknown)].join('、')}`); return; }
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
