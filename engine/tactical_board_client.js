/**
 * 悬浮战术板多通道对话引擎与实时上下文提取器 (Tactical Board Client)
 * 职责：
 * 1. 自动感知当前插件处于大厅还是 BP 舞台，提取四服版本、峡谷四大机制、装备符文法则与双方阵容/BP 进度；
 * 2. 支持多通道对话：AUTO / OPENAI_A / OPENAI_B / SILLYTAVERN / LOCAL_COACH（100% 离线兜底）；
 * 3. 复用端点安全校验、redirect: 'error'、思考块剥离与 AbortController 超时/取消机制，不持久化 API Key。
 */

import { ROLES, ROLE_LABELS_CN, getCurrentTurn, isChampionSelectable } from './bp_board_state.js';
import { getActiveRealmPatches, resolveActiveRiftMechanics } from './timeline_rules.js';
import { S9_STAT_SHARD_ROWS, getRuneProposalRequirements } from './loadout_rules.js';
import { normalizeChatCompletionsUrl, normalizeModelsUrl } from './opponent_ai_client.js';

const DEFAULT_DEADLINE_MS = 45_000;
const MAX_HISTORY_MESSAGES = 12;

export const TACTICAL_CHANNELS = Object.freeze([
  Object.freeze({ id: 'AUTO', label: '⚡ 智能优先' }),
  Object.freeze({ id: 'TACTICAL_CUSTOM', label: '🎯 战术板独立 API' }),
  Object.freeze({ id: 'OPENAI_A', label: '🌐 复用主设置 · 通道 A' }),
  Object.freeze({ id: 'OPENAI_B', label: '🌐 复用主设置 · 通道 B' }),
  Object.freeze({ id: 'SILLYTAVERN', label: '🍻 酒馆当前连接' }),
  Object.freeze({ id: 'LOCAL_COACH', label: '🧠 本地离线战术简评' }),
]);

export function getTacticalChannelLabel(channelId) {
  return TACTICAL_CHANNELS.find((item) => item.id === channelId)?.label || '🧠 本地离线战术简评';
}

export function hasSillyTavernGenerateRaw() {
  const tavern = globalThis.window?.SillyTavern ?? globalThis.SillyTavern;
  return typeof tavern?.getContext?.()?.generateRaw === 'function';
}

export function validateTacticalEndpointUrl(baseUrl, urlBuilder = normalizeChatCompletionsUrl) {
  let url;
  try {
    url = new URL(urlBuilder(baseUrl));
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
      throw new Error();
    }
  } catch {
    throw new Error('请填写不含内嵌凭据的 HTTP(S) API 地址。');
  }
  return url;
}

export async function fetchTacticalModelList(apiConfig, {
  signal,
  fetchImpl = globalThis.fetch,
  deadlineMs = DEFAULT_DEADLINE_MS,
} = {}) {
  return withDeadline(signal, async (requestSignal) => {
    const cfg = apiConfig && typeof apiConfig === 'object' ? apiConfig : {};
    const url = validateTacticalEndpointUrl(cfg.baseUrl, normalizeModelsUrl);
    const headers = { 'Content-Type': 'application/json' };
    if (typeof cfg.apiKey === 'string' && cfg.apiKey.trim()) {
      headers.Authorization = `Bearer ${cfg.apiKey.trim()}`;
    }
    const resp = await fetchImpl(url, {
      method: 'GET',
      headers,
      signal: requestSignal,
      redirect: 'error',
    });
    requestSignal.throwIfAborted();
    if (!resp.ok) {
      throw new Error(`拉取模型失败 (HTTP ${resp.status})`);
    }
    const data = await resp.json();
    requestSignal.throwIfAborted();
    return Array.isArray(data?.data)
      ? data.data.map((m) => m?.id).filter((id) => typeof id === 'string' && id.trim())
      : [];
  }, deadlineMs);
}

/**
 * 解析回答末尾的 ```miccheck-loadout 代码块。
 * 不会读取 AI 指定的目标选手或队伍；目标始终由插件当前整备状态决定。
 */
export function parseLoadoutProposal(rawText) {
  const original = String(rawText ?? '');
  const matches = [...original.matchAll(/```miccheck-loadout[ \t]*\r?\n([\s\S]*?)```/gi)];
  if (!matches.length) return { found: false, patch: null, error: '', cleanText: original };
  let cleanText = original;
  for (const match of matches) cleanText = cleanText.replace(match[0], '');
  cleanText = cleanText.trim();
  if (matches.length > 1) {
    return { found: true, patch: null, error: 'AI 返回了多个配装建议，无法确定应用哪一份。', cleanText };
  }
  let patch;
  try {
    patch = JSON.parse(matches[0][1].trim());
  } catch {
    return { found: true, patch: null, error: 'AI 配装建议不是有效的 JSON，未应用。', cleanText };
  }
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    return { found: true, patch: null, error: 'AI 配装建议必须是 JSON 对象，未应用。', cleanText };
  }
  return { found: true, patch, error: '', cleanText };
}

/**
 * 生成给用户核对的中文配装差异；只负责展示，真正应用前仍由 loadout_rules 严格校验。
 */
export function summarizeLoadoutProposalChanges(currentConfig, patch, actionSchema) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return [];
  const schemaDesc = actionSchema && typeof actionSchema === 'object' ? actionSchema : null;
  const trees = new Map((schemaDesc?.trees || []).map((tree) => [tree.id, tree]));
  const keystoneNames = new Map();
  const minorNames = new Map();
  for (const tree of schemaDesc?.trees || []) {
    for (const keystone of tree.keystones || []) keystoneNames.set(keystone.id, keystone.nameCn || keystone.id);
    for (const row of tree.minorRows || []) {
      for (const rune of row) minorNames.set(rune.id, rune.nameCn || rune.id);
    }
  }
  const runePageNames = new Map((schemaDesc?.runePages || []).map((page) => [page.id, page.nameCn || page.id]));
  const shardNames = new Map();
  for (const row of schemaDesc?.statShardRows || []) {
    for (const option of row.options || []) shardNames.set(option.id, option.nameCn || option.id);
  }
  const displayName = (map, id) => (id === undefined || id === null || id === '' ? '未设置' : (map.get(id) || String(id)));
  const displayList = (map, ids) => (Array.isArray(ids) ? ids.map((id) => displayName(map, id)).join(' / ') : '无效');
  const current = currentConfig && typeof currentConfig === 'object' ? currentConfig : {};
  const lines = [];
  const add = (label, before, after) => {
    if (before !== after) lines.push(`${label}：${before} → ${after}`);
  };
  const treeName = (id) => displayName(new Map([...trees].map(([key, tree]) => [key, tree.nameCn || key])), id);
  if (Object.hasOwn(patch, 'primaryTreeId')) add('主系', treeName(current.primaryTreeId), treeName(patch.primaryTreeId));
  if (Object.hasOwn(patch, 'keystoneId')) add('基石', displayName(keystoneNames, current.keystoneId), displayName(keystoneNames, patch.keystoneId));
  if (Object.hasOwn(patch, 'primaryMinors')) add('主系小符文', displayList(minorNames, current.primaryMinors), displayList(minorNames, patch.primaryMinors));
  if (Object.hasOwn(patch, 'secondaryTreeId')) add('副系', treeName(current.secondaryTreeId), treeName(patch.secondaryTreeId));
  if (Object.hasOwn(patch, 'secondaryMinors')) add('副系小符文', displayList(minorNames, current.secondaryMinors), displayList(minorNames, patch.secondaryMinors));
  if (Object.hasOwn(patch, 'statShards')) {
    const beforeShards = Array.isArray(current.statShards) ? current.statShards : [];
    const afterShards = Array.isArray(patch.statShards) ? patch.statShards : [];
    if (!Array.isArray(patch.statShards)) lines.push('属性碎片：无效');
    else {
      for (let row = 0; row < Math.max(beforeShards.length, afterShards.length); row += 1) {
        add(`属性碎片第${row + 1}行`, displayName(shardNames, beforeShards[row]), displayName(shardNames, afterShards[row]));
      }
    }
  }
  if (Object.hasOwn(patch, 'runePageId')) add('经典符文页', displayName(runePageNames, current.runePageId), displayName(runePageNames, patch.runePageId));
  const allowed = Array.isArray(schemaDesc?.fields) ? schemaDesc.fields : [];
  const unknownFields = Object.keys(patch).filter((key) => !allowed.includes(key));
  if (unknownFields.length) lines.push(`⚠️ 不允许调整的字段：${unknownFields.join('、')}`);
  const missingFields = allowed.filter((key) => !Object.hasOwn(patch, key));
  if (missingFields.length) lines.push(`⚠️ 缺少字段：${missingFields.join('、')}`);
  if (!lines.length) return ['与当前选手的配装相同'];
  return lines;
}

export function stripThinkingBlocks(rawText) {
  let text = String(rawText ?? '');
  if (!text) return '';
  // 先剥离成对的 <think>...</think> 与 <reasoning>...</reasoning>
  text = text.replace(/<think\b[^>]*>[\s\S]*?<\/think\s*>/gi, '');
  text = text.replace(/<reasoning\b[^>]*>[\s\S]*?<\/reasoning\s*>/gi, '');
  // 兼容端点省略起始 <think> 标签的情况：仅保留最后一个闭合 </think> 之后的正文
  const lastClose = text.search(/<\/think\s*>/i);
  if (lastClose !== -1) {
    const matches = [...text.matchAll(/<\/think\s*>/gi)];
    const tail = matches.at(-1);
    if (tail) text = text.slice(tail.index + tail[0].length);
  }
  // 兜底移除残留未闭合的 <think> 尾部
  text = text.replace(/<think\b[^>]*>[\s\S]*$/gi, '');
  return text.trim();
}

export function resolveTacticalChannel(requestedChannel, {
  apiChannels = {},
  enableChannelB = false,
  tacticalApiConfig = null,
} = {}) {
  const req = String(requestedChannel || 'AUTO').toUpperCase();
  const custom = tacticalApiConfig && typeof tacticalApiConfig === 'object' ? tacticalApiConfig : {};
  const chA = apiChannels?.A && typeof apiChannels.A === 'object' ? apiChannels.A : {};
  const chB = apiChannels?.B && typeof apiChannels.B === 'object' ? apiChannels.B : {};
  const hasCustom = typeof custom.apiKey === 'string' && custom.apiKey.trim().length > 0
    && typeof custom.baseUrl === 'string' && custom.baseUrl.trim().length > 0;
  const hasKeyA = typeof chA.apiKey === 'string' && chA.apiKey.trim().length > 0
    && typeof chA.baseUrl === 'string' && chA.baseUrl.trim().length > 0;

  if (req === 'TACTICAL_CUSTOM') {
    return { channel: 'TACTICAL_CUSTOM', apiConfig: custom, label: getTacticalChannelLabel('TACTICAL_CUSTOM') };
  }
  if (req === 'OPENAI_A') {
    return { channel: 'OPENAI_A', apiConfig: chA, label: getTacticalChannelLabel('OPENAI_A') };
  }
  if (req === 'OPENAI_B') {
    const hasBaseB = typeof chB.baseUrl === 'string' && chB.baseUrl.trim().length > 0;
    if (enableChannelB && hasBaseB) {
      return { channel: 'OPENAI_B', apiConfig: chB, label: getTacticalChannelLabel('OPENAI_B') };
    }
    // 独立通道 B 关闭时不读取 B 的地址或密钥，也不向其发送任何上下文。
    return {
      channel: 'OPENAI_A',
      apiConfig: chA,
      label: enableChannelB ? '🌐 复用主设置 · 通道 A（通道 B 未完整配置）' : '🌐 复用主设置 · 通道 A（独立 B 已关闭）',
    };
  }
  if (req === 'SILLYTAVERN') {
    return { channel: 'SILLYTAVERN', apiConfig: null, label: getTacticalChannelLabel('SILLYTAVERN') };
  }
  if (req === 'LOCAL_COACH') {
    return { channel: 'LOCAL_COACH', apiConfig: null, label: getTacticalChannelLabel('LOCAL_COACH') };
  }

  // AUTO: 战术板独立 API -> 主设置通道 A -> 酒馆连接 -> 本地离线引擎
  if (hasCustom) {
    return { channel: 'TACTICAL_CUSTOM', apiConfig: custom, label: `${getTacticalChannelLabel('TACTICAL_CUSTOM')}（自动）` };
  }
  if (hasKeyA) {
    return { channel: 'OPENAI_A', apiConfig: chA, label: `${getTacticalChannelLabel('OPENAI_A')}（自动）` };
  }
  if (hasSillyTavernGenerateRaw()) {
    return { channel: 'SILLYTAVERN', apiConfig: null, label: `${getTacticalChannelLabel('SILLYTAVERN')}（自动）` };
  }
  return { channel: 'LOCAL_COACH', apiConfig: null, label: `${getTacticalChannelLabel('LOCAL_COACH')}（离线兜底）` };
}

function formatTeamLineup(team, champLookup = null) {
  if (!team) return { tag: '未选', name: '未选战队', coach: '', avgOvr: 0, starters: [] };
  const starters = ROLES.map((role) => {
    const p = team.players?.[role] || {};
    const sigNames = (Array.isArray(p.signatures) ? p.signatures : [])
      .slice(0, 3)
      .map((id) => champLookup?.[id]?.name_cn || id);
    return {
      role,
      roleCn: ROLE_LABELS_CN[role] || role,
      ign: p.ign || role,
      ovr: Number.isFinite(Number(p.ovr)) ? Number(p.ovr) : 85,
      signatures: sigNames,
    };
  });
  const avgOvr = starters.length
    ? Math.round((starters.reduce((sum, s) => sum + s.ovr, 0) / starters.length) * 10) / 10
    : 0;
  return {
    tag: team.team_tag || team.team_name || '未选',
    name: team.team_name || team.team_tag || '未选战队',
    coach: team.coach_name || '',
    avgOvr,
    starters,
  };
}

function describePhaseCn(phase) {
  if (phase === 'DRAFTING') return 'BP 禁选进行中';
  if (phase === 'SWAP') return '分路交换阶段';
  if (phase === 'COMPLETE') return 'BP 终局完成';
  return phase || '未知阶段';
}

function buildLoadoutActionSchema(requirements) {
  const { schema, reforged, fields } = requirements;
  return {
    season: schema.season,
    systemType: schema.systemType,
    hasStatShards: Boolean(schema.hasStatShards),
    fields: [...fields],
    trees: (schema.trees || []).map((tree) => ({
      id: tree.id,
      nameCn: tree.nameCn,
      keystones: (tree.keystones || []).map((keystone) => ({ id: keystone.id, nameCn: keystone.nameCn })),
      minorRows: (tree.minorRows || []).map((row) => row.map((rune) => ({ id: rune.id, nameCn: rune.nameCn }))),
    })),
    runePages: reforged ? [] : (schema.runePages || []).map((page) => ({ id: page.id, nameCn: page.nameCn })),
    statShardRows: schema.hasStatShards
      ? S9_STAT_SHARD_ROWS.map((row) => ({
          id: row.id,
          nameCn: row.labelCn,
          options: row.options.map((option) => ({ id: option.id, nameCn: option.nameCn })),
        }))
      : [],
  };
}

function describeLoadoutActionSchema(schemaDesc) {
  const lines = [];
  lines.push(`- 可用的主/副系树：${schemaDesc.trees.map((tree) => `${tree.id}（${tree.nameCn}）`).join('、')}。`);
  for (const tree of schemaDesc.trees) {
    lines.push(`  · ${tree.id} 基石：${tree.keystones.map((k) => `${k.id}（${k.nameCn}）`).join('、')}。`);
    tree.minorRows.forEach((row, index) => {
      lines.push(`    ${tree.id} 第 ${index + 1} 行小符文：${row.map((r) => `${r.id}（${r.nameCn}）`).join('、')}。`);
    });
  }
  if (schemaDesc.runePages.length) {
    lines.push(`- 可用经典符文页：${schemaDesc.runePages.map((p) => `${p.id}（${p.nameCn}）`).join('、')}。`);
  }
  if (schemaDesc.statShardRows.length) {
    for (const [index, row] of schemaDesc.statShardRows.entries()) {
      lines.push(`- 属性碎片第 ${index + 1} 行（${row.nameCn}）：${row.options.map((o) => `${o.id}（${o.nameCn}）`).join('、')}。`);
    }
  }
  lines.push(`- JSON 必须完整包含且只能包含这些字段：${schemaDesc.fields.join('、')}。`);
  return lines.join('\n');
}

function buildTacticalLoadoutPrompt({ target, ownTeamRunes, actionSchema }) {
  const lines = [];
  lines.push('【己方队伍当前符文配置（仅提供己方队伍；未提供敌方符文配置）】');
  for (const entry of ownTeamRunes) {
    lines.push(`- ${entry.roleCn} ${entry.ign}${entry.champName ? ` · ${entry.champName}` : ' · 未锁定英雄'}：${entry.runeLabel || '尚未配置（整备未开始或尚未选中英雄）'}`);
  }
  if (!ownTeamRunes.length) lines.push('- 当前没有可读取的己方符文配置。');
  lines.push('【AI 配装调整权限与协议】');
  if (!target) {
    lines.push('- 当前没有选中的己方选手，不可应用任何配装调整；请只提供文字建议，不要输出 miccheck-loadout 代码块。');
    return lines;
  }
  const targetLine = `${target.sideCn} · ${target.roleCn} ${target.ign}${target.champName ? ` · ${target.champName}` : ''}`;
  lines.push(`- 当前选中的己方选手：${targetLine}。`);
  if (!target.editable) {
    lines.push(`- 当前不可应用调整：${target.reason || '当前不在可整备阶段'}。请只提供文字建议，不要输出 miccheck-loadout 代码块。`);
    return lines;
  }
  lines.push('- 你只能调整上面这一名己方选手的符文/天赋。禁止调整其他己方选手、敌方选手、召唤师技能、英雄、分路、Ban/Pick 或任何其他状态。不要声称已经修改；插件只会根据你的建议提供“应用”按钮，由用户确认后才写入整备台。');
  lines.push('- 仅当确实建议修改当前选手时，在回答末尾附唯一一个 ```miccheck-loadout 代码块。代码块内只放一个完整合法的 JSON 对象，不要混入解释；必须使用下列当期合法 ID。');
  lines.push(`- 当前目标选手的符文配置 JSON（只读参考）：${JSON.stringify(target.runeConfig || {})}`);
  if (actionSchema) lines.push(describeLoadoutActionSchema(actionSchema));
  lines.push('- 不要修改召唤师技能，不要输出 side、slotIndex、选手、英雄或任何其他字段。');
  return lines;
}

export function buildTacticalContextSnapshot(app, { boardMode = null } = {}) {
  const pure = app?.pure;
  const hasBoard = Boolean(pure?.board);
  const pureOverlayHidden = Boolean(pure?.overlayEl?.classList?.contains?.('mc-hidden'));
  const hubOverlayVisible = Boolean(app?.overlay && !app.overlay.classList?.contains?.('mc-hidden'));
  const seriesBpInProgress = !pure?.series || pure.series.phase === 'IN_GAME';
  const isLiveBpStage = Boolean(
    hasBoard
    && seriesBpInProgress
    && (pure?.overlayEl ? !pureOverlayHidden : Boolean(pure?.hasActiveMatch?.() && !hubOverlayVisible))
  );
  const isReserveMode = boardMode === 'reserve';
  const isBpStage = !isReserveMode && isLiveBpStage;

  const board = isBpStage ? pure.board : null;
  const stage = isBpStage
    ? (board?.stagePool?.stage || pure?.currentStage || app?.stage || null)
    : (app?.stage || app?.selection?.stage || null);
  const currentDate = isBpStage
    ? (pure?.settings?.currentDate || stage?.currentDate || app?.selection?.currentDate || app?.config?.currentDate || '')
    : (app?.selection?.currentDate || app?.config?.currentDate || stage?.currentDate || '');

  const champLookup = board?.stagePool?.byId || app?.champions || null;
  const realms = getActiveRealmPatches(currentDate || stage?.currentDate, stage);
  const riftMechanics = resolveActiveRiftMechanics(currentDate || stage?.currentDate, stage);

  const blueTeamRaw = isBpStage ? board?.blueTeam : app?.config?.blueTeam;
  const redTeamRaw = isBpStage ? board?.redTeam : app?.config?.redTeam;
  const blueTeam = formatTeamLineup(blueTeamRaw, champLookup);
  const redTeam = formatTeamLineup(redTeamRaw, champLookup);

  const realmSummary = [
    realms?.TR ? `比赛服 ${realms.TR.patch}${realms.TR.isLocked ? '（锁版）' : ''}` : '',
    realms?.KR ? `韩服 ${realms.KR.patch}` : '',
    realms?.CN ? `国服 ${realms.CN.patch}` : '',
    realms?.PBE ? `美测服 ${realms.PBE.patch}` : '',
  ].filter(Boolean).join(' / ');

  const lines = [];
  let bpInfo = null;
  let summaryText = '';
  let quickPrompts = [];
  let ownTeamRunes = [];
  let loadoutActionTarget = null;
  let loadoutActionSchema = null;
  let tacticalScopeKey = null;

  if (isBpStage && board) {
    const turn = getCurrentTurn(board);
    const mapChamp = (id) => board.stagePool?.byId?.[id]?.name_cn || id;
    const blueBans = (board.bans?.BLUE || []).filter(Boolean).map(mapChamp);
    const redBans = (board.bans?.RED || []).filter(Boolean).map(mapChamp);
    const mapPicks = (side) => (board.slots?.[side] || []).map((slot, idx) => {
      const champ = slot.lockedChampId ? board.stagePool?.byId?.[slot.lockedChampId] : null;
      return {
        index: idx,
        role: slot.assignedRole,
        roleCn: ROLE_LABELS_CN[slot.assignedRole] || slot.assignedRole,
        ign: slot.ign || slot.assignedRole,
        champId: slot.lockedChampId || null,
        champName: champ?.name_cn || slot.lockedChampId || '',
        tier: champ?.best_tier || '',
        tags: Array.isArray(champ?.tags) ? champ.tags : [],
      };
    });
    const bluePicks = mapPicks('BLUE');
    const redPicks = mapPicks('RED');
    const lockedBlue = bluePicks.filter((p) => p.champId);
    const lockedRed = redPicks.filter((p) => p.champId);

    const series = pure?.series
      ? {
          format: pure.series.format,
          currentGame: pure.series.currentGame,
          roundLabel: pure.series.roundLabel || '',
          scoreA: pure.series.score?.A ?? 0,
          scoreB: pure.series.score?.B ?? 0,
          tagA: pure.series.teams?.A?.team_tag || 'A',
          tagB: pure.series.teams?.B?.team_tag || 'B',
        }
      : null;

    const topAvailable = (board.stagePool?.available || [])
      .filter((c) => isChampionSelectable(board, c.id))
      .slice(0, 12)
      .map((c) => `${c.name_cn}(${(c.roles || []).map((r) => ROLE_LABELS_CN[r] || r).join('/')}, ${c.best_tier || 'T2'})`);
    const turnStep = Number.isInteger(turn?.turnIndex) ? turn.turnIndex : null;

    bpInfo = {
      phase: board.phase,
      phaseCn: describePhaseCn(board.phase),
      turn: turn ? { step: turnStep, side: turn.side, type: turn.type, label: turn.label || `${turn.side} ${turn.type}` } : null,
      blueBans,
      redBans,
      bluePicks,
      redPicks,
      lockedBlue,
      lockedRed,
      series,
      topAvailable,
    };

    summaryText = `BP 舞台 · ${blueTeam.tag} vs ${redTeam.tag} · ${bpInfo.phaseCn}${turn ? `（${turn.side === 'BLUE' ? '蓝方' : '红方'} ${turn.type}）` : ''} · Patch ${riftMechanics.effectivePatch}`;

    lines.push(`【当前场景】BP 实时舞台（${bpInfo.phaseCn}）`);
    if (series) {
      lines.push(`【系列赛】${series.format}${series.roundLabel ? ` · ${series.roundLabel}` : ''} · 第 ${series.currentGame} 局（${series.tagA} ${series.scoreA}:${series.scoreB} ${series.tagB}）`);
    }
    lines.push(`【日期与生效版本】${currentDate || '未知日期'} · ${stage?.stage_name || ''} · 生效版本 Patch ${riftMechanics.effectivePatch}（${realmSummary}）`);
    lines.push(`【蓝方战队】${blueTeam.name} (${blueTeam.tag})${blueTeam.coach ? `｜教练：${blueTeam.coach}` : ''}`);
    lines.push(`  首发：${blueTeam.starters.map((s) => `${s.roleCn} ${s.ign}(OVR ${s.ovr})`).join(' / ')}`);
    lines.push(`  已 Ban：${blueBans.length ? blueBans.join('、') : '暂无'}`);
    lines.push(`  已 Pick：${lockedBlue.length ? lockedBlue.map((p) => `${p.roleCn}:${p.champName}`).join('、') : '暂无'}`);
    lines.push(`【红方战队】${redTeam.name} (${redTeam.tag})${redTeam.coach ? `｜教练：${redTeam.coach}` : ''}`);
    lines.push(`  首发：${redTeam.starters.map((s) => `${s.roleCn} ${s.ign}(OVR ${s.ovr})`).join(' / ')}`);
    lines.push(`  已 Ban：${redBans.length ? redBans.join('、') : '暂无'}`);
    lines.push(`  已 Pick：${lockedRed.length ? lockedRed.map((p) => `${p.roleCn}:${p.champName}`).join('、') : '暂无'}`);
    if (turn) {
      const turnLabel = turnStep !== null ? `第 ${turnStep + 1} 手` : (turn.label || '当前轮次');
      lines.push(`【当前轮次】${turnLabel} · ${turn.side === 'BLUE' ? '蓝色方' : '红色方'} ${turn.type === 'BAN' ? '禁用(BAN)' : '选用(PICK)'}`);
    }
    if (topAvailable.length) {
      lines.push(`【当前池内高优先级可用英雄】${topAvailable.slice(0, 8).join('、')}`);
    }
    lines.push(`【峡谷四大机制与装备符文法则】${riftMechanics.promptDirectiveSummary}`);

    const access = typeof pure?.getTacticalLoadoutAccess === 'function' ? pure.getTacticalLoadoutAccess() : null;
    if (access?.side === 'BLUE' || access?.side === 'RED') {
      tacticalScopeKey = access.scopeKey || `${access.side}:HUMAN`;
      ownTeamRunes = Array.isArray(access.ownTeamRunes) ? access.ownTeamRunes : [];
      const rawTarget = access.target && access.target.side === access.side ? access.target : null;
      if (rawTarget) {
        loadoutActionTarget = { ...rawTarget };
        const requirements = getRuneProposalRequirements(stage);
        loadoutActionSchema = buildLoadoutActionSchema(requirements);
      }
      lines.push(...buildTacticalLoadoutPrompt({
        target: loadoutActionTarget,
        ownTeamRunes,
        actionSchema: loadoutActionSchema,
      }));
      if (loadoutActionTarget?.editable) {
        summaryText += ` · 可调整 ${loadoutActionTarget.roleCn} ${loadoutActionTarget.ign}`;
      }
    }

    quickPrompts = [
      '分析当前 BP 阵容优劣',
      '给我下一手 Ban/Pick 建议',
      '中后期团战怎么打？',
      '结合当期版本机制与装备符文复盘',
    ];
    if (loadoutActionTarget?.editable) {
      quickPrompts.unshift(`帮我调整当前选手 ${loadoutActionTarget.roleCn} ${loadoutActionTarget.ign} 的天赋`);
    }
  } else {
    summaryText = isReserveMode
      ? `战术储备 · ${currentDate || '未知日期'} · 比赛服 ${realms?.TR?.patch || stage?.patch || ''} · ${blueTeam.tag} vs ${redTeam.tag}`
      : `大厅 · ${currentDate || '未知日期'} · 比赛服 ${realms?.TR?.patch || stage?.patch || ''} · ${blueTeam.tag} vs ${redTeam.tag}`;

    lines.push(isReserveMode
      ? '【当前场景】战术储备分析（多会话长期赛训与体系打磨）'
      : '【当前场景】赛季大厅（日历 / 战队 / 版本 / 赛前筹备）');
    lines.push(`【当前日期与赛段】${currentDate || '未知日期'} · ${stage?.stage_name || ''}`);
    lines.push(`【当期四服版本】${realmSummary}`);
    lines.push(`【蓝方战队】${blueTeam.name} (${blueTeam.tag})${blueTeam.coach ? `｜教练：${blueTeam.coach}` : ''}｜均分 ${blueTeam.avgOvr}`);
    lines.push(`  五路首发：${blueTeam.starters.map((s) => `${s.roleCn} ${s.ign}(OVR ${s.ovr}${s.signatures.length ? `·${s.signatures.join('/')}` : ''})`).join(' / ')}`);
    lines.push(`【红方战队】${redTeam.name} (${redTeam.tag})${redTeam.coach ? `｜教练：${redTeam.coach}` : ''}｜均分 ${redTeam.avgOvr}`);
    lines.push(`  五路首发：${redTeam.starters.map((s) => `${s.roleCn} ${s.ign}(OVR ${s.ovr}${s.signatures.length ? `·${s.signatures.join('/')}` : ''})`).join(' / ')}`);
    lines.push(`【峡谷机制摘要】中立资源：${riftMechanics.neutral.headline}｜防御塔：${riftMechanics.turret.headline}｜野区：${riftMechanics.jungle.headline}`);
    lines.push(`【装备与符文法则】${riftMechanics.itemRune.headline}；基石：${riftMechanics.itemRune.keystoneRule}；核心装备：${riftMechanics.itemRune.coreItemRule}；辅助功能：${riftMechanics.itemRune.supportAndUtilityRule}`);

    quickPrompts = isReserveMode
      ? [
          '梳理当前版本 S 级战术体系',
          '制定对阵当前强队的 BO5 战术储备',
          '对比四服版本差异与前瞻趋势',
          '围绕核心选手设计招牌体系',
        ]
      : [
          '解读当前版本机制与装备符文',
          '分析当前蓝红双队对位',
          '制定赛前 BP 针对思路',
          '对比当前四服版本差异',
        ];
  }

  return {
    mode: isBpStage ? 'bp' : (isReserveMode ? 'reserve' : 'hub'),
    hasLiveBp: isLiveBpStage,
    currentDate,
    stageId: stage?.id || '',
    stageName: stage?.stage_name || '',
    effectivePatch: riftMechanics.effectivePatch,
    realms,
    riftMechanics,
    blueTeam,
    redTeam,
    bp: bpInfo,
    ownTeamRunes,
    loadoutActionTarget,
    loadoutActionSchema,
    tacticalScopeKey,
    summaryText,
    promptText: lines.join('\n'),
    quickPrompts,
  };
}

async function withDeadline(signal, run, deadlineMs = DEFAULT_DEADLINE_MS) {
  signal?.throwIfAborted();
  const budgetMs = Number.isFinite(deadlineMs) && deadlineMs > 0 ? deadlineMs : DEFAULT_DEADLINE_MS;
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', abortFromCaller, { once: true });
  let onAbort;
  const interrupted = new Promise((_, reject) => {
    onAbort = () => reject(controller.signal.reason);
    controller.signal.addEventListener('abort', onAbort, { once: true });
  });
  const timer = setTimeout(() => {
    controller.abort(new DOMException(`战术板请求超过 ${Math.round(budgetMs / 1000)} 秒，已自动中断。`, 'TimeoutError'));
  }, budgetMs);
  try {
    const result = await Promise.race([
      interrupted,
      Promise.resolve().then(() => {
        controller.signal.throwIfAborted();
        return run(controller.signal);
      }),
    ]);
    controller.signal.throwIfAborted();
    return result;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abortFromCaller);
    controller.signal.removeEventListener('abort', onAbort);
  }
}

export function generateLocalTacticalReply(userQuestion, contextSnapshot = null, includeContext = true) {
  const q = String(userQuestion || '').trim();
  const ctx = includeContext && contextSnapshot ? contextSnapshot : null;
  if (!ctx) {
    return [
      '【本地离线战术简评】',
      `已收到提问：「${q || '战术讨论'}」。当前未附带实时上下文，建议勾选「📎 附带当前上下文」以结合当期版本、阵容与 BP 进度分析。`,
      '通用赛场原则：',
      '1. 前期围绕线权与河道中立资源节奏做视野压制，避免无视野接团。',
      '2. 中期根据双 C 装备强势期决定接龙团还是换塔拿先锋。',
      '3. 后期保留关键开团或反手技能盯防对方核心输出位。',
    ].join('\n');
  }

  const parts = [];
  const patch = ctx.effectivePatch || '当期';
  const mech = ctx.riftMechanics;
  const blue = ctx.blueTeam;
  const red = ctx.redTeam;

  if (ctx.mode === 'bp' && ctx.bp) {
    const bp = ctx.bp;
    const bluePickedNames = bp.lockedBlue.map((p) => `${p.roleCn}·${p.champName}`).join('、') || '尚未锁人';
    const redPickedNames = bp.lockedRed.map((p) => `${p.roleCn}·${p.champName}`).join('、') || '尚未锁人';
    const turnDesc = bp.turn
      ? `当前轮到 ${bp.turn.side === 'BLUE' ? '蓝色方' : '红色方'} 进行 ${bp.turn.type === 'BAN' ? '禁用 (BAN)' : '选用 (PICK)'}`
      : `当前处于 ${bp.phaseCn}`;

    parts.push(`【BP 实时态势 · Patch ${patch}】`);
    parts.push(`${blue.tag}（蓝）vs ${red.tag}（红）｜${turnDesc}。`);
    parts.push(`• 蓝方已选：${bluePickedNames}${bp.blueBans.length ? `｜已禁：${bp.blueBans.join('、')}` : ''}`);
    parts.push(`• 红方已选：${redPickedNames}${bp.redBans.length ? `｜已禁：${bp.redBans.join('、')}` : ''}`);

    if (/下一手|ban|pick|建议|推荐|选什么|禁什么/i.test(q)) {
      const missingBlue = bp.bluePicks.filter((p) => !p.champId).map((p) => p.roleCn);
      const missingRed = bp.redPicks.filter((p) => !p.champId).map((p) => p.roleCn);
      parts.push('【下一手 BP 建议】');
      if (bp.turn?.type === 'BAN') {
        const opp = bp.turn.side === 'BLUE' ? red : blue;
        const oppSigs = opp.starters.flatMap((s) => s.signatures.slice(0, 1)).filter(Boolean).slice(0, 3);
        parts.push(`1. 优先针对 ${opp.tag} 核心绝活与当前版本高优先级英雄${oppSigs.length ? `（重点留意：${oppSigs.join('、')}）` : ''}。`);
      } else {
        parts.push(`1. 优先补齐关键摇摆位或强势线权组合（蓝方空缺：${missingBlue.join('/') || '无'}；红方空缺：${missingRed.join('/') || '无'}）。`);
      }
      if (bp.topAvailable.length) {
        parts.push(`2. 池内高优先级备选参考：${bp.topAvailable.slice(0, 5).join('、')}。`);
      }
    } else if (/团战|中后期|怎么打|运营/i.test(q)) {
      parts.push('【中后期团战与运营要点】');
      parts.push(`1. 资源锚点（${mech.neutral.headline}）：${mech.neutral.dragonRule}。`);
      parts.push(`2. 推塔与兵线（${mech.turret.headline}）：${mech.turret.platingRule}；${mech.turret.firstBrickRule}。`);
      parts.push(`3. 团战站位：围绕双方核心位（${blue.tag} 均分 ${blue.avgOvr} vs ${red.tag} 均分 ${red.avgOvr}）提前 40 秒落位河道视野，先手争夺关键目标。`);
    } else {
      parts.push('【阵容与版本法则评估】');
      parts.push(`1. 纸面战力参考：${blue.tag} 首发均分 ${blue.avgOvr} vs ${red.tag} 首发均分 ${red.avgOvr}。`);
      parts.push(`2. 当期装备与符文锚点：${mech.itemRune.headline}（${mech.itemRune.keystoneRule}）。`);
      parts.push(`3. 峡谷机制重点：${mech.neutral.headline}｜${mech.jungle.headline}。`);
    }
    return parts.join('\n');
  }

  // 大厅模式离线战术分析
  parts.push(`【大厅战术简评 · ${ctx.currentDate || '当前日期'} · Patch ${patch}】`);
  if (/四服|版本差异|韩服|国服|美测服/i.test(q)) {
    const r = ctx.realms || {};
    parts.push('【四服版本对照】');
    parts.push(`• 比赛服 (TR)：${r.TR?.patch || patch}${r.TR?.isLocked ? `（大赛锁版：${r.TR.lockLabel || '锁定'}）` : ''}`);
    parts.push(`• 韩服 (KR)：${r.KR?.patch || '—'}｜国服 (CN)：${r.CN?.patch || '—'}｜美测服 (PBE)：${r.PBE?.patch || '—'}`);
    parts.push(`【赛训建议】正式比赛严格按比赛服 ${r.TR?.patch || patch} 准备阵容，同时参考韩服/美测服风向提前预研新版本强势点。`);
  } else if (/机制|装备|符文|版本/i.test(q)) {
    parts.push(`• 中立资源：${mech.neutral.headline} — ${mech.neutral.dragonRule}`);
    parts.push(`• 防御塔：${mech.turret.headline} — ${mech.turret.platingRule}`);
    parts.push(`• 野区生态：${mech.jungle.headline} — ${mech.jungle.scuttleRule}`);
    parts.push(`• 装备与符文：${mech.itemRune.headline}`);
    parts.push(`  - 基石：${mech.itemRune.keystoneRule}`);
    parts.push(`  - 核心装备：${mech.itemRune.coreItemRule}`);
  } else {
    parts.push(`【蓝红双队对位】${blue.tag}（均分 ${blue.avgOvr}）vs ${red.tag}（均分 ${red.avgOvr}）`);
    for (let i = 0; i < ROLES.length; i++) {
      const b = blue.starters[i];
      const r = red.starters[i];
      if (!b || !r) continue;
      const diff = b.ovr - r.ovr;
      const edge = diff > 1 ? `蓝优 +${diff}` : diff < -1 ? `红优 +${Math.abs(diff)}` : '均势';
      parts.push(`• ${b.roleCn}：${b.ign}(${b.ovr}) vs ${r.ign}(${r.ovr}) → ${edge}`);
    }
    parts.push('【赛前 BP 针对思路】');
    parts.push(`1. 重点限制高 OVR 核点招牌英雄，并结合当期装备符文法则（${mech.itemRune.headline}）规划前两轮禁选。`);
    parts.push(`2. 围绕 ${mech.neutral.headline} 与 ${mech.turret.headline} 决定前期主打上半区先锋还是下半区控龙。`);
  }
  return parts.join('\n');
}

function buildSystemPrompt(contextSnapshot, includeContext, systemPromptExtra = '') {
  const base = [
    '你是《传奇永不灭》英雄联盟职业赛事战术板首席分析师与主教练顾问。',
    '请使用简洁、专业、有条理的中文回答，紧扣 S6–S9 历史版本机制、装备符文、BP 博弈与团战运营。',
    '不要输出多余寒暄，直接给出可落地的战术判断与建议。',
  ];
  const extra = typeof systemPromptExtra === 'string' ? systemPromptExtra.trim() : '';
  if (extra) {
    base.push('\n=== 战术板专属附加指令 ===\n' + extra);
  }
  if (includeContext && contextSnapshot?.promptText) {
    base.push('\n=== 当前插件实时上下文 ===\n' + contextSnapshot.promptText);
  }
  return base.join('\n');
}

export async function requestTacticalReply({
  messages = [],
  contextSnapshot = null,
  includeContext = true,
  channel = 'AUTO',
  apiChannels = {},
  enableChannelB = false,
  tacticalApiConfig = null,
  signal,
  deadlineMs = DEFAULT_DEADLINE_MS,
  fetchImpl = globalThis.fetch,
} = {}) {
  const sanitizedHistory = (Array.isArray(messages) ? messages : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .slice(-MAX_HISTORY_MESSAGES)
    .map((m) => ({ role: m.role, content: m.text.trim() }));

  const lastUser = [...sanitizedHistory].reverse().find((m) => m.role === 'user')?.content || '';
  const resolved = resolveTacticalChannel(channel, { apiChannels, enableChannelB, tacticalApiConfig });

  if (resolved.channel === 'LOCAL_COACH') {
    signal?.throwIfAborted();
    return {
      text: generateLocalTacticalReply(lastUser, contextSnapshot, includeContext),
      channel: 'LOCAL_COACH',
      channelLabel: resolved.label,
      model: 'local-tactical-coach',
    };
  }

  const systemPrompt = buildSystemPrompt(
    contextSnapshot,
    includeContext,
    tacticalApiConfig?.systemPromptExtra || '',
  );

  return withDeadline(signal, async (requestSignal) => {
    if (resolved.channel === 'SILLYTAVERN') {
      const tavern = globalThis.window?.SillyTavern ?? globalThis.SillyTavern;
      const stCtx = tavern?.getContext?.();
      if (typeof stCtx?.generateRaw !== 'function') {
        throw new Error('未检测到 SillyTavern generateRaw 接口；请切换为线上 API 或本地离线战术简评。');
      }
      const transcript = sanitizedHistory
        .map((m) => `${m.role === 'user' ? '教练提问' : '战术板回复'}：${m.content}`)
        .join('\n\n');
      const raw = await stCtx.generateRaw({ prompt: transcript || lastUser, systemPrompt });
      requestSignal.throwIfAborted();
      const text = stripThinkingBlocks(raw);
      if (!text) throw new Error('酒馆返回了空回复，请重试。');
      return {
        text,
        channel: 'SILLYTAVERN',
        channelLabel: resolved.label,
        model: 'SillyTavern',
      };
    }

    // TACTICAL_CUSTOM / OPENAI_A / OPENAI_B
    const cfg = resolved.apiConfig && typeof resolved.apiConfig === 'object' ? resolved.apiConfig : {};
    if (resolved.channel === 'TACTICAL_CUSTOM') {
      if (typeof cfg.baseUrl !== 'string' || !cfg.baseUrl.trim()) {
        throw new Error('请先在战术板「⚙️ API」面板填写独立 API 地址 (Base URL)。');
      }
      if (typeof cfg.apiKey !== 'string' || !cfg.apiKey.trim()) {
        throw new Error('请先在战术板「⚙️ API」面板输入当前会话的 API Key（仅存内存，不落盘）。');
      }
    }
    const url = validateTacticalEndpointUrl(cfg.baseUrl);
    const headers = { 'Content-Type': 'application/json' };
    if (typeof cfg.apiKey === 'string' && cfg.apiKey.trim()) {
      headers.Authorization = `Bearer ${cfg.apiKey.trim()}`;
    }
    const defaultTemp = resolved.channel === 'TACTICAL_CUSTOM' ? 0.5 : 0.6;
    const rawTemp = cfg.temperature === '' || cfg.temperature === null || cfg.temperature === undefined
      ? defaultTemp
      : Number(cfg.temperature);
    const temperature = Number.isFinite(rawTemp) ? Math.max(0, Math.min(2, rawTemp)) : defaultTemp;
    const model = typeof cfg.model === 'string' && cfg.model.trim() ? cfg.model.trim() : 'gpt-4o-mini';
    const payload = {
      model,
      temperature,
      messages: [
        { role: 'system', content: systemPrompt },
        ...sanitizedHistory,
      ],
    };

    const resp = await fetchImpl(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: requestSignal,
      redirect: 'error',
    });
    requestSignal.throwIfAborted();
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      requestSignal.throwIfAborted();
      throw new Error(`战术板线上 API 请求失败 (HTTP ${resp.status})${errText ? `: ${errText.slice(0, 160)}` : ''}`);
    }
    const json = await resp.json();
    requestSignal.throwIfAborted();
    const content = json?.choices?.[0]?.message?.content;
    let rawReply = '';
    if (Array.isArray(content)) {
      rawReply = content
        .filter((part) => part && part.type !== 'thinking' && part.type !== 'reasoning' && typeof part.text === 'string')
        .map((part) => part.text)
        .join('\n');
    } else {
      rawReply = typeof content === 'string' ? content : String(content ?? '');
    }
    const text = stripThinkingBlocks(rawReply);
    if (!text) throw new Error('模型未返回有效文本内容，请重试。');
    return {
      text,
      channel: resolved.channel,
      channelLabel: resolved.label,
      model,
    };
  }, deadlineMs);
}
