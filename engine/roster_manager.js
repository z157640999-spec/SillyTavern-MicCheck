import { ROLES, ROLE_LABELS_CN } from './bp_board_state.js';
import { applyStageSignaturesToTeam } from './stage_team_profile.js';
import { LPL_SEASON_MILESTONES, resolveScheduledMatch, resultForMatch } from './tournament_draw_scripts.js';

const clone = (value) => structuredClone(value);

/**
 * S6–S9 (2016–2019) LPL 官方转会期时间窗（参考 LPL 正式规则 4.2.3：春决后夏季转会窗 + 11月中–12月中冬季转会窗）
 */
export const TRANSFER_WINDOWS = Object.freeze([
  { id: '2016_SPRING', season: 'S6', label: '2016 春季转会期（夏赛前）', start: '2016-04-24', end: '2016-05-20', stageId: 'S6_MSI' },
  { id: '2016_WINTER', season: 'S6', label: '2016 冬季转会期（憋气大会）', start: '2016-11-22', end: '2016-12-18', stageId: 'S6_WORLDS' },
  { id: '2017_SPRING', season: 'S7', label: '2017 春季转会期（夏赛前）', start: '2017-04-30', end: '2017-05-24', stageId: 'S7_MSI' },
  { id: '2017_WINTER', season: 'S7', label: '2017 冬季转会期（憋气大会）', start: '2017-11-21', end: '2017-12-18', stageId: 'S7_WORLDS' },
  { id: '2018_SPRING', season: 'S8', label: '2018 春季转会期（夏赛前）', start: '2018-04-29', end: '2018-05-25', stageId: 'S8_MSI' },
  { id: '2018_WINTER', season: 'S8', label: '2018 冬季转会期（憋气大会）', start: '2018-11-20', end: '2018-12-18', stageId: 'S8_WORLDS' },
  { id: '2019_SPRING', season: 'S9', label: '2019 春季转会期（夏赛前）', start: '2019-04-22', end: '2019-05-23', stageId: 'S9_MSI' },
  { id: '2019_WINTER', season: 'S9', label: '2019 冬季转会期（憋气大会）', start: '2019-11-19', end: '2019-12-18', stageId: 'S9_WORLDS' },
]);

export function getTransferWindowForDate(dateStr) {
  const d = String(dateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  return TRANSFER_WINDOWS.find((w) => d >= w.start && d <= w.end) || null;
}

export function getNearestTransferWindow(dateStr, season = '') {
  const d = String(dateStr || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const active = getTransferWindowForDate(d);
    if (active) return active;
    const upcoming = TRANSFER_WINDOWS.find((w) => w.start > d);
    if (upcoming) return upcoming;
  }
  if (season) {
    const bySeason = TRANSFER_WINDOWS.find((w) => w.season === season);
    if (bySeason) return bySeason;
  }
  return TRANSFER_WINDOWS[TRANSFER_WINDOWS.length - 1];
}

export function assertTransferWindowOpen(currentDate) {
  const win = getTransferWindowForDate(currentDate);
  if (!win) {
    const next = getNearestTransferWindow(currentDate);
    throw new Error(
      `当前日历日期（${currentDate || '未选择'}）不在 LPL 官方转会期内，禁止跨队交换选手！请在日历中切换至官方转会期（如 ${next.label}：${next.start} ~ ${next.end}）后再执行交易；队内同位置替补换人不受转会期限制。`,
    );
  }
  return win;
}

/**
 * 获取当前日期之后的「下一个官方转会期」：
 * - 若当前正处于某个转会窗 W_i 内，返回下一个转会窗 W_{i+1}
 * - 若当前不在转会窗内，返回首个 start > currentDate 的转会窗
 */
export function getNextTransferWindowAfter(dateStr) {
  const d = String(dateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const activeIdx = TRANSFER_WINDOWS.findIndex((w) => d >= w.start && d <= w.end);
  if (activeIdx >= 0) return TRANSFER_WINDOWS[activeIdx + 1] || null;
  return TRANSFER_WINDOWS.find((w) => w.start > d) || null;
}

export function appendLockedWorldbookNote(worldbookEntry, note) {
  const base = String(worldbookEntry || '').trim();
  const cleanNote = String(note || '').trim();
  if (!cleanNote) return base;
  if (base.includes(cleanNote)) return base;
  return base ? `${base}
${cleanNote}` : cleanNote;
}

export function lockTimelineUntilNextTransfer(saved, currentDate, reason = '') {
  if (!saved || typeof saved !== 'object') return null;
  const nextWin = getNextTransferWindowAfter(currentDate);
  const resetAtDate = nextWin?.start || null;
  const nextWindowLabel = nextWin?.label || 'S9 赛季末（无后续转会窗）';
  const existingReset = saved.timelineLock?.resetAtDate;
  // 若已有更早生效的校准节点，保留更早的下一个转会期节点；否则写入新节点
  const effectiveReset = existingReset && resetAtDate && existingReset < resetAtDate ? existingReset : resetAtDate;
  const effectiveLabel = effectiveReset === existingReset && saved.timelineLock?.nextWindowLabel
    ? saved.timelineLock.nextWindowLabel
    : nextWindowLabel;
  saved.timelineLock = {
    createdAtDate: currentDate || '',
    resetAtDate: effectiveReset,
    nextWindowLabel: effectiveLabel,
    reason: reason || saved.timelineLock?.reason || '转会/自定义主角锁定',
  };
  return saved.timelineLock;
}

/**
 * 当日历推进到下一个官方转会期时，自动触发时间线修复校准：
 * 清空所有转会覆写、转会锁定世界书与自定义主角，恢复为该日期的真实历史状态。
 */
export function calibrateTimelineOnDateChange(saved, nextDate) {
  const lock = saved?.timelineLock;
  const d = String(nextDate || '').trim();
  if (!lock?.resetAtDate || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return { calibrated: false };
  if (d < lock.resetAtDate) return { calibrated: false };
  const resetAtDate = lock.resetAtDate;
  const nextWindowLabel = lock.nextWindowLabel || '下一转会期';
  const hadCareerMode = Boolean(saved.careerMode?.enabled);
  saved.teamOverrides = {};
  // 脱离预设的自定义入座阵容不会在切日时跟随历史阵容刷新。
  const warning = saved.customProtagonist ? removeCustomProtagonist({ saved }).warning : '';
  saved.timelineLock = null;
  if (hadCareerMode) saved.careerMode = null;
  return {
    calibrated: true,
    resetAtDate,
    nextWindowLabel,
    message: `⏳ 已到达下一转会期（${nextWindowLabel} · ${resetAtDate}），时间线自动修复校准：转会锁定、战队世界书${hadCareerMode ? '、生涯模式' : ''}与自定义主角已全部重置为真实历史状态。${warning}`,
  };
}

export const MAX_IMPORTS_PER_LINEUP = 2;

export function normalizePlayerModule(player, fallbackRole = 'Mid', fallbackIgn = '', fallbackRegion = 'LPL') {
  const ovrRaw = Number(player?.ovr);
  const res = String(player?.residency || fallbackRegion || 'LPL').trim().toUpperCase();
  const normalized = {
    ign: String(player?.ign ?? fallbackIgn).trim(),
    role: ROLES.includes(player?.role) ? player.role : fallbackRole,
    ovr: Number.isFinite(ovrRaw) ? Math.min(99, Math.max(60, Math.round(ovrRaw))) : 85,
    residency: res,
    signatures: Array.isArray(player?.signatures)
      ? [...new Set(player.signatures.map((s) => String(s || '').trim()).filter(Boolean))]
      : [],
  };
  if (player?.resident_since) normalized.resident_since = String(player.resident_since);
  if (player?.resident_region) normalized.resident_region = String(player.resident_region).trim().toUpperCase();
  if (player?.isCustomProtagonist) normalized.isCustomProtagonist = true;
  if (player?.joinedAtDate) normalized.joinedAtDate = String(player.joinedAtDate);
  if (player?.bio) normalized.bio = String(player.bio).trim();
  if (player?.real_name) normalized.real_name = String(player.real_name).trim();
  if (player?.title) normalized.title = String(player.title).trim();
  return normalized;
}

/**
 * 计算选手在指定日期下的拳头官方有效赛区归属（含真实本土化节点，如 Doinb 2019-12-11 转 LPL 本土）
 */
export function getEffectiveResidency(player, teamRegion = 'LPL', currentDate = '') {
  const baseRegion = String(teamRegion || 'LPL').toUpperCase();
  let home = String(player?.residency || baseRegion).toUpperCase();
  if (player?.resident_since && /^\d{4}-\d{2}-\d{2}$/.test(String(currentDate || ''))) {
    if (String(currentDate) >= String(player.resident_since)) {
      const targetRegion = String(player?.resident_region || '').trim().toUpperCase();
      home = targetRegion || baseRegion;
    }
  }
  // 中国港澳台（LMS）选手在 LPL 视为本土，不占用 LPL 外援名额
  if (baseRegion === 'LPL' && home === 'LMS') return 'LPL';
  return home;
}

/**
 * 校验拳头官方 2-Import Rule：单场 5 人首发最多 2 名外援（至少 3 名本赛区本土居民）
 */
export function evaluateImportRule(team, currentDate = '') {
  const teamRegion = String(team?.region || 'LPL').toUpperCase();
  const imports = [];
  const residents = [];
  for (const role of ROLES) {
    const p = team?.players?.[role];
    if (!p) continue;
    const eff = getEffectiveResidency(p, teamRegion, currentDate);
    if (eff !== teamRegion) imports.push({ role, ign: p.ign, residency: eff });
    else residents.push({ role, ign: p.ign, residency: eff });
  }
  return {
    teamRegion,
    importCount: imports.length,
    maxImports: MAX_IMPORTS_PER_LINEUP,
    valid: imports.length <= MAX_IMPORTS_PER_LINEUP,
    imports,
    residents,
  };
}

export function assertImportRuleValid(team, currentDate = '') {
  const check = evaluateImportRule(team, currentDate);
  if (!check.valid) {
    const names = check.imports.map((x) => `${x.ign}(${x.residency})`).join('、');
    throw new Error(
      `违反拳头官方外援规定（2-Import Rule）：${team.team_tag || team.team_name} 首发将出现 ${check.importCount} 名外援（${names}），单场 5 人首发最多仅允许 ${MAX_IMPORTS_PER_LINEUP} 名外援！`,
    );
  }
  return check;
}

export function normalizeTeamProfile(team) {
  if (!team || typeof team !== 'object') return team;
  const copy = clone(team);
  const reg = copy.region || 'LPL';
  copy.players = Object.fromEntries(
    ROLES.map((role) => [role, normalizePlayerModule(copy.players?.[role], role, `${copy.team_tag || 'P'}_${role}`, reg)]),
  );
  copy.bench = Array.isArray(copy.bench)
    ? copy.bench
        .filter((p) => p && String(p.ign || '').trim())
        .map((p) => normalizePlayerModule(p, p.role || 'Mid', '', reg))
    : [];
  return copy;
}

export function resolveEffectiveTeam(preset, teamOverrides = {}, stageId = '') {
  if (!preset) return null;
  const overridden = preset.preset_id && teamOverrides?.[preset.preset_id];
  const base = overridden ?? (stageId ? applyStageSignaturesToTeam(preset, stageId) : preset);
  return normalizeTeamProfile(base);
}

export function syncSeatedTeams(saved, updatedById) {
  for (const key of ['blueTeam', 'redTeam']) {
    const pid = saved[key]?.preset_id;
    if (pid && updatedById.has(pid)) {
      saved[key] = clone(updatedById.get(pid));
    }
  }
}

function collectSeasonTargets(presets, basePreset, stage, timelineStages, propagateSeason) {
  const targets = [basePreset];
  if (!propagateSeason || !basePreset?.season || !basePreset?.team_tag) return targets;
  const stageOrder = new Map((timelineStages || []).map((s, i) => [s.id, i]));
  const currentIdx = stageOrder.get(stage?.id) ?? -1;
  const tagLower = basePreset.team_tag.toLowerCase();
  for (const p of presets) {
    if (p.preset_id === basePreset.preset_id) continue;
    if (p.season !== basePreset.season || p.team_tag.toLowerCase() !== tagLower) continue;
    const pStages = Array.isArray(p.stage_ids) ? p.stage_ids : [];
    const maxStageIdx = pStages.length
      ? Math.max(...pStages.map((id) => stageOrder.get(id) ?? -1))
      : 999;
    if (currentIdx === -1 || maxStageIdx >= currentIdx) {
      targets.push(p);
    }
  }
  return targets;
}

/**
 * 战队间同位置首发选手模块化交换（并可选延续到同赛季后续赛段，直至下次比赛前持续生效）
 */
export function swapPlayersBetweenTeams({
  presets,
  saved,
  stage,
  timelineStages = [],
  currentDate,
  teamAId,
  teamBId,
  role,
  propagateSeason = true,
}) {
  const transferWindow = assertTransferWindowOpen(currentDate);
  if (!saved || typeof saved !== 'object') throw new Error('缺少大厅存档上下文，无法执行战队交易');
  saved.teamOverrides ||= {};
  if (!ROLES.includes(role)) throw new Error('无效的交换位置');
  if (!teamAId || !teamBId || teamAId === teamBId) throw new Error('请选择两支不同的战队进行位置交换');
  const baseA = presets.find((p) => p.preset_id === teamAId);
  const baseB = presets.find((p) => p.preset_id === teamBId);
  if (!baseA || !baseB) throw new Error('未找到指定的战队档案');

  const teamA = resolveEffectiveTeam(baseA, saved.teamOverrides);
  const teamB = resolveEffectiveTeam(baseB, saved.teamOverrides);
  const playerA = clone(teamA.players[role]);
  const playerB = clone(teamB.players[role]);

  const targetsA = collectSeasonTargets(presets, baseA, stage, timelineStages, propagateSeason);
  const targetsB = collectSeasonTargets(presets, baseB, stage, timelineStages, propagateSeason);
  const effectiveCheckDate = (preset) => (preset?.active_from && preset.active_from > currentDate ? preset.active_from : currentDate);

  const nextTransferWin = getNextTransferWindowAfter(currentDate);
  const lockUntilLabel = nextTransferWin ? `${nextTransferWin.start}（${nextTransferWin.label}）` : '赛季末';
  const noteA = `【转会锁定至 ${lockUntilLabel}】${teamA.team_tag} 引入 ${playerB.ign} 出任${ROLE_LABELS_CN[role]}（替换 ${playerA.ign}），世界书与阵容持续生效直至下一转会期自动校准。`;
  const noteB = `【转会锁定至 ${lockUntilLabel}】${teamB.team_tag} 引入 ${playerA.ign} 出任${ROLE_LABELS_CN[role]}（替换 ${playerB.ign}），世界书与阵容持续生效直至下一转会期自动校准。`;

  // 拳头官方外援名额硬校验：当前及延续到的全部后续赛段阵容均不得超过 2 名外援（全部通过后原子写入）
  const stagedUpdates = [];
  for (const preset of targetsA) {
    const next = resolveEffectiveTeam(preset, saved.teamOverrides);
    next.players[role] = clone(playerB);
    next.worldbook_entry = appendLockedWorldbookNote(next.worldbook_entry, noteA);
    assertImportRuleValid(next, effectiveCheckDate(preset));
    stagedUpdates.push([preset.preset_id, next]);
  }
  for (const preset of targetsB) {
    const next = resolveEffectiveTeam(preset, saved.teamOverrides);
    next.players[role] = clone(playerA);
    next.worldbook_entry = appendLockedWorldbookNote(next.worldbook_entry, noteB);
    assertImportRuleValid(next, effectiveCheckDate(preset));
    stagedUpdates.push([preset.preset_id, next]);
  }

  const updatedById = new Map();
  for (const [presetId, next] of stagedUpdates) {
    saved.teamOverrides[presetId] = next;
    updatedById.set(presetId, next);
  }

  syncSeatedTeams(saved, updatedById);
  const summary = `${teamA.team_tag} ${ROLE_LABELS_CN[role]} ${playerA.ign} ⇄ ${teamB.team_tag} ${ROLE_LABELS_CN[role]} ${playerB.ign}`;
  const timelineLock = lockTimelineUntilNextTransfer(saved, currentDate, summary);
  saved.rosterLedger = [
    { type: 'INTER_TEAM_ROLE_SWAP', stageId: stage?.id || '', date: currentDate, windowId: transferWindow.id, role, summary, resetAtDate: timelineLock?.resetAtDate || null, at: Date.now() },
    ...(Array.isArray(saved.rosterLedger) ? saved.rosterLedger : []),
  ].slice(0, 30);

  return { ok: true, summary, transferWindow, timelineLock, affectedPresetIds: [...updatedById.keys()] };
}

/**
 * 队内替补与【相同位置】首发自由互换（原首发自动进入替补席，禁止跨位置顶替）
 */
export function swapBenchWithStarter(team, benchIndex, targetRole = null, currentDate = '') {
  const normalized = normalizeTeamProfile(team);
  if (!Number.isInteger(benchIndex) || benchIndex < 0 || benchIndex >= normalized.bench.length) {
    throw new Error('无效的替补席序号');
  }
  const incoming = normalizePlayerModule(normalized.bench[benchIndex], normalized.bench[benchIndex]?.role || 'Mid', '', normalized.region);
  const role = targetRole ?? incoming.role;
  if (!ROLES.includes(role)) throw new Error('无效的首发位置');
  if (incoming.role !== role) {
    throw new Error(
      `同位置限制：替补 ${incoming.ign} 为${ROLE_LABELS_CN[incoming.role]}，仅可与${ROLE_LABELS_CN[incoming.role]}首发位互换，不能跨位置顶替${ROLE_LABELS_CN[role]}！`,
    );
  }
  const outgoing = normalizePlayerModule(normalized.players[role], role, '', normalized.region);
  normalized.players[role] = { ...incoming, role };
  normalized.bench[benchIndex] = { ...outgoing, role };
  assertImportRuleValid(normalized, currentDate);
  return {
    team: normalized,
    summary: `${normalized.team_tag} 同位置替补 ${incoming.ign} 顶替 ${outgoing.ign} 出任${ROLE_LABELS_CN[role]}`,
  };
}

/**
 * 队内两名首发互换位置
 */
export function swapStartersWithinTeam(team, roleA, roleB) {
  if (!ROLES.includes(roleA) || !ROLES.includes(roleB) || roleA === roleB) {
    throw new Error('请选择两个不同的首发位置');
  }
  const normalized = normalizeTeamProfile(team);
  const pA = clone(normalized.players[roleA]);
  const pB = clone(normalized.players[roleB]);
  normalized.players[roleA] = { ...pB, role: roleA };
  normalized.players[roleB] = { ...pA, role: roleB };
  return {
    team: normalized,
    summary: `${normalized.team_tag} 队内换位：${pA.ign}(${ROLE_LABELS_CN[roleA]}) ⇄ ${pB.ign}(${ROLE_LABELS_CN[roleB]})`,
  };
}

/**
 * 跨战队替补自由交换（战队 A 替补席选手 ⇄ 战队 B 任意首发位或替补位）
 */
export function swapBenchBetweenTeams({
  presets,
  saved,
  stage,
  timelineStages = [],
  currentDate,
  teamAId,
  benchIndexA,
  teamBId,
  targetRoleB = null,
  benchIndexB = null,
  propagateSeason = true,
}) {
  const transferWindow = assertTransferWindowOpen(currentDate);
  if (!saved || typeof saved !== 'object') throw new Error('缺少大厅存档上下文，无法执行战队交易');
  saved.teamOverrides ||= {};
  if (!teamAId || !teamBId || teamAId === teamBId) throw new Error('请选择两支不同的战队');
  const baseA = presets.find((p) => p.preset_id === teamAId);
  const baseB = presets.find((p) => p.preset_id === teamBId);
  if (!baseA || !baseB) throw new Error('未找到指定的战队档案');

  const teamA = resolveEffectiveTeam(baseA, saved.teamOverrides);
  const teamB = resolveEffectiveTeam(baseB, saved.teamOverrides);
  if (!Number.isInteger(benchIndexA) || benchIndexA < 0 || benchIndexA >= teamA.bench.length) {
    throw new Error(`${teamA.team_tag} 替补席没有该选手`);
  }
  const playerA = clone(teamA.bench[benchIndexA]);
  let playerB;
  let targetDesc = '';
  if (targetRoleB && ROLES.includes(targetRoleB)) {
    playerB = clone(teamB.players[targetRoleB]);
    const previewB = clone(teamB);
    previewB.players[targetRoleB] = { ...clone(playerA), role: targetRoleB };
    assertImportRuleValid(previewB, currentDate);
    targetDesc = `${ROLE_LABELS_CN[targetRoleB]} ${playerB.ign}`;
  } else if (Number.isInteger(benchIndexB) && benchIndexB >= 0 && benchIndexB < teamB.bench.length) {
    playerB = clone(teamB.bench[benchIndexB]);
    targetDesc = `替补 ${playerB.ign}`;
  } else {
    throw new Error('请指定对方要交换的首发位置或替补选手');
  }

  const targetsA = collectSeasonTargets(presets, baseA, stage, timelineStages, propagateSeason);
  const targetsB = collectSeasonTargets(presets, baseB, stage, timelineStages, propagateSeason);
  const effectiveCheckDate = (preset) => (preset?.active_from && preset.active_from > currentDate ? preset.active_from : currentDate);

  const findBenchSlot = (bench, player, fallbackIdx, isSourcePreset) => {
    if (isSourcePreset && Number.isInteger(fallbackIdx) && fallbackIdx >= 0 && fallbackIdx < bench.length) return fallbackIdx;
    const targetIgn = String(player?.ign || '').toLowerCase();
    const exact = bench.findIndex((p) => String(p?.ign || '').toLowerCase() === targetIgn && p?.role === player?.role);
    if (exact >= 0) return exact;
    return bench.findIndex((p) => String(p?.ign || '').toLowerCase() === targetIgn);
  };

  const stagedUpdates = [];
  for (const preset of targetsA) {
    const next = resolveEffectiveTeam(preset, saved.teamOverrides);
    const slotA = findBenchSlot(next.bench, playerA, benchIndexA, preset.preset_id === baseA.preset_id);
    if (slotA >= 0) next.bench[slotA] = clone(playerB);
    else next.bench.push(clone(playerB));
    stagedUpdates.push([preset.preset_id, next]);
  }
  for (const preset of targetsB) {
    const next = resolveEffectiveTeam(preset, saved.teamOverrides);
    if (targetRoleB && ROLES.includes(targetRoleB)) {
      next.players[targetRoleB] = { ...clone(playerA), role: targetRoleB };
      assertImportRuleValid(next, effectiveCheckDate(preset));
    } else {
      const slotB = findBenchSlot(next.bench, playerB, benchIndexB, preset.preset_id === baseB.preset_id);
      if (slotB >= 0) next.bench[slotB] = clone(playerA);
      else next.bench.push(clone(playerA));
    }
    stagedUpdates.push([preset.preset_id, next]);
  }

  const nextTransferWin = getNextTransferWindowAfter(currentDate);
  const lockUntilLabel = nextTransferWin ? `${nextTransferWin.start}（${nextTransferWin.label}）` : '赛季末';
  const summary = `${teamA.team_tag} 替补 ${playerA.ign} ⇄ ${teamB.team_tag} ${targetDesc}`;
  const lockNote = `【转会锁定至 ${lockUntilLabel}】${summary}，世界书与阵容持续生效直至下一转会期自动校准。`;

  const updatedById = new Map();
  for (const [presetId, next] of stagedUpdates) {
    next.worldbook_entry = appendLockedWorldbookNote(next.worldbook_entry, lockNote);
    saved.teamOverrides[presetId] = next;
    updatedById.set(presetId, next);
  }

  syncSeatedTeams(saved, updatedById);
  const timelineLock = lockTimelineUntilNextTransfer(saved, currentDate, summary);
  saved.rosterLedger = [
    { type: 'INTER_TEAM_BENCH_SWAP', stageId: stage?.id || '', date: currentDate, windowId: transferWindow.id, summary, resetAtDate: timelineLock?.resetAtDate || null, at: Date.now() },
    ...(Array.isArray(saved.rosterLedger) ? saved.rosterLedger : []),
  ].slice(0, 30);

  return { ok: true, summary, transferWindow, timelineLock, affectedPresetIds: [...updatedById.keys()] };
}

/**
 * 创建自定义主角并以当前日历时间、替补身份加入目标战队（世界书与替补席锁定保存至下一官方转会期后自动校准）
 */
const KEY_CAREER_CATEGORIES = new Set(['LPL_PO', 'LPL_REGIONAL', 'MSI', 'WORLDS']);

export function isKeyCareerMatch(match, protagonistTeamTag = '') {
  if (!match) return false;
  if (KEY_CAREER_CATEGORIES.has(match.category)) return true;
  // 常规赛未手动改写时默认按历史胜负计入积分榜，不阻断生涯时间轴推进。
  if (match.category === 'LPL_REG') return false;
  if (protagonistTeamTag) {
    const tag = String(protagonistTeamTag).toLowerCase();
    if (String(match.blue || '').toLowerCase() === tag || String(match.red || '').toLowerCase() === tag) return true;
  }
  return false;
}

/**
 * 计算在 careerStartDate 之前已落定的真实历史赛段（春季/夏季），这些历史积分与名次在生涯模式下永久锁定
 */
export function computeLockedHistoricalSplits(startDate) {
  const d = String(startDate || '').trim();
  const locked = {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return locked;
  for (const [season, ms] of Object.entries(LPL_SEASON_MILESTONES)) {
    locked[season] = {
      spring: Boolean(ms.springFinal && d > ms.springFinal),
      summer: Boolean(ms.summerFinal && d > ms.summerFinal),
    };
  }
  return locked;
}

/**
 * 生涯模式启动时，将注入日期之前的所有历史比赛按真实赛果锁定为不可篡改
 */
export function lockHistoricalBeforeCareerStart(saved, startDate, schedule = []) {
  if (!saved || typeof saved !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(String(startDate || ''))) return 0;
  saved.matchResults ||= {};
  let count = 0;
  for (const m of schedule || []) {
    if (!m?.id || !m.date || m.date >= startDate) continue;
    if (!m.historicalResult?.winner) continue;
    const winner = m.historicalResult.winner;
    const loser = String(m.blue).toLowerCase() === winner.toLowerCase() ? m.red : m.blue;
    saved.matchResults[m.id] = {
      winner,
      loser,
      score: m.historicalResult.score || '',
      source: 'HISTORICAL_LOCKED',
      locked: true,
      blue: m.blue,
      red: m.red,
      at: Date.now(),
    };
    count += 1;
  }
  return count;
}

export const CAREER_SCHEDULE_UNAVAILABLE = '赛程数据尚未就绪，生涯模式暂不能创建或推进。请返回日历等待赛程载入，或刷新后重试。';

/**
 * 生涯模式时间轴硬校验：
 * 1. 时间轴只能前进，不能后退（targetDate < currentDate 直接拒绝）
 * 2. 不能跳过 [currentDate, targetDate) 之间尚未结算的关键比赛节点（季后赛/冒泡赛/MSI/世界赛及主角所属战队赛程）
 */
export function validateCareerDateAdvance({
  careerMode,
  currentDate,
  targetDate,
  schedule = null,
  matchResults = {},
  drawOverrides = {},
} = {}) {
  if (!careerMode?.enabled) return { ok: true };
  const cur = String(currentDate || '').trim();
  const tgt = String(targetDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cur) || !/^\d{4}-\d{2}-\d{2}$/.test(tgt)) return { ok: true };
  if (tgt < cur) {
    return {
      ok: false,
      reason: 'NO_REWIND',
      message: `🔒 生涯模式时间轴只能前进不能后退（当前：${cur}，不可回退至 ${tgt}）。`,
    };
  }
  if (tgt === cur) return { ok: true };
  if (!Array.isArray(schedule)) {
    return { ok: false, reason: 'SCHEDULE_UNAVAILABLE', message: CAREER_SCHEDULE_UNAVAILABLE };
  }

  const sorted = [...schedule].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  for (const raw of sorted) {
    if (!raw?.date || raw.date < cur || raw.date >= tgt) continue;
    const result = matchResults?.[raw.id];
    const effective = resolveScheduledMatch(raw, drawOverrides, careerMode, result);
    if (!isKeyCareerMatch(effective, careerMode.teamTag) || resultForMatch(effective, result)) continue;
    return {
      ok: false,
      reason: 'BLOCKED_KEY_MATCH',
      blockingMatch: effective,
      message: `🔒 生涯模式禁止跳过未结算的关键比赛节点：${effective.date} ${effective.round}（${effective.blue} vs ${effective.red}）。请先打完该场或点击「跳过并结算」后再继续推进时间轴！`,
    };
  }
  return { ok: true };
}

// v4.3.4 的旧档没有记录自动段原文；只用创建时的字段还原，不按昵称猜测正文范围。
function protagonistWorldbookNote({ joinedAtDate, ign, role, ovr, residency, bio, resetAtDate, teamTag }) {
  return `【自定义主角 · ${joinedAtDate} 替补加盟（锁定至 ${resetAtDate || '赛季末'}）】${ign}（${ROLE_LABELS_CN[role]} · OVR ${ovr} · ${residency}）以替补身份加入 ${teamTag}，可与队内同位置首发随时互换${bio ? `；人设与打法：${bio}` : ''}。`;
}

export function createCustomProtagonist({
  presets,
  saved,
  stage,
  timelineStages = [],
  schedule = null,
  currentDate,
  teamPresetId,
  ign,
  role = 'Mid',
  ovr = 85,
  residency = '',
  signatures = [],
  bio = '',
}) {
  if (!saved || typeof saved !== 'object') throw new Error('缺少大厅存档上下文');
  if (!Array.isArray(schedule)) throw new Error(CAREER_SCHEDULE_UNAVAILABLE);
  saved.teamOverrides ||= {};
  const cleanIgn = String(ign || '').trim();
  if (!cleanIgn) throw new Error('请填写自定义主角 ID');
  if (!ROLES.includes(role)) throw new Error('请选择有效的位置');
  const baseTeam = presets.find((p) => p.preset_id === teamPresetId);
  if (!baseTeam) throw new Error('未找到目标战队档案');

  // 若之前已创建过旧自定义主角，先从原队首发与替补中彻底清理并还原被顶替的原首发
  const warning = saved.customProtagonist?.teamPresetId ? removeCustomProtagonist({ saved, presets }).warning : '';

  const nextTransferWin = getNextTransferWindowAfter(currentDate);
  const resetAtDate = nextTransferWin?.start || null;
  const nextWindowLabel = nextTransferWin?.label || '赛季末';
  const effResidency = String(residency || baseTeam.region || 'LPL').trim().toUpperCase();
  const protagonist = normalizePlayerModule({
    ign: cleanIgn,
    role,
    ovr,
    residency: effResidency,
    signatures,
    isCustomProtagonist: true,
    joinedAtDate: currentDate,
    bio: String(bio || '').trim(),
  }, role, cleanIgn, baseTeam.region);

  const note = protagonistWorldbookNote({ ...protagonist, resetAtDate, teamTag: baseTeam.team_tag });
  const worldbookNote = { text: note, presetIds: [] };
  const targets = collectSeasonTargets(presets, baseTeam, stage, timelineStages, true);
  const updatedById = new Map();

  for (const preset of targets) {
    if (preset.preset_id !== baseTeam.preset_id && resetAtDate && preset.active_from && preset.active_from >= resetAtDate) continue;
    const next = resolveEffectiveTeam(preset, saved.teamOverrides);
    next.bench = (next.bench || []).filter((p) => !p.isCustomProtagonist);
    next.bench.unshift(clone(protagonist));
    // 已有同文时不追加，也不把用户原有的段落归为自动生成。
    const original = String(next.worldbook_entry || '');
    if (!original.includes(note)) {
      next.worldbook_entry = original ? `${original}\n${note}` : note;
      worldbookNote.presetIds.push(preset.preset_id);
    }
    saved.teamOverrides[preset.preset_id] = next;
    updatedById.set(preset.preset_id, next);
  }

  syncSeatedTeams(saved, updatedById);
  const summary = `自定义主角 ${cleanIgn}（${ROLE_LABELS_CN[role]}）以替补身份加入 ${baseTeam.team_tag}`;
  const timelineLock = lockTimelineUntilNextTransfer(saved, currentDate, summary);
  saved.customProtagonist = {
    ...clone(protagonist),
    teamPresetId: baseTeam.preset_id,
    teamTag: baseTeam.team_tag,
    teamName: baseTeam.team_name,
    worldbookNote,
    resetAtDate,
    nextWindowLabel,
    affectedPresetIds: [...updatedById.keys()],
  };
  // 注入自定义主角默认开启「生涯模式」：时间轴只能前进、不可跳过关键赛点、注入前的积分与历史赛果全部锁定
  const lockedHistoricalSplits = computeLockedHistoricalSplits(currentDate);
  const lockedMatchCount = lockHistoricalBeforeCareerStart(saved, currentDate, schedule);
  saved.careerMode = {
    enabled: true,
    startedAtDate: currentDate,
    protagonistIgn: cleanIgn,
    teamPresetId: baseTeam.preset_id,
    teamTag: baseTeam.team_tag,
    lockedHistoricalSplits,
    lockedMatchCount,
  };
  if (saved.povConfig) {
    saved.povConfig.enabled = true;
    saved.povConfig.role = role;
  }
  saved.rosterLedger = [
    { type: 'CUSTOM_PROTAGONIST_JOIN', stageId: stage?.id || '', date: currentDate, role, summary, resetAtDate, careerMode: true, at: Date.now() },
    ...(Array.isArray(saved.rosterLedger) ? saved.rosterLedger : []),
  ].slice(0, 30);

  return { ok: true, protagonist: saved.customProtagonist, careerMode: saved.careerMode, timelineLock, summary, warning, affectedPresetIds: [...updatedById.keys()] };
}

/**
 * 彻底移除自定义主角（同时清理替补席与已晋升至首发位的主角，并还原原首发与已入座蓝红队伍）
 */
export function removeCustomProtagonist({ saved, presets = [], clearCareerMode = false } = {}) {
  if (!saved || typeof saved !== 'object') return { removed: false };
  const cp = saved.customProtagonist;
  const presetById = new Map((presets || []).map((p) => [p.preset_id, p]));
  const affected = Array.isArray(cp?.affectedPresetIds) ? cp.affectedPresetIds : [];
  const owners = new Set(Array.isArray(cp?.worldbookNote?.presetIds)
    ? cp.worldbookNote.presetIds : [cp?.teamPresetId, ...affected]);
  const note = cp?.worldbookNote?.text ?? (cp?.joinedAtDate && cp.ign ? protagonistWorldbookNote(cp) : '');
  let warning = '';
  const stripNote = (team, pid) => {
    const text = team.worldbook_entry;
    if (!cp || typeof text !== 'string' || !text.includes('【自定义主角 · ')) return false;
    // 自定义入座副本可能已脱离预设，此时还要确认它确实带有这个主角。
    if (pid && !owners.has(pid)) return false;
    if (!pid) {
      const players = [...Object.values(team.players || {}), ...(team.bench || [])];
      if (!owners.size || !players.some((p) => p?.isCustomProtagonist && p.ign === cp.ign && p.joinedAtDate === cp.joinedAtDate)) return false;
    }
    const start = typeof note === 'string' && note.startsWith('【自定义主角 · ') ? text.indexOf(note) : -1;
    const end = start + note.length;
    // 只接受唯一的完整段落（包括多行简介），不删除改写过的词条或正文中的引用。
    if (start < 0 || text.lastIndexOf(note) !== start || (start > 0 && text[start - 1] !== '\n')
      || (end !== text.length && !/^\r?\n/.test(text.slice(end)))) {
      warning = ' 有主角词条无法确认归属，已保留原文，请手动检查战队世界书。';
      return false;
    }
    team.worldbook_entry = start
      ? text.slice(0, start).replace(/\r?\n$/, '') + text.slice(end)
      : text.slice(end).replace(/^\r?\n/, '');
    return true;
  };
  const stripFromTeam = (team, pid) => {
    if (!team || typeof team !== 'object') return false;
    const basePreset = presetById.get(pid);
    let changed = stripNote(team, pid);
    const origBenchLen = (team.bench || []).length;
    team.bench = (team.bench || []).filter((p) => !p?.isCustomProtagonist);
    if (team.bench.length !== origBenchLen) changed = true;
    for (const role of ROLES) {
      if (!team.players?.[role]?.isCustomProtagonist) continue;
      changed = true;
      const canonicalStarter = basePreset?.players?.[role];
      const benchIdx = canonicalStarter
        ? team.bench.findIndex((p) => p?.role === role && String(p?.ign || '').toLowerCase() === String(canonicalStarter.ign || '').toLowerCase())
        : team.bench.findIndex((p) => p?.role === role);
      if (benchIdx >= 0) {
        team.players[role] = { ...clone(team.bench.splice(benchIdx, 1)[0]), role };
      } else if (canonicalStarter) {
        team.players[role] = normalizePlayerModule(clone(canonicalStarter), role, '', team.region);
      }
    }
    return changed;
  };

  const affectedPresetIds = [];
  for (const [pid, team] of Object.entries(saved.teamOverrides || {})) {
    if (stripFromTeam(team, pid)) affectedPresetIds.push(pid);
  }
  // 分别清理副本，避免覆盖入座后单独编辑的战术。
  for (const seated of [saved.blueTeam, saved.redTeam]) {
    if (seated) stripFromTeam(seated, seated.preset_id);
  }
  saved.customProtagonist = null;
  if (clearCareerMode) saved.careerMode = null;
  return { removed: Boolean(cp) || affectedPresetIds.length > 0, affectedPresetIds, warning };
}
