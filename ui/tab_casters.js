import { CASTER_PAIRINGS, CASTERS_BY_ID, normalizeCasterPreferences } from '../engine/caster_data.js';
import {
  getAllCasterArchiveEntries,
  getCasterArchiveEntry,
  getHiddenBucketForDate,
  getHiddenCasterCalendarEvents,
} from '../engine/caster_calendar.js';
import { bindCommittedSearch, escapeHtml as esc } from './client_util.js';

const SEASON_FILTERS = Object.freeze([
  ['ALL', '全部'],
  ['S6', 'S6'],
  ['S7', 'S7'],
  ['S8', 'S8'],
  ['S9', 'S9'],
]);

const REGION_FILTERS = Object.freeze([
  ['ALL', '全部'],
  ['LPL', 'LPL'],
  ['INTL', '外区'],
  ['LEC', 'LEC'],
  ['LCS', 'LCS'],
  ['LCK', 'LCK'],
  ['LMS', 'LMS'],
]);

const ROLE_LABELS = Object.freeze({
  play_by_play: '控场解说',
  color_analyst: '战术分析',
  guest_pro: '特邀嘉宾',
});

const MILESTONE_TYPE_LABELS = Object.freeze({
  debut: '首秀',
  farewell: '告别',
  milestone: '里程碑',
});

const MILESTONE_TYPE_ICONS = Object.freeze({
  debut: '🎬',
  farewell: '👋',
  milestone: '◆',
});

const BUCKET_BADGE_LABELS = Object.freeze({
  PRE_S6: '🔒 隐形日历 · 2016前历史 (PRE_S6)',
  FUTURE_S10_PLUS: '🔒 隐形日历 · 未开放赛段 (FUTURE_S10_PLUS)',
});

function isValidIsoDateStrict(value) {
  const str = String(value || '').trim();
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

function formatPairingMembers(members = []) {
  return members.map((id) => CASTERS_BY_ID[id]?.name || id).join(' + ');
}

function formatCareerSpan(entry) {
  const status = entry?.careerStatus;
  if (status?.spanLabel) return status.spanLabel;
  const seasons = Array.isArray(entry?.seasons) ? entry.seasons : [];
  if (!seasons.length) return '未标注';
  return `${seasons[0]} 起`;
}

function renderCareerStatusPill(entry) {
  const status = entry?.careerStatus;
  if (!status) return '';
  if (status.isRetired) {
    return `<span class="mc-casters-retired-pill">${esc(status.statusBadge)}</span>`;
  }
  return '<span class="mc-casters-active-pill">未退役</span>';
}

export class CastersTab {
  season = 'ALL';
  region = 'ALL';
  searchQuery = '';
  showHidden = false;
  selectedId = '';
  editOpen = false;
  statusMessage = '';
  statusTone = 'ok';
  milestoneDraft = { casterId: '', date: '', type: 'milestone', label: '', detail: '' };

  selectCaster(casterId) {
    const clean = String(casterId || '').trim();
    if (!clean) return;
    this.season = 'ALL';
    this.region = 'ALL';
    this.searchQuery = '';
    this.showHidden = false;
    this.selectedId = clean;
    this.statusMessage = '';
  }

  #setStatus(message, tone = 'ok') {
    this.statusMessage = message;
    this.statusTone = tone;
  }

  #renderHiddenView(hiddenEvents) {
    const preS6 = hiddenEvents.filter((ev) => ev.hiddenCalendarBucket === 'PRE_S6');
    const future = hiddenEvents.filter((ev) => ev.hiddenCalendarBucket === 'FUTURE_S10_PLUS');

    const renderGroup = (title, subtitle, items, bucketKey) => `
      <section class="mc-casters-hidden-group is-${bucketKey.toLowerCase()}">
        <div class="mc-casters-hidden-group-head">
          <h4>${esc(title)}</h4>
          <span class="mc-casters-count-pill">${items.length} 条</span>
        </div>
        <p class="mc-casters-hidden-sub">${esc(subtitle)}</p>
        ${items.length
          ? `<div class="mc-casters-hidden-list">
              ${items.map((ev) => `
                <article class="mc-casters-hidden-item">
                  <div class="mc-casters-hidden-date">
                    <strong>${ev.approx ? '约 ' : ''}${esc(ev.date)}</strong>
                    <span class="mc-casters-type-pill is-${esc(ev.type)}">${MILESTONE_TYPE_ICONS[ev.type] || '◆'} ${esc(MILESTONE_TYPE_LABELS[ev.type] || ev.type)}</span>
                    ${ev.isCustom ? '<span class="mc-casters-custom-pill">自定义</span>' : ''}
                  </div>
                  <div class="mc-casters-hidden-body">
                    <div class="mc-casters-hidden-title">
                      <strong>${esc(ev.casterName)}</strong>
                      ${ev.casterRegion ? `<span class="mc-casters-reg-tag is-reg-${esc(String(ev.casterRegion).toLowerCase())}">${esc(ev.casterRegion)}</span>` : ''}
                      <span class="mc-casters-hidden-label">${esc(ev.label)}</span>
                    </div>
                    ${ev.detail ? `<p class="mc-casters-hidden-detail">${esc(ev.detail)}</p>` : ''}
                  </div>
                  <div class="mc-casters-hidden-actions">
                    <button type="button" class="mc-tool-btn is-pick-ready" data-caster-goto="${esc(ev.casterId)}">查看档案 →</button>
                    ${ev.isCustom ? `<button type="button" class="mc-tool-btn mc-casters-del-btn" data-caster-del-milestone="${esc(ev.id)}">删除</button>` : ''}
                  </div>
                </article>
              `).join('')}
            </div>`
          : '<p class="mc-syscal-empty">该分区暂无隐形日历标注。</p>'}
      </section>
    `;

    return `<div class="mc-casters-hidden-view">
      <div class="mc-casters-hidden-banner">
        <div>
          <strong>🔒 隐形日历标注归档</strong>
          <small>超出 S6–S9 主日历范围（2016-01-01 ~ 2019-12-31）的历史出道与待开放赛段节点仅在此展示，不会泄漏至主日历网格。</small>
        </div>
        <button type="button" class="mc-tool-btn" data-caster-toggle-hidden>← 返回解说档案</button>
      </div>
      ${renderGroup('PRE_S6 · S6 以前历史出道', '早于 2016-01-01 的早期解说出道与历史里程碑记录。', preS6, 'PRE_S6')}
      ${renderGroup('FUTURE_S10_PLUS · S10 及以后待开放', '晚于 2019-12-31 的未来或待开放赛段节点（含自定义标注）。', future, 'FUTURE_S10_PLUS')}
    </div>`;
  }

  #renderDetailPane(picked, prefs) {
    if (!picked) {
      return '<section class="mc-hub-card mc-casters-detail"><p class="mc-syscal-empty">没有匹配的解说档案，可调整筛选条件或清空搜索框。</p></section>';
    }

    if (this.milestoneDraft.casterId !== picked.id) {
      this.milestoneDraft = { casterId: picked.id, date: '', type: 'milestone', label: '', detail: '' };
    }

    const baseEntry = getCasterArchiveEntry(picked.id, { casterOverrides: null, customMilestones: [] }) || picked;
    const isPreferredCaster = prefs.preferredCasterIds.includes(picked.id);
    const preferredFull = prefs.preferredCasterIds.length >= 3 && !isPreferredCaster;

    const debutHtml = picked.debutDate
      ? `<div class="mc-casters-debut-bar ${picked.debutInMainCalendar ? 'is-visible' : 'is-hidden'}">
          <div>
            <span class="mc-casters-debut-kicker">解说首秀档案 · 已写入主控日历隐藏层</span>
            <strong>${picked.debutApprox ? '约 ' : ''}${esc(picked.debutDate)}${picked.debutLabel ? ` · ${esc(picked.debutLabel)}` : ''}</strong>
            ${picked.debutInMainCalendar ? `<button type="button" class="mc-tool-btn mc-casters-jump-btn" data-caster-jump-date="${esc(picked.debutDate)}">查看该日赛历</button>` : ''}
          </div>
          <span class="mc-casters-hidden-note">不在前台日历展示</span>
        </div>`
      : '<div class="mc-casters-debut-bar is-empty"><span>暂无明确首秀日期记录，可在下方补充至主控日历隐藏层。</span></div>';

    const seasonNotesRows = ['S6', 'S7', 'S8', 'S9']
      .map((s) => ({ season: s, note: picked.seasonNotes?.[s] || null }))
      .filter((item) => item.note);

    const allMilestones = [
      ...(picked.visibleMilestones || []).map((m) => ({ ...m, isHidden: false })),
      ...(picked.hiddenMilestones || []).map((m) => ({ ...m, isHidden: true })),
    ].sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));

    const pairingsHtml = picked.pairings?.length
      ? picked.pairings.map((p) => {
          const isDefault = prefs.preferredPairingId === p.id;
          return `<div class="mc-casters-pairing-row ${isDefault ? 'is-default' : ''}">
            <div class="mc-casters-pairing-info">
              <strong>${esc(p.label)}</strong>
              <small>${esc(p.region === 'INTL' ? '国际赛搭档' : 'LPL 官方搭档')} · ${esc(formatPairingMembers(p.members))}</small>
            </div>
            <button type="button" class="mc-tool-btn ${isDefault ? 'is-pick-ready' : ''}" data-caster-set-pairing="${esc(p.id)}">${isDefault ? '取消默认搭档' : '★ 设为默认搭档'}</button>
          </div>`;
        }).join('')
      : '<p class="mc-syscal-empty">暂无预设黄金搭档，可使用上方「★ 优先上席」加入常驻解说。</p>';

    const overrideCatchphrases = Array.isArray(picked.catchphrases) ? picked.catchphrases.join('\n') : '';

    return `<section class="mc-hub-card mc-casters-detail">
      <header class="mc-casters-hero">
        <div class="mc-casters-hero-main">
          <div class="mc-casters-avatar" aria-hidden="true">${esc(String(picked.name || '?').slice(0, 1))}</div>
          <div class="mc-casters-identity">
            <div class="mc-casters-badges">
              <span class="mc-casters-reg-tag is-reg-${esc(String(picked.region || '').toLowerCase())}">${esc(picked.region)}</span>
              <span class="mc-casters-role-pill">${esc(ROLE_LABELS[picked.role] || picked.role)}</span>
              <span class="mc-casters-season-pill">${esc(formatCareerSpan(picked))}</span>
              ${renderCareerStatusPill(picked)}
              ${picked.isOverridden ? '<span class="mc-casters-custom-pill">已自定义</span>' : ''}
            </div>
            <h3 class="mc-casters-name">
              <span>${esc(picked.name)}</span>
              ${picked.nickname && picked.nickname !== picked.name ? `<small class="mc-casters-nick">${esc(picked.nickname)}</small>` : ''}
            </h3>
            <p class="mc-casters-display-sub">
              ${esc(picked.displayName || picked.name)}
              ${picked.intlAlias ? `<span class="mc-casters-intl-alias"> / ${esc(picked.intlAlias)}</span>` : ''}
            </p>
          </div>
        </div>
        <div class="mc-casters-hero-meta mc-casters-career-status">
          <small>解说生涯状态</small>
          ${picked.careerStatus?.isRetired
            ? `<div class="mc-casters-career-main is-retired"><strong>${esc(picked.careerStatus.statusBadge)}</strong>${picked.careerStatus.retiredDate ? `<span>${esc(picked.careerStatus.retiredDate)}</span>` : ''}</div>
               ${picked.careerStatus.retiredNote ? `<small class="mc-casters-career-note">${esc(picked.careerStatus.retiredNote)}</small>` : ''}`
            : `<div class="mc-casters-career-main is-active"><strong>未退役</strong><span>${esc(picked.careerStatus?.spanLabel || '')}</span></div>
               <small class="mc-casters-career-note">持续活跃（未设 S9 退役标号）</small>`}
        </div>
      </header>

      ${debutHtml}

      <div class="mc-casters-profile-grid">
        <div class="mc-casters-info-card">
          <h4>🎙️ 解说风格与 BP 视角</h4>
          <p class="mc-casters-text">${esc(picked.styleSummary || '暂无风格摘要')}</p>
          <div class="mc-casters-lens"><strong>BP 切入视角：</strong>${esc(picked.draftLens || '暂无')}</div>
          ${picked.innovationReaction ? `<div class="mc-casters-lens"><strong>科研配装反应：</strong>${esc(picked.innovationReaction)}</div>` : ''}
          ${Array.isArray(picked.catchphrases) && picked.catchphrases.length
            ? `<div class="mc-casters-quotes">${picked.catchphrases.map((q) => `<blockquote>“${esc(q)}”</blockquote>`).join('')}</div>`
            : ''}
        </div>

        <div class="mc-casters-info-card">
          <h4>📺 各赛季代表事件</h4>
          ${seasonNotesRows.length
            ? `<div class="mc-casters-season-notes">
                ${seasonNotesRows.map(({ season, note }) => `
                  <div class="mc-casters-sn-row">
                    <span class="mc-casters-sn-tag">${esc(season)}</span>
                    <div class="mc-casters-sn-body">
                      <strong>${esc(note.signatureEvent || note.debutLabel || `${season} 赛季活跃`)}</strong>
                      ${note.voiceTag ? `<small>声线标签：${esc(note.voiceTag)}</small>` : ''}
                    </div>
                  </div>
                `).join('')}
              </div>`
            : '<p class="mc-syscal-empty">暂无分赛季代表事件记录。</p>'}
        </div>
      </div>

      <section class="mc-casters-section">
        <div class="mc-casters-section-head">
          <h4>🗓️ 首秀与里程碑节点（共 ${allMilestones.length} 条）</h4>
        </div>
        ${allMilestones.length
          ? `<div class="mc-casters-milestone-list">
              ${allMilestones.map((m) => `
                <div class="mc-casters-milestone-row ${m.isHidden ? 'is-hidden' : 'is-visible'}">
                  <div class="mc-casters-ms-date">
                    <strong>${m.approx ? '约 ' : ''}${esc(m.date)}</strong>
                    <span class="mc-casters-type-pill is-${esc(m.type)}">${MILESTONE_TYPE_ICONS[m.type] || '◆'} ${esc(MILESTONE_TYPE_LABELS[m.type] || m.type)}</span>
                    ${m.isCustom ? '<span class="mc-casters-custom-pill">自定义</span>' : ''}
                  </div>
                  <div class="mc-casters-ms-body">
                    <strong>${esc(m.label)}</strong>
                    ${m.detail ? `<small>${esc(m.detail)}</small>` : ''}
                  </div>
                  <div class="mc-casters-ms-actions">
                    ${m.isCustom
                      ? `<button type="button" class="mc-tool-btn mc-casters-del-btn" data-caster-del-milestone="${esc(m.id)}">删除</button>`
                      : ''}
                  </div>
                </div>
              `).join('')}
            </div>`
          : '<p class="mc-syscal-empty">暂无首秀或里程碑记录，可通过下方表单补充。</p>'}

        <form class="mc-casters-ms-form" data-caster-milestone-form="${esc(picked.id)}">
          <div class="mc-casters-ms-form-title">➕ 新增自定义首秀 / 里程碑标注</div>
          <div class="mc-casters-ms-form-grid">
            <label>日期（任意 ISO）
              <input class="mc-input" type="text" inputmode="numeric" name="date" placeholder="如 2014-05-01 / 2017-08-01 / 2021-01-10" value="${esc(this.milestoneDraft.date)}" required>
            </label>
            <label>类型
              <select class="mc-select" name="type">
                <option value="debut" ${this.milestoneDraft.type === 'debut' ? 'selected' : ''}>首秀</option>
                <option value="milestone" ${this.milestoneDraft.type === 'milestone' ? 'selected' : ''}>里程碑</option>
                <option value="farewell" ${this.milestoneDraft.type === 'farewell' ? 'selected' : ''}>告别</option>
              </select>
            </label>
            <label>标题
              <input class="mc-input" type="text" name="label" maxlength="120" placeholder="如：首次解说关键淘汰赛" value="${esc(this.milestoneDraft.label)}" required>
            </label>
          </div>
          <label class="mc-casters-ms-detail-label">说明（选填）
            <input class="mc-input" type="text" name="detail" maxlength="600" placeholder="补充赛事背景或个人备注；超出 2016-01-01 ~ 2019-12-31 自动归入隐形日历标注" value="${esc(this.milestoneDraft.detail)}">
          </label>
          <div class="mc-casters-ms-form-foot">
            <small>所有个人首秀/里程碑统一归档至主控日历隐藏层，不在前台日历显示。</small>
            <button type="submit" class="mc-lock-btn is-gold-cta">新增标注</button>
          </div>
        </form>
      </section>

      <section class="mc-casters-section mc-casters-bp-link">
        <div class="mc-casters-section-head">
          <h4>🔗 BP 后解说席互通与偏好设置</h4>
          <button type="button" class="mc-tool-btn ${isPreferredCaster ? 'is-pick-ready' : ''}" data-caster-toggle-prefer="${esc(picked.id)}" ${preferredFull ? 'title="最多同时选择 3 位优先上席解说"' : ''}>
            ${isPreferredCaster ? `★ 取消优先上席（${prefs.preferredCasterIds.length}/3）` : `★ 优先上席（${prefs.preferredCasterIds.length}/3）`}
          </button>
        </div>
        <div class="mc-casters-pairings-list">${pairingsHtml}</div>

        <details class="mc-casters-edit-fold" data-caster-edit-fold ${this.editOpen ? 'open' : ''}>
          <summary>✏️ 编辑解说人设与点评风格${picked.isOverridden ? '（已自定义）' : ''}</summary>
          <form class="mc-casters-edit-form" data-caster-override-form="${esc(picked.id)}">
            <div class="mc-casters-edit-grid">
              <label>外号 / 简称 (nickname)
                <input class="mc-input" type="text" name="nickname" maxlength="80" value="${esc(picked.nickname || '')}" placeholder="${esc(baseEntry.nickname || '')}">
              </label>
              <label>解说风格摘要 (styleSummary)
                <textarea class="mc-textarea" name="styleSummary" rows="2" maxlength="500" placeholder="${esc(baseEntry.styleSummary || '')}">${esc(picked.styleSummary || '')}</textarea>
              </label>
              <label>BP 切入视角 (draftLens)
                <textarea class="mc-textarea" name="draftLens" rows="2" maxlength="500" placeholder="${esc(baseEntry.draftLens || '')}">${esc(picked.draftLens || '')}</textarea>
              </label>
              <label>非常规配装/科研反应 (innovationReaction)
                <textarea class="mc-textarea" name="innovationReaction" rows="2" maxlength="500" placeholder="${esc(baseEntry.innovationReaction || '')}">${esc(picked.innovationReaction || '')}</textarea>
              </label>
            </div>
            <label>经典语感 / 口头禅（每行一句）
              <textarea class="mc-textarea" name="catchphrases" rows="3" maxlength="1000" placeholder="每行一句口头禅或代表语感">${esc(overrideCatchphrases)}</textarea>
            </label>
            <div class="mc-casters-edit-foot">
              <button type="button" class="mc-tool-btn" data-caster-reset-override="${esc(picked.id)}" ${picked.isOverridden ? '' : 'disabled'}>↺ 恢复默认</button>
              <button type="submit" class="mc-lock-btn is-gold-cta">💾 保存人设与风格</button>
            </div>
          </form>
        </details>
      </section>
    </section>`;
  }

  render({ casterPreferences = null } = {}) {
    const prefs = normalizeCasterPreferences(casterPreferences);
    const entries = getAllCasterArchiveEntries({
      season: this.season === 'ALL' ? null : this.season,
      region: this.region === 'ALL' ? null : this.region,
      search: this.searchQuery,
      casterOverrides: prefs.casterOverrides,
      customMilestones: prefs.customMilestones,
    });
    const hiddenEvents = getHiddenCasterCalendarEvents({ customMilestones: prefs.customMilestones });
    const picked = entries.find((e) => e.id === this.selectedId) ?? entries[0] ?? null;
    if (picked) this.selectedId = picked.id;

    const defaultPairing = prefs.preferredPairingId
      ? CASTER_PAIRINGS.find((p) => p.id === prefs.preferredPairingId)
      : null;

    const topBarHtml = `<div class="mc-cal-topbar mc-casters-topbar">
      <div class="mc-casters-filters-row">
        <div class="mc-cal-subtabs mc-casters-filter-group" role="tablist" aria-label="解说赛季筛选">
          ${SEASON_FILTERS.map(([id, label]) => `<button type="button" class="mc-cal-subtab ${this.season === id ? 'is-active' : ''}" data-caster-season="${id}">${label}</button>`).join('')}
        </div>
        <div class="mc-cal-subtabs mc-casters-filter-group" role="tablist" aria-label="解说赛区筛选">
          ${REGION_FILTERS.map(([id, label]) => `<button type="button" class="mc-cal-subtab ${this.region === id ? 'is-active' : ''}" data-caster-region="${id}">${label}</button>`).join('')}
        </div>
      </div>
      <div class="mc-casters-topbar-right">
        <button type="button" class="mc-tool-btn mc-casters-hidden-toggle" data-caster-open-hidden title="查看不在主日历展示的解说首秀与待开放节点">🔒 隐形日历标注 <span class="mc-casters-count-pill">${hiddenEvents.length}</span></button>
        <input type="search" class="mc-search-input mc-caster-search-input" data-caster-search placeholder="搜索解说 / 外号 / 英文名 / 语感..." value="${esc(this.searchQuery)}">
      </div>
    </div>`;

    const statusHtml = this.statusMessage
      ? `<div class="mc-casters-status is-${esc(this.statusTone)}" role="status">${esc(this.statusMessage)}</div>`
      : '';

    const prefSummaryHtml = (defaultPairing || prefs.preferredCasterIds.length)
      ? `<div class="mc-casters-pref-bar">
          ${defaultPairing ? `<span class="mc-casters-pref-pill">★ 默认搭档：<b>${esc(defaultPairing.label)}</b></span>` : ''}
          ${prefs.preferredCasterIds.length ? `<span class="mc-casters-pref-pill">★ 优先上席：<b>${esc(formatPairingMembers(prefs.preferredCasterIds))}</b> (${prefs.preferredCasterIds.length}/3)</span>` : ''}
          <small>导出 BP 后解说脚本时自动应用（仍严格遵守当期防穿越校验）。</small>
        </div>`
      : '';

    const bodyHtml = this.showHidden
      ? this.#renderHiddenView(hiddenEvents)
      : `<div class="mc-casters-layout">
          <aside class="mc-hub-card mc-casters-list" aria-label="解说列表">
            <div class="mc-casters-list-head">
              <strong>解说名录</strong>
              <small>${entries.length} 位</small>
            </div>
            ${entries.length
              ? `<div class="mc-casters-card-stack">
                  ${entries.map((entry) => {
                    const isSelected = picked?.id === entry.id;
                    const isPreferred = prefs.preferredCasterIds.includes(entry.id);
                    const inDefaultPair = Boolean(defaultPairing?.members?.includes(entry.id));
                    return `<button type="button" class="mc-caster-list-card ${isSelected ? 'is-selected' : ''}" data-caster-select="${esc(entry.id)}" aria-pressed="${isSelected}">
                      <div class="mc-caster-list-top">
                        <div class="mc-caster-list-names">
                          <strong>${esc(entry.name)}</strong>
                          ${entry.intlAlias ? `<small class="mc-casters-intl-alias">${esc(entry.intlAlias)}</small>` : ''}
                        </div>
                        <span class="mc-casters-reg-tag is-reg-${esc(String(entry.region || '').toLowerCase())}">${esc(entry.region)}</span>
                      </div>
                      <div class="mc-caster-list-sub">${esc(entry.nickname || entry.displayName || '')}</div>
                      <div class="mc-caster-list-tags">
                        <span class="mc-casters-mini-tag">${esc(ROLE_LABELS[entry.role] || entry.role)}</span>
                        <span class="mc-casters-mini-tag">${esc(formatCareerSpan(entry))}</span>
                        ${renderCareerStatusPill(entry)}
                        ${entry.isOverridden ? '<span class="mc-casters-custom-pill">已自定义</span>' : ''}
                        ${inDefaultPair ? '<span class="mc-casters-star-pill">★默认搭档</span>' : ''}
                        ${isPreferred ? '<span class="mc-casters-star-pill">★优先</span>' : ''}
                      </div>
                    </button>`;
                  }).join('')}
                </div>`
              : '<p class="mc-syscal-empty">无匹配解说。</p>'}
          </aside>
          ${this.#renderDetailPane(picked, prefs)}
        </div>`;

    return `<div class="mc-casters-workspace">
      ${topBarHtml}
      ${prefSummaryHtml}
      ${statusHtml}
      ${bodyHtml}
    </div>`;
  }

  bind(root, { casterPreferences = null, onSaveCasterPreferences, onJumpToDate, refresh, notify }) {
    if (!root) return;
    const prefs = normalizeCasterPreferences(casterPreferences);
    const savePrefs = (next, message = '', tone = 'ok') => {
      if (message) this.#setStatus(message, tone);
      if (onSaveCasterPreferences) {
        onSaveCasterPreferences(normalizeCasterPreferences(next));
      } else {
        refresh?.();
      }
      if (message && notify) notify(message);
    };

    root.querySelectorAll?.('[data-caster-season]').forEach((btn) => {
      btn.onclick = () => {
        this.season = btn.dataset.casterSeason || 'ALL';
        this.showHidden = false;
        this.statusMessage = '';
        refresh?.();
      };
    });
    root.querySelectorAll?.('[data-caster-region]').forEach((btn) => {
      btn.onclick = () => {
        this.region = btn.dataset.casterRegion || 'ALL';
        this.showHidden = false;
        this.statusMessage = '';
        refresh?.();
      };
    });

    const searchInput = root.querySelector?.('[data-caster-search]');
    if (searchInput) {
      bindCommittedSearch(searchInput, (val) => {
        this.searchQuery = val;
        this.showHidden = false;
        refresh?.();
      });
    }

    root.querySelectorAll?.('[data-caster-toggle-hidden]').forEach((btn) => {
      btn.onclick = () => {
        this.showHidden = !this.showHidden;
        this.statusMessage = '';
        refresh?.();
      };
    });
    root.querySelector?.('[data-caster-open-hidden]')?.addEventListener('click', () => {
      this.showHidden = true;
      this.statusMessage = '';
      refresh?.();
    });

    root.querySelectorAll?.('[data-caster-select]').forEach((btn) => {
      btn.onclick = () => {
        this.selectedId = btn.dataset.casterSelect || '';
        this.showHidden = false;
        this.statusMessage = '';
        refresh?.();
      };
    });
    root.querySelectorAll?.('[data-caster-goto]').forEach((btn) => {
      btn.onclick = () => {
        this.selectCaster(btn.dataset.casterGoto || '');
        refresh?.();
      };
    });

    root.querySelectorAll?.('[data-caster-jump-date]').forEach((btn) => {
      btn.onclick = () => {
        const targetDate = btn.dataset.casterJumpDate || '';
        if (targetDate && onJumpToDate) onJumpToDate(targetDate);
      };
    });

    root.querySelectorAll?.('[data-caster-del-milestone]').forEach((btn) => {
      btn.onclick = () => {
        const targetId = btn.dataset.casterDelMilestone || '';
        if (!targetId) return;
        const nextMilestones = prefs.customMilestones.filter((m) => m.id !== targetId);
        savePrefs(
          { ...prefs, customMilestones: nextMilestones },
          '已删除该条自定义里程碑标注。',
        );
      };
    });

    root.querySelectorAll?.('[data-caster-set-pairing]').forEach((btn) => {
      btn.onclick = () => {
        const pid = btn.dataset.casterSetPairing || '';
        if (!pid) return;
        const isClearing = prefs.preferredPairingId === pid;
        const pairing = CASTER_PAIRINGS.find((p) => p.id === pid);
        savePrefs(
          { ...prefs, preferredPairingId: isClearing ? '' : pid },
          isClearing
            ? '已取消默认解说搭档偏好。'
            : `已将「${pairing?.label || pid}」设为 BP 后解说默认搭档。`,
        );
      };
    });

    root.querySelectorAll?.('[data-caster-toggle-prefer]').forEach((btn) => {
      btn.onclick = () => {
        const cid = btn.dataset.casterTogglePrefer || '';
        if (!cid) return;
        const exists = prefs.preferredCasterIds.includes(cid);
        if (!exists && prefs.preferredCasterIds.length >= 3) {
          const msg = '优先上席解说最多选择 3 人，请先取消一位后再添加。';
          this.#setStatus(msg, 'warn');
          notify?.(msg);
          refresh?.();
          return;
        }
        const nextIds = exists
          ? prefs.preferredCasterIds.filter((id) => id !== cid)
          : [...prefs.preferredCasterIds, cid];
        const casterName = CASTERS_BY_ID[cid]?.name || cid;
        savePrefs(
          { ...prefs, preferredCasterIds: nextIds },
          exists
            ? `已取消「${casterName}」的优先上席标记。`
            : `已将「${casterName}」设为优先上席解说（${nextIds.length}/3）。`,
        );
      };
    });

    const editFold = root.querySelector?.('[data-caster-edit-fold]');
    editFold?.addEventListener('toggle', (e) => {
      this.editOpen = Boolean(e.currentTarget?.open);
    });

    root.querySelector?.('[data-caster-reset-override]')?.addEventListener('click', (e) => {
      const cid = e.currentTarget?.dataset?.casterResetOverride || '';
      if (!cid) return;
      const nextOverrides = { ...prefs.casterOverrides };
      delete nextOverrides[cid];
      this.editOpen = false;
      savePrefs(
        { ...prefs, casterOverrides: nextOverrides },
        `已恢复「${CASTERS_BY_ID[cid]?.name || cid}」的默认解说人设与风格。`,
      );
    });

    const msForm = root.querySelector?.('[data-caster-milestone-form]');
    if (msForm) {
      const syncDraft = () => {
        this.milestoneDraft = {
          casterId: msForm.dataset.casterMilestoneForm || this.selectedId,
          date: String(msForm.querySelector('[name="date"]')?.value || ''),
          type: String(msForm.querySelector('[name="type"]')?.value || 'milestone'),
          label: String(msForm.querySelector('[name="label"]')?.value || ''),
          detail: String(msForm.querySelector('[name="detail"]')?.value || ''),
        };
      };
      msForm.querySelectorAll('input, select').forEach((el) => {
        el.addEventListener('input', syncDraft);
        el.addEventListener('change', syncDraft);
      });
      msForm.onsubmit = (e) => {
        e.preventDefault();
        const casterId = msForm.dataset.casterMilestoneForm || '';
        const date = String(msForm.querySelector('[name="date"]')?.value || '').trim();
        const type = String(msForm.querySelector('[name="type"]')?.value || 'milestone').trim();
        const label = String(msForm.querySelector('[name="label"]')?.value || '').trim();
        const detail = String(msForm.querySelector('[name="detail"]')?.value || '').trim();
        if (!isValidIsoDateStrict(date)) {
          const msg = '请输入有效的 ISO 日期（格式 YYYY-MM-DD，例如 2014-05-01、2017-08-01 或 2021-01-10）。';
          this.#setStatus(msg, 'warn');
          notify?.(msg);
          refresh?.();
          return;
        }
        if (!label) {
          const msg = '请填写里程碑标题。';
          this.#setStatus(msg, 'warn');
          notify?.(msg);
          refresh?.();
          return;
        }
        const bucket = getHiddenBucketForDate(date);
        const newItem = {
          id: `custom_${casterId}_${date}_${type}_${Date.now()}`,
          casterId,
          date,
          type,
          label,
          detail,
          isCustom: true,
        };
        this.milestoneDraft = { casterId, date: '', type: 'milestone', label: '', detail: '' };
        const msg = bucket === 'PRE_S6'
          ? `已新增「${label}」（${date}）：超出 2016–2019 主日历范围，已自动归入「🔒 隐形日历 · PRE_S6」。`
          : bucket === 'FUTURE_S10_PLUS'
            ? `已新增「${label}」（${date}）：超出 2016–2019 主日历范围，已自动归入「🔒 隐形日历 · FUTURE_S10_PLUS」。`
            : `已新增「${label}」（${date}）：已保存至解说档案；主日历前台不展示个人解说节点。`;
        savePrefs(
          { ...prefs, customMilestones: [...prefs.customMilestones, newItem] },
          msg,
          bucket ? 'warn' : 'ok',
        );
      };
    }

    const overrideForm = root.querySelector?.('[data-caster-override-form]');
    if (overrideForm) {
      overrideForm.onsubmit = (e) => {
        e.preventDefault();
        const cid = overrideForm.dataset.casterOverrideForm || '';
        if (!cid) return;
        const base = CASTERS_BY_ID[cid];
        if (!base) return;
        const readStr = (name) => String(overrideForm.querySelector(`[name="${name}"]`)?.value || '').trim();
        const nickname = readStr('nickname');
        const styleSummary = readStr('styleSummary');
        const draftLens = readStr('draftLens');
        const innovationReaction = readStr('innovationReaction');
        const catchphrases = String(overrideForm.querySelector('[name="catchphrases"]')?.value || '')
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean);

        const patch = {};
        if (nickname && nickname !== base.nickname) patch.nickname = nickname;
        if (styleSummary && styleSummary !== base.styleSummary) patch.styleSummary = styleSummary;
        if (draftLens && draftLens !== base.draftLens) patch.draftLens = draftLens;
        if (innovationReaction && innovationReaction !== base.innovationReaction) patch.innovationReaction = innovationReaction;
        const basePhrases = Array.isArray(base.catchphrases) ? base.catchphrases : [];
        const samePhrases = catchphrases.length === basePhrases.length
          && catchphrases.every((line, idx) => line === basePhrases[idx]);
        if (catchphrases.length && !samePhrases) patch.catchphrases = catchphrases;

        const nextOverrides = { ...prefs.casterOverrides };
        if (Object.keys(patch).length > 0) {
          nextOverrides[cid] = patch;
        } else {
          delete nextOverrides[cid];
        }
        savePrefs(
          { ...prefs, casterOverrides: nextOverrides },
          Object.keys(patch).length > 0
            ? `已保存「${base.name}」的自定义人设与点评风格，将即时生效于 BP 后解说脚本。`
            : `内容与默认一致，已保持「${base.name}」默认设定。`,
        );
      };
    }
  }
}
