// S6（6.18.1）局内装备商店 UI 组件（零框架原生 ES Module，现代紧凑布局 + S6 老版层级）
import { bindCommittedSearch, escapeHtml as esc } from './client_util.js';
import { s6ItemIcon } from './item_shop_icons.js';
import {
  ITEM_CLASS_TAGS,
  ITEM_STAT_FILTERS,
  ITEM_TIER_LABELS,
  buyItem,
  consumeSlot,
  filterItems,
  getBuildTree,
  getItem,
  getRoleRecommendations,
  quotePurchase,
  sellSlot,
  setTrinket,
  toPowerFacts,
  undoLastAction,
} from '../engine/match_sim/item_shop.js';
import { evaluatePlayerPower } from '../engine/match_sim/power_model.js';

const ROLE_OPTIONS = Object.freeze([
  { id: 'Top', label: '上单' },
  { id: 'Jungle', label: '打野' },
  { id: 'Mid', label: '中单' },
  { id: 'ADC', label: '射手' },
  { id: 'Support', label: '辅助' },
]);

const SHOP_TIER_GROUPS = Object.freeze([
  { id: 'STARTER_CONS', label: '出门与消耗', tiers: ['STARTER', 'CONSUMABLE'] },
  { id: 'BOOTS', label: '鞋子', tiers: ['BOOTS'] },
  { id: 'BASIC', label: '基础', tiers: ['BASIC'] },
  { id: 'EPIC', label: '进阶', tiers: ['EPIC'] },
  { id: 'LEGENDARY', label: '成装', tiers: ['LEGENDARY'] },
  { id: 'TRINKET', label: '饰品', tiers: ['TRINKET'] },
]);

const STAT_ICON_SVG = Object.freeze({
  AD: '<path d="M18.5 3.5L13 9l-2-2-1.5 1.5 2 2L4 18l2 2 7.5-7.5 2 2L17 13l-2-2 5.5-5.5-2-2z"/>',
  AP: '<path d="M12 2L9.5 8.5 3 11l6.5 2.5L12 20l2.5-6.5L21 11l-6.5-2.5L12 2z"/>',
  AS: '<path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/>',
  CRIT: '<path d="M12 2l2.4 5.2L20 8l-4 4 1 5.8-5-2.8-5 2.8 1-5.8-4-4 5.6-.8L12 2z"/>',
  PEN: '<path d="M4 12h12m0 0l-4-4m4 4l-4 4M19 5v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  CDR: '<path d="M12 4a8 8 0 1 0 7.4 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 8v4l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  HP: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  ARMOR: '<path d="M12 2.5L4.5 6v5.5c0 4.8 3.2 8.7 7.5 10 4.3-1.3 7.5-5.2 7.5-10V6L12 2.5z"/>',
  MR: '<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4.5v15M4.5 12h15" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  MS: '<path d="M4 16l4-8h5l-2 4h6l3 4H4z"/>',
  MANA: '<path d="M12 3s6 6.8 6 11a6 6 0 1 1-12 0c0-4.2 6-11 6-11z"/>',
});

const CHAMPION_LABELS = Object.freeze({
  Viktor: '维克托',
  Kalista: '卡莉丝塔',
  Gangplank: '普朗克',
});

function formatReason(quote) {
  if (quote.canBuy) return '';
  switch (quote.reason) {
    case 'NOT_PURCHASABLE': return '不可直接购买';
    case 'ITEM_CONFLICT': return '与已持有的装备互斥';
    case 'MAX_STACK': return '已达堆叠上限';
    case 'INVENTORY_FULL': return '装备栏已满';
    case 'INSUFFICIENT_GOLD': return `还差 ${quote.shortfall} 金`;
    default: return '无法购买';
  }
}

function statSvg(statId) {
  const path = STAT_ICON_SVG[statId] || '<circle cx="12" cy="12" r="5"/>';
  return `<svg class="mc-shop-stat-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${path}</svg>`;
}

function formatDescriptionHtml(description) {
  const lines = String(description || '').split('\n');
  return lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return '<div class="mc-shop-desc-gap"></div>';
    const isEffect = /^(唯一被动|唯一主动|唯一光环|被动|主动|点击饮用|限持)/.test(trimmed);
    if (isEffect) {
      const splitIdx = trimmed.indexOf('：');
      if (splitIdx > 0 && splitIdx <= 18) {
        return `<p class="mc-shop-desc-line is-effect"><strong class="mc-shop-effect-tag">${esc(trimmed.slice(0, splitIdx + 1))}</strong>${esc(trimmed.slice(splitIdx + 1))}</p>`;
      }
      return `<p class="mc-shop-desc-line is-effect">${esc(trimmed)}</p>`;
    }
    if (/^[+-]/.test(trimmed) || /^每级[+-]/.test(trimmed)) {
      return `<p class="mc-shop-desc-line is-stat">${esc(trimmed)}</p>`;
    }
    return `<p class="mc-shop-desc-line">${esc(trimmed)}</p>`;
  }).join('');
}

function renderExtraTagsHtml(item) {
  const pills = [];
  const extra = item.extraStats;
  if (extra && typeof extra === 'object') {
    if (extra.cdrPct) pills.push(`<span class="mc-shop-extra-pill is-stat">冷却缩减 +${esc(extra.cdrPct)}%</span>`);
    if (extra.baseHpRegenPct) pills.push(`<span class="mc-shop-extra-pill is-stat">基础生命回复 +${esc(extra.baseHpRegenPct)}%</span>`);
    if (extra.baseMpRegenPct) pills.push(`<span class="mc-shop-extra-pill is-stat">基础法力回复 +${esc(extra.baseMpRegenPct)}%</span>`);
    if (extra.gp10) pills.push(`<span class="mc-shop-extra-pill is-gold">+${esc(extra.gp10)} 金/10秒</span>`);
  }
  const goldGen = item.goldGen;
  if (goldGen && typeof goldGen === 'object') {
    if (goldGen.type === 'COIN' && goldGen.perMinionGold) {
      pills.push(`<span class="mc-shop-extra-pill is-goldgen">恩惠 +${esc(goldGen.perMinionGold)}金/兵</span>`);
    } else if (goldGen.type === 'RELIC' && goldGen.charges) {
      pills.push(`<span class="mc-shop-extra-pill is-goldgen">战利品 ${esc(goldGen.charges)}层</span>`);
    } else if (goldGen.type === 'TRIBUTE' && goldGen.perHitGold) {
      pills.push(`<span class="mc-shop-extra-pill is-goldgen">贡品 +${esc(goldGen.perHitGold)}金/次</span>`);
    }
  }
  return pills.length ? `<div class="mc-shop-extra-tags">${pills.join('')}</div>` : '';
}

function computePowerSummary(catalog, inventory, playerContext = {}) {
  const facts = toPowerFacts(catalog, inventory);
  const safeFacts = {
    spentGold: facts.spentGold,
    coreItems: facts.coreItems,
  };
  const player = {
    level: Number.isInteger(playerContext.level) ? playerContext.level : 1,
    gold: inventory.earnedGold,
    study: Number.isSafeInteger(playerContext.study) && playerContext.study >= 0 ? playerContext.study : 0,
    ...(playerContext.keystoneId ? { keystoneId: playerContext.keystoneId } : {}),
  };
  const profile = playerContext.powerProfile ?? playerContext.profile ?? null;
  const scene = playerContext.scene || 'TEAMFIGHT';
  const enemies = Array.isArray(playerContext.enemies) ? playerContext.enemies : [];
  const result = evaluatePlayerPower(profile, player, safeFacts, scene, enemies);
  return { facts, result };
}

function buildOwnedCountMap(inventory) {
  const map = new Map();
  for (const slot of inventory.slots) {
    if (!slot) continue;
    map.set(slot.itemId, (map.get(slot.itemId) || 0) + slot.count);
  }
  return map;
}

function renderItemTile(catalog, inventory, item, ownedMap, selectedItemId) {
  const quote = quotePurchase(catalog, inventory, item.id);
  const isSelected = selectedItemId === item.id;
  const isDiscounted = !item.isTrinket && quote.creditedGold > 0;
  const ownedCount = item.isTrinket
    ? (inventory.trinketId === item.id ? 1 : 0)
    : (ownedMap.get(item.id) || 0);
  const unaffordable = !quote.canBuy && quote.reason === 'INSUFFICIENT_GOLD';
  const unavailable = !item.gold.purchasable;
  const fullBlocked = !quote.canBuy && quote.reason === 'INVENTORY_FULL';
  const cls = [
    'mc-shop-tile',
    isSelected ? 'is-selected' : '',
    unaffordable || fullBlocked ? 'is-unaffordable' : '',
    unavailable ? 'is-unpurchasable' : '',
    isDiscounted ? 'is-discounted' : '',
    ownedCount > 0 ? 'is-owned' : '',
    item.tier === 'LEGENDARY' ? 'is-legendary' : '',
  ].filter(Boolean).join(' ');

  const priceText = item.isTrinket
    ? (inventory.trinketId === item.id ? '已装' : '免费')
    : unavailable
      ? '合成'
      : String(quote.effectiveCost);

  const badge = item.requiredChampion
    ? `<span class="mc-shop-tile-champ" title="仅限${esc(CHAMPION_LABELS[item.requiredChampion] || item.requiredChampion)}">专</span>`
    : (ownedCount > 0 ? `<span class="mc-shop-tile-owned">${ownedCount > 1 ? esc(ownedCount) : '✓'}</span>` : '');

  return `<button type="button" class="${cls}" data-shop-select="${esc(item.id)}" aria-pressed="${isSelected}" title="${esc(item.name)} · ${esc(ITEM_TIER_LABELS[item.tier] || item.tier)} · ${esc(quote.effectiveCost)}金">
    <span class="mc-shop-tile-icon">${s6ItemIcon(item.id, item.name)}${badge}</span>
    <span class="mc-shop-tile-price ${isDiscounted ? 'is-gold-cut' : ''}">${esc(priceText)}</span>
  </button>`;
}

function renderCatalogGroups({ catalog, inventory, role, mode, classTag, stats, query, selectedItemId }) {
  const ownedMap = buildOwnedCountMap(inventory);
  const hasActiveFilter = Boolean(classTag || stats.length > 0 || String(query || '').trim());

  if (mode === 'RECOMMENDED' && !hasActiveFilter) {
    const rec = getRoleRecommendations(catalog, role);
    return rec.groups
      .filter((g) => g.items.length > 0)
      .map((g) => `<section class="mc-shop-group" data-shop-group="${esc(g.id)}">
        <header class="mc-shop-group-head">
          <h4>${esc(g.label)}</h4>
          <span>${g.items.length}</span>
        </header>
        <div class="mc-shop-grid">
          ${g.items.map((item) => renderItemTile(catalog, inventory, item, ownedMap, selectedItemId)).join('')}
        </div>
      </section>`)
      .join('');
  }

  const filtered = filterItems(catalog, {
    query,
    classTag,
    stats,
    includeUnpurchasable: Boolean(String(query || '').trim()),
  });

  if (!filtered.length) {
    return `<div class="mc-shop-empty">
      <p>未找到符合条件的 S6 装备</p>
      <button type="button" class="mc-shop-btn-ghost" data-shop-reset-filters="1">清除筛选条件</button>
    </div>`;
  }

  return SHOP_TIER_GROUPS.map((group) => {
    const items = filtered
      .filter((it) => group.tiers.includes(it.tier))
      .sort((a, b) => a.gold.total - b.gold.total || Number(a.id) - Number(b.id));
    if (!items.length) return '';
    return `<section class="mc-shop-group" data-shop-group="${esc(group.id)}">
      <header class="mc-shop-group-head">
        <h4>${esc(group.label)}</h4>
        <span>${items.length}</span>
      </header>
      <div class="mc-shop-grid">
        ${items.map((item) => renderItemTile(catalog, inventory, item, ownedMap, selectedItemId)).join('')}
      </div>
    </section>`;
  }).filter(Boolean).join('');
}

function renderRecipeNode(node, inventory, selectedItemId, remainingOwned, isRoot = false) {
  const item = node.item;
  const active = item.id === selectedItemId;
  let ownsThis = false;
  if (!isRoot && (remainingOwned.get(item.id) || 0) > 0) {
    ownsThis = true;
    remainingOwned.set(item.id, remainingOwned.get(item.id) - 1);
  }
  const childrenHtml = node.children.length
    ? `<div class="mc-shop-tree-children">
        ${node.children.map((child) => renderRecipeNode(child, inventory, selectedItemId, remainingOwned, false)).join('')}
      </div>`
    : '';

  return `<div class="mc-shop-tree-branch ${node.children.length ? 'has-children' : ''}">
    <button type="button" class="mc-shop-tree-node ${active ? 'is-active' : ''} ${ownsThis ? 'is-owned' : ''}"
            data-shop-select="${esc(item.id)}" title="${esc(item.name)}（${esc(item.gold.total)}金）">
      ${s6ItemIcon(item.id, item.name, 'mc-shop-tree-img')}
      <span class="mc-shop-tree-cost">${esc(item.gold.total)}</span>
    </button>
    ${childrenHtml}
  </div>`;
}

function renderDetailPanel({ catalog, inventory, selectedItemId, selectedSlotIndex }) {
  const item = getItem(catalog, selectedItemId);
  if (!item) {
    return `<div class="mc-shop-detail-empty">点击任意装备查看属性、合成路径与抵扣价格</div>`;
  }
  const tree = getBuildTree(catalog, item.id);
  const quote = quotePurchase(catalog, inventory, item.id);
  const activeSlot = Number.isInteger(selectedSlotIndex) && inventory.slots[selectedSlotIndex]?.itemId === item.id
    ? inventory.slots[selectedSlotIndex]
    : null;
  const remainingOwned = buildOwnedCountMap(inventory);
  const tierLabel = ITEM_TIER_LABELS[item.tier] || item.tier;
  const champLabel = item.requiredChampion ? (CHAMPION_LABELS[item.requiredChampion] || item.requiredChampion) : '';

  const buyLabel = item.isTrinket
    ? (inventory.trinketId === item.id ? '已装备饰品' : '切换饰品 · 免费')
    : !quote.canBuy
      ? formatReason(quote)
      : quote.creditedGold > 0
        ? `合成购买 · ${quote.effectiveCost} 金`
        : `购买 · ${quote.effectiveCost} 金`;

  const buyDisabled = !quote.canBuy || (item.isTrinket && inventory.trinketId === item.id);

  const intoHtml = tree.into.length
    ? `<div class="mc-shop-tree-section">
        <div class="mc-shop-tree-label">可合成</div>
        <div class="mc-shop-tree-into">
          ${tree.into.map((target) => `<button type="button" class="mc-shop-tree-node is-into" data-shop-select="${esc(target.id)}" title="${esc(target.name)}（${esc(target.gold.total)}金）">
            ${s6ItemIcon(target.id, target.name, 'mc-shop-tree-img')}
            <span class="mc-shop-tree-cost">${esc(target.gold.total)}</span>
          </button>`).join('')}
        </div>
      </div>`
    : '';

  const priceBlock = quote.creditedGold > 0
    ? `<div class="mc-shop-price-box">
        <span class="mc-shop-price-eff">${esc(quote.effectiveCost)} 金</span>
        <span class="mc-shop-price-orig">原价 ${esc(quote.baseCost)}</span>
        <span class="mc-shop-price-cut">已抵扣 -${esc(quote.creditedGold)}</span>
      </div>`
    : `<div class="mc-shop-price-box">
        <span class="mc-shop-price-eff">${item.gold.total === 0 ? '免费' : `${esc(item.gold.total)} 金`}</span>
        ${item.gold.sell > 0 ? `<span class="mc-shop-price-orig">出售 ${esc(item.gold.sell)}</span>` : ''}
      </div>`;

  return `<div class="mc-shop-detail-card">
    <div class="mc-shop-detail-head">
      <div class="mc-shop-detail-icon">${s6ItemIcon(item.id, item.name, 'mc-shop-detail-img')}</div>
      <div class="mc-shop-detail-meta">
        <div class="mc-shop-detail-title-row">
          <h3 class="mc-shop-detail-name">${esc(item.name)}</h3>
        </div>
        <div class="mc-shop-detail-badges">
          <span class="mc-shop-tier-badge is-${esc(item.tier.toLowerCase())}">${esc(tierLabel)}</span>
          <span class="mc-shop-id-badge">#${esc(item.id)}</span>
          ${champLabel ? `<span class="mc-shop-champ-badge">${esc(champLabel)}专属</span>` : ''}
          ${item.isCore ? '<span class="mc-shop-core-badge">核心成装</span>' : ''}
        </div>
        ${renderExtraTagsHtml(item)}
        ${priceBlock}
      </div>
    </div>

    ${item.plaintext ? `<p class="mc-shop-plaintext">${esc(item.plaintext)}</p>` : ''}

    <div class="mc-shop-desc">${formatDescriptionHtml(item.description)}</div>

    <div class="mc-shop-tree-wrap">
      ${intoHtml}
      <div class="mc-shop-tree-section">
        <div class="mc-shop-tree-label">合成配方</div>
        <div class="mc-shop-tree-root">
          ${renderRecipeNode(tree.fromTree, inventory, item.id, remainingOwned, true)}
        </div>
      </div>
    </div>

    ${quote.consumedSlots.length > 0 ? `<div class="mc-shop-deduct-note">合成将消耗 ${quote.consumedSlots.length} 件已有组件，抵扣 ${esc(quote.creditedGold)} 金（完成后占 ${esc(quote.resultingSlotCount)}/6 格）</div>` : ''}

    <div class="mc-shop-actions ${activeSlot ? 'has-slot-actions' : 'is-inline'}">
      <button type="button" class="mc-shop-btn-primary" data-shop-buy="${esc(item.id)}" ${buyDisabled ? 'disabled' : ''}>
        ${esc(buyLabel)}
      </button>
      ${activeSlot ? `<div class="mc-shop-actions-sub">
        ${item.consumed ? `<button type="button" class="mc-shop-btn-secondary" data-shop-consume="${esc(selectedSlotIndex)}">使用 ×1</button>` : ''}
        <button type="button" class="mc-shop-btn-danger" data-shop-sell="${esc(selectedSlotIndex)}">出售 +${esc(Math.min(item.gold.sell, Math.floor(activeSlot.paidGold / activeSlot.count)))}</button>
        <button type="button" class="mc-shop-btn-ghost" data-shop-undo="1" ${inventory.history.length ? '' : 'disabled'}>撤销</button>
      </div>` : `<button type="button" class="mc-shop-btn-ghost" data-shop-undo="1" ${inventory.history.length ? '' : 'disabled'}>撤销</button>`}
    </div>
  </div>`;
}

function renderFooterBar({ catalog, inventory, playerContext, selectedSlotIndex, extraPowerBonus = 0, extraPowerLabel = '' }) {
  const { facts, result } = computePowerSummary(catalog, inventory, playerContext);
  const deltaPct = `${result.delta >= 0 ? '+' : ''}${(result.delta * 100).toFixed(1)}%`;
  const effectivePower = Math.round(result.power + extraPowerBonus);

  const slotsHtml = inventory.slots.map((slot, idx) => {
    const item = slot ? getItem(catalog, slot.itemId) : null;
    const isSelected = selectedSlotIndex === idx;
    if (!slot || !item) {
      return `<div class="mc-shop-slot is-empty" aria-label="主装备格 ${idx + 1}（空）">
        <span class="mc-shop-slot-index">${idx + 1}</span>
      </div>`;
    }
    return `<button type="button" class="mc-shop-slot is-filled ${isSelected ? 'is-selected' : ''} ${item.isCore ? 'is-core' : ''}"
                    data-shop-slot="${idx}" aria-pressed="${isSelected}" title="${esc(item.name)}（点击查看/出售）">
      ${s6ItemIcon(item.id, item.name, 'mc-shop-slot-img')}
      ${slot.count > 1 ? `<span class="mc-shop-slot-count">${esc(slot.count)}</span>` : ''}
    </button>`;
  }).join('');

  const trinketItem = inventory.trinketId ? getItem(catalog, inventory.trinketId) : null;
  const trinketHtml = trinketItem
    ? `<button type="button" class="mc-shop-slot is-trinket is-filled" data-shop-select="${esc(trinketItem.id)}" title="饰品：${esc(trinketItem.name)}">
        ${s6ItemIcon(trinketItem.id, trinketItem.name, 'mc-shop-slot-img')}
        <span class="mc-shop-slot-tag">饰</span>
      </button>`
    : `<div class="mc-shop-slot is-trinket is-empty"><span class="mc-shop-slot-tag">饰</span></div>`;

  return `<div class="mc-shop-footer-inner">
    <div class="mc-shop-inventory-bar" aria-label="装备栏位">
      <div class="mc-shop-slots-main">${slotsHtml}</div>
      <div class="mc-shop-slot-divider" aria-hidden="true"></div>
      <div class="mc-shop-slot-trinket">${trinketHtml}</div>
    </div>

    <div class="mc-shop-economy-strip">
      <div class="mc-shop-metric is-pocket">
        <span class="mc-shop-metric-label">可用金币</span>
        <strong class="mc-shop-metric-val" data-shop-pocket>${esc(inventory.pocketGold)}</strong>
      </div>
      <div class="mc-shop-metric">
        <span class="mc-shop-metric-label">装备投入</span>
        <strong class="mc-shop-metric-val" data-shop-spent>${esc(facts.spentGold)}</strong>
      </div>
      <div class="mc-shop-metric">
        <span class="mc-shop-metric-label">核心成装</span>
        <strong class="mc-shop-metric-val" data-shop-cores>${esc(facts.coreItems.length)}/6</strong>
      </div>
      <div class="mc-shop-metric is-power" title="基于 evaluatePlayerPower 实时评估（基础=${Math.round(result.base)}，修正=${deltaPct}${result.applied.length ? `，激活=${result.applied.join(', ')}` : ''}${extraPowerLabel ? `，${extraPowerLabel}` : ''}）">
        <span class="mc-shop-metric-label">评估战力</span>
        <strong class="mc-shop-metric-val" data-shop-power>${esc(effectivePower)}</strong>
        <small class="mc-shop-metric-sub">${extraPowerBonus > 0 ? `+${esc(Math.round(extraPowerBonus))} Buff` : esc(deltaPct)}${result.applied.length > 0 && extraPowerBonus > 0 ? ` · 核心协同 ${esc(deltaPct)}` : result.applied.length > 0 ? ` · 核心协同` : ''}</small>
      </div>
    </div>
  </div>`;
}

/** 纯渲染函数：返回完整的 S6 商店 HTML 字符串，便于 SSR 或单元测试。 */
export function renderItemShopHtml({
  catalog,
  inventory,
  role = 'ADC',
  mode = 'RECOMMENDED',
  classTag = '',
  stats = [],
  query = '',
  selectedItemId = '3031',
  selectedSlotIndex = null,
  playerContext = {},
  notice = '',
  extraPowerBonus = 0,
  extraPowerLabel = '',
}) {
  const safeStats = Array.isArray(stats) ? stats : [];
  return `<div class="mc-shop-shell" data-shop-root>
    <header class="mc-shop-topbar">
      <div class="mc-shop-roles" role="tablist" aria-label="分路推荐">
        ${ROLE_OPTIONS.map((opt) => `<button type="button" role="tab" class="mc-shop-role-btn ${role === opt.id ? 'is-active' : ''}" data-shop-role="${esc(opt.id)}" aria-selected="${role === opt.id}">${esc(opt.label)}</button>`).join('')}
      </div>
      <div class="mc-shop-mode-switch" role="group" aria-label="商店视图">
        <button type="button" class="mc-shop-mode-btn ${mode === 'RECOMMENDED' ? 'is-active' : ''}" data-shop-mode="RECOMMENDED" aria-pressed="${mode === 'RECOMMENDED'}">推荐</button>
        <button type="button" class="mc-shop-mode-btn ${mode === 'ALL' ? 'is-active' : ''}" data-shop-mode="ALL" aria-pressed="${mode === 'ALL'}">所有装备</button>
      </div>
      <div class="mc-shop-classes" role="group" aria-label="职业筛选">
        <button type="button" class="mc-shop-class-btn ${!classTag ? 'is-active' : ''}" data-shop-class="" aria-pressed="${!classTag}">全部</button>
        ${ITEM_CLASS_TAGS.map((c) => `<button type="button" class="mc-shop-class-btn ${classTag === c.id ? 'is-active' : ''}" data-shop-class="${esc(c.id)}" aria-pressed="${classTag === c.id}">${esc(c.label)}</button>`).join('')}
      </div>
      <label class="mc-shop-search-wrap" aria-label="搜索装备">
        <svg class="mc-shop-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input type="search" class="mc-shop-search" data-shop-search placeholder="搜索：无尽 / IE / 三相 / ID..." value="${esc(query)}" autocomplete="off" />
      </label>
    </header>

    <div class="mc-shop-notice" data-shop-notice role="status" ${notice ? '' : 'hidden'}>${esc(notice)}</div>

    <div class="mc-shop-body">
      <aside class="mc-shop-stat-rail" aria-label="属性筛选">
        ${ITEM_STAT_FILTERS.map((st) => {
          const active = safeStats.includes(st.id);
          return `<button type="button" class="mc-shop-stat-btn ${active ? 'is-active' : ''}" data-shop-stat="${esc(st.id)}" aria-pressed="${active}" title="${esc(st.label)}">
            ${statSvg(st.id)}
            <span class="mc-shop-stat-sr">${esc(st.label)}</span>
          </button>`;
        }).join('')}
        <button type="button" class="mc-shop-stat-clear" data-shop-clear-stats="1" title="清除属性筛选" aria-label="清除属性筛选" ${safeStats.length ? '' : 'disabled'}>×</button>
      </aside>

      <main class="mc-shop-catalog" data-shop-catalog>
        ${renderCatalogGroups({ catalog, inventory, role, mode, classTag, stats: safeStats, query, selectedItemId })}
      </main>

      <aside class="mc-shop-detail" data-shop-detail aria-label="装备详情与合成树">
        ${renderDetailPanel({ catalog, inventory, selectedItemId, selectedSlotIndex })}
      </aside>
    </div>

    <footer class="mc-shop-footer" data-shop-footer>
      ${renderFooterBar({ catalog, inventory, playerContext, selectedSlotIndex, extraPowerBonus, extraPowerLabel })}
    </footer>
  </div>`;
}

/** 挂载可交互的 S6 装备商店控制器；搜索框不销毁重绘，保证中文输入法体验流畅。 */
export function mountItemShop(container, options) {
  if (!container) throw new Error('缺少商店挂载容器');
  const state = {
    catalog: options.catalog,
    inventory: options.inventory,
    role: options.role || 'ADC',
    mode: options.mode || 'RECOMMENDED',
    classTag: options.classTag || '',
    stats: Array.isArray(options.stats) ? [...options.stats] : [],
    query: options.query || '',
    selectedItemId: options.selectedItemId || '3031',
    selectedSlotIndex: null,
    playerContext: options.playerContext || {},
    extraPowerBonus: options.extraPowerBonus || 0,
    extraPowerLabel: options.extraPowerLabel || '',
    notice: '',
  };

  const onChange = typeof options.onChange === 'function' ? options.onChange : null;
  // 独立预览直接使用商店；对局中每次操作只由导演执行一次，返回权威背包。
  const trade = options.trade ?? {
    buy: id => buyItem(state.catalog, state.inventory, id),
    sell: index => sellSlot(state.catalog, state.inventory, index),
    consume: index => consumeSlot(state.catalog, state.inventory, index),
    trinket: id => setTrinket(state.catalog, state.inventory, id),
    undo: () => undoLastAction(state.catalog, state.inventory),
  };
  let noticeTimer = null;

  function flashNotice(message) {
    state.notice = message;
    const el = container.querySelector('[data-shop-notice]');
    if (el) {
      el.textContent = message;
      el.hidden = !message;
    }
    if (noticeTimer) clearTimeout(noticeTimer);
    if (message) {
      noticeTimer = setTimeout(() => {
        state.notice = '';
        const target = container.querySelector('[data-shop-notice]');
        if (target) {
          target.textContent = '';
          target.hidden = true;
        }
      }, 2800);
    }
  }

  function syncToolbarState() {
    container.querySelectorAll('[data-shop-role]').forEach((btn) => {
      const active = btn.dataset.shopRole === state.role;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    container.querySelectorAll('[data-shop-mode]').forEach((btn) => {
      const active = btn.dataset.shopMode === state.mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    container.querySelectorAll('[data-shop-class]').forEach((btn) => {
      const active = btn.dataset.shopClass === state.classTag;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    container.querySelectorAll('[data-shop-stat]').forEach((btn) => {
      const active = state.stats.includes(btn.dataset.shopStat);
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    const clearBtn = container.querySelector('[data-shop-clear-stats]');
    if (clearBtn) clearBtn.disabled = state.stats.length === 0;
  }

  function renderPanels() {
    syncToolbarState();
    const catalogEl = container.querySelector('[data-shop-catalog]');
    const detailEl = container.querySelector('[data-shop-detail]');
    const footerEl = container.querySelector('[data-shop-footer]');
    if (catalogEl) catalogEl.innerHTML = renderCatalogGroups(state);
    if (detailEl) detailEl.innerHTML = renderDetailPanel(state);
    if (footerEl) footerEl.innerHTML = renderFooterBar(state);
  }

  function emitChange() {
    if (onChange) onChange({ ...state, powerFacts: toPowerFacts(state.catalog, state.inventory) });
  }

  function handleAction(action) {
    try {
      const next = action();
      if (next && next !== state.inventory) {
        state.inventory = next;
        emitChange();
      }
      renderPanels();
    } catch (err) {
      flashNotice(err?.message || '操作失败');
    }
  }

  container.innerHTML = renderItemShopHtml(state);

  const searchInput = container.querySelector('[data-shop-search]');
  if (searchInput) {
    bindCommittedSearch(searchInput, (value) => {
      state.query = value;
      renderPanels();
    });
  }

  const onClick = (event) => {
    const target = event.target.closest('button');
    if (!target || !container.contains(target)) return;

    if (target.dataset.shopRole) {
      state.role = target.dataset.shopRole;
      state.mode = 'RECOMMENDED';
      const rec = getRoleRecommendations(state.catalog, state.role);
      const firstCore = rec.groups.find((g) => g.id === 'core')?.items?.[0];
      if (firstCore) {
        state.selectedItemId = firstCore.id;
        state.selectedSlotIndex = null;
      }
      renderPanels();
      emitChange();
      return;
    }

    if (target.dataset.shopMode) {
      state.mode = target.dataset.shopMode;
      renderPanels();
      return;
    }

    if (Object.hasOwn(target.dataset, 'shopClass')) {
      state.classTag = target.dataset.shopClass;
      if (state.classTag) state.mode = 'ALL';
      renderPanels();
      return;
    }

    if (target.dataset.shopStat) {
      const id = target.dataset.shopStat;
      state.stats = state.stats.includes(id)
        ? state.stats.filter((s) => s !== id)
        : [...state.stats, id];
      if (state.stats.length) state.mode = 'ALL';
      renderPanels();
      return;
    }

    if (target.dataset.shopClearStats) {
      state.stats = [];
      renderPanels();
      return;
    }

    if (target.dataset.shopResetFilters) {
      state.stats = [];
      state.classTag = '';
      state.query = '';
      if (searchInput) searchInput.value = '';
      renderPanels();
      return;
    }

    if (target.dataset.shopSelect) {
      const itemId = target.dataset.shopSelect;
      state.selectedItemId = itemId;
      const slotIdx = state.inventory.slots.findIndex((s) => s && s.itemId === itemId);
      state.selectedSlotIndex = slotIdx >= 0 ? slotIdx : null;
      renderPanels();
      return;
    }

    if (Object.hasOwn(target.dataset, 'shopSlot')) {
      const idx = Number(target.dataset.shopSlot);
      const slot = state.inventory.slots[idx];
      if (slot) {
        state.selectedSlotIndex = idx;
        state.selectedItemId = slot.itemId;
        renderPanels();
      }
      return;
    }

    if (target.dataset.shopBuy) {
      const itemId = target.dataset.shopBuy;
      handleAction(() => {
        const item = getItem(state.catalog, itemId);
        const quote = quotePurchase(state.catalog, state.inventory, itemId);
        const next = item?.isTrinket ? trade.trinket(itemId) : trade.buy(itemId);
        if (item?.isTrinket) {
          flashNotice(`已切换饰品：${item.name}`);
        } else {
          flashNotice(quote.creditedGold > 0
            ? `已合成 ${item.name}（抵扣 ${quote.creditedGold} 金）`
            : `已购买 ${item.name}`);
          const idx = next.slots.findIndex((s) => s && s.itemId === itemId);
          state.selectedSlotIndex = idx >= 0 ? idx : null;
        }
        return next;
      });
      return;
    }

    if (Object.hasOwn(target.dataset, 'shopSell')) {
      const idx = Number(target.dataset.shopSell);
      handleAction(() => {
        const slot = state.inventory.slots[idx];
        const item = slot ? getItem(state.catalog, slot.itemId) : null;
        const next = trade.sell(idx);
        state.selectedSlotIndex = next.slots[idx] ? idx : null;
        if (item) flashNotice(`已出售 ${item.name}`);
        return next;
      });
      return;
    }

    if (Object.hasOwn(target.dataset, 'shopConsume')) {
      const idx = Number(target.dataset.shopConsume);
      handleAction(() => {
        const slot = state.inventory.slots[idx];
        const item = slot ? getItem(state.catalog, slot.itemId) : null;
        const next = trade.consume(idx);
        state.selectedSlotIndex = next.slots[idx] ? idx : null;
        if (item) flashNotice(`已使用 ${item.name}`);
        return next;
      });
      return;
    }

    if (target.dataset.shopUndo) {
      handleAction(() => {
        const next = trade.undo();
        state.selectedSlotIndex = null;
        flashNotice('已撤销上一步操作');
        return next;
      });
    }
  };

  container.addEventListener('click', onClick);

  return {
    getState: () => ({ ...state, powerFacts: toPowerFacts(state.catalog, state.inventory) }),
    update(patch = {}) {
      if (patch.inventory) {
        state.inventory = patch.inventory;
        if (state.selectedSlotIndex !== null && !state.inventory.slots[state.selectedSlotIndex]) {
          state.selectedSlotIndex = null;
        }
      }
      if (patch.role) state.role = patch.role;
      if (patch.playerContext) state.playerContext = patch.playerContext;
      if (Object.hasOwn(patch, 'extraPowerBonus')) state.extraPowerBonus = patch.extraPowerBonus;
      if (Object.hasOwn(patch, 'extraPowerLabel')) state.extraPowerLabel = patch.extraPowerLabel;
      renderPanels();
    },
    destroy() {
      if (noticeTimer) clearTimeout(noticeTimer);
      container.removeEventListener('click', onClick);
    },
  };
}
