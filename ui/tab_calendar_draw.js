import {
  PATCH_DAYS,
  PATCH_REALMS,
  clientPatch,
  getActiveRealmPatches,
  getPatchScheduleForRealm,
  getRealmDateForPatch,
  getRealmEventsForDate,
  patchDay,
} from '../engine/rift_patches.js';
import { MECHANIC_FORM_SHIFT_EVENTS, patchToOrdinal } from '../engine/timeline_rules.js';
import { ROLES } from '../engine/bp_board_state.js';
import { TRANSFER_WINDOWS, getTransferWindowForDate, resolveEffectiveTeam } from '../engine/roster_manager.js';
import { getPossibleScoresForFormat } from '../engine/series_manager.js';
import { renderTeamLogo } from './team_logo.js';
import { resolveCityThemeForMatch } from './city_themes.js';
import { extractPrimaryDiff, resolvePatchEventArtwork } from './patch_artwork.js';
const EVENT_BANNER_URLS = Object.freeze({
  WORLDS: '/assets/event_banners/worlds_trophy.jpg',
  MSI: '/assets/event_banners/msi_trophy.jpg',
  LPL_REGIONAL: '/assets/event_banners/lpl_regional.jpg',
  LPL_PO: '/assets/event_banners/lpl_playoffs.jpg',
  CHAMPION_TIMELINE: '/assets/event_banners/champion_timeline.jpg',
  REWORK_TIMELINE: '/assets/event_banners/void_staff.jpg',
  DISABLED_TIMELINE: '/assets/event_banners/rabadon_hat.jpg',
});
import { getAudioPlaybackState } from './bp_sound.js';
import { isPresetAvailable } from '../engine/worldbook_presets.js';
import {
  SYSTEM_PATCH_CATEGORIES,
  SYSTEM_PATCH_EVENTS,
  getChampionEventsForDate,
  getChampionEventsForSeason,
  getSystemEventsForDate,
  getSystemEventsForSeason,
  resolveActiveRiftMechanics,
} from '../engine/calendar_master.js';
import {
  buildLplAnnualRegularStandings, buildLplRegularStandings, buildLplSeasonPointsStandings, buildMsiGroupStandings, buildWorldsGroupStandings, classifyLCKPlayoffBracket, classifyLPLPlayoffBracket,
  classifyLPLWorldsQualification, classifyMSIKnockoutAndPool1, classifyWorldsPools,
  createSeededRng, drawConfirmedWorldsKnockout, drawPlayInKnockoutPairs, drawWorldsKnockoutBracket,
  drawWorldsMainGroups, drawWorldsPlayInGroups, historicalMatchFeeders, isCareerLockedMatch,
  mapWorldsGroupsToScheduleOverrides, matchPairKey, orderBracketMatches, resolveScheduledMatch, resultForMatch, scheduledMatchKey, teamTagKey,
} from '../engine/tournament_draw_scripts.js';

import {
  DEFAULT_CALENDAR_DISPLAY_FILTERS,
  CALENDAR_DISPLAY_FILTER_ITEMS,
  normalizeCalendarDisplayFilters,
  CALENDAR_FILTER_PRESETS,
  sameDisplayFilters,
  originalPair,
  findTeam,
  esc,
  groups,
  worldsGroupOf,
  anthemLabel,
  validWorldsGroups,
  recoverWorldsGroups,
  sameWorldsGroups,
  hashSeed,
  phaseLabels,
  champEventMeta,
  bracketLabels,
  roles,
  split,
  tag,
  unique,
  teamEntries,
  showEntries,
  placeEntries,
  showPlaces,
  bracketMatches,
  isBracketTarget,
  bracketIssue,
  resolveBracketMap,
  matchesWorldsAdvancers,
  seriesStartingScore,
  groupTopTwo,
  parseSeeds,
  showSeeds,
  WEEKDAYS_CN,
  STAGE_WINDOWS,
  MILESTONE_DATES,
  pad2,
  dateKey,
  seasonYear,
  yearSeason,
  phaseForMonth,
  buildMonthGrid,
} from './calendar_helpers.js';

export {
  resolveScheduledMatch,
  DEFAULT_CALENDAR_DISPLAY_FILTERS,
  CALENDAR_DISPLAY_FILTER_ITEMS,
  normalizeCalendarDisplayFilters,
  isBracketTarget,
  bracketIssue,
  seriesStartingScore,
};

const dayHeroes = date => [...getChampionEventsForDate(date), ...MECHANIC_FORM_SHIFT_EVENTS.filter(ev => ev.date === date)];
const patchSource = patch => `<a class="mc-patch-source" target="_blank" rel="noopener noreferrer" href="https://wiki.leagueoflegends.com/en-us/V${esc(patch)}">补丁资料 ↗</a>`;
const textarea = (name, label, value, placeholder = '') => `<label>${esc(label)}<textarea class="mc-textarea" rows="2" data-cal-field="${name}" placeholder="${esc(placeholder)}">${esc(value)}</textarea></label>`;
const action = (name, label) => `<button type="button" class="mc-tool-btn" data-cal-action="${name}">${esc(label)}</button>`;
const matchButton = (blue, red) => blue && red && blue.toLowerCase() !== red.toLowerCase()
  ? `<button type="button" class="mc-tool-btn" data-cal-blue="${esc(blue)}" data-cal-red="${esc(red)}">载入对阵席</button>` : '';

function renderMatches(matches, winners = {}, chooseWinners = false, projected = null, date = '') {
  const resolved = resolveBracketMap(matches, winners, (match, pair) => {
    const entry = projected?.get(match.matchId);
    return entry ? { ...entry, selected: winners[match.matchId] } : { ...pair, selected: winners[match.matchId] };
  });
  return `<div class="mc-hub-list mc-draw-match-grid">${[...resolved.values()].map(({ match, blue, red, winner }) => {
    const score = seriesStartingScore(match.startingScore, { blue, red });
    const lead = score ? ` · ${score[blue] || 0}:${score[red] || 0} 开局` : '';
    const options = esc(JSON.stringify({ roundLabel: match.label, format: match.format || 'BO5', startingScore: score }));
    const pairAttrs = `data-cal-sync-match="${esc(match.matchId)}" data-cal-sync-blue="${esc(blue)}" data-cal-sync-red="${esc(red)}" data-cal-series="${options}"`;
    const valid = matchPairKey({ blue, red });
    const syncBtn = valid ? `<button type="button" class="mc-tool-btn" ${pairAttrs}>📌 同步替换日历</button>` : '';
    const load = valid ? `<button type="button" class="mc-tool-btn is-pick-ready" data-cal-blue="${esc(blue)}" data-cal-red="${esc(red)}" data-cal-series="${options}">载入对阵席</button>` : '';
    const blueWin = Boolean(winner && blue && teamTagKey(winner) === teamTagKey(blue));
    const redWin = Boolean(winner && red && teamTagKey(winner) === teamTagKey(red));
    const isFinal = /FINAL/i.test(match.matchId || '') && !/SEMI/i.test(match.matchId || '');
    return `<div class="mc-hub-card mc-draw-match-card ${isFinal ? 'is-final-match' : ''} ${winner ? 'is-decided' : ''}">
      <div class="mc-draw-match-head">
        <strong class="mc-draw-match-round">${esc(match.label || match.matchId)} · ${esc(match.format || 'BO5')}${esc(lead)}</strong>
        ${winner ? `<span class="mc-draw-winner-pill">👑 ${esc(winner)} 晋级</span>` : `<span class="mc-draw-pending-pill">${valid ? '待决胜负' : '等待上游'}</span>`}
      </div>
      <div class="mc-draw-match-versus">
        <div class="mc-draw-side is-blue ${blueWin ? 'is-winner' : ''} ${blue ? '' : 'is-tbd'}">
          ${blue ? renderTeamLogo(blue, { date, size: 28 }) : '<span class="mc-draw-tbd-icon">?</span>'}
          <span>${esc(blue || '待定')}</span>
        </div>
        <span class="mc-draw-vs-badge">VS</span>
        <div class="mc-draw-side is-red ${redWin ? 'is-winner' : ''} ${red ? '' : 'is-tbd'}">
          <span>${esc(red || '待定')}</span>
          ${red ? renderTeamLogo(red, { date, size: 28 }) : '<span class="mc-draw-tbd-icon">?</span>'}
        </div>
      </div>
      <p class="mc-sr-only">${esc(blue || '待定')} vs ${esc(red || '待定')}</p>
      ${valid ? `<div class="mc-draw-match-actions">${load}${syncBtn}${chooseWinners ? `<label class="mc-draw-winner-select"><span>晋级</span><select class="mc-select" data-cal-winner="${esc(match.matchId)}" data-cal-winner-blue="${esc(blue)}" data-cal-winner-red="${esc(red)}"><option value="">待定</option>${[blue, red].map((name) => `<option value="${esc(name)}"${winner === name ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></label>` : ''}</div>` : ''}
    </div>`;
  }).join('')}</div>`;
}

function readSeriesOptions(element) {
  try { return JSON.parse(element.dataset.calSeries || 'null'); } catch { return null; }
}

function renderGroups(groupsByKey, date = '') {
  return `<div class="mc-hub-grid mc-draw-groups-grid">${Object.entries(groupsByKey).map(([group, teams]) => `<div class="mc-hub-card mc-draw-group-card">
    <div class="mc-draw-group-head"><span class="mc-draw-group-badge">${esc(group)}</span><strong>${esc(group)} 组</strong><small>${teams.length} 支战队</small></div>
    <div class="mc-draw-group-teams">${teams.map((team) => `<div class="mc-draw-team-row">${renderTeamLogo(team.teamId, { date, size: 22 })}<b>${esc(team.teamId)}</b><span class="mc-draw-region-pill is-reg-${esc(String(team.region || '').toLowerCase())}">${esc(team.region)}</span></div>`).join('')}</div>
    <details class="mc-draw-group-pairs"><summary>⚔️ 展开组内对阵（${teams.length * (teams.length - 1) / 2} 场）</summary>
      <div class="mc-draw-pair-list">${teams.flatMap((first, index) => teams.slice(index + 1).map((second) => `<div class="mc-draw-pair-row"><span>${esc(first.teamId)} vs ${esc(second.teamId)}</span>${matchButton(first.teamId, second.teamId)}</div>`)).join('')}</div>
    </details></div>`).join('')}</div>`;
}

export class CalendarTab {
  constructor({ timelineStages, worldbookPresets, history = null, lplSchedule = null, displayFilters = null }) {
    this.timelineStages = timelineStages;
    this.worldbookPresets = worldbookPresets;
    this.history = history && typeof history === 'object' && !Array.isArray(history) ? history : null;
    this.lplSchedule = Array.isArray(lplSchedule) ? lplSchedule : null;
    this.loadingSchedule = false;
    this.loadingHistory = false;
    this.highlightTab = 'matches';
    this.drafts = new Map();
    this.seasonState = new Map();
    this.manualSkipMatchId = null;
    this.viewYear = null;
    this.viewMonth = null;
    this.selectedDate = null;
    this.lastStageId = null;
    this.subTab = 'calendar'; // 'calendar' | 'points' | 'meta' | 'draw'
    this.pointsView = null; // 'spring' | 'summer' | 'total'
    this.metaRealm = 'TR'; // 'PBE' | 'TR' | 'CN' | 'KR'
    this.metaSysCategory = 'ALL'; // 'ALL' | 'ITEM_RUNE' | 'NEUTRAL_OBJECTIVE' | 'TURRET_MECHANIC' | 'JUNGLE_RESOURCE'
    this.metaSysScope = 'SEASON'; // 'SEASON' | 'ALL'
    this.displayFilters = normalizeCalendarDisplayFilters(displayFilters);
    this.filterPanelOpen = false;
    this.seasonCat = null;
    this.seasonRoundFilter = 'ALL';
    this.seasonMatchDate = null;
    this.seasonTeamSearch = '';
    this.mobileDrawer = null;
    this.mobileCalOpen = false;
    this.activeCalPage = 1;
    this._restoreSeasonSearchFocus = false;
    this._seasonHubCtx = null;
  }

  hydrateState({ seasonPlaces = {}, bracketWinners = {}, worldsDecisions = null } = {}) {
    for (const [stageId, decision] of Object.entries(worldsDecisions || {})) {
      if (!/^S\d+_WORLDS$/.test(stageId) || !decision) continue;
      const draft = this.getDraft({ id: stageId });
      draft.appliedGroups = validWorldsGroups(decision.appliedGroups) ? decision.appliedGroups : null;
      draft.forceHistoricalGroups = !draft.appliedGroups && decision.forceHistoricalGroups === true;
      draft.knockoutSignature = typeof decision.knockoutSignature === 'string' ? decision.knockoutSignature : null;
      draft.knockoutConfirmed = Boolean(draft.knockoutSignature);
    }
    if (seasonPlaces && typeof seasonPlaces === 'object') {
      for (const [season, splits] of Object.entries(seasonPlaces)) {
        if (!splits || typeof splits !== 'object') continue;
        this.seasonState.set(season, {
          ...(splits.spring ? { spring: { ...splits.spring } } : {}),
          ...(splits.summer ? { summer: { ...splits.summer } } : {}),
        });
      }
    }
    if (bracketWinners && typeof bracketWinners === 'object') {
      for (const [stageId, winners] of Object.entries(bracketWinners)) {
        if (!winners || typeof winners !== 'object') continue;
        const draft = this.getDraft({ id: stageId });
        // Old winner-only entries lack the opponent and cannot attest to a result.
        for (const [slot, entry] of Object.entries(winners)) {
          if (resultForMatch(entry, entry)) draft.manualWinners[slot] = entry;
        }
      }
    }
  }

  exportState() {
    const seasonPlaces = {};
    for (const [season, splits] of this.seasonState.entries()) {
      if (splits && (splits.spring || splits.summer)) {
        seasonPlaces[season] = {
          ...(splits.spring ? { spring: { ...splits.spring } } : {}),
          ...(splits.summer ? { summer: { ...splits.summer } } : {}),
        };
      }
    }
    const bracketWinners = {};
    for (const [stageId, draft] of this.drafts.entries()) {
      if (Object.keys(draft.manualWinners || {}).length) bracketWinners[stageId] = { ...draft.manualWinners };
    }
    return { seasonPlaces, bracketWinners };
  }

  getMatchesByDate() {
    const map = new Map();
    for (const match of this.lplSchedule || []) {
      if (!map.has(match.date)) map.set(match.date, []);
      map.get(match.date).push(match);
    }
    return map;
  }

  syncCalendarToStage(stage) {
    if (this.lastStageId === stage.id && this.viewYear && this.viewMonth) return;
    const stageMatch = (this.lplSchedule || []).find((m) => m.stageId === stage.id);
    if (stageMatch) {
      const [y, m] = stageMatch.date.split('-').map(Number);
      this.viewYear = y;
      this.viewMonth = m;
      this.selectedDate = stageMatch.date;
      this.lastStageId = stage.id;
      return;
    }
    const year = seasonYear(stage.season);
    const win = STAGE_WINDOWS[stage.id.slice(3)] || STAGE_WINDOWS.WORLDS;
    this.viewYear = year;
    this.viewMonth = win.defaultMonth;
    this.selectedDate = dateKey(year, win.defaultMonth, win.defaultDay);
    this.lastStageId = stage.id;
  }

  renderSystemCalendar(stage, teamOverrides = {}, syncedDate = null, drawOverrides = {}, matchResults = {}, careerMode = null, careerView = null, customCasterMilestones = this.renderedCustomCasterMilestones || []) {
    const dateStage = careerView?.stage ?? stage;
    const displayDate = careerView?.date ?? syncedDate;
    const readOnlyPreview = Boolean(careerView && displayDate !== syncedDate);
    if (displayDate && /^\d{4}-\d{2}-\d{2}$/.test(displayDate)) {
      if (this.selectedDate !== displayDate) {
        const [sy, sm] = displayDate.split('-').map(Number);
        this.viewYear = sy;
        this.viewMonth = sm;
        this.selectedDate = displayDate;
      }
      this.lastStageId = dateStage.id;
    } else {
      this.syncCalendarToStage(stage);
    }
    const year = this.viewYear;
    const month = this.viewMonth;
    const phase = dateStage.id.slice(3);
    const seasons = [...new Set(this.timelineStages.map((item) => item.season))];
    const cells = buildMonthGrid(year, month);
    const monthPhase = phaseForMonth(month);
    const monthStageId = `${yearSeason(year)}_${monthPhase}`;
    const monthStage = this.timelineStages.find((s) => s.id === monthStageId);
    const selectedMilestone = MILESTONE_DATES[this.selectedDate] || '';
    const [selY, selM, selD] = (this.selectedDate || dateKey(year, month, 1)).split('-').map(Number);
    const selWeekday = WEEKDAYS_CN[(new Date(selY, selM - 1, selD).getDay() + 6) % 7];
    // The opt-in career preview can browse past dates without rewinding progress.
    const careerLockedMin = !careerView && careerMode?.enabled && syncedDate ? syncedDate : null;
    const minY = careerLockedMin ? Number(careerLockedMin.slice(0, 4)) : 2016;
    const minM = careerLockedMin ? Number(careerLockedMin.slice(5, 7)) : 1;
    const canPrev = year > minY || (year === minY && month > minM);
    const canNext = year < 2019 || (year === 2019 && month < 12);

    this.lastDrawOverrides = drawOverrides || {};
    this.lastMatchResults = matchResults || {};
    const resolveMatch = (m) => resolveScheduledMatch(m, drawOverrides, careerMode, matchResults?.[m.id]);
    const careerTeamCache = new Map();
    const resolveCareerProtagonistTag = (mStage, mDate) => {
      if (!careerMode?.enabled) return '';
      const cacheKey = `${mStage?.id || ''}|${mDate || ''}`;
      if (careerTeamCache.has(cacheKey)) return careerTeamCache.get(cacheKey);
      let resolvedTag = careerMode.teamTag || '';
      const ign = String(careerMode.protagonistIgn || '').trim().toLowerCase();
      if (ign && mStage) {
        const matchedPreset = this.worldbookPresets.find((p) => {
          if (!isPresetAvailable(p, mStage, mDate)) return false;
          const eff = resolveEffectiveTeam(p, teamOverrides);
          return [...Object.values(eff.players || {}), ...(eff.bench || [])]
            .some((pl) => String(pl?.ign || '').trim().toLowerCase() === ign);
        });
        if (matchedPreset) resolvedTag = matchedPreset.team_tag;
      }
      const key = teamTagKey(resolvedTag);
      careerTeamCache.set(cacheKey, key);
      return key;
    };
    const isCareerProtagonistTeam = (tag, mStage, mDate) => {
      if (!careerMode?.enabled || !tag) return false;
      const protagKey = resolveCareerProtagonistTag(mStage, mDate);
      return Boolean(protagKey && teamTagKey(tag) === protagKey);
    };
    const isCareerProtagonistMatch = (m) => {
      if (!careerMode?.enabled || !m) return false;
      const mStage = this.timelineStages.find((s) => s.id === m.stageId) || stage;
      return isCareerProtagonistTeam(m.blue, mStage, m.date) || isCareerProtagonistTeam(m.red, mStage, m.date);
    };
    const matchesByDate = new Map();
    for (const [dKey, list] of this.getMatchesByDate().entries()) {
      matchesByDate.set(dKey, list.map(resolveMatch));
    }
    const upcomingMatches = [];
    for (const [dKey, list] of matchesByDate.entries()) {
      if (dKey > this.selectedDate) {
        for (const m of list) upcomingMatches.push(m);
      }
    }
    upcomingMatches.sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || ''));
    const nextMatch = upcomingMatches[0] || null;
    const recentFocusMatches = upcomingMatches.slice(1, 5);
    const utcDayNum = (iso) => {
      const [y, m, d] = String(iso || '').split('-').map(Number);
      return Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)
        ? Math.floor(Date.UTC(y, m - 1, d) / 86400000)
        : NaN;
    };
    const isRestDay = (matchesByDate.get(this.selectedDate) || []).length === 0;
    const nextMatchDate = isRestDay && nextMatch ? nextMatch.date : '';
    const filters = normalizeCalendarDisplayFilters(this.displayFilters);
    const gridHtml = cells.map((cell) => {
      const key = dateKey(cell.year, cell.month, cell.day);
      const inRange = cell.year >= 2016 && cell.year <= 2019;
      const dayMatches = matchesByDate.get(key) || [];
      const cellPhase = phaseForMonth(cell.month);
      const cellStageId = dayMatches[0]?.stageId || (inRange ? `${yearSeason(cell.year)}_${cellPhase}` : '');
      const cellStage = cellStageId ? this.timelineStages.find((s) => s.id === cellStageId) : null;
      const win = STAGE_WINDOWS[cellPhase];
      const isSelected = key === this.selectedDate;
      const milestone = MILESTONE_DATES[key];
      const dayChampEvents = dayHeroes(key);
      const update = patchDay(key);
      const dayRealmEvents = getRealmEventsForDate(key);
      const hasChampEvent = dayChampEvents.length > 0;
      const daySystemEvents = getSystemEventsForDate(key);
      const hasSystemEvent = daySystemEvents.length > 0;
      const hasCareerMatch = dayMatches.some((m) => isCareerProtagonistMatch(m));
      const transferWin = getTransferWindowForDate(key);
      const hasMatch = dayMatches.length > 0;
      const visibleMatch = filters.matches && hasMatch;
      const visibleCareerMatch = filters.matches && hasCareerMatch;
      const visibleTransfer = filters.transfer && Boolean(transferWin);
      const visibleMilestone = filters.transfer && Boolean(milestone);
      const visibleChamp = filters.champion && hasChampEvent;
      const visibleSystem = filters.system && hasSystemEvent;
      const visibleRealmEvents = dayRealmEvents.filter((re) => filters[`realm${re.realm}`] && (!re.hotfix || filters.hotfix));
      const hasVisibleRealmEvent = visibleRealmEvents.length > 0;
      const visibleUpdate = update && filters.realmKR && (!update.hotfix || filters.hotfix) ? update : null;
      const isActiveStage = cellStageId === dateStage.id && !cell.outside;
      const isCareerCurrent = Boolean(careerView && key === syncedDate);
      const classes = [
        'mc-syscal-day',
        cell.outside ? 'is-outside' : '',
        isActiveStage ? `is-stage-${win?.color || 'reg'}` : '',
        visibleTransfer ? 'is-transfer' : '',
        visibleMatch ? 'is-has-match' : '',
        visibleChamp ? 'is-champ-event' : '',
        visibleSystem ? 'is-sys-event' : '',
        hasVisibleRealmEvent ? 'is-realm-event' : '',
        visibleCareerMatch ? 'is-career-star' : '',
        isSelected ? 'is-selected' : '',
        nextMatchDate && key === nextMatchDate ? 'is-next-match' : '',
        isCareerCurrent ? 'is-career-current' : '',
        visibleMilestone ? 'is-milestone' : '',
      ].filter(Boolean).join(' ');
      const matchHint = visibleMatch ? dayMatches.map((m) => `${m.blue} vs ${m.red}（${m.round}）`).join(' / ') : '';
      const transferHint = visibleTransfer ? `🔄 ${transferWin.label}（${transferWin.start} ~ ${transferWin.end}，开放跨队转会交易）` : '';
      const champHint = visibleChamp ? dayChampEvents.map((ev) => `${champEventMeta[ev.type]?.icon || '⚡'} ${champEventMeta[ev.type]?.label || ev.type}：${ev.nameCn} (${ev.patch})`).join(' / ') : '';
      const sysHint = visibleSystem ? daySystemEvents.map((ev) => `${SYSTEM_PATCH_CATEGORIES[ev.category]?.icon || '🗺️'} ${SYSTEM_PATCH_CATEGORIES[ev.category]?.shortLabel || '峡谷机制'}：${ev.title} (${ev.patch})`).join(' / ') : '';
      const realmHint = visibleRealmEvents.map((re) => `${re.realmMeta.icon}${re.realmMeta.label} ${re.patch}${re.hotfix ? '热修' : ''}`).join(' / ');
      const titleParts = [
        `${cell.year}年${cell.month}月${cell.day}日`,
        visibleCareerMatch ? '★ 主角战队比赛日' : '',
        isCareerCurrent ? '当前生涯日期' : '',
        realmHint,
        visibleUpdate ? `美服/韩服 Patch ${visibleUpdate.patch}${visibleUpdate.hotfix ? ' 热修' : ''} · ${daySystemEvents.length} 条机制记录` : '',
        champHint,
        sysHint,
        transferHint,
        matchHint ? `LPL 赛程：${matchHint}` : '',
        filters.transfer && milestone ? milestone : '',
        !matchHint && !visibleMilestone && !transferHint && !champHint && !sysHint && !realmHint && cellStage ? `${cellStage.stage_name} (客户端 ${clientPatch(key)})` : '',
      ].filter(Boolean);
      const hasWorlds = visibleMatch && dayMatches.some((m) => m.category === 'WORLDS');
      const hasRegional = visibleMatch && dayMatches.some((m) => m.category === 'LPL_REGIONAL');
      const hasMsi = visibleMatch && dayMatches.some((m) => m.category === 'MSI');
      const hasPo = visibleMatch && dayMatches.some((m) => m.category === 'LPL_PO');
      const hasHigherEvent = Boolean(hasWorlds || hasRegional || hasMsi || hasPo || visibleMatch || visibleTransfer);
      const mainDot = hasWorlds
        ? '<i class="mc-syscal-dot is-worlds-dot"></i>'
        : hasRegional
          ? '<i class="mc-syscal-dot is-regional-dot"></i>'
          : hasMsi
            ? '<i class="mc-syscal-dot is-msi-dot"></i>'
            : hasPo
              ? '<i class="mc-syscal-dot is-po-dot"></i>'
              : visibleMatch
                ? '<i class="mc-syscal-dot is-match-dot"></i>'
                : visibleTransfer
                  ? '<i class="mc-syscal-dot is-transfer-dot"></i>'
                  : visibleChamp
                    ? '<i class="mc-syscal-dot is-champ-dot"></i>'
                    : visibleSystem
                      ? '<i class="mc-syscal-dot is-sys-dot"></i>'
                      : (visibleMilestone ? '<i class="mc-syscal-dot"></i>' : '');
      const champPipHtml = visibleChamp && hasHigherEvent
        ? `<i class="mc-syscal-champ-pip" title="${esc(champHint)}"></i>`
        : '';
      const sysPipHtml = visibleSystem && (hasHigherEvent || visibleChamp)
        ? `<i class="mc-syscal-sys-pip" title="${esc(sysHint)}"></i>`
        : '';
      const dotHtml = `${mainDot}${champPipHtml}${sysPipHtml}`;
      const blockedByCareer = Boolean(careerLockedMin && key < careerLockedMin);
      const cellChampTag = visibleChamp
        ? `<span class="mc-syscal-day-tag">${champEventMeta[dayChampEvents[0].type]?.icon || '⚡'}${esc(dayChampEvents[0].nameCn.split('/')[0].trim().slice(0, 3))}${dayChampEvents.length > 1 ? `+${dayChampEvents.length - 1}` : ''}</span>` : '';
      let hasBasePatchAttr = false;
      const realmBadges = visibleRealmEvents.map((re) => {
        const isBase = re.realm === 'KR' && visibleUpdate && visibleUpdate.patch === re.patch;
        if (isBase) hasBasePatchAttr = true;
        const baseAttr = isBase ? ` data-cal-patch="${esc(visibleUpdate.patch)}"` : '';
        return `<span class="mc-day-realm-badge ${re.realmMeta.cls}" data-cal-realm="${re.realm}" data-cal-realm-patch="${esc(re.patch)}"${baseAttr}>${esc(re.realmMeta.shortLabel)} ${esc(re.patch)}${re.hotfix ? '*' : ''}</span>`;
      });
      const fallbackPatchBadge = visibleUpdate && !hasBasePatchAttr
        ? `<span class="mc-day-patch" data-cal-patch="${esc(visibleUpdate.patch)}">${esc(visibleUpdate.patch)}${visibleUpdate.hotfix ? '*' : ''}</span>`
        : '';
      const patchBadge = realmBadges.length
        ? `<span class="mc-day-realms">${realmBadges.join('')}</span>${fallbackPatchBadge}`
        : fallbackPatchBadge;
      const careerStarHtml = visibleCareerMatch ? '<span class="mc-syscal-star" title="★ 主角战队比赛日">★</span>' : '';
      return `<button type="button" class="${classes}" data-cal-day="${key}" data-cal-day-stage="${esc(cellStageId)}" ${inRange && !blockedByCareer ? '' : 'disabled'} title="${esc(titleParts.join(' · '))}" aria-pressed="${isSelected}"${isCareerCurrent ? ' aria-current="date"' : ''}>${careerStarHtml}<span>${cell.day}</span>${cellChampTag}${patchBadge}${dotHtml}</button>`;
    }).join('');

    const selectedMatches = matchesByDate.get(this.selectedDate) || [];
    const selectedChampEvents = dayHeroes(this.selectedDate);
    const selectedRealmEvents = getRealmEventsForDate(this.selectedDate);
    const hasSelectedMechanicEvents = selectedRealmEvents.some((re) => (re.events || []).length > 0);
    const activeRealms = getActiveRealmPatches(this.selectedDate, dateStage);
    const seasonChampEvents = [...getChampionEventsForSeason(yearSeason(year)), ...MECHANIC_FORM_SHIFT_EVENTS.filter(ev => ev.season === yearSeason(year))].sort((a,b) => a.date.localeCompare(b.date));
    const seasonSystemEvents = getSystemEventsForSeason(yearSeason(year));
    const champStageForDate = (d) => `${yearSeason(Number(d.slice(0, 4)))}_${phaseForMonth(Number(d.slice(5, 7)))}`;
    const dayRules = resolveActiveRiftMechanics(this.selectedDate, dateStage);
    const selectedPatch = patchDay(this.selectedDate);
    const enabledRealms = ['PBE', 'TR', 'CN', 'KR'].filter((rKey) => filters[`realm${rKey}`]);
    const patchRowMap = new Map();
    let totalVisibleEntries = 0;
    for (const realm of enabledRealms) {
      for (const entry of getPatchScheduleForRealm(realm)) {
        if (!entry.date.startsWith(`${year}-${pad2(month)}-`)) continue;
        if (entry.hotfix && !filters.hotfix) continue;
        totalVisibleEntries += 1;
        if (!patchRowMap.has(entry.patch)) {
          patchRowMap.set(entry.patch, {
            patch: entry.patch,
            events: [],
            eventKeys: new Set(),
            byRealm: { PBE: [], TR: [], CN: [], KR: [] },
          });
        }
        const row = patchRowMap.get(entry.patch);
        row.byRealm[realm].push(entry);
        for (const ev of (entry.events || [])) {
          const evKey = ev.id || `${ev.title || ''}|${ev.shortTag || ''}`;
          if (!row.eventKeys.has(evKey)) {
            row.eventKeys.add(evKey);
            row.events.push(ev);
          }
        }
      }
    }
    const patchRows = [...patchRowMap.values()]
      .sort((a, b) => patchToOrdinal(a.patch) - patchToOrdinal(b.patch) || a.patch.localeCompare(b.patch))
      .map((row) => {
        const rawTags = [...new Set(row.events.map((ev) => String(ev.shortTag || '')))].filter(Boolean).join(' / ') || '版本发布';
        const summaryText = [...new Set(
          row.events.map((ev) => String(ev.shortTag || ev.title || '')
            .replace(/[^\u4e00-\u9fa5A-Za-z0-9·/\s*-]+/g, '')
            .trim()),
        )].filter(Boolean).join(' · ') || '版本发布';
        const artwork = row.events.length ? resolvePatchEventArtwork(row.events[0]) : null;
        return {
          patch: row.patch,
          rawTags,
          summaryText,
          artwork,
          byRealm: row.byRealm,
        };
      });
    const patchCount = patchRows.length;
    const updateCount = totalVisibleEntries;
    const sysSvgIcons = {
      calendar: '<svg class="mc-sys-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
      lock: '<svg class="mc-sys-lock-ico" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
      server: '<svg class="mc-sys-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><line x1="6" y1="6.5" x2="6.01" y2="6.5"/><line x1="6" y1="17.5" x2="6.01" y2="17.5"/></svg>',
      bolt: '<svg class="mc-sys-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
      shield: '<svg class="mc-sys-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
      crosshair: '<svg class="mc-sys-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="22" y1="12" x2="18" y2="12"/><line x1="6" y1="12" x2="2" y2="12"/><line x1="12" y1="6" x2="12" y2="2"/><line x1="12" y1="22" x2="12" y2="18"/></svg>',
      PBE: '<svg class="mc-sys-realm-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6"/><path d="M10 3v6.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V3"/><path d="M8.5 14h7"/></svg>',
      KR: '<svg class="mc-sys-realm-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/></svg>',
      CN: '<svg class="mc-sys-realm-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
      TR: '<svg class="mc-sys-realm-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
      JUNGLE_RESOURCE: '<svg class="mc-sys-cat-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>',
      ITEM_RUNE: '<svg class="mc-sys-cat-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/></svg>',
      NEUTRAL_OBJECTIVE: '<svg class="mc-sys-cat-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5Z"/></svg>',
      TURRET_MECHANIC: '<svg class="mc-sys-cat-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21h16"/><path d="M6 21V9l6-5 6 5v12"/><path d="M10 21v-5h4v5"/></svg>',
    };
    const renderActiveRealmsStrip = (cls = 'mc-cal-realms-bar', realmsToRender = ['PBE', 'TR', 'CN', 'KR']) => {
      if (!realmsToRender.length) return '';
      return `<div class="${cls}" aria-label="当日四服生效版本">
      ${realmsToRender.map((rKey) => {
        const st = activeRealms[rKey];
        const meta = PATCH_REALMS[rKey];
        return `<span class="mc-realm-pill ${meta.cls}${st.isLocked ? ' is-locked' : ''}" data-cal-active-realm="${rKey}" title="${esc(`${meta.label}当前生效 Patch ${st.patch}（${st.isLocked ? `${st.lockLabel}锁版` : `${st.sinceDate} 起`}）`)}">${sysSvgIcons[rKey] || ''}<b>${esc(meta.label)}</b><em>${esc(st.patch)}</em>${st.isLocked ? sysSvgIcons.lock : ''}</span>`;
      }).join('')}
    </div>`;
    };
    const fmtEntryWd = (isoDate) => {
      const [ey, em, ed] = String(isoDate || '').split('-').map(Number);
      const wdIdx = new Date(Date.UTC(ey, em - 1, ed)).getUTCDay();
      return WEEKDAYS_CN[wdIdx === 0 ? 6 : wdIdx - 1] || '';
    };
    const matrixHeadHtml = enabledRealms.length
      ? `<div class="mc-mu-matrix-head mc-month-realms-strip" aria-label="当日四服生效版本">
          <div class="mc-mu-head-date"><strong>${selM} 月 ${selD} 日</strong><span>生效版本</span></div>
          ${enabledRealms.map((rKey) => {
            const st = activeRealms[rKey];
            const meta = PATCH_REALMS[rKey];
            return `<div class="mc-mu-head-realm ${meta.cls}${st.isLocked ? ' is-locked' : ''}" data-cal-active-realm="${rKey}" title="${esc(`${meta.label}当前生效 Patch ${st.patch}（${st.isLocked ? `${st.lockLabel}锁版` : `${st.sinceDate} 起`}）`)}">
              <span class="mc-mu-head-realm-name">${sysSvgIcons[rKey] || ''}<b>${esc(meta.label)}</b></span>
              <em class="mc-mu-head-realm-ver">${esc(st.patch)}${st.isLocked ? sysSvgIcons.lock : ''}</em>
            </div>`;
          }).join('')}
        </div>`
      : '';
    const matrixRowsHtml = patchRows.map((row) => {
      const isSelectedRow = enabledRealms.some((rKey) => (row.byRealm[rKey] || []).some((e) => e.date === this.selectedDate));
      const art = row.artwork;
      const thumbHtml = art
        ? `<div class="mc-mu-thumb">
            ${art.backdropUrl ? `<img class="mc-mu-thumb-bg" src="${esc(art.backdropUrl)}" alt="" aria-hidden="true" loading="lazy" decoding="async" onerror="this.style.display='none'">` : ''}
            ${art.iconUrl ? `<img class="mc-mu-thumb-icon" src="${esc(art.iconUrl)}" alt="${esc(art.iconAlt || row.patch)}" loading="lazy" decoding="async" onerror="this.style.display='none'">` : ''}
          </div>`
        : '';
      const realmCellsHtml = enabledRealms.map((rKey) => {
        const list = row.byRealm[rKey] || [];
        if (!list.length) {
          return '<div class="mc-mu-realm-cell is-empty"><span class="mc-mu-dash" aria-label="本月无更新">—</span></div>';
        }
        const btnsHtml = list.map((entry) => {
          const isSel = entry.date === this.selectedDate;
          const wd = fmtEntryWd(entry.date);
          return `<button type="button" class="mc-mu-day-btn ${isSel ? 'is-active' : ''}${entry.hotfix ? ' is-hotfix' : ''}" data-cal-jump-sys-date="${entry.date}" data-cal-jump-sys-stage="${champStageForDate(entry.date)}" aria-pressed="${isSel}" title="${esc(row.rawTags)}" ${careerLockedMin && entry.date < careerLockedMin ? 'disabled' : ''}><span class="mc-mu-day-num">${entry.date.slice(8)} 日${entry.hotfix ? '*' : ''}</span><span class="mc-mu-day-wd">周${wd}</span></button>`;
        }).join('');
        return `<div class="mc-mu-realm-cell">${btnsHtml}</div>`;
      }).join('');
      return `<div class="mc-mu-matrix-row ${isSelectedRow ? 'is-selected-row' : ''}" data-mu-patch="${esc(row.patch)}">
        <div class="mc-mu-patch-cell">
          ${thumbHtml}
          <div class="mc-mu-patch-info">
            <strong class="mc-mu-patch-ver">${esc(row.patch)}</strong>
            <span class="mc-mu-patch-desc" title="${esc(row.rawTags)}">${esc(row.summaryText)}</span>
          </div>
        </div>
        ${realmCellsHtml}
      </div>`;
    }).join('');
    const monthUpdates = `<section class="mc-month-updates" aria-label="本月版本">
      <div class="mc-mu-topbar">
        <div class="mc-mu-topbar-left">
          ${sysSvgIcons.calendar}
          <strong>本月版本</strong>
          <span class="mc-mu-sep" aria-hidden="true">|</span>
          <span class="mc-mu-stats">${patchCount} 个版本 · ${updateCount} 次更新</span>
        </div>
        <div class="mc-mu-topbar-nav">
          <button type="button" class="mc-mu-nav-btn" data-cal-month-nav="prev" ${canPrev ? '' : 'disabled'} title="上个月" aria-label="上个月">‹</button>
          <span class="mc-mu-nav-label">${year} 年 ${month} 月</span>
          <button type="button" class="mc-mu-nav-btn" data-cal-month-nav="next" ${canNext ? '' : 'disabled'} title="下个月" aria-label="下个月">›</button>
        </div>
      </div>
      ${enabledRealms.length
        ? (patchRows.length
          ? `<div class="mc-mu-matrix-scroll">
              <div class="mc-mu-matrix" style="--mc-mu-realm-cols:${enabledRealms.length};">
                ${matrixHeadHtml}
                <div class="mc-mu-matrix-body">${matrixRowsHtml}</div>
              </div>
            </div>`
          : `${matrixHeadHtml}<p class="mc-syscal-empty" data-cal-month-patches-hidden>已选服务器本月没有更新日期（可在上方「显示筛选」中调整）。</p>`)
        : '<p class="mc-syscal-empty" data-cal-month-patches-hidden>已隐藏四服更新日期（可在上方「显示筛选」中重新开启）</p>'}
      <div class="mc-mu-footer">
        <div class="mc-mu-legend">
          <span><i aria-hidden="true">—</i> 本月无该版本更新</span>
          <span><i aria-hidden="true">*</i> 热修</span>
        </div>
        <button type="button" class="mc-mu-goto-day" data-cal-jump-sys-date="${esc(this.selectedDate)}" data-cal-jump-sys-stage="${esc(dateStage.id)}" ${careerLockedMin && this.selectedDate < careerLockedMin ? 'disabled' : ''}>查看 ${selM} 月 ${selD} 日更新 →</button>
      </div>
    </section>`;
    const catShortLabel = {
      JUNGLE_RESOURCE: '野区资源',
      ITEM_RUNE: '装备与符文',
      NEUTRAL_OBJECTIVE: '中立资源',
      TURRET_MECHANIC: '防御塔机制',
    };
    const renderRichMechanicCard = (ev, opts = {}) => {
      const cat = SYSTEM_PATCH_CATEGORIES[ev.category] || { label: ev.category, cls: '' };
      const art = resolvePatchEventArtwork(ev);
      const diff = extractPrimaryDiff(ev.summary);
      const catText = catShortLabel[ev.category] || cat.label || ev.category;
      const catIcon = sysSvgIcons[ev.category] || sysSvgIcons.ITEM_RUNE;
      const diffHtml = diff
        ? `<div class="mc-sys-diff-line">${diff.label ? `<span class="mc-sys-diff-label">${esc(diff.label)}</span>` : ''}<span class="mc-sys-diff-before">${esc(diff.before)}</span><span class="mc-sys-diff-arrow" aria-hidden="true">→</span><strong class="mc-sys-diff-after">${esc(diff.after)}</strong></div>`
        : '';
      const badgeHtml = art.iconUrl
        ? `<div class="mc-sys-rich-icon-badge"><img src="${esc(art.iconUrl)}" alt="${esc(art.iconAlt || ev.title)}" loading="lazy" decoding="async" onerror="this.parentElement.style.display='none'"></div>`
        : '';
      const metaRight = opts.metaText ? `<span class="mc-sys-rich-meta">${esc(opts.metaText)}</span>` : '';
      const innerHtml = `<img class="mc-sys-rich-art" src="${esc(art.backdropUrl)}" alt="" aria-hidden="true" loading="lazy" decoding="async" onerror="this.style.display='none'">
        <div class="mc-sys-rich-scrim" aria-hidden="true"></div>
        ${badgeHtml}
        <div class="mc-sys-rich-body${art.iconUrl ? ' has-icon-badge' : ''}">
          <div class="mc-sys-rich-kicker">
            <span class="mc-sys-rich-cat ${cat.cls}">${catIcon}<span>${esc(catText)}</span></span>
            ${metaRight}
          </div>
          <div class="mc-sys-rich-title">${esc(ev.title)}</div>
          ${diffHtml}
          <p class="mc-sys-rich-summary">${esc(ev.summary)}</p>
          ${ev.impact ? `<div class="mc-sys-rich-impact">${sysSvgIcons.crosshair}<span class="mc-sys-rich-impact-tag">实战影响</span><span class="mc-sys-rich-impact-text">${esc(ev.impact)}</span></div>` : ''}
        </div>`;
      if (opts.asButton) {
        return `<button type="button" class="mc-sh-mech-card mc-sys-rich-card ${cat.cls} ${opts.isActive ? 'is-active' : ''}" data-cal-day="${esc(ev.date)}" data-cal-day-stage="${esc(opts.stageId || '')}" title="${esc(`${ev.summary} ${ev.impact || ''}`)}">${innerHtml}</button>`;
      }
      return `<article class="mc-cal-sys-item mc-sys-rich-card ${cat.cls}" data-cal-change="${esc(ev.id)}">${innerHtml}</article>`;
    };
    const poolById = this.renderedStagePool?.byId || {};
    const selectedChampHtml = (() => {
      if (!selectedChampEvents.length) return '';
      const chipGroups = [];
      for (const ev of selectedChampEvents) {
        const meta = champEventMeta[ev.type] || { icon: '⚡', label: ev.type, cls: '' };
        const key = `${ev.type}|${ev.patch || ''}`;
        let grp = chipGroups.find((g) => g.key === key);
        if (!grp) {
          grp = { key, label: meta.label, cls: meta.cls, patch: ev.patch || '', names: [] };
          chipGroups.push(grp);
        }
        if (ev.nameCn && !grp.names.includes(ev.nameCn)) grp.names.push(ev.nameCn);
      }
      const chipsHtml = chipGroups
        .map((g) => `<span class="mc-cal-compact-chip ${g.cls}">${esc(g.label)} · ${esc(g.names.join(' / '))}${g.patch ? ` ${esc(g.patch)}` : ''}</span>`)
        .join('');
      const champCardsHtml = selectedChampEvents.map((ev) => {
        const meta = champEventMeta[ev.type] || { icon: '⚡', label: ev.type, cls: '' };
        const poolChamp = ev.id ? poolById[ev.id] : null;
        const splashUrl = poolChamp?.splash_url || (ev.id ? `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${ev.id}_0.jpg` : '');
        return `<article class="mc-cal-champ-item mc-sys-rich-card is-champ-rich ${meta.cls}">
          ${splashUrl ? `<img class="mc-sys-rich-art" src="${esc(splashUrl)}" alt="" aria-hidden="true" loading="lazy" decoding="async" onerror="this.style.display='none'">` : ''}
          <div class="mc-sys-rich-scrim" aria-hidden="true"></div>
          <div class="mc-sys-rich-body">
            <div class="mc-sys-rich-kicker">
              <span class="mc-cal-champ-badge ${meta.cls}">${meta.icon} ${esc(meta.label)}</span>
              ${ev.patch ? `<span class="mc-sys-rich-meta">Patch ${esc(ev.patch)}</span>` : ''}
            </div>
            <div class="mc-sys-rich-title">${esc(ev.nameCn)}</div>
            <p class="mc-sys-rich-summary">${esc(ev.note)}</p>
          </div>
        </article>`;
      }).join('');
      return `<details class="mc-cal-champ-card is-compact">
          <summary class="mc-cal-compact-summary mc-sys-summary-bar is-champ-bar">
            <span class="mc-sys-summary-left">
              <span class="mc-sys-summary-ico">${sysSvgIcons.bolt}</span>
              <span class="mc-cal-champ-title">当日英雄版本与赛场变动</span>
              <span class="mc-sys-summary-sep" aria-hidden="true">|</span>
              <span class="mc-sys-summary-date">${selM} 月 ${selD} 日 周${selWeekday} · ${selectedChampEvents.length} 条变动</span>
            </span>
            <span class="mc-sys-summary-right">
              ${chipsHtml}
              <span class="mc-sys-summary-sep" aria-hidden="true">|</span>
              <span class="mc-sys-summary-toggle"><span class="mc-sys-toggle-expand">展开 ⌄</span><span class="mc-sys-toggle-collapse">收起 ⌃</span></span>
            </span>
          </summary>
          <div class="mc-cal-champ-list mc-sys-champ-grid">${champCardsHtml}</div>
        </details>`;
    })();
    // 当天详情始终展示所有服务器的事件，即使上方格子筛选隐藏了某些服务器。
    const realmDayEventMap = new Map();
    for (const realmEvent of selectedRealmEvents) {
      for (const event of realmEvent.events || []) {
        if (!realmDayEventMap.has(event.id)) realmDayEventMap.set(event.id, event);
      }
    }
    const realmDayEvents = [...realmDayEventMap.values()];
    const patchNumber = (value) => {
      const match = /^(\d+)\.(\d+)/.exec(String(value || ''));
      return match ? Number(match[1]) * 100 + Number(match[2]) : 0;
    };
    const newestClientPatch = selectedRealmEvents
      .map((re) => re.patch)
      .sort((a, b) => patchNumber(b) - patchNumber(a))[0] || '';
    const realmSummaryText = selectedRealmEvents
      .map((re) => `${re.realmMeta.label} ${re.patch}${re.hotfix ? ' 热修' : ''}`)
      .join(' / ');
    const realmChipsHtml = selectedRealmEvents
      .map((re) => `<span class="mc-sys-realm-chip ${re.realmMeta.cls}">${sysSvgIcons[re.realm] || sysSvgIcons.KR}<span class="mc-sys-realm-chip-name">${esc(re.realmMeta.label)}</span><strong class="mc-sys-realm-chip-ver">${esc(re.patch)}${re.hotfix ? ' 热修' : ''}</strong></span>`)
      .join('');
    const realmColumnsHtml = selectedRealmEvents.map((re) => {
      const evs = re.events || [];
      const cardsHtml = evs.length
        ? evs.map((ev) => renderRichMechanicCard(ev)).join('')
        : '<p class="mc-sys-empty-col">该次服务器切版未收录中立资源、防御塔、野区或装备符文改动。</p>';
      return `<div class="mc-sys-realm-col ${re.realmMeta.cls}">
        <div class="mc-sys-realm-col-head">
          <span class="mc-sys-realm-col-title">${sysSvgIcons[re.realm] || sysSvgIcons.KR}<b>${esc(re.realmMeta.label)} ${esc(re.patch)}${re.hotfix ? ' 热修' : ''}</b><span class="mc-sr-only">${esc(re.realmMeta.label)} Patch ${esc(re.patch)}</span></span>
          <a class="mc-sys-patch-link" target="_blank" rel="noopener noreferrer" href="https://wiki.leagueoflegends.com/en-us/V${esc(re.patch)}">补丁说明 ↗</a>
        </div>
        <div class="mc-sys-realm-cards">${cardsHtml}</div>
      </div>`;
    }).join('');
    const lockNoticeHtml = newestClientPatch && patchNumber(newestClientPatch) > patchNumber(dayRules.effectivePatch)
      ? `<div class="mc-sys-lock-bar">
          <div class="mc-sys-lock-left">${sysSvgIcons.shield}<b>比赛服 ${esc(dayRules.effectivePatch)}</b><span class="mc-sys-summary-sep" aria-hidden="true">|</span><span>以下改动尚未同步至职业比赛</span></div>
          ${readOnlyPreview ? '' : '<button type="button" class="mc-sys-lock-link" data-cal-goto-meta>英雄梯度与机制 ›</button>'}
        </div>`
      : '';
    const selectedSystemHtml = selectedRealmEvents.length
      ? `<details class="mc-cal-sys-card is-realm-update is-compact">
          <summary class="mc-cal-compact-summary mc-sys-summary-bar">
            <span class="mc-sr-only">当日服务器更新 · ${esc(realmSummaryText)} · ${realmDayEvents.length} 条机制记录</span>
            <span class="mc-sys-summary-left">
              <span class="mc-sys-summary-ico">${sysSvgIcons.server}</span>
              <span class="mc-cal-sys-title">当日服务器更新</span>
              <span class="mc-sys-summary-sep" aria-hidden="true">|</span>
              <span class="mc-sys-summary-date">${selM} 月 ${selD} 日 周${selWeekday} · ${realmDayEvents.length} 条改动</span>
            </span>
            <span class="mc-sys-summary-right">
              ${realmChipsHtml}
              <span class="mc-sys-summary-sep" aria-hidden="true">|</span>
              <span class="mc-sys-summary-toggle"><span class="mc-sys-toggle-expand">展开 ⌄</span><span class="mc-sys-toggle-collapse">收起 ⌃</span></span>
            </span>
          </summary>
          <div class="mc-cal-sys-details-body mc-sys-expanded-body">
            ${lockNoticeHtml}
            <div class="mc-sys-realm-grid${selectedRealmEvents.length === 1 ? ' is-single-realm' : ''}">${realmColumnsHtml}</div>
          </div>
        </details>`
      : '';
    const selectedTransfer = getTransferWindowForDate(this.selectedDate);
    const seasonTransferWindows = TRANSFER_WINDOWS.filter((w) => w.start.startsWith(String(year)));
    const seasonMatches = (this.lplSchedule || [])
      .filter((m) => m.date.startsWith(String(year)))
      .map(resolveMatch);
    const monthPrefix = `${year}-${pad2(month)}-`;
    const monthMatches = seasonMatches.filter((m) => m.date.startsWith(monthPrefix));
    const transferBannerHtml = selectedTransfer
      ? `<div class="mc-transfer-banner is-open"><div><strong>🟢 官方转会期${readOnlyPreview ? '预览' : '开放中'}：${esc(selectedTransfer.label)}</strong><small>${esc(selectedTransfer.start)} 至 ${esc(selectedTransfer.end)}（开放跨队同位置/替补交易）</small></div>${readOnlyPreview ? '' : '<button type="button" class="mc-tool-btn is-pick-ready" data-cal-go-teams>🔄 前往交易</button>'}</div>`
      : '';

    const renderMatchCard = (m, isHero = false) => {
      const mStage = this.timelineStages.find((s) => s.id === m.stageId) || stage;
      const resolveRoster = (tag) => {
        const base = this.worldbookPresets.find((p) => p.team_tag.toLowerCase() === String(tag).toLowerCase() && isPresetAvailable(p, mStage, m.date));
        if (!base) return { line: '', modified: false };
        const eff = resolveEffectiveTeam(base, teamOverrides);
        return {
          line: ROLES.map((r) => eff.players[r]?.ign || r).join(' · '),
          modified: Boolean(teamOverrides?.[base.preset_id]),
        };
      };
      const blueR = resolveRoster(m.blue);
      const redR = resolveRoster(m.red);
      const catTag = m.category === 'WORLDS' ? '🏆 世界赛' : m.category === 'LPL_REGIONAL' ? '🔥 冒泡赛' : m.category === 'MSI' ? '🟣 MSI' : m.category === 'LPL_PO' ? '🟠 季后赛' : '🔵 常规赛';
      const isProtagMatch = isCareerProtagonistMatch(m);
      const blueIsProtag = isCareerProtagonistTeam(m.blue, mStage, m.date);
      const redIsProtag = isCareerProtagonistTeam(m.red, mStage, m.date);
      const settled = resultForMatch(m, matchResults?.[m.id]);
      const locked = Boolean(matchResults?.[m.id]?.locked || isCareerLockedMatch(m, careerMode, settled));
      const canPlay = matchPairKey(m) && !m.pending;
      const canOpen = canPlay && !locked && !settled;
      const isRealHistorical = Boolean(findTeam(m, m.historicalResult?.winner)) && (!m.replacedByDraw || matchPairKey(m) === matchPairKey({ blue: m.origBlue, red: m.origRed }));
      const scores = getPossibleScoresForFormat(m.format);
      const score = seriesStartingScore(m.startingScore, m);
      const lead = score ? ` · ${score[m.blue] || 0}:${score[m.red] || 0} 开局` : '';
      const manualPanel = !readOnlyPreview && canPlay && !settled && !locked && this.manualSkipMatchId === m.id
        ? `<div class="mc-manual-skip-box" data-cal-manual-box="${esc(m.id)}">
            <small>请选择获胜战队与比分：</small>
            <div class="mc-manual-skip-row">
              <select class="mc-select" data-cal-manual-score="${esc(m.id)}">${scores.map((sc) => `<option value="${sc}">${sc}</option>`).join('')}</select>
              <button type="button" class="mc-tool-btn is-blue-win-btn" data-cal-skip-manual-win="${esc(m.id)}" data-cal-skip-winner="${esc(m.blue)}">${esc(m.blue)} 胜</button>
              <button type="button" class="mc-tool-btn is-red-win-btn" data-cal-skip-manual-win="${esc(m.id)}" data-cal-skip-winner="${esc(m.red)}">${esc(m.red)} 胜</button>
            </div>
          </div>`
        : '';
      const hasMenuActions = !readOnlyPreview && !locked && (settled || canPlay || (m.replacedByDraw && !this.derivedDrawKeys?.has(m.overrideKey)));
      const defaultBadgeHtml = !readOnlyPreview && !settled && !locked && isRealHistorical && m.category === 'LPL_REG'
        ? `<span class="mc-syscal-default-badge" title="常规赛对阵锁定，未手动改写时默认按历史胜负计入积分榜">📌 默认胜负：${esc(m.historicalResult.winner)} ${esc(m.historicalResult.score)}</span>`
        : '';
      const menuItemsHtml = settled
        ? `<button type="button" class="mc-tool-btn" data-cal-reset-result="${esc(m.id)}">↺ 重置赛果</button><small class="mc-match-more-note">重新开赛前请先重置赛果。</small>`
        : `${defaultBadgeHtml}${canPlay && isRealHistorical ? `<button type="button" class="mc-tool-btn" data-cal-skip-hist="${esc(m.id)}">⏭ 确认历史（${esc(m.historicalResult.winner)} ${esc(m.historicalResult.score)}）</button>` : ''}${canPlay ? `<button type="button" class="mc-tool-btn" data-cal-skip-manual-toggle="${esc(m.id)}">✍️ 自定义胜负</button>` : ''}`;
      const resetOverrideBtn = !readOnlyPreview && m.replacedByDraw && !locked && !this.derivedDrawKeys?.has(m.overrideKey)
        ? `<button type="button" class="mc-tool-btn mc-syscal-reset-btn" data-cal-reset-override="${esc(m.overrideKey)}">↩ 恢复历史对阵</button>`
        : '';
      const moreMenu = hasMenuActions
        ? `<details class="mc-match-more-menu">
            <summary class="mc-match-more-btn" aria-label="更多操作" title="更多操作">···</summary>
            <div class="mc-match-more-pop">${menuItemsHtml}${resetOverrideBtn}</div>
          </details>`
        : '';
      const cardTag = readOnlyPreview ? 'article' : 'button';
      const controls = readOnlyPreview ? '' : `type="button" data-cal-open-match="${esc(m.id)}" ${canOpen ? '' : 'disabled'}`;
      const settledLabelHtml = settled
        ? `${settled.locked ? '🔒 历史锁定' : '✅ 已结算'}：<b>${esc(settled.winner)}</b> 胜${settled.score ? ` (${esc(settled.score)})` : ''}`
        : '';
      const diamondVs = `<span class="mc-hero-vs-emblem" aria-hidden="true"><svg width="58" height="58" viewBox="0 0 58 58" fill="none"><rect x="29" y="3" width="36.8" height="36.8" transform="rotate(45 29 3)" stroke="rgba(228,194,122,0.58)" stroke-width="1"/><rect x="29" y="9" width="28.3" height="28.3" transform="rotate(45 29 9)" stroke="rgba(228,194,122,0.28)" stroke-width="0.9"/><line x1="29" y1="0" x2="29" y2="58" stroke="rgba(228,194,122,0.16)" stroke-width="0.8"/><line x1="0" y1="29" x2="58" y2="29" stroke="rgba(228,194,122,0.16)" stroke-width="0.8"/></svg><b>VS</b></span>`;
      const drawBadgeHtml = m.replacedByDraw && !m.pending ? ` <em class="mc-syscal-badge-draw" title="原历史对阵：${esc(m.origBlue)} vs ${esc(m.origRed)}">🎲 抽签已替换</em>` : '';
      const protagBadgeHtml = isProtagMatch ? ' <em class="mc-syscal-career-star-badge">★ 主角出战</em>' : '';
      const srRosterHtml = blueR.line || redR.line
        ? `<span class="mc-sr-only"><span data-roster-side="BLUE">${esc(blueR.line)}</span><span data-roster-side="RED">${esc(redR.line)}</span></span>`
        : '';
      const srCatHtml = `<span class="mc-sr-only">${catTag} · </span>`;
      if (isHero) {
        const heroCls = readOnlyPreview ? 'mc-syscal-match-card is-preview' : 'mc-syscal-match-card mc-hero-match-card';
        return `<div class="mc-syscal-card-wrap mc-hero-match-wrap">
          <${cardTag} class="${heroCls}" ${controls}>
            <span class="mc-hero-watermark-layer" aria-hidden="true">
              ${m.blue ? `<span class="mc-hero-wm is-blue">${renderTeamLogo(m.blue, { date: m.date || this.selectedDate, size: 180 })}</span>` : ''}
              ${m.red ? `<span class="mc-hero-wm is-red">${renderTeamLogo(m.red, { date: m.date || this.selectedDate, size: 180 })}</span>` : ''}
            </span>
            <div class="mc-hero-match-meta"><span>${srCatHtml}${esc(m.time || '')} · ${esc(m.round || '')} · ${esc(m.format || '')}${esc(lead)}${protagBadgeHtml}${drawBadgeHtml}</span></div>
            <div class="mc-hero-match-vs">
              <div class="mc-match-team is-blue" data-match-side="BLUE">
                ${m.blue ? renderTeamLogo(m.blue, { date: m.date || this.selectedDate, size: 64 }) : ''}
                <span class="mc-hero-team-tag">${blueIsProtag ? '<span class="mc-career-star-inline">★</span> ' : ''}<strong>${esc(m.blue || '待定')}</strong>${blueR.modified ? ' <em class="mc-team-mod-tag">🔄已调阵</em>' : ''}</span>
              </div>
              ${diamondVs}
              <div class="mc-match-team is-red" data-match-side="RED">
                <span class="mc-hero-team-tag">${redR.modified ? '<em class="mc-team-mod-tag">🔄已调阵</em> ' : ''}<strong>${esc(m.red || '待定')}</strong>${redIsProtag ? ' <span class="mc-career-star-inline">★</span>' : ''}</span>
                ${m.red ? renderTeamLogo(m.red, { date: m.date || this.selectedDate, size: 64 }) : ''}
              </div>
            </div>
            ${srRosterHtml}
            ${settled ? `<span class="mc-hero-settled-pill">${settledLabelHtml}</span>` : !readOnlyPreview && canOpen ? `<span class="mc-syscal-match-cta mc-hero-cta">查看首发 →</span>` : readOnlyPreview ? `<span class="mc-hero-preview-pill">只读预览</span>` : ''}
          </${cardTag}>
          ${moreMenu}
          ${manualPanel}
        </div>`;
      }
      const rowCls = readOnlyPreview ? 'mc-syscal-match-card is-preview' : 'mc-syscal-match-card mc-match-row-card';
      return `<div class="mc-syscal-card-wrap mc-match-row-wrap${settled ? ' is-settled' : ''}">
        <${cardTag} class="${rowCls}" ${controls}>
          <span class="mc-row-time">${srCatHtml}${esc(m.time || '')}</span>
          <span class="mc-row-round">${esc(m.round || '')}${protagBadgeHtml}${drawBadgeHtml}</span>
          <span class="mc-row-vs">
            <span class="mc-match-team is-blue" data-match-side="BLUE"><strong>${esc(m.blue || '待定')}</strong>${blueR.modified ? '<em class="mc-team-mod-tag">🔄已调阵</em>' : ''}${m.blue ? renderTeamLogo(m.blue, { date: m.date || this.selectedDate, size: 26 }) : ''}</span>
            <em class="mc-row-vs-sep">vs</em>
            <span class="mc-match-team is-red" data-match-side="RED">${m.red ? renderTeamLogo(m.red, { date: m.date || this.selectedDate, size: 26 }) : ''}${redR.modified ? '<em class="mc-team-mod-tag">🔄已调阵</em>' : ''}<strong>${esc(m.red || '待定')}</strong></span>
          </span>
          <span class="mc-row-format">${esc(m.format || '')}</span>
          ${srRosterHtml}
          ${!readOnlyPreview && canOpen ? `<span class="mc-syscal-match-cta mc-row-cta" aria-hidden="true">›</span>` : settled ? `<span class="mc-row-settled">${settledLabelHtml}</span>` : '<span class="mc-row-cta-empty"></span>'}
        </${cardTag}>
        ${moreMenu}
        ${manualPanel}
      </div>`;
    };

    const seasonBtns = seasons.map((season) => `<button type="button" class="mc-cal-pill ${season === dateStage.season ? 'is-active' : ''}" data-cal-stage="${esc(this.timelineStages.find((item) => item.season === season && item.id.endsWith(phase))?.id)}" aria-pressed="${season === dateStage.season}">${esc(season)}</button>`).join('');
    const phaseBtns = this.timelineStages.filter((item) => item.season === dateStage.season).map((item) => `<button type="button" class="mc-syscal-chip ${item.id === dateStage.id ? 'is-active' : ''}" data-cal-stage="${esc(item.id)}" aria-pressed="${item.id === dateStage.id}">${esc(phaseLabels[item.id.slice(3)] || item.stage_name)}</button>`).join('');

    const importantMatches = seasonMatches.filter((m) => ['LPL_PO', 'MSI', 'LPL_REGIONAL', 'WORLDS'].includes(m.category));
    const displayMatches = importantMatches.length ? importantMatches : seasonMatches;
    const careerMatches = careerMode?.enabled ? seasonMatches.filter((m) => isCareerProtagonistMatch(m)) : [];
    const matchCategoryGroups = [
      { key: 'WORLDS', label: '🏆 全球总决赛 (WORLDS)', cls: 'is-cat-worlds', items: displayMatches.filter((m) => m.category === 'WORLDS') },
      { key: 'MSI', label: '🟣 MSI 季中冠军赛', cls: 'is-cat-msi', items: displayMatches.filter((m) => m.category === 'MSI') },
      { key: 'LPL_REGIONAL', label: '🔥 LPL 世界赛冒泡赛', cls: 'is-cat-regional', items: displayMatches.filter((m) => m.category === 'LPL_REGIONAL') },
      { key: 'LPL_PO', label: '🟠 LPL 季后赛', cls: 'is-cat-po', items: displayMatches.filter((m) => m.category === 'LPL_PO') },
      { key: 'LPL_REG', label: '🔵 常规赛赛程', cls: 'is-cat-reg', items: importantMatches.length ? [] : seasonMatches },
    ].filter((g) => g.items.length > 0);
    const renderMatchChip = (m, cls = '') => {
      const star = isCareerProtagonistMatch(m) ? '<span class="mc-career-star-inline" title="主角战队比赛">★</span> ' : '';
      const starCls = isCareerProtagonistMatch(m) ? 'is-career-star' : '';
      return `<button type="button" class="mc-syscal-chip ${cls} ${starCls} ${m.date === this.selectedDate ? 'is-active' : ''}" data-cal-day="${esc(m.date)}" data-cal-day-stage="${esc(m.stageId)}" title="${esc(`${m.date} ${m.round}`)}">${star}${esc(m.date)} ${esc(m.blue)} vs ${esc(m.red)}</button>`;
    };
    const releaseEvents = seasonChampEvents.filter((ev) => ev.type === 'NEW_RELEASE' || ev.type === 'PRO_UNLOCK');
    const reworkEvents = seasonChampEvents.filter((ev) => ev.type === 'REWORK' || ev.type === 'FORM_SHIFT');
    const disabledEvents = seasonChampEvents.filter((ev) => ev.type === 'EVENT_DISABLED');
    const normalizedHighlight = ['neutral', 'turret', 'jungle', 'item_rune'].includes(this.highlightTab)
      ? 'mechanics'
      : this.highlightTab;
    const validHighlightIds = ['matches', 'releases', 'reworks', 'disabled', 'mechanics'];
    const activeHighlight = validHighlightIds.includes(normalizedHighlight) ? normalizedHighlight : 'matches';
    const highlightTabs = [
      ['matches', `🏆 重要比赛 (${displayMatches.length})`],
      ['releases', `🆕 英雄上线与解禁 (${releaseEvents.length})`],
      ['reworks', `🔧 重做与技能机制 (${reworkEvents.length})`],
      ['disabled', `🚫 比赛禁用英雄 (${disabledEvents.length})`],
      ['mechanics', `🗺️ 峡谷机制与装备符文 (${seasonSystemEvents.length})`],
    ];
    const shSvgIcons = {
      matches: '<svg class="mc-sh-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
      releases: '<svg class="mc-sh-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>',
      reworks: '<svg class="mc-sh-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
      disabled: '<svg class="mc-sh-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>',
      mechanics: '<svg class="mc-sh-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>',
      flame: '<svg class="mc-sh-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
      shield: '<svg class="mc-sh-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    };
    const renderMechanicCard = (ev) => renderRichMechanicCard(ev, {
      asButton: true,
      stageId: champStageForDate(ev.date),
      isActive: ev.date === this.selectedDate,
      metaText: `Patch ${ev.patch} · ${ev.date}`,
    });

    const pinIcon = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';
    const emptyEventState = (() => {
      if (!nextMatch) {
        return `<div class="mc-cal-empty-card">
          <div class="mc-cal-empty-icon">📅</div>
          <strong>${selM}月${selD}日 ${selectedChampEvents.length || hasSelectedMechanicEvents ? '无焦点正赛（见上方版本与峡谷机制改动节点）' : '暂无后续焦点正赛'}</strong>
          <p>${readOnlyPreview ? '这里只显示所选日期的行程，生涯进度未改变。' : selectedTransfer ? '当日正处于官方转会窗口，可前往战队板块执行跨队交易。' : '点击左侧带圆点标记的日期查看当日赛程或版本机制改动。'}</p>
        </div>`;
      }
      const city = resolveCityThemeForMatch(nextMatch.venue, nextMatch.stageId);
      const diffDays = utcDayNum(nextMatch.date) - utcDayNum(this.selectedDate);
      const countdownText = diffDays === 1 ? '明天' : `${Math.max(1, diffDays || 1)} 天后`;
      const [nY, nM, nD] = String(nextMatch.date || '').split('-').map(Number);
      const nWeekday = WEEKDAYS_CN[new Date(Date.UTC(nY, nM - 1, nD)).getUTCDay() === 0 ? 6 : new Date(Date.UTC(nY, nM - 1, nD)).getUTCDay() - 1] || '';
      const ctaLabel = `查看${/揭幕/.test(nextMatch.round || '') ? '揭幕日' : '比赛日'}赛程 →`;
      const groupPrefix = nextMatch.group ? `${nextMatch.group} 组 · ` : '';
      const recentRowsHtml = recentFocusMatches.map((m) => {
        const [rY, rM, rD] = String(m.date || '').split('-').map(Number);
        const rWdIdx = new Date(Date.UTC(rY, rM - 1, rD)).getUTCDay();
        const rWeekday = WEEKDAYS_CN[rWdIdx === 0 ? 6 : rWdIdx - 1] || '';
        return `<button type="button" class="mc-recent-row" data-cal-day="${esc(m.date)}" data-cal-day-stage="${esc(m.stageId)}">
          <span class="mc-recent-date"><b>${rM}月${rD}日</b><em>周${rWeekday}</em></span>
          <span class="mc-recent-time">${esc(m.time || '')}</span>
          <span class="mc-recent-round">${esc(m.round || '')}</span>
          <span class="mc-recent-vs">
            <span class="mc-recent-team is-blue"><strong>${esc(m.blue || '待定')}</strong>${m.blue ? renderTeamLogo(m.blue, { date: m.date, size: 24 }) : ''}</span>
            <em class="mc-recent-vs-sep">vs</em>
            <span class="mc-recent-team is-red">${m.red ? renderTeamLogo(m.red, { date: m.date, size: 24 }) : ''}<strong>${esc(m.red || '待定')}</strong></span>
          </span>
          <span class="mc-recent-format">${esc(m.format || '')}</span>
          <span class="mc-recent-arrow" aria-hidden="true">›</span>
        </button>`;
      }).join('');
      return `<section class="mc-rest-hero-card" aria-label="下一场比赛预告">
        <img class="mc-rest-hero-bg" src="${esc(city.imageUrl)}" alt="" aria-hidden="true">
        <div class="mc-rest-hero-scrim" aria-hidden="true"></div>
        <div class="mc-rest-hero-content">
          <div class="mc-rest-hero-badge"><span class="mc-rest-diamond" aria-hidden="true">◆</span> ${esc(countdownText)} · ${esc(nextMatch.round || '')}</div>
          <div class="mc-rest-hero-vs">
            <span class="mc-rest-team is-blue">${nextMatch.blue ? renderTeamLogo(nextMatch.blue, { date: nextMatch.date, size: 48 }) : ''}<strong>${esc(nextMatch.blue || '待定')}</strong></span>
            <span class="mc-hero-vs-emblem" aria-hidden="true"><svg width="58" height="58" viewBox="0 0 58 58" fill="none"><rect x="29" y="3" width="36.8" height="36.8" transform="rotate(45 29 3)" stroke="rgba(228,194,122,0.58)" stroke-width="1"/><rect x="29" y="9" width="28.3" height="28.3" transform="rotate(45 29 9)" stroke="rgba(228,194,122,0.28)" stroke-width="0.9"/><line x1="29" y1="0" x2="29" y2="58" stroke="rgba(228,194,122,0.16)" stroke-width="0.8"/><line x1="0" y1="29" x2="58" y2="29" stroke="rgba(228,194,122,0.16)" stroke-width="0.8"/></svg><b>VS</b></span>
            <span class="mc-rest-team is-red"><strong>${esc(nextMatch.red || '待定')}</strong>${nextMatch.red ? renderTeamLogo(nextMatch.red, { date: nextMatch.date, size: 48 }) : ''}</span>
          </div>
          <div class="mc-rest-hero-info"><b>${nM}月${nD}日</b> 周${nWeekday} <b>${esc(nextMatch.time || '')}</b> <span class="mc-rest-sep">|</span> ${esc(groupPrefix)}${esc(nextMatch.format || '')}</div>
          <button type="button" class="mc-rest-cta" data-cal-day="${esc(nextMatch.date)}" data-cal-day-stage="${esc(nextMatch.stageId)}">${ctaLabel}</button>
        </div>
        <div class="mc-rest-hero-venue">${pinIcon}<span>${esc(nextMatch.venue || city.name)}</span></div>
      </section>
      ${recentRowsHtml ? `<section class="mc-recent-focus-section" aria-label="近期焦点">
        <div class="mc-recent-focus-head">
          <strong>近期焦点</strong>
          <button type="button" class="mc-recent-all-btn" data-cal-open-more-matches>全部赛程 ›</button>
        </div>
        <div class="mc-recent-focus-list">${recentRowsHtml}</div>
      </section>` : ''}`;
    })();

    const blocker = careerView?.check?.blockingMatch;
    const careerControls = careerView ? `<div class="mc-career-date-controls">
      <div>生涯进度：<strong>${esc(syncedDate)}</strong>${readOnlyPreview ? ` <span>｜预览：${esc(displayDate)} · 只读</span>` : ''}</div>
      <div class="mc-career-date-actions">
        <button type="button" class="mc-tool-btn is-pick-ready" data-cal-career-jump aria-describedby="mc-career-date-status" ${readOnlyPreview && careerView.check?.ok ? '' : 'disabled'}>跳转到这天</button>
        ${readOnlyPreview ? '<button type="button" class="mc-tool-btn" data-cal-career-today>查看当前生涯日</button>' : ''}
        ${blocker && blocker.date !== syncedDate ? `<button type="button" class="mc-tool-btn" data-cal-day="${esc(blocker.date)}" data-cal-day-stage="${esc(blocker.stageId || dateStage.id)}">查看挡住进度的比赛日</button>` : ''}
      </div>
      <small id="mc-career-date-status" role="status">${esc(careerView.check?.message || (readOnlyPreview ? '点击「跳转到这天」才会推进生涯。' : '点击其他日期只会预览，不会推进生涯。'))}</small>
    </div>` : '';

    const enabledFilterCount = CALENDAR_DISPLAY_FILTER_ITEMS.filter((item) => filters[item.key]).length;
    const isPresetAll = sameDisplayFilters(filters, CALENDAR_FILTER_PRESETS.all);
    const isPresetMinimal = sameDisplayFilters(filters, CALENDAR_FILTER_PRESETS.minimal);
    const isPresetPatches = sameDisplayFilters(filters, CALENDAR_FILTER_PRESETS.patches);
    const filterSvgIcons = {
      sliders: '<svg class="mc-filter-sliders-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/></svg>',
      check: '<svg class="mc-filter-check-ico" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
      matches: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><line x1="19" y1="21" x2="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" y1="14" x2="9" y2="18"/><line x1="7" y1="17" x2="4" y2="20"/><line x1="3" y1="19" x2="5" y2="21"/></svg>',
      champion: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
      system: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>',
      transfer: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
      realmPBE: sysSvgIcons.PBE,
      realmTR: sysSvgIcons.TR,
      realmCN: sysSvgIcons.CN,
      realmKR: sysSvgIcons.KR,
      hotfix: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    };
    const renderFilterChips = (group) => CALENDAR_DISPLAY_FILTER_ITEMS
      .filter((item) => item.group === group)
      .map((item) => {
        const on = Boolean(filters[item.key]);
        return `<button type="button" class="mc-cal-filter-chip is-fk-${item.key} ${on ? 'is-on' : 'is-off'}" data-filter-kind="${item.key}" data-cal-filter-key="${item.key}" aria-pressed="${on}"><span class="mc-filter-left"><span class="mc-filter-ico" aria-hidden="true">${filterSvgIcons[item.key] || ''}</span><span class="mc-filter-label">${esc(item.label)}</span></span><span class="mc-filter-check" aria-hidden="true">${on ? filterSvgIcons.check : ''}</span></button>`;
      }).join('');
    const filterBarHtml = `<div class="mc-syscal-filter-bar" aria-label="日历显示筛选">
      <div class="mc-syscal-filter-top">
        <button type="button" class="mc-syscal-filter-toggle ${this.filterPanelOpen ? 'is-open' : ''}" data-cal-filter-toggle aria-expanded="${this.filterPanelOpen}">🎛️ 显示筛选 (${enabledFilterCount}/${CALENDAR_DISPLAY_FILTER_ITEMS.length})</button>
        <div class="mc-syscal-filter-presets" role="group" aria-label="快捷显示预设">
          <button type="button" class="mc-cal-filter-preset ${isPresetAll ? 'is-active' : ''}" data-cal-filter-preset="all" aria-pressed="${isPresetAll}">全部显示</button>
          <button type="button" class="mc-cal-filter-preset ${isPresetMinimal ? 'is-active' : ''}" data-cal-filter-preset="minimal" aria-pressed="${isPresetMinimal}">极简赛程</button>
          <button type="button" class="mc-cal-filter-preset ${isPresetPatches ? 'is-active' : ''}" data-cal-filter-preset="patches" aria-pressed="${isPresetPatches}">只看版本</button>
        </div>
      </div>
      <div class="mc-syscal-filter-panel" data-cal-filter-panel ${this.filterPanelOpen ? '' : 'hidden'}>
        <div class="mc-syscal-filter-group">
          <span class="mc-syscal-filter-group-label">赛事与节点</span>
          <div class="mc-syscal-filter-chips">${renderFilterChips('events')}</div>
        </div>
        <div class="mc-syscal-filter-group">
          <span class="mc-syscal-filter-group-label">版本更新日期</span>
          <div class="mc-syscal-filter-chips">${renderFilterChips('patches')}</div>
        </div>
        <div class="mc-syscal-filter-hint">隐藏格子角标不影响点击日期在右侧查看完整事件。</div>
      </div>
    </div>`;

    const drawNavLabel = phase.endsWith('_REG') ? '常规赛与对阵' : phase.endsWith('_PO') ? '季后赛与冒泡' : phase === 'MSI' ? 'MSI 对阵' : '世界赛抽签';
    const selDateObj = new Date(selY, selM - 1, selD);
    const selDayOffset = (selDateObj.getDay() + 6) % 7;
    const weekStart = new Date(selY, selM - 1, selD - selDayOffset);
    const weekStripHtml = `<div class="mc-syscal-weekstrip" aria-label="本周赛程">${Array.from({ length: 7 }, (_, i) => {
      const wd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i);
      const wy = wd.getFullYear();
      const wm = wd.getMonth() + 1;
      const wday = wd.getDate();
      const wkey = dateKey(wy, wm, wday);
      const wMatches = matchesByDate.get(wkey) || [];
      const wStageId = wMatches[0]?.stageId || `${yearSeason(wy)}_${phaseForMonth(wm)}`;
      const isWSel = wkey === this.selectedDate;
      return `<button type="button" class="mc-weekstrip-day ${isWSel ? 'is-selected' : ''} ${wMatches.length ? 'is-has-match' : ''}" data-cal-day="${wkey}" data-cal-day-stage="${esc(wStageId)}" aria-pressed="${isWSel}"><span class="mc-weekstrip-lbl">${WEEKDAYS_CN[i]}</span><b class="mc-weekstrip-num">${wday}</b>${wMatches.length ? '<i class="mc-weekstrip-dot"></i>' : ''}</button>`;
    }).join('')}</div>`;
    const trophyIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>';
    const pendingMatches = selectedMatches.filter((m) => !resultForMatch(m, matchResults?.[m.id]));
    const settledMatches = selectedMatches.filter((m) => Boolean(resultForMatch(m, matchResults?.[m.id])));
    const heroMatch = pendingMatches[0] || settledMatches[settledMatches.length - 1] || null;
    const restMatches = heroMatch
      ? (pendingMatches.length
        ? [...pendingMatches.slice(1), ...settledMatches]
        : settledMatches.slice(0, -1))
      : [];
    const venueLabel = heroMatch?.venue || selectedMatches[0]?.venue || '';
    const patchSummaryText = dayRules.isTournamentLocked
      ? `比赛服 大赛锁定 ${esc(dayRules.effectivePatch)} ›`
      : `比赛服 ${esc(dayRules.effectivePatch)} · 当期版本 ›`;
    const disabledPreview = readOnlyPreview ? ' disabled title="请先返回当前生涯日或跳转到预览日"' : '';
    const sidebarResourcesNav = `<nav class="mc-sidebar-resources" aria-label="赛事资料">
      <div class="mc-sidebar-resources-title">赛事资料</div>
      <button type="button" class="mc-sidebar-res-btn" data-cal-subtab="points"${disabledPreview}><span>赛事积分榜</span><span class="mc-res-arrow">›</span></button>
      <button type="button" class="mc-sidebar-res-btn" data-cal-subtab="meta"${disabledPreview}><span>英雄梯度与版本</span><span class="mc-res-arrow">›</span></button>
      <button type="button" class="mc-sidebar-res-btn" data-cal-subtab="draw"${disabledPreview}><span>${esc(drawNavLabel)}</span><span class="mc-res-arrow">›</span></button>
    </nav>`;

    // 第二页：赛季总览与重要比赛（按设计稿重构）
    const catMetaMap = {
      WORLDS: { label: '全球总决赛', shortLabel: '全球总决赛', en: `WORLDS ${year}`, icon: shSvgIcons.matches, cls: 'is-cat-worlds' },
      MSI: { label: 'MSI 季中冠军赛', shortLabel: 'MSI', en: `MSI ${year}`, icon: shSvgIcons.shield, cls: 'is-cat-msi' },
      LPL_REGIONAL: { label: 'LPL 世界赛冒泡赛', shortLabel: '冒泡赛', en: `REGIONAL ${year}`, icon: shSvgIcons.flame, cls: 'is-cat-regional' },
      LPL_PO: { label: 'LPL 季后赛', shortLabel: '季后赛', en: `LPL PLAYOFFS ${year}`, icon: shSvgIcons.shield, cls: 'is-cat-po' },
      LPL_REG: { label: '常规赛赛程', shortLabel: '常规赛', en: `LPL ${year}`, icon: shSvgIcons.shield, cls: 'is-cat-reg' },
    };
    const fmtShortMD = (dStr) => {
      const parts = String(dStr || '').split('-');
      return parts.length === 3 ? `${parts[1]}.${parts[2]}` : dStr;
    };
    const seasonStagesForJump = this.timelineStages.filter((item) => item.season === dateStage.season);
    this._seasonHubCtx = {
      year,
      dateStage,
      matchCategoryGroups,
      catMetaMap,
      seasonStagesForJump,
      seasonTransferWindows,
      careerMatches,
      careerMode,
      isCareerProtagonistMatch,
      pinIcon,
      fmtShortMD,
    };
    const shView = this.computeSeasonHubView(this._seasonHubCtx);
    const { activeSeasonCat, catMeta, roundDates, activeSeasonDate, activeSeasonStageId } = shView;

    const seasonHubHtml = `<div class="mc-season-hub">
      <div class="mc-sh-topbar">
        <details class="mc-sh-season-dd">
          <summary>${year} 赛季 ▾</summary>
          <div class="mc-sh-season-dd-pop">
            <div class="mc-syscal-season-bar">${seasonBtns}</div>
          </div>
        </details>
        <div class="mc-sh-tabs" role="tablist" aria-label="重要比赛与版本机制标注标签页">
          ${highlightTabs.map(([id, rawLabel]) => {
            const m = String(rawLabel).match(/^(.+?)\s*\((\d+)\)$/);
            const cleanLbl = (m ? m[1] : String(rawLabel)).replace(/[^\u4e00-\u9fa5A-Za-z0-9·\s-]+/g, '').trim();
            const cnt = m ? m[2] : '';
            return `<button type="button" role="tab" class="mc-sh-tab ${activeHighlight === id ? 'is-active' : ''}" data-cal-highlight-tab="${id}" aria-selected="${activeHighlight === id}">${shSvgIcons[id] || ''}<span>${esc(cleanLbl)}</span>${cnt ? `<span class="mc-sh-tab-count">${cnt}</span>` : ''}</button>`;
          }).join('')}
        </div>
        <button type="button" class="mc-page-back-btn" data-cal-scroll-page="1">↑ 返回日历</button>
      </div>

      <div class="mc-sh-panel" data-cal-highlight-panel="matches" ${activeHighlight === 'matches' ? '' : 'hidden'}>
        <div class="mc-sh-matches-layout">
          <aside class="mc-sh-sidebar" aria-label="赛事分类与赛段跳转">
            <div class="mc-sh-side-block">
              <div class="mc-sh-side-title">赛事分类</div>
              ${matchCategoryGroups.map((g) => {
                const gm = catMetaMap[g.key] || catMetaMap.LPL_REG;
                const isAct = g.key === activeSeasonCat;
                return `<button type="button" class="mc-sh-cat-btn ${gm.cls} ${isAct ? 'is-active' : ''}" data-cal-season-cat="${esc(g.key)}"><span class="mc-sh-cat-label">${gm.icon}<span>${esc(gm.label)}</span></span><span class="mc-sh-cat-count">${g.items.length}</span></button>`;
              }).join('')}
            </div>
            <div class="mc-sh-side-block">
              <div class="mc-sh-side-title">赛段跳转</div>
              ${seasonStagesForJump.map((item) => `<button type="button" class="mc-sh-stage-btn ${item.id === dateStage.id ? 'is-active' : ''}" data-cal-stage="${esc(item.id)}"><span style="display:inline-flex;align-items:center;gap:7px;"><i class="mc-sh-stage-dot"></i>${esc(item.stage_name.replace(/^\d+\s*/, ''))}</span><span>›</span></button>`).join('')}
            </div>
            ${seasonTransferWindows.length ? `<div class="mc-sh-side-block">
              <div class="mc-sh-side-title">官方转会窗</div>
              ${seasonTransferWindows.map((w) => `<button type="button" class="mc-sh-transfer-btn" data-cal-day="${esc(w.start)}" data-cal-day-stage="${esc(w.stageId)}"><span>${esc(w.label.replace(/（.*）/, '').replace(/^\d+\s*年?\s*/, ''))} ${esc(fmtShortMD(w.start))} — ${esc(fmtShortMD(w.end))}</span><span>›</span></button>`).join('')}
            </div>` : ''}
          </aside>

          <div class="mc-sh-main">
            <div class="mc-sh-mobile-cats" aria-label="赛事分类">
              ${matchCategoryGroups.map((g) => {
                const gm = catMetaMap[g.key] || catMetaMap.LPL_REG;
                const isAct = g.key === activeSeasonCat;
                const shortLabel = gm.shortLabel || gm.label;
                return `<button type="button" class="mc-sh-mcat-btn ${gm.cls} ${isAct ? 'is-active' : ''}" data-cal-season-cat="${esc(g.key)}">${gm.icon}<span>${esc(shortLabel)}</span><span class="mc-sh-mcat-cnt">${g.items.length}</span></button>`;
              }).join('')}
            </div>

            <div class="mc-sh-hero ${catMeta.cls}">
              ${this.renderSeasonHeroInner(shView)}
            </div>

            <div class="mc-sh-round-bar">
              <div class="mc-sh-rounds">
                ${this.renderSeasonRoundsInner(shView)}
              </div>
              <input type="search" class="mc-sh-search-input" data-cal-season-search placeholder="搜索战队" aria-label="搜索战队" value="${esc(this.seasonTeamSearch)}">
            </div>

            <div class="mc-sh-date-strip" role="listbox" aria-label="比赛日选择"${roundDates.length ? '' : ' hidden'}>
              ${this.renderSeasonDateStripInner(shView)}
            </div>

            <div class="mc-sh-day-head">
              ${this.renderSeasonDayHeadInner(shView)}
            </div>

            ${careerMatches.length ? `<div class="mc-sh-career-strip"><strong>★ 主角战队赛程</strong>（${esc(careerMode.protagonistIgn || '')}${careerMode.teamTag ? ` · ${esc(careerMode.teamTag)}` : ''}，${careerMatches.length} 场）</div>` : ''}
            <div class="mc-sh-match-list">
              ${this.renderSeasonMatchListInner(shView)}
            </div>
          </div>
        </div>
      </div>

      <div class="mc-sh-panel" data-cal-highlight-panel="releases" ${activeHighlight === 'releases' ? '' : 'hidden'}>
        ${this.renderChampionReleasesPanel(releaseEvents, year, champStageForDate, fmtShortMD)}
      </div>
      <div class="mc-sh-panel" data-cal-highlight-panel="reworks" ${activeHighlight === 'reworks' ? '' : 'hidden'}>
        ${this.renderChampionReworksPanel(reworkEvents, year, champStageForDate, fmtShortMD)}
      </div>
      <div class="mc-sh-panel" data-cal-highlight-panel="disabled" ${activeHighlight === 'disabled' ? '' : 'hidden'}>
        ${this.renderChampionDisabledPanel(disabledEvents, year, champStageForDate, fmtShortMD)}
      </div>
      <div class="mc-sh-panel" data-cal-highlight-panel="mechanics" ${activeHighlight === 'mechanics' ? '' : 'hidden'}>
        <div class="mc-sh-month-updates-wrap">${monthUpdates}</div>
        <div class="mc-sh-mech-timeline">${seasonSystemEvents.length ? seasonSystemEvents.map(renderMechanicCard).join('') : `<p class="mc-syscal-empty">${year} 年暂无峡谷机制与装备符文重大改版节点（详见「英雄梯度与版本机制」子页）</p>`}</div>
      </div>

      <div class="mc-sh-mobile-bar">
        <button type="button" class="mc-sh-mobile-bar-btn" data-cal-mobile-drawer="stages">赛段跳转</button>
        <button type="button" class="mc-sh-mobile-bar-btn" data-cal-mobile-drawer="transfers">转会窗</button>
        <button type="button" class="mc-sh-mobile-bar-cta" data-cal-day="${esc(activeSeasonDate)}" data-cal-day-stage="${esc(activeSeasonStageId)}">查看比赛日 →</button>
      </div>
      <div class="mc-sh-mobile-drawer-host" data-cal-mobile-drawer-host>${this.renderSeasonMobileDrawerHtml(this._seasonHubCtx)}</div>
    </div>`;

    const mobileCalSvgIcon = '<svg class="mc-mobile-cal-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>';
    const mobileCalBarHtml = `<div class="mc-mobile-cal-bar" aria-label="完整日历与筛选入口">
      <button type="button" class="mc-mobile-cal-btn" data-cal-mobile-cal-toggle aria-expanded="${this.mobileCalOpen}">${mobileCalSvgIcon}<span>${year} 年 ${month} 月</span><span class="mc-mobile-cal-caret" aria-hidden="true">▾</span></button>
      <button type="button" class="mc-mobile-cal-filter-btn" data-cal-mobile-cal-open-filter>${filterSvgIcons.sliders}<span>筛选 ${enabledFilterCount}/${CALENDAR_DISPLAY_FILTER_ITEMS.length}</span></button>
    </div>`;

    return `<div class="mc-cal-feed" data-cal-feed>
      <section class="mc-cal-page mc-cal-page-1" data-cal-page="1" aria-label="赛程日历主屏">
        <div class="mc-cal-split${this.mobileCalOpen ? ' is-mobile-cal-open' : ''}">
      <div class="mc-mobile-cal-backdrop" data-cal-mobile-cal-close aria-hidden="true"></div>
      <div class="mc-syscal">
        <div class="mc-mobile-cal-head">
          <span class="mc-mobile-cal-title">完整日历</span>
          <button type="button" class="mc-mobile-cal-close" data-cal-mobile-cal-close aria-label="关闭完整日历">✕</button>
        </div>
        <div class="mc-syscal-top">
          <div class="mc-syscal-month-wrap">
            <div class="mc-syscal-month-title">${year} 年 ${month} 月</div>
          </div>
          <div class="mc-syscal-nav-btns">
            <button type="button" class="mc-syscal-icon-btn" data-cal-month-nav="prev" ${canPrev ? '' : 'disabled'} title="上个月" aria-label="上个月">‹</button>
            <button type="button" class="mc-syscal-icon-btn" data-cal-month-nav="next" ${canNext ? '' : 'disabled'} title="下个月" aria-label="下个月">›</button>
          </div>
        </div>
        <div class="mc-syscal-weekdays">${WEEKDAYS_CN.map((w) => `<span>${w}</span>`).join('')}</div>
        <div class="mc-syscal-grid">${gridHtml}</div>
        <div class="mc-syscal-filter-row">
          <button type="button" class="mc-syscal-filter-toggle ${this.filterPanelOpen ? 'is-open' : ''}" data-cal-filter-toggle aria-expanded="${this.filterPanelOpen}"><span class="mc-filter-toggle-left">${filterSvgIcons.sliders}<span>显示筛选 (${enabledFilterCount}/${CALENDAR_DISPLAY_FILTER_ITEMS.length})</span></span><span class="mc-filter-toggle-caret" aria-hidden="true">${this.filterPanelOpen ? '▴' : '▾'}</span></button>
        </div>
        <div class="mc-syscal-filter-panel" data-cal-filter-panel ${this.filterPanelOpen ? '' : 'hidden'}>
          <div class="mc-syscal-filter-presets" role="group" aria-label="快捷显示预设">
            <button type="button" class="mc-cal-filter-preset ${isPresetAll ? 'is-active' : ''}" data-cal-filter-preset="all" aria-pressed="${isPresetAll}">全部显示</button>
            <button type="button" class="mc-cal-filter-preset ${isPresetMinimal ? 'is-active' : ''}" data-cal-filter-preset="minimal" aria-pressed="${isPresetMinimal}">极简赛程</button>
            <button type="button" class="mc-cal-filter-preset ${isPresetPatches ? 'is-active' : ''}" data-cal-filter-preset="patches" aria-pressed="${isPresetPatches}">只看版本</button>
          </div>
          <div class="mc-syscal-filter-group">
            <span class="mc-syscal-filter-group-label">赛事与节点</span>
            <div class="mc-syscal-filter-chips">${renderFilterChips('events')}</div>
          </div>
          <div class="mc-syscal-filter-group">
            <span class="mc-syscal-filter-group-label">版本更新日期</span>
            <div class="mc-syscal-filter-chips">${renderFilterChips('patches')}</div>
          </div>
        </div>
        <div class="mc-sidebar-divider"></div>
        ${sidebarResourcesNav}
      </div>

      <aside class="mc-cal-events-pane" aria-label="当日日期事件">
        <div class="mc-cal-event-hero">
          <div class="mc-cal-stage-line">
            <span class="mc-cal-trophy-ico">${trophyIcon}</span>
            <details class="mc-stage-dropdown">
              <summary class="mc-stage-dropdown-btn"><span class="mc-stage-dropdown-label">${esc(dateStage.stage_name)}</span> <span aria-hidden="true">▾</span></summary>
              <div class="mc-stage-dropdown-pop">
                <div class="mc-syscal-season-bar">${seasonBtns}</div>
                <div class="mc-syscal-quick-dates">${phaseBtns}</div>
              </div>
            </details>
            <span class="mc-stage-sep" aria-hidden="true">|</span>
            <span class="mc-cal-day-num">${selM}月${selD}日 星期${selWeekday}${isRestDay ? ' · 休赛日' : ''}</span>
          </div>
          ${readOnlyPreview
            ? `<span class="mc-cal-patch-link is-readonly">${patchSummaryText.replace(' ›', '')}</span>`
            : `<button type="button" class="mc-cal-patch-link" data-cal-goto-meta>${patchSummaryText}</button>`}
        </div>
        ${mobileCalBarHtml}
        ${weekStripHtml}
        ${careerControls}
        ${transferBannerHtml}
        <div class="mc-cal-event-body">
          ${heroMatch
            ? `${renderMatchCard(heroMatch, true)}
               ${restMatches.length ? `<section class="mc-same-day-section" aria-label="同日赛程">
                 <div class="mc-same-day-head"><strong>同日赛程</strong>${venueLabel ? `<span class="mc-same-day-venue">${pinIcon}<span>${esc(venueLabel)}</span></span>` : ''}</div>
                 <div class="mc-syscal-match-list mc-same-day-list">${restMatches.map((m) => renderMatchCard(m, false)).join('')}</div>
               </section>` : ''}`
            : emptyEventState}
        </div>
        ${(() => {
          const anthemBarHtml = (() => {
            if (readOnlyPreview || !selectedMatches.length) return '';
            const label = anthemLabel(getAudioPlaybackState().anthem);
            return `<div class="mc-anthem-bar" data-cal-anthem-bar ${label ? '' : 'hidden'}><span class="mc-anthem-info"><span class="mc-anthem-ico" aria-hidden="true">♪</span><span data-cal-anthem-label role="status">${esc(label)}</span></span><span class="mc-anthem-btns"><button type="button" class="mc-anthem-text-btn" data-cal-anthem-next>换一首</button><button type="button" class="mc-anthem-text-btn" data-cal-anthem-stop>停播</button></span></div>`;
          })();
          const milestoneHtml = selectedMilestone
            ? `<div class="mc-cal-milestone-pill"><span class="mc-milestone-dot" aria-hidden="true">◆</span><span>历史里程碑：${esc(selectedMilestone)}</span></div>`
            : '';
          // 个人解说首秀/告别/里程碑已统一归入主控日历隐藏层，不在主日历前台界面展示。
          const compactItems = `${anthemBarHtml}${milestoneHtml}${selectedChampHtml}${selectedSystemHtml}`;
          return compactItems ? `<div class="mc-cal-compact-meta">${compactItems}</div>` : '';
        })()}
      </aside>
        </div>
        <button type="button" class="mc-page-cue" data-cal-scroll-page="2"><span>向下滑查看赛季总览与重要比赛</span><span class="mc-page-cue-arrow" aria-hidden="true">↓</span></button>
      </section>
      <section class="mc-cal-page mc-cal-page-2" data-cal-page="2" aria-label="赛季总览与重要比赛">
        ${seasonHubHtml}
      </section>
      <div class="mc-page-dots" aria-hidden="true">
        <button type="button" class="mc-page-dot ${this.activeCalPage === 2 ? '' : 'is-active'}" data-cal-scroll-page="1" tabindex="-1"></button>
        <button type="button" class="mc-page-dot ${this.activeCalPage === 2 ? 'is-active' : ''}" data-cal-scroll-page="2" tabindex="-1"></button>
      </div>
    </div>`;
  }

  computeSeasonHubView(ctx = this._seasonHubCtx) {
    if (!ctx) return null;
    const { year, dateStage, matchCategoryGroups, catMetaMap, fmtShortMD } = ctx;
    const defaultCat = matchCategoryGroups.find((g) => g.key === 'WORLDS')?.key
      || matchCategoryGroups[0]?.key
      || 'LPL_REG';
    const activeSeasonCat = matchCategoryGroups.some((g) => g.key === this.seasonCat)
      ? this.seasonCat
      : defaultCat;
    const activeCatGroup = matchCategoryGroups.find((g) => g.key === activeSeasonCat) || { key: activeSeasonCat, items: [] };
    const catMeta = catMetaMap[activeSeasonCat] || catMetaMap.LPL_REG;
    const catMatches = activeCatGroup.items || [];
    const catDatesAll = [...new Set(catMatches.map((m) => m.date))].sort();
    const catDateRange = catDatesAll.length
      ? `${fmtShortMD(catDatesAll[0])} — ${fmtShortMD(catDatesAll[catDatesAll.length - 1])}`
      : `${year} 赛季`;

    const classifyWorldsRound = (m) => {
      const r = String(m.round || '');
      if (/总决赛|Final\b|冠军战/i.test(r) && !/半决赛|四分之一|八强/.test(r)) return 'FINAL';
      if (/半决赛|Semifinal/i.test(r)) return 'SF';
      if (/八强|四分之一|Quarterfinal/i.test(r)) return 'QF';
      if (/小组|入围|Group|Play-?In/i.test(r)) return 'GROUP';
      return 'GROUP';
    };
    const roundTabs = activeSeasonCat === 'WORLDS'
      ? [
          ['GROUP', '小组赛', catMatches.filter((m) => classifyWorldsRound(m) === 'GROUP')],
          ['QF', '八强赛', catMatches.filter((m) => classifyWorldsRound(m) === 'QF')],
          ['SF', '半决赛', catMatches.filter((m) => classifyWorldsRound(m) === 'SF')],
          ['FINAL', '总决赛', catMatches.filter((m) => classifyWorldsRound(m) === 'FINAL')],
        ].filter(([, , list]) => list.length > 0)
      : [['ALL', '全部', catMatches]];
    const defaultRound = roundTabs.some(([id]) => id === 'GROUP') ? 'GROUP' : (roundTabs[0]?.[0] || 'ALL');
    const activeRound = roundTabs.some(([id]) => id === this.seasonRoundFilter) ? this.seasonRoundFilter : defaultRound;
    const searchQ = String(this.seasonTeamSearch || '').trim().toLowerCase();
    const roundFilteredMatches = (activeRound === 'ALL'
      ? catMatches
      : catMatches.filter((m) => classifyWorldsRound(m) === activeRound))
      .filter((m) => !searchQ
        || String(m.blue || '').toLowerCase().includes(searchQ)
        || String(m.red || '').toLowerCase().includes(searchQ)
        || String(m.round || '').toLowerCase().includes(searchQ));
    const roundDates = [...new Set(roundFilteredMatches.map((m) => m.date))].sort();
    const activeSeasonDate = roundDates.includes(this.seasonMatchDate)
      ? this.seasonMatchDate
      : (roundDates[0] || this.selectedDate);
    const activeDayMatches = roundFilteredMatches.filter((m) => m.date === activeSeasonDate);
    const activeSeasonStageId = activeDayMatches[0]?.stageId || dateStage.id;
    const [sdY, sdM, sdD] = String(activeSeasonDate || '').split('-').map(Number);
    const sdVenue = activeDayMatches[0]?.venue || '';
    const sdRoundText = activeDayMatches[0]?.round || '';

    return {
      ctx,
      activeSeasonCat,
      activeCatGroup,
      catMeta,
      catMatches,
      catDatesAll,
      catDateRange,
      roundTabs,
      activeRound,
      roundFilteredMatches,
      roundDates,
      activeSeasonDate,
      activeDayMatches,
      activeSeasonStageId,
      sdY,
      sdM,
      sdD,
      sdVenue,
      sdRoundText,
    };
  }

  renderSeasonHeroInner(v) {
    const bannerUrl = EVENT_BANNER_URLS[v.activeSeasonCat] || '';
    return `${bannerUrl ? `<img class="mc-sh-hero-bg" src="${esc(bannerUrl)}" alt="" aria-hidden="true">` : ''}
      <div class="mc-sh-hero-scrim" aria-hidden="true"></div>
      <div class="mc-sh-hero-content">
        <div class="mc-sh-hero-kicker">— ◆ ${esc(v.catMeta.en)}</div>
        <h2 class="mc-sh-hero-title">${esc(v.catMeta.label)}</h2>
        <div class="mc-sh-hero-meta">${esc(v.catDateRange)} &nbsp;|&nbsp; ${v.catDatesAll.length} 个比赛日 &nbsp;|&nbsp; ${v.catMatches.length} 场</div>
      </div>`;
  }

  buildChampionReleaseRows(releaseEvents, champStageForDate = null) {
    const utcDayNum = (iso) => {
      const [y, m, d] = String(iso || '').split('-').map(Number);
      return Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)
        ? Math.floor(Date.UTC(y, m - 1, d) / 86400000)
        : NaN;
    };
    const escRe = (s) => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const cleanUnlockNote = (note, nameCn, epithet) => {
      let s = String(note || '').trim();
      if (!s) return '';
      s = s.replace(/^[^\s（(]+·[^\s（(]+\s+/, '');
      if (epithet) s = s.replace(new RegExp(`^${escRe(epithet)}\\s+`), '');
      if (nameCn) s = s.replace(new RegExp(`^${escRe(nameCn)}\\s+`), '');
      s = s.replace(/^[\u4e00-\u9fa5]{2,6}\s+(?=职业赛场|MSI|S\d|洲际赛)/, '');
      return s.trim();
    };
    const cleanReleaseNote = (note) => {
      const s = String(note || '').trim();
      if (!s) return '';
      if (s.includes('；')) {
        const parts = s.split('；').map((p) => p.trim()).filter(Boolean);
        if (parts.length > 1) return parts.slice(1).join('；');
      }
      const m = s.match(/^[0-9.a-z]+\s*客户端上线[（(](.+)[）)]$/i);
      if (m) {
        return m[1].replace(/^\d{4}-\d{2}-\d{2}\s*(?:解禁[，,]\s*)?/, '').trim();
      }
      return s.replace(/^[0-9.a-z]+\s*/, '').trim();
    };

    const byId = new Map();
    for (const ev of releaseEvents || []) {
      if (!ev?.id) continue;
      let rec = byId.get(ev.id);
      if (!rec) {
        rec = { id: ev.id, nameCn: ev.nameCn || ev.id, releaseEv: null, unlockEv: null };
        byId.set(ev.id, rec);
      }
      if (ev.type === 'NEW_RELEASE') rec.releaseEv = ev;
      else if (ev.type === 'PRO_UNLOCK') rec.unlockEv = ev;
    }

    const poolById = this.renderedStagePool?.byId || {};
    const rows = [];
    for (const rec of byId.values()) {
      const poolChamp = poolById[rec.id] || null;
      const epithet = poolChamp?.epithet_cn || '';
      const splashUrl = poolChamp?.splash_url || `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${rec.id}_0.jpg`;
      const rel = rec.releaseEv;
      const unl = rec.unlockEv;
      const releaseDate = rel?.date || unl?.date || '';
      const releasePatch = rel?.patch || '';
      const releaseStageId = rel?.stageId || (releaseDate && champStageForDate ? champStageForDate(releaseDate) : '') || unl?.stageId || '';
      const releaseNote = rel?.note || '';
      const unlockDate = unl?.date || rel?.unlockDate || '';
      const unlockPatch = unl?.patch || '';
      const unlockNote = unl?.note || '';
      const relDay = utcDayNum(releaseDate);
      const unlDay = utcDayNum(unlockDate);
      const gapDays = Number.isFinite(relDay) && Number.isFinite(unlDay) ? unlDay - relDay : null;

      const relClean = cleanReleaseNote(releaseNote);
      const unlClean = cleanUnlockNote(unlockNote, rec.nameCn, epithet);
      let noteHeadline = '';
      let noteDetail = '';
      if (relClean && /(禁用|尚未|不可用|世界赛|MSI|洲际赛)/.test(relClean)) {
        noteHeadline = relClean;
        noteDetail = unlClean && unlClean !== relClean ? unlClean : '';
      } else {
        noteHeadline = unlClean || relClean;
        noteDetail = relClean && relClean !== noteHeadline ? relClean : '';
      }

      rows.push({
        id: rec.id,
        nameCn: rec.nameCn,
        epithet,
        splashUrl,
        releaseDate,
        releasePatch,
        releaseStageId,
        releaseNote,
        unlockDate,
        unlockPatch,
        unlockNote,
        gapDays,
        noteHeadline,
        noteDetail,
      });
    }

    rows.sort((a, b) => (a.releaseDate || '').localeCompare(b.releaseDate || '') || a.id.localeCompare(b.id));
    return rows;
  }

  renderChampionReleasesPanel(releaseEvents, year, champStageForDate, fmtShortMD) {
    const releaseRows = this.buildChampionReleaseRows(releaseEvents, champStageForDate);
    const heroHtml = `<div class="mc-sh-hero is-champ-timeline">
      <img class="mc-sh-hero-bg" src="${esc(EVENT_BANNER_URLS.CHAMPION_TIMELINE)}" alt="" aria-hidden="true">
      <div class="mc-sh-hero-scrim" aria-hidden="true"></div>
      <div class="mc-sh-hero-content">
        <div class="mc-sh-hero-kicker">— ◆ CHAMPION TIMELINE</div>
        <h2 class="mc-sh-hero-title">英雄上线与解禁</h2>
        <div class="mc-sh-hero-meta">${releaseRows.length} 位新英雄 · ${releaseEvents.length} 条记录</div>
      </div>
    </div>`;

    if (!releaseRows.length) {
      return `${heroHtml}<p class="mc-syscal-empty">${year} 年暂无新英雄上线或解禁记录</p>`;
    }

    const upIcon = '<svg class="mc-rel-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';
    const unlockIcon = '<svg class="mc-rel-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>';

    const headHtml = `<div class="mc-rel-head" aria-hidden="true">
      <span class="mc-rel-h-champ">英雄</span>
      <span class="mc-rel-h-release">${upIcon}<span>客户端上线</span></span>
      <span class="mc-rel-h-gap">间隔</span>
      <span class="mc-rel-h-unlock">${unlockIcon}<span>赛场解禁</span></span>
      <span class="mc-rel-h-note">赛场说明</span>
    </div>`;

    const rowsHtml = releaseRows.map((row) => {
      const isSel = row.releaseDate === this.selectedDate || (row.unlockDate && row.unlockDate === this.selectedDate);
      const titleText = [
        `${row.nameCn}${row.epithet ? `·${row.epithet}` : ''}`,
        row.releaseDate && row.unlockDate
          ? `${row.releaseDate} 上线 / ${row.unlockDate} 解禁`
          : (row.releaseDate ? `${row.releaseDate} 上线` : ''),
        row.noteHeadline,
        row.noteDetail,
      ].filter(Boolean).join(' | ');
      return `<button type="button" class="mc-rel-row ${isSel ? 'is-active' : ''}" data-cal-day="${esc(row.releaseDate)}" data-cal-day-stage="${esc(row.releaseStageId)}" title="${esc(titleText)}">
        <span class="mc-rel-champ">
          <img class="mc-rel-splash" src="${esc(row.splashUrl)}" alt="" loading="lazy" decoding="async" onerror="this.style.display='none'">
          <span class="mc-rel-splash-scrim" aria-hidden="true"></span>
          <span class="mc-rel-champ-text">
            <strong class="mc-rel-name">${esc(row.nameCn)}</strong>
            ${row.epithet ? `<span class="mc-rel-epithet">${esc(row.epithet)}</span>` : ''}
          </span>
        </span>
        <span class="mc-rel-date is-release">
          <strong class="mc-rel-md">${esc(row.releaseDate ? fmtShortMD(row.releaseDate) : '—')}</strong>
          <small class="mc-rel-patch">${row.releasePatch ? `Patch ${esc(row.releasePatch)}` : ''}</small>
        </span>
        <span class="mc-rel-gap">
          <span class="mc-rel-gap-line" aria-hidden="true">
            <i class="mc-rel-diamond is-gold"></i>
            <span class="mc-rel-gap-track is-left"></span>
            <span class="mc-rel-gap-pill">${row.gapDays !== null ? `${row.gapDays} 天` : '—'}</span>
            <span class="mc-rel-gap-track is-right"></span>
            <i class="mc-rel-diamond is-cyan"></i>
          </span>
        </span>
        <span class="mc-rel-date is-unlock">
          <strong class="mc-rel-md">${esc(row.unlockDate ? fmtShortMD(row.unlockDate) : '—')}</strong>
          <small class="mc-rel-patch">${row.unlockPatch ? `Patch ${esc(row.unlockPatch)}` : ''}</small>
        </span>
        <span class="mc-rel-note">
          <span class="mc-rel-note-body">
            <strong class="mc-rel-note-head">${esc(row.noteHeadline)}</strong>
            ${row.noteDetail ? `<span class="mc-rel-note-sub">${esc(row.noteDetail)}</span>` : ''}
          </span>
          <span class="mc-rel-arrow" aria-hidden="true">›</span>
        </span>
      </button>`;
    }).join('');

    return `<div class="mc-rel-wrap">${heroHtml}<div class="mc-rel-table">${headHtml}<div class="mc-rel-list">${rowsHtml}</div></div></div>`;
  }

  renderChampionReworksPanel(reworkEvents, year, champStageForDate, fmtShortMD) {
    const sortedEvents = [...(reworkEvents || [])].sort(
      (a, b) => String(a?.date || '').localeCompare(String(b?.date || '')) || String(a?.id || '').localeCompare(String(b?.id || '')),
    );
    const heroHtml = `<div class="mc-sh-hero is-rework-timeline">
      <img class="mc-sh-hero-bg" src="${esc(EVENT_BANNER_URLS.REWORK_TIMELINE)}" alt="" aria-hidden="true">
      <div class="mc-sh-hero-scrim" aria-hidden="true"></div>
      <div class="mc-sh-hero-content">
        <div class="mc-sh-hero-kicker">— ◆ REWORK &amp; MECHANICS</div>
        <h2 class="mc-sh-hero-title">重做与技能机制</h2>
        <div class="mc-sh-hero-meta">${sortedEvents.length} 项重大改版 · ${year} 赛季</div>
      </div>
    </div>`;

    if (!sortedEvents.length) {
      return `${heroHtml}<p class="mc-syscal-empty">${year} 年暂无重做英雄记录</p>`;
    }

    const classifyReworkKind = (note) => {
      const text = String(note || '');
      if (/(季中坦克|季中法师|季前赛刺客|大改)/.test(text)) {
        return { label: '群体大改', cls: 'is-kind-class' };
      }
      if (/回调/.test(text)) {
        return { label: '机制回调', cls: 'is-kind-revert' };
      }
      if (/玩法重做/.test(text)) {
        return { label: '玩法重做', cls: 'is-kind-gameplay' };
      }
      return { label: 'VGU 重做', cls: 'is-kind-vgu' };
    };

    const splitReworkNote = (note) => {
      const cleaned = String(note || '')
        .trim()
        .replace(/^(?:VGU\s*重做上线|玩法重做上线)[：:]\s*/, '');
      const m = cleaned.match(/^(.*?)[（(]([^（）()]+)[）)]\s*$/);
      if (m && m[1].trim()) {
        return { head: m[1].trim(), sub: m[2].trim() };
      }
      return { head: cleaned, sub: '' };
    };

    const headHtml = `<div class="mc-rw-head" aria-hidden="true">
      <span class="mc-rw-h-champ">英雄</span>
      <span class="mc-rw-h-kind">改版类型</span>
      <span class="mc-rw-h-date">上线版本</span>
      <span class="mc-rw-h-note">核心改动说明</span>
    </div>`;

    const poolById = this.renderedStagePool?.byId || {};
    const rowsHtml = sortedEvents.map((ev) => {
      const poolChamp = poolById[ev.id] || null;
      const nameCn = ev.nameCn || ev.id || '';
      const isMulti = nameCn.includes('/');
      const epithet = !isMulti ? (poolChamp?.epithet_cn || '') : '';
      const splashUrl = poolChamp?.splash_url || `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${ev.id}_0.jpg`;
      const isSel = ev.date === this.selectedDate;
      const stageId = ev.stageId || (ev.date && champStageForDate ? champStageForDate(ev.date) : '') || '';
      const kind = classifyReworkKind(ev.note);
      const { head: noteHead, sub: noteSub } = splitReworkNote(ev.note);
      const affectedIds = Array.isArray(ev.affectedIds) && ev.affectedIds.length > 1
        ? ev.affectedIds.slice(0, 3)
        : [];
      const affectedHtml = affectedIds.length
        ? `<span class="mc-rw-affected" aria-hidden="true">${affectedIds.map((aid) => `<img class="mc-rw-affected-ico" src="https://ddragon.leagueoflegends.com/cdn/9.24.2/img/champion/${esc(aid)}.png" alt="" loading="lazy" decoding="async" onerror="this.style.display='none'">`).join('')}</span>`
        : '';

      return `<button type="button" class="mc-rw-row ${isSel ? 'is-active' : ''}" data-cal-day="${esc(ev.date)}" data-cal-day-stage="${esc(stageId)}" title="${esc(ev.note || '')}">
        <span class="mc-rw-champ">
          <img class="mc-rw-splash" src="${esc(splashUrl)}" alt="" loading="lazy" decoding="async" onerror="this.style.display='none'">
          <span class="mc-rw-splash-scrim" aria-hidden="true"></span>
          <span class="mc-rw-champ-text">
            <strong class="mc-rw-name ${isMulti ? 'is-multi' : ''}">${esc(nameCn)}</strong>
            ${epithet ? `<span class="mc-rw-epithet">${esc(epithet)}</span>` : ''}
          </span>
          ${affectedHtml}
        </span>
        <span class="mc-rw-kind">
          <span class="mc-rw-kind-pill ${kind.cls}">${esc(kind.label)}</span>
        </span>
        <span class="mc-rw-date">
          <strong class="mc-rw-md">${esc(ev.date ? fmtShortMD(ev.date) : '—')}</strong>
          <small class="mc-rw-patch">${ev.patch ? `Patch ${esc(ev.patch)}` : ''}</small>
        </span>
        <span class="mc-rw-note">
          <span class="mc-rw-note-body">
            <strong class="mc-rw-note-head">${esc(noteHead)}</strong>
            ${noteSub ? `<span class="mc-rw-note-sub">${esc(noteSub)}</span>` : ''}
          </span>
          <span class="mc-rw-arrow" aria-hidden="true">›</span>
        </span>
      </button>`;
    }).join('');

    return `<div class="mc-rw-wrap">${heroHtml}<div class="mc-rw-table">${headHtml}<div class="mc-rw-list">${rowsHtml}</div></div></div>`;
  }

  renderChampionDisabledPanel(disabledEvents, year, champStageForDate, fmtShortMD) {
    const sortedEvents = [...(disabledEvents || [])].sort(
      (a, b) => String(a?.date || '').localeCompare(String(b?.date || '')) || String(a?.id || '').localeCompare(String(b?.id || '')),
    );
    const heroHtml = `<div class="mc-sh-hero is-disabled-timeline">
      <img class="mc-sh-hero-bg" src="${esc(EVENT_BANNER_URLS.DISABLED_TIMELINE)}" alt="" aria-hidden="true">
      <div class="mc-sh-hero-scrim" aria-hidden="true"></div>
      <div class="mc-sh-hero-content">
        <div class="mc-sh-hero-kicker">— ◆ EVENT DISABLED</div>
        <h2 class="mc-sh-hero-title">比赛禁用英雄</h2>
        <div class="mc-sh-hero-meta">${sortedEvents.length} 位默认禁用 · ${year} 赛季</div>
      </div>
    </div>`;

    if (!sortedEvents.length) {
      return `${heroHtml}<p class="mc-syscal-empty">${year} 年暂无官方比赛禁用英雄记录</p>`;
    }

    const utcDayNum = (iso) => {
      const [y, m, d] = String(iso || '').split('-').map(Number);
      return Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)
        ? Math.floor(Date.UTC(y, m - 1, d) / 86400000)
        : NaN;
    };

    const splitDisabledNote = (note) => {
      const cleaned = String(note || '').trim();
      const parenMatch = cleaned.match(/^(.*?)[（(]([^（）()]+)[）)]\s*$/);
      if (parenMatch && parenMatch[1].trim()) {
        return { head: parenMatch[1].trim(), sub: parenMatch[2].trim() };
      }
      const commaMatch = cleaned.match(/^(.*?)[，,]\s*(.+)$/);
      if (commaMatch && commaMatch[1].trim() && commaMatch[2].trim()) {
        return { head: commaMatch[1].trim(), sub: commaMatch[2].trim() };
      }
      return { head: cleaned, sub: '' };
    };

    const headHtml = `<div class="mc-dis-head" aria-hidden="true">
      <span class="mc-dis-h-champ">英雄</span>
      <span class="mc-dis-h-start"><span class="mc-dis-lbl-desktop">禁用开始</span><span class="mc-dis-lbl-mobile">禁用起止</span></span>
      <span class="mc-dis-h-gap"><span class="mc-dis-lbl-desktop">禁用时长</span><span class="mc-dis-lbl-mobile">时长</span></span>
      <span class="mc-dis-h-end">解禁 / 结束</span>
      <span class="mc-dis-h-note">禁用赛事说明</span>
    </div>`;

    const poolById = this.renderedStagePool?.byId || {};
    const rowsHtml = sortedEvents.map((ev) => {
      const poolChamp = poolById[ev.id] || null;
      const nameCn = ev.nameCn || ev.id || '';
      const epithet = poolChamp?.epithet_cn || '';
      const splashUrl = poolChamp?.splash_url || `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${ev.id}_0.jpg`;
      const isSel = ev.date === this.selectedDate || (ev.endDate && ev.endDate === this.selectedDate);
      const stageId = ev.stageId || (ev.date && champStageForDate ? champStageForDate(ev.date) : '') || '';
      const startDay = utcDayNum(ev.date);
      const endDay = utcDayNum(ev.endDate);
      const durationDays = Number.isFinite(startDay) && Number.isFinite(endDay) && endDay >= startDay
        ? endDay - startDay + 1
        : null;
      const { head: noteHead, sub: noteSub } = splitDisabledNote(ev.note);

      return `<button type="button" class="mc-dis-row ${isSel ? 'is-active' : ''}" data-cal-day="${esc(ev.date)}" data-cal-day-stage="${esc(stageId)}" title="${esc(ev.note || '')}">
        <span class="mc-dis-champ">
          <img class="mc-dis-splash" src="${esc(splashUrl)}" alt="" loading="lazy" decoding="async" onerror="this.style.display='none'">
          <span class="mc-dis-splash-scrim" aria-hidden="true"></span>
          <span class="mc-dis-champ-text">
            <strong class="mc-dis-name">${esc(nameCn)}</strong>
            ${epithet ? `<span class="mc-dis-epithet">${esc(epithet)}</span>` : ''}
          </span>
        </span>
        <span class="mc-dis-date is-start">
          <strong class="mc-dis-md">${esc(ev.date ? fmtShortMD(ev.date) : '—')}</strong>
          <small class="mc-dis-patch">${ev.patch ? `Patch ${esc(ev.patch)}` : ''}</small>
        </span>
        <span class="mc-dis-gap">
          <span class="mc-dis-gap-line" aria-hidden="true">
            <i class="mc-dis-diamond is-crimson"></i>
            <span class="mc-dis-gap-track is-left"></span>
            <span class="mc-dis-gap-pill">${durationDays !== null ? `${durationDays} 天` : '—'}</span>
            <span class="mc-dis-gap-track is-right"></span>
            <i class="mc-dis-diamond is-gold"></i>
          </span>
        </span>
        <span class="mc-dis-date is-end">
          <strong class="mc-dis-md">${esc(ev.endDate ? fmtShortMD(ev.endDate) : '—')}</strong>
          <small class="mc-dis-patch">${ev.endDate ? '赛事结束' : ''}</small>
        </span>
        <span class="mc-dis-note">
          <span class="mc-dis-note-body">
            <strong class="mc-dis-note-head">${esc(noteHead)}</strong>
            ${noteSub ? `<span class="mc-dis-note-sub">${esc(noteSub)}</span>` : ''}
          </span>
          <span class="mc-dis-arrow" aria-hidden="true">›</span>
        </span>
      </button>`;
    }).join('');

    return `<div class="mc-dis-wrap">${heroHtml}<div class="mc-dis-table">${headHtml}<div class="mc-dis-list">${rowsHtml}</div></div></div>`;
  }

  renderSeasonRoundsInner(v) {
    return v.roundTabs
      .map(([id, label, list]) => `<button type="button" class="mc-sh-round-btn ${v.activeRound === id ? 'is-active' : ''}" data-cal-season-round="${esc(id)}">${esc(label)} ${list.length}</button>`)
      .join('');
  }

  renderSeasonDateStripInner(v) {
    return v.roundDates.map((d) => {
      const [py, pm, pd] = d.split('-').map(Number);
      const wdIdx = new Date(Date.UTC(py, pm - 1, pd)).getUTCDay();
      const wd = WEEKDAYS_CN[wdIdx === 0 ? 6 : wdIdx - 1] || '';
      const isSel = d === v.activeSeasonDate;
      return `<button type="button" class="mc-sh-date-pill ${isSel ? 'is-active' : ''}" data-cal-season-date="${esc(d)}" aria-selected="${isSel}"><b>${String(pm).padStart(2, '0')}.${String(pd).padStart(2, '0')}</b><small>周${wd}</small></button>`;
    }).join('');
  }

  renderSeasonDayHeadInner(v) {
    return `<div class="mc-sh-day-title"><strong>${v.sdM}月${v.sdD}日</strong> ${v.sdRoundText ? `| ${esc(v.sdRoundText)} ` : ''}${v.activeDayMatches.length} 场</div>
      <div class="mc-sh-day-right">
        ${v.sdVenue ? `<span>${v.ctx.pinIcon} ${esc(v.sdVenue)}</span><span>|</span>` : ''}
        <button type="button" class="mc-sh-goto-day" data-cal-day="${esc(v.activeSeasonDate)}" data-cal-day-stage="${esc(v.activeSeasonStageId)}">查看比赛日 →</button>
      </div>`;
  }

  renderSeasonMatchListInner(v) {
    return v.activeDayMatches.length ? v.activeDayMatches.map((m) => {
      const star = v.ctx.isCareerProtagonistMatch(m) ? '<span class="mc-career-star-inline" title="主角战队比赛">★</span> ' : '';
      const starCls = v.ctx.isCareerProtagonistMatch(m) ? 'is-career-star' : '';
      return `<button type="button" class="mc-sh-match-row ${v.catMeta.cls} ${starCls}" data-cal-day="${esc(m.date)}" data-cal-day-stage="${esc(m.stageId)}">
        <span class="mc-sh-match-time">${esc(m.time || '')}</span>
        <span class="mc-sh-match-round">${star}${esc(m.group ? `${m.group}组` : (m.round || ''))}</span>
        <span class="mc-sh-match-vs">
          <span class="mc-sh-team"><strong>${esc(m.blue || '待定')}</strong>${m.blue ? renderTeamLogo(m.blue, { date: m.date, size: 24 }) : ''}</span>
          <em class="mc-sh-vs-sep">vs</em>
          <span class="mc-sh-team">${m.red ? renderTeamLogo(m.red, { date: m.date, size: 24 }) : ''}<strong>${esc(m.red || '待定')}</strong></span>
        </span>
        <span class="mc-sh-match-fmt">${esc(m.format || '')}</span>
        <span class="mc-sh-match-arrow" aria-hidden="true">›</span>
      </button>`;
    }).join('') : `<p class="mc-syscal-empty">没有符合筛选条件的比赛</p>`;
  }

  renderSeasonMobileDrawerHtml(ctx = this._seasonHubCtx) {
    if (!ctx) return '';
    const { seasonStagesForJump, dateStage, seasonTransferWindows, fmtShortMD } = ctx;
    if (this.mobileDrawer === 'stages') {
      return `<div class="mc-sh-mobile-drawer" role="dialog" aria-label="赛段跳转">
        <div style="display:flex;justify-content:space-between;align-items:center;"><strong>赛段跳转</strong><button type="button" class="mc-page-back-btn" data-cal-mobile-drawer="">关闭</button></div>
        ${seasonStagesForJump.map((item) => `<button type="button" class="mc-sh-stage-btn ${item.id === dateStage.id ? 'is-active' : ''}" data-cal-stage="${esc(item.id)}"><span>${esc(item.stage_name)}</span><span>›</span></button>`).join('')}
      </div>`;
    }
    if (this.mobileDrawer === 'transfers') {
      return `<div class="mc-sh-mobile-drawer" role="dialog" aria-label="官方转会窗">
        <div style="display:flex;justify-content:space-between;align-items:center;"><strong>官方转会窗</strong><button type="button" class="mc-page-back-btn" data-cal-mobile-drawer="">关闭</button></div>
        ${seasonTransferWindows.length ? seasonTransferWindows.map((w) => `<button type="button" class="mc-sh-transfer-btn" data-cal-day="${esc(w.start)}" data-cal-day-stage="${esc(w.stageId)}"><span>${esc(w.label.replace(/（.*）/, ''))} (${esc(fmtShortMD(w.start))} — ${esc(fmtShortMD(w.end))})</span><span>›</span></button>`).join('') : '<p class="mc-syscal-empty">当年暂无转会窗数据</p>'}
      </div>`;
    }
    return '';
  }

  syncAnthemDisplay(root, state) {
    const bar = root?.querySelector?.('[data-cal-anthem-bar]');
    const text = bar?.querySelector?.('[data-cal-anthem-label]');
    if (!text) return;
    const label = anthemLabel(state);
    bar.hidden = !label;
    text.textContent = label;
    const stop = bar.querySelector('[data-cal-anthem-stop]');
    if (stop) stop.disabled = !state?.track;
  }

  getDraft(stage) {
    if (!this.drafts.has(stage.id)) this.drafts.set(stage.id, { fields: {}, winners: {}, manualWinners: {} });
    return this.drafts.get(stage.id);
  }

  // Rebuild derived slots and ranks from the active draw and pair-bound results.
  // Historical scores can seed untouched branches, but are never calendar settlements.
  setWorldsGroups(stageId, draw, { currentDate, careerMode, matchResults = {} } = {}) {
    if (!/^S\d+_WORLDS$/.test(stageId) || (draw !== null && !validWorldsGroups(draw))) {
      throw new Error('需要四个完整且不重复的世界赛分组。');
    }
    if (!this.lplSchedule || !this.history) throw new Error('赛程和历史数据载入后才能修改分组。');
    const rows = this.lplSchedule.filter((row) => row.bracketRef?.stageId === stageId && worldsGroupOf(row));
    if (!rows.length) throw new Error('没有可应用分组的赛程。');
    // One group draw feeds all days, standings and the bracket. Do not change only
    // the future half of a career's group stage and leave two incompatible draws.
    if (careerMode?.enabled && rows.some((row) => row.date < currentDate
      || matchResults[row.id]?.locked || isCareerLockedMatch(row, careerMode, matchResults[row.id])
      || matchResults[row.id]?.winner)) {
      throw new Error('生涯模式中已有小组赛结算、经过或锁定，不能更改本届世界赛分组。');
    }
    const draft = this.getDraft({ id: stageId });
    draft.appliedGroups = draw === null ? null : structuredClone(draw);
    draft.forceHistoricalGroups = draw === null;
    delete draft.fields.mainRanks;
  }

  reconcileSchedule(config) {
    // A partial startup view must never invalidate a saved draw or its results.
    if (!this.lplSchedule || !this.history) return;
    // Validate every saved tree before changing any dependent stage or manual winner.
    this.bracketError = bracketIssue(config.calendarBracketBoards);
    if (this.bracketError) return;
    const results = config.matchResults ||= {};
    const previous = config.calendarDrawOverrides ||= {};
    const overrides = { ...previous };
    const previousDerived = new Set(config.calendarDerivedDrawKeys || []);
    const migrateWorlds = config.calendarWorldsDecisions === null;
    for (const key of previousDerived) delete overrides[key];
    const derived = [];
    const boards = config.calendarBracketBoards ||= {};
    for (const [stageId, board] of Object.entries(boards)) {
      if (!board || typeof board !== 'object') continue;
      const draft = this.getDraft({ id: stageId });
      if (stageId.endsWith('_PO') && draft.fields.league !== 'LCK') {
        draft.bracket = board;
        draft.manualBracket = true;
        draft.autoBracket = false;
      }
      else if (stageId.endsWith('_WORLDS')) draft.quarters = board;
      else if (stageId.endsWith('_MSI')) {
        draft.fields.msi ??= board.enteredMsi;
        draft.fields.msiChoice ??= board.msiChoice;
      }
    }
    const career = config.careerMode;
    this.projectedPlaces = new Map();
    for (const draft of this.drafts.values()) draft.projectedEntries = new Map();
    const put = (key, pair) => {
      overrides[key] = matchPairKey(pair) ? pair : { ...pair, pending: true };
      derived.push(key);
    };
    const locked = (raw) => isCareerLockedMatch(raw, career, results[raw?.id]);
    const effective = (raw) => resolveScheduledMatch(raw, overrides, career, results[raw?.id]);
    const projected = (raw, pair) => {
      const result = resultForMatch(pair, results[raw.id]);
      const historical = matchPairKey(pair) === matchPairKey(raw) ? raw.historicalResult?.winner : null;
      const winner = findTeam(pair, result?.winner || historical);
      return { ...pair, result, winner, loser: winner ? (winner === pair.blue ? pair.red : pair.blue) : null,
        changed: matchPairKey(pair) !== matchPairKey(raw) || Boolean(result && teamTagKey(winner) !== teamTagKey(historical)) };
    };
    const byStage = new Map();
    for (const raw of this.lplSchedule) {
      if (!scheduledMatchKey(raw)) continue;
      const stageId = raw.bracketRef.stageId;
      if (!byStage.has(stageId)) byStage.set(stageId, []);
      byStage.get(stageId).push(raw);
    }
    const run = (stageId, rows, board, transform, suppress = false) => {
      rows = rows.slice().sort((a, b) => a.date.localeCompare(b.date));
      const draft = this.getDraft({ id: stageId });
      const manual = draft.manualWinners;
      const rawSlots = new Map(rows.map((r) => [r.bracketRef.matchId, r]));
      const entries = new Map();
      const model = resolveBracketMap(bracketMatches(board), {}, (match, pair, prior) => {
        const raw = rawSlots.get(match.matchId);
        const key = `${stageId}:${match.matchId}`;
        if (raw) {
          const feederChanged = [match.lowSeedFrom, ...(match.fromWinners || []), ...(match.fromLosers || [])].some((id) => prior.get(id)?.changed);
          if (!locked(raw) && (!overrides[key] || feederChanged)) put(key, { ...pair, ...(match.startingScore ? { startingScore: match.startingScore } : {}) });
          const outcome = projected(raw, effective(raw));
          entries.set(match.matchId, outcome);
          return { ...outcome, selected: outcome.winner };
        }
        const selected = resultForMatch(pair, manual[match.matchId]);
        if (manual[match.matchId] && !selected) delete manual[match.matchId];
        return { ...pair, selected: selected?.winner, changed: Boolean(selected) };
      });
      const earlier = [];
      const advanced = new Map();
      for (const raw of rows) {
        const slot = raw.bracketRef.matchId;
        const key = scheduledMatchKey(raw);
        if (!locked(raw) && !entries.has(slot)) {
          const pair = transform?.(raw);
          if (pair && !overrides[key]) put(key, pair);
          const feeders = Object.entries(historicalMatchFeeders(raw, earlier));
          const states = feeders.map(([side, id]) => [side, advanced.get(id)]);
          if (suppress || (!pair && states.some(([, state]) => state.changed || state.result))) {
            const next = originalPair(raw);
            const takeLoser = raw.bracketRef?.matchId === 'PO_3RD';
            for (const [side, state] of states) next[side] = (takeLoser ? state.loser : state.winner) || '';
            // A known branch changing always outranks a saved dependent override.
            if (suppress || states.some(([, state]) => state.changed)) {
              delete overrides[key];
              put(key, suppress ? { blue: '', red: '' } : next);
            } else if (!overrides[key]) put(key, next);
          }
        }
        const outcome = entries.get(slot) || projected(raw, effective(raw));
        entries.set(slot, outcome);
        advanced.set(raw.id, outcome);
        earlier.push(raw);
      }
      for (const [slot, entry] of model) {
        if (!entries.has(slot)) entries.set(slot, entry);
      }
      for (const [slot, entry] of entries) {
        const winner = entry.result?.winner || (model.has(slot) && !rawSlots.has(slot) ? entry.winner : null);
        if (winner) draft.winners[slot] = winner;
        else delete draft.winners[slot];
      }
      draft.projectedEntries ||= new Map();
      for (const [slot, entry] of entries) draft.projectedEntries.set(slot, entry);
      return entries;
    };
    for (const season of new Set([...byStage.keys(), ...Object.keys(boards)].map((id) => id.split('_')[0]))) {
      const springStage = `${season}_SPRING_PO`, summerStage = `${season}_SUMMER_PO`;
      const msiStage = `${season}_MSI`, worldsStage = `${season}_WORLDS`;
      const spring = (byStage.get(springStage) || []).filter((r) => r.bracketRef.matchId.startsWith('PO_'));
      const summer = byStage.get(summerStage) || [];
      const splitLocked = career?.enabled ? career.lockedHistoricalSplits?.[season] : null;
      const baseline = this.baseSeasonPlaces(season, this.history || {}, splitLocked);
      const places = {};
      for (const [split, stageId, rows] of [['spring', springStage, spring], ['summer', summerStage, summer.filter((r) => r.bracketRef.matchId.startsWith('PO_'))]]) {
        let board = !splitLocked?.[split] ? boards[stageId] : null;
        if (!board && !splitLocked?.[split] && this.lplSchedule && this.history?.lpl) {
          const regStageId = `${season}_${split.toUpperCase()}_REG`;
          const regHistory = this.history.lpl[regStageId];
          if (regHistory) {
            const regLive = buildLplRegularStandings(regStageId, this.lplSchedule, regHistory, results);
            if (regLive && regLive.overriddenCount > 0) {
              try { board = classifyLPLPlayoffBracket(season, regLive.computedStandings, { split }); } catch {}
            }
          }
        }
        const entries = run(stageId, rows, board);
        const ranks = { ...baseline[split] };
        if (!splitLocked?.[split]) {
          // Invalidate a whole round, then fill *both* branches. Never remove a
          // freshly assigned team when its former rank is invalidated later.
          const replaced = new Set(), updates = new Map();
          const earlyRound = (prefix, rank) => {
            const round = ['UPPER', 'LOWER'].map(half => entries.get(`${prefix}_${half}`)).filter(Boolean);
            if (!round.length || (!board && !round.some(e => e.changed))) return;
            replaced.add(rank);
            if (rank === 5) replaced.add(6);
            const keepSeeding = rank === 5 && season === 'S6' && split === 'summer'
              && round.length === 2 && round.every(e => [5, 6].includes(baseline[split][e.loser]));
            for (const { loser } of round) if (loser) updates.set(loser, keepSeeding ? baseline[split][loser] : rank);
          };
          earlyRound('PO_R1', 7);
          earlyRound('PO_QF', 5);
          for (const [slot, place] of [['PO_5TH', 5], ['PO_3RD', 3], ['PO_FINAL', 1]]) {
            const e = entries.get(slot);
            if (!e || (!board && !e.result && !e.changed) || (place === 5 && !e.winner)) continue;
            replaced.add(place); replaced.add(place + 1);
            if (e.winner) updates.set(e.winner, place);
            if (e.loser) updates.set(e.loser, place + 1);
          }
          const tags = new Set([...updates.keys()].map(teamTagKey));
          for (const [team, rank] of Object.entries(ranks)) if (replaced.has(rank) || tags.has(teamTagKey(team))) delete ranks[team];
          for (const [team, rank] of updates) ranks[team] = rank;
        }
        // A schedule can be provided before the rankings asset has loaded.
        const raw = rows.find((m) => m.bracketRef.matchId === 'PO_FINAL');
        if (!Object.keys(baseline[split]).length && raw && !entries.get('PO_FINAL')?.changed && !entries.get('PO_FINAL')?.result) {
          const fallback = projected(raw, raw);
          if (fallback.winner && fallback.loser) { ranks[fallback.winner] = 1; ranks[fallback.loser] = 2; }
        }
        places[split] = ranks;
      }
      this.projectedPlaces.set(season, places);
      const changedRanks = ['spring', 'summer'].some((split) => Object.keys(baseline[split]).length > 2
        && JSON.stringify(Object.entries(baseline[split]).sort()) !== JSON.stringify(Object.entries(places[split]).sort()));
      const customRanks = !splitLocked?.spring && this.seasonState.get(season)?.spring || !splitLocked?.summer && this.seasonState.get(season)?.summer;
      const summerDraft = this.getDraft({ id: summerStage });
      summerDraft.qualification = null;
      try { summerDraft.qualification = classifyLPLWorldsQualification(season, places.spring, places.summer); } catch { /* no complete ranks */ }
      const regional = summer.filter((r) => r.bracketRef.matchId.startsWith('REG_'));
      const qualificationActive = changedRanks || Boolean(customRanks) || Boolean(boards[springStage] || boards[summerStage]);
      const qualificationReady = summerDraft.qualification && this.getSpringChampion(season);
      run(summerStage, regional, qualificationActive && qualificationReady ? summerDraft.qualification.gauntletBracket : null,
        null, qualificationActive && !qualificationReady);

      const originalChampion = spring.find((m) => m.bracketRef.matchId === 'PO_FINAL')?.historicalResult?.winner;
      const champion = this.getSpringChampion(season);
      const substitute = (name) => teamTagKey(name) === teamTagKey(originalChampion) ? champion || '' : name;
      const replaceMsiTeam = originalChampion && teamTagKey(champion) !== teamTagKey(originalChampion);
      let msiBoard = boards[msiStage];
      if (!msiBoard && champion && this.lplSchedule && this.history?.msi?.[season]) {
        const msiLive = buildMsiGroupStandings(msiStage, this.lplSchedule, this.history.msi[season], results, {
          springChampion: champion,
          originalChampion,
        });
        if (msiLive && msiLive.overriddenCount > 0) {
          try { msiBoard = classifyMSIKnockoutAndPool1(season, msiLive.standings); } catch {}
        }
      }
      // The spring champion owns the LPL seat even when a custom MSI ranking was entered.
      const updatedMsi = msiBoard && Object.fromEntries(Object.entries(msiBoard).map(([slot, match]) => {
        if (!match?.matchId) return [slot, match];
        const seed = (entry) => entry?.region === 'LPL' ? { ...entry, teamId: champion || '' } : entry;
        return [slot, { ...match, highSeed: seed(match.highSeed), lowSeed: seed(match.lowSeed) }];
      }));
      this.getDraft({ id: msiStage }).worldsPool1Regions = updatedMsi?.worldsPool1Regions || null;
      run(msiStage, byStage.get(msiStage) || [], updatedMsi, replaceMsiTeam ? (raw) => {
        if (raw.bracketRef.matchId === 'MSI_FINAL') return null;
        const pair = { blue: substitute(raw.blue), red: substitute(raw.red) };
        return pair.blue !== raw.blue || pair.red !== raw.red ? pair : null;
      } : null);
      const worldsRows = byStage.get(worldsStage) || [];
      const worldsGroupRows = worldsRows.filter(worldsGroupOf);
      const worldsKoRows = worldsRows.filter((row) => !worldsGroupOf(row));
      const worldsDraft = this.getDraft({ id: worldsStage });
      const seedStatus = this.getLplWorldsSeedStatus(season, this.history || {});
      const worldsHist = this.history?.worlds?.[season];
      const msiPool1 = this.getDraft({ id: msiStage }).worldsPool1Regions || null;
      if (seedStatus.seed3Confirmed && seedStatus.hasSeedChange && worldsHist?.regional && worldsGroupRows.length) {
        const autoSig = JSON.stringify([season, seedStatus.seeds, msiPool1]);
        if (worldsDraft.autoDrawnSignature !== autoSig) {
          try {
            const effRegional = { ...worldsHist.regional, LPL: seedStatus.seeds };
            const pools = classifyWorldsPools(season, effRegional, msiPool1);
            const pool3 = pools.hasPlayIn
              ? (worldsHist.main?.[2] || []).map((token) => {
                const [reg, id] = String(token).split(':');
                return { region: reg, teamId: reg === 'LPL' ? seedStatus.seed3 : id };
              })
              : pools.mainPool3;
            const autoDraw = drawWorldsMainGroups(pools.mainPool1, pools.mainPool2, pool3, createSeededRng(hashSeed(autoSig)));
            worldsDraft.autoDrawnSignature = autoSig;
            worldsDraft.autoDrawnGroups = autoDraw.groups;
            worldsDraft.autoDrawnMain = autoDraw;
          } catch {
            worldsDraft.autoDrawnGroups = null;
          }
        }
      } else {
        worldsDraft.autoDrawnSignature = null;
        worldsDraft.autoDrawnGroups = null;
        worldsDraft.autoDrawnMain = null;
      }
      if (migrateWorlds && !worldsDraft.appliedGroups && !worldsDraft.forceHistoricalGroups) {
        const recovered = recoverWorldsGroups(worldsGroupRows, previous, previousDerived);
        if (recovered && !sameWorldsGroups(recovered, worldsDraft.autoDrawnGroups)) worldsDraft.appliedGroups = recovered;
      }
      const activeDrawnGroups = worldsDraft.appliedGroups
        || (!worldsDraft.forceHistoricalGroups ? worldsDraft.autoDrawnGroups : null);
      const appliedGroupMap = activeDrawnGroups
        ? mapWorldsGroupsToScheduleOverrides(worldsStage, worldsGroupRows, activeDrawnGroups)
        : null;
      run(worldsStage, worldsGroupRows, null, appliedGroupMap
        ? (raw) => appliedGroupMap[scheduledMatchKey(raw)] || null
        : null);
      worldsDraft.groupStandings = worldsGroupRows.length
        ? buildWorldsGroupStandings(worldsStage, this.lplSchedule, results, {
          drawnGroups: activeDrawnGroups || null,
        })
        : null;
      const gs = worldsDraft.groupStandings;
      if (migrateWorlds && !worldsDraft.knockoutConfirmed && matchesWorldsAdvancers(boards[worldsStage], gs)) {
        worldsDraft.knockoutConfirmed = true;
        worldsDraft.knockoutSignature = gs.advancersSignature;
      }
      let worldsKoBoard = boards[worldsStage];
      if (worldsGroupRows.length) {
        worldsKoBoard = null;
        if (worldsDraft.knockoutConfirmed) {
          const board = boards[worldsStage] ?? worldsDraft.quarters;
          if (gs?.isComplete && worldsDraft.knockoutSignature === gs.advancersSignature && matchesWorldsAdvancers(board, gs)) {
            worldsKoBoard = boards[worldsStage] = worldsDraft.quarters = board;
          } else {
            worldsDraft.knockoutConfirmed = false;
            worldsDraft.knockoutSignature = null;
            worldsDraft.quarters = null;
            delete boards[worldsStage];
          }
        }
      }
      run(worldsStage, worldsKoRows, worldsKoBoard);
    }
    for (const raw of this.lplSchedule) {
      const record = results[raw.id];
      if (record && !record.locked && !resultForMatch(effective(raw), record)) delete results[raw.id];
    }
    config.calendarDrawOverrides = overrides;
    config.calendarDerivedDrawKeys = [...new Set(derived)];
    this.derivedDrawKeys = new Set(derived);
    config.calendarWorldsDecisions = {};
    for (const [stageId, draft] of this.drafts) {
      if (!/^S\d+_WORLDS$/.test(stageId)) continue;
      const decision = {};
      if (draft.appliedGroups) decision.appliedGroups = draft.appliedGroups;
      else if (draft.forceHistoricalGroups) decision.forceHistoricalGroups = true;
      if (draft.knockoutConfirmed && draft.knockoutSignature) decision.knockoutSignature = draft.knockoutSignature;
      if (Object.keys(decision).length) config.calendarWorldsDecisions[stageId] = decision;
    }
  }

  baseSeasonPlaces(season, hist, locked = null) {
    const base = hist?.lplPlaces?.[season] || {};
    const custom = this.seasonState.get(season) || {};
    return {
      spring: { ...(!locked?.spring && custom.spring || base.spring) },
      summer: { ...(!locked?.summer && custom.summer || base.summer) },
    };
  }

  getSeasonPlaces(season, hist = this.history || {}) {
    const places = this.projectedPlaces?.get(season) || this.baseSeasonPlaces(season, hist);
    return { spring: { ...places.spring }, summer: { ...places.summer } };
  }

  setSeasonPlaces(season, split, places) {
    const prev = this.seasonState.get(season) || {};
    this.seasonState.set(season, { ...prev, [split]: { ...places } });
  }

  getSpringChampion(season, hist = this.history || {}) {
    const { spring } = this.getSeasonPlaces(season, hist);
    return Object.entries(spring).find(([, rank]) => Number(rank) === 1)?.[0] || null;
  }

  getLplWorldsSeedStatus(season, hist = this.history || {}) {
    const defaults = hist?.worlds?.[season]?.regional?.LPL || [];
    const summerDraft = this.getDraft({ id: `${season}_SUMMER_PO` });
    const qual = summerDraft?.qualification;
    const seed1 = qual?.seed1?.teamId || defaults[0] || '';
    const seed2 = qual?.seed2?.teamId || defaults[1] || '';
    const regFinalEntry = summerDraft?.projectedEntries?.get('REG_FINAL');
    const regFinalWinner = regFinalEntry?.winner || summerDraft?.winners?.REG_FINAL || '';
    const seed3Confirmed = Boolean(regFinalWinner || (!regFinalEntry?.changed && defaults[2]));
    const seed3 = regFinalWinner || (regFinalEntry?.changed ? '' : (defaults[2] || ''));
    const seeds = [seed1, seed2, seed3].filter(Boolean);
    const hasSeedChange = defaults.length === 3 && seeds.length === 3
      && seeds.some((t, i) => teamTagKey(t) !== teamTagKey(defaults[i]));
    return { seeds, seed1, seed2, seed3, seed3Confirmed, hasSeedChange, defaults };
  }

  getLplWorldsSeeds(season, hist = this.history || {}) {
    return this.getLplWorldsSeedStatus(season, hist).seeds;
  }

  getDefaultMsiStandingsText(season, hist = this.history || {}) {
    const defaults = hist?.msi?.[season] || {};
    if (!Array.isArray(defaults.standings) || !defaults.standings.length) return '';
    const springChamp = this.getSpringChampion(season, hist);
    const list = defaults.standings.map((entry) => {
      const text = typeof entry === 'string' ? entry : `${entry.region}:${entry.teamId}`;
      return springChamp && /^LPL:/i.test(text) ? `LPL:${springChamp}` : text;
    });
    return list.join(' ');
  }

  getRegularStandings(stageId, hist, currentDate = '', matchResults = {}, includeFutureHistorical = false) {
    const groups = hist?.lpl?.[stageId];
    if (!groups || !this.lplSchedule?.length) return null;
    return buildLplRegularStandings(stageId, this.lplSchedule, groups, matchResults || this.lastMatchResults || {}, {
      currentDate,
      includeFutureHistorical,
    });
  }

  renderRegularStandingsTables(board) {
    const groupLabels = {
      groupA: 'A 组（前 4 晋级季后赛）',
      groupB: 'B 组（前 4 晋级季后赛）',
      east: '东部（前 4 晋级季后赛）',
      west: '西部（前 4 晋级季后赛）',
      table: '16 队单榜总榜（前 8 晋级季后赛）',
    };
    return `<div class="mc-cal-reg-grid">${Object.entries(board.groups).map(([key, rows]) => `<div class="mc-cal-reg-group">
      <h4>${esc(groupLabels[key] || key)}</h4>
      <table class="mc-points-table"><thead><tr><th>#</th><th>战队</th><th>积分</th><th>大场</th><th>小场</th><th>净胜</th><th>资格状态</th></tr></thead><tbody>${rows.map((row) => `<tr class="is-${esc(row.qualifyZone.toLowerCase())}"><td>${row.rank}</td><td><b>${esc(row.teamId)}</b></td><td><strong>${row.matchWins}</strong></td><td>${row.matchWins}-${row.matchLosses}</td><td>${row.gameWins}-${row.gameLosses}</td><td><strong>${row.gameDiff > 0 ? `+${row.gameDiff}` : row.gameDiff}</strong></td><td>${esc(row.statusLabel)}</td></tr>`).join('')}</tbody></table>
    </div>`).join('')}</div>`;
  }

  renderSplitRegularBoard(season, split, hist, currentDate, matchResults, includeFutureHistorical = false) {
    const isSummer = split === 'SUMMER';
    const regStageId = `${season}_${isSummer ? 'SUMMER' : 'SPRING'}_REG`;
    const board = this.getRegularStandings(regStageId, hist, currentDate, matchResults, includeFutureHistorical);
    if (!board || board.totalMatches < 10) return '';
    const splitLabel = isSummer ? '夏季常规赛' : '春季常规赛';
    const splitPoLabel = isSummer ? '夏季季后赛' : '春季季后赛';
    const progressText = board.settledMatches === 0
      ? `尚未开赛（0/${board.totalMatches} 场，独立从 0 分起算）`
      : board.settledMatches === board.totalMatches
        ? `常规赛全量结算（${board.settledMatches}/${board.totalMatches} 场）`
        : `截至 ${currentDate || '当前日期'}（已计入 ${board.settledMatches}/${board.totalMatches} 场；未手动改写场次默认采用真实历史胜负）`;
    const overrideNote = board.overriddenCount ? ` · ✍️ 已自定义 ${board.overriddenCount} 场胜负` : '';
    const formatNote = board.groups.table
      ? `S9 不分组单循环：积分总榜前 8 名晋级${splitPoLabel}`
      : `${season} 双分组（${board.groups.east ? '东/西部' : 'A/B 组'}）：各组独立积分前 4 名晋级${splitPoLabel}`;
    return `<div class="mc-hub-card mc-points-card">
      <h3>📊 ${esc(season)} LPL ${splitLabel}积分榜（实时联动日历胜负）</h3>
      <p><small>${esc(progressText)}${esc(overrideNote)}｜${esc(formatNote)}（按大场胜场积分 → 净胜分 → 胜负关系排序）</small></p>
      ${this.renderRegularStandingsTables(board)}
    </div>`;
  }

  renderAnnualRegularBoard(stage, hist, currentDate, matchResults, forceShow = false) {
    const phase = stage.id.slice(3);
    if (!forceShow && !['SUMMER_REG', 'SUMMER_PO', 'WORLDS'].includes(phase)) return '';
    if (!this.lplSchedule?.length || !hist?.lpl) return '';
    const effectiveCutoff = ['SPRING_REG', 'SUMMER_REG'].includes(phase) ? (currentDate || this.selectedDate || '') : '';
    const board = buildLplAnnualRegularStandings(stage.season, this.lplSchedule, hist.lpl, matchResults || this.lastMatchResults || {}, {
      currentDate: effectiveCutoff,
    });
    if (!board || !board.rows.length) return '';
    const overrideNote = board.overriddenCount ? ` · ✍️ 含 ${board.overriddenCount} 场自定义胜负` : '';
    const rowsHtml = board.rows.map((r) => `<tr><td>${r.rank}</td><td><b>${esc(r.displayLabel)}</b></td><td>${r.springMatchWins}-${r.springMatchLosses}</td><td>${r.summerMatchWins}-${r.summerMatchLosses}</td><td><strong>${r.totalMatchWins}-${r.totalMatchLosses}</strong></td><td>${r.totalGameWins}-${r.totalGameLosses}</td><td><strong>${r.totalGameDiff > 0 ? `+${r.totalGameDiff}` : r.totalGameDiff}</strong></td></tr>`).join('');
    return `<div class="mc-hub-card mc-points-card">
      <h3>📈 ${esc(stage.season)} LPL 春夏常规赛累计战绩榜（与春季赛实时累积）</h3>
      <p><small>春季 ${board.springSettled}/${board.springTotal} 场 ＋ 夏季 ${board.summerSettled}/${board.summerTotal} 场${esc(overrideNote)}｜已自动继承季中更名席位（如 S6 QG→NB/EPA→GT/HYG→SAT、S7 QG→JDG、S9 TOP→TES/SS→LNG/SDG→DMO）。</small></p>
      <table class="mc-points-table"><thead><tr><th>#</th><th>战队</th><th>春季大场</th><th>夏季大场</th><th>全年大场</th><th>全年小场</th><th>全年净胜</th></tr></thead><tbody>${rowsHtml}</tbody></table>
    </div>`;
  }

  renderPointsHub(stage, hist, effectiveDate, matchResults) {
    const phase = stage.id.slice(3);
    const defaultView = phase.startsWith('SUMMER') ? 'summer' : phase === 'WORLDS' ? 'total' : 'spring';
    const activeView = ['spring', 'summer', 'total'].includes(this.pointsView) ? this.pointsView : defaultView;
    const springFull = !['SPRING_REG'].includes(phase);
    const summerFull = ['SUMMER_PO', 'WORLDS'].includes(phase);
    const springBoard = this.renderSplitRegularBoard(stage.season, 'SPRING', hist, effectiveDate, matchResults, springFull);
    const summerBoard = this.renderSplitRegularBoard(stage.season, 'SUMMER', hist, effectiveDate, matchResults, summerFull);
    const worldsPointsBoard = this.renderLplPointsBoard(stage, hist, effectiveDate);
    const annualRegBoard = this.renderAnnualRegularBoard(stage, hist, effectiveDate, matchResults, true);
    if (!springBoard && !summerBoard) return `${worldsPointsBoard || ''}`;
    const tabs = [
      ['spring', `🌸 ${stage.season} 春季赛积分榜`],
      ['summer', `☀️ ${stage.season} 夏季赛积分榜`],
      ['total', `🏆 ${stage.season} 全年总积分榜`],
    ];
    return `<div class="mc-points-hub">
      <div class="mc-points-tabs" role="tablist" aria-label="赛季积分榜切换">
        ${tabs.map(([id, label]) => `<button type="button" role="tab" class="mc-points-tab ${activeView === id ? 'is-active' : ''}" data-cal-points-view="${id}" aria-selected="${activeView === id}">${esc(label)}</button>`).join('')}
      </div>
      <div class="mc-points-panel" data-cal-points-panel="spring" ${activeView === 'spring' ? '' : 'hidden'}>${springBoard || '<p class="mc-syscal-empty">暂无春季常规赛赛程数据。</p>'}</div>
      <div class="mc-points-panel" data-cal-points-panel="summer" ${activeView === 'summer' ? '' : 'hidden'}>${summerBoard || '<p class="mc-syscal-empty">暂无夏季常规赛赛程数据。</p>'}</div>
      <div class="mc-points-panel" data-cal-points-panel="total" ${activeView === 'total' ? '' : 'hidden'}>${worldsPointsBoard || ''}${annualRegBoard || ''}</div>
    </div>`;
  }

  renderLplPointsBoard(stage, hist, currentDate) {
    const { spring, summer } = this.getSeasonPlaces(stage.season, hist);
    if (!Object.keys(spring).length && !Object.keys(summer).length) return '';
    let board;
    try {
      board = buildLplSeasonPointsStandings(stage.season, spring, summer, { currentDate: currentDate || this.selectedDate || '' });
    } catch {
      return '';
    }
    const ruleText = stage.season === 'S9'
      ? 'S9 规则：常规赛单榜前 8 晋级季后赛；夏冠直通 1 号种子，全年总积分第 1 锁定 2 号种子，积分 3–5 名打冒泡赛。'
      : stage.season === 'S6'
        ? 'S6 规则：A/B 组各前 4 晋级季后赛（300 分制）；夏冠为 1 号种子，总积分第 1 为 2 号种子，积分 3–6 名打 4 队冒泡赛。'
        : `${stage.season} 规则：${stage.season === 'S8' ? '东/西部' : 'A/B 组'}各前 4 晋级季后赛（90 分制，夏季同分优先）；夏冠为 1 号种子，总积分第 1 为 2 号种子，积分 3–5 名打 3 队冒泡赛。`;
    const rowsHtml = board.rows.length
      ? `<table class="mc-points-table"><thead><tr><th>#</th><th>战队</th><th>春季分</th><th>夏季分</th><th>总积分</th><th>资格状态</th></tr></thead><tbody>${board.rows.map((row, idx) => `<tr class="is-${esc(row.status.toLowerCase())}"><td>${idx + 1}</td><td><b>${esc(row.teamId)}</b></td><td>${esc(row.springPoints)}</td><td>${esc(row.summerPoints)}</td><td><strong>${esc(row.totalPoints)}</strong></td><td>${esc(row.statusLabel)}</td></tr>`).join('')}</tbody></table>`
      : `<p class="mc-syscal-empty">当前日期处于春季赛阶段，春决落幕后将自动结算春季赛积分并确定 MSI 出征冠军。</p>`;
    const summaryBanner = board.phase === 'POST_SUMMER'
      ? `<div class="mc-points-summary"><span>🥇 一号种子：<b>${esc(board.seed1.teamId)}</b>（夏冠）</span><span>🥈 二号种子：<b>${esc(board.seed2.teamId)}</b>（总积分 ${board.seed2.points.totalPoints}）</span><span>🔥 冒泡赛：<b>${esc(board.gauntletContenders.map((t) => t.teamId).join(' → '))}</b></span></div>`
      : board.phase === 'POST_SPRING' && board.springChampion
        ? `<div class="mc-points-summary"><span>🏆 春季赛冠军：<b>${esc(board.springChampion)}</b>（默认代表 LPL 出征 ${esc(stage.season)} MSI）</span></div>`
        : '';
    return `<div class="mc-hub-card mc-points-card">
      <h3>🏆 ${esc(stage.season)} LPL 全年世界赛总积分榜（随日历时间自动变动）</h3>
      <p><small>${esc(board.phaseLabel)}｜${esc(ruleText)}</small></p>
      ${summaryBanner}
      ${rowsHtml}
    </div>`;
  }

  renderMetaAndMechanicsPanel(stage, stagePool, effectiveDate) {
    const rift = resolveActiveRiftMechanics(effectiveDate, stage);
    const activeRealm = PATCH_REALMS[this.metaRealm] ? this.metaRealm : 'TR';
    const realmOrder = ['PBE', 'TR', 'CN', 'KR'];
    const activeRealms = getActiveRealmPatches(effectiveDate || this.selectedDate, stage);
    const realmState = activeRealms[activeRealm];
    const realmMeta = PATCH_REALMS[activeRealm];
    const champions = Object.values(stagePool?.byId || {});
    const statusDate = effectiveDate || this.selectedDate;
    const realmActiveOrdinal = patchToOrdinal(realmState.patch);
    const realmLocked = activeRealm === 'TR' && (realmState.isLocked || realmState.isCustomOverride);
    const roleIcons = { Top: '🛡️', Jungle: '🌲', Mid: '🔮', ADC: '🏹', Support: '✨' };
    const sysStageForDate = (d) => `${yearSeason(Number(d.slice(0, 4)))}_${phaseForMonth(Number(d.slice(5, 7)))}`;

    const renderChampPill = (c, tierBadge = '') => {
      const tip = [
        c.name_cn,
        c.active_form ? `当期形态：${c.active_form}` : '',
        c.disabled_reason || c.active_form_note || '',
      ].filter(Boolean).join(' ｜ ');
      const tierCls = tierBadge ? `is-tier-${tierBadge === 'T0+' ? 't0p' : tierBadge.toLowerCase()}` : '';
      return `<span class="mc-meta-champ-pill ${tierCls} ${c.status === 'EVENT_DISABLED' ? 'is-disabled' : ''}" title="${esc(tip)}">${c.icon_url ? `<img src="${esc(c.icon_url)}" alt="" width="24" height="24" loading="lazy" />` : ''}<span>${esc(c.name_cn)}</span>${tierBadge ? `<em>${esc(tierBadge)}</em>` : ''}</span>`;
    };

    const disabledChamps = champions.filter((c) => c.status === 'EVENT_DISABLED');
    const nuclearChamps = champions.filter((c) => c.status === 'AVAILABLE' && c.best_tier === 'T0+');
    const availableCount = stagePool?.availableCount ?? champions.filter((c) => c.status === 'AVAILABLE').length;
    const disabledCount = stagePool?.eventDisabledCount ?? disabledChamps.length;
    const unreleasedCount = stagePool?.unreleasedCount ?? champions.filter((c) => c.status === 'NOT_RELEASED').length;

    const realmSubtabBarHtml = `<div class="mc-meta-realm-bar" role="tablist" aria-label="四服版本子页切换">
      ${realmOrder.map((rKey) => {
        const rm = PATCH_REALMS[rKey];
        const st = activeRealms[rKey];
        const isAct = activeRealm === rKey;
        return `<button type="button" role="tab" class="mc-meta-realm-tab ${rm.cls} ${isAct ? 'is-active' : ''}" data-cal-meta-realm="${rKey}" aria-selected="${isAct}">
          <span>${rm.icon} ${esc(rm.label)}</span>
          <small>Patch ${esc(st.patch)}${st.isLocked ? ' 🔒' : ''}</small>
        </button>`;
      }).join('')}
    </div>`;

    const realmCompareStripHtml = `<div class="mc-realm-compare-strip" data-cal-active-meta-realm="${activeRealm}">
      <div class="mc-realm-focus-summary ${realmMeta.cls}">
        <strong>${realmMeta.icon} 当前子页：${esc(realmMeta.label)} · Patch ${esc(realmState.patch)}${realmState.isLocked ? ` 🔒（${esc(realmState.lockLabel)}锁版）` : ''}</strong>
        <small>生效日期：${esc(realmState.sinceDate)} ｜ ${esc(realmMeta.desc)}</small>
      </div>
      <div class="mc-realm-compare-pills">
        ${realmOrder.map((rKey) => {
          const rm = PATCH_REALMS[rKey];
          const st = activeRealms[rKey];
          return `<span class="mc-realm-pill ${rm.cls} ${rKey === activeRealm ? 'is-current' : ''}${st.isLocked ? ' is-locked' : ''}">${rm.icon} <b>${esc(rm.label)}</b> <em>${esc(st.patch)}${st.isLocked ? ' 🔒' : ''}</em><small>${esc(st.sinceDate.slice(5))}</small></span>`;
        }).join('')}
      </div>
    </div>`;

    const overviewHtml = `<div class="mc-hub-card mc-meta-overview-card">
      ${realmSubtabBarHtml}
      ${realmCompareStripHtml}
      <div class="mc-meta-overview-top">
        <div>
          <h3>⚡ ${esc(stage.stage_name)} · 英雄梯度与召唤师峡谷版本机制</h3>
          <p class="mc-meta-lead">${effectiveDate ? `${esc(effectiveDate)} · ` : ''}客户端 ${esc(rift.publicPatch || rift.effectivePatch)} · 比赛服机制 ${esc(rift.effectivePatch)} · 梯度快照 ${esc(stage.patch)} · ${esc(realmMeta.label)} ${esc(realmState.patch)}${realmState.isLocked ? ` 🔒（${esc(realmState.lockLabel || '锁版')}）` : ''}${rift.isTournamentLocked ? ` <span class="mc-rift-lock-pill">🔒 大赛锁版本 Patch ${esc(rift.effectivePatch)}</span>` : ''} · ${esc(stage.draft_rule === '6ban' ? 'S6 经典 6-Ban' : '两阶段 10-Ban')} ｜ ${esc(stage.landmark_notes || '')}</p>
        </div>
        <div class="mc-meta-stat-strip">
          <span class="mc-meta-stat-pill"><b>${availableCount}</b><small>可登场英雄</small></span>
          <span class="mc-meta-stat-pill is-warn"><b>${disabledCount}</b><small>赛场禁用</small></span>
          <span class="mc-meta-stat-pill"><b>${unreleasedCount}</b><small>未上线隐藏</small></span>
          <span class="mc-meta-stat-pill is-accent"><b>${rift.appliedEvents.length}</b><small>累计机制记录</small></span>
        </div>
      </div>

      <div class="mc-rift-mech-grid" aria-label="当期生效峡谷四大机制与装备符文法则">
        <article class="mc-rift-mech-card is-sys-item-rune">
          <header class="mc-rift-mech-head">
            <span class="mc-cal-sys-badge is-sys-item-rune">⚔️ 装备与符文调整</span>
            <small>最近更新 ${esc(rift.itemRune.activePatch)}</small>
          </header>
          <strong class="mc-rift-mech-headline">${esc(rift.itemRune.headline)}</strong>
          <ul class="mc-rift-mech-list">
            <li><span>基石与天赋</span><p>${esc(rift.itemRune.keystoneRule)}</p></li>
            <li><span>核心装备生态</span><p>${esc(rift.itemRune.coreItemRule)}</p></li>
            <li><span>辅助与功能装</span><p>${esc(rift.itemRune.supportAndUtilityRule)}</p></li>
          </ul>
        </article>

        <article class="mc-rift-mech-card is-sys-neutral">
          <header class="mc-rift-mech-head">
            <span class="mc-cal-sys-badge is-sys-neutral">🐉 中立资源改动</span>
            <small>最近更新 ${esc(rift.neutral.activePatch)}</small>
          </header>
          <strong class="mc-rift-mech-headline">${esc(rift.neutral.headline)}</strong>
          <ul class="mc-rift-mech-list">
            <li><span>巨龙体系</span><p>${esc(rift.neutral.dragonRule)}</p></li>
            <li><span>峡谷先锋</span><p>${esc(rift.neutral.heraldRule)}</p></li>
            <li><span>纳什男爵</span><p>${esc(rift.neutral.baronRule)}</p></li>
          </ul>
        </article>

        <article class="mc-rift-mech-card is-sys-turret">
          <header class="mc-rift-mech-head">
            <span class="mc-cal-sys-badge is-sys-turret">🗼 防御塔机制改动</span>
            <small>最近更新 ${esc(rift.turret.activePatch)}</small>
          </header>
          <strong class="mc-rift-mech-headline">${esc(rift.turret.headline)}</strong>
          <ul class="mc-rift-mech-list">
            <li><span>外塔镀层</span><p>${esc(rift.turret.platingRule)}</p></li>
            <li><span>一血塔赏金</span><p>${esc(rift.turret.firstBrickRule)}</p></li>
            <li><span>城防与换线</span><p>${esc(rift.turret.fortificationRule)}</p></li>
            <li><span>二塔与高地</span><p>${esc(rift.turret.innerInhibRule)}</p></li>
          </ul>
        </article>

        <article class="mc-rift-mech-card is-sys-jungle">
          <header class="mc-rift-mech-head">
            <span class="mc-cal-sys-badge is-sys-jungle">🌲 野区资源改动</span>
            <small>最近更新 ${esc(rift.jungle.activePatch)}</small>
          </header>
          <strong class="mc-rift-mech-headline">${esc(rift.jungle.headline)}</strong>
          <ul class="mc-rift-mech-list">
            <li><span>河道迅捷蟹</span><p>${esc(rift.jungle.scuttleRule)}</p></li>
            <li><span>刷野与植物</span><p>${esc(rift.jungle.campRespawnRule)}</p></li>
            <li><span>视野与打野刀</span><p>${esc(rift.jungle.visionAndItemRule)}</p></li>
          </ul>
        </article>
      </div>
    </div>`;

    const roleColumnsHtml = Object.entries(roles).map(([role, label]) => {
      const tierBlocks = ['T0+', 'T0', 'T1', 'T2'].map((tier) => {
        const list = champions.filter((c) => c.status === 'AVAILABLE' && c.role_tiers?.[role] === tier);
        if (!list.length) return '';
        const tierKey = tier === 'T0+' ? 't0p' : tier.toLowerCase();
        return `<div class="mc-meta-tier-row">
          <span class="mc-meta-tier-tag is-${tierKey}">${esc(tier)}</span>
          <div class="mc-meta-tier-pills">${list.map((c) => renderChampPill(c)).join('')}</div>
        </div>`;
      }).filter(Boolean).join('');
      return `<div class="mc-meta-role-col">
        <div class="mc-meta-role-head">${roleIcons[role] || '⚔️'} <b>${esc(label)}</b></div>
        ${tierBlocks || '<p class="mc-syscal-empty">暂无梯度标注</p>'}
      </div>`;
    }).join('');

    const sEvents = getChampionEventsForSeason(stage.season);
    const seasonChampSummaryHtml = sEvents.length ? (() => {
      const newList = sEvents.filter((e) => e.type === 'NEW_RELEASE');
      const reworkList = sEvents.filter((e) => e.type === 'REWORK');
      const disList = sEvents.filter((e) => e.type === 'EVENT_DISABLED');
      return `<div class="mc-cal-champ-timeline-summary">
        <p><b>🆕 ${esc(stage.season)} 新英雄上线与解禁：</b>${newList.map((e) => `${esc(e.nameCn)}（上线 ${esc(e.date.slice(5))} / 解禁 ${esc((e.unlockDate || e.date).slice(5))}）`).join(' · ')}</p>
        <p><b>🔧 ${esc(stage.season)} 重做英雄：</b>${reworkList.length ? reworkList.map((e) => `${esc(e.nameCn)}（${esc(e.patch)} · ${esc(e.date.slice(5))}）`).join(' · ') : '无'}</p>
        <p><b>🚫 ${esc(stage.season)} 官方赛事禁用：</b>${disList.length ? disList.map((e) => `${esc(e.nameCn)}（${esc(e.patch)} · ${esc(e.date.slice(5))}~${esc((e.endDate || e.date).slice(5))}）`).join(' · ') : '无'}</p>
      </div>`;
    })() : '';

    const heroTierCardHtml = `<div class="mc-hub-card mc-meta-card">
      <h3>🏅 ${esc(stage.stage_name)} · 五路英雄梯度榜与禁选生态</h3>
      <div class="mc-meta-spotlight-bar">
        <div class="mc-meta-spotlight-box is-nuclear">
          <span class="mc-meta-spotlight-label">🔥 版本核弹 T0+（非 Ban 必选）</span>
          <div class="mc-meta-tier-pills">${nuclearChamps.length ? nuclearChamps.map((c) => renderChampPill(c, 'T0+')).join('') : '<small class="mc-meta-none">当前赛段无单独核弹级 T0+</small>'}</div>
        </div>
        <div class="mc-meta-spotlight-box is-ban">
          <span class="mc-meta-spotlight-label">🚫 官方赛事 / 赛场冷却默认禁用</span>
          <div class="mc-meta-tier-pills">${disabledChamps.length ? disabledChamps.map((c) => renderChampPill(c)).join('') : '<small class="mc-meta-none">当前日期无默认禁用英雄</small>'}</div>
        </div>
      </div>
      <div class="mc-meta-tier-grid">${roleColumnsHtml}</div>
      ${seasonChampSummaryHtml}
    </div>`;

    const activeCat = ['ALL', 'ITEM_RUNE', 'NEUTRAL_OBJECTIVE', 'TURRET_MECHANIC', 'JUNGLE_RESOURCE'].includes(this.metaSysCategory)
      ? this.metaSysCategory
      : 'ALL';
    const activeScope = ['SEASON', 'ALL'].includes(this.metaSysScope) ? this.metaSysScope : 'SEASON';
    const catTabs = [
      ['ALL', '🗺️ 全部合并大类'],
      ['ITEM_RUNE', '⚔️ 装备符文'],
      ['NEUTRAL_OBJECTIVE', '🐉 中立资源'],
      ['TURRET_MECHANIC', '🗼 防御塔'],
      ['JUNGLE_RESOURCE', '🌲 野区资源'],
    ];
    const scopeTabs = [
      ['SEASON', `${stage.season} 当季`],
      ['ALL', 'S6–S9 全周期'],
    ];
    const matchesFilter = (ev) => (activeScope === 'ALL' || ev.season === stage.season)
      && (activeCat === 'ALL' || ev.category === activeCat);
    const eventsWithRealmDate = SYSTEM_PATCH_EVENTS.map((ev) => ({
      ev,
      realmDate: getRealmDateForPatch(activeRealm, ev.patch, ev.hotfix ? ev.date : ''),
    })).sort((a, b) => a.realmDate.localeCompare(b.realmDate) || a.ev.date.localeCompare(b.ev.date));
    const visibleCount = eventsWithRealmDate.filter(({ ev }) => matchesFilter(ev)).length;

    const chronicleItemsHtml = eventsWithRealmDate.map(({ ev, realmDate }) => {
      const cat = SYSTEM_PATCH_CATEGORIES[ev.category] || { icon: '🗺️', label: ev.category, cls: '' };
      const isVisible = matchesFilter(ev);
      const evOrdinal = patchToOrdinal(ev.patch);
      // 只按当前所选服务器的生效版本和该服上线日判定；国际赛锁版只影响比赛服 TR。
      // 使用完整补丁序数（9.24b > 9.24），且任何事件都不能早于该服实际生效日。
      const isApplied = Boolean(statusDate)
        && realmDate <= statusDate
        && evOrdinal <= realmActiveOrdinal;
      const isLockedOut = !isApplied && Boolean(statusDate) && realmLocked
        && evOrdinal > realmActiveOrdinal && (realmDate <= statusDate || ev.date <= statusDate);
      const statusCls = isApplied ? 'is-applied' : isLockedOut ? 'is-locked' : 'is-future';
      const statusText = isApplied ? '已计入历史' : isLockedOut ? '🔒 锁定版本未启用' : '⏳ 后续版本实装';
      return `<article class="mc-sys-chronicle-item ${cat.cls} ${statusCls}" data-cal-sys-item data-sys-id="${esc(ev.id)}" data-sys-cat="${esc(ev.category)}" data-sys-season="${esc(ev.season)}" data-sys-realm="${activeRealm}" ${isVisible ? '' : 'hidden'}>
        <div class="mc-sys-chronicle-head">
          <div class="mc-sys-chronicle-badges">
            <span class="mc-cal-sys-badge ${cat.cls}">${cat.icon} ${esc(cat.label)}</span>
            <span class="mc-sys-patch-tag">${esc(ev.season)} · Patch ${esc(ev.patch)}</span>
            <span class="mc-sys-date-tag ${realmMeta.cls}">${realmMeta.icon} ${esc(realmMeta.label)} ${esc(realmDate)}${ev.hotfix ? ' 热修' : ''}</span>${patchSource(ev.patch)}
            <span class="mc-sys-status-tag ${statusCls}">${statusText}</span>
          </div>
          <button type="button" class="mc-tool-btn mc-sys-jump-btn" data-cal-jump-sys-date="${esc(realmDate)}" data-cal-jump-sys-stage="${esc(sysStageForDate(realmDate))}">📅 在日历定位</button>
        </div>
        <h4>${esc(ev.title)}</h4>
        <p class="mc-cal-sys-summary">${esc(ev.summary)}</p>
        <p class="mc-cal-sys-impact">🎯 战术与职业生态影响：${esc(ev.impact)}</p>
      </article>`;
    }).join('');

    const chronicleCardHtml = `<div class="mc-hub-card mc-meta-chronicle-card" data-cal-meta-current-season="${esc(stage.season)}">
      <div class="mc-sys-chronicle-toolbar">
        <div>
          <h3>📜 峡谷机制与装备符文编年史（${esc(realmMeta.fullLabel)}）</h3>
          <p><small>按当前所选服务器（${esc(realmMeta.label)}）上线/启用日展示合并大类（装备符文 / 中立资源 / 防御塔 / 野区）；点击「📅 在日历定位」直接跳转到该服日历日期（当前筛选共 <strong data-cal-sys-count>${visibleCount}</strong> 条）。</small></p>
        </div>
        <div class="mc-sys-filter-controls">
          <div class="mc-sys-filter-group" role="group" aria-label="机制分类筛选">
            ${catTabs.map(([id, label]) => `<button type="button" class="mc-cal-subtab ${activeCat === id ? 'is-active' : ''}" data-cal-meta-cat="${id}" aria-pressed="${activeCat === id}">${esc(label)}</button>`).join('')}
          </div>
          <div class="mc-sys-filter-group" role="group" aria-label="赛季范围切换">
            ${scopeTabs.map(([id, label]) => `<button type="button" class="mc-cal-subtab ${activeScope === id ? 'is-active' : ''}" data-cal-meta-scope="${id}" aria-pressed="${activeScope === id}">${esc(label)}</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="mc-sys-chronicle-list">
        ${chronicleItemsHtml}
        <p class="mc-syscal-empty" data-cal-sys-empty ${visibleCount > 0 ? 'hidden' : ''}>当前赛季该分类下无新增独立改版节点（当期持续生效法则见上方四大机制看板，可点击右侧「S6–S9 全周期」查看跨赛季完整脉络）。</p>
      </div>
    </div>`;

    return `${overviewHtml}${heroTierCardHtml}${chronicleCardHtml}`;
  }

  render(stage, stagePool, teamOverrides = {}, currentDate = null, drawOverrides = {}, matchResults = {}, careerMode = null, dateControlHtml = '', careerView = null, { lazyPanels = false, displayFilters = undefined, customCasterMilestones = [] } = {}) {
    if (displayFilters !== undefined) {
      this.displayFilters = normalizeCalendarDisplayFilters(displayFilters);
    }
    this.renderedCustomCasterMilestones = Array.isArray(customCasterMilestones) ? customCasterMilestones : [];
    const phase = stage.id.slice(3);
    const previewing = Boolean(careerView && careerView.date !== currentDate);
    this.renderedStage = stage;
    this.renderedStagePool = stagePool;
    this.renderedTeamOverrides = teamOverrides;
    this.renderedDate = currentDate || this.selectedDate || '';
    this.renderedDateControlHtml = dateControlHtml;
    this.renderedCareerView = careerView;
    this.renderedOptions = { lazyPanels, customCasterMilestones: this.renderedCustomCasterMilestones };
    this.careerMode = careerMode;
    this.viewingCareerDate = previewing;
    const active = !previewing && ['calendar', 'points', 'meta', 'draw'].includes(this.subTab) ? this.subTab : 'calendar';
    const renderCalendarPanel = !lazyPanels || active === 'calendar';
    const renderPointsPanel = !previewing && (!lazyPanels || active === 'points');
    const renderMetaPanel = !previewing && (!lazyPanels || active === 'meta');
    const renderDrawPanel = !previewing && (!lazyPanels || active === 'draw');
    const draft = previewing ? null : this.getDraft(stage);
    const hist = this.history || {};
    this.lastDrawOverrides = drawOverrides || {};
    this.lastMatchResults = matchResults || {};
    const calHtml = renderCalendarPanel ? this.renderSystemCalendar(stage, teamOverrides, currentDate, drawOverrides, matchResults, careerMode, careerView, this.renderedCustomCasterMilestones) : '';
    const effectiveDate = currentDate || this.selectedDate || '';
    const pointsHub = renderPointsPanel ? this.renderPointsHub(stage, hist, effectiveDate, matchResults) : '';
    const standalonePointsHtml = renderPointsPanel
      ? (pointsHub || `<div class="mc-hub-card mc-points-card"><h3>🏆 ${esc(stage.season)} 赛事积分榜</h3><p class="mc-syscal-empty">正在载入赛季积分与赛程数据，或当前上下文尚未注入赛程表…</p></div>`)
      : '';
    const metaPanelHtml = renderMetaPanel ? this.renderMetaAndMechanicsPanel(stage, stagePool, effectiveDate) : '';
    const annualRegBoard = renderDrawPanel && phase.endsWith('_REG') ? this.renderAnnualRegularBoard(stage, hist, effectiveDate, matchResults) : '';
    const right = !renderDrawPanel ? '' : phase.endsWith('_REG') ? `${this.renderRegular(stage, draft, hist, effectiveDate, matchResults)}${annualRegBoard || ''}` : phase.endsWith('_PO')
      ? this.renderPlayoffs(stage, draft, hist, phase === 'SUMMER_PO') : phase === 'MSI' ? this.renderMSI(stage, draft, hist) : this.renderWorlds(stage, draft, hist);

    const drawTabLabel = phase.endsWith('_REG') ? '📋 常规赛与对阵' : phase.endsWith('_PO') ? '🔥 季后赛与冒泡' : phase === 'MSI' ? '🟣 MSI 对阵' : '🎲 世界赛抽签';
    const subTabs = [
      ['calendar', '📅 赛程日历'],
      ['points', '🏆 赛事积分榜'],
      ['meta', '⚡ 英雄梯度与版本机制'],
      ['draw', drawTabLabel],
    ];
    const subTabBar = `<div class="mc-cal-topbar${active === 'calendar' ? ' is-on-calendar' : ''}">
      <div class="mc-cal-subtabs" role="tablist" aria-label="日历板块视图">${subTabs.map(([id, label]) => `<button type="button" role="tab" class="mc-cal-subtab ${active === id ? 'is-active' : ''}" data-cal-subtab="${id}" aria-selected="${active === id}"${previewing && id !== 'calendar' ? ' disabled title="请先返回当前生涯日或跳转到预览日"' : ''}>${label}</button>`).join('')}</div>
      ${dateControlHtml ? `<div class="mc-cal-date-slot">${dateControlHtml}</div>` : ''}
    </div>`;

    return `<section class="mc-cal-workspace" aria-label="日历与抽签">
      ${subTabBar}
      <div class="mc-cal-panel" data-cal-panel="calendar" ${renderCalendarPanel ? '' : 'data-cal-panel-lazy="true" '}${active === 'calendar' ? '' : 'hidden'}>${calHtml}</div>
      <div class="mc-cal-panel" data-cal-panel="points" ${renderPointsPanel ? '' : 'data-cal-panel-lazy="true" '}${active === 'points' ? '' : 'hidden'}>
        ${renderPointsPanel ? `<div class="mc-cal-stack">${standalonePointsHtml}</div>` : ''}
      </div>
      <div class="mc-cal-panel" data-cal-panel="meta" ${renderMetaPanel ? '' : 'data-cal-panel-lazy="true" '}${active === 'meta' ? '' : 'hidden'}>
        ${renderMetaPanel ? `<div class="mc-cal-stack">${metaPanelHtml}</div>` : ''}
      </div>
      <div class="mc-cal-panel" data-cal-panel="draw" ${renderDrawPanel ? '' : 'data-cal-panel-lazy="true" '}${active === 'draw' ? '' : 'hidden'}>
        ${renderDrawPanel ? `<div class="mc-cal-stack">${right}</div>` : ''}
      </div>
    </section>`;
  }

  renderRegular(stage, draft, hist, currentDate = '', matchResults = {}) {
    const structured = hist.lpl?.[stage.id];
    const liveBoard = this.getRegularStandings(stage.id, hist, currentDate, matchResults, false);
    const hasFullSchedule = Boolean(liveBoard && liveBoard.totalMatches >= 10);
    const fallback = [...new Set(this.worldbookPresets.filter((p) => p.region === 'LPL' && isPresetAvailable(p, stage)).map((p) => p.team_tag))].sort();
    const keys = { groupA: 'A 组', groupB: 'B 组', east: '东部', west: '西部', table: '总榜' };
    const cutlineNote = stage.season === 'S9'
      ? 'S9 常规赛单循环：总榜前 8 名晋级季后赛。'
      : `${stage.season} 常规赛双分组：${stage.season === 'S8' ? '东/西部' : 'A/B 组'}各前 4 名晋级季后赛（共 8 队）。`;
    const pick = (side, label) => `<label>${label}<select class="mc-select" data-cal-field="reg${side}"><option value="">请选择</option>${(structured ? Object.values(structured).flat() : fallback).map((name) => `<option${draft.fields[`reg${side}`] === name ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
    const standingsHtml = hasFullSchedule
      ? `<p><small>截至 ${esc(currentDate || '当前日期')}（已计入 ${liveBoard.settledMatches}/${liveBoard.totalMatches} 场，常规赛对阵锁定、支持在日历中自定义胜负${liveBoard.overriddenCount ? ` · 已自定义 ${liveBoard.overriddenCount} 场` : ''}）</small></p>${this.renderRegularStandingsTables(liveBoard)}`
      : structured
        ? Object.entries(structured).map(([key, order]) => `<div><strong>${keys[key]}</strong><ol>${order.map((name) => `<li>${esc(name)}</li>`).join('')}</ol></div>`).join('')
        : `<p>没有已核对的排名表；下列只是本赛段档案，不代表排名。</p><p>${esc(fallback.join(' · '))}</p>`;
    return `<div class="mc-hub-card mc-draw-stage-card"><div class="mc-draw-hero is-reg"><div><h3>${hasFullSchedule ? '📊 LPL 常规赛实时积分榜' : 'LPL 历史常规赛'}</h3><p>${esc(cutlineNote)}</p></div><span class="mc-draw-hero-pill">${esc(stage.season)} · Patch ${esc(stage.patch)}</span></div>${standingsHtml}
      <div class="mc-draw-vs-bar">${pick('Blue', '<span class="mc-side-pill is-blue">蓝方</span>')}<span class="mc-draw-vs-badge">VS</span>${pick('Red', '<span class="mc-side-pill is-red">红方</span>')}${action('regular-pair', '⚔️ 载入选中对阵')}</div>${draft.error ? `<p role="alert" class="mc-draw-alert">${esc(draft.error)}</p>` : ''}</div>`;
  }

  playoffInput(stage, draft, hist, key) {
    const regular = stage.id.replace(/_PO$/, '_REG');
    const live = key !== 'lck' ? this.getRegularStandings(regular, hist, '', this.lastMatchResults, true) : null;
    const standings = (live && live.totalMatches >= 10 && live.overriddenCount > 0 ? live.computedStandings?.[key] : null)
      || hist.lpl?.[regular]?.[key] || [];
    return draft.fields[key] ?? (key === 'lck' ? (hist.lck?.[regular] || []).join(' ') : standings.join(' '));
  }

  renderPlayoffs(stage, draft, hist, summer) {
    const useLck = draft.fields.league === 'LCK';
    const labels = useLck ? { lck: 'LCK 常规赛前五' } : stage.season === 'S9' ? { table: 'LPL 总榜（前八晋级）' }
      : stage.season === 'S8' ? { east: '东部由高到低（前四晋级）', west: '西部由高到低（前四晋级）' } : { groupA: 'A 组由高到低（前四晋级）', groupB: 'B 组由高到低（前四晋级）' };
    const error = (name) => draft.errors?.[name] ? `<p role="alert">${esc(draft.errors[name])}</p>` : '';
    const seasonPlaces = this.getSeasonPlaces(stage.season, hist);

    // 默认按真实常规赛积分自动展开季后赛对阵树（S6-S8 AB/东西部各前4，S9 单榜前8），无需先手动点击
    if (!draft.manualBracket && (!draft.bracket || draft.autoBracket) && !draft.errors?.playoffs && !useLck) {
      const regular = stage.id.replace(/_PO$/, '_REG');
      const live = this.getRegularStandings(regular, hist, '', this.lastMatchResults, true);
      const raw = (live && live.totalMatches >= 10 && live.overriddenCount > 0 ? live.computedStandings : null)
        || hist.lpl?.[regular];
      if (raw) {
        try {
          draft.bracket = classifyLPLPlayoffBracket(stage.season, raw, { split: summer ? 'summer' : 'spring' });
          draft.autoBracket = true;
        } catch { /* ignore */ }
      }
    }
    if (summer && !this.projectedPlaces && !draft.qualification && !draft.errors?.qualification && Object.keys(seasonPlaces.summer).length) {
      try {
        draft.qualification = classifyLPLWorldsQualification(stage.season, seasonPlaces.spring, seasonPlaces.summer);
      } catch { /* ignore */ }
    }

    const playoffRuleHint = useLck
      ? 'LCK 经典前 5 冒泡挑战赛。'
      : stage.season === 'S9'
        ? 'S9 真实赛制：常规赛总榜前 8 晋级双阶梯季后赛（取消 1:0 让分）；选择晋级胜者可实时联动积分榜、MSI 与冒泡赛。'
        : `${stage.season} 真实赛制：${stage.season === 'S8' ? '东/西部' : 'A/B 组'}各前 4 名交叉冒泡（首轮第 3 名自带 1:0 让分）；选择晋级胜者可实时联动积分榜、MSI 与冒泡赛。`;
    return `<div class="mc-hub-card mc-draw-stage-card">
      <div class="mc-draw-hero is-po">
        <div><h3>🏆 ${esc(stage.season)} ${summer ? '夏季' : '春季'}季后赛对阵树</h3><p>${esc(playoffRuleHint)}</p></div>
        <label class="mc-draw-league-switch"><span>赛区</span><select class="mc-select" data-cal-field="league"><option>LPL</option><option${useLck ? ' selected' : ''}>LCK</option></select></label>
      </div>
      <details class="mc-draw-config-fold"><summary>⚙️ 编辑常规赛晋级顺位（自动同步日历积分，展开可手动微调）</summary>
        <div class="mc-draw-form-grid">${Object.entries(labels).map(([key, label]) => textarea(key, label, this.playoffInput(stage, draft, hist, key), '战队简称，用空格隔开')).join('')}</div>
        <div class="mc-draw-action-bar">${action('playoffs', '⚡ 生成对阵树')}</div>
      </details>
      ${error('playoffs')}${draft.bracket ? renderMatches(bracketMatches(draft.bracket), draft.winners, true, useLck ? null : draft.projectedEntries) : ''}</div>
      ${summer ? `<div class="mc-hub-card mc-draw-stage-card">
      <div class="mc-draw-hero is-regional">
        <div><h3>🔥 世界赛资格与冒泡赛 · LPL（可实时改写日历冒泡赛）</h3><p>按真实积分规则结算二号种子与冒泡赛顺位；修改名次或选择冒泡赛晋级胜者将自动同步到世界赛前的日历赛程。</p></div>
        <span class="mc-draw-hero-pill">${esc(stage.season)} 资格赛</span>
      </div>
      ${draft.qualification ? `<div class="mc-draw-seed-strip">
        <div class="mc-draw-seed-badge is-seed-1"><span class="mc-draw-seed-num">🥇 一号种子</span>${renderTeamLogo(draft.qualification.seed1.teamId, { date: this.renderedDate, size: 24 })}<b>${esc(draft.qualification.seed1.teamId)}</b><small>夏季冠军</small></div>
        <div class="mc-draw-seed-badge is-seed-2"><span class="mc-draw-seed-num">🥈 二号种子</span>${renderTeamLogo(draft.qualification.seed2.teamId, { date: this.renderedDate, size: 24 })}<b>${esc(draft.qualification.seed2.teamId)}</b><small>总积分 ${draft.qualification.seed2.points.totalPoints}</small></div>
      </div>
      <div class="mc-draw-points-chips">${draft.qualification.fullPointStandings.map((team, idx) => `<span class="mc-draw-point-chip ${idx < 2 ? 'is-top' : ''}"><em>#${idx + 1}</em>${renderTeamLogo(team.teamId, { date: this.renderedDate, size: 18 })}<b>${esc(team.teamId)}</b><small>春${team.springPoints}+夏${team.summerPoints}=${team.totalPoints}</small></span>`).join('')}</div>` : ''}
      <details class="mc-draw-config-fold"><summary>⚙️ 手动覆盖春夏最终名次</summary>
        <div class="mc-draw-form-grid">
          ${textarea('springPlaces', '春季最终名次', draft.fields.springPlaces ?? showPlaces(seasonPlaces.spring), 'RNG:1 EDG:2')}
          ${textarea('summerPlaces', '夏季最终名次', draft.fields.summerPlaces ?? showPlaces(seasonPlaces.summer), 'EDG:1 RNG:2')}
        </div>
        <div class="mc-draw-action-bar">${action('qualification', '🔥 计算积分并同步日历冒泡赛')}</div>
      </details>
      ${error('qualification')}
      ${draft.qualification ? renderMatches(bracketMatches(draft.qualification.gauntletBracket), draft.winners, true, draft.projectedEntries) : ''}</div>` : ''}`;
  }

  renderMSI(stage, draft, hist) {
    const defaults = hist.msi?.[stage.season] || {};
    const canChoose = ['S8', 'S9'].includes(stage.season);
    const choice = draft.fields.msiChoice ?? defaults.choice ?? '4';
    const springChamp = this.getSpringChampion(stage.season, hist);
    const entered = draft.fields.msi ?? this.getDefaultMsiStandingsText(stage.season, hist);
    let result = '', error = draft.errors?.msi;
    if (entered && !error) {
      try {
        const standings = teamEntries(entered);
        if (standings.length !== 6) throw new Error('MSI 需要恰好 6 支战队');
        const board = classifyMSIKnockoutAndPool1(stage.season, standings, canChoose ? standings[Number(choice) - 1]?.teamId : null);
        result = `<div class="mc-draw-msi-standings">${standings.map((team, idx) => `<div class="mc-draw-point-chip ${idx < 4 ? 'is-top' : ''}"><em>#${idx + 1}</em>${renderTeamLogo(team.teamId, { date: this.renderedDate, size: 20 })}<b>${esc(team.teamId)}</b><span class="mc-draw-region-pill is-reg-${esc(String(team.region || '').toLowerCase())}">${esc(team.region)}</span></div>`).join('')}</div>
          <div class="mc-draw-pool1-bar"><span>🏆 世界赛 Pool 1 资格：</span>${board.worldsPool1Regions.map((reg) => `<span class="mc-draw-region-pill is-reg-${esc(String(reg || '').toLowerCase())}">${esc(reg)}</span>`).join('')}</div>
          ${renderMatches(bracketMatches(board), draft.winners, true, draft.projectedEntries)}`;
      } catch (e) { error = e.message; }
    }
    return `<div class="mc-hub-card mc-draw-stage-card">
      <div class="mc-draw-hero is-msi">
        <div><h3>🟣 ${esc(stage.season)} MSI 季中冠军赛 · 小组赛与半决赛</h3>
        ${springChamp ? `<p>🏆 LPL 默认参赛战队：<strong>春季赛冠军 ${esc(springChamp)}</strong>（在春季季后赛修改冠军后此处自动同步）</p>` : '<p>六大赛区春冠双循环 BO1 决出四强与世界赛 Pool 1 席位。</p>'}</div>
        ${springChamp ? `<div class="mc-draw-seed-badge is-seed-1">${renderTeamLogo(springChamp, { date: this.renderedDate, size: 24 })}<b>${esc(springChamp)}</b><small>LPL 代表</small></div>` : ''}
      </div>
      <div class="mc-draw-msi-controls">
        ${canChoose ? `<label class="mc-draw-league-switch"><span>小组第一挑对手</span><select class="mc-select" data-cal-field="msiChoice"><option value="3"${choice === '3' ? ' selected' : ''}>第 3 名</option><option value="4"${choice === '4' ? ' selected' : ''}>第 4 名</option></select></label>` : '<span class="mc-draw-rule-chip">固定对阵：1 vs 4 · 2 vs 3</span>'}
        ${action('msi', '⚡ 更新半决赛')}
      </div>
      <details class="mc-draw-config-fold"><summary>⚙️ 编辑 MSI 正赛 1–6 名顺位（赛区:战队）</summary>
        ${textarea('msi', '正赛 1–6 名（赛区:战队）', entered, 'LPL:RNG NA:CLG …')}
      </details>
      ${error ? `<p role="alert" class="mc-draw-alert">${esc(error)}</p>` : ''}${result}</div>`;
  }

  renderWorlds(stage, draft, hist) {
    const defaults = hist.worlds?.[stage.season] || {};
    const value = (field, fallback) => draft.fields[field] ?? fallback;
    const error = (name) => draft.errors?.[name] ? `<p role="alert">${esc(draft.errors[name])}</p>` : '';
    const poolPanel = (label, field, entries) => textarea(field, label, value(field, showEntries(entries)));
    const liveLplSeeds = this.getLplWorldsSeeds(stage.season, hist);
    const effectiveRegional = defaults.regional
      ? { ...defaults.regional, ...(liveLplSeeds.length === 3 ? { LPL: liveLplSeeds } : {}) }
      : defaults.regional;
    const msiPool1 = this.getDraft({ id: `${stage.season}_MSI` }).worldsPool1Regions || null;
    const autoClassified = !draft.classified && effectiveRegional && liveLplSeeds.length === 3
      && JSON.stringify(liveLplSeeds) !== JSON.stringify(defaults.regional?.LPL || [])
      ? classifyWorldsPools(stage.season, effectiveRegional, msiPool1)
      : null;
    const classified = draft.classified || autoClassified;
    const pools = classified ? [classified.mainPool1, classified.mainPool2, classified.mainPool3] : defaults.main || [];
    const playin = classified?.playInPools ? Object.values(classified.playInPools) : defaults.playIn || [];
    const groupsPanel = (result) => result ? renderGroups(result, this.renderedDate) : '';
    const log = draft.worldMain?.drawLog || [];
    const gs = draft.groupStandings;
    const defaultMainRanks = gs
      ? ['A', 'B', 'C', 'D'].map((g) => `${g} ${(gs.advancers[g] || []).join(' ')}`).join('\n')
      : '';
    const standingsHtml = gs
      ? `<div class="mc-worlds-live-groups"><div class="mc-draw-subhead"><span>📊 当前日历小组赛实时积分</span><span class="mc-draw-status-pill">${draft.appliedGroups ? '手动写入抽签分组' : (!draft.forceHistoricalGroups && draft.autoDrawnGroups ? '已检测到新种子 · 自动随机分组' : '默认历史真实分组')}</span></div>
        <div class="mc-draw-live-grid">${['A', 'B', 'C', 'D'].map((g) => `<div class="mc-draw-live-group"><div class="mc-draw-live-ghead"><b>${g} 组</b><small>前二出线</small></div>${(gs.groups[g] || []).map((r, idx) => `<div class="mc-draw-live-row ${idx < 2 ? 'is-advancing' : ''}"><span>${idx + 1}</span>${renderTeamLogo(r.teamId, { date: this.renderedDate, size: 18 })}<b class="mc-draw-live-team">${esc(r.teamId)}</b><em>${r.wins}-${r.losses}</em></div>`).join('')}</div>`).join('')}</div></div>`
      : '';
    const pct = gs && gs.totalMatches ? Math.round((gs.settledMatches / gs.totalMatches) * 100) : 0;
    return `<div class="mc-hub-card mc-draw-stage-card">
      <div class="mc-draw-hero is-worlds">
        <div><h3>🎲 阶段一：${esc(stage.season)} 全球总决赛小组赛分组抽签</h3><p>确认三号种子后，可沿用真实分组或摇签生成新分组并一键写入日历 48 场小组赛 BO1。</p></div>
        <label class="mc-draw-seed-input"><span>抽签种子</span><input class="mc-input" type="number" min="0" step="1" data-cal-field="seed" value="${esc(value('seed', '20181103'))}"></label>
      </div>
      ${liveLplSeeds.length === 3 ? `<div class="mc-draw-seed-strip">
        <div class="mc-draw-seed-badge is-seed-1"><span class="mc-draw-seed-num">#1 一号种子</span>${renderTeamLogo(liveLplSeeds[0], { date: this.renderedDate, size: 22 })}<b>${esc(liveLplSeeds[0])}</b></div>
        <div class="mc-draw-seed-badge is-seed-2"><span class="mc-draw-seed-num">#2 二号种子</span>${renderTeamLogo(liveLplSeeds[1], { date: this.renderedDate, size: 22 })}<b>${esc(liveLplSeeds[1])}</b></div>
        <div class="mc-draw-seed-badge is-seed-3"><span class="mc-draw-seed-num">#3 三号种子</span>${renderTeamLogo(liveLplSeeds[2], { date: this.renderedDate, size: 22 })}<b>${esc(liveLplSeeds[2])}</b></div>
      </div>` : ''}
      <div class="mc-draw-pool-grid">${[0, 1, 2].map((index) => poolPanel(`正赛 Pool ${index + 1}${index === 2 && stage.season !== 'S6' ? '（入围晋级四队）' : ''}（赛区:战队）`, `main${index}`, pools[index] || (index === 2 ? defaults.main?.[2] : []))).join('')}</div>
      <div class="mc-draw-action-bar">
        <button type="button" class="mc-tool-btn is-primary-draw" data-cal-action="main">🎲 一键摇签 · 16 强分组</button>
        ${action('step', '🎱 逐球演示下一抽')}
        ${draft.worldMain?.groups ? '<button type="button" class="mc-tool-btn is-pick-ready" data-cal-action="apply-worlds-groups">📅 将分组写入日历小组赛</button>' : ''}
        ${(draft.appliedGroups || (!draft.forceHistoricalGroups && draft.autoDrawnGroups)) ? action('reset-worlds-groups', '↩ 恢复历史分组') : ''}
      </div>
      ${error('main')}${error('worlds-groups')}
      ${groupsPanel(draft.shownGroups || draft.worldMain?.groups)}
      ${log.length ? `<div class="mc-draw-log-box"><small>🎱 抽签轨迹（防死锁与同赛区规避记录）</small><ol class="mc-draw-log">${log.slice(0, draft.shownGroups ? draft.step : log.length).map((entry) => `<li><b>${esc(entry.teamId)}</b> → <em>${esc(entry.assignedGroup)} 组</em>${entry.skippedGroups.length ? ` · <strong>${entry.skippedGroups.map((skip) => `${esc(skip.group)}：${esc(skip.reason)}`).join('／')}</strong>` : ''}</li>`).join('')}</ol></div>` : ''}
      ${standingsHtml}
      <div class="mc-draw-folds">
        <details class="mc-draw-config-fold"><summary>🌐 按赛区种子重新计算分池</summary>${textarea('regional', '每行 赛区=战队（按种子顺序）', value('regional', showSeeds(effectiveRegional)), 'LPL=EDG RNG IM')}
          <div class="mc-draw-action-bar">${action('classify', '按赛区种子分池')}</div>${error('classify')}</details>
        ${stage.season !== 'S6' ? `<details class="mc-draw-config-fold"><summary>🛫 入围赛 12 队分池与突围对阵</summary>
          <div class="mc-draw-pool-grid">${[0, 1, 2].map((index) => poolPanel(`入围池 ${index + 1}（赛区:战队）`, `in${index}`, playin[index])).join('')}</div>
          <div class="mc-draw-action-bar">${action('playin', '摇签 · 入围赛分组')}</div>${error('playin')}${groupsPanel(draft.playInGroups)}
          ${textarea('playinRanks', '入围赛各组前二，每行 组别 头名 次名', value('playinRanks', ''), 'A G2 EDG')}
          <div class="mc-draw-action-bar">${action('playin-ko', '抽突围赛 BO5')}</div>${error('playin-ko')}${draft.playInPairs ? renderMatches(draft.playInPairs, {}, false, null, this.renderedDate) : ''}</details>` : '<p class="mc-draw-muted-note">ℹ️ S6 赛季没有入围赛，16 支战队直接进入正赛三池。</p>'}
      </div></div>
      <div class="mc-hub-card mc-draw-stage-card">
      <div class="mc-draw-hero is-knockout">
        <div><h3>⚔️ 阶段二：世界赛淘汰赛八强抽签</h3><p>小组赛完赛后自动导入 8 强名额，确认后启动「同组上下半区分离」抽签。</p></div>
        ${gs ? `<span class="mc-draw-hero-pill">${gs.settledMatches} / ${gs.totalMatches} 场 (${pct}%)</span>` : ''}
      </div>
      ${gs ? (gs.isComplete
        ? `<div class="mc-draw-progress"><div class="mc-draw-progress-bar" style="width:100%"></div></div>
          <p class="mc-draw-ok-lead">✅ 小组赛已全部完赛（${gs.settledMatches}/${gs.totalMatches} 场），8 强名额已自动导入（无需手填）：</p>
          <div class="mc-draw-advancers-grid">${gs.advancersList.map((item) => `<div class="mc-draw-adv-card"><span class="mc-draw-group-badge">${item.group}</span><div class="mc-draw-adv-pair"><div><small>#1</small>${renderTeamLogo(item.first.teamId, { date: this.renderedDate, size: 20 })}<strong>${esc(item.first.teamId)}</strong></div><div><small>#2</small>${renderTeamLogo(item.second.teamId, { date: this.renderedDate, size: 20 })}<strong>${esc(item.second.teamId)}</strong></div></div></div>`).join('')}</div>
          <p class="mc-draw-muted-note">${draft.knockoutConfirmed ? '🎯 已确认 8 强名额并写入日历淘汰赛（仅更新 QF1–FINAL，不改动小组赛）。' : '请确认以上 8 强名额后点击下方按钮启动八强同组半区分离抽签；确认前日历保持默认历史淘汰赛赛程。'}</p>
          <div class="mc-draw-action-bar"><button type="button" class="mc-tool-btn is-primary-draw" data-cal-action="confirm-worlds-ko">${draft.knockoutConfirmed ? '🎲 重新抽签八强（保持同组半区分离）' : '✅ 确认 8 强名额并启动八强抽签'}</button>${draft.knockoutConfirmed ? action('reset-worlds-ko', '↩ 恢复历史淘汰赛') : ''}</div>${error('confirm-worlds-ko')}
          ${draft.knockoutConfirmed && draft.quarters ? renderMatches(bracketMatches(draft.quarters), draft.winners, true, draft.projectedEntries, this.renderedDate) : ''}`
        : `<div class="mc-draw-progress"><div class="mc-draw-progress-bar" style="width:${pct}%"></div></div>
          <p class="mc-draw-wait-lead">⏳ 小组赛进行中（已完赛 <strong>${gs.settledMatches} / ${gs.totalMatches}</strong> 场），需全部完赛并确定完整 8 强名额后才可启动淘汰赛抽签；当前日历展示默认历史淘汰赛赛程。</p>
          <div class="mc-draw-action-bar"><button type="button" class="mc-tool-btn" disabled>⏳ 等待小组赛完赛锁定 8 强名额</button></div>`)
        : `<p>该赛季尚未录入完整小组赛赛程，可手动填写各组前二执行八强抽签。</p>
          ${textarea('mainRanks', '正赛各组前二，每行 组别 头名 次名', value('mainRanks', defaultMainRanks), 'A ROX ANX')}
          <div class="mc-draw-action-bar">${action('quarters', '摇签 · 八强同组半区分离')}</div>${error('quarters')}${draft.quarters ? renderMatches(bracketMatches(draft.quarters), draft.winners, true, draft.projectedEntries, this.renderedDate) : ''}`}</div>`;
  }

  bind(root, { onStage, onDate, onGoTeams, onOpenCasterArchive, onLoadMatch, onOpenMatch, onDrawOverride, onResetDrawOverride, onSkipMatch, onResetMatchResult, onSetBracketBoard, onSetWorldsGroups, onBracketWinner, onAnthemNext, onAnthemStop, onCalendarDisplayFiltersChange, onRefresh }) {
    const stage = this.renderedStage;
    if (!stage) return;
    const applyDisplayFilters = (next) => {
      this.displayFilters = normalizeCalendarDisplayFilters(next);
      if (onCalendarDisplayFiltersChange) {
        onCalendarDisplayFiltersChange({ ...this.displayFilters });
      } else if (onRefresh) {
        onRefresh({ persist: false });
      } else {
        const container = root?.querySelector?.('[data-cal-workspace]') || root?.querySelector?.('.mc-cal-workspace')?.parentElement || root;
        if (container && this.renderedStage) {
          container.innerHTML = this.render(
            this.renderedStage,
            this.renderedStagePool,
            this.renderedTeamOverrides,
            this.renderedDate,
            this.lastDrawOverrides,
            this.lastMatchResults,
            this.careerMode,
            this.renderedDateControlHtml,
            this.renderedCareerView,
            this.renderedOptions,
          );
          this.bind(container, { onStage, onDate, onGoTeams, onOpenCasterArchive, onLoadMatch, onOpenMatch, onDrawOverride, onResetDrawOverride, onSkipMatch, onResetMatchResult, onSetBracketBoard, onSetWorldsGroups, onBracketWinner, onAnthemNext, onAnthemStop, onCalendarDisplayFiltersChange, onRefresh });
        }
      }
    };
    const syncMobileCalModal = () => {
      const splitEl = root.querySelector('.mc-cal-split');
      splitEl?.classList?.toggle?.('is-mobile-cal-open', this.mobileCalOpen);
      root.querySelectorAll('[data-cal-mobile-cal-toggle]').forEach((btn) => {
        btn.setAttribute?.('aria-expanded', String(this.mobileCalOpen));
      });
    };
    root.querySelectorAll('[data-cal-mobile-cal-toggle]').forEach((button) => button.addEventListener('click', () => {
      this.mobileCalOpen = !this.mobileCalOpen;
      syncMobileCalModal();
    }));
    root.querySelectorAll('[data-cal-mobile-cal-open-filter]').forEach((button) => button.addEventListener('click', () => {
      this.mobileCalOpen = true;
      this.filterPanelOpen = true;
      syncMobileCalModal();
      const filterBtn = root.querySelector('[data-cal-filter-toggle]');
      filterBtn?.classList?.toggle?.('is-open', true);
      filterBtn?.setAttribute?.('aria-expanded', 'true');
      const panel = root.querySelector('[data-cal-filter-panel]');
      if (panel) panel.hidden = false;
    }));
    root.querySelectorAll('[data-cal-mobile-cal-close]').forEach((button) => button.addEventListener('click', () => {
      this.mobileCalOpen = false;
      syncMobileCalModal();
    }));
    root.querySelector('[data-cal-filter-toggle]')?.addEventListener('click', (event) => {
      this.filterPanelOpen = !this.filterPanelOpen;
      const btn = event.currentTarget || root.querySelector('[data-cal-filter-toggle]');
      btn?.classList?.toggle?.('is-open', this.filterPanelOpen);
      btn?.setAttribute?.('aria-expanded', String(this.filterPanelOpen));
      const panel = root.querySelector('[data-cal-filter-panel]');
      if (panel) panel.hidden = !this.filterPanelOpen;
    });
    root.querySelectorAll('[data-cal-filter-preset]').forEach((button) => button.addEventListener('click', () => {
      const presetId = button.dataset?.calFilterPreset;
      const preset = presetId && Object.hasOwn(CALENDAR_FILTER_PRESETS, presetId) ? CALENDAR_FILTER_PRESETS[presetId] : null;
      if (!preset) return;
      applyDisplayFilters(preset);
    }));
    root.querySelectorAll('[data-cal-filter-key]').forEach((button) => button.addEventListener('click', () => {
      const key = button.dataset?.calFilterKey;
      if (!key || !Object.hasOwn(DEFAULT_CALENDAR_DISPLAY_FILTERS, key)) return;
      applyDisplayFilters({ ...this.displayFilters, [key]: !this.displayFilters[key] });
    }));
    if (!this.history && !this.loadingHistory) {
      this.loadingHistory = true;
      fetch(new URL('../data/tournament_history.json', import.meta.url))
        .then((response) => { if (!response.ok) throw new Error('历史数据不可用'); return response.json(); })
        .then((data) => {
          if (data && typeof data === 'object' && !Array.isArray(data)) { this.history = data; onRefresh(); }
        })
        .catch(() => { /* Keep history unavailable; a later bind can retry. */ })
        .finally(() => { this.loadingHistory = false; });
    }
    if (!this.lplSchedule && !this.loadingSchedule) {
      this.loadingSchedule = true;
      fetch(new URL('../data/lpl_schedule.json', import.meta.url))
        .then((response) => { if (!response.ok) throw new Error('赛程数据不可用'); return response.json(); })
        .then((data) => {
          if (Array.isArray(data)) { this.lplSchedule = data; onRefresh(); }
        })
        .catch(() => { /* Keep schedule unavailable; a later bind can retry. */ })
        .finally(() => { this.loadingSchedule = false; });
    }
    const switchSubTab = (next, triggerBtn = null) => {
      if ((this.viewingCareerDate && next !== 'calendar') || !['calendar', 'points', 'meta', 'draw'].includes(next) || this.subTab === next) return;
      this.subTab = next;
      const targetPanel = [...root.querySelectorAll('[data-cal-panel]')].find((panel) => panel.dataset.calPanel === next);
      if (targetPanel?.dataset?.calPanelLazy === 'true' && onRefresh) {
        const restoreFocus = Boolean(triggerBtn && triggerBtn.ownerDocument?.activeElement === triggerBtn && triggerBtn.dataset?.calSubtab === next);
        onRefresh({ persist: false });
        if (restoreFocus) root.querySelector(`[data-cal-subtab="${next}"]`)?.focus({ preventScroll: true });
        return;
      }
      root.querySelectorAll('[data-cal-subtab]').forEach((b) => {
        const isAct = b.dataset.calSubtab === next;
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-selected', String(isAct));
      });
      root.querySelectorAll('[data-cal-panel]').forEach((panel) => {
        panel.hidden = panel.dataset.calPanel !== next;
      });
    };
    root.querySelectorAll('[data-cal-subtab]').forEach((button) => button.addEventListener('click', () => {
      switchSubTab(button.dataset.calSubtab, button);
    }));
    root.querySelectorAll('[data-cal-goto-meta]').forEach((button) => button.addEventListener('click', () => {
      switchSubTab('meta', button);
    }));
    const scrollToCalPage = (pageNum, behavior = 'smooth') => {
      const page = String(pageNum) === '2' ? 2 : 1;
      this.activeCalPage = page;
      root.querySelectorAll('.mc-page-dot').forEach((dot) => {
        dot.classList.toggle('is-active', dot.dataset.calScrollPage === String(page));
      });
      const feed = root.querySelector('[data-cal-feed]');
      const target = root.querySelector(`[data-cal-page="${page}"]`);
      if (target?.scrollIntoView) {
        target.scrollIntoView({ behavior, block: 'start' });
      } else if (feed) {
        feed.scrollTop = page === 2 ? (target?.offsetTop || feed.clientHeight || 0) : 0;
      }
    };
    root.querySelectorAll('[data-cal-scroll-page]').forEach((button) => button.addEventListener('click', () => {
      scrollToCalPage(button.dataset.calScrollPage);
    }));
    const calFeed = root.querySelector('[data-cal-feed]');
    if (calFeed) {
      if (this.activeCalPage === 2) {
        const page2 = root.querySelector('[data-cal-page="2"]');
        const targetTop = page2?.offsetTop || calFeed.clientHeight || 0;
        const restoreScrollTop = (top) => {
          const prevSnap = calFeed.style?.scrollSnapType || '';
          if (calFeed.style) calFeed.style.scrollSnapType = 'none';
          calFeed.scrollTop = top;
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => { if (calFeed.style) calFeed.style.scrollSnapType = prevSnap; });
          } else if (calFeed.style) {
            calFeed.style.scrollSnapType = prevSnap;
          }
        };
        if (targetTop > 0) {
          restoreScrollTop(targetTop);
        } else if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            const p2 = root.querySelector('[data-cal-page="2"]');
            if (p2) restoreScrollTop(p2.offsetTop || calFeed.clientHeight || 0);
          });
        }
        root.querySelectorAll('.mc-page-dot').forEach((dot) => {
          dot.classList.toggle('is-active', dot.dataset.calScrollPage === '2');
        });
      }
      calFeed.addEventListener('scroll', () => {
        const isPage2 = calFeed.scrollTop >= Math.max(120, calFeed.clientHeight * 0.45);
        this.activeCalPage = isPage2 ? 2 : 1;
        root.querySelectorAll('.mc-page-dot').forEach((dot) => {
          dot.classList.toggle('is-active', dot.dataset.calScrollPage === (isPage2 ? '2' : '1'));
        });
      }, { passive: true });
    }
    if (this._restoreSeasonSearchFocus) {
      this._restoreSeasonSearchFocus = false;
      const searchEl = root.querySelector('[data-cal-season-search]');
      if (searchEl && typeof searchEl.focus === 'function') {
        searchEl.focus({ preventScroll: true });
        const len = String(searchEl.value || '').length;
        if (typeof searchEl.setSelectionRange === 'function') {
          try { searchEl.setSelectionRange(len, len); } catch {}
        }
      }
    }
    const bindStageClick = (scope) => {
      scope?.querySelectorAll?.('[data-cal-stage]')?.forEach((button) => button.addEventListener('click', () => {
        if (!this.careerMode?.enabled) {
          this.lastStageId = null;
          this.pointsView = null;
        }
        onStage(button.dataset.calStage);
      }));
    };
    const bindCalDayClick = (scope) => {
      scope?.querySelectorAll?.('[data-cal-day]')?.forEach((button) => button.addEventListener('click', () => {
        const clickedDate = button.dataset.calDay;
        const dayStage = button.dataset.calDayStage;
        if (!clickedDate || !dayStage) return;
        const [y, m] = clickedDate.split('-').map(Number);
        if (onDate) {
          const prevPage = this.activeCalPage;
          const prevMobileCalOpen = this.mobileCalOpen;
          this.activeCalPage = 1;
          this.mobileCalOpen = false;
          const accepted = onDate(clickedDate, dayStage !== stage.id && this.timelineStages.some((s) => s.id === dayStage) ? dayStage : null);
          if (accepted === false) {
            this.activeCalPage = prevPage;
            this.mobileCalOpen = prevMobileCalOpen;
            return;
          }
          syncMobileCalModal();
          this.viewYear = y;
          this.viewMonth = m;
          this.selectedDate = clickedDate;
          this.lastStageId = dayStage;
        } else {
          this.mobileCalOpen = false;
          syncMobileCalModal();
          this.activeCalPage = 1;
          this.viewYear = y;
          this.viewMonth = m;
          this.selectedDate = clickedDate;
          this.lastStageId = dayStage;
          if (dayStage !== stage.id && this.timelineStages.some((s) => s.id === dayStage)) {
            onStage(dayStage);
          } else {
            onRefresh();
          }
        }
      }));
    };
    const bindSeasonRoundClick = (scope) => {
      scope?.querySelectorAll?.('[data-cal-season-round]')?.forEach((button) => button.addEventListener('click', () => {
        this.activeCalPage = 2;
        this.seasonRoundFilter = button.dataset.calSeasonRound;
        this.seasonMatchDate = null;
        updateSeasonMatchesInPlace('round');
      }));
    };
    const bindSeasonDateClick = (scope) => {
      scope?.querySelectorAll?.('[data-cal-season-date]')?.forEach((button) => button.addEventListener('click', () => {
        this.activeCalPage = 2;
        this.seasonMatchDate = button.dataset.calSeasonDate;
        updateSeasonMatchesInPlace('date');
      }));
    };
    const bindMobileDrawerClick = (scope) => {
      scope?.querySelectorAll?.('[data-cal-mobile-drawer]')?.forEach((button) => button.addEventListener('click', () => {
        this.activeCalPage = 2;
        const next = button.dataset.calMobileDrawer || null;
        this.mobileDrawer = this.mobileDrawer === next ? null : next;
        updateMobileDrawerInPlace();
      }));
    };
    const updateSeasonMatchesInPlace = (mode) => {
      const v = this.computeSeasonHubView();
      if (!v) return;
      const mobileCta = root.querySelector('.mc-sh-mobile-bar-cta');
      if (mobileCta) {
        if (mobileCta.dataset) {
          mobileCta.dataset.calDay = v.activeSeasonDate || '';
          mobileCta.dataset.calDayStage = v.activeSeasonStageId || '';
        }
        mobileCta.setAttribute?.('data-cal-day', v.activeSeasonDate || '');
        mobileCta.setAttribute?.('data-cal-day-stage', v.activeSeasonStageId || '');
      }
      if (mode === 'cat') {
        root.querySelectorAll('[data-cal-season-cat]').forEach((btn) => {
          btn.classList?.toggle?.('is-active', btn.dataset?.calSeasonCat === v.activeSeasonCat);
        });
        const heroEl = root.querySelector('.mc-sh-hero');
        if (heroEl) {
          heroEl.classList?.remove?.('is-cat-worlds', 'is-cat-msi', 'is-cat-regional', 'is-cat-po', 'is-cat-reg');
          heroEl.classList?.add?.(v.catMeta.cls);
          heroEl.innerHTML = this.renderSeasonHeroInner(v);
        }
        const roundsEl = root.querySelector('.mc-sh-rounds');
        if (roundsEl) {
          roundsEl.innerHTML = this.renderSeasonRoundsInner(v);
          bindSeasonRoundClick(roundsEl);
        }
      } else if (mode === 'round') {
        root.querySelectorAll('[data-cal-season-round]').forEach((btn) => {
          btn.classList?.toggle?.('is-active', btn.dataset?.calSeasonRound === v.activeRound);
        });
      }
      if (mode === 'cat' || mode === 'round' || mode === 'search') {
        const dateStripEl = root.querySelector('.mc-sh-date-strip');
        if (dateStripEl) {
          dateStripEl.hidden = v.roundDates.length === 0;
          dateStripEl.innerHTML = this.renderSeasonDateStripInner(v);
          bindSeasonDateClick(dateStripEl);
        }
      } else if (mode === 'date') {
        root.querySelectorAll('[data-cal-season-date]').forEach((btn) => {
          const isSel = btn.dataset?.calSeasonDate === v.activeSeasonDate;
          btn.classList?.toggle?.('is-active', isSel);
          btn.setAttribute?.('aria-selected', String(isSel));
        });
      }
      const dayHeadEl = root.querySelector('.mc-sh-day-head');
      if (dayHeadEl) {
        dayHeadEl.innerHTML = this.renderSeasonDayHeadInner(v);
        bindCalDayClick(dayHeadEl);
      }
      const matchListEl = root.querySelector('.mc-sh-match-list');
      if (matchListEl) {
        matchListEl.innerHTML = this.renderSeasonMatchListInner(v);
        bindCalDayClick(matchListEl);
      }
    };
    const updateMobileDrawerInPlace = () => {
      const drawerHostEl = root.querySelector('[data-cal-mobile-drawer-host]');
      if (!drawerHostEl) return;
      drawerHostEl.innerHTML = this.renderSeasonMobileDrawerHtml();
      bindStageClick(drawerHostEl);
      bindCalDayClick(drawerHostEl);
      bindMobileDrawerClick(drawerHostEl);
    };
    root.querySelectorAll('[data-cal-open-more-matches]').forEach((button) => button.addEventListener('click', () => {
      this.highlightTab = 'matches';
      root.querySelectorAll('[data-cal-highlight-tab]').forEach((b) => {
        const isAct = b.dataset.calHighlightTab === 'matches';
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-selected', String(isAct));
      });
      root.querySelectorAll('[data-cal-highlight-panel]').forEach((panel) => {
        panel.hidden = panel.dataset.calHighlightPanel !== 'matches';
      });
      scrollToCalPage('2');
    }));
    root.querySelectorAll('[data-cal-season-cat]').forEach((button) => button.addEventListener('click', () => {
      this.activeCalPage = 2;
      this.seasonCat = button.dataset.calSeasonCat;
      this.seasonRoundFilter = 'ALL';
      this.seasonMatchDate = null;
      updateSeasonMatchesInPlace('cat');
    }));
    bindSeasonRoundClick(root);
    bindSeasonDateClick(root);
    root.querySelectorAll('[data-cal-season-search]').forEach((input) => input.addEventListener('input', () => {
      this.activeCalPage = 2;
      this.seasonTeamSearch = input.value;
      updateSeasonMatchesInPlace('search');
    }));
    bindMobileDrawerClick(root);
    root.querySelectorAll('[data-cal-highlight-tab]').forEach((button) => button.addEventListener('click', () => {
      this.activeCalPage = 2;
      const rawNext = button.dataset.calHighlightTab;
      const next = ['neutral', 'turret', 'jungle', 'item_rune'].includes(rawNext) ? 'mechanics' : rawNext;
      if (!['matches', 'releases', 'reworks', 'disabled', 'mechanics'].includes(next) || this.highlightTab === next) return;
      this.highlightTab = next;
      root.querySelectorAll('[data-cal-highlight-tab]').forEach((b) => {
        const isAct = b.dataset.calHighlightTab === next;
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-selected', String(isAct));
      });
      root.querySelectorAll('[data-cal-highlight-panel]').forEach((panel) => {
        panel.hidden = panel.dataset.calHighlightPanel !== next;
      });
      if (typeof button.scrollIntoView === 'function') {
        try { button.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } catch {}
      }
    }));
    root.querySelectorAll('[data-cal-meta-realm]').forEach((button) => button.addEventListener('click', () => {
      this.activeCalPage = 2;
      const next = button.dataset.calMetaRealm;
      if (!PATCH_REALMS[next] || this.metaRealm === next) return;
      this.metaRealm = next;
      onRefresh({ persist: false });
    }));
    const applySysChronicleFilter = () => {
      const wrap = root.querySelector('[data-cal-meta-current-season]');
      const curSeason = wrap?.dataset?.calMetaCurrentSeason || stage.season;
      let visible = 0;
      root.querySelectorAll('[data-cal-sys-item]').forEach((item) => {
        const matchScope = this.metaSysScope === 'ALL' || item.dataset.sysSeason === curSeason;
        const matchCat = this.metaSysCategory === 'ALL' || item.dataset.sysCat === this.metaSysCategory;
        const show = matchScope && matchCat;
        item.hidden = !show;
        if (show) visible += 1;
      });
      const countEl = root.querySelector('[data-cal-sys-count]');
      if (countEl) countEl.textContent = String(visible);
      const emptyEl = root.querySelector('[data-cal-sys-empty]');
      if (emptyEl) emptyEl.hidden = visible > 0;
    };
    root.querySelectorAll('[data-cal-meta-cat]').forEach((button) => button.addEventListener('click', () => {
      const next = button.dataset.calMetaCat;
      if (!['ALL', 'ITEM_RUNE', 'NEUTRAL_OBJECTIVE', 'TURRET_MECHANIC', 'JUNGLE_RESOURCE'].includes(next) || this.metaSysCategory === next) return;
      this.metaSysCategory = next;
      root.querySelectorAll('[data-cal-meta-cat]').forEach((b) => {
        const isAct = b.dataset.calMetaCat === next;
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-pressed', String(isAct));
      });
      applySysChronicleFilter();
    }));
    root.querySelectorAll('[data-cal-meta-scope]').forEach((button) => button.addEventListener('click', () => {
      const next = button.dataset.calMetaScope;
      if (!['SEASON', 'ALL'].includes(next) || this.metaSysScope === next) return;
      this.metaSysScope = next;
      root.querySelectorAll('[data-cal-meta-scope]').forEach((b) => {
        const isAct = b.dataset.calMetaScope === next;
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-pressed', String(isAct));
      });
      applySysChronicleFilter();
    }));
    root.querySelectorAll('[data-cal-points-view]').forEach((button) => button.addEventListener('click', () => {
      const next = button.dataset.calPointsView;
      if (!['spring', 'summer', 'total'].includes(next) || this.pointsView === next) return;
      this.pointsView = next;
      root.querySelectorAll('[data-cal-points-view]').forEach((b) => {
        const isAct = b.dataset.calPointsView === next;
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-selected', String(isAct));
      });
      root.querySelectorAll('[data-cal-points-panel]').forEach((panel) => {
        panel.hidden = panel.dataset.calPointsPanel !== next;
      });
    }));
    bindStageClick(root);
    root.querySelectorAll('[data-cal-month-nav]').forEach((button) => button.addEventListener('click', () => {
      const dir = button.dataset.calMonthNav === 'prev' ? -1 : 1;
      let y = this.viewYear || seasonYear(stage.season);
      let m = (this.viewMonth || 1) + dir;
      if (m < 1) { m = 12; y -= 1; }
      if (m > 12) { m = 1; y += 1; }
      if (y < 2016 || y > 2019) return;
      const nextDate = dateKey(y, m, 1);
      const nextStageId = `${yearSeason(y)}_${phaseForMonth(m)}`;
      if (onDate) {
        if (onDate(nextDate) === false) return;
        this.viewYear = y;
        this.viewMonth = m;
        this.selectedDate = nextDate;
        this.lastStageId = nextStageId;
      } else {
        this.viewYear = y;
        this.viewMonth = m;
        this.selectedDate = nextDate;
        this.lastStageId = nextStageId;
        if (nextStageId !== stage.id && this.timelineStages.some((s) => s.id === nextStageId)) {
          onStage(nextStageId);
        } else {
          onRefresh();
        }
      }
    }));
    bindCalDayClick(root);
    root.querySelectorAll('[data-cal-jump-sys-date]').forEach((button) => button.addEventListener('click', () => {
      const clickedDate = button.dataset.calJumpSysDate;
      const dayStage = button.dataset.calJumpSysStage;
      if (!clickedDate || !dayStage) return;
      const [y, m] = clickedDate.split('-').map(Number);
      const prevSubTab = this.subTab;
      const prevPage = this.activeCalPage;
      this.subTab = 'calendar';
      if (onDate) {
        this.activeCalPage = 1;
        const accepted = onDate(clickedDate, dayStage !== stage.id && this.timelineStages.some((s) => s.id === dayStage) ? dayStage : null);
        if (accepted === false) {
          this.subTab = prevSubTab;
          this.activeCalPage = prevPage;
          return;
        }
        this.viewYear = y;
        this.viewMonth = m;
        this.selectedDate = clickedDate;
        this.lastStageId = dayStage;
      } else {
        this.activeCalPage = 1;
        this.viewYear = y;
        this.viewMonth = m;
        this.selectedDate = clickedDate;
        this.lastStageId = dayStage;
        if (dayStage !== stage.id && this.timelineStages.some((s) => s.id === dayStage)) {
          onStage(dayStage);
        } else {
          onRefresh();
        }
      }
    }));
    root.querySelectorAll('[data-open-caster-archive]').forEach((button) => button.addEventListener('click', () => {
      const casterId = button.dataset.openCasterArchive || '';
      if (onOpenCasterArchive) onOpenCasterArchive(casterId);
    }));
    if (this.viewingCareerDate) return; // Preview binds presentation navigation, never match commands.
    const draft = this.getDraft(stage);
    const read = (name) => root.querySelector(`[data-cal-field="${name}"]`)?.value || '';
    root.querySelector('[data-cal-go-teams]')?.addEventListener('click', () => { if (onGoTeams) onGoTeams(); });
    root.querySelector('[data-cal-anthem-next]')?.addEventListener('click', () => { if (onAnthemNext) onAnthemNext(); });
    root.querySelector('[data-cal-anthem-stop]')?.addEventListener('click', () => { if (onAnthemStop) onAnthemStop(); });
    const syncMsiFromFields = () => {
      const defaults = this.history?.msi?.[stage.season] || {};
      const entered = draft.fields.msi ?? this.getDefaultMsiStandingsText(stage.season, this.history);
      const standings = teamEntries(entered);
      if (standings.length !== 6) throw new Error('MSI 需要恰好 6 支战队');
      const choice = draft.fields.msiChoice ?? defaults.choice ?? '4';
      const canChoose = ['S8', 'S9'].includes(stage.season);
      const board = classifyMSIKnockoutAndPool1(stage.season, standings, canChoose ? standings[Number(choice) - 1]?.teamId : null);
      onSetBracketBoard?.(stage.id, { ...board, enteredMsi: entered, msiChoice: choice });
    };
    const activeMatch = (id) => resolveScheduledMatch((this.lplSchedule || []).find((m) => m.id === id),
      this.lastDrawOverrides, this.careerMode, this.lastMatchResults?.[id]);
    root.querySelectorAll('[data-cal-reset-override]').forEach((button) => button.addEventListener('click', () => {
      if (onResetDrawOverride) onResetDrawOverride(button.dataset.calResetOverride);
    }));
    root.querySelectorAll('[data-cal-sync-match]').forEach((button) => button.addEventListener('click', () => {
      if (onDrawOverride) {
        onDrawOverride(stage.id, {
          [button.dataset.calSyncMatch]: { blue: button.dataset.calSyncBlue, red: button.dataset.calSyncRed,
            ...(readSeriesOptions(button)?.startingScore ? { startingScore: readSeriesOptions(button).startingScore } : {}) },
        });
      }
    }));
    root.querySelectorAll('[data-cal-open-match]').forEach((button) => button.addEventListener('click', () => {
      const match = activeMatch(button.dataset.calOpenMatch);
      if (match && onOpenMatch) onOpenMatch(match);
    }));
    root.querySelectorAll('[data-cal-skip-hist]').forEach((button) => button.addEventListener('click', () => {
      const match = activeMatch(button.dataset.calSkipHist);
      if (match && onSkipMatch) onSkipMatch(match, null);
    }));
    root.querySelectorAll('[data-cal-skip-manual-toggle]').forEach((button) => button.addEventListener('click', () => {
      const id = button.dataset.calSkipManualToggle;
      this.manualSkipMatchId = this.manualSkipMatchId === id ? null : id;
      onRefresh();
    }));
    root.querySelectorAll('[data-cal-skip-manual-win]').forEach((button) => button.addEventListener('click', () => {
      const id = button.dataset.calSkipManualWin;
      const winner = button.dataset.calSkipWinner;
      const scoreEl = [...root.querySelectorAll('[data-cal-manual-score]')].find((el) => el.dataset.calManualScore === id);
      const score = scoreEl?.value || '';
      const match = activeMatch(id);
      this.manualSkipMatchId = null;
      if (match && onSkipMatch) onSkipMatch(match, { winner, score });
    }));
    root.querySelectorAll('[data-cal-reset-result]').forEach((button) => button.addEventListener('click', () => {
      if (onResetMatchResult) onResetMatchResult(button.dataset.calResetResult);
    }));
    root.querySelectorAll('[data-cal-blue]').forEach((button) => button.addEventListener('click', () => onLoadMatch(button.dataset.calBlue, button.dataset.calRed, readSeriesOptions(button))));
    root.querySelectorAll('[data-cal-field]').forEach((field) => {
      field.addEventListener('input', () => { draft.fields[field.dataset.calField] = field.value; });
      if (field.dataset.calField === 'league' || field.dataset.calField === 'msiChoice') field.addEventListener('change', () => {
        draft.fields[field.dataset.calField] = field.value;
        if (field.dataset.calField === 'league') draft.bracket = null;
        if (draft.errors) delete draft.errors[field.dataset.calField === 'league' ? 'playoffs' : 'msi'];
        if (field.dataset.calField === 'msiChoice') {
          try { syncMsiFromFields(); } catch (error) { (draft.errors ||= {}).msi = error.message; }
        }
        onRefresh();
      });
    });
    root.querySelectorAll('[data-cal-winner]').forEach((field) => field.addEventListener('change', () => {
      const matchId = field.dataset.calWinner;
      if (this.careerMode?.enabled && stage.id.endsWith('_PO') && matchId.startsWith('PO_')) {
        const split = stage.id.includes('_SUMMER_') ? 'summer' : 'spring';
        if (this.careerMode.lockedHistoricalSplits?.[stage.season]?.[split]) {
          field.value = draft.winners[matchId] || '';
          onRefresh();
          return;
        }
      }
      const pair = { blue: field.dataset.calWinnerBlue, red: field.dataset.calWinnerRed };
      if (matchId.startsWith('LCK_')) {
        if (field.value) draft.winners[matchId] = field.value;
        else delete draft.winners[matchId];
      } else if (onBracketWinner) {
        onBracketWinner(stage.id, matchId, pair, field.value, matchId.startsWith('PO_') ? draft.bracket : null);
      }
      onRefresh();
    }));
    root.querySelectorAll('[data-cal-action]').forEach((button) => button.addEventListener('click', () => {
      root.querySelectorAll('[data-cal-field]').forEach((field) => { draft.fields[field.dataset.calField] = field.value; });
      const key = button.dataset.calAction;
      const editsWorldsGroups = key === 'apply-worlds-groups' || key === 'reset-worlds-groups';
      const errorKey = editsWorldsGroups ? 'worlds-groups' : key === 'step' ? 'main' : key;
      draft.errors ||= {};
      delete draft.errors[errorKey];
      if (editsWorldsGroups) {
        try {
          const draw = key === 'apply-worlds-groups' ? draft.worldMain?.groups : null;
          if (draw === undefined) throw new Error('请先摇签生成 16 强小组分组');
          if (!onSetWorldsGroups) throw new Error('当前页面未启用分组写入。');
          onSetWorldsGroups(stage.id, draw);
        } catch (error) {
          draft.errors[errorKey] = error.message;
        }
        // The host owns this commit; a rejected command needs a redraw, not a save.
        onRefresh({ persist: false });
        return;
      }
      try {
        if (key === 'regular-pair') {
          const [blue, red] = [read('regBlue'), read('regRed')];
          if (!blue || !red || blue === red) throw new Error('请选择两支不同战队');
          draft.error = '';
          onLoadMatch(blue, red);
          return;
        }
        const rng = () => createSeededRng(Number(read('seed')) || 0);
        if (key === 'playoffs') {
          const get = (id) => split(read(id));
          if (read('league') === 'LCK') draft.bracket = classifyLCKPlayoffBracket(unique(get('lck')));
          else {
            const keys = stage.season === 'S9' ? ['table'] : stage.season === 'S8' ? ['east', 'west'] : ['groupA', 'groupB'];
            const standings = Object.fromEntries(keys.map((id) => [id, get(id)]));
            unique(Object.values(standings).flat());
            const board = classifyLPLPlayoffBracket(stage.season, standings, { split: stage.id.includes('_SUMMER_') ? 'summer' : 'spring' });
            if (!onSetBracketBoard) for (const match of bracketMatches(draft.bracket)) delete draft.winners[match.matchId];
            else if (onSetBracketBoard(stage.id, board) === false) return;
            draft.bracket = board;
            draft.manualBracket = true;
            draft.autoBracket = false;
          }
        } else if (key === 'qualification') {
          const lockedSplit = this.careerMode?.enabled ? this.careerMode.lockedHistoricalSplits?.[stage.season] : null;
          const histPlaces = this.history?.lplPlaces?.[stage.season] || {};
          const spRanks = lockedSplit?.spring ? { ...histPlaces.spring } : placeEntries(read('springPlaces'));
          const suRanks = lockedSplit?.summer ? { ...histPlaces.summer } : placeEntries(read('summerPlaces'));
          const board = classifyLPLWorldsQualification(stage.season, spRanks, suRanks);
          if (!lockedSplit?.spring) this.setSeasonPlaces(stage.season, 'spring', spRanks);
          if (!lockedSplit?.summer) this.setSeasonPlaces(stage.season, 'summer', suRanks);
          delete draft.fields.springPlaces;
          delete draft.fields.summerPlaces;
          draft.qualification = board;
        } else if (key === 'msi') {
          syncMsiFromFields();
        } else if (key === 'classify') {
          const msiPool1 = this.getDraft({ id: `${stage.season}_MSI` }).worldsPool1Regions || null;
          draft.classified = classifyWorldsPools(stage.season, parseSeeds(read('regional')), msiPool1);
          for (let i = 0; i < 3; i++) { delete draft.fields[`main${i}`]; delete draft.fields[`in${i}`]; }
          if (!draft.classified.hasPlayIn) draft.playInGroups = null;
          draft.worldMain = draft.shownGroups = draft.playInPairs = draft.quarters = null;
          draft.step = 0;
        } else if (key === 'playin') {
          draft.playInGroups = draft.playInPairs = null;
          const pools = [0, 1, 2].map((i) => teamEntries(read(`in${i}`)));
          unique(pools.flat().map(tag));
          draft.playInGroups = drawWorldsPlayInGroups({ pool1: pools[0], pool2: pools[1], pool3: pools[2] }, rng());
        } else if (key === 'playin-ko') {
          draft.playInPairs = null;
          draft.playInPairs = drawPlayInKnockoutPairs(groupTopTwo(read('playinRanks'), draft.playInGroups), rng());
        } else if (key === 'main' || key === 'step') {
          const pools = [0, 1, 2].map((i) => teamEntries(read(`main${i}`)));
          unique(pools.flat().map(tag));
          const signature = JSON.stringify([pools, read('seed')]);
          const step = key === 'step' ? (draft.signature === signature && draft.step < 16 ? draft.step + 1 : 1) : 16;
          draft.worldMain = draft.shownGroups = draft.quarters = null;
          const result = drawWorldsMainGroups(...pools, rng());
          draft.worldMain = result;
          draft.signature = signature;
          draft.step = step;
          if (key === 'step') {
            draft.shownGroups = Object.fromEntries(groups.map((group) => [group, []]));
            for (const entry of result.drawLog.slice(0, step)) draft.shownGroups[entry.assignedGroup].push(entry);
          }
        } else if (key === 'confirm-worlds-ko' || key === 'reset-worlds-ko') {
          let board = null, signature = null;
          if (key === 'confirm-worlds-ko') {
            const gs = draft.groupStandings;
            if (!gs?.isComplete) throw new Error(`小组赛尚未全部完赛（当前 ${gs?.settledMatches || 0}/${gs?.totalMatches || 48} 场），名额不完整无法启动淘汰赛抽签`);
            const summary = gs.advancersList.map((item) => `${item.group}组：#1 ${item.first.teamId} / #2 ${item.second.teamId}`).join('\n');
            if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(`确认导入以下 8 强名额并启动淘汰赛抽签？\n${summary}`)) return;
            board = drawConfirmedWorldsKnockout(gs, rng());
            if (!board) throw new Error('8 强名额不完整，无法启动淘汰赛抽签');
            signature = gs.advancersSignature;
          }
          const previous = { quarters: draft.quarters, knockoutConfirmed: draft.knockoutConfirmed, knockoutSignature: draft.knockoutSignature };
          Object.assign(draft, { quarters: board, knockoutConfirmed: Boolean(board), knockoutSignature: signature });
          // The host may reconcile and save synchronously inside this callback.
          if (onSetBracketBoard?.(stage.id, board) === false) { Object.assign(draft, previous); return; }
        } else if (key === 'quarters') {
          if (draft.shownGroups && draft.step < 16) throw new Error('先完成 16 球分组抽签，再填写各组前二');
          const board = drawWorldsKnockoutBracket(groupTopTwo(read('mainRanks'), draft.worldMain?.groups), rng());
          if (onSetBracketBoard?.(stage.id, board) !== false) draft.quarters = board;
        }
      } catch (error) {
        if (key === 'regular-pair') draft.error = error.message;
        else draft.errors[errorKey] = error.message;
      }
      onRefresh();
    }));
  }
}
