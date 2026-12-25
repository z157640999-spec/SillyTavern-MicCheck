// S6（6.18.1）前端可视化对战面板（零框架原生 ES Module，SSR 安全）
import { escapeHtml as esc } from './client_util.js';
import { s6ChampionAvatarHtml } from './match_sim_assets.js';
import { renderMinimapHtml, mountMinimap } from './match_sim_minimap.js';
import { mountItemShop } from './item_shop.js';
import { s6ItemIcon } from './item_shop_icons.js';
import { NARRATOR_CHANNELS } from '../engine/match_sim/narrator_s6.js';
import { toPowerFacts } from '../engine/match_sim/item_shop.js';

const ROLE_LABELS = Object.freeze({
  Top: '上单',
  Jungle: '打野',
  Mid: '中单',
  ADC: '射手',
  Support: '辅助',
});

const ROLE_SHORT_LABELS = Object.freeze({
  Top: '上',
  Jungle: '野',
  Mid: '中',
  ADC: 'AD',
  Support: '辅',
});

const ROLES_ORDER = Object.freeze(['Top', 'Jungle', 'Mid', 'ADC', 'Support']);

const POKER_META = Object.freeze({
  AU: Object.freeze({ badge: '加倍进攻', tone: 'is-agg', hint: '对上同区拼绝对经济；错开异区互换资源' }),
  AL: Object.freeze({ badge: '加倍进攻', tone: 'is-agg', hint: '对上同区拼绝对经济；错开异区互换资源' }),
  DU: Object.freeze({ badge: '反咬/止损', tone: 'is-def', hint: '猜中对面 +20% 胜率/1.25R；未中少损' }),
  DL: Object.freeze({ badge: '反咬/止损', tone: 'is-def', hint: '猜中对面 +20% 胜率/1.25R；未中少损' }),
  DEF_SPLIT: Object.freeze({ badge: '反咬/止损', tone: 'is-def', hint: '猜中对面 +20% 胜率/1.25R；未中少损' }),
  T: Object.freeze({ badge: '稳健止损', tone: 'is-ctrl', hint: '避战置换，保底 0.65R' }),
  S: Object.freeze({ badge: '压制控野', tone: 'is-ctrl', hint: '低风险压缩对手，稳定 0.65R' }),
  ENGAGE: Object.freeze({ badge: '决胜博弈', tone: 'is-final', hint: '循环克制 ±6% 胜率，赢家推平基地' }),
  PEEL: Object.freeze({ badge: '决胜博弈', tone: 'is-final', hint: '循环克制 ±6% 胜率，赢家推平基地' }),
  FLANK: Object.freeze({ badge: '决胜博弈', tone: 'is-final', hint: '循环克制 ±6% 胜率，赢家推平基地' }),
});

const PHASE_LABELS = Object.freeze({
  EARLY: '前期',
  MID: '中期',
  LATE: '后期',
  ULTRA: '大后期',
});

const OBJECTIVE_LABELS = Object.freeze({
  HERALD: '峡谷先锋',
  DRAGON: '元素龙',
  BARON: '纳什男爵',
  ELDER: '远古巨龙',
  TOWER: '防御塔',
});

const KIND_LABELS = Object.freeze({
  FARM: '发育运营',
  FIGHT: '正面交锋',
  COUNTER: '反制反打',
  TRADE: '资源置换',
  MISS: '进攻扑空',
  SQUEEZE: '压制逼退',
  RACE: '换线赛跑',
  FINAL: '终局决战',
});

const DEFENSE_LABELS = Object.freeze({
  CONTEST: '正面接团',
  TRADE: '资源置换',
  GIVE: '稳健让点',
  DU: '守上路',
  DL: '守下路',
});

function formatClock(minute) {
  const totalSec = Math.max(0, Math.round((Number(minute) || 0) * 60));
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function resolveStageLabel(minute) {
  const m = Number(minute) || 0;
  if (m < 14) return PHASE_LABELS.EARLY;
  if (m < 25) return PHASE_LABELS.MID;
  if (m < 35) return PHASE_LABELS.LATE;
  return PHASE_LABELS.ULTRA;
}

function resolveHumanSide(state) {
  if (state?.controllers?.BLUE === 'HUMAN') return 'BLUE';
  if (state?.controllers?.RED === 'HUMAN') return 'RED';
  return null;
}

function resolveSelectedPlayer(state, uiState = {}) {
  if (uiState.selectedPlayer?.side && uiState.selectedPlayer?.role) {
    return uiState.selectedPlayer;
  }
  const humanSide = resolveHumanSide(state) || 'BLUE';
  return { side: humanSide, role: 'Mid' };
}

function resolveRosterSide(state, uiState = {}) {
  if (uiState.rosterSide === 'BLUE' || uiState.rosterSide === 'RED') {
    return uiState.rosterSide;
  }
  return resolveHumanSide(state) || 'BLUE';
}

function renderPrebuyChipsHtml(queue, side, role, catalog) {
  const list = Array.isArray(queue) ? queue : [];
  if (!list.length) {
    return '<span class="mc-sim-prebuy-empty">无预购</span>';
  }
  return list
    .map((itemId, idx) => {
      const name = catalog?.byId?.[itemId]?.name || itemId;
      return `<span class="mc-sim-prebuy-chip" title="${esc(name)}">
        ${s6ItemIcon(itemId, name, 'mc-sim-prebuy-img')}
        <button type="button" class="mc-sim-prebuy-x" data-sim-remove-prebuy="${idx}" data-sim-prebuy-side="${esc(side)}" data-sim-prebuy-role="${esc(role)}" aria-label="取消预购 ${esc(name)}">×</button>
      </span>`;
    })
    .join('');
}

function renderPrebuyToastHtml(state, catalog) {
  const events = Array.isArray(state?.lastPrebuyEvents) ? state.lastPrebuyEvents : [];
  if (!events.length) return '';
  const summary = events
    .slice(0, 4)
    .map((ev) => {
      const ign = ev?.ign || ev?.playerName || ROLE_LABELS[ev?.role] || ev?.role || '队友';
      const itemName = ev?.itemName || catalog?.byId?.[ev?.itemId]?.name || ev?.itemId || '装备';
      return `${ign} 已自动购买 ${itemName}`;
    })
    .join(' · ');
  return `<div class="mc-sim-prebuy-toast" role="status">
    <span class="mc-sim-prebuy-toast-badge">预购成交</span>
    <span class="mc-sim-prebuy-toast-text">${esc(summary)}</span>
  </div>`;
}

function renderPublicEventsHtml(state) {
  const pub = state?.publicEvents;
  if (!pub || !Array.isArray(pub.slots) || !pub.slots.length) return '';
  const pot = Math.round(Number(pub.pot) || 0);
  const slotHtml = pub.slots
    .map((slot) => {
      const id = String(slot.id || '').toUpperCase();
      const tone = id === 'UPPER' ? 'is-upper' : id === 'LOWER' ? 'is-lower' : 'is-control';
      return `<article class="mc-sim-pub-card ${tone}">
        <div class="mc-sim-pub-head">
          <span class="mc-sim-pub-label">${esc(slot.label || id)}</span>
          <span class="mc-sim-pub-obj">${esc(slot.objectiveLabel || '常规')}</span>
        </div>
        <p class="mc-sim-pub-desc">${esc(slot.desc || '')}</p>
      </article>`;
    })
    .join('');
  const rulesHtml = Array.isArray(pub.pokerRules)
    ? pub.pokerRules
        .map(
          (rule) => `<div class="mc-sim-poker-rule" title="${esc(rule.detail || '')}">
            <span class="mc-sim-poker-rule-tag">${esc(rule.tag || rule.id || '')}</span>
            <span class="mc-sim-poker-rule-title">${esc(rule.title || '')}</span>
          </div>`,
        )
        .join('')
    : '';
  return `
  <div class="mc-sim-public-events" aria-label="公共事件德州博弈牌桌">
    <div class="mc-sim-pub-topbar">
      <strong class="mc-sim-pub-title">公共事件牌桌（双方共享）</strong>
      <span class="mc-sim-pot-badge">底池 R = ${pot.toLocaleString()}G</span>
    </div>
    <div class="mc-sim-pub-grid">${slotHtml}</div>
    ${rulesHtml ? `<div class="mc-sim-poker-rules">${rulesHtml}</div>` : ''}
  </div>`;
}

function renderProgressPips(progress, sideClass) {
  const count = Math.max(0, Math.min(6, Number(progress) || 0));
  const pips = [];
  for (let i = 0; i < 6; i++) {
    pips.push(`<span class="mc-sim-pip ${sideClass}${i < count ? ' is-filled' : ''}"></span>`);
  }
  return pips.join('');
}

function renderTopbarHtml(state) {
  const snap = state?.snapshot || {};
  const blue = snap.teams?.BLUE || {};
  const red = snap.teams?.RED || {};
  const blueName = state?.teamNames?.BLUE || '蓝方';
  const redName = state?.teamNames?.RED || '红方';
  const minute = Number(snap.minute ?? 0);
  const stageLabel = resolveStageLabel(minute);
  const blueGold = Math.round(Number(blue.gold) || 0);
  const redGold = Math.round(Number(red.gold) || 0);
  const goldDiff = blueGold - redGold;
  const diffText = goldDiff === 0
    ? '经济持平'
    : goldDiff > 0
      ? `${blueName} +${goldDiff}`
      : `${redName} +${Math.abs(goldDiff)}`;
  const advantage = snap.next?.advantage || 'EVEN';
  const advText = advantage === 'BLUE' ? '蓝压制' : advantage === 'RED' ? '红压制' : '均势';
  const advClass = advantage === 'BLUE' ? 'is-blue' : advantage === 'RED' ? 'is-red' : 'is-even';

  const blueDragons = Number(blue.dragons ?? 0);
  const redDragons = Number(red.dragons ?? 0);
  const mode = state?.mode === 'A' ? 'A' : 'B';
  const channel = state?.channel || 'official';
  const ended = Boolean(state?.winningSide);

  const channelOptions = NARRATOR_CHANNELS.map(
    (ch) => `<option value="${esc(ch.id)}"${ch.id === channel ? ' selected' : ''}>${esc(ch.label)}</option>`,
  ).join('');

  return `
  <header class="mc-sim-topbar">
    <div class="mc-sim-team is-blue">
      <div class="mc-sim-team-name">${esc(blueName)}</div>
      <div class="mc-sim-team-meta">
        <span class="mc-sim-gold">${blueGold.toLocaleString()}g</span>
        <span class="mc-sim-dragon">龙 ${blueDragons}</span>
        <span class="mc-sim-pips">${renderProgressPips(blue.progress, 'is-blue')}</span>
      </div>
    </div>

    <div class="mc-sim-clock-block">
      <div class="mc-sim-clock">${esc(formatClock(minute))}</div>
      <div class="mc-sim-badges">
        <span class="mc-sim-badge is-stage">${esc(stageLabel)}</span>
        <span class="mc-sim-badge is-adv ${advClass}">${esc(advText)}</span>
        <span class="mc-sim-badge is-diff">${esc(diffText)}</span>
      </div>
    </div>

    <div class="mc-sim-team is-red">
      <div class="mc-sim-team-name">${esc(redName)}</div>
      <div class="mc-sim-team-meta">
        <span class="mc-sim-pips">${renderProgressPips(red.progress, 'is-red')}</span>
        <span class="mc-sim-dragon">龙 ${redDragons}</span>
        <span class="mc-sim-gold">${redGold.toLocaleString()}g</span>
      </div>
    </div>

    <div class="mc-sim-top-controls">
      <button type="button" class="mc-sim-btn is-compact" data-sim-toggle-mode="1" title="切换模式 A/B">模式 ${esc(mode)}</button>
      <select class="mc-sim-select" data-sim-channel="1" aria-label="解说频道">${channelOptions}</select>
      <button type="button" class="mc-sim-btn is-compact" data-sim-auto-turn="1"${ended ? ' disabled' : ''}>单步推进</button>
      <button type="button" class="mc-sim-btn is-compact" data-sim-auto-pause="1"${ended ? ' disabled' : ''}>托管至节点</button>
      <button type="button" class="mc-sim-btn is-compact" data-sim-auto-end="1"${ended ? ' disabled' : ''}>推演至终局</button>
      <button type="button" class="mc-sim-btn is-compact is-gold" data-sim-handoff="1">复制正文指令</button>
    </div>
  </header>`;
}

function renderObjectivesHtml(state) {
  const snap = state?.snapshot || {};
  const blueP = Math.max(0, Math.min(6, Number(snap.teams?.BLUE?.progress ?? 0)));
  const redP = Math.max(0, Math.min(6, Number(snap.teams?.RED?.progress ?? 0)));
  const blueName = state?.teamNames?.BLUE || '蓝方';
  const redName = state?.teamNames?.RED || '红方';
  const rawWindows = Array.isArray(snap.next?.windows) ? snap.next.windows : [];
  const winTags = rawWindows.length
    ? rawWindows.map((w) => {
        const rawKey = typeof w === 'object' && w !== null ? (w.kind || w.id || '') : w;
        const key = String(rawKey).toUpperCase();
        return `<span class="mc-sim-window-tag is-live">${esc(OBJECTIVE_LABELS[key] || key)}</span>`;
      }).join('')
    : '<span class="mc-sim-window-tag is-idle">当前无关键资源窗口</span>';

  return `
  <section class="mc-sim-objectives" aria-label="双方推进与关键资源">
    <div class="mc-sim-obj-bars">
      <div class="mc-sim-obj-row is-blue">
        <span class="mc-sim-obj-team">${esc(blueName)}</span>
        <div class="mc-sim-obj-track"><div class="mc-sim-obj-fill is-blue" style="width:${Math.round((blueP / 6) * 100)}%"></div></div>
        <span class="mc-sim-obj-num">${blueP}/6</span>
      </div>
      <div class="mc-sim-obj-row is-red">
        <span class="mc-sim-obj-team">${esc(redName)}</span>
        <div class="mc-sim-obj-track"><div class="mc-sim-obj-fill is-red" style="width:${Math.round((redP / 6) * 100)}%"></div></div>
        <span class="mc-sim-obj-num">${redP}/6</span>
      </div>
    </div>
    <div class="mc-sim-obj-windows">
      <span class="mc-sim-obj-label">可争资源：</span>${winTags}
    </div>
  </section>`;
}

function renderRosterHtml(state, uiState = {}) {
  const rosterSide = resolveRosterSide(state, uiState);
  const sel = resolveSelectedPlayer(state, uiState);
  const blueName = state?.teamNames?.BLUE || '蓝方';
  const redName = state?.teamNames?.RED || '红方';
  const team = state?.snapshot?.teams?.[rosterSide] || {};
  const players = Array.isArray(team.players) ? team.players : [];
  const catalog = uiState.catalog || null;

  const rowsHtml = ROLES_ORDER.map((role) => {
    const player = players.find((p) => p.role === role) || {};
    const inv = state?.inventories?.[rosterSide]?.[role] || { slots: [], trinketId: null, earnedGold: 0, spentGold: 0 };
    const queue = state?.prebuys?.[rosterSide]?.[role] || [];
    const champId = player?.champId || '';
    const champName = player?.champName || champId || role;
    const ign = player?.ign || role;
    const level = Math.max(1, Math.min(18, Math.floor(Number(player?.level ?? 1) || 1)));
    const availGold = Math.max(0, Math.round((Number(inv.earnedGold ?? player?.gold ?? 0)) - (Number(inv.spentGold ?? 0))));
    const isSelected = sel.side === rosterSide && sel.role === role;

    const slotHtmls = [];
    for (let i = 0; i < 6; i++) {
      const slot = inv.slots?.[i] || null;
      if (slot && slot.itemId) {
        const itemName = catalog?.byId?.[slot.itemId]?.name || slot.itemId;
        slotHtmls.push(
          `<span class="mc-sim-mini-slot is-filled" title="${esc(itemName)}">${s6ItemIcon(slot.itemId, itemName, 'mc-sim-mini-img')}</span>`,
        );
      } else {
        slotHtmls.push('<span class="mc-sim-mini-slot is-empty"></span>');
      }
    }
    const trinketId = inv.trinketId || null;
    const trinketName = trinketId ? (catalog?.byId?.[trinketId]?.name || trinketId) : '无饰品';
    const trinketHtml = trinketId
      ? `<span class="mc-sim-mini-slot is-trinket" title="${esc(trinketName)}">${s6ItemIcon(trinketId, trinketName, 'mc-sim-mini-img')}</span>`
      : '<span class="mc-sim-mini-slot is-trinket is-empty"></span>';

    return `
    <div class="mc-sim-roster-row${isSelected ? ' is-selected' : ''}" data-sim-roster-row="${esc(rosterSide)}:${esc(role)}">
      <div class="mc-sim-roster-identity">
        <span class="mc-sim-roster-avatar-wrap">${s6ChampionAvatarHtml(champId, champName, 'mc-sim-roster-avatar')}</span>
        <span class="mc-sim-roster-role">${esc(ROLE_SHORT_LABELS[role] || role)}</span>
        <div class="mc-sim-roster-meta">
          <strong class="mc-sim-roster-ign">${esc(ign)}</strong>
          <span class="mc-sim-roster-sub">Lv.${level} · <em>${availGold.toLocaleString()}G</em></span>
        </div>
      </div>
      <div class="mc-sim-roster-items">
        ${slotHtmls.join('')}
        <span class="mc-sim-mini-divider" aria-hidden="true"></span>
        ${trinketHtml}
      </div>
      <div class="mc-sim-prebuy-chips">${renderPrebuyChipsHtml(queue, rosterSide, role, catalog)}</div>
      <button type="button" class="mc-sim-btn is-compact is-gold mc-sim-roster-shop-btn" data-sim-open-shop="1" data-sim-shop-side="${esc(rosterSide)}" data-sim-shop-role="${esc(role)}">商店/预购</button>
    </div>`;
  }).join('');

  return `
  <section class="mc-sim-roster ${rosterSide === 'BLUE' ? 'is-blue' : 'is-red'}" aria-label="全队装备与预购">
    <div class="mc-sim-roster-head">
      <strong class="mc-sim-roster-title">全队装备与预购</strong>
      <div class="mc-sim-roster-toggle">
        <button type="button" class="mc-sim-btn is-compact${rosterSide === 'BLUE' ? ' is-active is-blue' : ''}" data-sim-roster-side="BLUE">${esc(blueName)}</button>
        <button type="button" class="mc-sim-btn is-compact${rosterSide === 'RED' ? ' is-active is-red' : ''}" data-sim-roster-side="RED">${esc(redName)}</button>
      </div>
    </div>
    <div class="mc-sim-roster-list">${rowsHtml}</div>
  </section>`;
}

function renderShopDialogHeadHtml(state, uiState = {}) {
  const side = uiState.shopSide || resolveRosterSide(state, uiState);
  const role = uiState.shopRole || 'Mid';
  const team = state?.snapshot?.teams?.[side] || {};
  const player = (team.players || []).find((p) => p.role === role) || {};
  const ign = player?.ign || role;
  const roleLabel = ROLE_LABELS[role] || role;
  const queue = state?.prebuys?.[side]?.[role] || [];
  const status = uiState.shopPrebuyStatus || '';
  return `
    <div class="mc-sim-shop-head-top">
      <strong>S6 装备商店</strong>
      <span class="mc-sim-shop-target">为 ${esc(ign)}（${esc(roleLabel)}）配装</span>
      <button type="button" class="mc-sim-btn is-compact" data-sim-close-shop="1">关闭</button>
    </div>
    <div class="mc-sim-shop-prebuy-bar">
      <div class="mc-sim-shop-prebuy-queue">
        <span class="mc-sim-shop-prebuy-label">预购队列：</span>
        <div class="mc-sim-prebuy-chips">${renderPrebuyChipsHtml(queue, side, role, uiState.catalog)}</div>
      </div>
      <div class="mc-sim-shop-prebuy-actions">
        ${status ? `<span class="mc-sim-shop-prebuy-status">${esc(status)}</span>` : ''}
        <button type="button" class="mc-sim-btn is-compact is-gold" data-sim-add-prebuy="1">+ 将当前选中装备加入预购</button>
      </div>
    </div>`;
}

function renderPlayerCardHtml(state, uiState = {}) {
  const sel = resolveSelectedPlayer(state, uiState);
  const team = state?.snapshot?.teams?.[sel.side] || {};
  const player = (team.players || []).find((p) => p.role === sel.role) || (team.players || [])[0] || null;
  const inv = state?.inventories?.[sel.side]?.[sel.role] || { slots: [], trinketId: null, earnedGold: 0, spentGold: 0 };
  const sideLabel = sel.side === 'BLUE' ? (state?.teamNames?.BLUE || '蓝方') : (state?.teamNames?.RED || '红方');
  const sideClass = sel.side === 'BLUE' ? 'is-blue' : 'is-red';
  const champId = player?.champId || '';
  const champName = player?.champName || champId || sel.role;
  const ign = player?.ign || sel.role;
  const level = Math.max(1, Math.min(18, Math.floor(Number(player?.level ?? 1) || 1)));
  const gold = Math.round(Number(player?.gold ?? inv.earnedGold ?? 0));
  const spent = Math.round(Number(inv.spentGold ?? 0));

  const catalog = uiState.catalog || null;
  const slotHtmls = [];
  for (let i = 0; i < 6; i++) {
    const slot = inv.slots?.[i] || null;
    if (slot && slot.itemId) {
      const itemName = catalog?.byId?.[slot.itemId]?.name || slot.itemId;
      slotHtmls.push(
        `<span class="mc-sim-item-slot is-filled" title="${esc(itemName)}">${s6ItemIcon(slot.itemId, itemName, 'mc-sim-item-img')}</span>`,
      );
    } else {
      slotHtmls.push('<span class="mc-sim-item-slot is-empty"></span>');
    }
  }
  const trinketId = inv.trinketId || null;
  const trinketName = trinketId ? (catalog?.byId?.[trinketId]?.name || trinketId) : '无饰品';
  const trinketHtml = trinketId
    ? `<span class="mc-sim-item-slot is-trinket" title="${esc(trinketName)}">${s6ItemIcon(trinketId, trinketName, 'mc-sim-item-img')}</span>`
    : '<span class="mc-sim-item-slot is-trinket is-empty"></span>';

  return `
  <section class="mc-sim-player-card ${sideClass}" aria-label="选中选手检视">
    <div class="mc-sim-player-head">
      <div class="mc-sim-player-avatar-wrap">
        ${s6ChampionAvatarHtml(champId, champName, 'mc-sim-player-avatar')}
        <span class="mc-sim-player-lvl">Lv.${level}</span>
      </div>
      <div class="mc-sim-player-info">
        <div class="mc-sim-player-title">
          <strong class="mc-sim-player-ign">${esc(ign)}</strong>
          <span class="mc-sim-player-role">${esc(sideLabel)} · ${esc(ROLE_LABELS[sel.role] || sel.role)}</span>
        </div>
        <div class="mc-sim-player-champ">${esc(champName)}</div>
        <div class="mc-sim-player-gold">
          <span>总经济 <strong>${gold.toLocaleString()}g</strong></span>
          <span>装备投入 <strong>${spent.toLocaleString()}g</strong></span>
        </div>
      </div>
      <button type="button" class="mc-sim-btn is-gold" data-sim-open-shop="1" data-sim-shop-side="${esc(sel.side)}" data-sim-shop-role="${esc(sel.role)}">打开 S6 装备商店</button>
    </div>
    <div class="mc-sim-player-items">
      ${slotHtmls.join('')}
      <span class="mc-sim-item-divider" aria-hidden="true"></span>
      ${trinketHtml}
    </div>
  </section>`;
}

function renderFeedHtml(state) {
  const history = Array.isArray(state?.history) ? [...state.history].reverse() : [];
  if (!history.length) {
    return `
    <section class="mc-sim-feed" aria-label="对局战报时间线">
      <div class="mc-sim-feed-title">对局战报</div>
      <div class="mc-sim-feed-empty">尚未推进回合，选择战术或点击「单步推进」开始。</div>
    </section>`;
  }

  const rows = history.slice(0, 12).map(({ event, cast }) => {
    const winner = event?.winner;
    const winLabel = winner === 'BLUE'
      ? (state?.teamNames?.BLUE || '蓝方')
      : winner === 'RED'
        ? (state?.teamNames?.RED || '红方')
        : '平';
    const winClass = winner === 'BLUE' ? 'is-blue' : winner === 'RED' ? 'is-red' : 'is-even';
    const objKind = event?.objective?.kind ? (OBJECTIVE_LABELS[event.objective.kind] || event.objective.kind) : '';
    const kindLabel = KIND_LABELS[event?.kind] || event?.kind || '回合';
    return `
    <div class="mc-sim-feed-row ${winClass}">
      <span class="mc-sim-feed-turn">R${esc(event?.turn ?? 0)}</span>
      <span class="mc-sim-feed-time">${esc(formatClock(event?.end ?? event?.start ?? 0))}</span>
      <span class="mc-sim-feed-kind">${esc(kindLabel)}</span>
      <span class="mc-sim-feed-win">${esc(winLabel)}</span>
      ${objKind ? `<span class="mc-sim-feed-obj">${esc(objKind)}</span>` : ''}
      <span class="mc-sim-feed-text">${esc(cast?.headline || '')}</span>
    </div>`;
  }).join('');

  return `
  <section class="mc-sim-feed" aria-label="对局战报时间线">
    <div class="mc-sim-feed-title">对局战报（共 ${history.length} 回合）</div>
    <div class="mc-sim-feed-list">${rows}</div>
  </section>`;
}

function renderCastHtml(state) {
  const cast = state?.lastCast;
  const brief = state?.openingBrief;
  if (!cast) {
    const bullets = Array.isArray(brief?.bullets)
      ? `<ul class="mc-sim-cast-bullets">${brief.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
      : '';
    return `
    <section class="mc-sim-cast is-brief" aria-label="开局解说简报">
      <div class="mc-sim-cast-head">
        <span class="mc-sim-cast-badge">开局简报</span>
        <strong class="mc-sim-cast-headline">${esc(brief?.headline || '对局已就绪')}</strong>
      </div>
      <p class="mc-sim-cast-body">${esc(brief?.body || '')}</p>
      ${bullets}
    </section>`;
  }

  const tags = Array.isArray(cast.tags)
    ? cast.tags.map((t) => `<span class="mc-sim-cast-tag">${esc(t)}</span>`).join('')
    : '';
  return `
  <section class="mc-sim-cast" aria-label="最新回合解说">
    <div class="mc-sim-cast-head">
      <span class="mc-sim-cast-badge">R${esc(cast.turn)}</span>
      <strong class="mc-sim-cast-headline">${esc(cast.headline || '')}</strong>
      <div class="mc-sim-cast-tags">${tags}</div>
    </div>
    <p class="mc-sim-cast-body">${esc(cast.body || '')}</p>
  </section>`;
}

function renderDecisionsHtml(state, uiState = {}) {
  const status = state?.status;
  const ended = Boolean(state?.winningSide) || status === 'FINAL' || status === 'ENDED' || status === 'CONFIRMED';

  if (ended) {
    const winner = state?.winningSide;
    const winName = winner === 'BLUE' ? (state?.teamNames?.BLUE || '蓝方') : (state?.teamNames?.RED || '红方');
    const winClass = winner === 'BLUE' ? 'is-blue' : 'is-red';
    const mvp = state?.result?.gameSummary?.mvp || null;
    const mvpText = mvp
      ? `${mvp.ign || mvp.role || ''}（${mvp.champName || mvp.champId || ''}）`
      : '待结算';
    const isConfirmed = status === 'CONFIRMED';

    return `
    <section class="mc-sim-decisions is-final ${winClass}" aria-label="终局结算">
      <div class="mc-sim-final-banner">
        <span class="mc-sim-final-label">本局胜方</span>
        <strong class="mc-sim-final-winner">${esc(winName)}</strong>
        <span class="mc-sim-final-mvp">MVP：${esc(mvpText)}</span>
      </div>
      <div class="mc-sim-final-actions">
        <button type="button" class="mc-sim-btn is-gold" data-sim-confirm="1"${isConfirmed ? ' disabled' : ''}>${isConfirmed ? '已确认进入复盘' : '确认本局并进入复盘'}</button>
        <button type="button" class="mc-sim-btn" data-sim-handoff="1">复制终局正文指令</button>
        <button type="button" class="mc-sim-btn" data-sim-restart="1">重开一局</button>
      </div>
    </section>`;
  }

  const humanSide = resolveHumanSide(state);
  if (!humanSide) {
    const playing = Boolean(uiState.autoPlaying);
    return `
    <section class="mc-sim-decisions is-spectate" aria-label="双 AI 观战控制">
      <div class="mc-sim-spectate-note">当前为<strong>双 AI 观战模式</strong>，双方均由本地 AI 自主决策与出装。</div>
      <div class="mc-sim-spectate-actions">
        <button type="button" class="mc-sim-btn is-gold" data-sim-auto-turn="1">推演下一回合</button>
        <button type="button" class="mc-sim-btn" data-sim-toggle-play="1">${playing ? '暂停' : '自动播放'}</button>
        <button type="button" class="mc-sim-btn" data-sim-auto-end="1">直接打完</button>
      </div>
    </section>`;
  }

  if (!state?.needsHumanInput) {
    return `
    <section class="mc-sim-decisions is-waiting" aria-label="模式 A 自动推进">
      <div class="mc-sim-spectate-note">当前为<strong>模式 A</strong> 非关键节点，可自动推进至下一决策点。</div>
      <div class="mc-sim-spectate-actions">
        <button type="button" class="mc-sim-btn is-gold" data-sim-auto-pause="1">托管至节点</button>
        <button type="button" class="mc-sim-btn" data-sim-auto-turn="1">单步推进</button>
      </div>
    </section>`;
  }

  const offer = state?.offers?.[humanSide] || {};
  const TACTIC_LABELS = {
    AU: '进攻上半区', AL: '进攻下半区', DU: '守上反打', DL: '守下反打',
    T: '避战置换', S: '压缩野区', ENGAGE: '正面强开', PEEL: '反手保护', FLANK: '侧翼切入',
  };
  const TARGET_LABELS = {
    LANE: '兵线/防御塔', JUNGLE: '野区争夺', HERALD: '峡谷先锋',
    DRAGON: '元素龙', BARON: '纳什男爵', ELDER: '远古巨龙',
    T: '跨区交换', S: '低风险控野', ENGAGE: '决胜强开', PEEL: '决胜反手', FLANK: '决胜绕后',
  };
  const rawOptions = Array.isArray(offer.options)
    ? offer.options
    : Array.isArray(offer.cards)
      ? offer.cards.map((group) => {
          const items = Array.isArray(group) ? group : [group];
          const primary = items[0] || {};
          const isSplitDef = items.length > 1 && items.every((it) => it.id === 'DU' || it.id === 'DL');
          return {
            id: isSplitDef ? 'DEF_SPLIT' : primary.id,
            code: isSplitDef ? 'DU/DL' : primary.id,
            label: isSplitDef ? '主动防守（上/下）' : (TACTIC_LABELS[primary.id] || primary.id),
            desc: isSplitDef
              ? '根据下方按钮选择守上反打或守下反打'
              : `目标：${TARGET_LABELS[primary.target] || primary.target || '常规推进'}${offer.recommended === primary.id ? ' · 推荐' : ''}`,
            defenses: isSplitDef ? items : undefined,
          };
        })
      : [];
  const options = rawOptions;
  const defense = uiState.selectedDefense || 'DU';
  const spotlight = offer.spotlight || null;

  const cardsHtml = options.slice(0, 3).map((opt, idx) => {
    const code = opt.id || opt.code || opt.tactic || `OPT_${idx + 1}`;
    const displayCode = opt.code || code;
    const label = opt.label || opt.name || code;
    const desc = opt.desc || opt.summary || '';
    const isSelected = uiState.selectedTactic === code;
    const hasDef = code === 'DEF_SPLIT' || Array.isArray(opt.defenses);
    const clickCode = code === 'DEF_SPLIT' ? defense : code;
    const poker = POKER_META[code] || POKER_META[displayCode] || null;
    return `
    <button type="button" class="mc-sim-card${isSelected ? ' is-selected' : ''}" data-sim-pick-tactic="${esc(clickCode)}">
      <div class="mc-sim-card-head">
        <span class="mc-sim-card-code">${esc(displayCode)}</span>
        <strong class="mc-sim-card-title">${esc(label)}</strong>
        ${poker ? `<span class="mc-sim-poker-badge ${poker.tone}">${esc(poker.badge)}</span>` : ''}
      </div>
      ${desc ? `<p class="mc-sim-card-desc">${esc(desc)}</p>` : ''}
      ${poker ? `<p class="mc-sim-poker-hint">${esc(poker.hint)}</p>` : ''}
      ${hasDef ? `<span class="mc-sim-card-hint">选好守向后再点击提交</span>` : ''}
    </button>`;
  }).join('');

  const showDefenseRow = Boolean(offer.canSplitDefense || options.some((o) => o.id === 'DEF_SPLIT' || o.id === 'DU' || o.id === 'DL' || o.code === 'DU' || o.code === 'DL'));
  const defenseHtml = showDefenseRow
    ? `<div class="mc-sim-defense-row">
        <span class="mc-sim-defense-label">守方响应：</span>
        ${['DU', 'DL'].map((d) => `<button type="button" class="mc-sim-btn is-compact${defense === d ? ' is-active' : ''}" data-sim-pick-defense="${d}">${esc(DEFENSE_LABELS[d])}</button>`).join('')}
      </div>`
    : '';

  const spotlightHtml = spotlight
    ? `<button type="button" class="mc-sim-card is-spotlight" data-sim-pick-spotlight="${esc(spotlight.id || spotlight.role || 'SPOTLIGHT')}">
        <div class="mc-sim-card-head">
          <span class="mc-sim-card-badge">高光机会</span>
          <strong class="mc-sim-card-title">${esc(spotlight.label || ROLE_LABELS[spotlight.role] || '选手专属')}</strong>
        </div>
        <p class="mc-sim-card-desc">${esc(spotlight.desc || '触发本轮选手个人高光博弈')}</p>
      </button>`
    : `<div class="mc-sim-card is-empty-slot">
        <div class="mc-sim-card-head">
          <span class="mc-sim-card-code">第 4 槽</span>
          <strong class="mc-sim-card-title">选手专属</strong>
        </div>
        <p class="mc-sim-card-desc">本轮无个人机会</p>
      </div>`;

  return `
  <section class="mc-sim-decisions" aria-label="本回合战术决策">
    ${renderPublicEventsHtml(state)}
    <div class="mc-sim-cards-grid">
      ${cardsHtml}
      ${spotlightHtml}
    </div>
    ${defenseHtml}
  </section>`;
}

function renderLedgerHtml(state) {
  const history = Array.isArray(state?.history) ? state.history : [];
  const blueName = state?.teamNames?.BLUE || '蓝方';
  const redName = state?.teamNames?.RED || '红方';

  const rows = history.length
    ? history.map(({ event }) => {
        const bAct = event?.sides?.BLUE?.decision || event?.sides?.BLUE?.action || '—';
        const rAct = event?.sides?.RED?.decision || event?.sides?.RED?.action || '—';
        const winner = event?.winner === 'BLUE' ? blueName : event?.winner === 'RED' ? redName : '平';
        const bGold = Number(event?.sides?.BLUE?.gold ?? 0);
        const rGold = Number(event?.sides?.RED?.gold ?? 0);
        const diff = bGold - rGold;
        const diffStr = diff === 0 ? '0' : diff > 0 ? `+${diff}` : `${diff}`;
        return `<tr>
          <td>R${esc(event?.turn ?? 0)}</td>
          <td>${esc(bAct)}</td>
          <td>${esc(rAct)}</td>
          <td>${esc(winner)}</td>
          <td>${esc(event?.progress ?? 0)}</td>
          <td>${esc(diffStr)}</td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="6" class="mc-sim-ledger-empty">暂无回合账本记录</td></tr>';

  return `
  <details class="mc-sim-ledger">
    <summary class="mc-sim-ledger-summary">为什么赢 · 回合账本（${history.length}）</summary>
    <div class="mc-sim-ledger-scroll">
      <table class="mc-sim-ledger-table">
        <thead>
          <tr>
            <th>回合</th>
            <th>${esc(blueName)} 行动</th>
            <th>${esc(redName)} 行动</th>
            <th>胜方</th>
            <th>推进</th>
            <th>经济差</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </details>`;
}

export function renderMatchSimPanelHtml(state = {}, uiState = {}) {
  const handoffOpen = Boolean(uiState.handoffOpen);
  const handoffText = uiState.handoffText || '';
  const handoffHint = uiState.handoffHint || '';

  return `
  <div class="mc-sim-panel" data-sim-status="${esc(state?.status || 'READY')}">
    ${renderTopbarHtml(state)}
    <main class="mc-sim-arena">
      <div class="mc-sim-map-col">
        <div class="mc-sim-map-host">${renderMinimapHtml(state, { selectedPlayer: resolveSelectedPlayer(state, uiState) })}</div>
      </div>
      <div class="mc-sim-info-col">
        ${renderObjectivesHtml(state)}
        ${renderRosterHtml(state, uiState)}
        ${renderFeedHtml(state)}
      </div>
    </main>
    <section class="mc-sim-command">
      ${renderPrebuyToastHtml(state, uiState.catalog)}
      ${renderCastHtml(state)}
      ${renderDecisionsHtml(state, uiState)}
      ${renderLedgerHtml(state)}
    </section>

    <div class="mc-sim-shop-modal" data-sim-shop-modal="1"${uiState.shopOpen ? '' : ' hidden'}>
      <div class="mc-sim-shop-dialog" role="dialog" aria-modal="true" aria-label="S6 装备商店">
        <div class="mc-sim-shop-dialog-head">
          ${renderShopDialogHeadHtml(state, uiState)}
        </div>
        <div class="mc-sim-shop-host" data-sim-shop-host="1"></div>
      </div>
    </div>

    <div class="mc-sim-handoff-modal" data-sim-handoff-modal="1"${handoffOpen ? '' : ' hidden'}>
      <div class="mc-sim-handoff-dialog" role="dialog" aria-modal="true" aria-label="正文指令导出">
        <div class="mc-sim-handoff-head">
          <strong>正文指令预览</strong>
          <span class="mc-sim-handoff-hint">${esc(handoffHint)}</span>
          <button type="button" class="mc-sim-btn is-compact" data-sim-close-handoff="1">关闭</button>
        </div>
        <textarea class="mc-sim-handoff-text" data-sim-handoff-text="1" readonly>${esc(handoffText)}</textarea>
      </div>
    </div>
  </div>`;
}

export function mountMatchSimPanel(container, { director, catalog, onBack, onConfirmed } = {}) {
  let state = director.getState();
  let uiState = {
    catalog,
    selectedPlayer: resolveSelectedPlayer(state),
    rosterSide: resolveHumanSide(state) || 'BLUE',
    selectedTactic: null,
    selectedDefense: 'DU',
    shopOpen: false,
    shopSide: null,
    shopRole: null,
    shopPrebuyStatus: '',
    handoffOpen: false,
    handoffText: '',
    handoffHint: '',
    autoPlaying: false,
  };

  let minimap = null;
  let shopInstance = null;
  let autoPlayTimer = null;

  function stopAutoPlay() {
    if (autoPlayTimer) {
      clearInterval(autoPlayTimer);
      autoPlayTimer = null;
    }
    uiState.autoPlaying = false;
  }

  function destroyShop() {
    if (shopInstance) {
      shopInstance.destroy();
      shopInstance = null;
    }
  }

  function closeShop() {
    destroyShop();
    uiState.shopOpen = false;
    const modal = container.querySelector('[data-sim-shop-modal]');
    if (modal) modal.hidden = true;
    refresh(false);
  }

  function updateShopHeader() {
    const head = container.querySelector('.mc-sim-shop-dialog-head');
    if (head) {
      head.innerHTML = renderShopDialogHeadHtml(state, uiState);
    }
  }

  function openShop(side, role) {
    if (!catalog) return;
    destroyShop();
    uiState.shopOpen = true;
    uiState.shopSide = side;
    uiState.shopRole = role;
    uiState.shopPrebuyStatus = '';
    const modal = container.querySelector('[data-sim-shop-modal]');
    const host = container.querySelector('[data-sim-shop-host]');
    if (!modal || !host) return;
    modal.hidden = false;
    updateShopHeader();

    const view = director.getPlayerView(side, role);
    let lastInv = view.inventory;

    shopInstance = mountItemShop(host, {
      catalog,
      role,
      inventory: lastInv,
      playerContext: {
        champion: view.player?.champName || view.player?.champId || '',
        level: view.player?.level || 1,
      },
      onChange(shopState) {
        const nextInv = shopState?.inventory;
        if (!nextInv) return;
        try {
          if (nextInv.trinketId !== lastInv.trinketId && nextInv.trinketId) {
            director.setTrinketForPlayer(side, role, nextInv.trinketId);
          } else if (nextInv.history && lastInv.history && nextInv.history.length < lastInv.history.length) {
            director.undoForPlayer(side, role);
          } else {
            // 同步买卖变更：对比槽位差异
            let synced = false;
            for (let i = 0; i < 6; i++) {
              const prevSlot = lastInv.slots?.[i] || null;
              const nextSlot = nextInv.slots?.[i] || null;
              if (prevSlot && !nextSlot) {
                director.sellForPlayer(side, role, i);
                synced = true;
              } else if (nextSlot && (!prevSlot || prevSlot.itemId !== nextSlot.itemId || (nextSlot.count || 1) > (prevSlot.count || 1))) {
                director.buyForPlayer(side, role, nextSlot.itemId);
                synced = true;
              }
            }
            if (!synced && nextInv.spentGold !== lastInv.spentGold && nextInv.slots?.length) {
              const latest = nextInv.slots.find((s) => s && s.itemId);
              if (latest) director.buyForPlayer(side, role, latest.itemId);
            }
          }
          lastInv = director.getPlayerView(side, role).inventory;
          state = director.getState();
          updateInfoColumn();
        } catch {
          // 保持商店 UI 可继续操作
        }
      },
    });
  }

  function updateInfoColumn() {
    const infoCol = container.querySelector('.mc-sim-info-col');
    if (infoCol) {
      infoCol.innerHTML = [
        renderObjectivesHtml(state),
        renderRosterHtml(state, uiState),
        renderFeedHtml(state),
      ].join('');
    }
  }

  function refresh(animateTurn = false) {
    state = director.getState();
    const sel = resolveSelectedPlayer(state, uiState);
    uiState.selectedPlayer = sel;

    const mapHost = container.querySelector('.mc-sim-map-host');
    const prevTopbar = container.querySelector('.mc-sim-topbar');
    const prevInfo = container.querySelector('.mc-sim-info-col');
    const prevCmd = container.querySelector('.mc-sim-command');

    if (prevTopbar && prevInfo && prevCmd && mapHost && minimap) {
      prevTopbar.outerHTML = renderTopbarHtml(state);
      prevInfo.innerHTML = [
        renderObjectivesHtml(state),
        renderRosterHtml(state, uiState),
        renderFeedHtml(state),
      ].join('');
      prevCmd.innerHTML = [
        renderPrebuyToastHtml(state, uiState.catalog),
        renderCastHtml(state),
        renderDecisionsHtml(state, uiState),
        renderLedgerHtml(state),
      ].join('');
      const panel = container.querySelector('.mc-sim-panel');
      if (panel) panel.dataset.simStatus = state?.status || 'READY';
      if (animateTurn) {
        minimap.playTurnAnimation(state);
      } else {
        minimap.update(state, { selectedPlayer: sel });
      }
      return;
    }

    container.innerHTML = renderMatchSimPanelHtml(state, uiState);
    const nextMapHost = container.querySelector('.mc-sim-map-host');
    if (nextMapHost) {
      minimap = mountMinimap(nextMapHost, {
        initialState: state,
        onSelectPlayer(pick) {
          uiState.selectedPlayer = pick;
          minimap.update(state, { selectedPlayer: pick });
          updateInfoColumn();
        },
      });
    }
  }

  async function openHandoff() {
    const text = director.getHandoffPacket();
    uiState.handoffText = text;
    uiState.handoffOpen = true;
    uiState.handoffHint = '可手动全选复制';
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        uiState.handoffHint = '已复制到剪贴板';
      }
    } catch {
      uiState.handoffHint = '剪贴板不可用，请手动复制';
    }
    const modal = container.querySelector('[data-sim-handoff-modal]');
    const ta = container.querySelector('[data-sim-handoff-text]');
    const hint = container.querySelector('.mc-sim-handoff-hint');
    if (modal) modal.hidden = false;
    if (ta) {
      ta.value = text;
      ta.focus();
      ta.select();
    }
    if (hint) hint.textContent = uiState.handoffHint;
  }

  const onClick = (event) => {
    const btn = event.target.closest('button');
    if (!btn || !container.contains(btn)) return;

    if (btn.dataset.simToggleMode) {
      director.setMode(state.mode === 'A' ? 'B' : 'A');
      refresh(false);
      return;
    }

    if (btn.dataset.simAutoTurn) {
      if (!state.winningSide) {
        director.autoPlayTurn();
        refresh(true);
      }
      return;
    }

    if (btn.dataset.simAutoPause) {
      if (!state.winningSide) {
        director.autoPlayUntilPause();
        refresh(true);
      }
      return;
    }

    if (btn.dataset.simAutoEnd) {
      stopAutoPlay();
      if (!state.winningSide) {
        director.autoPlayToEnd();
        refresh(true);
      }
      return;
    }

    if (btn.dataset.simTogglePlay) {
      if (uiState.autoPlaying) {
        stopAutoPlay();
        refresh(false);
      } else {
        uiState.autoPlaying = true;
        refresh(false);
        autoPlayTimer = setInterval(() => {
          if (director.getState().winningSide) {
            stopAutoPlay();
            refresh(false);
            return;
          }
          director.autoPlayTurn();
          refresh(true);
        }, 1200);
      }
      return;
    }

    if (btn.dataset.simPickDefense) {
      uiState.selectedDefense = btn.dataset.simPickDefense;
      refresh(false);
      return;
    }

    if (btn.dataset.simPickTactic) {
      const humanSide = resolveHumanSide(state);
      if (!humanSide || state.winningSide) return;
      const tactic = btn.dataset.simPickTactic;
      const otherSide = humanSide === 'BLUE' ? 'RED' : 'BLUE';
      const decisions = {
        [humanSide]: tactic,
        [otherSide]: 'AUTO',
      };
      director.submitTurn(decisions);
      refresh(true);
      return;
    }

    if (btn.dataset.simPickSpotlight) {
      const humanSide = resolveHumanSide(state);
      if (!humanSide || state.winningSide) return;
      const otherSide = humanSide === 'BLUE' ? 'RED' : 'BLUE';
      director.submitTurn({
        [humanSide]: { action: 'AUTO', spotlight: true },
        [otherSide]: 'AUTO',
      });
      refresh(true);
      return;
    }

    if (btn.dataset.simRosterSide) {
      uiState.rosterSide = btn.dataset.simRosterSide === 'RED' ? 'RED' : 'BLUE';
      updateInfoColumn();
      return;
    }

    if (btn.dataset.simRemovePrebuy !== undefined) {
      const idx = Number(btn.dataset.simRemovePrebuy);
      const side = btn.dataset.simPrebuySide || uiState.shopSide || resolveRosterSide(state, uiState);
      const role = btn.dataset.simPrebuyRole || uiState.shopRole || 'Mid';
      if (Number.isInteger(idx) && typeof director.removePrebuy === 'function') {
        director.removePrebuy(side, role, idx);
        state = director.getState();
        uiState.shopPrebuyStatus = '已移除预购';
        updateInfoColumn();
        if (uiState.shopOpen) updateShopHeader();
      }
      return;
    }

    if (btn.dataset.simAddPrebuy) {
      const side = uiState.shopSide || resolveRosterSide(state, uiState);
      const role = uiState.shopRole || 'Mid';
      const badge = container.querySelector('.mc-sim-shop-host .mc-shop-id-badge');
      const rawId = (badge?.textContent || '').replace(/[^0-9]/g, '').trim();
      if (!rawId) {
        uiState.shopPrebuyStatus = '请先在商店中选中一件装备';
        updateShopHeader();
        return;
      }
      const queue = state?.prebuys?.[side]?.[role] || [];
      if (queue.includes(rawId)) {
        uiState.shopPrebuyStatus = '该装备已在预购队列';
        updateShopHeader();
        return;
      }
      if (queue.length >= 6) {
        uiState.shopPrebuyStatus = '预购队列已满（最多6件）';
        updateShopHeader();
        return;
      }
      try {
        director.addPrebuy(side, role, rawId);
        state = director.getState();
        const itemName = uiState.catalog?.byId?.[rawId]?.name || rawId;
        uiState.shopPrebuyStatus = `已预购 ${itemName}`;
        updateInfoColumn();
        updateShopHeader();
      } catch (err) {
        uiState.shopPrebuyStatus = err?.message || '加入预购失败';
        updateShopHeader();
      }
      return;
    }

    if (btn.dataset.simOpenShop) {
      openShop(btn.dataset.simShopSide || uiState.selectedPlayer.side, btn.dataset.simShopRole || uiState.selectedPlayer.role);
      return;
    }

    if (btn.dataset.simCloseShop) {
      closeShop();
      return;
    }

    if (btn.dataset.simHandoff) {
      openHandoff();
      return;
    }

    if (btn.dataset.simCloseHandoff) {
      uiState.handoffOpen = false;
      const modal = container.querySelector('[data-sim-handoff-modal]');
      if (modal) modal.hidden = true;
      return;
    }

    if (btn.dataset.simConfirm) {
      const finalState = director.confirmMatch();
      refresh(false);
      if (typeof onConfirmed === 'function') {
        onConfirmed(finalState);
      }
      return;
    }

    if (btn.dataset.simRestart) {
      stopAutoPlay();
      if (typeof onBack === 'function') {
        onBack();
      }
    }
  };

  const onChange = (event) => {
    const target = event.target;
    if (target?.dataset?.simChannel) {
      director.setChannel(target.value);
      refresh(false);
    }
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      if (uiState.shopOpen) closeShop();
      if (uiState.handoffOpen) {
        uiState.handoffOpen = false;
        const modal = container.querySelector('[data-sim-handoff-modal]');
        if (modal) modal.hidden = true;
      }
    }
  };

  container.addEventListener('click', onClick);
  container.addEventListener('change', onChange);
  document.addEventListener('keydown', onKeyDown);

  refresh(false);

  return {
    getState: () => director.getState(),
    refresh,
    destroy() {
      stopAutoPlay();
      destroyShop();
      if (minimap?.destroy) minimap.destroy();
      container.removeEventListener('click', onClick);
      container.removeEventListener('change', onChange);
      document.removeEventListener('keydown', onKeyDown);
    },
  };
}
