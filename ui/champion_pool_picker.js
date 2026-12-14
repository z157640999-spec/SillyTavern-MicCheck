/**
 * 可视化英雄池分类头像选择器 (Categorized Champion Avatar Pool Picker)
 * 支持按「五路分路」+「六大职业战术定位 / 当期版本梯度」+「中文名/外号/英文 ID 搜索」点选头像编辑选手英雄池，
 * 并可一键调整第一绝活顺位、区分当期可用与跨版本未解禁招牌。
 */
import { ROLES, ROLE_LABELS_CN } from '../engine/bp_board_state.js';
import { bindCommittedSearch, escapeHtml as esc } from './client_util.js';

export const CHAMPION_ARCHETYPES = Object.freeze([
  { id: 'ALL', label: '全部定位' },
  { id: 'META', label: '🔥 当期 T0-T1' },
  { id: 'FIGHTER', label: '⚔️ 战士/重装' },
  { id: 'TANK', label: '🛡️ 坦克/强开' },
  { id: 'MAGE', label: '🔮 法师/法核' },
  { id: 'ASSASSIN', label: '🗡️ 刺客/突进' },
  { id: 'MARKSMAN', label: '🏹 射手/AD' },
  { id: 'SUPPORT', label: '✨ 软辅/功能' },
  { id: 'SELECTED', label: '✅ 已选英雄' },
]);

export const ARCHETYPE_LABELS_CN = Object.freeze({
  FIGHTER: '战士',
  TANK: '坦克',
  MAGE: '法师',
  ASSASSIN: '刺客',
  MARKSMAN: '射手',
  SUPPORT: '软辅/功能',
});

// 全 147 位英雄职业战术定位精确映射（支持双定位英雄同时命中两个分类）
export const CHAMPION_CLASS_MAP = Object.freeze({
  Aatrox: ['FIGHTER'],
  Ahri: ['MAGE', 'ASSASSIN'],
  Akali: ['ASSASSIN'],
  Alistar: ['TANK', 'SUPPORT'],
  Amumu: ['TANK'],
  Anivia: ['MAGE'],
  Annie: ['MAGE'],
  Aphelios: ['MARKSMAN'],
  Ashe: ['MARKSMAN'],
  AurelionSol: ['MAGE'],
  Azir: ['MAGE', 'MARKSMAN'],
  Bard: ['SUPPORT'],
  Blitzcrank: ['TANK', 'SUPPORT'],
  Brand: ['MAGE'],
  Braum: ['TANK', 'SUPPORT'],
  Caitlyn: ['MARKSMAN'],
  Camille: ['FIGHTER', 'ASSASSIN'],
  Cassiopeia: ['MAGE'],
  Chogath: ['TANK', 'MAGE'],
  Corki: ['MARKSMAN', 'MAGE'],
  Darius: ['FIGHTER'],
  Diana: ['ASSASSIN', 'MAGE'],
  Draven: ['MARKSMAN'],
  DrMundo: ['TANK', 'FIGHTER'],
  Ekko: ['ASSASSIN', 'MAGE'],
  Elise: ['MAGE', 'ASSASSIN'],
  Evelynn: ['ASSASSIN'],
  Ezreal: ['MARKSMAN', 'MAGE'],
  Fiddlesticks: ['MAGE', 'SUPPORT'],
  Fiora: ['FIGHTER'],
  Fizz: ['ASSASSIN'],
  Galio: ['TANK', 'MAGE'],
  Gangplank: ['FIGHTER'],
  Garen: ['FIGHTER', 'TANK'],
  Gnar: ['FIGHTER', 'TANK'],
  Gragas: ['TANK', 'MAGE'],
  Graves: ['MARKSMAN', 'FIGHTER'],
  Hecarim: ['FIGHTER'],
  Heimerdinger: ['MAGE'],
  Illaoi: ['FIGHTER'],
  Irelia: ['FIGHTER', 'ASSASSIN'],
  Ivern: ['SUPPORT'],
  Janna: ['SUPPORT'],
  JarvanIV: ['FIGHTER', 'TANK'],
  Jax: ['FIGHTER'],
  Jayce: ['FIGHTER', 'MARKSMAN'],
  Jhin: ['MARKSMAN'],
  Jinx: ['MARKSMAN'],
  Kaisa: ['MARKSMAN', 'ASSASSIN'],
  Kalista: ['MARKSMAN'],
  Karma: ['SUPPORT', 'MAGE'],
  Karthus: ['MAGE'],
  Kassadin: ['ASSASSIN', 'MAGE'],
  Katarina: ['ASSASSIN'],
  Kayle: ['FIGHTER', 'MARKSMAN'],
  Kayn: ['FIGHTER', 'ASSASSIN'],
  Kennen: ['MAGE', 'MARKSMAN'],
  Khazix: ['ASSASSIN'],
  Kindred: ['MARKSMAN'],
  Kled: ['FIGHTER'],
  KogMaw: ['MARKSMAN', 'MAGE'],
  Leblanc: ['ASSASSIN', 'MAGE'],
  LeeSin: ['FIGHTER', 'ASSASSIN'],
  Leona: ['TANK', 'SUPPORT'],
  Lissandra: ['MAGE'],
  Lucian: ['MARKSMAN'],
  Lulu: ['SUPPORT'],
  Lux: ['MAGE', 'SUPPORT'],
  Malphite: ['TANK'],
  Malzahar: ['MAGE'],
  Maokai: ['TANK'],
  MasterYi: ['ASSASSIN', 'FIGHTER'],
  MissFortune: ['MARKSMAN'],
  MonkeyKing: ['FIGHTER'],
  Mordekaiser: ['FIGHTER', 'MAGE'],
  Morgana: ['SUPPORT', 'MAGE'],
  Nami: ['SUPPORT'],
  Nasus: ['FIGHTER', 'TANK'],
  Nautilus: ['TANK', 'SUPPORT'],
  Neeko: ['MAGE'],
  Nidalee: ['ASSASSIN', 'MAGE'],
  Nocturne: ['ASSASSIN', 'FIGHTER'],
  Nunu: ['TANK'],
  Olaf: ['FIGHTER'],
  Orianna: ['MAGE'],
  Ornn: ['TANK'],
  Pantheon: ['FIGHTER', 'ASSASSIN'],
  Poppy: ['TANK', 'FIGHTER'],
  Pyke: ['ASSASSIN', 'SUPPORT'],
  Qiyana: ['ASSASSIN'],
  Quinn: ['MARKSMAN', 'ASSASSIN'],
  Rakan: ['SUPPORT', 'TANK'],
  Rammus: ['TANK'],
  RekSai: ['FIGHTER'],
  Renekton: ['FIGHTER'],
  Rengar: ['ASSASSIN', 'FIGHTER'],
  Riven: ['FIGHTER', 'ASSASSIN'],
  Rumble: ['MAGE', 'FIGHTER'],
  Ryze: ['MAGE'],
  Sejuani: ['TANK'],
  Senna: ['MARKSMAN', 'SUPPORT'],
  Shaco: ['ASSASSIN'],
  Shen: ['TANK'],
  Shyvana: ['FIGHTER', 'MAGE'],
  Singed: ['TANK', 'MAGE'],
  Sion: ['TANK'],
  Sivir: ['MARKSMAN'],
  Skarner: ['TANK', 'FIGHTER'],
  Sona: ['SUPPORT'],
  Soraka: ['SUPPORT'],
  Swain: ['MAGE'],
  Sylas: ['MAGE', 'FIGHTER'],
  Syndra: ['MAGE'],
  TahmKench: ['TANK', 'SUPPORT'],
  Taliyah: ['MAGE'],
  Talon: ['ASSASSIN'],
  Taric: ['SUPPORT', 'TANK'],
  Teemo: ['MARKSMAN', 'MAGE'],
  Thresh: ['SUPPORT', 'TANK'],
  Tristana: ['MARKSMAN'],
  Trundle: ['FIGHTER', 'TANK'],
  Tryndamere: ['FIGHTER'],
  TwistedFate: ['MAGE'],
  Twitch: ['MARKSMAN', 'ASSASSIN'],
  Udyr: ['FIGHTER'],
  Urgot: ['FIGHTER'],
  Varus: ['MARKSMAN', 'MAGE'],
  Vayne: ['MARKSMAN'],
  Veigar: ['MAGE'],
  Velkoz: ['MAGE'],
  Vi: ['FIGHTER'],
  Viktor: ['MAGE'],
  Vladimir: ['MAGE'],
  Volibear: ['FIGHTER', 'TANK'],
  Warwick: ['FIGHTER'],
  Xayah: ['MARKSMAN'],
  Xerath: ['MAGE'],
  XinZhao: ['FIGHTER'],
  Yasuo: ['FIGHTER', 'ASSASSIN'],
  Yorick: ['FIGHTER'],
  Yuumi: ['SUPPORT'],
  Zac: ['TANK'],
  Zed: ['ASSASSIN'],
  Ziggs: ['MAGE'],
  Zilean: ['SUPPORT', 'MAGE'],
  Zoe: ['MAGE'],
  Zyra: ['MAGE', 'SUPPORT'],
});

export function getChampionClasses(champId, roles = []) {
  if (Object.hasOwn(CHAMPION_CLASS_MAP, champId)) return CHAMPION_CLASS_MAP[champId];
  if (roles.includes('ADC')) return ['MARKSMAN'];
  if (roles.includes('Support')) return ['SUPPORT'];
  if (roles.includes('Mid')) return ['MAGE'];
  return ['FIGHTER'];
}

export function parseSignatureIds(raw, championsDict = null) {
  const list = Array.isArray(raw)
    ? raw
    : String(raw || '').split(/[,，\s]+/);
  const out = [];
  const seen = new Set();
  const lookup = championsDict
    ? new Map(Object.keys(championsDict).map((id) => [id.toLowerCase(), id]))
    : null;
  for (const item of list) {
    const trimmed = String(item || '').trim();
    if (!trimmed) continue;
    const canonical = lookup ? (lookup.get(trimmed.toLowerCase()) || trimmed) : trimmed;
    if (seen.has(canonical)) continue;
    seen.add(canonical);
    out.push(canonical);
  }
  return out;
}

// 未知项保留在编辑器里以便用户修正，但不能经任一确认入口写入阵容。
export function signatureError(ids, champions) {
  const unknown = [...new Set(ids.filter(id => !Object.hasOwn(champions, id)))];
  return unknown.length ? `未知英雄 ID：${unknown.join('、')}` : '';
}

/**
 * 渲染选手卡片上的招牌英雄头像带（区分当期可用 / 赛事禁用或未上线锁版，并附带一键打开头像分类选择器按钮）
 */
export function renderSignatureAvatarStrip({
  signatures = [],
  stagePool = null,
  champions = null,
  pickerKey = '',
  pickerLabel = '🎯 选英雄池',
  emptyText = '点击右侧按头像选英雄池',
  maxVisible = 8,
} = {}) {
  const byId = stagePool?.byId || champions || {};
  const ids = parseSignatureIds(signatures, byId);
  const shown = ids.slice(0, maxVisible);
  const extra = ids.length - shown.length;

  const chips = shown.map((id, index) => {
    const champ = byId[id] || champions?.[id];
    if (!champ) {
      return `<span class="mc-sig-avatar-chip is-unknown" title="未知英雄 ID: ${esc(id)}">${esc(id)}</span>`;
    }
    const status = stagePool?.byId?.[id]?.status || 'AVAILABLE';
    const isUnavailable = status !== 'AVAILABLE';
    const tier = stagePool?.byId?.[id]?.best_tier;
    const statusNote = status === 'NOT_RELEASED'
      ? '（当前日历版本尚未上线）'
      : status === 'EVENT_DISABLED'
        ? `（${stagePool?.byId?.[id]?.disabled_reason || '本赛事禁用'}）`
        : (tier && ['T0+', 'T0', 'T1'].includes(tier) ? ` · 当期 ${tier}` : '');
    const formNote = stagePool?.byId?.[id]?.active_form ? `\n当期形态：${stagePool.byId[id].active_form}` : '';
    const tooltip = `${index === 0 ? '★ 首选招牌 · ' : ''}${champ.epithet_cn ? `${champ.epithet_cn}·` : ''}${champ.name_cn} (${champ.id})${statusNote}${formNote}`;
    return `<span class="mc-sig-avatar-chip ${isUnavailable ? 'is-locked-era' : ''} ${index === 0 ? 'is-ace-sig' : ''}" title="${esc(tooltip)}">
      <img src="${esc(champ.icon_url)}" width="28" height="28" loading="lazy" alt="${esc(champ.name_cn)}">
      ${index === 0 ? '<i class="mc-sig-ace-star" aria-hidden="true">★</i>' : ''}
      ${isUnavailable ? '<i class="mc-sig-lock-pip" aria-hidden="true">⏳</i>' : ''}
    </span>`;
  }).join('');

  return `<div class="mc-sig-strip-wrap">
    <div class="mc-sig-avatar-list">
      ${chips || `<small class="mc-sig-empty-hint">${esc(emptyText)}</small>`}
      ${extra > 0 ? `<span class="mc-sig-more-pill" title="共 ${ids.length} 位招牌英雄">+${extra}</span>` : ''}
    </div>
    ${pickerKey ? `<button type="button" class="mc-tool-btn mc-sig-picker-trigger" data-open-champ-picker="${esc(pickerKey)}">${esc(pickerLabel)}</button>` : ''}
  </div>`;
}

const TIER_BADGE_CLASS = {
  'T0+': 'mc-tier-T0plus',
  T0: 'mc-tier-T0',
  T1: 'mc-tier-T1',
  T2: 'mc-tier-T2',
};

const TIER_RANK = { 'T0+': 0, T0: 1, T1: 2, T2: 3, T3: 4, DISABLED: 5 };

/**
 * 可复用的英雄池头像分类选择器控制器
 */
export class ChampionPoolPicker {
  isOpen = false;
  targetKey = '';
  playerTitle = '';
  playerRole = 'ALL';
  roleFilter = 'ALL';
  classFilter = 'ALL';
  searchQuery = '';
  showCrossEra = true;
  selectedIds = [];
  onConfirm = null;

  open({
    targetKey = '',
    playerTitle = '编辑英雄池',
    playerRole = 'ALL',
    signatures = [],
    champions = null,
    onConfirm = null,
  } = {}) {
    this.isOpen = true;
    this.targetKey = targetKey;
    this.playerTitle = playerTitle;
    this.playerRole = ROLES.includes(playerRole) ? playerRole : 'ALL';
    this.roleFilter = this.playerRole;
    this.classFilter = 'ALL';
    this.searchQuery = '';
    this.selectedIds = parseSignatureIds(signatures, champions);
    this.onConfirm = onConfirm;
  }

  close() {
    this.isOpen = false;
    this.onConfirm = null;
  }

  toggleChampion(champId) {
    const idx = this.selectedIds.indexOf(champId);
    if (idx >= 0) {
      this.selectedIds.splice(idx, 1);
    } else {
      this.selectedIds.push(champId);
    }
  }

  promoteChampion(champId) {
    const idx = this.selectedIds.indexOf(champId);
    if (idx > 0) {
      this.selectedIds.splice(idx, 1);
      this.selectedIds.unshift(champId);
    }
  }

  filterChampions({ stagePool, champions }) {
    const dict = stagePool?.byId || champions || {};
    const allList = Object.values(dict);
    const selectedSet = new Set(this.selectedIds);
    const q = this.searchQuery.trim().toLowerCase();

    const filtered = allList.filter((c) => {
      if (!c || !c.id) return false;
      const status = c.status || 'AVAILABLE';
      if (!this.showCrossEra && status !== 'AVAILABLE' && !selectedSet.has(c.id)) return false;
      if (this.roleFilter !== 'ALL' && !(Array.isArray(c.roles) && c.roles.includes(this.roleFilter))) return false;
      const classes = getChampionClasses(c.id, c.roles || []);
      if (this.classFilter === 'SELECTED' && !selectedSet.has(c.id)) return false;
      if (this.classFilter === 'META' && !['T0+', 'T0', 'T1'].includes(c.best_tier)) return false;
      if (!['ALL', 'SELECTED', 'META'].includes(this.classFilter) && !classes.includes(this.classFilter)) return false;
      if (q) {
        const hit = c.id.toLowerCase().includes(q)
          || String(c.name_cn || '').toLowerCase().includes(q)
          || String(c.epithet_cn || '').toLowerCase().includes(q)
          || (Array.isArray(c.aliases) && c.aliases.some((a) => String(a).toLowerCase().includes(q)));
        if (!hit) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const sa = selectedSet.has(a.id) ? 0 : 1;
      const sb = selectedSet.has(b.id) ? 0 : 1;
      if (sa !== sb) return sa - sb;
      const statusA = (a.status || 'AVAILABLE') === 'AVAILABLE' ? 0 : 1;
      const statusB = (b.status || 'AVAILABLE') === 'AVAILABLE' ? 0 : 1;
      if (statusA !== statusB) return statusA - statusB;
      const ta = TIER_RANK[a.best_tier] ?? 4;
      const tb = TIER_RANK[b.best_tier] ?? 4;
      if (ta !== tb) return ta - tb;
      return String(a.id).localeCompare(String(b.id));
    });

    return filtered;
  }

  renderGridHtml({ stagePool, champions }) {
    const list = this.filterChampions({ stagePool, champions });
    if (!list.length) {
      return `<div class="mc-picker-empty">没有符合当前分路/定位筛选的英雄，可切换至「全部分路」或「全部定位」查看跨路摇摆英雄。</div>`;
    }
    const selectedSet = new Set(this.selectedIds);
    return list.map((c) => {
      const isSelected = selectedSet.has(c.id);
      const orderIdx = isSelected ? this.selectedIds.indexOf(c.id) + 1 : 0;
      const status = c.status || 'AVAILABLE';
      const isUnavailable = status !== 'AVAILABLE';
      const badgeClass = TIER_BADGE_CLASS[c.best_tier] || '';
      const classes = getChampionClasses(c.id, c.roles || []).map((k) => ARCHETYPE_LABELS_CN[k] || k).join('/');
      const rolesCn = (c.roles || []).map((r) => ROLE_LABELS_CN[r] || r).join('/');
      const eraInfo = c.active_form ? ` | ${c.active_form}` : '';
      const unavailNote = status === 'NOT_RELEASED'
        ? ' | ⏳ 当前版本未上线'
        : status === 'EVENT_DISABLED'
          ? ` | 🚫 ${c.disabled_reason || '赛事禁用'}`
          : '';
      const title = `${c.epithet_cn ? `${c.epithet_cn}·` : ''}${c.name_cn} (${c.id}) · [${rolesCn} | ${classes}]${eraInfo}${unavailNote}`;

      return `<button type="button" class="mc-champ-tile mc-pool-picker-tile ${isSelected ? 'is-selected' : ''} ${isUnavailable ? 'is-cross-era' : ''}"
        data-pool-toggle="${esc(c.id)}" aria-pressed="${isSelected}" title="${esc(title)}">
        <span class="mc-champ-icon-wrap">
          <img src="${esc(c.icon_url)}" loading="lazy" alt="${esc(c.name_cn)}">
          ${badgeClass && !isUnavailable ? `<span class="mc-tier-badge ${badgeClass}">${esc(c.best_tier)}</span>` : ''}
          ${isSelected ? `<span class="mc-pool-order-badge">${orderIdx === 1 ? '★1' : `#${orderIdx}`}</span>` : ''}
          ${isUnavailable ? `<span class="mc-used-mask is-era-mask">${status === 'NOT_RELEASED' ? '未上线' : '禁用'}</span>` : ''}
        </span>
        <span class="mc-champ-label">${esc(c.name_cn)}</span>
        <small class="mc-pool-tile-sub">${esc(classes)}</small>
      </button>`;
    }).join('');
  }

  renderSelectedBarHtml({ stagePool, champions }) {
    const dict = stagePool?.byId || champions || {};
    if (!this.selectedIds.length) {
      return `<span class="mc-picker-selected-empty">尚未选择招牌英雄，点击下方英雄头像即可加入英雄池（第 1 位将作为首选王牌绝活 ★）。</span>`;
    }
    return this.selectedIds.map((id, idx) => {
      const c = dict[id] || champions?.[id];
      const name = c?.name_cn || id;
      const status = c?.status || 'AVAILABLE';
      return `<span class="mc-picker-sel-chip ${idx === 0 ? 'is-primary' : ''} ${status !== 'AVAILABLE' ? 'is-locked-era' : ''}">
        ${c?.icon_url ? `<img src="${esc(c.icon_url)}" width="24" height="24" alt="${esc(name)}">` : ''}
        <b>${idx === 0 ? '★ ' : ''}${esc(name)}</b>
        ${idx > 0 ? `<button type="button" class="mc-picker-chip-btn" data-pool-promote="${esc(id)}" title="设为第一顺位王牌招牌">↑王牌</button>` : ''}
        <button type="button" class="mc-picker-chip-btn is-remove" data-pool-remove="${esc(id)}" aria-label="移除 ${esc(name)}" title="移出英雄池">✕</button>
      </span>`;
    }).join('');
  }

  renderModal({ stagePool, champions }) {
    if (!this.isOpen) return '';
    const roleTabs = [['ALL', '全部分路'], ...ROLES.map((r) => [r, ROLE_LABELS_CN[r]])];
    const stageName = stagePool?.stage?.stage_name || '';
    const patch = stagePool?.stage?.patch || '';

    return `<div class="mc-submodal mc-champ-picker-modal" data-champ-picker-modal>
      <div class="mc-submodal-card mc-champ-picker-card" role="dialog" aria-modal="true" aria-label="${esc(this.playerTitle)}">
        <div class="mc-submodal-head">
          <div>
            <span>🎯 ${esc(this.playerTitle)}</span>
            ${stageName ? `<small class="mc-picker-stage-hint">当前版本参照：${esc(stageName)} (Patch ${esc(patch)})</small>` : ''}
          </div>
          <button type="button" class="mc-tool-btn" data-pool-close>✕ 关闭</button>
        </div>
        <div class="mc-submodal-body mc-champ-picker-body">
          <div class="mc-picker-selected-box">
            <div class="mc-picker-selected-head">
              <strong>已选招牌英雄池（<span data-pool-count>${this.selectedIds.length}</span> 位 · 点击头像增删，「↑王牌」置顶第一绝活）</strong>
              <button type="button" class="mc-tool-btn" data-pool-clear ${this.selectedIds.length ? '' : 'disabled'}>🗑️ 清空已选</button>
            </div>
            <div class="mc-picker-selected-list" data-pool-selected-list>
              ${this.renderSelectedBarHtml({ stagePool, champions })}
            </div>
          </div>

          <div class="mc-picker-filters">
            <div class="mc-picker-filter-row">
              <span class="mc-picker-filter-label">分路分类：</span>
              <div class="mc-role-tabs" role="tablist" aria-label="英雄分路分类">
                ${roleTabs.map(([id, label]) => `<button type="button" class="mc-filter-chip ${this.roleFilter === id ? 'is-active' : ''}" data-pool-role="${id}">${esc(label)}</button>`).join('')}
              </div>
              <input type="search" class="mc-search-input mc-picker-search" data-pool-search placeholder="搜索英雄名 / 外号(如剑魔、瞎子) / 英文ID..." value="${esc(this.searchQuery)}">
            </div>
            <div class="mc-picker-filter-row">
              <span class="mc-picker-filter-label">战术定位：</span>
              <div class="mc-tag-filters" role="tablist" aria-label="英雄职业定位分类">
                ${CHAMPION_ARCHETYPES.map((item) => `<button type="button" class="mc-filter-chip ${this.classFilter === item.id ? 'is-active' : ''}" data-pool-class="${item.id}">${esc(item.label)}</button>`).join('')}
              </div>
              <label class="mc-switch-inline mc-picker-era-toggle">
                <input type="checkbox" data-pool-cross-era ${this.showCrossEra ? 'checked' : ''}>
                显示未上线/赛事禁用英雄
              </label>
            </div>
          </div>

          <div class="mc-champ-grid mc-pool-picker-grid" data-pool-grid>
            ${this.renderGridHtml({ stagePool, champions })}
          </div>
        </div>
        <div class="mc-submodal-foot">
          <small data-pool-error role="alert" hidden></small>
          <small data-pool-tip>💡 提示：跨分路摇摆绝活（如中单泰坦/克烈、下路亚索/辛德拉）可切至「全部分路」选择。</small>
          <button type="button" class="mc-tool-btn" data-pool-close>取消</button>
          <button type="button" class="mc-lock-btn is-gold-cta" data-pool-confirm>✅ 确认写入英雄池（${this.selectedIds.length}）</button>
        </div>
      </div>
    </div>`;
  }

  bindModal(root, { stagePool, champions, onRender }) {
    if (!this.isOpen) return;
    const modal = root.querySelector?.('[data-champ-picker-modal]');
    if (!modal) return;

    const dict = champions || stagePool?.byId || {};
    const validate = () => {
      const error = signatureError(this.selectedIds, dict);
      const alert = modal.querySelector?.('[data-pool-error]');
      const tip = modal.querySelector?.('[data-pool-tip]');
      if (alert) {
        alert.textContent = error;
        alert.classList?.toggle('mc-error-strip', Boolean(error));
        alert.hidden = !error;
      }
      if (tip) tip.hidden = Boolean(error);
      const confirm = modal.querySelector?.('[data-pool-confirm]');
      if (confirm) confirm.disabled = Boolean(error);
      return !error;
    };
    validate();
    const syncInterior = () => {
      validate();
      const selList = modal.querySelector?.('[data-pool-selected-list]');
      if (selList) selList.innerHTML = this.renderSelectedBarHtml({ stagePool, champions });
      const grid = modal.querySelector?.('[data-pool-grid]');
      if (grid) grid.innerHTML = this.renderGridHtml({ stagePool, champions });
      const count = modal.querySelector?.('[data-pool-count]');
      if (count) count.textContent = String(this.selectedIds.length);
      const confirmBtn = modal.querySelector?.('[data-pool-confirm]');
      if (confirmBtn) confirmBtn.textContent = `✅ 确认写入英雄池（${this.selectedIds.length}）`;
      const clearBtn = modal.querySelector?.('[data-pool-clear]');
      if (clearBtn) clearBtn.disabled = this.selectedIds.length === 0;
      for (const chip of modal.querySelectorAll?.('[data-pool-role]') || []) {
        chip.classList?.toggle?.('is-active', chip.dataset.poolRole === this.roleFilter);
      }
      for (const chip of modal.querySelectorAll?.('[data-pool-class]') || []) {
        chip.classList?.toggle?.('is-active', chip.dataset.poolClass === this.classFilter);
      }
      bindDynamicChips();
    };

    const bindDynamicChips = () => {
      for (const tile of modal.querySelectorAll?.('[data-pool-toggle]') || []) {
        tile.onclick = () => {
          this.toggleChampion(tile.dataset.poolToggle);
          syncInterior();
        };
      }
      for (const rm of modal.querySelectorAll?.('[data-pool-remove]') || []) {
        rm.onclick = () => {
          this.toggleChampion(rm.dataset.poolRemove);
          syncInterior();
        };
      }
      for (const pr of modal.querySelectorAll?.('[data-pool-promote]') || []) {
        pr.onclick = () => {
          this.promoteChampion(pr.dataset.poolPromote);
          syncInterior();
        };
      }
    };

    bindDynamicChips();

    for (const btn of modal.querySelectorAll?.('[data-pool-role]') || []) {
      btn.onclick = () => {
        this.roleFilter = btn.dataset.poolRole;
        syncInterior();
      };
    }
    for (const btn of modal.querySelectorAll?.('[data-pool-class]') || []) {
      btn.onclick = () => {
        this.classFilter = btn.dataset.poolClass;
        syncInterior();
      };
    }
    const eraCheck = modal.querySelector?.('[data-pool-cross-era]');
    if (eraCheck) {
      eraCheck.onchange = () => {
        this.showCrossEra = Boolean(eraCheck.checked);
        syncInterior();
      };
    }
    const searchInput = modal.querySelector?.('[data-pool-search]');
    if (searchInput) {
      bindCommittedSearch(searchInput, (val) => {
        this.searchQuery = val;
        syncInterior();
      });
    }
    const clearBtn = modal.querySelector?.('[data-pool-clear]');
    if (clearBtn) {
      clearBtn.onclick = () => {
        this.selectedIds = [];
        syncInterior();
      };
    }
    for (const closeBtn of modal.querySelectorAll?.('[data-pool-close]') || []) {
      closeBtn.onclick = () => {
        this.close();
        onRender?.();
      };
    }
    const confirmBtn = modal.querySelector?.('[data-pool-confirm]');
    if (confirmBtn) {
      confirmBtn.onclick = () => {
        if (!validate()) return;
        const result = [...this.selectedIds];
        const cb = this.onConfirm;
        this.close();
        cb?.(result);
        onRender?.();
      };
    }
    modal.addEventListener?.('keydown', (e) => {
      if (e.key === 'Escape' && !e.isComposing) {
        e.stopPropagation();
        this.close();
        onRender?.();
      }
    });
  }
}
