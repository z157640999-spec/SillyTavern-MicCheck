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

const ALLOWED_LOADOUT_PROPOSAL_FIELDS = new Set([
  'primaryTreeId',
  'keystoneId',
  'primaryMinors',
  'secondaryTreeId',
  'secondaryMinors',
  'statShards',
  'runePageId',
]);

const UNSUPPORTED_RESPONSE_FORMAT_RE = /(response_format|json_schema|structured|unsupported|not\s+supported|unknown\s+field|unrecognized|invalid\s+parameter)/i;

function dedupeStrings(values) {
  return [...new Set((values || []).filter((v) => typeof v === 'string' && v.trim()))];
}

/**
 * 基于当期 actionSchema（S6/S7 classic vs S8 reforged vs S9 reforged+shards）构建严格的 OpenAI 兼容
 * Structured Outputs (`response_format`) JSON Schema。
 * 严禁包含召唤师技能、英雄、分路、side、slotIndex 等字段。
 */
export function buildLoadoutResponseFormat(actionSchema) {
  if (!actionSchema || typeof actionSchema !== 'object' || !Array.isArray(actionSchema.fields)) {
    return null;
  }
  const allowedFields = actionSchema.fields.filter((f) => ALLOWED_LOADOUT_PROPOSAL_FIELDS.has(f));
  if (!allowedFields.length) return null;

  const trees = Array.isArray(actionSchema.trees) ? actionSchema.trees : [];
  const treeIds = dedupeStrings(trees.map((t) => t?.id));
  const keystoneIds = dedupeStrings(trees.flatMap((t) => (t?.keystones || []).map((k) => k?.id)));
  const minorIds = dedupeStrings(trees.flatMap((t) => (t?.minorRows || []).flatMap((row) => (row || []).map((r) => r?.id))));
  const runePageIds = dedupeStrings((actionSchema.runePages || []).map((p) => p?.id));
  const statShardRows = Array.isArray(actionSchema.statShardRows) ? actionSchema.statShardRows : [];
  const shardIds = dedupeStrings(statShardRows.flatMap((row) => (row?.options || []).map((o) => o?.id)));

  if (!treeIds.length || !keystoneIds.length) return null;

  const primaryMinorCount = trees.find((t) => Array.isArray(t?.minorRows) && t.minorRows.length)?.minorRows.length || 3;
  const shardRowCount = statShardRows.length || 3;

  const proposalProperties = {};
  for (const field of allowedFields) {
    if (field === 'primaryTreeId' || field === 'secondaryTreeId') {
      proposalProperties[field] = { type: 'string', enum: treeIds };
    } else if (field === 'keystoneId') {
      proposalProperties[field] = { type: 'string', enum: keystoneIds };
    } else if (field === 'primaryMinors') {
      if (!minorIds.length) return null;
      proposalProperties[field] = {
        type: 'array',
        minItems: primaryMinorCount,
        maxItems: primaryMinorCount,
        items: { type: 'string', enum: minorIds },
      };
    } else if (field === 'secondaryMinors') {
      if (!minorIds.length) return null;
      proposalProperties[field] = {
        type: 'array',
        minItems: 2,
        maxItems: 2,
        items: { type: 'string', enum: minorIds },
      };
    } else if (field === 'statShards') {
      if (!shardIds.length) return null;
      proposalProperties[field] = {
        type: 'array',
        minItems: shardRowCount,
        maxItems: shardRowCount,
        items: { type: 'string', enum: shardIds },
      };
    } else if (field === 'runePageId') {
      if (!runePageIds.length) return null;
      proposalProperties[field] = { type: 'string', enum: runePageIds };
    }
  }

  return {
    type: 'json_schema',
    json_schema: {
      name: 'miccheck_loadout_reply',
      strict: true,
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['replyText', 'loadoutProposal'],
        properties: {
          replyText: {
            type: 'string',
            description: '简洁专业的中文战术与符文配装分析正文，不含 miccheck-loadout 代码块。',
          },
          loadoutProposal: {
            anyOf: [
              {
                type: 'object',
                additionalProperties: false,
                required: allowedFields,
                properties: proposalProperties,
              },
              { type: 'null' },
            ],
          },
        },
      },
    },
  };
}

/**
 * 解析模型回复：优先识别结构化输出 JSON `{ replyText, loadoutProposal }`；
 * 若非该结构，自动无缝回退到既有 `parseLoadoutProposal(rawContent)`（兼容 ```miccheck-loadout 代码块与普通文本）。
 */
export function parseStructuredLoadoutReply(rawContent) {
  const original = String(rawContent ?? '');
  const trimmed = original.trim();
  let candidate = trimmed;
  const jsonFence = trimmed.match(/^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n?```$/i);
  if (jsonFence && !/^```miccheck-loadout\b/i.test(trimmed)) {
    candidate = jsonFence[1].trim();
  }

  if (candidate.startsWith('{') && candidate.endsWith('}')) {
    try {
      const parsed = JSON.parse(candidate);
      if (
        parsed
        && typeof parsed === 'object'
        && !Array.isArray(parsed)
        && typeof parsed.replyText === 'string'
        && Object.hasOwn(parsed, 'loadoutProposal')
      ) {
        const cleanText = parsed.replyText.trim();
        const proposal = parsed.loadoutProposal;
        if (proposal === null || proposal === undefined) {
          return {
            structured: true,
            text: cleanText,
            cleanText,
            found: false,
            patch: null,
            loadoutProposal: null,
            error: '',
          };
        }
        if (typeof proposal === 'object' && !Array.isArray(proposal)) {
          return {
            structured: true,
            text: cleanText,
            cleanText,
            found: true,
            patch: proposal,
            loadoutProposal: proposal,
            error: '',
          };
        }
        return {
          structured: true,
          text: cleanText,
          cleanText,
          found: true,
          patch: null,
          loadoutProposal: null,
          error: 'AI 配装建议必须是 JSON 对象，未应用。',
        };
      }
    } catch {
      // 非合法 JSON，无缝回退到代码块/纯文本解析
    }
  }

  const fallback = parseLoadoutProposal(original);
  return {
    structured: false,
    text: fallback.cleanText,
    cleanText: fallback.cleanText,
    found: fallback.found,
    patch: fallback.patch,
    loadoutProposal: fallback.found && !fallback.error ? fallback.patch : null,
    error: fallback.error,
  };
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

export function buildLoadoutActionSchema(requirements) {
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

const LOADOUT_INTENT_RE = /符文|天赋|基石|主系|副系|小符文|碎片|属性碎片|符文页|配装|整备|重铸|带什么|怎么点|怎么配|套路|科研|改一下.*(?:符|天|配)|帮我(?:配|调|换|点)|miccheck-loadout|\brunes?\b|\bmaster(?:y|ies)\b|\bkeystone\b|\bshards?\b|\bloadout\b/i;
const LOADOUT_FOLLOWUP_RE = /换一套|换个|换一下|换成|再(?:肉|脆|凶|稳|暴力|激进|保守|贪|抗压|偏)|改(?:成|为|用|带|点)|微调|调整|调一下|不要这个|偏(?:肉|输出|对线|团战|发育|前期|后期|坦|防|攻|保命)|抗压|保命|续航|回蓝|冷却|攻速|坦度|双抗|护甲|魔抗|生命值|吸血|移速|爆发|多点|少点|更肉|更凶|更稳/i;
const PURE_NON_LOADOUT_RE = /下一手|怎么禁|禁什么|ban\s*谁|ban\s*什么|pick\s*什么|选什么|抢什么|小龙团|大龙团|团战怎么打|怎么运营|视野|分推|赛程/i;

function readMessageText(msg) {
  if (!msg || typeof msg !== 'object') return '';
  if (typeof msg.text === 'string') return msg.text.trim();
  if (typeof msg.content === 'string') return msg.content.trim();
  return '';
}

/**
 * 纯函数：按需判定本次提问是否需要向系统提示词下发完整的符文/天赋 ID 清单与 miccheck-loadout 协议。
 * 非 SWAP 整备阶段、无编辑权限、双 AI 观战或无可用 schema 时一律返回 false。
 */
export function shouldIncludeLoadoutProtocol({
  messages = [],
  userText = '',
  snapshot = null,
  force = false,
} = {}) {
  const schema = snapshot?.bp?.loadoutActionSchema || snapshot?.loadoutActionSchema || null;
  if (!schema) return false;
  const target = snapshot?.loadoutActionTarget ?? snapshot?.bp?.loadoutActionTarget;
  if (target !== undefined && (!target || target.editable !== true)) return false;
  if (snapshot?.bp?.phase && snapshot.bp.phase !== 'SWAP') return false;
  if (force === true) return true;

  const list = Array.isArray(messages) ? messages : [];
  const explicitText = typeof userText === 'string' ? userText.trim() : '';
  const userMessages = list.filter((m) => m?.role === 'user' && readMessageText(m));
  const lastUserText = userMessages.length ? readMessageText(userMessages[userMessages.length - 1]) : '';
  const activeUserText = explicitText || lastUserText;
  if (!activeUserText) return false;
  if (LOADOUT_INTENT_RE.test(activeUserText)) return true;
  if (PURE_NON_LOADOUT_RE.test(activeUserText)) return false;

  const lastAssistant = [...list].reverse().find((m) => m?.role === 'assistant');
  const lastAssistantText = readMessageText(lastAssistant);
  const prevUserText = explicitText
    ? lastUserText
    : (userMessages.length >= 2 ? readMessageText(userMessages[userMessages.length - 2]) : '');
  const recentLoadoutContext = Boolean(lastAssistant?.loadoutProposal)
    || /miccheck-loadout/i.test(lastAssistantText)
    || (LOADOUT_INTENT_RE.test(lastAssistantText) && /主系|副系|基石|小符文|碎片|符文页|配装/.test(lastAssistantText))
    || LOADOUT_INTENT_RE.test(prevUserText);

  return Boolean(recentLoadoutContext && LOADOUT_FOLLOWUP_RE.test(activeUserText));
}

function summarizeCompactRuneLabel(entry) {
  if (!entry?.configured || !entry?.runeLabel) return '未配';
  return String(entry.runeLabel)
    .replace(/（[^）]*）/g, '')
    .replace(/\s*·\s*碎片\s*[^·]+$/u, '')
    .replace(/\s*\/\s*/g, '/')
    .trim() || '未配';
}

function describeLoadoutActionSchema(schemaDesc) {
  if (!schemaDesc) return '';
  const lines = [];
  for (const tree of schemaDesc.trees || []) {
    const ks = (tree.keystones || []).map((k) => k.id).join(',');
    const minorRows = Array.isArray(tree.minorRows) ? tree.minorRows : [];
    if (minorRows.length) {
      const rowsStr = minorRows
        .map((row, index) => `r${index + 1}:${row.map((r) => r.id).join(',')}`)
        .join('|');
      lines.push(`${tree.id}[${ks}]|${rowsStr}`);
    } else {
      lines.push(`${tree.id}[${ks}]`);
    }
  }
  if (schemaDesc.runePages?.length) {
    lines.push(`可用经典符文页：${schemaDesc.runePages.map((p) => p.id).join(',')}`);
  }
  if (schemaDesc.statShardRows?.length) {
    const shardsStr = schemaDesc.statShardRows
      .map((row, index) => `s${index + 1}:${row.options.map((o) => o.id).join(',')}`)
      .join('|');
    lines.push(`碎片(${shardsStr})`);
  }
  lines.push(`必填且仅限字段：${(schemaDesc.fields || []).join(',')}`);
  return lines.join('\n');
}

function buildCompactOwnRunesSummary(ownTeamRunes, target) {
  const lines = [];
  const summary = ownTeamRunes.length
    ? ownTeamRunes.map((entry) => `${entry.roleCn}${entry.champName ? `·${entry.champName}` : ''}:${summarizeCompactRuneLabel(entry)}`).join('｜')
    : '无';
  lines.push(`【己方队伍当前符文配置（仅提供己方队伍；未提供敌方符文配置）】${summary}`);
  if (target && !target.editable) {
    lines.push(`【整备状态】当前不可应用调整（${target.reason || '非整备阶段'}），仅提供文字建议。`);
  }
  return lines;
}

function buildLoadoutProtocolBlock({ target, actionSchema }) {
  if (!target?.editable || !actionSchema) return '';
  const targetLine = `${target.sideCn}·${target.roleCn} ${target.ign}${target.champName ? `·${target.champName}` : ''}`;
  return [
    '【AI 配装调整协议】',
    `当前选中的己方选手：${targetLine}｜当前JSON：${JSON.stringify(target.runeConfig || {})}`,
    '仅可调整该名己方选手的符文/天赋（严禁夹带召唤师技能、英雄、分路、side、slotIndex、其他己方或敌方字段）；勿声称已写入。仅当建议修改时在文末附唯一 ```miccheck-loadout JSON代码块，严格使用下方当期合法ID：',
    describeLoadoutActionSchema(actionSchema),
  ].join('\n');
}

export function buildTacticalContextSnapshot(app, { boardMode = null, includeLoadoutProtocol = null } = {}) {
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
    realms?.TR ? `比赛服 ${realms.TR.patch}${realms.TR.isLocked ? '(锁)' : ''}` : '',
    realms?.KR ? `韩${realms.KR.patch}` : '',
    realms?.CN ? `国${realms.CN.patch}` : '',
    realms?.PBE ? `PBE${realms.PBE.patch}` : '',
  ].filter(Boolean).join('/');

  const baseLines = [];
  let loadoutPromptText = '';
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
    }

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
      loadoutActionSchema: loadoutActionTarget?.editable ? loadoutActionSchema : null,
    };

    summaryText = `BP 舞台 · ${blueTeam.tag} vs ${redTeam.tag} · ${bpInfo.phaseCn}${turn ? `（${turn.side === 'BLUE' ? '蓝方' : '红方'} ${turn.type}）` : ''} · Patch ${riftMechanics.effectivePatch}`;

    baseLines.push(`【当前场景】BP 实时舞台（${bpInfo.phaseCn}）${series ? `｜${series.format}${series.roundLabel ? `·${series.roundLabel}` : ''} G${series.currentGame}(${series.tagA} ${series.scoreA}:${series.scoreB} ${series.tagB})` : ''}`);
    baseLines.push(`【版本】${currentDate || '未知'}·${stage?.stage_name || ''}·Patch ${riftMechanics.effectivePatch}（${realmSummary}）`);
    baseLines.push(`【蓝方】${blueTeam.tag}${blueTeam.coach ? `｜教练:${blueTeam.coach}` : ''}｜${blueTeam.starters.map((s) => `${s.roleCn}:${s.ign}`).join('/')}`);
    baseLines.push(`  已 Ban：${blueBans.length ? blueBans.join('、') : '无'}｜已 Pick：${lockedBlue.length ? lockedBlue.map((p) => `${p.roleCn}:${p.champName}`).join('、') : '无'}`);
    baseLines.push(`【红方】${redTeam.tag}${redTeam.coach ? `｜教练:${redTeam.coach}` : ''}｜${redTeam.starters.map((s) => `${s.roleCn}:${s.ign}`).join('/')}`);
    baseLines.push(`  已 Ban：${redBans.length ? redBans.join('、') : '无'}｜已 Pick：${lockedRed.length ? lockedRed.map((p) => `${p.roleCn}:${p.champName}`).join('、') : '无'}`);
    if (turn) {
      const turnLabel = turnStep !== null ? `第 ${turnStep + 1} 手` : (turn.label || '当前轮次');
      baseLines.push(`【当前轮次】${turnLabel}·${turn.side === 'BLUE' ? '蓝方' : '红方'}${turn.type === 'BAN' ? 'BAN' : 'PICK'}`);
    }
    if (board.phase === 'DRAFTING' && topAvailable.length) {
      baseLines.push(`【高优可用】${topAvailable.slice(0, 8).join('、')}`);
    }
    baseLines.push(`【峡谷四大机制与装备符文法则】${riftMechanics.promptDirectiveSummary}`);

    if (access?.side === 'BLUE' || access?.side === 'RED') {
      baseLines.push(...buildCompactOwnRunesSummary(ownTeamRunes, loadoutActionTarget));
      if (loadoutActionTarget?.editable && loadoutActionSchema) {
        loadoutPromptText = buildLoadoutProtocolBlock({
          target: loadoutActionTarget,
          actionSchema: loadoutActionSchema,
        });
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

    baseLines.push(isReserveMode
      ? '【当前场景】战术储备分析（长期赛训与体系打磨）'
      : '【当前场景】赛季大厅（日历/战队/版本/赛前筹备）');
    baseLines.push(`【当期四服版本】${currentDate || '未知'}·${stage?.stage_name || ''}｜${realmSummary}`);
    baseLines.push(`【蓝方】${blueTeam.tag}(${blueTeam.name})${blueTeam.coach ? `｜教练:${blueTeam.coach}` : ''}｜均${blueTeam.avgOvr}｜${blueTeam.starters.map((s) => `${s.roleCn}:${s.ign}(${s.ovr}${s.signatures.length ? `·${s.signatures.join('/')}` : ''})`).join('/')}`);
    baseLines.push(`【红方】${redTeam.tag}(${redTeam.name})${redTeam.coach ? `｜教练:${redTeam.coach}` : ''}｜均${redTeam.avgOvr}｜${redTeam.starters.map((s) => `${s.roleCn}:${s.ign}(${s.ovr}${s.signatures.length ? `·${s.signatures.join('/')}` : ''})`).join('/')}`);
    baseLines.push(`【峡谷机制】中立:${riftMechanics.neutral.headline}｜塔:${riftMechanics.turret.headline}｜野:${riftMechanics.jungle.headline}`);
    baseLines.push(`【装备与符文法则】${riftMechanics.itemRune.headline}；基石:${riftMechanics.itemRune.keystoneRule}；核心装:${riftMechanics.itemRune.coreItemRule}；辅助:${riftMechanics.itemRune.supportAndUtilityRule}`);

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

  const basePromptText = baseLines.join('\n');
  const loadoutProtocolIncluded = includeLoadoutProtocol === false ? false : Boolean(loadoutPromptText);
  const promptText = loadoutProtocolIncluded
    ? `${basePromptText}\n${loadoutPromptText}`
    : basePromptText;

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
    basePromptText,
    loadoutPromptText,
    loadoutProtocolIncluded,
    promptText,
    promptChars: promptText.length,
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

export function buildTacticalSystemPrompt({
  contextSnapshot = null,
  includeContext = true,
  systemPromptExtra = '',
  messages = [],
  userText = '',
  includeLoadoutProtocol = undefined,
} = {}) {
  const base = [
    '你是《传奇永不灭》LOL 职业赛事战术板首席分析师。',
    '用简洁、专业的中文回答，紧扣 S6–S9 当期版本机制、BP 博弈与团战运营，免寒暄，直接给落地建议。',
  ];
  const extra = typeof systemPromptExtra === 'string' ? systemPromptExtra.trim() : '';
  if (extra) {
    base.push('\n【战术板附加指令】\n' + extra);
  }
  let loadoutProtocolIncluded = false;
  if (includeContext && contextSnapshot) {
    loadoutProtocolIncluded = includeLoadoutProtocol === false
      ? false
      : shouldIncludeLoadoutProtocol({
          messages,
          userText,
          snapshot: contextSnapshot,
          force: includeLoadoutProtocol === true,
        });
    let contextBody = '';
    if (typeof contextSnapshot.basePromptText === 'string') {
      contextBody = loadoutProtocolIncluded && contextSnapshot.loadoutPromptText
        ? `${contextSnapshot.basePromptText}\n${contextSnapshot.loadoutPromptText}`
        : contextSnapshot.basePromptText;
    } else if (typeof contextSnapshot.promptText === 'string') {
      contextBody = contextSnapshot.promptText;
    }
    if (contextBody) {
      base.push('\n【实时上下文】\n' + contextBody);
    }
  }
  const systemPrompt = base.join('\n');
  return {
    systemPrompt,
    loadoutProtocolIncluded,
    promptChars: systemPrompt.length,
  };
}

export async function requestTacticalReply({
  messages = [],
  contextSnapshot = null,
  includeContext = true,
  includeLoadoutProtocol = undefined,
  structuredOutput = true,
  channel = 'AUTO',
  apiChannels = {},
  enableChannelB = false,
  tacticalApiConfig = null,
  signal,
  deadlineMs = DEFAULT_DEADLINE_MS,
  fetchImpl = globalThis.fetch,
} = {}) {
  const rawMessages = Array.isArray(messages) ? messages : [];
  const sanitizedHistory = rawMessages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .slice(-MAX_HISTORY_MESSAGES)
    .map((m) => ({ role: m.role, content: m.text.trim() }));

  const lastUser = [...sanitizedHistory].reverse().find((m) => m.role === 'user')?.content || '';
  const resolved = resolveTacticalChannel(channel, { apiChannels, enableChannelB, tacticalApiConfig });

  const { systemPrompt, loadoutProtocolIncluded, promptChars } = buildTacticalSystemPrompt({
    contextSnapshot,
    includeContext,
    systemPromptExtra: tacticalApiConfig?.systemPromptExtra || '',
    messages: rawMessages,
    userText: lastUser,
    includeLoadoutProtocol,
  });

  if (resolved.channel === 'LOCAL_COACH') {
    signal?.throwIfAborted();
    return {
      text: generateLocalTacticalReply(lastUser, contextSnapshot, includeContext),
      channel: 'LOCAL_COACH',
      channelLabel: resolved.label,
      model: 'local-tactical-coach',
      loadoutProtocolIncluded,
      promptChars,
      responseFormatMode: 'plain',
    };
  }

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
        loadoutProtocolIncluded,
        promptChars,
        responseFormatMode: 'plain',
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
    const basePayload = {
      model,
      temperature,
      messages: [
        { role: 'system', content: systemPrompt },
        ...sanitizedHistory,
      ],
    };

    const actionSchema = contextSnapshot?.bp?.loadoutActionSchema || contextSnapshot?.loadoutActionSchema || null;
    const responseFormat = loadoutProtocolIncluded && structuredOutput !== false && actionSchema
      ? buildLoadoutResponseFormat(actionSchema)
      : null;

    const postCompletion = async (bodyObj) => {
      const response = await fetchImpl(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyObj),
        signal: requestSignal,
        redirect: 'error',
      });
      requestSignal.throwIfAborted();
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        requestSignal.throwIfAborted();
        return { ok: false, status: response.status, errText, response };
      }
      return { ok: true, status: response.status, errText: '', response };
    };

    let usedFallbackText = false;
    let attempt = await postCompletion(responseFormat ? { ...basePayload, response_format: responseFormat } : basePayload);
    if (
      !attempt.ok
      && responseFormat
      && (attempt.status === 400 || attempt.status === 422)
      && UNSUPPORTED_RESPONSE_FORMAT_RE.test(attempt.errText)
    ) {
      usedFallbackText = true;
      attempt = await postCompletion(basePayload);
    }

    if (!attempt.ok) {
      throw new Error(`战术板线上 API 请求失败 (HTTP ${attempt.status})${attempt.errText ? `: ${attempt.errText.slice(0, 160)}` : ''}`);
    }

    const json = await attempt.response.json();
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
    const stripped = stripThinkingBlocks(rawReply);

    if (responseFormat) {
      const parsed = parseStructuredLoadoutReply(stripped);
      const text = parsed.text || (parsed.found ? '已生成当前选手的配装建议，请核对后应用。' : '');
      if (!text) throw new Error('模型未返回有效文本内容，请重试。');
      const responseFormatMode = !usedFallbackText && parsed.structured ? 'structured' : 'fallback_text';
      return {
        text,
        channel: resolved.channel,
        channelLabel: resolved.label,
        model,
        loadoutProtocolIncluded,
        promptChars,
        responseFormatMode,
        loadoutProposal: parsed.patch,
        ...(parsed.error ? { loadoutProposalError: parsed.error } : {}),
        ...(json?.usage ? { usage: json.usage } : {}),
      };
    }

    const text = stripped;
    if (!text) throw new Error('模型未返回有效文本内容，请重试。');
    return {
      text,
      channel: resolved.channel,
      channelLabel: resolved.label,
      model,
      loadoutProtocolIncluded,
      promptChars,
      responseFormatMode: 'plain',
      ...(json?.usage ? { usage: json.usage } : {}),
    };
  }, deadlineMs);
}
