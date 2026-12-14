// 本地队徽优先于示意图，显式指定的安全 URL 优先于内置资源。
import { localMark } from './team_marks.js';
import { escapeHtml as esc } from './client_util.js';
import { REAL_WORLD_TEAM_SVGS, buildRealTeamSvgMarkup, getRealTeamSvgDataUri } from './team_logo_vectors.js';

export { REAL_WORLD_TEAM_SVGS };

// 兼容旧的档案键映射；不是本地图源清单
export const TEAM_LOGO_FILES = Object.freeze({
  // === LPL (29) ===
  RNG:  'Royal_Never_Give_Uplogo_square.png',
  EDG:  'EDward_Gaminglogo_square.png',
  IG:   'Invictus_Gaminglogo_square.png',
  FPX:  'FunPlus_Phoenixlogo_square.png',
  WE:   'Team_WElogo_square.png',
  TES:  'Top_Esportslogo_square.png',
  TOP:  'Topsports_Gaminglogo_square.png',
  JDG:  'JD_Gaminglogo_square.png',
  BLG:  'Bilibili_Gaminglogo_square.png',
  SN:   'Suninglogo_square.png',
  SNG:  'SuningOldlogo_square.png',
  LNG:  'LNG_Esportslogo_square.png',
  SS:   'Snake_Esportslogo_square.png',
  OMG:  'Oh_My_Godlogo_square.png',
  LGD:  'LGD_Gaminglogo_square.png',
  RW:   'Rogue_Warriorslogo_square.png',
  VG:   'Vici_Gaminglogo_square.png',
  V5:   'Victory_Fivelogo_square.png',
  IM:   'I_Maylogo_square.png',
  QG:   'QG_Reaperslogo_square.png',
  NB:   'Newbeelogo_square.png',
  GT:   'Game_Talentslogo_square.png',
  DAN:  'DAN_Gaminglogo_square.png',
  SDG:  'SinoDragon_Gaminglogo_square.png',
  DMO:  'Dominus_Esportslogo_square.png',
  EPA:  'Energy_Pacemaker.Alllogo_square.png',
  HYG:  'Hyper_Youth_Gaminglogo_square.png',
  M3:   'Masters_3logo_square.png',
  SAT:  'Saint_Gaminglogo_square.png',

  // === LCK (22) ===
  SKT:  'SK_Telecom_T1logo_square.png',
  ROX:  'ROX_Tigerslogo_square.png',
  SSG:  'Samsung_Galaxylogo_square.png',
  GEN:  'Gen.Glogo_square.png',
  KSV:  'KSV_eSportslogo_square.png',
  KT:   'KT_Rolsterlogo_square.png',
  LZ:   'Longzhu_Gaminglogo_square.png',
  KZ:   'Kingzone_DragonXlogo_square.png',
  GRF:  'Griffin_(Korean_Team)logo_square.png',
  DWG:  'DAMWON_Gaminglogo_square.png',
  AF:   'Afreeca_Freecslogo_square.png',
  AFS:  'Afreeca_Freecslogo_square.png',
  HLE:  'Hanwha_Life_Esportslogo_square.png',
  SB:   'SANDBOX_Gaminglogo_square.png',
  JAG:  'Jin_Air_Green_Wingslogo_square.png',
  MVP:  'MVPlogo_square.png',
  BBQ:  'Bbq_Oliverslogo_square.png',
  CJ:   'CJ_Entuslogo_square.png',
  KDM:  'Kongdoo_Monsterlogo_square.png',
  ESC:  'ESC_Everlogo_square.png',
  EEW:  'Ever8_Winnerslogo_square.png',

  // === EU (6) ===
  FNC:  'Fnaticlogo_square.png',
  G2:   'G2_Esportslogo_square.png',
  H2K:  'H2k-Gaminglogo_square.png',
  MSF:  'Misfits_Gaminglogo_square.png',
  SPY:  'Splycelogo_square.png',
  VIT:  'Team_Vitalitylogo_square.png',

  // === NA (7) ===
  TSM:  'Team_SoloMidlogo_square.png',
  C9:   'Cloud9logo_square.png',
  TL:   'Team_Liquidlogo_square.png',
  CLG:  'Counter_Logic_Gaminglogo_square.png',
  IMT:  'Immortalslogo_square.png',
  '100T': '100_Thieveslogo_square.png',
  CG:   'Clutch_Gaminglogo_square.png',

  // === LMS (6) ===
  FW:   'Flash_Wolveslogo_square.png',
  AHQ:  'Ahq_eSports_Clublogo_square.png',
  JT:   'J_Teamlogo_square.png',
  HKA:  'Hong_Kong_Attitudelogo_square.png',
  MAD:  'MAD_Teamlogo_square.png',
  GRX:  'G-Rexlogo_square.png',

  // === VCS (7) ===
  GAM:  'GAM_Esportslogo_square.png',
  PVB:  'Phong_Vu_Buffalologo_square.png',
  DBL:  'Dashing_Buffalologo_square.png',
  EVOS: 'EVOS_Esportslogo_square.png',
  YG:   'Young_Generationlogo_square.png',
  LK:   'Lowkey_Esports.Vietnamlogo_square.png',
  SAJ:  'Saigon_Jokerslogo_square.png',

  // === WILDCARD (21) ===
  ANX:  'Albus_NoX_Lunalogo_square.png',
  INTZ: 'INTZlogo_square.png',
  SUP:  'SuperMassive_Blazelogo_square.png',
  FB:   '1907_Fenerbahce_Esportslogo_square.png',
  RYL:  'Royal_Youthlogo_square.png',
  GMB:  'Gambit_Esportslogo_square.png',
  UOL:  'Unicorns_Of_Lovelogo_square.png',
  DFM:  'DetonatioN_FocusMelogo_square.png',
  RPG:  'Rampagelogo_square.png',
  DW:   'Dire_Wolveslogo_square.png',
  CHF:  'The_Chiefs_Esports_Clublogo_square.png',
  MMM:  'MAMMOTHlogo_square.png',
  LYN:  'Lyon_Gaming_(2013_Latin_American_Team)logo_square.png',
  INF:  'Infinity_(Latin_American_Team)logo_square.png',
  KLG:  'Kaos_Latin_Gamerslogo_square.png',
  ISG:  'Isuruslogo_square.png',
  ONE:  'Team_oNelogo_square.png',
  KBM:  'KaBuM!_Esportslogo_square.png',
  FLA:  'Flamengo_Esportslogo_square.png',
  ASC:  'Ascension_Gaminglogo_square.png',
  MEGA: 'MEGAlogo_square.png',
});

// 自定义未知队标时的兜底配色：[bg1, bg2, accent, text, shape]
export const TEAM_BRAND_PALETTE = Object.freeze({
  RNG:  ['#14110b', '#2b2210', '#d4af37', '#f7e39c', 'crest'],
  EDG:  ['#0f131a', '#1b2434', '#cbd5e1', '#f8fafc', 'shield'],
  IG:   ['#111317', '#262930', '#e5e7eb', '#ffffff', 'crest'],
  FPX:  ['#2b0b0e', '#5c1418', '#f59e0b', '#fef08a', 'crest'],
  WE:   ['#2c0a0d', '#7f1d1d', '#f87171', '#ffffff', 'shield'],
  TES:  ['#1a0d10', '#450a0a', '#ef4444', '#fecaca', 'crest'],
  TOP:  ['#18181b', '#3f3f46', '#ef4444', '#fafafa', 'shield'],
  JDG:  ['#23090e', '#58121f', '#e11d48', '#ffe4e6', 'hex'],
  BLG:  ['#082f49', '#0369a1', '#38bdf8', '#f0f9ff', 'hex'],
  SN:   ['#291d04', '#713f12', '#facc15', '#fef9c3', 'crest'],
  SNG:  ['#291d04', '#713f12', '#facc15', '#fef9c3', 'crest'],
  LNG:  ['#082f49', '#0f4c81', '#38bdf8', '#e0f2fe', 'crest'],
  SS:   ['#06281e', '#0f5132', '#22c55e', '#dcfce7', 'hex'],
  OMG:  ['#111111', '#27272a', '#d4d4d8', '#ffffff', 'diamond'],
  LGD:  ['#2a0a0e', '#7f1d1d', '#ef4444', '#fee2e2', 'shield'],
  RW:   ['#260c0c', '#6b1414', '#fbbf24', '#fef3c7', 'crest'],
  VG:   ['#0b1a2a', '#1d3557', '#60a5fa', '#e0f2fe', 'shield'],
  V5:   ['#0e1b2a', '#1e3a5f', '#38bdf8', '#f0f9ff', 'diamond'],
  SKT:  ['#2a080c', '#7f1d1d', '#fbbf24', '#fef08a', 'crest'],
  ROX:  ['#2a1205', '#9a3412', '#fb923c', '#ffedd5', 'crest'],
  SSG:  ['#0c1b33', '#1d4ed8', '#93c5fd', '#ffffff', 'shield'],
  GEN:  ['#171307', '#3b2e0a', '#eab308', '#fef08a', 'crest'],
  KT:   ['#290a0c', '#881337', '#fb7185', '#ffffff', 'shield'],
  LZ:   ['#082540', '#0284c7', '#38bdf8', '#f0f9ff', 'crest'],
  KZ:   ['#082540', '#0284c7', '#38bdf8', '#f0f9ff', 'crest'],
  GRF:  ['#2a0a0c', '#991b1b', '#f87171', '#ffffff', 'crest'],
  DWG:  ['#082a2c', '#0f766e', '#2dd4bf', '#ccfbf1', 'hex'],
  FNC:  ['#1c1106', '#9a3412', '#f97316', '#ffedd5', 'crest'],
  G2:   ['#141416', '#27272a', '#ef4444', '#ffffff', 'crest'],
  TSM:  ['#111113', '#27272a', '#d4d4d8', '#ffffff', 'shield'],
  C9:   ['#082a42', '#0284c7', '#38bdf8', '#ffffff', 'hex'],
  TL:   ['#0a1930', '#1e3a8a', '#fbbf24', '#f8fafc', 'crest'],
  FW:   ['#091d36', '#1d4ed8', '#93c5fd', '#ffffff', 'crest'],
  GAM:  ['#261d04', '#713f12', '#facc15', '#fef9c3', 'crest'],
});

const REGION_FALLBACK_PALETTE = Object.freeze({
  LPL:      ['#2a0a0e', '#7f1d1d', '#f59e0b', '#fef3c7', 'shield'],
  LCK:      ['#0c1b33', '#1e3a8a', '#60a5fa', '#eff6ff', 'crest'],
  EU:       ['#08242e', '#0f766e', '#2dd4bf', '#ccfbf1', 'hex'],
  NA:       ['#0a1930', '#1d4ed8', '#fbbf24', '#f8fafc', 'shield'],
  LMS:      ['#1a1033', '#5b21b6', '#c084fc', '#f5f3ff', 'hex'],
  VCS:      ['#261205', '#b45309', '#facc15', '#fef9c3', 'diamond'],
  WILDCARD: ['#161c24', '#334155', '#94a3b8', '#f8fafc', 'diamond'],
});

function shapePath(shape) {
  switch (shape) {
    case 'hex': return 'M20 2 L35 10.5 L35 29.5 L20 38 L5 29.5 L5 10.5 Z';
    case 'diamond': return 'M20 2 L37 20 L20 38 L3 20 Z';
    case 'crest': return 'M6 5 L20 2 L34 5 L34 21 C34 30 27 35 20 38 C13 35 6 30 6 21 Z';
    default: return 'M6 4 L34 4 L34 20 C34 29.5 27.5 34.5 20 38 C12.5 34.5 6 29.5 6 20 Z';
  }
}

export function getTeamLogoUrl(teamOrTag, date = '') {
  const isObj = teamOrTag && typeof teamOrTag === 'object';
  if (isObj && typeof teamOrTag.logo_url === 'string' && teamOrTag.logo_url.trim()) {
    try {
      const url = new URL(teamOrTag.logo_url.trim());
      if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && url.hostname) {
        return url.href;
      }
    } catch { /* fall through to built-in real-world emblem */ }
  }
  const tag = String(isObj ? (teamOrTag.team_tag || '') : (teamOrTag || '')).trim().toUpperCase();
  return localMark(tag, teamOrTag, date) || getRealTeamSvgDataUri(tag);
}

export function getTeamLogoPalette(teamTag = '', region = 'LPL') {
  const upper = String(teamTag || '').trim().toUpperCase();
  if (Object.hasOwn(TEAM_BRAND_PALETTE, upper)) return TEAM_BRAND_PALETTE[upper];
  const reg = String(region || 'LPL').toUpperCase();
  return REGION_FALLBACK_PALETTE[reg] || REGION_FALLBACK_PALETTE.LPL;
}

function renderFallbackSvg(tag, reg, px, hidden = false) {
  const upper = String(tag || '').trim().toUpperCase();
  if (Object.hasOwn(REAL_WORLD_TEAM_SVGS, upper)) {
    return buildRealTeamSvgMarkup(upper, px, { className: 'mc-team-logo-fallback', hidden });
  }
  const [bg1, bg2, accent, textColor, shape] = getTeamLogoPalette(tag, reg);
  const display = tag.slice(0, 4);
  const fontSize = display.length >= 4 ? 10 : display.length === 3 ? 11.5 : 13.5;
  const path = shapePath(shape);
  const styleAttr = hidden ? ' style="display:none"' : '';
  return `<svg class="mc-team-logo-fallback" viewBox="0 0 40 40" width="${px}" height="${px}" role="img" aria-label="${esc(tag)} 队标"${styleAttr} xmlns="http://www.w3.org/2000/svg"><path d="${path}" fill="${bg2}" stroke="${accent}" stroke-width="2.2"/><path d="${path}" fill="${bg1}" fill-opacity="0.45" transform="translate(20 20) scale(0.84) translate(-20 -20)"/><text x="20" y="24.2" text-anchor="middle" fill="${textColor}" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-weight="800" font-size="${fontSize}">${esc(display)}</text></svg>`;
}

/**
 * 渲染战队真实队标（内置本地标识 / 自定义图片 URL + 断网自动兜底）
 */
export function renderTeamLogo(teamOrTag, { size = 28, region = 'LPL', className = '', date = '' } = {}) {
  const isObj = teamOrTag && typeof teamOrTag === 'object';
  const tag = String(isObj ? (teamOrTag.team_tag || teamOrTag.team_name || '?') : (teamOrTag || '?')).trim();
  const reg = String(isObj ? (teamOrTag.region || region) : region).toUpperCase();
  const px = Math.max(16, Math.min(96, Number(size) || 28));
  const extraClass = className ? ` ${esc(className)}` : '';
  const url = getTeamLogoUrl(teamOrTag, date);
  const isFallback = !url || url.startsWith('data:');
  const label = esc(tag + (isFallback ? ' · 队标示意图' : ' 队标'));
  const light = /\/team_marks\/(?:IG|TSM|MAD|LK|JT|IM|SB|100T|OMG19|DWG)\.webp$/.test(url);

  if (url) {
    return `<span class="mc-team-logo-wrap${light ? ' is-light-mark' : ''}${extraClass}" style="width:${px}px;height:${px}px;"><img class="mc-team-logo-img" src="${esc(url)}" width="${px}" height="${px}" alt="${label}" title="${label}" loading="lazy" referrerpolicy="no-referrer">${renderFallbackSvg(tag, reg, px, true)}</span>`;
  }
  return `<span class="mc-team-logo-wrap${extraClass}" style="width:${px}px;height:${px}px;" title="${label}">${renderFallbackSvg(tag, reg, px, false)}</span>`;
}
