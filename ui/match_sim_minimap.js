// S6（6.18.1）召唤师峡谷动态小地图组件（零框架原生 ES Module，SSR 安全）
import { escapeHtml as esc } from './client_util.js';
import { S6_MAP_URL, s6ChampionAvatarHtml } from './match_sim_assets.js';
import {
  MAP_LANDMARKS,
  HOME_POSITIONS,
  computeTurretStates,
} from '../engine/match_sim/map_coords.js';
import { ROLES } from '../engine/match_sim/economy.js';

const SIDES = Object.freeze(['BLUE', 'RED']);
const PHASES = Object.freeze(['approach', 'clash', 'aftermath']);

const PHASE_LABELS = Object.freeze({
  approach: '集结',
  clash: '交锋',
  aftermath: '战果',
});

const ROLE_SHORT = Object.freeze({
  Top: '上',
  Jungle: '野',
  Mid: '中',
  ADC: '射',
  Support: '辅',
});

const FX_CLASS_MAP = Object.freeze({
  CLASH: 'is-clash',
  OBJECTIVE: 'is-objective',
  TOWER: 'is-tower',
  NEXUS: 'is-nexus',
  PING: 'is-ping',
  KILL: 'is-kill',
});

function pct(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 50;
  return Math.max(0, Math.min(100, Math.round(n * 1000) / 10));
}

function dist(a, b) {
  if (!a || !b) return 0;
  return Math.hypot((Number(b.x) || 0) - (Number(a.x) || 0), (Number(b.y) || 0) - (Number(a.y) || 0));
}

function normalizePhase(phase) {
  return PHASES.includes(phase) ? phase : 'aftermath';
}

function getMinute(state) {
  const m = Number(state?.snapshot?.minute ?? state?.lastEvent?.minute ?? 0);
  return Number.isFinite(m) ? m : 0;
}

function getWindows(state) {
  const raw = state?.snapshot?.next?.windows;
  if (!Array.isArray(raw)) return new Set();
  return new Set(raw.map((w) => String(w ?? '').toUpperCase()));
}

function getTurrets(state) {
  if (state?.turrets && Array.isArray(state.turrets.BLUE) && Array.isArray(state.turrets.RED)) {
    return state.turrets;
  }
  const blueP = Number(state?.snapshot?.teams?.BLUE?.progress ?? 0);
  const redP = Number(state?.snapshot?.teams?.RED?.progress ?? 0);
  return computeTurretStates(blueP, redP);
}

function getRosterPlayer(state, side, role) {
  const roleIdx = ROLES.indexOf(role);
  const team = state?.snapshot?.teams?.[side]
    ?? state?.snapshot?.[side]
    ?? null;
  const players = team?.players ?? state?.roster?.[side] ?? null;
  if (Array.isArray(players)) {
    const byRole = players.find((p) => p?.role === role);
    if (byRole) return byRole;
    if (roleIdx >= 0 && players[roleIdx]) return players[roleIdx];
  } else if (players && typeof players === 'object' && players[role]) {
    return players[role];
  }
  return null;
}

function resolvePlayerMeta(state, side, role) {
  const p = getRosterPlayer(state, side, role);
  const champId = p?.champId ?? p?.championId ?? p?.champion ?? '';
  const champName = p?.champName ?? p?.championName ?? p?.name ?? champId ?? role;
  const level = Math.max(1, Math.min(18, Math.floor(Number(p?.level ?? 1) || 1)));
  return { champId, champName, level };
}

function resolveTokenPose(state, side, role, framePhase) {
  const phase = normalizePhase(framePhase);
  const frameSide = state?.lastFramePositions?.[phase]?.[side];
  const pose = frameSide?.[role];
  if (pose && Number.isFinite(Number(pose.x)) && Number.isFinite(Number(pose.y))) {
    return {
      x: Number(pose.x),
      y: Number(pose.y),
      state: String(pose.state || 'lane'),
    };
  }
  const home = HOME_POSITIONS[side]?.[role] ?? { x: 0.5, y: 0.5 };
  return { x: home.x, y: home.y, state: 'lane' };
}

function isSelected(selectedPlayer, side, role) {
  if (!selectedPlayer) return false;
  return selectedPlayer.side === side && selectedPlayer.role === role;
}

function isNexusDestroyed(state, side) {
  const enemy = side === 'BLUE' ? 'RED' : 'BLUE';
  const enemyProgress = Number(state?.snapshot?.teams?.[enemy]?.progress ?? 0);
  if (enemyProgress >= 6) return true;
  const winner = state?.snapshot?.winner;
  if (winner && winner === enemy && state?.snapshot?.finished) return true;
  return false;
}

function getRosterSignature(state) {
  const parts = [];
  for (const side of SIDES) {
    for (const role of ROLES) {
      const { champId } = resolvePlayerMeta(state, side, role);
      parts.push(`${side}:${role}:${champId}`);
    }
  }
  return parts.join('|');
}

function renderPitsInner(state) {
  const minute = getMinute(state);
  const windows = getWindows(state);

  const upperIsBaron = minute >= 20;
  const upperLabel = upperIsBaron ? '大龙' : '先锋';
  const upperLive = windows.has('HERALD') || windows.has('BARON');

  const lowerIsElder = minute >= 35;
  const lowerLabel = lowerIsElder ? '远古' : '小龙';
  const lowerLive = windows.has('DRAGON') || windows.has('ELDER');

  const blueDestroyed = isNexusDestroyed(state, 'BLUE');
  const redDestroyed = isNexusDestroyed(state, 'RED');

  return [
    `<div class="mc-sim-map-pit is-upper${upperIsBaron ? ' is-baron' : ' is-herald'}${upperLive ? ' is-live' : ''}" data-sim-pit="UPPER" style="left:${pct(MAP_LANDMARKS.BARON_PIT.x)}%; top:${pct(MAP_LANDMARKS.BARON_PIT.y)}%" title="${esc(upperLabel)}坑位">`,
    `<span class="mc-sim-map-pit-badge">${esc(upperLabel)}</span>`,
    `</div>`,
    `<div class="mc-sim-map-pit is-lower${lowerIsElder ? ' is-elder' : ' is-dragon'}${lowerLive ? ' is-live' : ''}" data-sim-pit="LOWER" style="left:${pct(MAP_LANDMARKS.DRAGON_PIT.x)}%; top:${pct(MAP_LANDMARKS.DRAGON_PIT.y)}%" title="${esc(lowerLabel)}坑位">`,
    `<span class="mc-sim-map-pit-badge">${esc(lowerLabel)}</span>`,
    `</div>`,
    `<div class="mc-sim-map-nexus is-blue${blueDestroyed ? ' is-destroyed' : ''}" data-sim-nexus="BLUE" style="left:${pct(MAP_LANDMARKS.BLUE_NEXUS.x)}%; top:${pct(MAP_LANDMARKS.BLUE_NEXUS.y)}%" title="蓝方基地水晶"></div>`,
    `<div class="mc-sim-map-nexus is-red${redDestroyed ? ' is-destroyed' : ''}" data-sim-nexus="RED" style="left:${pct(MAP_LANDMARKS.RED_NEXUS.x)}%; top:${pct(MAP_LANDMARKS.RED_NEXUS.y)}%" title="红方基地水晶"></div>`,
  ].join('');
}

function renderTurretsInner(state) {
  const turrets = getTurrets(state);
  const out = [];
  for (const side of SIDES) {
    const sideClass = side === 'BLUE' ? 'is-blue' : 'is-red';
    for (const t of turrets[side] || []) {
      const statusClass = !t.alive ? 'is-dead' : t.damaged ? 'is-damaged' : 'is-alive';
      const title = `${side === 'BLUE' ? '蓝方' : '红方'} ${t.lane} ${t.tier}`;
      out.push(
        `<span class="mc-sim-map-turret ${sideClass} ${statusClass}" data-sim-turret="${esc(t.id)}" style="left:${pct(t.x)}%; top:${pct(t.y)}%" title="${esc(title)}"></span>`,
      );
    }
  }
  return out.join('');
}

function renderTrailsInner(state, framePhase, showTrails) {
  if (!showTrails) return '';
  const phase = normalizePhase(framePhase);
  if (phase !== 'clash' && phase !== 'aftermath') return '';
  const approach = state?.lastFramePositions?.approach;
  const clash = state?.lastFramePositions?.clash;
  if (!approach || !clash) return '';

  const lines = [];
  for (const side of SIDES) {
    const sideClass = side === 'BLUE' ? 'is-blue' : 'is-red';
    for (const role of ROLES) {
      const a = approach[side]?.[role];
      const b = clash[side]?.[role];
      if (!a || !b || dist(a, b) <= 0.04) continue;
      lines.push(
        `<line class="mc-sim-map-trail ${sideClass}" x1="${pct(a.x)}" y1="${pct(a.y)}" x2="${pct(b.x)}" y2="${pct(b.y)}" stroke-dasharray="2.4 1.8" />`,
      );
    }
  }
  return lines.join('');
}

function renderFxInner(state, framePhase, activeFx) {
  if (!activeFx) return '';
  const phase = normalizePhase(framePhase);
  if (phase !== 'clash' && phase !== 'aftermath') return '';
  const list = state?.lastFramePositions?.fx;
  if (!Array.isArray(list) || !list.length) return '';

  return list.map((fx, idx) => {
    const kind = String(fx?.kind ?? 'PING').toUpperCase();
    const kindClass = FX_CLASS_MAP[kind] ?? 'is-ping';
    const sideClass = fx?.side === 'BLUE' ? 'is-blue' : fx?.side === 'RED' ? 'is-red' : 'is-neutral';
    const label = fx?.label ? String(fx.label) : '';
    return [
      `<div class="mc-sim-map-fx-item ${kindClass} ${sideClass}" data-sim-fx-idx="${idx}" style="left:${pct(fx?.x)}%; top:${pct(fx?.y)}%">`,
      `<span class="mc-sim-map-fx-ring"></span>`,
      label ? `<span class="mc-sim-map-fx-label">${esc(label)}</span>` : '',
      `</div>`,
    ].join('');
  }).join('');
}

function renderTokenHtml(state, side, role, framePhase, selectedPlayer) {
  const { champId, champName, level } = resolvePlayerMeta(state, side, role);
  const pose = resolveTokenPose(state, side, role, framePhase);
  const sideClass = side === 'BLUE' ? 'is-blue' : 'is-red';
  const selClass = isSelected(selectedPlayer, side, role) ? ' is-selected' : '';
  const roleShort = ROLE_SHORT[role] ?? role;
  const title = `${side === 'BLUE' ? '蓝方' : '红方'} ${roleShort} · ${champName} (Lv.${level})`;
  const deadMark = pose.state === 'dead' ? '<span class="mc-sim-map-dead-mark">×</span>' : '';

  return [
    `<button type="button" class="mc-sim-map-token ${sideClass} is-${esc(pose.state)}${selClass}"`,
    ` data-sim-pick-side="${esc(side)}" data-sim-pick-role="${esc(role)}"`,
    ` style="left:${pct(pose.x)}%; top:${pct(pose.y)}%" title="${esc(title)}">`,
    s6ChampionAvatarHtml(champId, champName, 'mc-sim-map-avatar'),
    `<span class="mc-sim-map-lvl">${level}</span>`,
    `<span class="mc-sim-map-role">${esc(roleShort)}</span>`,
    deadMark,
    `</button>`,
  ].join('');
}

function renderTokensInner(state, framePhase, selectedPlayer) {
  const out = [];
  for (const side of SIDES) {
    for (const role of ROLES) {
      out.push(renderTokenHtml(state, side, role, framePhase, selectedPlayer));
    }
  }
  return out.join('');
}

function renderBarInner(framePhase) {
  const phase = normalizePhase(framePhase);
  const btns = PHASES.map((p) => {
    const active = p === phase ? ' is-active' : '';
    return `<button type="button" class="mc-sim-map-phase-btn${active}" data-sim-map-phase="${p}">${esc(PHASE_LABELS[p])}</button>`;
  }).join('');

  return [
    `<span class="mc-sim-map-phase-tag" data-sim-map-phase-label="1">${esc(PHASE_LABELS[phase])}</span>`,
    `<div class="mc-sim-map-phase-btns" role="group" aria-label="帧阶段切换">${btns}</div>`,
    `<button type="button" class="mc-sim-map-replay-btn" data-sim-map-replay="1" title="重播本轮动画">重播</button>`,
    `<div class="mc-sim-map-legend" aria-hidden="true">`,
    `<span class="mc-sim-map-leg is-blue">蓝</span>`,
    `<span class="mc-sim-map-leg is-red">红</span>`,
    `<span class="mc-sim-map-leg is-turret">塔</span>`,
    `<span class="mc-sim-map-leg is-obj">龙</span>`,
    `</div>`,
  ].join('');
}

export function renderMinimapHtml(state = {}, options = {}) {
  const {
    framePhase = 'aftermath',
    selectedPlayer = null,
    showTrails = true,
    activeFx = true,
  } = options;
  const phase = normalizePhase(framePhase);

  return [
    `<div class="mc-sim-map-wrap" data-sim-map-phase="${esc(phase)}">`,
    `<div class="mc-sim-map-stage">`,
    `<img class="mc-sim-map-bg" src="${esc(S6_MAP_URL)}" alt="S6 召唤师峡谷小地图" draggable="false" />`,
    `<div class="mc-sim-map-pits">${renderPitsInner(state)}</div>`,
    `<div class="mc-sim-map-turrets">${renderTurretsInner(state)}</div>`,
    `<svg class="mc-sim-map-trails" viewBox="0 0 100 100" preserveAspectRatio="none">${renderTrailsInner(state, phase, showTrails)}</svg>`,
    `<div class="mc-sim-map-fx">${renderFxInner(state, phase, activeFx)}</div>`,
    `<div class="mc-sim-map-tokens">${renderTokensInner(state, phase, selectedPlayer)}</div>`,
    `</div>`,
    `<div class="mc-sim-map-bar">${renderBarInner(phase)}</div>`,
    `</div>`,
  ].join('');
}

export function mountMinimap(container, { initialState = {}, onSelectPlayer = null } = {}) {
  let currentState = initialState;
  let currentOpts = {
    framePhase: 'aftermath',
    selectedPlayer: null,
    showTrails: true,
    activeFx: true,
  };
  let rosterSig = '';
  let timers = [];

  function clearTimers() {
    while (timers.length) {
      clearTimeout(timers.pop());
    }
  }

  function fullRender() {
    container.innerHTML = renderMinimapHtml(currentState, currentOpts);
    rosterSig = getRosterSignature(currentState);
  }

  function patchInPlace() {
    const wrap = container.querySelector('.mc-sim-map-wrap');
    if (!wrap) {
      fullRender();
      return;
    }
    const phase = normalizePhase(currentOpts.framePhase);
    wrap.dataset.simMapPhase = phase;

    const pitsEl = wrap.querySelector('.mc-sim-map-pits');
    if (pitsEl) pitsEl.innerHTML = renderPitsInner(currentState);

    const turretsEl = wrap.querySelector('.mc-sim-map-turrets');
    if (turretsEl) turretsEl.innerHTML = renderTurretsInner(currentState);

    const trailsEl = wrap.querySelector('.mc-sim-map-trails');
    if (trailsEl) trailsEl.innerHTML = renderTrailsInner(currentState, phase, currentOpts.showTrails);

    const fxEl = wrap.querySelector('.mc-sim-map-fx');
    if (fxEl) fxEl.innerHTML = renderFxInner(currentState, phase, currentOpts.activeFx);

    // 原地复用英雄令牌，保证 CSS left/top transition 丝滑生效
    for (const side of SIDES) {
      const sideClass = side === 'BLUE' ? 'is-blue' : 'is-red';
      for (const role of ROLES) {
        const btn = wrap.querySelector(
          `.mc-sim-map-token[data-sim-pick-side="${side}"][data-sim-pick-role="${role}"]`,
        );
        if (!btn) {
          fullRender();
          return;
        }
        const { champName, level } = resolvePlayerMeta(currentState, side, role);
        const pose = resolveTokenPose(currentState, side, role, phase);
        const selClass = isSelected(currentOpts.selectedPlayer, side, role) ? ' is-selected' : '';
        btn.className = `mc-sim-map-token ${sideClass} is-${pose.state}${selClass}`;
        btn.style.left = `${pct(pose.x)}%`;
        btn.style.top = `${pct(pose.y)}%`;
        btn.title = `${side === 'BLUE' ? '蓝方' : '红方'} ${ROLE_SHORT[role] ?? role} · ${champName} (Lv.${level})`;

        const lvlEl = btn.querySelector('.mc-sim-map-lvl');
        if (lvlEl) lvlEl.textContent = String(level);

        const deadEl = btn.querySelector('.mc-sim-map-dead-mark');
        if (pose.state === 'dead' && !deadEl) {
          const mark = document.createElement('span');
          mark.className = 'mc-sim-map-dead-mark';
          mark.textContent = '×';
          btn.appendChild(mark);
        } else if (pose.state !== 'dead' && deadEl) {
          deadEl.remove();
        }
      }
    }

    const labelEl = wrap.querySelector('[data-sim-map-phase-label]');
    if (labelEl) labelEl.textContent = PHASE_LABELS[phase];

    wrap.querySelectorAll('[data-sim-map-phase]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.simMapPhase === phase);
    });
  }

  function update(nextState, opts = {}) {
    if (nextState !== undefined) currentState = nextState;
    currentOpts = { ...currentOpts, ...opts };
    currentOpts.framePhase = normalizePhase(currentOpts.framePhase);
    const nextSig = getRosterSignature(currentState);
    if (!container.querySelector('.mc-sim-map-wrap') || nextSig !== rosterSig) {
      fullRender();
    } else {
      patchInPlace();
    }
  }

  function playTurnAnimation(nextState) {
    clearTimers();
    if (nextState !== undefined) currentState = nextState;
    update(currentState, { framePhase: 'approach', activeFx: false });
    timers.push(setTimeout(() => {
      update(currentState, { framePhase: 'clash', activeFx: true });
    }, 480));
    timers.push(setTimeout(() => {
      update(currentState, { framePhase: 'aftermath', activeFx: true });
    }, 1320));
  }

  function handleClick(ev) {
    const target = ev.target instanceof Element ? ev.target : null;
    if (!target) return;

    const replayBtn = target.closest('[data-sim-map-replay]');
    if (replayBtn && container.contains(replayBtn)) {
      playTurnAnimation(currentState);
      return;
    }

    const phaseBtn = target.closest('[data-sim-map-phase]');
    if (phaseBtn && container.contains(phaseBtn)) {
      clearTimers();
      update(currentState, { framePhase: phaseBtn.dataset.simMapPhase, activeFx: true });
      return;
    }

    const tokenBtn = target.closest('[data-sim-pick-side][data-sim-pick-role]');
    if (tokenBtn && container.contains(tokenBtn)) {
      const side = tokenBtn.dataset.simPickSide;
      const role = tokenBtn.dataset.simPickRole;
      update(currentState, { selectedPlayer: { side, role } });
      if (typeof onSelectPlayer === 'function') {
        onSelectPlayer({ side, role });
      }
    }
  }

  fullRender();
  container.addEventListener('click', handleClick);

  return {
    update,
    playTurnAnimation,
    destroy() {
      clearTimers();
      container.removeEventListener('click', handleClick);
    },
  };
}
