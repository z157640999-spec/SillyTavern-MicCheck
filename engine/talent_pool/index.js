/**
 * S6–S9（2016–2019）全球赛区人才市场与终身「人才身份证」聚合引擎
 * 纯 ESM、零 DOM / fetch 副作用，供前端 UI 与自动化测试复用。
 */

import { TALENT_S06_EU } from './s06_eu.js';
import { TALENT_S06_LCK } from './s06_lck.js';
import { TALENT_S06_LPL } from './s06_lpl.js';
import { TALENT_S06_NA } from './s06_na.js';
import { TALENT_S06_WILDCARD } from './s06_wildcard.js';
import { TALENT_S07_EU } from './s07_eu.js';
import { TALENT_S07_LCK } from './s07_lck.js';
import { TALENT_S07_LPL } from './s07_lpl.js';
import { TALENT_S07_NA } from './s07_na.js';
import { TALENT_S07_WILDCARD } from './s07_wildcard.js';
import { TALENT_S08_EU_A } from './s08_eu_a.js';
import { TALENT_S08_EU_B } from './s08_eu_b.js';
import { TALENT_S08_LCK_A } from './s08_lck_a.js';
import { TALENT_S08_LCK_B } from './s08_lck_b.js';
import { TALENT_S08_LPL_A } from './s08_lpl_a.js';
import { TALENT_S08_LPL_B } from './s08_lpl_b.js';
import { TALENT_S08_NA_A } from './s08_na_a.js';
import { TALENT_S08_NA_B } from './s08_na_b.js';
import { TALENT_S08_WILDCARD_A } from './s08_wildcard_a.js';
import { TALENT_S08_WILDCARD_B } from './s08_wildcard_b.js';
import { TALENT_S09_EU_A } from './s09_eu_a.js';
import { TALENT_S09_EU_B } from './s09_eu_b.js';
import { TALENT_S09_LCK_A } from './s09_lck_a.js';
import { TALENT_S09_LCK_B } from './s09_lck_b.js';
import { TALENT_S09_LPL_A } from './s09_lpl_a.js';
import { TALENT_S09_LPL_B } from './s09_lpl_b.js';
import { TALENT_S09_NA_A } from './s09_na_a.js';
import { TALENT_S09_NA_B } from './s09_na_b.js';
import { TALENT_S09_WILDCARD_A } from './s09_wildcard_a.js';
import { TALENT_S09_WILDCARD_B } from './s09_wildcard_b.js';

export const S6_TALENT_REGIONS = Object.freeze({
  LPL: TALENT_S06_LPL,
  LCK: TALENT_S06_LCK,
  EU: TALENT_S06_EU,
  NA: TALENT_S06_NA,
  WILDCARD: TALENT_S06_WILDCARD,
});

export const S7_TALENT_REGIONS = Object.freeze({
  LPL: TALENT_S07_LPL,
  LCK: TALENT_S07_LCK,
  EU: TALENT_S07_EU,
  NA: TALENT_S07_NA,
  WILDCARD: TALENT_S07_WILDCARD,
});

function mergeS8RegionParts(region, regionLabel, partA, partB) {
  return Object.freeze({
    season: 'S8',
    year: 2018,
    region,
    regionLabel,
    summary: [partA?.summary, partB?.summary].filter(Boolean).join('\n'),
    teams: Object.freeze([...(partA?.teams || []), ...(partB?.teams || [])]),
    postS7Activities: Object.freeze({
      ...(partA?.postS7Activities || {}),
      ...(partB?.postS7Activities || {}),
    }),
  });
}

export const S8_TALENT_REGIONS = Object.freeze({
  LPL: mergeS8RegionParts('LPL', 'LPL · 中国大陆赛区（S8 14 队）', TALENT_S08_LPL_A, TALENT_S08_LPL_B),
  LCK: mergeS8RegionParts('LCK', 'LCK · 韩国赛区（S8 13 队）', TALENT_S08_LCK_A, TALENT_S08_LCK_B),
  EU: mergeS8RegionParts('EU', 'EU LCS · 欧洲赛区（S8 10 队）', TALENT_S08_EU_A, TALENT_S08_EU_B),
  NA: mergeS8RegionParts('NA', 'NA LCS · 北美赛区（S8 10 队）', TALENT_S08_NA_A, TALENT_S08_NA_B),
  WILDCARD: mergeS8RegionParts('WILDCARD', '外卡与港澳台 · LMS / VCS / IWC（S8 15 队）', TALENT_S08_WILDCARD_A, TALENT_S08_WILDCARD_B),
});

function mergeS9RegionParts(region, regionLabel, partA, partB) {
  return Object.freeze({
    season: 'S9',
    year: 2019,
    region,
    regionLabel,
    summary: [partA?.summary, partB?.summary].filter(Boolean).join('\n'),
    teams: Object.freeze([...(partA?.teams || []), ...(partB?.teams || [])]),
    postS8Activities: Object.freeze({
      ...(partA?.postS8Activities || {}),
      ...(partB?.postS8Activities || {}),
    }),
  });
}

export const S9_TALENT_REGIONS = Object.freeze({
  LPL: mergeS9RegionParts('LPL', 'LPL · 中国大陆赛区（S9 16 队）', TALENT_S09_LPL_A, TALENT_S09_LPL_B),
  LCK: mergeS9RegionParts('LCK', 'LCK · 韩国赛区（S9 10 队）', TALENT_S09_LCK_A, TALENT_S09_LCK_B),
  EU: mergeS9RegionParts('EU', 'LEC · 欧洲赛区（S9 10 队）', TALENT_S09_EU_A, TALENT_S09_EU_B),
  NA: mergeS9RegionParts('NA', 'LCS · 北美赛区（S9 10 队）', TALENT_S09_NA_A, TALENT_S09_NA_B),
  WILDCARD: mergeS9RegionParts('WILDCARD', '外卡与港澳台 · LMS / VCS / IWC（S9 14 队）', TALENT_S09_WILDCARD_A, TALENT_S09_WILDCARD_B),
});

const REGION_ORDER = Object.freeze(['LPL', 'LCK', 'EU', 'NA', 'WILDCARD']);

const STATUS_PRIORITY = Object.freeze({
  STARTER: 5,
  ROTATION: 4,
  SUMMER_ONLY: 3,
  SUB: 2,
  SPRING_ONLY: 1,
});

const INACTIVE_SHORT_LABELS = Object.freeze({
  RETIRED: '退役',
  LSPL: 'LSPL',
  LDL: 'LDL',
  CK: 'CK',
  EU_CS: 'EU CS',
  NA_CS: 'NA CS',
  NA_ACADEMY: 'NA 学院',
  STREAMER: '直播',
  COACH: '教练',
  CASTER: '解说',
  MANAGEMENT: '管理',
  FREE_AGENT: '自由人',
  OVERSEAS: '海外',
  PART_TIME: '半休',
  EU_LCS: 'EU LCS',
  SUB: '替补',
  LMS_OTHER: 'LMS 次级',
  VCS_OTHER: 'VCS 次级',
  LCL_OTHER: 'LCL 次级',
  TCL_OTHER: 'TCL 次级',
  CBLOL_OTHER: 'CBLOL 次级',
  OPL_OTHER: 'OPL 次级',
  SEA_OTHER: 'SEA 次级',
  LAN_OTHER: 'LAN 次级',
  LAS_OTHER: 'LAS 次级',
  LJL_OTHER: 'LJL 次级',
  LLA_OTHER: 'LLA 次级',
  INACTIVE: '退役/淡出',
});

const DEFAULT_PRE_S7_ACTIVITY = '2016 年尚未在顶级联赛注册，正在次级联赛/青训/排位磨砺。';
const DEFAULT_PRE_S8_ACTIVITY = '2016–2017 年尚未在顶级联赛注册，正在次级联赛/青训/高分段磨砺。';
const DEFAULT_PRE_S9_ACTIVITY = '2016–2018 年尚未在顶级联赛注册，正在次级联赛/青训/高分段磨砺。';
const DEFAULT_POST_S6_ACTIVITY = '2017 年未出现在顶级联赛注册名单，处于退役/自由人或淡出休整状态。';
const DEFAULT_POST_S7_ACTIVITY = '2018 年未出现在顶级联赛注册名单，处于退役/自由人或淡出休整状态。';
const DEFAULT_POST_S8_ACTIVITY = '2019 年未出现在顶级联赛注册名单，处于退役/自由人或淡出休整状态。';

function normUpper(val) {
  return String(val ?? 'ALL').trim().toUpperCase();
}

function normLower(val) {
  return String(val ?? '').trim().toLowerCase();
}

// S6 ↔ S7 ↔ S8 ↔ S9 史实改名选手唯一身份证别名表（确保同一选手跨季改名后仍共用同一张终身身份证）
const CANONICAL_IGN_ALIASES = Object.freeze({
  clearlove7: 'clearlove',
  lava: 'taehoon',
  zet: 'cry',
  mowgli: 'sylph',
  genthix: 'arce',
  kold: 'trashy',
  promisq: 'sprattel',
  pride: 'pridestalker',
  aodi: 'audi',
  duan: 'caveman',
  exile: 'exileh',
  langx: 'xiaoal',
  y1han: 'pepper',
  patrik: 'sheriff',
  natural: 'ale',
});

const KNOWN_RENAME_CANONICAL_KEYS = new Set(Object.values(CANONICAL_IGN_ALIASES));
// 同 IGN 异人保护集合（避免 S9 新秀与 S6–S8 同名老将互相覆盖）
const HOMONYM_IGN_KEYS = new Set(['jay', 'max', 'rich', 'alex']);

function resolveCanonicalKey(ign) {
  const lower = normLower(ign);
  return Object.prototype.hasOwnProperty.call(CANONICAL_IGN_ALIASES, lower)
    ? CANONICAL_IGN_ALIASES[lower]
    : lower;
}

function normSeasonView(seasonView) {
  const view = normUpper(seasonView);
  if (view === 'S9') return 'S9';
  if (view === 'S8') return 'S8';
  if (view === 'S7') return 'S7';
  return 'S6';
}

function flattenSeasonRegions(regionsMap, { uidPrefixSeason = false, seasonTag = '' } = {}) {
  const flatTeams = [];
  const flatMembers = [];

  for (const regionKey of REGION_ORDER) {
    const regionPack = regionsMap[regionKey];
    if (!regionPack || !Array.isArray(regionPack.teams)) continue;

    const region = regionPack.region || regionKey;
    const regionLabel = regionPack.regionLabel || region;

    for (const team of regionPack.teams) {
      const subRegion = team.subRegion || region;
      const teamLineageNote = team.lineageNote || '';
      const frozenTeam = Object.freeze({
        ...team,
        ...(seasonTag ? { season: seasonTag } : {}),
        region,
        regionLabel,
        subRegion,
        splits: Object.freeze([...(team.splits || [])]),
        coaches: Object.freeze([...(team.coaches || [])]),
      });
      flatTeams.push(frozenTeam);

      const members = Array.isArray(team.members) ? team.members : [];
      members.forEach((member, idx) => {
        const baseUid = `${region}:${team.teamTag}:${member.ign}:${idx}`;
        const uid = uidPrefixSeason && seasonTag ? `${seasonTag}:${baseUid}` : baseUid;
        flatMembers.push(
          Object.freeze({
            ...member,
            ...(seasonTag ? { season: seasonTag } : {}),
            splits: Object.freeze([...(member.splits || [])]),
            signatures: Object.freeze([...(member.signatures || [])]),
            teamTag: team.teamTag,
            teamName: team.teamName,
            region,
            subRegion,
            teamLineageNote,
            uid,
          }),
        );
      });
    }
  }

  return {
    teams: Object.freeze(flatTeams),
    members: Object.freeze(flatMembers),
  };
}

const s6Flat = flattenSeasonRegions(S6_TALENT_REGIONS, { uidPrefixSeason: false });
export const S6_TALENT_TEAMS = s6Flat.teams;
export const S6_TALENT_MEMBERS = s6Flat.members;

const s7Flat = flattenSeasonRegions(S7_TALENT_REGIONS, { uidPrefixSeason: true, seasonTag: 'S7' });
export const S7_TALENT_TEAMS = s7Flat.teams;
export const S7_TALENT_MEMBERS = s7Flat.members;

const s8Flat = flattenSeasonRegions(S8_TALENT_REGIONS, { uidPrefixSeason: true, seasonTag: 'S8' });
export const S8_TALENT_TEAMS = s8Flat.teams;
export const S8_TALENT_MEMBERS = s8Flat.members;

const s9Flat = flattenSeasonRegions(S9_TALENT_REGIONS, { uidPrefixSeason: true, seasonTag: 'S9' });
export const S9_TALENT_TEAMS = s9Flat.teams;
export const S9_TALENT_MEMBERS = s9Flat.members;

function collectPostActivities(regionsMap, propName) {
  const entries = {};
  const byLower = new Map();
  for (const regionKey of REGION_ORDER) {
    const pack = regionsMap[regionKey];
    const mapObj = pack?.[propName];
    if (!mapObj || typeof mapObj !== 'object') continue;
    for (const [ign, entry] of Object.entries(mapObj)) {
      const cleanKey = normLower(ign);
      if (!cleanKey || !entry || typeof entry !== 'object') continue;
      const frozenEntry = Object.freeze({
        ign,
        region: pack.region || regionKey,
        status: normUpper(entry.status || 'INACTIVE'),
        activity: String(entry.activity || '').trim(),
      });
      entries[ign] = frozenEntry;
      if (!byLower.has(cleanKey)) {
        byLower.set(cleanKey, frozenEntry);
      }
      const canonicalKey = resolveCanonicalKey(ign);
      if (canonicalKey && !byLower.has(canonicalKey)) {
        byLower.set(canonicalKey, frozenEntry);
      }
    }
  }
  return { entries: Object.freeze(entries), byLower };
}

// 聚合 S7 五大赛区包中的 2016 选手 2017 年去向（postS6Activities）
const postS6 = collectPostActivities(S7_TALENT_REGIONS, 'postS6Activities');
const postS6ByLower = postS6.byLower;
export const S7_POST_S6_ACTIVITIES = postS6.entries;

// 聚合 S8 五大赛区包中的 2017 选手 2018 年去向（postS7Activities）
const postS7 = collectPostActivities(S8_TALENT_REGIONS, 'postS7Activities');
const postS7ByLower = postS7.byLower;
export const S8_POST_S7_ACTIVITIES = postS7.entries;

// 聚合 S9 五大赛区包中的 2018 选手 2019 年去向（postS8Activities）
const postS8 = collectPostActivities(S9_TALENT_REGIONS, 'postS8Activities');
const postS8ByLower = postS8.byLower;
export const S9_POST_S8_ACTIVITIES = postS8.entries;

function recordSortScore(rec) {
  const splits = Array.isArray(rec.splits) ? rec.splits.map((s) => normUpper(s)) : [];
  const hasSummer = splits.includes('SUMMER') || rec.status === 'SUMMER_ONLY';
  const hasSpring = splits.includes('SPRING');
  const splitScore = (hasSummer ? 10 : 0) + (hasSpring ? 2 : 0);
  const statusScore = STATUS_PRIORITY[normUpper(rec.status)] || 0;
  return splitScore + statusScore;
}

function pickPrimarySeasonRecord(records) {
  if (!Array.isArray(records) || records.length === 0) return null;
  if (records.length === 1) return records[0];
  let best = records[0];
  let bestScore = recordSortScore(best);
  for (let i = 1; i < records.length; i += 1) {
    const candidate = records[i];
    const score = recordSortScore(candidate);
    if (score >= bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

function orderSeasonTeamTags(records, primary) {
  if (!Array.isArray(records) || records.length === 0) return [];
  const ordered = [...records].sort((a, b) => {
    const aSplits = Array.isArray(a.splits) ? a.splits.map((s) => normUpper(s)) : [];
    const bSplits = Array.isArray(b.splits) ? b.splits.map((s) => normUpper(s)) : [];
    const aSpringOnly = aSplits.includes('SPRING') && !aSplits.includes('SUMMER');
    const bSpringOnly = bSplits.includes('SPRING') && !bSplits.includes('SUMMER');
    if (aSpringOnly !== bSpringOnly) return aSpringOnly ? -1 : 1;
    if (primary && a.uid === primary.uid) return 1;
    if (primary && b.uid === primary.uid) return -1;
    return 0;
  });
  const tags = [];
  for (const r of ordered) {
    if (r.teamTag && !tags.includes(r.teamTag)) tags.push(r.teamTag);
  }
  return tags;
}

function formatPassportId(num) {
  return `P-${String(num).padStart(4, '0')}`;
}

function lookupPostActivity(byLower, canonicalKey, ...igns) {
  if (canonicalKey && byLower.has(canonicalKey)) return byLower.get(canonicalKey);
  for (const ign of igns) {
    const lower = normLower(ign);
    if (lower && byLower.has(lower)) return byLower.get(lower);
  }
  return null;
}

function buildTalentPassports() {
  const s6ByKey = new Map();
  const s7ByKey = new Map();
  const s8ByKey = new Map();
  const s9ByKey = new Map();
  const orderedKeys = [];
  const seenKeys = new Set();

  const registerKey = (k) => {
    if (!k || seenKeys.has(k)) return;
    seenKeys.add(k);
    orderedKeys.push(k);
  };

  for (const m of S6_TALENT_MEMBERS) {
    const k = resolveCanonicalKey(m.ign);
    if (!k) continue;
    registerKey(k);
    if (!s6ByKey.has(k)) s6ByKey.set(k, []);
    s6ByKey.get(k).push(m);
  }

  for (const m of S7_TALENT_MEMBERS) {
    const k = resolveCanonicalKey(m.ign);
    if (!k) continue;
    registerKey(k);
    if (!s7ByKey.has(k)) s7ByKey.set(k, []);
    s7ByKey.get(k).push(m);
  }

  for (const m of S8_TALENT_MEMBERS) {
    const k = resolveCanonicalKey(m.ign);
    if (!k) continue;
    registerKey(k);
    if (!s8ByKey.has(k)) s8ByKey.set(k, []);
    s8ByKey.get(k).push(m);
  }

  for (const m of S9_TALENT_MEMBERS) {
    const k = resolveCanonicalKey(m.ign);
    if (!k) continue;
    registerKey(k);
    if (!s9ByKey.has(k)) s9ByKey.set(k, []);
    s9ByKey.get(k).push(m);
  }

  const passports = [];
  orderedKeys.forEach((canonicalKey, index) => {
    const passportId = formatPassportId(index + 1);
    const s6Records = Object.freeze([...(s6ByKey.get(canonicalKey) || [])]);
    const s7Records = Object.freeze([...(s7ByKey.get(canonicalKey) || [])]);
    const s8Records = Object.freeze([...(s8ByKey.get(canonicalKey) || [])]);
    const s9Records = Object.freeze([...(s9ByKey.get(canonicalKey) || [])]);
    const s6Primary = pickPrimarySeasonRecord(s6Records);
    const s7Primary = pickPrimarySeasonRecord(s7Records);
    const s8Primary = pickPrimarySeasonRecord(s8Records);
    const s9Primary = pickPrimarySeasonRecord(s9Records);
    const hasS7DebutFlag = s7Records.some((r) => Boolean(r.isS7Debut));
    const hasS8DebutFlag = s8Records.some((r) => Boolean(r.isS8Debut));
    const hasS9DebutFlag = s9Records.some((r) => Boolean(r.isS9Debut));
    const preS7Activity = s7Records.find((r) => r.preS7Activity)?.preS7Activity || '';
    const preS8Activity = s8Records.find((r) => r.preS8Activity)?.preS8Activity || '';
    const preS9Activity = s9Records.find((r) => r.preS9Activity)?.preS9Activity || '';
    const postS6Entry = lookupPostActivity(postS6ByLower, canonicalKey, s6Primary?.ign);
    const postS7Entry = lookupPostActivity(postS7ByLower, canonicalKey, s7Primary?.ign, s6Primary?.ign);
    const postS8Entry = lookupPostActivity(postS8ByLower, canonicalKey, s8Primary?.ign, s7Primary?.ign, s6Primary?.ign);

    const ign = s9Primary?.ign || s8Primary?.ign || s7Primary?.ign || s6Primary?.ign || canonicalKey;
    const realName = s6Primary?.realName || s7Primary?.realName || s8Primary?.realName || s9Primary?.realName || '';

    const isKnownRename = KNOWN_RENAME_CANONICAL_KEYS.has(canonicalKey);
    const isHomonym = HOMONYM_IGN_KEYS.has(canonicalKey);
    const isS8DebutOnly = Boolean(s8Primary && !s6Primary && !s7Primary);
    const isS8DebutOverride = Boolean(s8Primary && hasS8DebutFlag && !isKnownRename && !isHomonym);
    const isPreS8Amateur = isS8DebutOnly || isS8DebutOverride;

    const isS9DebutOnly = Boolean(s9Primary && !s6Primary && !s7Primary && !s8Primary);
    const isS9DebutOverride = Boolean(s9Primary && hasS9DebutFlag && !isKnownRename && !isHomonym);
    const isPreS9Amateur = isS9DebutOnly || isS9DebutOverride;

    // S6 视角状态：未在 S6 注册但在 S7/S8/S9 注册（含明确标注 debut 且非已核实改名老将/同名异人）归类为 AMATEUR（素人）
    const s6IsAmateur = isPreS9Amateur || isPreS8Amateur || Boolean(s7Primary && (!s6Primary || (hasS7DebutFlag && !isKnownRename && !isHomonym)));
    let s6View;
    if (!s6IsAmateur && s6Primary) {
      const s6Activity = String(s6Primary.note || '').trim();
      const s6Tags = orderSeasonTeamTags(s6Records, s6Primary);
      s6View = Object.freeze({
        season: 'S6',
        state: 'ACTIVE',
        status: normUpper(s6Primary.status || 'SUB'),
        teamTag: s6Primary.teamTag,
        teamName: s6Primary.teamName,
        region: s6Primary.region,
        subRegion: s6Primary.subRegion,
        role: s6Primary.role,
        splits: s6Primary.splits,
        ovrEstimate: s6Primary.ovrEstimate,
        signatures: s6Primary.signatures,
        nationality: s6Primary.nationality || '',
        residency: s6Primary.residency || '',
        note: s6Activity,
        activityNote: s6Activity,
        debutSeason: 'S6',
        debutTeamTag: '',
        debutTeamName: '',
        lastTeamTag: '',
        lastTeamName: '',
        allRecords: s6Records,
        teamPath: Object.freeze(s6Tags),
        isTransfer: s6Tags.length > 1,
        isCrossSeasonTransfer: false,
        prevTeamTag: '',
        prevTeamName: '',
      });
    } else if (isPreS9Amateur && s9Primary) {
      const base = s9Primary;
      const activityNote = String(preS9Activity || '').trim() || DEFAULT_PRE_S9_ACTIVITY;
      s6View = Object.freeze({
        season: 'S6',
        state: 'AMATEUR',
        status: 'AMATEUR',
        teamTag: '',
        teamName: '',
        region: base.region,
        subRegion: base.subRegion,
        role: base.role,
        splits: Object.freeze([]),
        ovrEstimate: base.ovrEstimate,
        signatures: base.signatures,
        nationality: base.nationality || '',
        residency: base.residency || '',
        note: activityNote,
        activityNote,
        debutSeason: 'S9',
        debutTeamTag: base.teamTag,
        debutTeamName: base.teamName,
        lastTeamTag: '',
        lastTeamName: '',
        s6PriorTeamTag: s6Primary?.teamTag || '',
        allRecords: s6Records,
        teamPath: Object.freeze([]),
        isTransfer: false,
        isCrossSeasonTransfer: false,
        prevTeamTag: '',
        prevTeamName: '',
      });
    } else if (isPreS8Amateur && s8Primary) {
      const base = s8Primary;
      const activityNote = String(preS8Activity || '').trim() || DEFAULT_PRE_S8_ACTIVITY;
      s6View = Object.freeze({
        season: 'S6',
        state: 'AMATEUR',
        status: 'AMATEUR',
        teamTag: '',
        teamName: '',
        region: base.region,
        subRegion: base.subRegion,
        role: base.role,
        splits: Object.freeze([]),
        ovrEstimate: base.ovrEstimate,
        signatures: base.signatures,
        nationality: base.nationality || '',
        residency: base.residency || '',
        note: activityNote,
        activityNote,
        debutSeason: 'S8',
        debutTeamTag: base.teamTag,
        debutTeamName: base.teamName,
        lastTeamTag: '',
        lastTeamName: '',
        s6PriorTeamTag: s6Primary?.teamTag || '',
        allRecords: s6Records,
        teamPath: Object.freeze([]),
        isTransfer: false,
        isCrossSeasonTransfer: false,
        prevTeamTag: '',
        prevTeamName: '',
      });
    } else {
      const base = s7Primary;
      const activityNote = String(preS7Activity || '').trim() || DEFAULT_PRE_S7_ACTIVITY;
      s6View = Object.freeze({
        season: 'S6',
        state: 'AMATEUR',
        status: 'AMATEUR',
        teamTag: '',
        teamName: '',
        region: base.region,
        subRegion: base.subRegion,
        role: base.role,
        splits: Object.freeze([]),
        ovrEstimate: base.ovrEstimate,
        signatures: base.signatures,
        nationality: base.nationality || '',
        residency: base.residency || '',
        note: activityNote,
        activityNote,
        debutSeason: 'S7',
        debutTeamTag: base.teamTag,
        debutTeamName: base.teamName,
        lastTeamTag: '',
        lastTeamName: '',
        s6PriorTeamTag: s6Primary?.teamTag || '',
        allRecords: s6Records,
        teamPath: Object.freeze([]),
        isTransfer: false,
        isCrossSeasonTransfer: false,
        prevTeamTag: '',
        prevTeamName: '',
      });
    }

    // S7 视角状态：S8/S9 首次出道者保持 AMATEUR；S6 活跃但 S7 未出现在顶级联赛名单者归为 INACTIVE
    let s7View;
    if (isPreS9Amateur && s9Primary) {
      const base = s9Primary;
      const activityNote = String(preS9Activity || '').trim() || DEFAULT_PRE_S9_ACTIVITY;
      s7View = Object.freeze({
        season: 'S7',
        state: 'AMATEUR',
        status: 'AMATEUR',
        teamTag: '',
        teamName: '',
        region: base.region,
        subRegion: base.subRegion,
        role: base.role,
        splits: Object.freeze([]),
        ovrEstimate: base.ovrEstimate,
        signatures: base.signatures,
        nationality: base.nationality || '',
        residency: base.residency || '',
        note: activityNote,
        activityNote,
        debutSeason: 'S9',
        debutTeamTag: base.teamTag,
        debutTeamName: base.teamName,
        lastTeamTag: '',
        lastTeamName: '',
        allRecords: s7Records,
        teamPath: Object.freeze([]),
        isTransfer: false,
        isCrossSeasonTransfer: false,
        prevTeamTag: '',
        prevTeamName: '',
      });
    } else if (isPreS8Amateur && s8Primary) {
      const base = s8Primary;
      const activityNote = String(preS8Activity || '').trim() || DEFAULT_PRE_S8_ACTIVITY;
      s7View = Object.freeze({
        season: 'S7',
        state: 'AMATEUR',
        status: 'AMATEUR',
        teamTag: '',
        teamName: '',
        region: base.region,
        subRegion: base.subRegion,
        role: base.role,
        splits: Object.freeze([]),
        ovrEstimate: base.ovrEstimate,
        signatures: base.signatures,
        nationality: base.nationality || '',
        residency: base.residency || '',
        note: activityNote,
        activityNote,
        debutSeason: 'S8',
        debutTeamTag: base.teamTag,
        debutTeamName: base.teamName,
        lastTeamTag: '',
        lastTeamName: '',
        allRecords: s7Records,
        teamPath: Object.freeze([]),
        isTransfer: false,
        isCrossSeasonTransfer: false,
        prevTeamTag: '',
        prevTeamName: '',
      });
    } else if (s7Primary) {
      const s7Activity = String(s7Primary.note || '').trim();
      const s7Tags = orderSeasonTeamTags(s7Records, s7Primary);
      const isCrossSeasonTransfer = Boolean(
        s6View.state === 'ACTIVE'
        && s6Primary
        && normUpper(s6Primary.teamTag) !== normUpper(s7Primary.teamTag),
      );
      s7View = Object.freeze({
        season: 'S7',
        state: 'ACTIVE',
        status: normUpper(s7Primary.status || 'SUB'),
        teamTag: s7Primary.teamTag,
        teamName: s7Primary.teamName,
        region: s7Primary.region,
        subRegion: s7Primary.subRegion,
        role: s7Primary.role,
        splits: s7Primary.splits,
        ovrEstimate: s7Primary.ovrEstimate,
        signatures: s7Primary.signatures,
        nationality: s7Primary.nationality || s6Primary?.nationality || '',
        residency: s7Primary.residency || s6Primary?.residency || '',
        note: s7Activity,
        activityNote: s7Activity,
        debutSeason: s6View.state === 'AMATEUR' ? 'S7' : 'S6',
        debutTeamTag: s6View.state === 'AMATEUR' ? s7Primary.teamTag : '',
        debutTeamName: s6View.state === 'AMATEUR' ? s7Primary.teamName : '',
        lastTeamTag: '',
        lastTeamName: '',
        allRecords: s7Records,
        teamPath: Object.freeze(s7Tags),
        isTransfer: isCrossSeasonTransfer || s7Tags.length > 1,
        isCrossSeasonTransfer,
        prevTeamTag: s6View.state === 'ACTIVE' && s6Primary ? s6Primary.teamTag : '',
        prevTeamName: s6View.state === 'ACTIVE' && s6Primary ? s6Primary.teamName : '',
      });
    } else {
      const base = s6Primary;
      const inactiveStatus = postS6Entry?.status ? normUpper(postS6Entry.status) : 'INACTIVE';
      const activityNote = String(postS6Entry?.activity || '').trim() || DEFAULT_POST_S6_ACTIVITY;
      s7View = Object.freeze({
        season: 'S7',
        state: 'INACTIVE',
        status: inactiveStatus,
        teamTag: '',
        teamName: '',
        region: base.region,
        subRegion: base.subRegion,
        role: base.role,
        splits: Object.freeze([]),
        ovrEstimate: base.ovrEstimate,
        signatures: base.signatures,
        nationality: base.nationality || '',
        residency: base.residency || '',
        note: activityNote,
        activityNote,
        debutSeason: 'S6',
        debutTeamTag: '',
        debutTeamName: '',
        lastTeamTag: base.teamTag,
        lastTeamName: base.teamName,
        allRecords: Object.freeze([]),
        teamPath: Object.freeze([]),
        isTransfer: false,
        isCrossSeasonTransfer: false,
        prevTeamTag: base.teamTag,
        prevTeamName: base.teamName,
      });
    }

    // S8 视角状态：S9 首次出道者保持 AMATEUR；在 S8 注册者为 ACTIVE；在 S6/S7 活跃但 S8 未出现在顶级联赛名单者归为 INACTIVE（永久留存）
    let s8View;
    if (isPreS9Amateur && s9Primary) {
      const base = s9Primary;
      const activityNote = String(preS9Activity || '').trim() || DEFAULT_PRE_S9_ACTIVITY;
      s8View = Object.freeze({
        season: 'S8',
        state: 'AMATEUR',
        status: 'AMATEUR',
        teamTag: '',
        teamName: '',
        region: base.region,
        subRegion: base.subRegion,
        role: base.role,
        splits: Object.freeze([]),
        ovrEstimate: base.ovrEstimate,
        signatures: base.signatures,
        nationality: base.nationality || '',
        residency: base.residency || '',
        note: activityNote,
        activityNote,
        debutSeason: 'S9',
        debutTeamTag: base.teamTag,
        debutTeamName: base.teamName,
        lastTeamTag: '',
        lastTeamName: '',
        allRecords: s8Records,
        teamPath: Object.freeze([]),
        isTransfer: false,
        isCrossSeasonTransfer: false,
        prevTeamTag: '',
        prevTeamName: '',
      });
    } else if (s8Primary) {
      const s8Activity = String(s8Primary.note || '').trim();
      const s8Tags = orderSeasonTeamTags(s8Records, s8Primary);
      const prevActivePrimary = s7View.state === 'ACTIVE' && s7Primary
        ? s7Primary
        : (s6View.state === 'ACTIVE' && s6Primary ? s6Primary : null);
      const isCrossSeasonTransfer = Boolean(
        prevActivePrimary
        && normUpper(prevActivePrimary.teamTag) !== normUpper(s8Primary.teamTag),
      );
      const debutSeason = isPreS8Amateur
        ? 'S8'
        : (s6View.state === 'AMATEUR' ? 'S7' : 'S6');
      s8View = Object.freeze({
        season: 'S8',
        state: 'ACTIVE',
        status: normUpper(s8Primary.status || 'SUB'),
        teamTag: s8Primary.teamTag,
        teamName: s8Primary.teamName,
        region: s8Primary.region,
        subRegion: s8Primary.subRegion,
        role: s8Primary.role,
        splits: s8Primary.splits,
        ovrEstimate: s8Primary.ovrEstimate,
        signatures: s8Primary.signatures,
        nationality: s8Primary.nationality || s7Primary?.nationality || s6Primary?.nationality || '',
        residency: s8Primary.residency || s7Primary?.residency || s6Primary?.residency || '',
        note: s8Activity,
        activityNote: s8Activity,
        debutSeason,
        debutTeamTag: isPreS8Amateur ? s8Primary.teamTag : '',
        debutTeamName: isPreS8Amateur ? s8Primary.teamName : '',
        lastTeamTag: '',
        lastTeamName: '',
        allRecords: s8Records,
        teamPath: Object.freeze(s8Tags),
        isTransfer: isCrossSeasonTransfer || s8Tags.length > 1,
        isCrossSeasonTransfer,
        prevTeamTag: prevActivePrimary ? prevActivePrimary.teamTag : '',
        prevTeamName: prevActivePrimary ? prevActivePrimary.teamName : '',
      });
    } else {
      const base = s7Primary || s6Primary;
      const inheritedFromS7 = !postS7Entry && s7View.state === 'INACTIVE';
      const inactiveStatus = postS7Entry?.status
        ? normUpper(postS7Entry.status)
        : (inheritedFromS7 ? s7View.status : 'INACTIVE');
      const rawS7Note = String(s7View.activityNote || '').trim();
      const activityNote = String(postS7Entry?.activity || '').trim()
        || (inheritedFromS7 && rawS7Note
          ? (rawS7Note.includes('沿用 S7') ? rawS7Note : `${rawS7Note}（沿用 S7 退役/淡出记录）`)
          : DEFAULT_POST_S7_ACTIVITY);
      s8View = Object.freeze({
        season: 'S8',
        state: 'INACTIVE',
        status: inactiveStatus,
        teamTag: '',
        teamName: '',
        region: base.region,
        subRegion: base.subRegion,
        role: base.role,
        splits: Object.freeze([]),
        ovrEstimate: base.ovrEstimate,
        signatures: base.signatures,
        nationality: base.nationality || '',
        residency: base.residency || '',
        note: activityNote,
        activityNote,
        debutSeason: s7View.debutSeason || s6View.debutSeason || 'S6',
        debutTeamTag: '',
        debutTeamName: '',
        lastTeamTag: base.teamTag,
        lastTeamName: base.teamName,
        allRecords: Object.freeze([]),
        teamPath: Object.freeze([]),
        isTransfer: false,
        isCrossSeasonTransfer: false,
        prevTeamTag: base.teamTag,
        prevTeamName: base.teamName,
      });
    }

    // S9 视角状态：在 S9 注册者为 ACTIVE；在 S6–S8 活跃但 S9 未出现在顶级联赛名单者归为 INACTIVE（永久留存）
    let s9View;
    if (s9Primary) {
      const s9Activity = String(s9Primary.note || '').trim();
      const s9Tags = orderSeasonTeamTags(s9Records, s9Primary);
      const prevActivePrimary = s8View.state === 'ACTIVE' && s8Primary
        ? s8Primary
        : (s7View.state === 'ACTIVE' && s7Primary
          ? s7Primary
          : (s6View.state === 'ACTIVE' && s6Primary ? s6Primary : null));
      const isCrossSeasonTransfer = Boolean(
        prevActivePrimary
        && normUpper(prevActivePrimary.teamTag) !== normUpper(s9Primary.teamTag),
      );
      const debutSeason = isPreS9Amateur
        ? 'S9'
        : (isPreS8Amateur ? 'S8' : (s6View.state === 'AMATEUR' ? 'S7' : 'S6'));
      s9View = Object.freeze({
        season: 'S9',
        state: 'ACTIVE',
        status: normUpper(s9Primary.status || 'SUB'),
        teamTag: s9Primary.teamTag,
        teamName: s9Primary.teamName,
        region: s9Primary.region,
        subRegion: s9Primary.subRegion,
        role: s9Primary.role,
        splits: s9Primary.splits,
        ovrEstimate: s9Primary.ovrEstimate,
        signatures: s9Primary.signatures,
        nationality: s9Primary.nationality || s8Primary?.nationality || s7Primary?.nationality || s6Primary?.nationality || '',
        residency: s9Primary.residency || s8Primary?.residency || s7Primary?.residency || s6Primary?.residency || '',
        note: s9Activity,
        activityNote: s9Activity,
        debutSeason,
        debutTeamTag: isPreS9Amateur ? s9Primary.teamTag : '',
        debutTeamName: isPreS9Amateur ? s9Primary.teamName : '',
        lastTeamTag: '',
        lastTeamName: '',
        allRecords: s9Records,
        teamPath: Object.freeze(s9Tags),
        isTransfer: isCrossSeasonTransfer || s9Tags.length > 1,
        isCrossSeasonTransfer,
        prevTeamTag: prevActivePrimary ? prevActivePrimary.teamTag : '',
        prevTeamName: prevActivePrimary ? prevActivePrimary.teamName : '',
      });
    } else {
      const base = s8Primary || s7Primary || s6Primary;
      const inheritedFromS8 = !postS8Entry && s8View.state === 'INACTIVE';
      const inactiveStatus = postS8Entry?.status
        ? normUpper(postS8Entry.status)
        : (inheritedFromS8 ? s8View.status : 'INACTIVE');
      const rawS8Note = String(s8View.activityNote || '').trim();
      const activityNote = String(postS8Entry?.activity || '').trim()
        || (inheritedFromS8 && rawS8Note
          ? (rawS8Note.includes('沿用 S8') || rawS8Note.includes('沿用 S7') ? rawS8Note : `${rawS8Note}（沿用 S8 退役/淡出记录）`)
          : DEFAULT_POST_S8_ACTIVITY);
      s9View = Object.freeze({
        season: 'S9',
        state: 'INACTIVE',
        status: inactiveStatus,
        teamTag: '',
        teamName: '',
        region: base.region,
        subRegion: base.subRegion,
        role: base.role,
        splits: Object.freeze([]),
        ovrEstimate: base.ovrEstimate,
        signatures: base.signatures,
        nationality: base.nationality || '',
        residency: base.residency || '',
        note: activityNote,
        activityNote,
        debutSeason: s8View.debutSeason || s7View.debutSeason || s6View.debutSeason || 'S6',
        debutTeamTag: '',
        debutTeamName: '',
        lastTeamTag: base.teamTag,
        lastTeamName: base.teamName,
        allRecords: Object.freeze([]),
        teamPath: Object.freeze([]),
        isTransfer: false,
        isCrossSeasonTransfer: false,
        prevTeamTag: base.teamTag,
        prevTeamName: base.teamName,
      });
    }

    // 四季连续履历轨迹条 [S6, S7, S8, S9]
    const s6Label = s6View.state === 'ACTIVE'
      ? `S6 ${s6View.teamPath.length > 1 ? s6View.teamPath.join('→') : s6View.teamTag}`
      : (s6Primary ? `S6 素人 (${s6Primary.teamTag})` : 'S6 素人');

    const s7Label = s7View.state === 'ACTIVE'
      ? (s7View.teamPath.length > 1
          ? `S7 ${s7View.teamPath.join('→')}`
          : (s6View.state === 'AMATEUR' ? `S7 出道·${s7View.teamTag}` : `S7 ${s7View.teamTag}`))
      : (s7View.state === 'AMATEUR'
          ? (s7Primary ? `S7 素人 (${s7Primary.teamTag})` : 'S7 素人')
          : `S7 ${INACTIVE_SHORT_LABELS[s7View.status] || '退役/淡出'}`);

    const s8Label = s8View.state === 'ACTIVE'
      ? (s8View.teamPath.length > 1
          ? `S8 ${s8View.teamPath.join('→')}`
          : (s7View.state === 'AMATEUR' ? `S8 出道·${s8View.teamTag}` : `S8 ${s8View.teamTag}`))
      : (s8View.state === 'AMATEUR'
          ? (s8Primary ? `S8 素人 (${s8Primary.teamTag})` : 'S8 素人')
          : `S8 ${INACTIVE_SHORT_LABELS[s8View.status] || '退役/淡出'}`);

    const s9Label = s9View.state === 'ACTIVE'
      ? (s9View.teamPath.length > 1
          ? `S9 ${s9View.teamPath.join('→')}`
          : (s8View.state === 'AMATEUR' ? `S9 出道·${s9View.teamTag}` : `S9 ${s9View.teamTag}`))
      : `S9 ${INACTIVE_SHORT_LABELS[s9View.status] || '退役/淡出'}`;

    const trajectory = Object.freeze([
      Object.freeze({
        season: 'S6',
        label: s6Label,
        detail: s6View.activityNote,
        state: s6View.state,
      }),
      Object.freeze({
        season: 'S7',
        label: s7Label,
        detail: s7View.activityNote,
        state: s7View.state,
      }),
      Object.freeze({
        season: 'S8',
        label: s8Label,
        detail: s8View.activityNote,
        state: s8View.state,
      }),
      Object.freeze({
        season: 'S9',
        label: s9Label,
        detail: s9View.activityNote,
        state: s9View.state,
      }),
    ]);

    passports.push(
      Object.freeze({
        passportId,
        canonicalKey,
        ign,
        realName,
        views: Object.freeze({ S6: s6View, S7: s7View, S8: s8View, S9: s9View }),
        trajectory,
      }),
    );
  });

  return Object.freeze(passports);
}

export const TALENT_PASSPORTS = buildTalentPassports();

function projectPassportForSeason(passport, seasonView) {
  const viewKey = normSeasonView(seasonView);
  const view = passport.views[viewKey];
  return {
    passportId: passport.passportId,
    canonicalKey: passport.canonicalKey,
    uid: `${passport.passportId}:${viewKey}`,
    seasonView: viewKey,
    ign: passport.ign,
    realName: passport.realName,
    ...view,
    trajectory: passport.trajectory,
    s6: passport.views.S6,
    s7: passport.views.S7,
    s8: passport.views.S8,
    s9: passport.views.S9,
  };
}

function filterTeamsList(teams, { region = 'ALL', subRegion = 'ALL', split = 'ALL', search = '' } = {}) {
  const regFilter = normUpper(region);
  const subRegFilter = normUpper(subRegion);
  const splitFilter = normUpper(split);
  const q = normLower(search);

  return teams.filter((team) => {
    if (regFilter && regFilter !== 'ALL' && normUpper(team.region) !== regFilter) {
      return false;
    }
    if (subRegFilter && subRegFilter !== 'ALL' && normUpper(team.subRegion) !== subRegFilter) {
      return false;
    }
    if (splitFilter && splitFilter !== 'ALL') {
      if (!Array.isArray(team.splits) || !team.splits.some((s) => normUpper(s) === splitFilter)) {
        return false;
      }
    }
    if (q) {
      const teamHaystack = [
        team.teamTag,
        team.teamName,
        team.region,
        team.regionLabel,
        team.subRegion,
        team.lineageNote,
        ...(team.coaches || []),
      ]
        .join(' ')
        .toLowerCase();
      if (teamHaystack.includes(q)) return true;

      const members = Array.isArray(team.members) ? team.members : [];
      return members.some((m) => {
        const mHaystack = [
          m.ign,
          m.realName,
          m.note,
          ...(m.signatures || []),
        ]
          .join(' ')
          .toLowerCase();
        return mHaystack.includes(q);
      });
    }
    return true;
  });
}

function getTeamsListForSeason(viewKey) {
  if (viewKey === 'S9') return S9_TALENT_TEAMS;
  if (viewKey === 'S8') return S8_TALENT_TEAMS;
  if (viewKey === 'S7') return S7_TALENT_TEAMS;
  return S6_TALENT_TEAMS;
}

export function getTalentTeamsForSeason(
  seasonView = 'S6',
  { region = 'ALL', subRegion = 'ALL', split = 'ALL', search = '' } = {},
) {
  const viewKey = normSeasonView(seasonView);
  const teams = getTeamsListForSeason(viewKey);
  return filterTeamsList(teams, { region, subRegion, split, search });
}

export function getTalentPassports({
  seasonView = 'S6',
  region = 'ALL',
  subRegion = 'ALL',
  teamTag = 'ALL',
  role = 'ALL',
  status = 'ALL',
  showStarters = false,
  search = '',
} = {}) {
  const viewKey = normSeasonView(seasonView);
  const regFilter = normUpper(region);
  const subRegFilter = normUpper(subRegion);
  const tagFilter = normUpper(teamTag);
  const roleFilter = normLower(role);
  const statusFilter = normUpper(status);
  const q = normLower(search);

  const results = [];
  for (const passport of TALENT_PASSPORTS) {
    const view = passport.views[viewKey];

    if (!showStarters && view.state === 'ACTIVE' && view.status === 'STARTER') {
      continue;
    }
    if (regFilter && regFilter !== 'ALL' && normUpper(view.region) !== regFilter) {
      continue;
    }
    if (subRegFilter && subRegFilter !== 'ALL' && normUpper(view.subRegion) !== subRegFilter) {
      continue;
    }
    if (tagFilter && tagFilter !== 'ALL' && normUpper(view.teamTag) !== tagFilter) {
      continue;
    }
    if (roleFilter && roleFilter !== 'all' && normLower(view.role) !== roleFilter) {
      continue;
    }
    if (statusFilter && statusFilter !== 'ALL') {
      if (statusFilter === 'AMATEUR') {
        if (view.state !== 'AMATEUR') continue;
      } else if (statusFilter === 'INACTIVE') {
        if (view.state !== 'INACTIVE') continue;
      } else if (view.state !== 'ACTIVE' || normUpper(view.status) !== statusFilter) {
        continue;
      }
    }
    if (q) {
      const haystack = [
        passport.passportId,
        passport.ign,
        passport.realName,
        view.teamTag,
        view.teamName,
        view.debutTeamTag,
        view.debutTeamName,
        view.lastTeamTag,
        view.lastTeamName,
        view.region,
        view.subRegion,
        view.nationality,
        view.residency,
        view.activityNote,
        view.note,
        ...(view.signatures || []),
        ...passport.trajectory.map((t) => `${t.label} ${t.detail}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) continue;
    }

    results.push(projectPassportForSeason(passport, viewKey));
  }

  return results;
}

export function getTalentSeasonStats(seasonView = 'S6') {
  const viewKey = normSeasonView(seasonView);
  const teams = getTeamsListForSeason(viewKey);
  let startersCount = 0;
  let subsCount = 0;
  let amateursCount = 0;
  let inactiveCount = 0;
  let transfersCount = 0;

  for (const passport of TALENT_PASSPORTS) {
    const view = passport.views[viewKey];
    if (view.state === 'AMATEUR') {
      amateursCount += 1;
    } else if (view.state === 'INACTIVE') {
      inactiveCount += 1;
    } else if (view.status === 'STARTER') {
      startersCount += 1;
    } else if (view.status === 'SUB') {
      subsCount += 1;
    }
    if (view.isTransfer) transfersCount += 1;
  }

  return {
    seasonView: viewKey,
    totalTeams: teams.length,
    totalPassports: TALENT_PASSPORTS.length,
    visibleTotal: TALENT_PASSPORTS.length - startersCount,
    startersCount,
    subsCount,
    amateursCount,
    inactiveCount,
    transfersCount,
  };
}

// ===== 以下保留 S6 原有导出 API，保持 100% 向后兼容 =====

export function getS6TalentStats() {
  const ignSet = new Set();
  let startersCount = 0;
  let subsCount = 0;
  const byRegion = {};

  for (const regionKey of REGION_ORDER) {
    const pack = S6_TALENT_REGIONS[regionKey];
    byRegion[regionKey] = {
      region: pack?.region || regionKey,
      regionLabel: pack?.regionLabel || regionKey,
      teamsCount: 0,
      playersCount: 0,
      startersCount: 0,
      subsCount: 0,
    };
  }

  for (const team of S6_TALENT_TEAMS) {
    if (byRegion[team.region]) {
      byRegion[team.region].teamsCount += 1;
    }
  }

  for (const member of S6_TALENT_MEMBERS) {
    const cleanIgn = normLower(member.ign);
    if (cleanIgn) ignSet.add(cleanIgn);

    const isStarter = member.status === 'STARTER';
    const isSub = member.status === 'SUB';
    if (isStarter) startersCount += 1;
    if (isSub) subsCount += 1;

    const bucket = byRegion[member.region];
    if (bucket) {
      bucket.playersCount += 1;
      if (isStarter) bucket.startersCount += 1;
      if (isSub) bucket.subsCount += 1;
    }
  }

  return {
    totalTeams: S6_TALENT_TEAMS.length,
    totalPlayers: S6_TALENT_MEMBERS.length,
    uniqueIgns: ignSet.size,
    startersCount,
    subsCount,
    byRegion,
  };
}

export function queryS6TalentTeams(filters = {}) {
  return filterTeamsList(S6_TALENT_TEAMS, filters);
}

export function queryS6TalentMembers({
  region = 'ALL',
  subRegion = 'ALL',
  teamTag = 'ALL',
  role = 'ALL',
  status = 'ALL',
  split = 'ALL',
  search = '',
} = {}) {
  const regFilter = normUpper(region);
  const subRegFilter = normUpper(subRegion);
  const tagFilter = normUpper(teamTag);
  const roleFilter = normLower(role);
  const statusFilter = normUpper(status);
  const splitFilter = normUpper(split);
  const q = normLower(search);

  return S6_TALENT_MEMBERS.filter((member) => {
    if (regFilter && regFilter !== 'ALL' && normUpper(member.region) !== regFilter) {
      return false;
    }
    if (subRegFilter && subRegFilter !== 'ALL' && normUpper(member.subRegion) !== subRegFilter) {
      return false;
    }
    if (tagFilter && tagFilter !== 'ALL' && normUpper(member.teamTag) !== tagFilter) {
      return false;
    }
    if (roleFilter && roleFilter !== 'all' && normLower(member.role) !== roleFilter) {
      return false;
    }
    if (statusFilter && statusFilter !== 'ALL' && normUpper(member.status) !== statusFilter) {
      return false;
    }
    if (splitFilter && splitFilter !== 'ALL') {
      if (!Array.isArray(member.splits) || !member.splits.some((s) => normUpper(s) === splitFilter)) {
        return false;
      }
    }
    if (q) {
      const haystack = [
        member.ign,
        member.realName,
        member.teamTag,
        member.teamName,
        member.region,
        member.subRegion,
        member.nationality,
        member.residency,
        member.note,
        member.teamLineageNote,
        ...(member.signatures || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    }
    return true;
  });
}
