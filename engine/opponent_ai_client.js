/**
 * 线上大模型 API 对手棋手客户端 (Online LLM Opponent Chess Brain)
 * 职责：专职扮演敌方主教练与战队在 BP 棋盘上与玩家对弈，支持：
 * 1. 任意 OpenAI 兼容线上接口（DeepSeek / Gemini / OpenAI / Claude 反代 / OpenRouter 等）
 * 2. SillyTavern 原生当前连接接口 (SillyTavern.getContext().generateRaw)
 * 3. 本地高策略兜底棋手（供未填 Key 时离线体验测试或网络超时救急）
 */

import { ROLES, ROLE_LABELS_CN, getCurrentTurn, getOtherSide, getTeamForSide, getPublicDraftPicks, isChampionSelectable, resolveSeriesTacticalBrief, sameTeamTag } from './bp_board_state.js';
import { swapBenchWithStarter } from './roster_manager.js';
import { formatWorldbookForThinkingMode, getStageSignatures } from './stage_team_profile.js';

const OPPONENT_DEADLINE_MS = 45_000;
export const THINKING_MODE_PROFILES = Object.freeze({
  fast: Object.freeze({
    id: 'fast',
    label: '⚡ 快速思考',
    deadlineMs: 50_000,
    summary: '轻量化世界书摘要 + 精简直出提示词 + 50 秒响应时限（防长考断连，适合日常流畅对弈）',
  }),
  strategic: Object.freeze({
    id: 'strategic',
    label: '♟️ 战略审视',
    deadlineMs: 90_000,
    summary: '完整战略世界书 + 四步法深度推演 + 90 秒宽裕思考时间（适合推理模型深度博弈）',
  }),
});

export function resolveThinkingDeadlineMs(thinkingMode) {
  if (thinkingMode === 'fast') return THINKING_MODE_PROFILES.fast.deadlineMs;
  if (thinkingMode === 'strategic') return THINKING_MODE_PROFILES.strategic.deadlineMs;
  return OPPONENT_DEADLINE_MS;
}

const TIER_ORDER = { 'T0+': 0, T0: 1, T1: 2, T2: 3, T3: 4 };

// One budget for the whole operation (including response bodies and any invalid-response retry).
// The race also discards late results from SillyTavern's generateRaw, which exposes no AbortSignal.
async function withOpponentDeadline(signal, run, deadlineMs = OPPONENT_DEADLINE_MS) {
  signal?.throwIfAborted();
  const budgetMs = Number.isFinite(deadlineMs) && deadlineMs > 0 ? deadlineMs : OPPONENT_DEADLINE_MS;
  const budgetSec = Math.round(budgetMs / 1000);
  const request = new AbortController();
  const abortFromCaller = () => request.abort(signal.reason);
  signal?.addEventListener('abort', abortFromCaller, { once: true });
  let onAbort;
  const interrupted = new Promise((_, reject) => {
    onAbort = () => reject(request.signal.reason);
    request.signal.addEventListener('abort', onAbort, { once: true });
  });
  const timer = setTimeout(() => request.abort(new DOMException(`对手请求超过 ${budgetSec} 秒，请重试、切换思考模式或改用本地模拟。`, 'TimeoutError')), budgetMs);
  try {
    const result = await Promise.race([interrupted, Promise.resolve().then(() => {
      request.signal.throwIfAborted();
      return run(request.signal);
    })]);
    request.signal.throwIfAborted();
    return result;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abortFromCaller);
    request.signal.removeEventListener('abort', onAbort);
  }
}

function localThinkDelay(signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, 650);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function normalizeChatCompletionsUrl(baseUrl) {
  const trimmed = String(baseUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) throw new Error('请先在设置中填写线上大模型 API 地址 (Base URL)');
  if (trimmed.endsWith('/chat/completions')) return trimmed;
  if (trimmed.endsWith('/v1')) return `${trimmed}/chat/completions`;
  return `${trimmed}/v1/chat/completions`;
}

export function normalizeModelsUrl(baseUrl) {
  const trimmed = String(baseUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) throw new Error('请先填写 API Base URL');
  if (trimmed.endsWith('/chat/completions')) return trimmed.replace(/\/chat\/completions$/, '/models');
  if (trimmed.endsWith('/v1')) return `${trimmed}/models`;
  return `${trimmed}/v1/models`;
}

function validateEndpointUrl(rawUrl, urlBuilder) {
  let url;
  try {
    url = new URL(urlBuilder(rawUrl));
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error();
  } catch {
    throw new Error('请填写不含内嵌凭据的 HTTP(S) API 地址。');
  }
  return url;
}

/**
 * 拉取线上接口可用模型列表
 */
export async function fetchOnlineModels(apiConfig, { signal } = {}) {
  return withOpponentDeadline(signal, async (requestSignal) => {
    const cfg = apiConfig && typeof apiConfig === 'object' ? apiConfig : {};
    const url = validateEndpointUrl(cfg.baseUrl, normalizeModelsUrl);
    const headers = { 'Content-Type': 'application/json' };
    if (typeof cfg.apiKey === 'string' && cfg.apiKey.trim()) headers.Authorization = `Bearer ${cfg.apiKey.trim()}`;

    const resp = await fetch(url, { method: 'GET', headers, signal: requestSignal, redirect: 'error' });
    requestSignal.throwIfAborted();
    if (!resp.ok) {
      throw new Error(`拉取模型失败 (HTTP ${resp.status})`);
    }
    const data = await resp.json();
    return Array.isArray(data?.data) ? data.data.map((m) => m.id) : [];
  });
}

/**
 * 真实探测 /chat/completions 连通性与目标模型可用性
 */
export async function testOnlineConnection(apiConfig, { signal } = {}) {
  return withOpponentDeadline(signal, async (requestSignal) => {
    const cfg = apiConfig && typeof apiConfig === 'object' ? apiConfig : {};
    const url = validateEndpointUrl(cfg.baseUrl, normalizeChatCompletionsUrl);
    const model = String(cfg.model || '').trim();
    if (!model) throw new Error('请先填写要测试的模型名称');
    const headers = { 'Content-Type': 'application/json' };
    if (typeof cfg.apiKey === 'string' && cfg.apiKey.trim()) headers.Authorization = `Bearer ${cfg.apiKey.trim()}`;

    const resp = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        max_tokens: 1,
        temperature: 0,
        messages: [{ role: 'user', content: 'ping' }],
      }),
      signal: requestSignal,
      redirect: 'error',
    });
    requestSignal.throwIfAborted();
    if (!resp.ok) throw new Error(`对话接口连通失败 (HTTP ${resp.status})`);
    const json = await resp.json().catch(() => null);
    requestSignal.throwIfAborted();
    const message = json?.choices?.[0]?.message;
    if (!message || typeof message !== 'object' || message.role !== 'assistant' || !Object.hasOwn(message, 'content')) {
      throw new Error('响应不是有效的 Chat Completions 格式。');
    }
    return { ok: true, model };
  });
}

/**
 * 调用线上大模型获取原始回复文本
 */
// 截断属于无效答复，留给各调用方的解析重试或本地兜底处理，不当作请求失败。
const TRUNCATED_REPLY = Symbol('truncated reply');

async function callOnlineLLM(apiConfig, systemPrompt, userPrompt, signal) {
  signal.throwIfAborted();
  const cfg = apiConfig && typeof apiConfig === 'object' ? apiConfig : {};
  if (cfg.mode === 'sillytavern') {
    const tavern = globalThis.window?.SillyTavern ?? globalThis.SillyTavern;
    const stCtx = tavern?.getContext?.();
    if (typeof stCtx?.generateRaw !== 'function') {
      throw new Error('未检测到 SillyTavern generateRaw 接口；请使用 SillyTavern 1.13.2 或更高版本，或切换为独立线上 API 模式。');
    }
    // Official 1.13.2 exposed the object-only signature in getContext(); earlier releases did not expose it.
    return stCtx.generateRaw({ prompt: userPrompt, systemPrompt });
  }

  const url = validateEndpointUrl(cfg.baseUrl, normalizeChatCompletionsUrl);
  const headers = { 'Content-Type': 'application/json' };
  if (typeof cfg.apiKey === 'string' && cfg.apiKey.trim()) headers.Authorization = `Bearer ${cfg.apiKey.trim()}`;

  const rawTemp = cfg.temperature === '' || cfg.temperature === null || cfg.temperature === undefined
    ? 0.6
    : Number(cfg.temperature);
  const temperature = Number.isFinite(rawTemp) ? Math.max(0, Math.min(2, rawTemp)) : 0.6;
  const body = {
    model: typeof cfg.model === 'string' && cfg.model.trim() ? cfg.model.trim() : 'gpt-4o-mini',
    temperature,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  };

  const resp = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
    redirect: 'error',
  });

  signal.throwIfAborted();
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    signal.throwIfAborted();
    throw new Error(`线上 API 请求失败 (HTTP ${resp.status}): ${errText.slice(0, 180)}`);
  }

  const json = await resp.json();
  signal.throwIfAborted();
  const choice = json?.choices?.[0];
  if (choice?.finish_reason === 'length') return TRUNCATED_REPLY;
  const content = choice?.message?.content;
  if (Array.isArray(content)) {
    return content
      .filter((part) => part && part.type !== 'thinking' && part.type !== 'reasoning' && typeof part.text === 'string')
      .map((part) => part.text)
      .join('\n');
  }
  return typeof content === 'string' ? content : String(content || '');
}

/**
 * 从大模型输出中鲁棒提取 JSON（自动剥离 DeepSeek/Gemini 的 <think> 思考块与 Markdown 代码块，
 * 并抵抗模型在正文中引用修改后世界书的花括号 `{...}` 造成的首尾错切）
 */
export function extractJsonObject(rawText) {
  if (rawText === TRUNCATED_REPLY) throw new Error('模型回复已被长度限制截断');
  const text = String(rawText || '');
  // 兼容省略起始标签的端点；只从最后一个闭合标签之后读取正式答案。
  let thinkDepth = 0;
  let answerStart = 0;
  for (const tag of text.matchAll(/<(\/?)think\s*>/gi)) {
    if (tag[1]) {
      thinkDepth = Math.max(0, thinkDepth - 1);
      answerStart = tag.index + tag[0].length;
    } else {
      thinkDepth++;
    }
  }
  if (thinkDepth) throw new Error('模型思考块未闭合，缺少最终答案');
  const withoutThink = text.slice(answerStart);

  const fencedMatch = /```(?:json)?\s*([\s\S]*?)```/gi;
  let m;
  const fencedCandidates = [];
  while ((m = fencedMatch.exec(withoutThink)) !== null) {
    if (m[1]?.trim()) fencedCandidates.push(m[1].trim());
  }
  for (let i = fencedCandidates.length - 1; i >= 0; i--) {
    try {
      const obj = JSON.parse(fencedCandidates[i]);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
    } catch { /* try next */ }
  }

  const stripped = withoutThink.replace(/```json/gi, '').replace(/```/g, '').trim();
  // 平衡大括号扫描：优先从末尾提取合法的业务 JSON 对象，避免前文引用世界书 `{标签}` 干扰
  const balanced = [];
  let depth = 0;
  let start = -1;
  let inStr = false;
  let escNext = false;
  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i];
    if (inStr) {
      if (escNext) escNext = false;
      else if (ch === '\\') escNext = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === '{') {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === '}' && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        balanced.push(stripped.slice(start, i + 1));
        start = -1;
      }
    }
  }
  for (let i = balanced.length - 1; i >= 0; i--) {
    try {
      const obj = JSON.parse(balanced[i]);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
    } catch { /* continue */ }
  }

  const firstBrace = stripped.indexOf('{');
  const lastBrace = stripped.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error(`模型未返回有效 JSON 对象: ${stripped.slice(0, 120)}`);
  }
  return JSON.parse(stripped.slice(firstBrace, lastBrace + 1));
}

/**
 * 将模型可能输出的中文名/称号/外号容错映射回标准英文 Champion ID
 */
export function resolveChampionIdentifier(rawToken, stagePool) {
  if (typeof rawToken !== 'string') return null;
  // The prompt shows ID(中文名:T0+) and ID:中文名. Exact ID still goes to the board's legality check.
  const clean = rawToken.trim().replace(/(?:\s*[（(][^()（）\r\n]*[)）])+\s*$|[:：][^\r\n]*$/u, '').trim();
  if (!clean) return null;
  if (Object.hasOwn(stagePool.byId, clean)) return clean;

  const lower = clean.toLowerCase().replace(/[\s'’._-]/g, '');
  for (const c of stagePool.available) {
    if (c.id.toLowerCase() === lower) return c.id;
    if (c.name_cn === clean || c.epithet_cn === clean) return c.id;
    if (c.aliases?.includes(clean)) return c.id;
  }
  return null;
}

/**
 * 本地智能策略评估器（当选择离线测试模式或作为兜底备选时使用）
 */
export function computeSmartFallbackMove(state, actingSide = getCurrentTurn(state)?.side) {
  const turn = getCurrentTurn(state);
  if (!turn || turn.side !== actingSide) throw new Error('当前不是该方回合');
  const needed = turn.slots.length;
  const aiTeam = getTeamForSide(state, actingSide);
  const userTeam = getTeamForSide(state, getOtherSide(actingSide));

  const userSigs = new Set(
    Object.values(userTeam.players || {}).flatMap((p) => getStageSignatures(state.stagePool, p.signatures))
  );
  const aiSigs = new Set(
    Object.values(aiTeam.players || {}).flatMap((p) => getStageSignatures(state.stagePool, p.signatures))
  );

  // 检查 AI 已经拿了哪些大概分路，避免连选两个纯ADC
  const aiLockedChamps = (state.slots?.[actingSide] || [])
    .map((s) => s?.lockedChampId)
    .filter(Boolean)
    .map((cid) => state.stagePool?.byId?.[cid])
    .filter(Boolean);
  const coveredPrimaryRoles = new Set(aiLockedChamps.map((c) => c.roles?.[0]).filter(Boolean));
  const enemyLockedChamps = getPublicDraftPicks(state, getOtherSide(actingSide)).map((cid) => state.stagePool?.byId?.[cid]).filter(Boolean);
  const enemyCoveredRoles = new Set(enemyLockedChamps.map((c) => c.roles?.[0]).filter(Boolean));
  const enemyMissingRoles = ROLES.filter((r) => !enemyCoveredRoles.has(r));
  const enemyMissingSigs = new Set(enemyMissingRoles.flatMap((r) => getStageSignatures(state.stagePool, userTeam.players?.[r]?.signatures)));

  // 败局防头铁 & 生死局搏至无憾战术修正
  const brief = resolveSeriesTacticalBrief(state, actingSide);
  const enemyMvpId = brief.isComingOffLoss ? (brief.lastGameMvp?.champId || '') : '';
  const enemyStandoutIds = new Set(
    brief.isComingOffLoss ? (brief.enemyStandoutHeroes || []).map((h) => h.champId).filter(Boolean) : [],
  );
  const ownLastPickIds = new Set(
    brief.isComingOffLoss ? (brief.ownLastLineup || []).map((h) => h.champId).filter(Boolean) : [],
  );
  const starSigIds = new Set(
    ROLES.filter((r) => Number(aiTeam.players?.[r]?.ovr ?? 85) >= 88)
      .flatMap((r) => getStageSignatures(state.stagePool, aiTeam.players?.[r]?.signatures)),
  );

  const TIER_SCORE = { 'T0+': 100, T0: 85, T1: 68, T2: 50, T3: 30 };
  const candidates = state.stagePool.available
    .filter((c) => isChampionSelectable(state, c.id))
    .map((c) => {
      let score = TIER_SCORE[c.best_tier] || 30;
      if (turn.type === 'BAN') {
        if (enemyMvpId && c.id === enemyMvpId) score += 52; // 败局防头铁：最高优先级按死对方上局 MVP
        else if (enemyStandoutIds.has(c.id)) score += 38;  // 败局防头铁：重点封锁对方上局发挥亮眼英雄
        if (enemyMissingSigs.has(c.id)) score += 36; // 二轮/提前封禁敌方缺口位置绝活
        else if (userSigs.has(c.id)) score += 26;
        if (aiSigs.has(c.id)) score -= 12; // 尽量避免自 Ban 绝活
        if (c.is_nuclear_threat && actingSide === 'RED' && turn.phase === 'BAN_1') score += 25;
      } else {
        const primaryRole = c.roles?.[0];
        if (aiSigs.has(c.id)) score += 26;
        if (enemyMissingSigs.has(c.id) && (!primaryRole || !coveredPrimaryRoles.has(primaryRole))) score += 16; // 以抢代 Ban 加权
        if ((c.roles?.length ?? 0) >= 2 && turn.phase === 'PICK_1') score += 12; // 一轮偏好多路摇摆
        if (primaryRole && coveredPrimaryRoles.has(primaryRole)) score -= 35; // 避免位置严重重叠

        // 败局变阵与防头铁：优先以抢代 Ban 敌方上局亮眼点，并拒绝头铁复刻上局失利常规阵容
        if (brief.isComingOffLoss) {
          if ((c.id === enemyMvpId || enemyStandoutIds.has(c.id)) && (!primaryRole || !coveredPrimaryRoles.has(primaryRole))) {
            score += 24;
          }
          if (ownLastPickIds.has(c.id) && c.best_tier !== 'T0+') {
            score -= 24;
          }
        }
        // 生死局搏至无憾：解放压箱底绝活（Pocket Pick）与非常规多路摇摆巧思
        if (brief.isDoOrDie) {
          if (aiSigs.has(c.id)) score += 24;
          if (starSigIds.has(c.id)) score += 10;
          if ((c.roles?.length ?? 0) >= 2) score += 14;
        }
      }
      score += Math.random() * 6;
      return { id: c.id, name: c.name_cn, score };
    })
    .sort((a, b) => b.score - a.score);

  const chosen = [];
  const tempRoles = new Set(coveredPrimaryRoles);
  for (const cand of candidates) {
    if (chosen.length >= needed) break;
    const primaryRole = state.stagePool?.byId?.[cand.id]?.roles?.[0];
    if (turn.type === 'PICK' && primaryRole && tempRoles.has(primaryRole) && candidates.length > needed + 3) {
      continue;
    }
    chosen.push(cand.id);
    if (turn.type === 'PICK' && primaryRole) tempRoles.add(primaryRole);
  }
  while (chosen.length < needed && candidates[chosen.length]) {
    const next = candidates.find((x) => !chosen.includes(x.id));
    if (next) chosen.push(next.id);
    else break;
  }

  let coachReasoning = `${aiTeam.coach_name} 基于版本优先级与双方绝活池做出稳健${turn.type === 'BAN' ? '封锁' : '选人'}决策。`;
  if (brief.isComingOffLoss && turn.type === 'BAN' && chosen.some((id) => id === enemyMvpId || enemyStandoutIds.has(id))) {
    coachReasoning = `${aiTeam.coach_name} 拒绝头铁，果断针对并封锁敌方上局发挥亮眼的 MVP/核心英雄！`;
  } else if (brief.isDoOrDie && turn.type === 'PICK' && chosen.some((id) => aiSigs.has(id) || (state.stagePool.byId[id]?.roles?.length ?? 0) >= 2)) {
    coachReasoning = `${aiTeam.coach_name} 生死局搏至无憾，果断掏出压箱底绝活与摇摆新巧思破局！`;
  } else if (brief.isComingOffLoss && turn.type === 'PICK') {
    coachReasoning = `${aiTeam.coach_name} 吸取上局失利教训主动变阵，拒绝照搬败阵重构团队节奏。`;
  }

  return {
    championIds: chosen,
    coachReasoning,
  };
}

/**
 * 请求线上大模型扮演敌方主教练走当前一步棋
 */
export async function requestOpponentMove(state, apiConfig, options = {}) {
  return requestAICoachMove(state, state.aiSide, apiConfig, options);
}

export async function requestAICoachMove(state, actingSide, apiConfig, { signal } = {}) {
  const deadlineMs = resolveThinkingDeadlineMs(apiConfig?.thinkingMode);
  return withOpponentDeadline(signal, (requestSignal) => requestMove(state, actingSide, apiConfig, requestSignal), deadlineMs);
}

function formatGameReview(game, ownKey) {
  const sameTag = sameTeamTag(game.blueTag, game.redTag);
  const label = (tag, key) => sameTag && ownKey && key ? `${tag}（${key === ownKey ? '我方' : '敌方'}）` : tag;
  const picks = (ids) => ids?.length ? `(${ids.join('/')})` : '';
  return `蓝方 ${label(game.blueTag, game.blueKey)}${picks(game.bluePicks)} vs 红方 ${label(game.redTag, game.redKey)}${picks(game.redPicks)} → ${label(game.winnerTag, game.winnerKey)} 胜`;
}

async function requestMove(state, actingSide, apiConfig, signal) {
  const turn = getCurrentTurn(state);
  if (!turn || turn.side !== actingSide) throw new Error('当前不是该方回合');
  const cfg = apiConfig && typeof apiConfig === 'object' ? apiConfig : {};

  if (cfg.mode === 'local_smart') {
    await localThinkDelay(signal);
    signal.throwIfAborted();
    return computeSmartFallbackMove(state, actingSide);
  }

  const stage = state.stagePool.stage;
  const otherSide = getOtherSide(actingSide);
  const aiTeam = getTeamForSide(state, actingSide);
  const userTeam = getTeamForSide(state, otherSide);
  const needed = turn.slots.length;

  // 组装高优合法英雄速查表（防止模型盲猜已禁已选或未上线英雄）
  const selectable = state.stagePool.available.filter((c) => isChampionSelectable(state, c.id));
  const tierHighlights = {};
  for (const r of ROLES) {
    const rList = selectable
      .filter((c) => c.role_tiers?.[r])
      .sort((a, b) => (TIER_ORDER[a.role_tiers[r]] ?? 9) - (TIER_ORDER[b.role_tiers[r]] ?? 9))
      .map((c) => `${c.id}(${c.name_cn}:${c.role_tiers[r]})`);
    tierHighlights[r] = rList;
  }

  const allValidIdsCompact = selectable.map((c) => `${c.id}:${c.name_cn}`).join(', ');

  const boardHistoryText =
    state.history.length === 0
      ? '（棋局刚刚开始，当前为第 1 手）'
      : state.history
          .map((h, i) => {
            const names = h.championIds
              .map((cid) => `${cid}(${state.stagePool.byId[cid]?.name_cn}·${state.stagePool.byId[cid]?.active_form})`)
              .join(' + ');
            return `${i + 1}. [${h.label}] -> ${names}`;
          })
          .join('\n');

  const aiLocked = getPublicDraftPicks(state, actingSide);
  const userLocked = getPublicDraftPicks(state, otherSide);
  const blueBans = (state.bans?.BLUE || []).filter(Boolean);
  const redBans = (state.bans?.RED || []).filter(Boolean);
  const formatChampTag = (cid) => {
    const c = state.stagePool.byId[cid];
    return c ? `${cid}(${c.name_cn}${c.best_tier ? `·${c.best_tier}` : ''})` : cid;
  };

  // 推算双方尚未亮出的可能缺口分路
  const inferMissingRoles = (lockedIds) => {
    const covered = new Set();
    for (const cid of lockedIds) {
      const c = state.stagePool.byId[cid];
      if (!c) continue;
      const openRole = c.roles.find((r) => !covered.has(r)) || c.roles[0];
      if (openRole) covered.add(openRole);
    }
    return ROLES.filter((r) => !covered.has(r));
  };
  const aiMissingRoles = inferMissingRoles(aiLocked);
  const enemyMissingRoles = inferMissingRoles(userLocked);

  // 为双方五人招牌英雄标注版本 T 度与当前棋盘存活态（可选 / 已Ban / 已选）
  const banSet = new Set([...blueBans, ...redBans]);
  const pickSet = new Set([...aiLocked, ...userLocked]);
  const annotateSig = (cid) => {
    const c = state.stagePool.byId[cid];
    if (!c) return cid;
    const status = banSet.has(cid) ? '已Ban' : pickSet.has(cid) ? '已选' : '可选';
    return `${cid}(${c.name_cn}·${c.best_tier || 'T2'}·${status})`;
  };
  const formatTeamRoster = (team) => ROLES.map((r) => {
    const p = team.players?.[r] || {};
    const sigs = getStageSignatures(state.stagePool, p.signatures).map(annotateSig).join(', ') || '无当期招牌';
    return `- ${ROLE_LABELS_CN[r]} ${p.ign || r} (OVR:${p.ovr ?? 85})：[${sigs}]`;
  }).join('\n');

  // 提炼「敌方高危未封招牌」与「敌我重叠抢点（以抢代 Ban 候选）」
  const selectableSet = new Set(selectable.map((c) => c.id));
  const aiSigIds = new Set(ROLES.flatMap((r) => getStageSignatures(state.stagePool, aiTeam.players?.[r]?.signatures)));
  const enemySigIds = new Set(ROLES.flatMap((r) => getStageSignatures(state.stagePool, userTeam.players?.[r]?.signatures)));
  const enemyHighThreat = [...enemySigIds]
    .filter((id) => selectableSet.has(id) && ['T0+', 'T0', 'T1'].includes(state.stagePool.byId[id]?.best_tier))
    .sort((a, b) => (TIER_ORDER[state.stagePool.byId[a]?.best_tier] ?? 9) - (TIER_ORDER[state.stagePool.byId[b]?.best_tier] ?? 9))
    .map(formatChampTag);
  const contestedOverlap = [...aiSigIds]
    .filter((id) => enemySigIds.has(id) && selectableSet.has(id))
    .sort((a, b) => (TIER_ORDER[state.stagePool.byId[a]?.best_tier] ?? 9) - (TIER_ORDER[state.stagePool.byId[b]?.best_tier] ?? 9))
    .map(formatChampTag);

  // 未来 3 手顺位预告（预判引擎）
  const upcomingTurns = (state.turns || []).slice(state.turnCursor, state.turnCursor + 4).map((t, idx) => {
    const who = t.side === actingSide ? '我方' : '敌方';
    const sideLabel = t.side === 'BLUE' ? '蓝方' : '红方';
    const prefix = idx === 0 ? '当前' : idx === 1 ? '下一手' : `第+${idx}手`;
    return `${prefix}：[${t.label}] ${who}(${sideLabel}) ${t.type === 'BAN' ? '禁用' : '选用'} ${t.slots.length} 个`;
  }).join(' → ');

  // 系列赛比分、选边、败局防头铁复盘与生死局战术块（仅含公开事实，绝不泄露敌方私有思考）
  const sc = state.seriesContext;
  const brief = resolveSeriesTacticalBrief(state, actingSide);
  const enemyBrief = resolveSeriesTacticalBrief(state, otherSide);
  let seriesBlock = `- 本局阵营：我方为【${actingSide === 'BLUE' ? '蓝色方（先禁先选、B1 一抢优势）' : '红色方（二轮先禁先选、R5 尾楼 Counter 优势）'}】，敌方为【${otherSide === 'BLUE' ? '蓝色方' : '红色方'}】`;
  let tacticalMandateBlock = '';
  if (sc) {
    const myScore = sc.scoreBySide?.[actingSide] ?? 0;
    const enemyScore = sc.scoreBySide?.[otherSide] ?? 0;
    const pressure = brief.isDeciderGame
      ? '🔥 决胜局生死战（战歌响起，赢则晋级夺胜，输则直接出局）'
      : myScore === sc.winsRequired - 1
        ? '我方赛点局（再赢 1 局拿下系列赛）'
        : brief.isFacingElimination
          ? '⚠️ 敌方赛点局·我方绝境生死局（退无可退背水一战，必须变阵破局）'
          : '系列赛进行中';
    const sideOrigin = sc.sideSelectorSide
      ? `${sc.sideSelectorSide === actingSide ? '我方' : '敌方'}(${sc.sideSelectorTag})通过「${sc.sideSelectReason === 'COIN_TOSS' ? '赛前抛硬币' : '上局败者选边权'}」主动选择了【${sc.sideSelectorSide === 'BLUE' ? '蓝色方' : '红色方'}】`
      : '常规红蓝落位';
    const prevGamesText = sc.previousGames?.length
      ? sc.previousGames.map((g) => `  · 第${g.gameNumber}局：${formatGameReview(g, sc.currentSides?.[actingSide])}`).join('\n')
      : '';
    seriesBlock = `- 系列赛制：${sc.format}${sc.roundLabel ? ` · ${sc.roundLabel}` : ''}｜当前第 ${sc.currentGame} 局｜大比分：**我方 ${aiTeam.team_tag} ${myScore} : ${enemyScore} ${userTeam.team_tag} 敌方**（${pressure}）
- 双方选边事实：${sideOrigin}；本局我方在【${actingSide === 'BLUE' ? '蓝色方' : '红色方'}】，敌方在【${otherSide === 'BLUE' ? '蓝色方' : '红色方'}】${prevGamesText ? `\n- 前序小局回顾：\n${prevGamesText}` : ''}`;

    const fmtLineupDetail = (lineup) => (lineup || [])
      .map((item) => `${item.roleLabel || item.role}${item.ign ? ` ${item.ign}` : ''}:${item.champId ? `${item.champId}(${item.champName})` : item.champName}`)
      .join(' / ');

    const subBlocks = [];
    if (brief.lastGame) {
      const mvpDesc = brief.lastGameMvp
        ? `${brief.lastGameMvp.teamTag ? `[${brief.lastGameMvp.teamTag}] ` : ''}${brief.lastGameMvp.ign ? `${brief.lastGameMvp.ign} · ` : ''}${brief.lastGameMvp.champId}(${brief.lastGameMvp.champName})`
        : '暂无记录';
      const standoutsDesc = (brief.standoutHeroes || [])
        .map((h) => `${h.ign ? `${h.ign}·` : ''}${h.champId}(${h.champName})`)
        .join('、') || mvpDesc;

      if (brief.isComingOffLoss) {
        subBlocks.push(`【⚠️ 败局复盘 · 防头铁变阵硬约束（我方上局落败，本局严禁头铁！）】
- 上局 MVP（敌方致胜核心）：**${mvpDesc}**
- 敌方上局完整五路阵容：[${fmtLineupDetail(brief.enemyLastLineup) || '见前序回顾'}]
- 我方上局失利五路阵容：[${fmtLineupDetail(brief.ownLastLineup) || '见前序回顾'}]
- 敌方上局发挥亮眼英雄：**${standoutsDesc}**${brief.reviewNote ? `\n- 上局败因复盘备注：${brief.reviewNote}` : ''}
- 防头铁死命令：
  1. 严禁盲目头铁把敌方上局 MVP【${mvpDesc}】及发挥亮眼英雄【${standoutsDesc}】继续舒服放给对手！必须优先在 Ban 位按死、以抢代 Ban 拆体系，或预留明确对线/团战 Counter 英雄针对；
  2. 严禁原封不动照抄我方上局失利阵容，必须结合本局选边主动变阵、切换发力节奏点！`);
      } else if (enemyBrief.isComingOffLoss) {
        subBlocks.push(`【🔍 上局赛后情报（我方上局获胜，警惕败方针对变阵）】
- 上局我方 MVP：**${mvpDesc}**｜上局亮眼英雄：[${standoutsDesc}]
- 我方上局获胜阵容：[${fmtLineupDetail(brief.ownLastLineup)}]｜敌方上局阵容：[${fmtLineupDetail(brief.enemyLastLineup)}]
- 博弈提示：敌方刚输一局大概率针对封锁或抢夺我方上局 MVP 与亮眼英雄，请做好体系备选与反针对心理准备。`);
      }
    }

    if (brief.isDoOrDie) {
      subBlocks.push(`【🔥 生死局 · 搏至无憾新战术巧思令（${brief.isDeciderGame ? '决胜局战歌响起，一局定生死' : '对手手握赛点，我方退无可退'}）】
- 破釜沉舟定调：当前已至绝境生死战，解除常规局保守求稳束缚，严禁选出被动挨打的“慢性死亡”阵容！
- 允许并鼓励祭出【新战术、新巧思】：
  1. 敢于亮出选手的**压箱底本命绝活（Pocket Pick）**——哪怕只是版本 T2/T3 冷门奇兵，只要契合选手绝活与局部克制即可果断锁下；
  2. 善用**多位置非常规摇摆（Flex 心理战）**与**尾楼奇招 Counter**打乱对手部署；
  3. 敢于设计极致前中期进攻提速、全球流支援抓边、四一分推或大核奇袭等新巧思体系，宁可站着打光最后一颗子弹搏至无憾，绝不抱残守缺遗憾离场！`);
    }

    if (subBlocks.length) {
      tacticalMandateBlock = `\n${subBlocks.join('\n\n')}`;
    }
  }

  const thinkingMode = apiConfig?.thinkingMode === 'fast' || apiConfig?.thinkingMode === 'strategic'
    ? apiConfig.thinkingMode
    : null;
  const isFastThinking = thinkingMode === 'fast';
  const ownWorldbook = formatWorldbookForThinkingMode(state.stagePool, aiTeam.worldbook_entry, thinkingMode);
  const enemyWorldbook = formatWorldbookForThinkingMode(state.stagePool, userTeam.worldbook_entry, thinkingMode);

  const systemPrompt = isFastThinking
    ? `你是《英雄联盟》S6–S9 职业赛场主教练 AI 棋手，执教【${actingSide === 'BLUE' ? '蓝色方' : '红色方'} · ${aiTeam.team_name}（主教练：${aiTeam.coach_name}）】。
【⚡ 快速思考模式已启用 —— 请迅速直觉拍板，严禁长篇思维链发散！】
1. 紧扣当期 T0+/T0 强度、双方轻量化战术摘要、五人招牌与缺口位置直接锁定最优 ${turn.type === 'BAN' ? '禁用(BAN)' : '选用(PICK)'}，确保己方五路位置不冲突；
2. 只能从【当前可选合法英雄池】中挑选恰好 ${needed} 个不重复的标准英文英雄 ID，严禁选择已禁选、未上线或官方禁用英雄；
3. 不要反复枚举长考，必须仅输出合法 JSON：
{"championIds":[${needed === 2 ? '"HeroId1","HeroId2"' : '"HeroId1"'}],"coachReasoning":"用18~40字一句话犀利点明本手战术意图"}`
    : `你是《英雄联盟》S6–S9 职业赛场顶级主教练 AI 棋手。
你现在正站在赛场舞台上，全权负责【${actingSide === 'BLUE' ? '蓝色方' : '红色方'} · ${aiTeam.team_name}（主教练：${aiTeam.coach_name}）】的实时赛场 BP 对弈。

请严格按以下职业教练四步法推演本手 ${turn.type === 'BAN' ? '禁用(BAN)' : '选用(PICK)'}：
1. 【读比分与选边博弈】：结合当前系列赛比分/赛点压力与双方选边意图——蓝色方善用 B1 一抢版本大核并迫使红方自费 Ban 位；红色方善用 R1+R2 连选拆解体系、二轮先 Ban 先选精准锁喉，并尽量保留 R5 尾楼 Counter 位给上中核心。
2. 【版本强度 × 双方世界书与英雄池】：仔细阅读双方世界书风格与五人英雄池存活表，优先评估当期 T0+/T0 英雄与双方招牌的交集。
3. 【预判对手下一步（提前封禁 / 以抢代 Ban）】：盯着下方【未来顺位预告】与【敌方缺口分路】——
   - 若本手为 BAN：预判对手下一轮最可能抢的体系核或未亮位置的绝活，提前按死；
   - 若本手为 PICK：评估是否「以抢代 Ban」（抢断敌方高危招牌或双边重叠摇摆核），避免对面下一手连选成型，并保证己方已锁阵容 [${aiLocked.join(', ')}] 加上本次新选后五路搭配合理（不重复无法摇摆的纯 AD/纯辅）。
4. 【防串台与合法性铁律】：只能从【当前可选合法英雄池】中挑选恰好 ${needed} 个不重复的标准英文英雄 ID，严禁选择已禁选、未上线或官方禁用英雄。

必须仅输出合法 JSON，不要输出任何额外文字：
{
  "championIds": [${needed === 2 ? '"HeroId1", "HeroId2"' : '"HeroId1"'}],
  "coachReasoning": "用50~90字简明犀利地写出你作为${aiTeam.coach_name}基于比分、选边、敌方英雄池与下回合预判（如提前封禁/以抢代Ban/留R5康特）做出的真实战术算计"
}`;

  const compactTierLine = (role) => (isFastThinking ? tierHighlights[role].slice(0, 8) : tierHighlights[role]).join(', ');
  const compactValidDict = isFastThinking
    ? selectable.map((c) => c.id).join(', ')
    : allValidIdsCompact;

  const buildUserPrompt = (retryError = '') => `【一、时间线版本、系列赛比分与双方选边】
- 赛事阶段：${stage.stage_name} | 比赛补丁：Patch ${stage.patch} | 规则：${stage.draft_rule === '6ban' ? 'S6经典6-Ban(无二轮Ban!)' : '两阶段10-Ban(二轮红先禁先选)'}
- 版本核心生态：${stage.landmark_notes}
${seriesBlock}${tacticalMandateBlock}

【二、双方${isFastThinking ? '轻量化战术摘要' : '完整世界书档案'}与选手英雄池】
▶ 我方（${actingSide === 'BLUE' ? '蓝色方' : '红色方'} · ${aiTeam.team_name}｜主教练：${aiTeam.coach_name}）世界书：
${ownWorldbook}
- 己方五人招牌速查：${ROLES.map((r) => { const p = aiTeam?.players?.[r] || {}; return `${ROLE_LABELS_CN[r]} ${p.ign || r}(OVR:${p.ovr ?? 85}): [${getStageSignatures(state.stagePool, p.signatures).join(', ')}]`; }).join(' | ')}${isFastThinking ? '' : `\n我方五人英雄池（含版本 T 度与存活态）：\n${formatTeamRoster(aiTeam)}`}

▶ 敌方（${otherSide === 'BLUE' ? '蓝色方' : '红色方'} · ${userTeam.team_name}｜主教练：${userTeam.coach_name}）世界书：
${enemyWorldbook}
- 敌方五人招牌速查：${ROLES.map((r) => { const p = userTeam?.players?.[r] || {}; return `${ROLE_LABELS_CN[r]} ${p.ign || r}(OVR:${p.ovr ?? 85}): [${getStageSignatures(state.stagePool, p.signatures).join(', ')}]`; }).join(' | ')}${isFastThinking ? '' : `\n敌方五人英雄池（含版本 T 度与存活态）：\n${formatTeamRoster(userTeam)}`}

▶ 局势焦点交集提示：
- 敌方高危未封绝活（T0+/T0/T1）：[${enemyHighThreat.join(', ') || '暂无'}]
- 双方重叠抢点（适合以抢代 Ban）：[${contestedOverlap.join(', ') || '暂无'}]

【三、当前 BP 局势总览（双方 Ban 位 + 已锁阵容 + 缺口位置）】
- 蓝色方已 Ban：[${blueBans.map(formatChampTag).join(', ') || '暂无'}]
- 红色方已 Ban：[${redBans.map(formatChampTag).join(', ') || '暂无'}]
- 我方已锁阵容：[${aiLocked.map(formatChampTag).join(', ') || '暂无'}]｜预计仍缺分路：[${aiMissingRoles.map((r) => ROLE_LABELS_CN[r]).join('、') || '已满'}]
- 敌方已锁阵容：[${userLocked.map(formatChampTag).join(', ') || '暂无'}]｜预计仍缺分路：[${enemyMissingRoles.map((r) => ROLE_LABELS_CN[r]).join('、') || '已满'}]
- 逐步公开棋谱：
${boardHistoryText}

【四、当前阶段各位置高优先级 T 表英雄（仅列当前仍可选）】
- 上单: ${compactTierLine('Top')}
- 打野: ${compactTierLine('Jungle')}
- 中单: ${compactTierLine('Mid')}
- 下路: ${compactTierLine('ADC')}
- 辅助: ${compactTierLine('Support')}

【全部当前仍可选的合法英雄 ID 字典】
${compactValidDict}

【五、当前轮到你落子与未来顺位预告（预判对手下一步）】
- 顺位链：${upcomingTurns}
- 本手任务：${turn.label} | 动作：${turn.type} | 必须返回英雄数量：${needed} 个
${retryError ? `\n⚠️ 上一次返回无效（原因：${retryError}），请立即修正并只返回合法未使用的英文英雄 ID！` : ''}`;

  let lastErr = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await callOnlineLLM(apiConfig, systemPrompt, buildUserPrompt(lastErr), signal);
    signal.throwIfAborted();
    try {
      const parsed = extractJsonObject(raw);
      const rawIds = Array.isArray(parsed.championIds) ? parsed.championIds : [];
      const resolved = rawIds.map((x) => resolveChampionIdentifier(x, state.stagePool)).filter(Boolean);

      if (resolved.length !== needed) {
        throw new Error(`需要 ${needed} 个有效英雄，解析得到 [${resolved.join(', ')}]`);
      }
      if (new Set(resolved).size !== needed) {
        throw new Error(`返回了重复英雄 [${resolved.join(', ')}]`);
      }
      for (const cid of resolved) {
        if (!isChampionSelectable(state, cid)) {
          throw new Error(`英雄 ${cid} 已被禁选或本版本不可用`);
        }
      }

      return {
        championIds: resolved,
        coachReasoning: String(parsed.coachReasoning || `${aiTeam.coach_name} 审时度势完成落子。`),
      };
    } catch (err) {
      lastErr = err.message;
    }
  }

  throw new Error(`线上模型连续两次返回不合规落子（${lastErr}）`);
}

/**
 * 10名英雄全部锁完后，由线上大模型（或启发式匹配）完成敌方五人的最终分路交换落位（揭晓摇摆位！）
 */
export async function requestOpponentFinalSwap(state, apiConfig, options = {}) {
  return requestFinalSwapForSide(state, state.aiSide, apiConfig, options);
}

export async function requestFinalSwapForSide(state, actingSide, apiConfig, { signal } = {}) {
  signal?.throwIfAborted();
  const otherSide = getOtherSide(actingSide);
  const aiTeam = getTeamForSide(state, actingSide);
  if (state.phase !== 'SWAP' || !aiTeam) throw new Error('当前不是该方的分路落位阶段');
  const userTeam = getTeamForSide(state, otherSide);
  const lockedIds = getPublicDraftPicks(state, actingSide);
  if (lockedIds.length !== ROLES.length || new Set(lockedIds).size !== ROLES.length) throw new Error('分路落位要求已锁定五名不同英雄');
  // Reordered slots and assigned roles are private until both sides reveal. Original picks are public.
  const userLineupDesc = getPublicDraftPicks(state, otherSide)
    .map((id) => `${id}(${state.stagePool.byId[id]?.name_cn})`).join(', ');

  // 本地二分图最大权匹配兜底函数（保证100%是5个已锁英雄的一一分配）
  const solveBestLocalAssignment = () => {
    const signaturesByRole = Object.fromEntries(ROLES.map((role) => [role, getStageSignatures(state.stagePool, aiTeam.players?.[role]?.signatures)]));
    const perms = [];
    const permute = (arr, m = []) => {
      if (arr.length === 0) perms.push(m);
      else {
        for (let i = 0; i < arr.length; i++) {
          const curr = arr.slice();
          const next = curr.splice(i, 1);
          permute(curr.slice(), m.concat(next));
        }
      }
    };
    permute(lockedIds);

    let bestMap = null;
    let bestScore = -1e9;
    for (const p of perms) {
      let score = 0;
      ROLES.forEach((role, idx) => {
        const cid = p[idx];
        const champ = state.stagePool?.byId?.[cid];
        const roleIdx = Array.isArray(champ?.roles) ? champ.roles.indexOf(role) : -1;
        if (roleIdx === 0) score += 40;
        else if (roleIdx > 0) score += 25;
        else score -= 50;
        if (signaturesByRole[role].includes(cid)) score += 35;
      });
      if (score > bestScore) {
        bestScore = score;
        bestMap = Object.fromEntries(ROLES.map((r, i) => [r, p[i]]));
      }
    }
    return {
      roleMap: bestMap,
      swapExplanation: `${aiTeam.coach_name} 完成最后 20 秒英雄分路交换落位。`,
    };
  };

  if (!apiConfig || apiConfig.mode === 'local_smart') {
    return solveBestLocalAssignment();
  }

  try {
    const thinkingMode = apiConfig?.thinkingMode === 'fast' || apiConfig?.thinkingMode === 'strategic' ? apiConfig.thinkingMode : null;
    const deadlineMs = resolveThinkingDeadlineMs(thinkingMode);
    const sys = `你是【${aiTeam.team_name}】主教练 ${aiTeam.coach_name}。现在双方10名英雄已全部锁定，进入最后20秒【英雄分路交换落位阶段】。${thinkingMode === 'fast' ? '\n【⚡ 快速思考模式：请直接拍板分路，勿长篇发散！】' : ''}
请将你方已锁定的这5名英雄 [${lockedIds.join(', ')}] 一一分配给你的五名选手（Top/Jungle/Mid/ADC/Support），完成最终对位！只输出 JSON：
{
  "roleMap": { "Top": "...", "Jungle": "...", "Mid": "...", "ADC": "...", "Support": "..." },
  "swapExplanation": "一句话说明你最终的分路安排（尤其是有没有哪手摇摆英雄换到了意想不到的位置来康特对手）"
}`;
    const sc = state.seriesContext;
    const swapScoreLine = sc ? `系列赛：${sc.format} 第${sc.currentGame}局｜大比分 我方 ${sc.scoreBySide?.[actingSide] ?? 0} : ${sc.scoreBySide?.[otherSide] ?? 0} 敌方\n` : '';
    const blueBansSwap = (state.bans?.BLUE || []).filter(Boolean).map((id) => state.stagePool.byId[id]?.name_cn || id).join('、') || '无';
    const redBansSwap = (state.bans?.RED || []).filter(Boolean).map((id) => state.stagePool.byId[id]?.name_cn || id).join('、') || '无';
    const usr = `${swapScoreLine}本局阵营：我方【${actingSide === 'BLUE' ? '蓝色方' : '红色方'}】 vs 敌方【${otherSide === 'BLUE' ? '蓝色方' : '红色方'}】｜蓝Ban:[${blueBansSwap}]｜红Ban:[${redBansSwap}]
你方已锁5英雄：[${lockedIds.map((id) => `${id}(${state.stagePool?.byId?.[id]?.name_cn || id})`).join(', ')}]
你方五名选手：${ROLES.map((r) => `${r}:${aiTeam?.players?.[r]?.ign || r}(招牌:${getStageSignatures(state.stagePool, aiTeam?.players?.[r]?.signatures).join('/')})`).join(' | ')}
你方世界书：${formatWorldbookForThinkingMode(state.stagePool, aiTeam.worldbook_entry, thinkingMode)}
敌方(${userTeam.team_name})当前阵容：${userLineupDesc}
敌方五名选手：${ROLES.map((r) => `${r}:${userTeam?.players?.[r]?.ign || r}(招牌:${getStageSignatures(state.stagePool, userTeam?.players?.[r]?.signatures).join('/')})`).join(' | ')}
敌方世界书：${formatWorldbookForThinkingMode(state.stagePool, userTeam.worldbook_entry, thinkingMode)}`;

    const raw = await withOpponentDeadline(signal, (requestSignal) => callOnlineLLM(apiConfig, sys, usr, requestSignal), deadlineMs);
    signal?.throwIfAborted();
    const parsed = extractJsonObject(raw);
    const roleMap = {};
    for (const r of ROLES) {
      roleMap[r] = resolveChampionIdentifier(parsed?.roleMap?.[r], state.stagePool);
    }
    if (new Set(Object.values(roleMap)).size === 5 && Object.values(roleMap).every((id) => lockedIds.includes(id))) {
      return {
        roleMap,
        swapExplanation: String(parsed.swapExplanation || ''),
      };
    }
  } catch {
    // 网络、超时或无效落位仍走本地兜底；调用者主动取消则绝不提交兜底或迟到结果。
    signal?.throwIfAborted();
  }

  signal?.throwIfAborted();
  return solveBestLocalAssignment();
}


/**
 * 本地启发式教练选边策略：结合版本 T0+ 一抢密度、己方上中对线 Counter 能力与上一局胜负动态决定选蓝方还是红方
 */
export function computeSmartSideChoice({ stagePool, ownTeam, opponentTeam, series = null } = {}) {
  const coach = ownTeam?.coach_name || ownTeam?.team_tag || 'AI 教练';
  const lastGame = Array.isArray(series?.games) && series.games.length ? series.games[series.games.length - 1] : null;
  const selectorKey = series?.sideSelector;

  // 若上一局在蓝色方落败且获得败者选边权，优先切到红色方抢 R5 Counter 位破局
  if (lastGame && selectorKey && lastGame.loserKey === selectorKey && lastGame.blueKey === selectorKey) {
    return {
      side: 'RED',
      reasoning: `${coach}：上一局在蓝色方先手受制，本局改选红色方锁定 R5 尾楼 Counter 位与二轮先 Ban 权。`,
    };
  }
  // 若上一局在红色方落败，改选蓝色方抢版本一抢大核
  if (lastGame && selectorKey && lastGame.loserKey === selectorKey && lastGame.redKey === selectorKey) {
    return {
      side: 'BLUE',
      reasoning: `${coach}：上一局在红色方被压制抢点，本局改选蓝色方掌控 B1 版本 T0+ 一抢主动权。`,
    };
  }

  const soloDiff = ((ownTeam?.players?.Top?.ovr || 85) + (ownTeam?.players?.Mid?.ovr || 85))
    - ((opponentTeam?.players?.Top?.ovr || 85) + (opponentTeam?.players?.Mid?.ovr || 85));
  const t0PlusCount = (stagePool?.available || []).filter((c) => c.best_tier === 'T0+').length;

  // 上中个人能力明显占优且版本非极端单核必抢时，倾向红色方拿 R5 单带/中路 Counter
  if (soloDiff >= 4 && t0PlusCount <= 4) {
    return {
      side: 'RED',
      reasoning: `${coach}：己方上中对线实力占优（OVR +${soloDiff}），选择红色方保留 R5 尾楼 Counter 位打出对位压制。`,
    };
  }

  return {
    side: 'BLUE',
    reasoning: `${coach}：当前 Patch ${stagePool?.stage?.patch || ''} 版本高优一抢价值突出，选择蓝色方抢占 B1 先手权。`,
  };
}

/**
 * 由 AI 教练（线上 API / 酒馆连接 / 本地策略）做出 BO 系列赛红蓝方选边决策
 */
export async function requestAICoachSideChoice({ stagePool, ownTeam, opponentTeam, series = null, apiConfig = { mode: 'local_smart' }, signal } = {}) {
  signal?.throwIfAborted();
  if (!apiConfig || apiConfig.mode === 'local_smart' || apiConfig.mode === 'session_bridge') {
    return computeSmartSideChoice({ stagePool, ownTeam, opponentTeam, series });
  }

  const stage = stagePool?.stage || {};
  const coach = ownTeam?.coach_name || ownTeam?.team_tag || '主教练';
  const lastGame = Array.isArray(series?.games) && series.games.length ? series.games[series.games.length - 1] : null;
  const systemPrompt = `你是《英雄联盟》S6–S9 职业赛场主教练 ${coach}（执教 ${ownTeam?.team_name || ''}）。
现在你方获得了本小局的优先选边权，需要在蓝色方（BLUE：先禁先选、B1一抢版本大核）与红色方（RED：二轮先Ban、R5尾楼Counter）之间做出专业抉择。
必须仅输出合法 JSON，不要输出其他文字：
{"side":"BLUE" 或 "RED","reasoning":"30~60字简明说明选边战术理由"}`;

  const lastMvpInfo = lastGame?.mvp ? `｜上局MVP：${lastGame.mvp.ign ? `${lastGame.mvp.ign}·` : ''}${lastGame.mvp.champName || lastGame.mvp.champId}` : '';
  const lastStandoutInfo = lastGame?.standoutHeroes?.length
    ? `｜对方亮眼英雄：[${lastGame.standoutHeroes.map((h) => h.champName || h.champId).join('、')}]`
    : '';
  const thinkingMode = apiConfig?.thinkingMode === 'fast' || apiConfig?.thinkingMode === 'strategic' ? apiConfig.thinkingMode : null;
  const deadlineMs = resolveThinkingDeadlineMs(thinkingMode);
  const userPrompt = `【赛事与版本】${stage.stage_name || ''} | Patch ${stage.patch || ''} | ${series?.format || 'BO3'} 第 ${series?.currentGame || 1} 局
【当前总比分】${series?.teams?.A?.team_tag || 'A'} ${series?.score?.A ?? 0} : ${series?.score?.B ?? 0} ${series?.teams?.B?.team_tag || 'B'}
${lastGame ? `【上一局复盘】${formatGameReview(lastGame, series.sideSelector)}${lastMvpInfo}${lastStandoutInfo}` : '【选边来源】赛前抛硬币获胜'}
【我方世界书与阵容】${ownTeam?.team_name || ''}（主教练：${ownTeam?.coach_name || ''}）
${formatWorldbookForThinkingMode(stagePool, ownTeam?.worldbook_entry || '', thinkingMode)}
- 五人：${ROLES.map((r) => `${ROLE_LABELS_CN[r]} ${ownTeam?.players?.[r]?.ign || r}(OVR ${ownTeam?.players?.[r]?.ovr ?? 85})`).join(' / ')}
【敌方世界书与阵容】${opponentTeam?.team_name || ''}（主教练：${opponentTeam?.coach_name || ''}）
${formatWorldbookForThinkingMode(stagePool, opponentTeam?.worldbook_entry || '', thinkingMode)}
- 五人：${ROLES.map((r) => `${ROLE_LABELS_CN[r]} ${opponentTeam?.players?.[r]?.ign || r}(OVR ${opponentTeam?.players?.[r]?.ovr ?? 85})`).join(' / ')}`;

  try {
    const raw = await withOpponentDeadline(signal, (deadlineSignal) => callOnlineLLM(apiConfig, systemPrompt, userPrompt, deadlineSignal), deadlineMs);
    signal?.throwIfAborted();
    const parsed = extractJsonObject(raw);
    const side = String(parsed?.side || '').trim().toUpperCase();
    if (side === 'BLUE' || side === 'RED') {
      return {
        side,
        reasoning: String(parsed.reasoning || `${coach} 决定选择${side === 'BLUE' ? '蓝色方' : '红色方'}。`),
      };
    }
  } catch (err) {
    if (signal?.aborted) throw err;
  }

  return computeSmartSideChoice({ stagePool, ownTeam, opponentTeam, series });
}


/**
 * 列出某支队伍在当前日期下所有合法可上场的替补（同时满足同位置互换与拳头 2-Import Rule）
 */
export function listEligibleBenchSubs(team, currentDate = '') {
  const bench = Array.isArray(team?.bench) ? team.bench : [];
  const eligible = [];
  for (let idx = 0; idx < bench.length; idx++) {
    const sub = bench[idx];
    if (!sub?.ign || !ROLES.includes(sub.role)) continue;
    try {
      swapBenchWithStarter(team, idx, sub.role, currentDate);
      const starter = team.players?.[sub.role];
      eligible.push({
        benchIndex: idx,
        ign: sub.ign,
        role: sub.role,
        ovr: Number(sub.ovr || 85),
        residency: sub.residency || team.region || 'LPL',
        signatures: Array.isArray(sub.signatures) ? sub.signatures : [],
        starterIgn: starter?.ign || '',
        starterOvr: Number(starter?.ovr || 85),
      });
    } catch {
      // 不符合同位置或违反 2-Import Rule 的替补直接排除
    }
  }
  return eligible;
}

/**
 * 本地启发式败后换人策略：在合法替补中评估是否换上高 OVR 或新鲜英雄池替补破局
 */
export function computeSmartPostLossSubstitution({ team, currentDate = '', series = null } = {}) {
  const eligible = listEligibleBenchSubs(team, currentDate);
  if (!eligible.length) return { substitute: false, benchIndex: null, reasoning: '' };
  eligible.sort((a, b) => (b.ovr - b.starterOvr) - (a.ovr - a.starterOvr) || b.ovr - a.ovr);
  const best = eligible[0];
  const scoreDiff = best.ovr - best.starterOvr;
  // 若替补实力接近或高于首发（差值 >= -5），输掉上一局后果断启用替补轮换变阵
  if (scoreDiff >= -5) {
    return {
      substitute: true,
      benchIndex: best.benchIndex,
      role: best.role,
      incomingIgn: best.ign,
      outgoingIgn: best.starterIgn,
      reasoning: `上一局落败后启用替补 ${best.ign}（${ROLE_LABELS_CN[best.role]} · OVR ${best.ovr}）顶替 ${best.starterIgn} 登场变阵。`,
    };
  }
  return { substitute: false, benchIndex: null, reasoning: '' };
}

/**
 * 局间败方 AI 教练综合决策：同时决定【下一局选边（BLUE/RED）】以及【若替补席有合法替补，是否换替补上场】
 */
export async function requestAICoachPostLossDecision({
  stagePool,
  ownTeam,
  opponentTeam,
  series = null,
  currentDate = '',
  apiConfig = { mode: 'local_smart' },
  signal,
} = {}) {
  signal?.throwIfAborted();
  const eligibleSubs = listEligibleBenchSubs(ownTeam, currentDate);
  if (!eligibleSubs.length) {
    const sideOnly = await requestAICoachSideChoice({ stagePool, ownTeam, opponentTeam, series, apiConfig, signal });
    return { ...sideOnly, subBenchIndex: null };
  }

  if (!apiConfig || apiConfig.mode === 'local_smart' || apiConfig.mode === 'session_bridge') {
    const sideChoice = computeSmartSideChoice({ stagePool, ownTeam, opponentTeam, series });
    const subChoice = computeSmartPostLossSubstitution({ team: ownTeam, currentDate, series });
    return {
      side: sideChoice.side,
      subBenchIndex: subChoice.substitute ? subChoice.benchIndex : null,
      reasoning: subChoice.substitute ? `${sideChoice.reasoning} ${subChoice.reasoning}` : sideChoice.reasoning,
    };
  }

  const stage = stagePool?.stage || {};
  const coach = ownTeam?.coach_name || ownTeam?.team_tag || '主教练';
  const lastGame = Array.isArray(series?.games) && series.games.length ? series.games[series.games.length - 1] : null;
  const subListText = eligibleSubs.map((s) =>
    `  - 编号 ${s.benchIndex}：${s.ign}（${ROLE_LABELS_CN[s.role]} · OVR ${s.ovr} · 招牌:[${getStageSignatures(stagePool, s.signatures).join(', ') || '无'}]）可同位置顶替当前首发 ${s.starterIgn}(OVR ${s.starterOvr})`
  ).join('\n');

  const systemPrompt = `你是《英雄联盟》S6–S9 职业赛场主教练 ${coach}（执教 ${ownTeam?.team_name || ''}）。
上一局你方落败，现在进入局间调整：你同时拥有【第 ${series?.currentGame || 2} 局优先选边权（BLUE/RED）】以及【是否启用替补席轮换上场】的决定权！
如果认为需要变阵破局，可以从下方【合法可用替补列表】中挑选一名替补的编号（subBenchIndex），否则填 null 保持原首发。
必须仅输出合法 JSON，不要输出其他文字：
{"side":"BLUE" 或 "RED","subBenchIndex": null 或 合法替补编号整数,"reasoning":"40~80字说明选边理由与是否换人变阵的战术考量"}`;

  const thinkingMode = apiConfig?.thinkingMode === 'fast' || apiConfig?.thinkingMode === 'strategic' ? apiConfig.thinkingMode : null;
  const deadlineMs = resolveThinkingDeadlineMs(thinkingMode);
  const postLossMvp = lastGame?.mvp ? `｜上局MVP：${lastGame.mvp.ign ? `${lastGame.mvp.ign}·` : ''}${lastGame.mvp.champName || lastGame.mvp.champId}` : '';
  const postLossStandout = lastGame?.standoutHeroes?.length
    ? `｜对方亮眼英雄：[${lastGame.standoutHeroes.map((h) => h.champName || h.champId).join('、')}]`
    : '';
  const userPrompt = `【赛事与比分】${stage.stage_name || ''} | Patch ${stage.patch || ''} | ${series?.format || 'BO3'} 第 ${series?.currentGame || 2} 局
- 总比分：${series?.teams?.A?.team_tag || 'A'} ${series?.score?.A ?? 0} : ${series?.score?.B ?? 0} ${series?.teams?.B?.team_tag || 'B'}
${lastGame ? `- 上一局回顾：${formatGameReview(lastGame, series.sideSelector)}${postLossMvp}${postLossStandout}` : ''}
【我方世界书与当前首发】${ownTeam?.team_name || ''}
${formatWorldbookForThinkingMode(stagePool, ownTeam?.worldbook_entry || '', thinkingMode)}
- 当前首发：${ROLES.map((r) => `${ROLE_LABELS_CN[r]} ${ownTeam?.players?.[r]?.ign || r}(OVR ${ownTeam?.players?.[r]?.ovr ?? 85})`).join(' / ')}
【我方合法可用替补（已通过同位置与拳头 2-Import Rule 校验）】
${subListText}
【敌方世界书与阵容】${opponentTeam?.team_name || ''}
${formatWorldbookForThinkingMode(stagePool, opponentTeam?.worldbook_entry || '', thinkingMode)}
- 敌方首发：${ROLES.map((r) => `${ROLE_LABELS_CN[r]} ${opponentTeam?.players?.[r]?.ign || r}(OVR ${opponentTeam?.players?.[r]?.ovr ?? 85})`).join(' / ')}`;

  const validIndices = new Set(eligibleSubs.map((s) => s.benchIndex));
  try {
    const raw = await withOpponentDeadline(signal, (deadlineSignal) => callOnlineLLM(apiConfig, systemPrompt, userPrompt, deadlineSignal), deadlineMs);
    signal?.throwIfAborted();
    const parsed = extractJsonObject(raw);
    const side = String(parsed?.side || '').trim().toUpperCase();
    if (side === 'BLUE' || side === 'RED') {
      const rawIdx = parsed?.subBenchIndex;
      const parsedIdx = typeof rawIdx === 'number'
        ? rawIdx
        : (typeof rawIdx === 'string' && /^\d+$/.test(rawIdx.trim()) ? Number(rawIdx.trim()) : NaN);
      const subBenchIndex = Number.isInteger(parsedIdx) && validIndices.has(parsedIdx) ? parsedIdx : null;
      return {
        side,
        subBenchIndex,
        reasoning: String(parsed.reasoning || `${coach} 选择${side === 'BLUE' ? '蓝色方' : '红色方'}${subBenchIndex !== null ? '并启用替补轮换' : ''}。`),
      };
    }
  } catch (err) {
    if (signal?.aborted) throw err;
  }

  const sideFallback = computeSmartSideChoice({ stagePool, ownTeam, opponentTeam, series });
  const subFallback = computeSmartPostLossSubstitution({ team: ownTeam, currentDate, series });
  return {
    side: sideFallback.side,
    subBenchIndex: subFallback.substitute ? subFallback.benchIndex : null,
    reasoning: subFallback.substitute ? `${sideFallback.reasoning} ${subFallback.reasoning}` : sideFallback.reasoning,
  };
}
