// S6（6.18.1）召唤师峡谷小地图与 30 位 WCS 核心英雄头像离线资源索引
import { escapeHtml as esc } from './client_util.js';

export const S6_MAP_PUBLIC_PATH = '/assets/match_sim/map11_6_18.png';
export const S6_MAP_URL = './assets/match_sim/map11_6_18.png';

export const S6_CHAMPION_ICON_IDS = Object.freeze([
  'Rumble', 'Poppy', 'Jayce', 'Kennen', 'Gnar', 'Trundle',
  'LeeSin', 'Olaf', 'Elise', 'RekSai', 'Nidalee', 'Graves',
  'Viktor', 'Cassiopeia', 'Ryze', 'Syndra', 'Vladimir', 'Orianna',
  'Jhin', 'Caitlyn', 'Ezreal', 'Sivir', 'Lucian', 'Ashe',
  'Karma', 'Nami', 'Alistar', 'Zyra', 'Braum', 'Bard',
]);

const S6_CHAMPION_NORM_MAP = new Map(
  S6_CHAMPION_ICON_IDS.map((id) => [id.toLowerCase(), id]),
);

export const S6_MATCH_ASSET_PUBLIC_PATHS = Object.freeze([
  S6_MAP_PUBLIC_PATH,
  ...S6_CHAMPION_ICON_IDS.map((id) => `/assets/match_sim/champions/${id}.png`),
]);

function normalizeChampionKey(champId) {
  return String(champId ?? '')
    .trim()
    .replace(/[\s'’]+/g, '')
    .toLowerCase();
}

export function getS6ChampionIconUrl(champId) {
  const canonicalId = S6_CHAMPION_NORM_MAP.get(normalizeChampionKey(champId));
  return canonicalId ? `./assets/match_sim/champions/${canonicalId}.png` : null;
}

export function s6ChampionAvatarHtml(champId, displayName = champId, className = 'mc-sim-avatar') {
  const safeName = String(displayName ?? champId ?? '').trim() || '?';
  const url = getS6ChampionIconUrl(champId);
  if (!url) {
    const initial = safeName.slice(0, 1);
    return `<span class="${esc(className)} is-fallback" title="${esc(safeName)}" aria-label="${esc(safeName)}">${esc(initial)}</span>`;
  }
  return `<img class="${esc(className)}" src="${esc(url)}" alt="${esc(safeName)}" loading="lazy" draggable="false" />`;
}
