/**
 * BP 后、开局前解说席点评脚本引擎 (Pre-Game Caster Commentary Script Engine)
 * 职责：
 * 1. 自动识别国内赛 vs 世界赛/MSI，严格按 S6–S9 日期/赛季防穿越编排 LPL 官方席与外区外号解说席；
 * 2. 基于双方真实 5v5 锁位英雄提炼零幻觉战术画像，按解说个人视角生成专属阵容解读锚点；
 * 3. 精准检测「非常规召唤师技能 & 不一样的符文/基石/天赋科研」（D/F 键互换绝不误判）；
 * 4. 编译输出到酒馆正文的「BP 后·开局前解说席点评脚本」章节。
 */

import { ROLES, ROLE_LABELS_CN } from './bp_board_state.js';
import { getChampionClasses } from './champion_classes.js';
import { getActiveRealmPatches } from './rift_patches.js';
import {
  CASTER_PAIRINGS,
  CASTERS_BY_ID,
  applyCasterOverrides,
  getAvailableCasters,
  isCasterActiveOn,
  resolveSeasonFromDate,
  resolveStageReferenceDate,
} from './caster_data.js';
import {
  SUMMONER_SPELLS_BY_ID,
  createDefaultSlotLoadout,
  getLoadoutSchemaForStage,
  resolveLoadoutLabels,
  resolveLoadoutSeason,
} from './loadout_rules.js';

function stableHash(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function normalizeTeamRegion(region) {
  const raw = String(region || '').toUpperCase().trim();
  if (!raw) return 'LPL';
  if (raw === 'EU' || raw === 'EULCS' || raw === 'EU LCS' || raw === 'LEC') return 'LEC';
  if (raw === 'NA' || raw === 'NALCS' || raw === 'NA LCS' || raw === 'LCS') return 'LCS';
  if (raw === 'LCK' || raw === 'KR') return 'LCK';
  if (raw === 'LMS' || raw === 'TW' || raw === 'PCS') return 'LMS';
  if (raw === 'LPL' || raw === 'CN') return 'LPL';
  return raw;
}

function identityTokens(value) {
  const normalized = String(value || '').normalize('NFKC').toLowerCase();
  return normalized
    .split(/[()（）\[\]/\\,，、·\s]+/)
    .map((token) => token.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean);
}

function collectParticipantTokens(state) {
  const participants = new Set();
  const addPerson = (person) => {
    if (!person) return;
    if (typeof person === 'string') {
      for (const token of identityTokens(person)) participants.add(token);
      return;
    }
    for (const token of identityTokens(person.ign)) participants.add(token);
    for (const token of identityTokens(person.name)) participants.add(token);
  };
  for (const team of [state?.blueTeam, state?.redTeam]) {
    if (!team) continue;
    addPerson(team.coach_name);
    addPerson(team.coach);
    for (const player of Object.values(team.players || {})) addPerson(player);
    for (const key of ['bench', 'substitutes', 'subs']) {
      if (Array.isArray(team[key])) team[key].forEach(addPerson);
    }
  }
  return participants;
}

function casterHasConflict(caster, participantTokens) {
  const casterTokens = [caster?.id, caster?.name, caster?.displayName, caster?.nickname]
    .flatMap(identityTokens);
  return casterTokens.some((token) => participantTokens.has(token));
}

function patchOrdinal(patch) {
  const m = String(patch || '').match(/^(\d+)\.(\d+)/);
  return m ? Number(m[1]) * 100 + Number(m[2]) : 0;
}

/**
 * 判断当前赛段是否为 MSI / 全球总决赛等国际大赛
 */
export function isInternationalStage(stage) {
  if (!stage) return false;
  const id = String(stage.id || '').toUpperCase();
  const name = String(stage.stage_name || '');
  return id.includes('MSI')
    || id.includes('WORLDS')
    || name.includes('MSI')
    || name.includes('季中')
    || name.includes('世界赛')
    || name.includes('全球总决赛');
}

function isHighStakesMatch(state, stage) {
  const id = String(stage?.id || '').toUpperCase();
  const sc = state?.seriesContext;
  return id.includes('_PO')
    || id.includes('MSI')
    || id.includes('WORLDS')
    || Boolean(sc?.isDecider || sc?.isDeciderGame)
    || Number(sc?.maxGames || 1) >= 5;
}

/**
 * 供 UI 导出弹窗渲染的解说席模式下拉选项（严格随国内赛/国际赛动态开放）
 */
export function listCommentaryDeskOptions(state) {
  const stage = state?.stagePool?.stage;
  const intl = isInternationalStage(stage);
  if (!intl) {
    return [
      { id: 'AUTO', label: '当年 LPL 官方解说席（自动搭档）' },
    ];
  }
  return [
    { id: 'AUTO', label: '国际赛联合席（当年 LPL 官方 + 外区外号解说）' },
    { id: 'LPL_ONLY', label: '仅当年 LPL 官方中文席' },
    { id: 'INTL_NICKNAME', label: '外区外号解说主舞台视角' },
  ];
}

function pickLplDesk(activeLpl, { seed, variant = 0, wantThird, casterPresetId }) {
  const activeIds = new Set(activeLpl.map((c) => c.id));
  const validPairings = CASTER_PAIRINGS.filter(
    (p) => p.region === 'LPL' && p.members.every((id) => activeIds.has(id)),
  );

  if (casterPresetId) {
    const preset = validPairings.find((p) => p.id === casterPresetId);
    if (preset) return preset.members.map((id) => CASTERS_BY_ID[id]).filter(Boolean);
  }

  const preferredPairings = wantThird
    ? validPairings.filter((p) => p.members.length === 3).concat(validPairings.filter((p) => p.members.length === 2))
    : validPairings.filter((p) => p.members.length === 2).concat(validPairings.filter((p) => p.members.length === 3));

  if (preferredPairings.length > 0) {
    // 枚举真实可用的完整桌席并去重，保证连续“换搭档”会轮到不同的组合。
    const candidates = [];
    const seen = new Set();
    const addCandidate = (members) => {
      const desk = members.filter((caster) => caster && caster.id);
      if (!desk.length) return;
      const key = desk.map((c) => c.id).sort().join('|');
      if (seen.has(key)) return;
      seen.add(key);
      candidates.push(desk);
    };
    for (const pairing of preferredPairings) {
      const members = pairing.members.map((id) => CASTERS_BY_ID[id]).filter(Boolean);
      if (wantThird && members.length === 2) {
        const usedIds = new Set(members.map((c) => c.id));
        const guests = activeLpl.filter((c) => !usedIds.has(c.id) && (c.role === 'guest_pro' || c.role === 'color_analyst'));
        if (guests.length) {
          for (const guest of guests) addCandidate([...members, guest]);
          continue;
        }
      }
      addCandidate(members);
    }
    if (candidates.length) {
      // 初始默认优先满足席位人数：常规赛优先双人席，决胜局/淘汰赛优先三人席。
      // “换搭档”再顺序轮转全部合法组合，保证人数优先级和轮换多样性同时成立。
      const preferredCount = candidates.filter((desk) => desk.length === (wantThird ? 3 : 2)).length;
      const baseIndex = preferredCount > 0 ? (seed % preferredCount) : (seed % candidates.length);
      return candidates[(baseIndex + variant) % candidates.length];
    }
  }

  // 回退兜底：按控场 + 分析 + 嘉宾拼装
  const pbp = activeLpl.filter((c) => c.role === 'play_by_play');
  const analysts = activeLpl.filter((c) => c.role === 'color_analyst');
  const guests = activeLpl.filter((c) => c.role === 'guest_pro');
  const desk = [];
  if (pbp.length) desk.push(pbp[((seed % pbp.length) + variant) % pbp.length]);
  if (analysts.length) desk.push(analysts[(((seed >>> 1) % analysts.length) + variant) % analysts.length]);
  if (wantThird && guests.length) desk.push(guests[(((seed >>> 2) % guests.length) + variant) % guests.length]);
  return desk.length ? desk.filter(Boolean) : activeLpl.slice(0, 2);
}

function pickIntlGuestPair(activeIntl, preferredRegions, seed, variant = 0) {
  if (!activeIntl.length) return [];
  const prioritized = [];
  const rest = [];
  for (const c of activeIntl) {
    if (preferredRegions.has(c.region)) prioritized.push(c);
    else rest.push(c);
  }
  const pool = [...prioritized, ...rest];
  if (pool.length <= 2) return pool;

  const pbpPool = pool.filter((c) => c.role === 'play_by_play');
  const analystPool = pool.filter((c) => c.role !== 'play_by_play');

  const firstCandidates = prioritized.length >= 2 ? prioritized : pool;
  const first = firstCandidates[(seed % firstCandidates.length + variant) % firstCandidates.length];
  const remaining = pool.filter((c) => c.id !== first.id);

  // 尽量凑成 1 控场 + 1 分析或不同视角搭档
  const complementary = remaining.filter((c) => c.role !== first.role);
  const secondPool = complementary.length
    ? (complementary.some((c) => preferredRegions.has(c.region))
        ? complementary.filter((c) => preferredRegions.has(c.region))
        : complementary)
    : remaining;
  const second = secondPool[((seed >>> 2) + variant) % secondPool.length] || (pbpPool[0] !== first ? pbpPool[0] : analystPool[0]);

  return [first, second].filter(Boolean);
}

function pickIntlMainDesk(activeIntl, preferredRegions, { seed, variant = 0, casterPresetId }) {
  const activeIds = new Set(activeIntl.map((c) => c.id));
  const validPairings = CASTER_PAIRINGS.filter(
    (p) => p.region === 'INTL' && p.members.every((id) => activeIds.has(id)),
  );

  if (casterPresetId) {
    const preset = validPairings.find((p) => p.id === casterPresetId);
    if (preset) return preset.members.map((id) => CASTERS_BY_ID[id]).filter(Boolean);
  }

  if (validPairings.length > 0) {
    // 若有参赛外区队伍，优先把包含该赛区解说的组合排前面，但仍允许 variant 轮换全部组合
    const scored = [...validPairings].sort((a, b) => {
      const scoreA = a.members.reduce((acc, id) => acc + (preferredRegions.has(CASTERS_BY_ID[id]?.region) ? 1 : 0), 0);
      const scoreB = b.members.reduce((acc, id) => acc + (preferredRegions.has(CASTERS_BY_ID[id]?.region) ? 1 : 0), 0);
      return scoreB - scoreA;
    });
    const chosen = scored[(seed % scored.length + variant) % scored.length];
    return chosen.members.map((id) => CASTERS_BY_ID[id]).filter(Boolean);
  }

  const pbp = activeIntl.filter((c) => c.role === 'play_by_play');
  const analysts = activeIntl.filter((c) => c.role !== 'play_by_play');
  const desk = [];
  if (pbp.length) desk.push(pbp[(seed % pbp.length + variant) % pbp.length]);
  for (let i = 0; i < analysts.length && desk.length < 3; i += 1) {
    const pick = analysts[((seed + i) % analysts.length + variant) % analysts.length];
    if (!desk.some((c) => c.id === pick.id)) desk.push(pick);
  }
  return desk.length ? desk : activeIntl.slice(0, 3);
}

function describeUnavailableCasters(memberIds, allowedPool, { season, referenceDate, participantTokens, regionLabel }) {
  const allowedIds = new Set(allowedPool.map((c) => c.id));
  const reasons = [];
  for (const rawId of memberIds) {
    const id = String(rawId || '').trim();
    if (!id) continue;
    const caster = Object.prototype.hasOwnProperty.call(CASTERS_BY_ID, id) ? CASTERS_BY_ID[id] : null;
    if (!caster) {
      reasons.push(`未知解说（${id}）`);
      continue;
    }
    if (allowedIds.has(id)) continue;
    if (casterHasConflict(caster, participantTokens)) {
      reasons.push(`${caster.name} 与本场参赛人员冲突`);
    } else if (!isCasterActiveOn(caster, { season, date: referenceDate })) {
      if (caster.activeFrom && referenceDate < caster.activeFrom) {
        reasons.push(`${caster.name} 于 ${referenceDate} 尚未出道`);
      } else if (caster.activeTo && referenceDate > caster.activeTo) {
        reasons.push(`${caster.name} 于 ${referenceDate} 已离场`);
      } else {
        reasons.push(`${caster.name} 在 ${season} 未活跃`);
      }
    } else if (regionLabel) {
      reasons.push(`${caster.name}（${caster.region}）不适用于当前${regionLabel}`);
    } else {
      reasons.push(`${caster.name} 当前不可用`);
    }
  }
  return reasons.join('、');
}

function buildCustomDeskFromIds(ids, pool, seed, variant = 0) {
  const poolById = new Map(pool.map((c) => [c.id, c]));
  const picked = ids.map((id) => poolById.get(id)).filter(Boolean).slice(0, 3);
  if (picked.length === 1) {
    const first = picked[0];
    const remaining = pool.filter((c) => c.id !== first.id);
    const complementary = remaining.filter((c) => c.role !== first.role);
    const partnerPool = complementary.length ? complementary : remaining;
    if (partnerPool.length > 0) {
      picked.push(partnerPool[((seed >>> 1) + variant) % partnerPool.length]);
    }
  }
  return picked;
}

/**
 * 解析本局合法的解说席编排
 */
export function resolveCommentaryDesk(state, options = {}) {
  const {
    commentaryMode = 'AUTO',
    commentaryVariant = 0,
    casterPresetId = null,
    casterOverrides = null,
    preferredPairingId = '',
    preferredCasterIds = [],
  } = options;

  const stage = state?.stagePool?.stage || {};
  const referenceDate = resolveStageReferenceDate(stage);
  const season = resolveLoadoutSeason(stage) || resolveSeasonFromDate(referenceDate) || 'S7';
  const intl = isInternationalStage(stage);

  let effectiveMode = String(commentaryMode || 'AUTO').toUpperCase();
  if (!['AUTO', 'LPL_ONLY', 'INTL_NICKNAME'].includes(effectiveMode)) {
    effectiveMode = 'AUTO';
  }
  if (!intl && effectiveMode === 'INTL_NICKNAME') {
    effectiveMode = 'LPL_ONLY';
  }

  const participantTokens = collectParticipantTokens(state);
  const activeLpl = getAvailableCasters({ season, date: referenceDate, isInternational: false, regionFilter: 'LPL' })
    .filter((caster) => !casterHasConflict(caster, participantTokens));
  const activeIntl = intl
    ? getAvailableCasters({ season, date: referenceDate, isInternational: true, regionFilter: 'INTL' })
      .filter((caster) => !casterHasConflict(caster, participantTokens))
    : [];

  const blueRegion = normalizeTeamRegion(state?.blueTeam?.region);
  const redRegion = normalizeTeamRegion(state?.redTeam?.region);
  const preferredForeignRegions = new Set([blueRegion, redRegion].filter((r) => r && r !== 'LPL'));
  const wantThird = isHighStakesMatch(state, stage);

  const baseSeed = stableHash([
    stage.id || season,
    referenceDate,
    state?.blueTeam?.team_tag || 'BLUE',
    state?.redTeam?.team_tag || 'RED',
    state?.seriesContext?.currentGame || 1,
  ].join('|'));
  const variantOffset = Math.max(0, Number(commentaryVariant) || 0);
  const seed = baseSeed >>> 0;

  let primaryDesk = [];
  let intlDesk = [];
  let usedPreferredDesk = false;
  let preferredFallbackReason = '';

  const cleanPreferredPairingId = typeof preferredPairingId === 'string' ? preferredPairingId.trim() : '';
  const cleanPreferredCasterIds = Array.isArray(preferredCasterIds)
    ? [...new Set(preferredCasterIds.filter((id) => typeof id === 'string').map((id) => id.trim()).filter(Boolean))]
    : [];

  // 先按默认规则（含最高优先级 casterPresetId）解析出合法兜底席位
  if (intl && effectiveMode === 'INTL_NICKNAME') {
    primaryDesk = pickIntlMainDesk(activeIntl, preferredForeignRegions, { seed, variant: variantOffset, casterPresetId });
    intlDesk = [];
  } else if (intl && effectiveMode === 'AUTO') {
    primaryDesk = pickLplDesk(activeLpl, { seed, variant: variantOffset, wantThird, casterPresetId });
    intlDesk = pickIntlGuestPair(activeIntl, preferredForeignRegions, (seed + 3) >>> 0, variantOffset);
  } else {
    primaryDesk = pickLplDesk(activeLpl, { seed, variant: variantOffset, wantThird, casterPresetId });
    intlDesk = [];
  }

  // 若未指定最高优先级 casterPresetId，则按 preferredPairingId > preferredCasterIds 尝试应用偏好席位（严格防穿越）
  const activeLplIds = new Set(activeLpl.map((c) => c.id));
  const activeIntlIds = new Set(activeIntl.map((c) => c.id));
  const presetMatched = Boolean(casterPresetId) && CASTER_PAIRINGS.some((p) => {
    if (p.id !== casterPresetId) return false;
    if (intl && effectiveMode === 'INTL_NICKNAME') return p.region === 'INTL' && p.members.every((id) => activeIntlIds.has(id));
    return p.region === 'LPL' && p.members.every((id) => activeLplIds.has(id));
  });

  if (!presetMatched) {
    if (cleanPreferredPairingId) {
      const pairing = CASTER_PAIRINGS.find((p) => p.id === cleanPreferredPairingId);
      if (!pairing) {
        preferredFallbackReason = `常驻组合「${cleanPreferredPairingId}」不存在，已自动回退到当期合法解说席`;
      } else if (intl && effectiveMode === 'INTL_NICKNAME') {
        if (pairing.region === 'INTL' && pairing.members.every((id) => activeIntlIds.has(id))) {
          primaryDesk = pairing.members.map((id) => CASTERS_BY_ID[id]).filter(Boolean);
          usedPreferredDesk = true;
        } else {
          const detail = describeUnavailableCasters(pairing.members, activeIntl, {
            season,
            referenceDate,
            participantTokens,
            regionLabel: '外区主舞台解说席',
          });
          preferredFallbackReason = `常驻组合「${pairing.label}」不可用（${detail || '不适用于当前模式'}），已自动回退`;
        }
      } else if (intl && effectiveMode === 'AUTO') {
        if (pairing.region === 'LPL' && pairing.members.every((id) => activeLplIds.has(id))) {
          primaryDesk = pairing.members.map((id) => CASTERS_BY_ID[id]).filter(Boolean);
          usedPreferredDesk = true;
        } else if (pairing.region === 'INTL' && pairing.members.every((id) => activeIntlIds.has(id))) {
          intlDesk = pairing.members.map((id) => CASTERS_BY_ID[id]).filter(Boolean);
          usedPreferredDesk = true;
        } else {
          const targetPool = pairing.region === 'INTL' ? activeIntl : activeLpl;
          const detail = describeUnavailableCasters(pairing.members, targetPool, {
            season,
            referenceDate,
            participantTokens,
            regionLabel: pairing.region === 'INTL' ? '外区联动席' : 'LPL 官方席',
          });
          preferredFallbackReason = `常驻组合「${pairing.label}」不可用（${detail || '当期无合法席位'}），已自动回退`;
        }
      } else {
        if (pairing.region === 'LPL' && pairing.members.every((id) => activeLplIds.has(id))) {
          primaryDesk = pairing.members.map((id) => CASTERS_BY_ID[id]).filter(Boolean);
          usedPreferredDesk = true;
        } else {
          const detail = describeUnavailableCasters(pairing.members, activeLpl, {
            season,
            referenceDate,
            participantTokens,
            regionLabel: 'LPL 官方解说席',
          });
          preferredFallbackReason = `常驻组合「${pairing.label}」不可用（${detail || '不适用于当前赛段'}），已自动回退`;
        }
      }
    } else if (cleanPreferredCasterIds.length > 0) {
      if (intl && effectiveMode === 'INTL_NICKNAME') {
        if (cleanPreferredCasterIds.every((id) => activeIntlIds.has(id))) {
          primaryDesk = buildCustomDeskFromIds(cleanPreferredCasterIds, activeIntl, seed, variantOffset);
          usedPreferredDesk = true;
        } else {
          const detail = describeUnavailableCasters(cleanPreferredCasterIds, activeIntl, {
            season,
            referenceDate,
            participantTokens,
            regionLabel: '外区主舞台解说席',
          });
          preferredFallbackReason = `常驻解说不可用（${detail}），已自动回退到当期合法席位`;
        }
      } else if (intl && effectiveMode === 'AUTO') {
        if (cleanPreferredCasterIds.every((id) => activeLplIds.has(id))) {
          primaryDesk = buildCustomDeskFromIds(cleanPreferredCasterIds, activeLpl, seed, variantOffset);
          usedPreferredDesk = true;
        } else if (cleanPreferredCasterIds.every((id) => activeIntlIds.has(id))) {
          intlDesk = buildCustomDeskFromIds(cleanPreferredCasterIds, activeIntl, (seed + 3) >>> 0, variantOffset);
          usedPreferredDesk = true;
        } else {
          const combinedAllowed = [...activeLpl, ...activeIntl];
          const detail = describeUnavailableCasters(cleanPreferredCasterIds, combinedAllowed, {
            season,
            referenceDate,
            participantTokens,
            regionLabel: '',
          });
          preferredFallbackReason = `常驻解说不可用（${detail || '跨席位混编无法直接应用'}），已自动回退到当期合法席位`;
        }
      } else {
        if (cleanPreferredCasterIds.every((id) => activeLplIds.has(id))) {
          primaryDesk = buildCustomDeskFromIds(cleanPreferredCasterIds, activeLpl, seed, variantOffset);
          usedPreferredDesk = true;
        } else {
          const detail = describeUnavailableCasters(cleanPreferredCasterIds, activeLpl, {
            season,
            referenceDate,
            participantTokens,
            regionLabel: 'LPL 官方解说席',
          });
          preferredFallbackReason = `常驻解说不可用（${detail}），已自动回退到当期合法席位`;
        }
      }
    }
  }

  // 对所有入选解说应用档案自定义覆写（不修改原对象）
  primaryDesk = primaryDesk.map((c) => applyCasterOverrides(c, casterOverrides));
  intlDesk = intlDesk.map((c) => applyCasterOverrides(c, casterOverrides));

  let deskLabel = '';
  if (intl && effectiveMode === 'INTL_NICKNAME') {
    deskLabel = `外区外号解说主舞台席（${primaryDesk.map((c) => c.name).join(' / ')}）`;
  } else if (intl && effectiveMode === 'AUTO') {
    deskLabel = `LPL 官方派驻席（${primaryDesk.map((c) => c.name).join(' / ')}）+ 外区外号联动席（${intlDesk.map((c) => c.name).join(' / ')}）`;
  } else {
    deskLabel = `${season} LPL 官方解说席（${primaryDesk.map((c) => c.name).join(' / ')}）`;
  }

  return {
    mode: commentaryMode,
    effectiveMode,
    isInternational: intl,
    referenceDate,
    season,
    primaryDesk,
    intlDesk,
    deskLabel,
    ...(usedPreferredDesk ? { usedPreferredDesk: true } : {}),
    ...(preferredFallbackReason ? { preferredFallbackReason } : {}),
  };
}

// ==================== 双方阵容客观画像 & 解说个人视角拆解 ====================

const ENCHANTER_IDS = new Set(['Janna', 'Lulu', 'Karma', 'Soraka', 'Nami', 'Sona', 'Yuumi', 'Taric', 'Morgana', 'Rakan']);
const HYPERCARRY_IDS = new Set(['KogMaw', 'Twitch', 'Tristana', 'Jinx', 'Vayne', 'Kaisa', 'Xayah', 'Sivir', 'Caitlyn', 'Azir', 'Ryze', 'Viktor', 'Vladimir', 'Cassio', 'Cassiopeia', 'Kayle', 'Kassadin', 'Gangplank']);
const ASSASSIN_DIVE_IDS = new Set(['Leblanc', 'Zed', 'Akali', 'Qiyana', 'Talon', 'Kassadin', 'Fizz', 'Ekko', 'Ahri', 'Khazix', 'Rengar', 'LeeSin', 'Elise', 'Nidalee', 'Camille', 'Irelia', 'JarvanIV', 'Nocturne', 'Rakan', 'Pyke', 'Sylas']);
const FRONTLINE_TANK_IDS = new Set(['Maokai', 'Poppy', 'Nautilus', 'Shen', 'Gnar', 'Ornn', 'Sion', 'Chogath', 'Malphite', 'Sejuani', 'Gragas', 'Zac', 'RekSai', 'Trundle', 'JarvanIV', 'Skarner', 'Galio', 'Alistar', 'Braum', 'TahmKench', 'Thresh', 'Leona', 'Taric', 'Urgot', 'Aatrox', 'Rumble']);
const SPLITPUSH_IDS = new Set(['Fiora', 'Jax', 'Camille', 'Jayce', 'Gangplank', 'Shen', 'Ryze', 'TwistedFate', 'Tryndamere', 'Yorick', 'Kled', 'Irelia', 'Akali', 'Aatrox', 'Gnar', 'Trundle']);

function analyzeSideComposition(state, side) {
  const team = side === 'BLUE' ? state.blueTeam : state.redTeam;
  const slots = state.slots?.[side] || [];
  const byId = state.stagePool?.byId || {};

  const picks = [];
  const frontlines = [];
  const divers = [];
  const enchanters = [];
  const hypercarries = [];
  const splitpushers = [];
  const flexPicks = [];
  const signaturePicks = [];

  for (const slot of slots) {
    const cid = slot?.lockedChampId;
    const champ = cid ? byId[cid] : null;
    if (!champ) continue;

    const form = String(champ.active_form || '');
    const classes = new Set(getChampionClasses(cid, champ.roles || []));
    const roleLabel = ROLE_LABELS_CN[slot.assignedRole] || slot.assignedRole;
    const item = {
      cid,
      name: champ.name_cn || cid,
      form,
      classes: [...classes],
      role: slot.assignedRole,
      roleLabel,
      ign: slot.ign || roleLabel,
      tier: champ.best_tier || '',
    };
    picks.push(item);

    if (classes.has('TANK') || FRONTLINE_TANK_IDS.has(cid) || /坦|前排|开团|重装|控/.test(form)) {
      frontlines.push(item);
    }
    if (classes.has('ASSASSIN') || ASSASSIN_DIVE_IDS.has(cid) || /刺客|突进|秒杀|进场|爆发/.test(form)) {
      divers.push(item);
    }
    if (ENCHANTER_IDS.has(cid) || /软辅|护盾|香炉|治疗/.test(form)) {
      enchanters.push(item);
    }
    if (HYPERCARRY_IDS.has(cid) || /后期|大核|暴击|法核/.test(form)) {
      hypercarries.push(item);
    }
    if (SPLITPUSH_IDS.has(cid) || /单带|分推/.test(form)) {
      splitpushers.push(item);
    }
    if (Array.isArray(champ.roles) && champ.roles[0] && champ.roles[0] !== slot.assignedRole) {
      flexPicks.push(item);
    }
    if (Array.isArray(slot.signatures) && slot.signatures.includes(cid)) {
      signaturePicks.push(item);
    }
  }

  let tempoProfile = '攻守均衡的常规团战体系';
  if (hypercarries.length >= 2 || (enchanters.length >= 1 && hypercarries.length >= 1)) {
    tempoProfile = '中后期大核团战与保护发育体系';
  } else if (divers.length >= 2 && frontlines.length >= 1) {
    tempoProfile = '前中期强节奏冲阵与爆发开团体系';
  } else if (splitpushers.length >= 2) {
    tempoProfile = '边线单带拉扯与多线牵制体系';
  } else if (frontlines.length >= 3) {
    tempoProfile = '扎实多前排正面接团体系';
  } else if (divers.length >= 2) {
    tempoProfile = '高机动抓单与前中期节奏滚雪球体系';
  }

  return {
    side,
    sideCn: side === 'BLUE' ? '蓝色方' : '红色方',
    teamTag: team?.team_tag || side,
    teamName: team?.team_name || side,
    picks,
    frontlines,
    divers,
    enchanters,
    hypercarries,
    splitpushers,
    flexPicks,
    signaturePicks,
    tempoProfile,
  };
}

function buildCasterTalkingPoint(caster, blueProfile, redProfile) {
  const fmtNames = (arr, limit = 2) => arr.slice(0, limit).map((x) => `${x.ign}的${x.name}`).join('、');
  const blueCore = fmtNames(blueProfile.hypercarries.length ? blueProfile.hypercarries : blueProfile.picks, 2);
  const redCore = fmtNames(redProfile.hypercarries.length ? redProfile.hypercarries : redProfile.picks, 2);
  const flexAll = [...blueProfile.flexPicks, ...redProfile.flexPicks];
  const sigAll = [...blueProfile.signaturePicks, ...redProfile.signaturePicks];

  const cues = [];
  if (caster.role === 'play_by_play') {
    cues.push(`开场定调：${blueProfile.teamTag}拿出「${blueProfile.tempoProfile}」直面${redProfile.teamTag}的「${redProfile.tempoProfile}」`);
    if (sigAll.length) {
      cues.push(`点出招牌看点：${sigAll.slice(0, 2).map((s) => `${s.ign} 操刀本命${s.name}`).join('、')}`);
    } else {
      cues.push(`点出核心对决：蓝方聚焦 ${blueCore || '核心位'}，红方依托 ${redCore || '核心位'}`);
    }
  } else if (caster.role === 'color_analyst') {
    cues.push(`体系拆解：蓝方前排/开团点 ${blueProfile.frontlines.length} 枚（${fmtNames(blueProfile.frontlines) || '偏脆需拉扯'}），红方前排/开团点 ${redProfile.frontlines.length} 枚（${fmtNames(redProfile.frontlines) || '偏脆需拉扯'}）`);
    if (flexAll.length) {
      cues.push(`摇摆伏笔：点评 ${flexAll.slice(0, 2).map((f) => `${f.name}落位${f.roleLabel}`).join('、')} 带来的 BP 欺骗与对位收益`);
    } else {
      cues.push(`胜负手判断：对比 ${blueProfile.teamTag}（${blueCore || '常规发力'}）与 ${redProfile.teamTag}（${redCore || '常规发力'}）的团战容错与发力时间窗`);
    }
  } else {
    // guest_pro
    const topOrJg = [
      ...blueProfile.picks.filter((p) => p.role === 'Top' || p.role === 'Jungle'),
      ...redProfile.picks.filter((p) => p.role === 'Top' || p.role === 'Jungle'),
    ];
    cues.push(`职业一线视角：聚焦 ${fmtNames(topOrJg, 2) || `${blueCore} vs ${redCore}`} 的前六级对线换血、野区动线与单带/抓人节奏`);
    if (sigAll.length) {
      cues.push(`点评绝活压迫感：${sigAll[0].ign} 拿到 ${sigAll[0].name} 后的实战上限`);
    }
  }

  return {
    casterId: caster.id,
    displayName: caster.displayName,
    nickname: caster.nickname,
    role: caster.role,
    region: caster.region,
    draftLens: caster.draftLens,
    catchphraseHint: caster.catchphrases?.[0] || '',
    talkingPoints: cues.join('；'),
  };
}

/**
 * 为解说席生成双方阵容画像与每位解说的个人解读锚点
 */
export function analyzeDraftForCommentary(state, desk, riftMechanics = null) {
  const blueProfile = analyzeSideComposition(state, 'BLUE');
  const redProfile = analyzeSideComposition(state, 'RED');

  const primaryAngles = (desk?.primaryDesk || []).map((c) => buildCasterTalkingPoint(c, blueProfile, redProfile));
  const intlAngles = (desk?.intlDesk || []).map((c) => buildCasterTalkingPoint(c, blueProfile, redProfile));

  return {
    blueProfile,
    redProfile,
    primaryAngles,
    intlAngles,
    riftContext: riftMechanics?.effectivePatch ? `当前峡谷机制 Patch ${riftMechanics.effectivePatch}` : '',
  };
}

// ==================== 非常规召唤师技能 & 符文/基石科研检测 ====================

const KEYSTONE_RESEARCH_HINTS = {
  kleptomancy: '【行窃预兆】偷钱黑科技：牺牲正面硬拼伤害，靠频繁偷钱与消耗品强行加速经济与装备成型',
  omnistone: '【全能石】随机基石科研：利用短冷却轮换多种基石打信息差与对线消耗博弈',
  unsealed_spellbook: '【启封的秘籍】换技能运营科研：盘活传送/惩戒/净化/虚弱等多重功能性召唤师技能控图',
  glacial_augment: '【冰川增幅】减速留人科研：配合主动装备/普攻强行减速留人，极大压缩无位移对手的走位空间',
  predator: '【掠食者】提速强开科研：强化游走支援与长距离先手开团威慑',
  hail_of_blades: '【丛刃】前三级三刀爆发科研：放弃持续作战，专攻前期对线抢换血与瞬间叠层爆发',
  grasp_of_the_undying: '【不灭之握】赖线偷血科研：强化短周期换血与最大生命值成长，把对线期熬成己方优势',
  phase_rush: '【相位猛冲】拉扯免疫减速科研：牺牲伤害换取极致的团战进退拉扯与防追击能力',
  aftershock: '【余震】反手硬抗爆发科研：触发控制后猛增双抗，硬吃对手刺客/强开一套爆发',
  stormraiders_surge: '【风暴骑手的狂涌】爆发提速拉扯科研：打满爆发后触发高额移速与减速抗性灵活进退',
  courage_of_the_colossus: '【巨像的勇气】强开高额护盾科研：硬控开团瞬间撑起巨额护盾，大幅提升进场坦度',
  stoneborn_pact: '【石裔契约】标记回血联动科研：用控制标记目标为队友回复生命（S7 可联动触发炽热香炉）',
  windspeakers_blessing: '【风语者的祝福】极限盾奶保排科研：把护盾治疗收益与双抗增幅拉满',
  press_the_attack: '【强攻】三环易损爆发科研：强化短周期对拼与团队集火伤害',
  conqueror: '【征服者】叠层持续对拼科研：拉长对拼与团战持续作战时间，针对多前排阵型',
  dark_harvest: '【黑暗收割】残血收割雪球科研：赌前期高频碰撞叠层，强化中后期团战残局斩杀',
  arcane_comet: '【奥术彗星】远程消耗压血科研：强调线上高频技能 Poke 压低血线抢线权',
  summon_aery: '【召唤：艾黎】高频消耗/护盾科研：前六级压制换血或兼顾护盾增益',
  lethal_tempo: '【致命节奏】突破攻速上限科研：赌中后期团战站桩倾泻极限持续输出',
  fleet_footwork: '【迅捷步法】续航移速抗压科研：稳住高强度对线换血、用加速拉扯规避危险',
  electrocute: '【电刑】三环单杀爆发科研：强化小规模遭遇战与对线一套斩杀线',
  guardian: '【守护者】极限保排反手科研：防对方强开秒杀 C 位，提升下路防越塔容错',
  thunderlords_decree: '【雷霆领主的法令】前期爆发压制科研：主打前中期三环落雷换血与单杀节奏',
  fervor_of_battle: '【战争热诚】叠层持续普攻科研：拉满长周期对拼物理输出',
  warlords_bloodlust: '【战争领主的嗜血】残血吸血/充能拉扯科研：提升对线续航与团战极限生存',
  deathfire_touch: '【冥火之触】技能持续灼烧科研：强化远程技能消耗与持续压血能力',
  strength_of_the_ages: '【时光之力】野区叠血科研：稳健堆叠最大生命值提升中期团战坦度',
  bond_of_stone: '【顽石契约】承伤分担科研：替核心队友分担伤害增强保排韧性',
};

const NOTABLE_MINOR_HINTS = {
  demolish: '【爆破】推塔压防御塔血量',
  perfect_timing: '【完美时机】免费秒表防越塔/强开',
  minion_dematerializer: '【小兵去质器】抢炮车线权与清线节奏',
  hextech_flashtraption: '【海克斯科技闪现罗网】绕视野隔墙突袭开团',
  bone_plating: '【骸骨镀层】硬扛对线一套换血',
  waterwalking: '【水上行走】河道蟹与大小龙团抢先手',
  time_warp_tonic: '【时间扭曲补药】配腐败药水即时回复+移速对线',
  nimbus_cloak: '【灵光披风】加速进退拉扯',
  magical_footwear: '【神奇之鞋】省经济加速核心大件',
  cosmic_insight: '【星界洞悉】减冷却与召唤师技能 CD',
  futures_market: '【未来市场】透支经济提前掏出关键节点装备',
  approach_velocity: '【行近速率】减速追击强粘人',
  shield_bash: '【护盾猛击】护盾期间换血反打',
  second_wind: '【复苏之风】抗消耗赖线',
};

function schemaKeystoneInfo(schema, id) {
  for (const tree of schema?.trees || []) {
    const found = tree.keystones?.find((keystone) => keystone.id === id);
    if (found) return found;
  }
  return null;
}

function describeKeystoneHint(id, schema, effectivePatchOrdinal = 0) {
  // 只使用不含后续版本信息的简洁研判；不从规则说明中透出未来补丁、赛事或离职节点。
  if (id === 'conqueror') {
    if (effectivePatchOrdinal >= 923) return '【征服者】叠层持续作战与回复科研：当前版本已移除真实伤害，更看重持续对拼与回复';
    if (effectivePatchOrdinal >= 904) return '【征服者】5层叠满后的真实伤害转化与回复科研：拉长对拼与团战持续作战时间';
    return '【征服者】进入战斗后的强化攻击与真实伤害转化科研：针对多前排持续输出';
  }
  if (KEYSTONE_RESEARCH_HINTS[id]) return KEYSTONE_RESEARCH_HINTS[id];
  const info = schemaKeystoneInfo(schema, id);
  if (info?.nameCn) return `改带【${info.nameCn}】：根据当前版本机制调整对线与团战的发力方式`;
  return '根据双方对位改变基石天赋，调整对线与团战的发力方式';
}

function describeMinorHint(id, effectivePatchOrdinal) {
  if (id === 'demolish') {
    return effectivePatchOrdinal >= 823
      ? '【爆破】吃镀层/快速推塔：强化线上推塔与塔皮经济'
      : '【爆破】推塔压防御塔血量：强化线上推塔节奏（此时尚未实装防御塔镀层）';
  }
  if (id === 'nimbus_cloak') {
    return effectivePatchOrdinal >= 923
      ? '【灵光披风】施放召唤师技能后获得移速：改变进场与逃生时机'
      : '【灵光披风】施放终极技能后获得移速：强化大招开启后的进退拉扯';
  }
  return NOTABLE_MINOR_HINTS[id] || '';
}

function idsEqual(a, b) {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

function describeRuneListChange(baseLabels, actualLabels, listKey, heading) {
  const baseList = baseLabels?.[listKey] || [];
  const actualList = actualLabels?.[listKey] || [];
  const baseIds = baseList.map((r) => r.id);
  const actualIds = actualList.map((r) => r.id);
  if (idsEqual(baseIds, actualIds)) return { text: '', added: [] };
  const added = actualList.filter((r) => !baseIds.includes(r.id));
  const removed = baseList.filter((r) => !actualIds.includes(r.id));
  const parts = [];
  if (added.length) parts.push(`加入【${added.map((r) => r.nameCn).join('、')}】`);
  if (removed.length) parts.push(`换下【${removed.map((r) => r.nameCn).join('、')}】`);
  if (!parts.length) parts.push('行位顺序调整');
  return { text: `${heading}调整：${parts.join('，')}`, added };
}

function describeSpellInnovation(role, droppedIds, addedIds, season) {
  const droppedNames = droppedIds.map((id) => SUMMONER_SPELLS_BY_ID[id]?.nameCn || id);
  const addedNames = addedIds.map((id) => SUMMONER_SPELLS_BY_ID[id]?.nameCn || id);
  const changeText = `放弃常规【${droppedNames.join('+')}】改带【${addedNames.join('+')}】`;

  let hint = '针对当场对位与节奏做出的非常规技能博弈';
  if (addedIds.includes('Smite') && role !== 'Jungle') {
    hint = '非打野位掏出【惩戒】黑科技：意在控河道蟹、配合打野刀经济发育或抢夺中立资源';
  } else if (addedIds.includes('Ignite') && (role === 'Top' || role === 'Mid')) {
    hint = '放弃支援/防御技能改带【引燃】：摆明了要在前六级打出单杀压制与重伤减疗';
  } else if (addedIds.includes('Cleanse') && (role === 'ADC' || role === 'Mid')) {
    hint = 'C 位果断改带【净化】：极端忌惮对手强点控与开团链，把团战解控保命放在首位';
  } else if (addedIds.includes('Barrier') && role === 'ADC') {
    hint = season === 'S7'
      ? 'ADC 改带【屏障】：呼应 S7 香炉版本双人路保命体系（常配合软辅治疗吃满香炉）'
      : 'ADC 放弃常规治疗改带【屏障】：防范对手高爆发刺客或强开组合瞬间秒杀';
  } else if (addedIds.includes('Heal') && role === 'Support') {
    hint = '辅助主动改带【治疗】：把保命盾/净化留给 ADC，同时放大护盾治疗装备与团队续航收益';
  } else if (addedIds.includes('Teleport') && (role === 'ADC' || role === 'Mid')) {
    hint = '改带【传送】：放弃对线拼杀技能，主攻兵线运营、快速回线抗压与边线支援';
  } else if (addedIds.includes('Ghost')) {
    hint = '改带【疾跑】：强化团战持续追击与拉扯机动性，追求高强度团战粘人或逃生';
  } else if (addedIds.includes('Exhaust')) {
    hint = '改带【虚弱】：专门锁死对手单点高爆发刺客或进场战士的输出窗口';
  }

  return { changeText, hint };
}

/**
 * 精准检测蓝红双方全部 10 名选手的「非常规召唤师技能 & 符文/基石/天赋科研」
 * - D/F 键互换（集合相同）绝不误判！
 * - slot.loadout 缺失时静默回退到 createDefaultSlotLoadout，不报错、不误报！
 */
export function detectLoadoutInnovations(state) {
  const stage = state?.stagePool?.stage || {};
  const schema = getLoadoutSchemaForStage(stage);
  const season = schema.season || resolveLoadoutSeason(stage) || 'S7';
  const reforged = schema.systemType === 'runes_s8' || schema.systemType === 'runes_s9';
  const effectivePatch = (stage.currentDate
    ? getActiveRealmPatches(stage.currentDate, stage)?.TR?.patch
    : '') || stage.patch || '';
  const effectivePatchOrdinal = patchOrdinal(effectivePatch);
  const innovations = [];

  for (const side of ['BLUE', 'RED']) {
    const team = side === 'BLUE' ? state.blueTeam : state.redTeam;
    const slots = state.slots?.[side] || [];

    for (let idx = 0; idx < ROLES.length; idx += 1) {
      const slot = slots[idx];
      if (!slot) continue;
      const cid = slot.lockedChampId;
      const champ = cid ? state.stagePool?.byId?.[cid] : null;
      const baseline = createDefaultSlotLoadout(slot, stage, champ);
      const actual = slot.loadout || baseline;

      const baseLabels = resolveLoadoutLabels(baseline, stage);
      const actualLabels = resolveLoadoutLabels(actual, stage);
      if (!baseLabels || !actualLabels) continue;

      const role = slot.assignedRole || ROLES[idx];
      const roleLabel = ROLE_LABELS_CN[role] || role;
      const champName = champ?.name_cn || cid || '未知英雄';

      // 1. 召唤师技能集合对比（D/F 键互换集合相同，绝不误判！）
      const baseSpellSet = new Set((baseline.spells || []).filter(Boolean));
      const actualSpellSet = new Set((actual.spells || []).filter(Boolean));
      const spellsSame = baseSpellSet.size === actualSpellSet.size
        && [...actualSpellSet].every((id) => baseSpellSet.has(id));

      let spellChange = null;
      let notable = !spellsSame;
      const hints = [];
      if (!spellsSame) {
        const dropped = [...baseSpellSet].filter((id) => !actualSpellSet.has(id));
        const added = [...actualSpellSet].filter((id) => !baseSpellSet.has(id));
        const desc = describeSpellInnovation(role, dropped, added, season);
        spellChange = desc.changeText;
        hints.push(desc.hint);
      }

      // 2. 符文 / 基石 / 天赋：比较完整配置，而不只记录新增的常见小符文。
      const runeChanges = [];
      const baseKeystoneId = baseline.keystoneId || baseline.runes?.keystone;
      const actualKeystoneId = actual.keystoneId || actual.runes?.keystone;
      const basePrimTree = baseline.primaryTreeId || baseline.runes?.primaryTree;
      const actualPrimTree = actual.primaryTreeId || actual.runes?.primaryTree;
      const baseSecTree = baseline.secondaryTreeId || baseline.runes?.secondaryTree;
      const actualSecTree = actual.secondaryTreeId || actual.runes?.secondaryTree;

      if (actualKeystoneId && baseKeystoneId && actualKeystoneId !== baseKeystoneId) {
        notable = true;
        runeChanges.push(`基石由常规【${baseLabels.keystone?.nameCn || baseKeystoneId}】改带【${actualLabels.keystone?.nameCn || actualKeystoneId}】`);
        hints.push(describeKeystoneHint(actualKeystoneId, schema, effectivePatchOrdinal));
      }
      if (basePrimTree && actualPrimTree && basePrimTree !== actualPrimTree) {
        notable = true;
        runeChanges.push(`主系由【${baseLabels.primaryTree?.nameCn || basePrimTree}】改换【${actualLabels.primaryTree?.nameCn || actualPrimTree}】`);
      }
      if (baseSecTree && actualSecTree && baseSecTree !== actualSecTree) {
        runeChanges.push(`副系由【${baseLabels.secondaryTree?.nameCn || baseSecTree}】改换【${actualLabels.secondaryTree?.nameCn || actualSecTree}】`);
      }

      if (reforged) {
        const primaryDiff = describeRuneListChange(baseLabels, actualLabels, 'primaryMinors', '主系小符文');
        if (primaryDiff.text) {
          runeChanges.push(primaryDiff.text);
          const notableAdded = primaryDiff.added.filter((r) => NOTABLE_MINOR_HINTS[r.id]);
          if (notableAdded.length) {
            notable = true;
            hints.push(notableAdded.slice(0, 2).map((r) => describeMinorHint(r.id, effectivePatchOrdinal)).join('；'));
          }
        }
        const secondaryDiff = describeRuneListChange(baseLabels, actualLabels, 'secondaryMinors', '副系小符文');
        if (secondaryDiff.text) {
          runeChanges.push(secondaryDiff.text);
          const notableAdded = secondaryDiff.added.filter((r) => NOTABLE_MINOR_HINTS[r.id]);
          if (notableAdded.length) {
            notable = true;
            hints.push(notableAdded.slice(0, 2).map((r) => describeMinorHint(r.id, effectivePatchOrdinal)).join('；'));
          }
        }

        if (schema.hasStatShards) {
          const baseShards = baseLabels.statShards || [];
          const actualShards = actualLabels.statShards || [];
          const changedRows = actualShards
            .map((shard, row) => (shard.id !== baseShards[row]?.id ? { row, before: baseShards[row], after: shard } : null))
            .filter(Boolean);
          if (changedRows.length) {
            runeChanges.push(`属性碎片调整：${changedRows.map(({ row, before, after }) =>
              `第${row + 1}行由【${before?.shortCn || before?.nameCn || '未设置'}】改为【${after.shortCn || after.nameCn}】`).join('，')}`);
            const actualShardIds = actualShards.map((s) => s.id);
            const baseShardIds = baseShards.map((s) => s.id);
            const isDoubleArmor = actualShardIds[1] === 'armor_flex' && actualShardIds[2] === 'armor_def';
            const wasDoubleArmor = baseShardIds[1] === 'armor_flex' && baseShardIds[2] === 'armor_def';
            const isDoubleMr = actualShardIds[1] === 'mr_flex' && actualShardIds[2] === 'mr_def';
            const wasDoubleMr = baseShardIds[1] === 'mr_flex' && baseShardIds[2] === 'mr_def';
            if (isDoubleArmor && !wasDoubleArmor) {
              notable = true;
              hints.push('双护甲碎片：重点强化前期物理抗压，注意法伤压力');
            } else if (isDoubleMr && !wasDoubleMr) {
              notable = true;
              hints.push('双魔抗碎片：重点防范法系爆发，注意物理伤害压力');
            }
          }
        }
      } else {
        // S6/S7 经典符文页与天赋树改动。
        if (actual.runePageId && baseline.runePageId && actual.runePageId !== baseline.runePageId) {
          runeChanges.push(`经典符文页由【${baseLabels.runePage?.nameCn || baseline.runePageId}】改换【${actualLabels.runePage?.nameCn || actual.runePageId}】`);
          hints.push(`更换经典符文页配比（${actualLabels.runePage?.summary || '针对性调整属性'}），优化对线与关键节点`);
        }
      }

      const runeChange = runeChanges.length > 0 ? runeChanges.join('；') : null;
      if (spellChange || runeChange) {
        const tacticalHint = hints.filter(Boolean).join('；')
          || '根据本场对位调整配装细节，未超出常规战术博弈范围';
        const parts = [spellChange, runeChange].filter(Boolean).join('；');
        const tag = notable ? '【重点科研】' : '【微调】';
        const summaryLine = `${tag}[${team?.team_tag || side}] ${roleLabel} **${slot.ign}**（${champName}）：${parts} —— 【战术意图：${tacticalHint}】`;
        innovations.push({
          side,
          teamTag: team?.team_tag || side,
          role,
          roleLabel,
          ign: slot.ign,
          champName,
          spellChange,
          runeChange,
          tacticalHint,
          notable,
          summaryLine,
        });
      }
    }
  }

  const notableCount = innovations.filter((item) => item.notable).length;
  return {
    innovations,
    hasInnovations: innovations.length > 0,
    notableCount,
    hasNotableInnovations: notableCount > 0,
  };
}

/**
 * 编译输出到酒馆正文的「BP 后、开局前解说席点评脚本」章节
 */
export function buildCommentaryScriptSection(state, options = {}) {
  const {
    commentaryMode = 'AUTO',
    commentaryVariant = 0,
    casterPresetId = null,
    casterOverrides = null,
    preferredPairingId = '',
    preferredCasterIds = [],
    riftMechanics = null,
    heading = '### 三、 BP 后·开局前解说席点评脚本（阵容理解 & 配装拆解）',
  } = options;

  const desk = resolveCommentaryDesk(state, {
    commentaryMode,
    commentaryVariant,
    casterPresetId,
    casterOverrides,
    preferredPairingId,
    preferredCasterIds,
  });
  const analysis = analyzeDraftForCommentary(state, desk, riftMechanics);
  const loadoutReport = detectLoadoutInnovations(state);

  const fmtCasterBullet = (caster, angle) => {
    const roleTag = caster.role === 'play_by_play'
      ? '控场/氛围'
      : caster.role === 'color_analyst'
        ? '战术/BP分析'
        : '前职业嘉宾';
    const regionTag = caster.region !== 'LPL' ? ` · ${caster.region}外区视角` : '';
    const catchphrasePart = angle?.catchphraseHint ? `｜语感参考：“${angle.catchphraseHint}”` : '';
    return `  - **${caster.displayName}**（${roleTag}${regionTag}｜风格：${caster.styleSummary}）\n    · 个人阵容切入点：${caster.draftLens}\n    · 本局台词锚点：${angle?.talkingPoints || '围绕双方最终阵容与发力期展开点评'}${catchphrasePart}`;
  };

  const primaryLines = desk.primaryDesk.map((c, idx) => fmtCasterBullet(c, analysis.primaryAngles[idx])).join('\n');
  const intlBlock = desk.intlDesk.length > 0
    ? `\n- **外区外号解说席联动视角**（国际大赛专属，正文引用外区解说时**请优先用其中文圈熟知外号**呼应）：\n${desk.intlDesk.map((c, idx) => fmtCasterBullet(c, analysis.intlAngles[idx])).join('\n')}`
    : '';

  const notableCount = loadoutReport.notableCount || 0;
  const innovationBlock = loadoutReport.hasInnovations
    ? [
        notableCount > 0
          ? `- **🔥 符文科研与非常规召唤师技能解说焦点（本局共检出 ${loadoutReport.innovations.length} 处配装变化，其中 ${notableCount} 处值得重点互动）**：`
          : `- **本局普通配装微调（共 ${loadoutReport.innovations.length} 处；如实提及即可，不必夸张为黑科技）**：`,
        ...loadoutReport.innovations.map((item) => `  - ${item.summaryLine}`),
        `- **解说互动分级**：标记【重点科研】的改动可展开讨论其针对性；标记【微调】的改动只需自然带过，不要把所有换符文、换碎片都包装成“黑科技”。`,
        ...(notableCount > 0 ? [
          `- **解说互动反应参考**：`,
          ...[...desk.primaryDesk, ...desk.intlDesk].slice(0, 4).map(
            (c) => `  · **${c.name}**（${c.nickname}）：${c.innovationReaction}`,
          ),
        ] : []),
      ].join('\n')
    : `- **符文与召唤师技能常规确认**：本局全部十名选手的召唤师技能与当季天赋/符文均为当期职业赛场标准常规配置，**请解说席专注剖析双方英雄体系、分路博弈与发力时间窗，切勿强行编造不存在的“黑科技科研”**。`;

  return `${heading}
- **本场解说席编排**：${desk.deskLabel}（时间锚点：${desk.referenceDate} · ${desk.season}${desk.isInternational ? ' · 国际大赛' : ' · LPL 本土赛段'}）
- **双方客观阵容画像（解说拆解事实依据，严禁幻觉编造）**：
  - 蓝方 **${analysis.blueProfile.teamTag}**：「${analysis.blueProfile.tempoProfile}」｜最终阵容：${analysis.blueProfile.picks.map((p) => `${p.roleLabel}${p.name}`).join(' / ') || '见上表'}
  - 红方 **${analysis.redProfile.teamTag}**：「${analysis.redProfile.tempoProfile}」｜最终阵容：${analysis.redProfile.picks.map((p) => `${p.roleLabel}${p.name}`).join(' / ') || '见上表'}
- **主解说席阵容解读脚本锚点**（请按「控场引出 → 战术分析拆解体系与胜负手 → 嘉宾/搭档补充金句」的层次自然接话）：
${primaryLines}${intlBlock}
${innovationBlock}
- **解说防串台与防剧透红线**：所有解说词仅围绕 ${desk.referenceDate} 当期版本与本局实际禁选/配装落位展开，严禁提及未来年份才登场的解说、英雄或机制，严禁提前剧透尚未开打的比赛胜负！`;
}
