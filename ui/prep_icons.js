import { escapeHtml as esc } from './client_util.js';

const SPELL_IDS = [
  'Flash', 'Teleport', 'Smite', 'Ignite', 'Heal', 'Exhaust', 'Barrier', 'Cleanse', 'Ghost',
];

const TREE_IDS = [
  'FEROCITY', 'CUNNING', 'RESOLVE', 'PRECISION', 'DOMINATION', 'SORCERY', 'INSPIRATION',
];

const KEYSTONE_IDS = [
  'warlords_bloodlust', 'fervor_of_battle', 'deathfire_touch',
  'stormraiders_surge', 'thunderlords_decree', 'windspeakers_blessing',
  'grasp_of_the_undying', 'strength_of_the_ages', 'bond_of_stone',
  'courage_of_the_colossus', 'stoneborn_pact',
  'press_the_attack', 'lethal_tempo', 'fleet_footwork', 'conqueror',
  'electrocute', 'predator', 'dark_harvest', 'hail_of_blades',
  'summon_aery', 'arcane_comet', 'phase_rush',
  'aftershock', 'guardian',
  'glacial_augment', 'kleptomancy', 'unsealed_spellbook', 'omnistone',
];

const MINOR_IDS = [
  'overheal', 'triumph', 'presence_of_mind',
  'legend_alacrity', 'legend_tenacity', 'legend_bloodline',
  'coup_de_grace', 'cut_down', 'last_stand',
  'cheap_shot', 'taste_of_blood', 'sudden_impact',
  'zombie_ward', 'ghost_poro', 'eyeball_collection',
  'ravenous_hunter', 'ingenious_hunter', 'relentless_hunter', 'ultimate_hunter',
  'nullifying_orb', 'manaflow_band', 'the_ultimate_hat', 'nimbus_cloak',
  'transcendence', 'celerity', 'absolute_focus',
  'scorch', 'waterwalking', 'gathering_storm',
  'demolish', 'font_of_life', 'bone_plating', 'shield_bash',
  'iron_skin', 'mirror_shell', 'conditioning', 'second_wind', 'chrysalis',
  'overgrowth', 'revitalize', 'unflinching',
  'hextech_flashtraption', 'magical_footwear', 'perfect_timing',
  'futures_market', 'minion_dematerializer', 'biscuit_delivery',
  'cosmic_insight', 'approach_velocity', 'celestial_body', 'time_warp_tonic',
];

const SHARD_IDS = [
  'adaptive_off', 'attack_speed', 'scaling_cdr',
  'adaptive_flex', 'armor_flex', 'mr_flex',
  'scaling_hp', 'armor_def', 'mr_def',
];

const RUNEPAGE_IDS = [
  'ad_as_standard', 'ad_pen_bruiser', 'ap_mpen_cdr', 'ap_ms_roam',
  'jg_as_armor', 'jg_ap_clear', 'tank_armor_hp', 'sup_utility_gp',
  's7_sup_ardent_gp10', 's7_adc_warlord_as', 's7_tank_colossus',
];

const LEGACY_SQUARE_KEYS = new Set([
  'FEROCITY', 'CUNNING',
  'warlords_bloodlust', 'fervor_of_battle', 'deathfire_touch',
  'stormraiders_surge', 'thunderlords_decree', 'windspeakers_blessing',
  'grasp_of_the_undying', 'strength_of_the_ages', 'bond_of_stone',
  'courage_of_the_colossus', 'stoneborn_pact',
]);

const ICON_REL_MAP = new Map([
  ...SPELL_IDS.map((id) => [id, `spells/${id}.png`]),
  ...TREE_IDS.map((id) => [id, `trees/${id}.png`]),
  ...KEYSTONE_IDS.map((id) => [id, `keystones/${id}.png`]),
  ...MINOR_IDS.map((id) => [id, `minors/${id}.png`]),
  ...SHARD_IDS.map((id) => [id, `shards/${id}.png`]),
  ...RUNEPAGE_IDS.map((id) => [id, `runepages/${id}.png`]),
]);

export const LOADOUT_ICON_PUBLIC_PATHS = Object.freeze([
  ...SPELL_IDS.map((id) => `/assets/loadout/spells/${id}.png`),
  ...TREE_IDS.map((id) => `/assets/loadout/trees/${id}.png`),
  ...KEYSTONE_IDS.map((id) => `/assets/loadout/keystones/${id}.png`),
  '/assets/loadout/keystones/grasp_of_the_undying_reforged.png',
  ...MINOR_IDS.map((id) => `/assets/loadout/minors/${id}.png`),
  ...SHARD_IDS.map((id) => `/assets/loadout/shards/${id}.png`),
  ...RUNEPAGE_IDS.map((id) => `/assets/loadout/runepages/${id}.png`),
]);

const FALLBACK_STAR = 'M16 1L19 13 30 16 19 19 16 31 13 19 2 16 13 13Z';

export function getPrepIconRelPath(id, { systemType = '' } = {}) {
  if (id === 'grasp_of_the_undying' && String(systemType).startsWith('runes_')) {
    return 'keystones/grasp_of_the_undying_reforged.png';
  }
  return ICON_REL_MAP.get(id) || null;
}

export function getPrepIconUrl(id, options = {}) {
  const rel = getPrepIconRelPath(id, options);
  return rel ? new URL(`../assets/loadout/${rel}`, import.meta.url).href : null;
}

export function prepIcon(id, options = {}) {
  const rel = getPrepIconRelPath(id, options);
  if (!rel) {
    return `<svg class="mc-prep-icon" data-prep-icon="generic" aria-hidden="true" focusable="false" viewBox="0 0 32 32" fill="currentColor" fill-rule="evenodd"><path d="${FALLBACK_STAR}"/></svg>`;
  }
  const url = new URL(`../assets/loadout/${rel}`, import.meta.url).href;
  const isLegacySquare = LEGACY_SQUARE_KEYS.has(id) && !(id === 'grasp_of_the_undying' && String(options?.systemType || '').startsWith('runes_'));
  const cls = `mc-prep-icon is-official-png${isLegacySquare ? ' is-legacy-art' : ''}`;
  return `<img class="${cls}" data-prep-icon="${esc(id)}" src="${esc(url)}" alt="" aria-hidden="true" draggable="false" loading="lazy" />`;
}
