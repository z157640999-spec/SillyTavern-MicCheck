// S6（6.18.1）装备原版图标清单与路径解析（参照 ui/prep_icons.js 与 ui/city_themes.js）
import { escapeHtml as esc } from './client_util.js';

export const S6_ITEM_VERSION = '6.18';

export const S6_ITEM_IDS = Object.freeze([
  '1001', '1004', '1006', '1011', '1018', '1026', '1027', '1028', '1029', '1031', '1033', '1036', '1037', '1038',
  '1039', '1041', '1042', '1043', '1051', '1052', '1053', '1054', '1055', '1056', '1057', '1058', '1082', '1083',
  '1400', '1401', '1402', '1408', '1409', '1410', '1412', '1413', '1414', '1416', '1418', '1419',
  '2003', '2015', '2031', '2032', '2033', '2043', '2045', '2049', '2053', '2138', '2139', '2140',
  '2301', '2302', '2303',
  '3001', '3003', '3004', '3006', '3009', '3010', '3020', '3022', '3024', '3025', '3026', '3027', '3028', '3030',
  '3031', '3033', '3034', '3035', '3036', '3040', '3041', '3042', '3044', '3046', '3047', '3050', '3052', '3053',
  '3056', '3057', '3060', '3065', '3067', '3068', '3069', '3070', '3071', '3072', '3074', '3075', '3077', '3078',
  '3082', '3083', '3085', '3086', '3087', '3089', '3091', '3092', '3094', '3096', '3097', '3098', '3100', '3101',
  '3102', '3105', '3108', '3110', '3111', '3113', '3114', '3115', '3116', '3117', '3123', '3124', '3133', '3134',
  '3135', '3136', '3139', '3140', '3142', '3143', '3144', '3145', '3146', '3147', '3151', '3152', '3153', '3155',
  '3156', '3157', '3158', '3165', '3174', '3190', '3191', '3196', '3197', '3198', '3200', '3211', '3222', '3285',
  '3301', '3302', '3303', '3340', '3341', '3363', '3364', '3401', '3504', '3508', '3512', '3599',
  '3706', '3711', '3715', '3742', '3748', '3751', '3800', '3801', '3802', '3812', '3901', '3902', '3903',
]);

const S6_ITEM_ID_SET = new Set(S6_ITEM_IDS);

export const S6_ITEM_ICON_PUBLIC_PATHS = Object.freeze(
  S6_ITEM_IDS.map((id) => `/assets/items/${S6_ITEM_VERSION}/${id}.png`),
);

export function getS6ItemIconRelPath(itemId) {
  const id = String(itemId ?? '').trim();
  return S6_ITEM_ID_SET.has(id) ? `items/${S6_ITEM_VERSION}/${id}.png` : null;
}

export function getS6ItemIconUrl(itemId) {
  const rel = getS6ItemIconRelPath(itemId);
  return rel ? new URL(`../assets/${rel}`, import.meta.url).href : null;
}

export function s6ItemIcon(itemId, alt = '', className = 'mc-shop-item-img') {
  const url = getS6ItemIconUrl(itemId);
  if (!url) {
    return `<span class="${esc(className)} is-missing" aria-hidden="true">?</span>`;
  }
  return `<img class="${esc(className)}" data-shop-icon="${esc(itemId)}" src="${esc(url)}" alt="${esc(alt)}" draggable="false" loading="lazy" />`;
}
