#!/usr/bin/env node
/**
 * 真实模型联调验收脚本 (scripts/verify_live_model.mjs)
 * - 仅在用户显式配置环境变量时手动运行，绝不在 npm test 或 CI 中默认调用计费 API。
 * - 严禁打印、记录或落盘 MICCHECK_LIVE_API_KEY（输出仅包含 endpointHost 与 model 名）。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  buildLoadoutActionSchema,
  requestTacticalReply,
} from '../engine/tactical_board_client.js';
import {
  getRuneProposalRequirements,
  validateRuneProposal,
} from '../engine/loadout_rules.js';
import { getActiveRealmPatches, resolveActiveRiftMechanics } from '../engine/timeline_rules.js';

const REQUIRED_ENV_VARS = [
  'MICCHECK_LIVE_BASE_URL',
  'MICCHECK_LIVE_API_KEY',
  'MICCHECK_LIVE_MODEL',
];

function formatUsage(missingVars) {
  return [
    '[verify:live] 未检测到完整的真实模型环境变量，已安全跳过实测（未发起任何网络请求）。',
    `缺少变量：${missingVars.join('、')}`,
    '',
    '使用方法：',
    '  # Bash / macOS / Linux',
    '  MICCHECK_LIVE_BASE_URL="https://api.openai.com/v1" \\',
    '  MICCHECK_LIVE_API_KEY="<YOUR_API_KEY>" \\',
    '  MICCHECK_LIVE_MODEL="gpt-4o-mini" \\',
    '  npm run verify:live',
    '',
    '  # PowerShell (Windows)',
    '  $env:MICCHECK_LIVE_BASE_URL="https://api.openai.com/v1"',
    '  $env:MICCHECK_LIVE_API_KEY="<YOUR_API_KEY>"',
    '  $env:MICCHECK_LIVE_MODEL="gpt-4o-mini"',
    '  npm run verify:live',
    '',
    '提示：若希望在缺少变量时返回非零退出码（例如自定义门禁），请追加 --require 参数。',
  ].join('\n');
}

function loadS9Stage() {
  try {
    const raw = readFileSync(new URL('../data/timeline_meta.json', import.meta.url), 'utf8');
    const stages = JSON.parse(raw);
    const list = Array.isArray(stages) ? stages : Object.values(stages || {});
    const s9 = list.find((item) => String(item?.season || '').toUpperCase() === 'S9' && /worlds|全球总决赛/i.test(`${item?.id || ''} ${item?.stage_name || ''}`))
      || list.find((item) => String(item?.season || '').toUpperCase() === 'S9');
    if (s9) {
      return { ...s9, currentDate: s9.currentDate || '2019-10-20' };
    }
  } catch {
    // 兜底使用内置 S9 世界赛节点
  }
  return {
    id: 'S9_WORLDS',
    season: 'S9',
    stage_name: 'S9 全球总决赛',
    patch: '9.19',
    patch_ordinal: 919,
    currentDate: '2019-10-20',
  };
}

function buildLiveS9SwapSnapshot(stage) {
  const requirements = getRuneProposalRequirements(stage);
  const actionSchema = buildLoadoutActionSchema(requirements);
  const realms = getActiveRealmPatches(stage.currentDate, stage);
  const riftMechanics = resolveActiveRiftMechanics(stage.currentDate, stage);

  const currentRuneConfig = {
    primaryTreeId: 'DOMINATION',
    keystoneId: 'electrocute',
    primaryMinors: ['taste_of_blood', 'eyeball_collection', 'ravenous_hunter'],
    secondaryTreeId: 'SORCERY',
    secondaryMinors: ['manaflow_band', 'transcendence'],
    statShards: ['adaptive_force', 'adaptive_force', 'magic_resist'],
  };

  const loadoutActionTarget = {
    side: 'BLUE',
    sideCn: '蓝方',
    slotIndex: 2,
    role: 'MID',
    roleCn: '中单',
    ign: 'Rookie',
    champId: 'Syndra',
    champName: '辛德拉',
    editable: true,
    reason: '',
    runeConfig: currentRuneConfig,
  };

  const basePromptText = [
    '【当前场景】BP 实时舞台（分路交换阶段）｜BO5·S9 全球总决赛 G1(IG 0:0 FPX)',
    `【版本】${stage.currentDate}·${stage.stage_name}·Patch ${riftMechanics.effectivePatch}`,
    '【蓝方】IG｜上单:TheShy(凯尔)/打野:Ning(盲僧)/中单:Rookie(辛德拉)/下路:JackeyLove(卡莎)/辅助:Baolan(洛)',
    '【红方】FPX｜上单:GimGoon(船长)/打野:Tian(奇亚娜)/中单:Doinb(泰坦)/下路:Lwx(霞)/辅助:Crisp(锤石)',
    `【峡谷四大机制与装备符文法则】${riftMechanics.promptDirectiveSummary}`,
    '【己方队伍当前符文配置（仅提供己方队伍；未提供敌方符文配置）】中单·辛德拉:主宰·电刑/巫术',
  ].join('\n');

  const schemaLines = [];
  for (const tree of actionSchema.trees) {
    const ks = tree.keystones.map((k) => k.id).join(',');
    const rowsStr = tree.minorRows.map((row, idx) => `r${idx + 1}:${row.map((r) => r.id).join(',')}`).join('|');
    schemaLines.push(`${tree.id}[${ks}]|${rowsStr}`);
  }
  const shardsStr = actionSchema.statShardRows
    .map((row, idx) => `s${idx + 1}:${row.options.map((o) => o.id).join(',')}`)
    .join('|');
  schemaLines.push(`碎片(${shardsStr})`);
  schemaLines.push(`必填且仅限字段：${actionSchema.fields.join(',')}`);

  const loadoutPromptText = [
    '【AI 配装调整协议】',
    `当前选中的己方选手：蓝方·中单 Rookie·辛德拉｜当前JSON：${JSON.stringify(currentRuneConfig)}`,
    '仅可调整该名己方选手的符文/天赋（严禁夹带召唤师技能、英雄、分路、side、slotIndex、其他己方或敌方字段）；勿声称已写入。仅当建议修改时在文末附唯一 ```miccheck-loadout JSON代码块，严格使用下方当期合法ID：',
    schemaLines.join('\n'),
  ].join('\n');

  return {
    mode: 'bp',
    hasLiveBp: true,
    currentDate: stage.currentDate,
    stageId: stage.id,
    stageName: stage.stage_name,
    effectivePatch: riftMechanics.effectivePatch,
    realms,
    riftMechanics,
    bp: {
      phase: 'SWAP',
      phaseCn: '分路交换阶段',
      loadoutActionSchema: actionSchema,
    },
    loadoutActionTarget,
    loadoutActionSchema: actionSchema,
    basePromptText,
    loadoutPromptText,
    loadoutProtocolIncluded: false,
    promptText: basePromptText,
  };
}

function resolveHostSafely(baseUrl) {
  try {
    return new URL(baseUrl).host;
  } catch {
    return 'invalid-url';
  }
}

export async function runLiveVerification({
  env = process.env,
  argv = process.argv.slice(2),
  fetchImpl = globalThis.fetch,
} = {}) {
  const requireConfig = argv.includes('--require');
  const missingVars = REQUIRED_ENV_VARS.filter((name) => !String(env[name] || '').trim());
  if (missingVars.length) {
    console.log(formatUsage(missingVars));
    return { skipped: true, exitCode: requireConfig ? 1 : 0 };
  }

  const baseUrl = String(env.MICCHECK_LIVE_BASE_URL).trim();
  const apiKey = String(env.MICCHECK_LIVE_API_KEY).trim();
  const model = String(env.MICCHECK_LIVE_MODEL).trim();
  const endpointHost = resolveHostSafely(baseUrl);

  const stage = loadS9Stage();
  const snapshot = buildLiveS9SwapSnapshot(stage);
  const tacticalApiConfig = { baseUrl, apiKey, model };

  const cases = [];

  // 用例 1：常规 BP 提问（不应触发符文协议，不应泄漏 miccheck-loadout）
  {
    const startedAt = Date.now();
    try {
      const reply = await requestTacticalReply({
        channel: 'TACTICAL_CUSTOM',
        tacticalApiConfig,
        contextSnapshot: snapshot,
        includeContext: true,
        messages: [
          { role: 'user', text: '双方阵容已锁定，结合 S9 版本请简明给出中期小龙团的 3 点运营建议。' },
        ],
        fetchImpl,
      });
      const durationMs = Date.now() - startedAt;
      const noLeak = !reply.text.includes('miccheck-loadout');
      const passed = reply.loadoutProtocolIncluded === false
        && reply.responseFormatMode === 'plain'
        && noLeak
        && reply.text.length > 0;
      cases.push({
        name: 'regular_bp_question',
        passed,
        durationMs,
        responseFormatMode: reply.responseFormatMode,
        loadoutProtocolIncluded: reply.loadoutProtocolIncluded,
        protocolLeakFree: noLeak,
        promptChars: reply.promptChars,
        replyChars: reply.text.length,
        usage: reply.usage || null,
      });
    } catch (err) {
      cases.push({
        name: 'regular_bp_question',
        passed: false,
        durationMs: Date.now() - startedAt,
        error: String(err?.message || err).slice(0, 200),
      });
    }
  }

  // 用例 2：S9 整备台符文调整提问（实测 structured / fallback_text 与 validateRuneProposal 严格校验）
  {
    const startedAt = Date.now();
    try {
      const reply = await requestTacticalReply({
        channel: 'TACTICAL_CUSTOM',
        tacticalApiConfig,
        contextSnapshot: snapshot,
        includeContext: true,
        messages: [
          { role: 'user', text: '请帮我把当前中单选手 Rookie 辛德拉的 S9 符文调整为更偏向对线压制与中后期团战输出的合法方案，请给出具体配装提案并简述理由。' },
        ],
        fetchImpl,
      });
      const durationMs = Date.now() - startedAt;
      const proposal = reply.loadoutProposal || null;
      const validation = proposal ? validateRuneProposal(stage, proposal) : { ok: false, error: reply.loadoutProposalError || '模型未返回配装提案对象。' };
      const passed = reply.loadoutProtocolIncluded === true
        && (reply.responseFormatMode === 'structured' || reply.responseFormatMode === 'fallback_text')
        && Boolean(proposal)
        && validation.ok === true;
      cases.push({
        name: 's9_loadout_adjustment',
        passed,
        durationMs,
        responseFormatMode: reply.responseFormatMode,
        loadoutProtocolIncluded: reply.loadoutProtocolIncluded,
        promptChars: reply.promptChars,
        replyChars: reply.text.length,
        usage: reply.usage || null,
        proposalFound: Boolean(proposal),
        proposalValid: validation.ok,
        proposalError: validation.ok ? '' : validation.error,
      });
    } catch (err) {
      cases.push({
        name: 's9_loadout_adjustment',
        passed: false,
        durationMs: Date.now() - startedAt,
        error: String(err?.message || err).slice(0, 200),
      });
    }
  }

  const allPassed = cases.every((c) => c.passed);
  const summary = {
    endpointHost,
    model,
    season: stage.season,
    patch: snapshot.effectivePatch,
    allPassed,
    cases,
  };
  console.log(JSON.stringify(summary, null, 2));
  return { skipped: false, exitCode: allPassed ? 0 : 1, summary };
}

const isDirectEntry = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectEntry) {
  runLiveVerification()
    .then((result) => {
      process.exitCode = result.exitCode;
    })
    .catch((err) => {
      console.error(`[verify:live] 执行异常：${String(err?.message || err).slice(0, 200)}`);
      process.exitCode = 1;
    });
}
