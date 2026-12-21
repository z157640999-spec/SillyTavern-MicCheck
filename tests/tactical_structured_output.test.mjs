import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { AppShell } from '../ui/app_shell.js';
import { commitTurnAction } from '../engine/bp_board_state.js';
import {
  S9_STAT_SHARD_ROWS,
  getRuneProposalRequirements,
  validateRuneProposal,
} from '../engine/loadout_rules.js';
import {
  buildLoadoutActionSchema,
  buildLoadoutResponseFormat,
  buildTacticalContextSnapshot,
  parseStructuredLoadoutReply,
  requestTacticalReply,
} from '../engine/tactical_board_client.js';

const source = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const json = (name) => JSON.parse(source(`data/${name}.json`));

const baseOptions = {
  championsDict: json('champions'),
  timelineStages: json('timeline_meta'),
  worldbookPresets: json('worldbook_presets'),
  calendarData: json('calendar_config'),
  lplSchedule: json('lpl_schedule'),
};

class MiniNode extends EventTarget {
  constructor(tag = 'div') {
    super();
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.style = {};
    this.dataset = {};
    this.attributes = new Map();
    this.classes = new Set();
    this.classList = {
      add: (...xs) => xs.forEach((x) => this.classes.add(x)),
      remove: (...xs) => xs.forEach((x) => this.classes.delete(x)),
      contains: (x) => this.classes.has(x),
    };
    this.innerHTML = '';
    this.value = '';
    this.selectors = new Map();
    this.selectorAll = new Map();
  }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.get(k) ?? null; }
  append(...nodes) {
    for (const node of nodes) {
      if (node.parentNode) node.parentNode.children = node.parentNode.children.filter((c) => c !== node);
      node.parentNode = this;
      this.children.push(node);
    }
  }
  appendChild(node) { this.append(node); return node; }
  remove() {
    if (this.parentNode) {
      this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
      this.parentNode = null;
    }
  }
  querySelector(sel) { return this.selectors.get(sel) ?? null; }
  querySelectorAll(sel) { return this.selectorAll.get(sel) ?? []; }
  getBoundingClientRect() { return { width: 120, height: 40, left: 0, top: 0 }; }
  closest() { return null; }
}

function createDomEnv(t) {
  const body = new MiniNode('body');
  const doc = Object.assign(new EventTarget(), {
    body,
    documentElement: { clientWidth: 1280, clientHeight: 720 },
    fullscreenElement: null,
    createElement: (tag) => new MiniNode(tag),
    getElementById: () => null,
  });
  const win = Object.assign(new EventTarget(), { innerWidth: 1280, innerHeight: 720 });
  const oldDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const oldWin = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map();
  Object.defineProperty(globalThis, 'document', { configurable: true, writable: true, value: doc });
  Object.defineProperty(globalThis, 'window', { configurable: true, writable: true, value: win });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
  });
  t.after(() => {
    if (oldDoc) Object.defineProperty(globalThis, 'document', oldDoc);
    else delete globalThis.document;
    if (oldWin) Object.defineProperty(globalThis, 'window', oldWin);
    else delete globalThis.window;
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else delete globalThis.localStorage;
  });
  return { body };
}

function completeTestDraft(board) {
  const poolIds = board.stagePool.available.map((champ) => champ.id);
  let cursor = 0;
  while (board.phase === 'DRAFTING') {
    const turn = board.turns[board.turnCursor];
    const picks = [];
    while (picks.length < turn.slots.length) {
      const id = poolIds[cursor++];
      if (!board.usedChampionIds.has(id)) picks.push(id);
    }
    commitTurnAction(board, { championIds: picks });
  }
  return board;
}

function setupSwapApp(t, { date = '2019-10-20' } = {}) {
  const { body } = createDomEnv(t);
  const app = new AppShell({ ...baseOptions, mountRoot: body });
  t.after(() => app.unmount());
  app.config.soundEnabled = false;
  app.config.controllers = { BLUE: 'HUMAN', RED: 'HUMAN' };
  app.config.userSide = 'BLUE';
  app.setDate(date);
  app.pure.overlayEl = new MiniNode('div');
  app.pure.start(app.config, app.stage);
  completeTestDraft(app.pure.board);
  app.pure.prepSide = 'BLUE';
  app.pure.prepSlotIdx = 2;
  app.pure.render();
  return { app, body };
}

function buildValidPatchForStage(stage) {
  const { schema, reforged } = getRuneProposalRequirements(stage);
  const primary = schema.trees.find((tree) => tree.id === 'SORCERY') || schema.trees[0];
  const secondary = schema.trees.find((tree) => tree.id !== primary.id) || schema.trees[1];
  const patch = {
    primaryTreeId: primary.id,
    keystoneId: primary.keystones[primary.keystones.length > 1 ? 1 : 0].id,
    secondaryTreeId: secondary.id,
  };
  if (reforged) {
    patch.primaryMinors = primary.minorRows.map((row) => row[row.length > 1 ? 1 : 0].id);
    patch.secondaryMinors = secondary.minorRows.slice(0, 2).map((row) => row[0].id);
    if (schema.hasStatShards) {
      patch.statShards = S9_STAT_SHARD_ROWS.map((row) => row.options[1]?.id || row.options[0].id);
    }
  } else {
    patch.runePageId = schema.runePages[1]?.id || schema.runePages[0].id;
  }
  return patch;
}

test('buildLoadoutResponseFormat 对 S6/S7/S8/S9 生成严格合法 JSON Schema 且绝不含禁止字段', () => {
  const cases = [
    {
      label: 'S6',
      stage: { id: 'S6_WORLDS', season: 'S6', patch: '6.18', currentDate: '2016-10-15' },
      expectedFields: ['primaryTreeId', 'keystoneId', 'secondaryTreeId', 'runePageId'],
    },
    {
      label: 'S7',
      stage: { id: 'S7_WORLDS', season: 'S7', patch: '7.18', currentDate: '2017-10-08' },
      expectedFields: ['primaryTreeId', 'keystoneId', 'secondaryTreeId', 'runePageId'],
    },
    {
      label: 'S8',
      stage: { id: 'S8_WORLDS', season: 'S8', patch: '8.19', currentDate: '2018-10-20' },
      expectedFields: ['primaryTreeId', 'keystoneId', 'secondaryTreeId', 'primaryMinors', 'secondaryMinors'],
    },
    {
      label: 'S9',
      stage: { id: 'S9_WORLDS', season: 'S9', patch: '9.19', currentDate: '2019-10-20' },
      expectedFields: ['primaryTreeId', 'keystoneId', 'secondaryTreeId', 'primaryMinors', 'secondaryMinors', 'statShards'],
    },
  ];

  const forbidden = ['spells', 'summonerSpells', 'champId', 'championId', 'role', 'side', 'slotIndex'];

  for (const c of cases) {
    const req = getRuneProposalRequirements(c.stage);
    const actionSchema = buildLoadoutActionSchema(req);
    // 故意混入禁止字段，验证白名单过滤
    const poisonedSchema = { ...actionSchema, fields: [...actionSchema.fields, ...forbidden] };
    const rf = buildLoadoutResponseFormat(poisonedSchema);

    assert.ok(rf, `${c.label} 应生成有效 response_format`);
    assert.equal(rf.type, 'json_schema');
    assert.equal(rf.json_schema.name, 'miccheck_loadout_reply');
    assert.equal(rf.json_schema.strict, true);

    const root = rf.json_schema.schema;
    assert.equal(root.type, 'object');
    assert.equal(root.additionalProperties, false);
    assert.deepEqual(root.required, ['replyText', 'loadoutProposal']);
    assert.equal(root.properties.replyText.type, 'string');

    const anyOf = root.properties.loadoutProposal.anyOf;
    assert.equal(anyOf.length, 2);
    assert.deepEqual(anyOf[1], { type: 'null' });

    const proposalObj = anyOf[0];
    assert.equal(proposalObj.type, 'object');
    assert.equal(proposalObj.additionalProperties, false);
    assert.deepEqual(proposalObj.required, c.expectedFields);
    assert.deepEqual(Object.keys(proposalObj.properties), c.expectedFields);

    for (const badField of forbidden) {
      assert.equal(Object.hasOwn(proposalObj.properties, badField), false, `${c.label} 绝不得包含禁止字段 ${badField}`);
    }

    assert.ok(Array.isArray(proposalObj.properties.primaryTreeId.enum) && proposalObj.properties.primaryTreeId.enum.length >= 3);
    assert.ok(Array.isArray(proposalObj.properties.keystoneId.enum) && proposalObj.properties.keystoneId.enum.length >= 9);

    if (c.expectedFields.includes('primaryMinors')) {
      assert.equal(proposalObj.properties.primaryMinors.minItems, 3);
      assert.equal(proposalObj.properties.primaryMinors.maxItems, 3);
      assert.equal(proposalObj.properties.secondaryMinors.minItems, 2);
      assert.equal(proposalObj.properties.secondaryMinors.maxItems, 2);
    }
    if (c.expectedFields.includes('statShards')) {
      assert.equal(proposalObj.properties.statShards.minItems, 3);
      assert.equal(proposalObj.properties.statShards.maxItems, 3);
      assert.ok(proposalObj.properties.statShards.items.enum.includes('adaptive_off'));
    }
    if (c.expectedFields.includes('runePageId')) {
      assert.ok(Array.isArray(proposalObj.properties.runePageId.enum) && proposalObj.properties.runePageId.enum.length > 0);
    }
  }

  assert.equal(buildLoadoutResponseFormat(null), null);
  assert.equal(buildLoadoutResponseFormat({ fields: [] }), null);
});

test('parseStructuredLoadoutReply 正确解析结构化 JSON、null 提案、代码块回退与纯文本', () => {
  const samplePatch = {
    primaryTreeId: 'PRECISION',
    keystoneId: 'conqueror',
    primaryMinors: ['triumph', 'legend_alacrity', 'coup_de_grace'],
    secondaryTreeId: 'SORCERY',
    secondaryMinors: ['manaflow_band', 'transcendence'],
    statShards: ['adaptive_force', 'adaptive_force', 'armor'],
  };

  // 1. 合法 { replyText, loadoutProposal: { ... } }
  const structuredRes = parseStructuredLoadoutReply(JSON.stringify({
    replyText: '建议改用征服者强化中期团战持续输出。',
    loadoutProposal: samplePatch,
  }));
  assert.equal(structuredRes.structured, true);
  assert.equal(structuredRes.found, true);
  assert.equal(structuredRes.text, '建议改用征服者强化中期团战持续输出。');
  assert.deepEqual(structuredRes.patch, samplePatch);
  assert.deepEqual(structuredRes.loadoutProposal, samplePatch);
  assert.equal(structuredRes.error, '');

  // 2. 合法 { replyText, loadoutProposal: null }
  const nullRes = parseStructuredLoadoutReply(JSON.stringify({
    replyText: '当前符文已是最优配置，无需调整。',
    loadoutProposal: null,
  }));
  assert.equal(nullRes.structured, true);
  assert.equal(nullRes.found, false);
  assert.equal(nullRes.text, '当前符文已是最优配置，无需调整。');
  assert.equal(nullRes.patch, null);
  assert.equal(nullRes.loadoutProposal, null);
  assert.equal(nullRes.error, '');

  // 3. 被 ```json 围栏包裹的结构化 JSON
  const fencedJsonRes = parseStructuredLoadoutReply(
    `\`\`\`json\n${JSON.stringify({ replyText: '已调整副系。', loadoutProposal: samplePatch })}\n\`\`\``,
  );
  assert.equal(fencedJsonRes.structured, true);
  assert.equal(fencedJsonRes.found, true);
  assert.deepEqual(fencedJsonRes.patch, samplePatch);

  // 4. 回退解析 ```miccheck-loadout 代码块
  const fallbackRes = parseStructuredLoadoutReply(
    `建议改用征服者。\n\n\`\`\`miccheck-loadout\n${JSON.stringify(samplePatch)}\n\`\`\``,
  );
  assert.equal(fallbackRes.structured, false);
  assert.equal(fallbackRes.found, true);
  assert.equal(fallbackRes.text, '建议改用征服者。');
  assert.deepEqual(fallbackRes.patch, samplePatch);
  assert.equal(fallbackRes.error, '');

  // 5. 普通纯文本
  const plainRes = parseStructuredLoadoutReply('前期控好河道视野即可。');
  assert.equal(plainRes.structured, false);
  assert.equal(plainRes.found, false);
  assert.equal(plainRes.text, '前期控好河道视野即可。');
  assert.equal(plainRes.patch, null);
  assert.equal(plainRes.error, '');

  // 6. 非法非对象 loadoutProposal
  const badPropRes = parseStructuredLoadoutReply(JSON.stringify({
    replyText: '异常提案',
    loadoutProposal: ['invalid'],
  }));
  assert.equal(badPropRes.structured, true);
  assert.equal(badPropRes.found, true);
  assert.equal(badPropRes.patch, null);
  assert.match(badPropRes.error, /JSON 对象/);
});

test('requestTacticalReply：普通 BP 不发 response_format，符文提问优先结构化，400/422 不支持时自动回退', async (t) => {
  const { app } = setupSwapApp(t, { date: '2019-10-20' });
  const stage = app.pure.board.stagePool.stage;
  const snap = buildTacticalContextSnapshot(app);
  const validPatch = buildValidPatchForStage(stage);
  assert.equal(validateRuneProposal(stage, validPatch).ok, true);

  const apiChannels = {
    A: { baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test-token', model: 'gpt-4o-mini' },
  };

  // 1. 普通 BP 提问：不发送 response_format，responseFormatMode === 'plain'
  const normalBodies = [];
  const normalReply = await requestTacticalReply({
    channel: 'OPENAI_A',
    apiChannels,
    contextSnapshot: snap,
    includeContext: true,
    messages: [{ role: 'user', text: '双方阵容谁强？中期小龙团怎么打？' }],
    fetchImpl: async (_url, init) => {
      normalBodies.push(JSON.parse(init.body));
      return {
        ok: true,
        status: 200,
        json: async () => ({ choices: [{ message: { content: '蓝方中期团战更强。' } }] }),
      };
    },
  });
  assert.equal(normalBodies.length, 1);
  assert.equal(Object.hasOwn(normalBodies[0], 'response_format'), false);
  assert.equal(normalReply.loadoutProtocolIncluded, false);
  assert.equal(normalReply.responseFormatMode, 'plain');
  assert.equal(normalReply.text, '蓝方中期团战更强。');

  // 2. 符文提问：自动附带 response_format，成功时返回 responseFormatMode === 'structured' 与合法 loadoutProposal
  const structuredBodies = [];
  const structuredReply = await requestTacticalReply({
    channel: 'OPENAI_A',
    apiChannels,
    contextSnapshot: snap,
    includeContext: true,
    messages: [{ role: 'user', text: '帮我调一下当前中单的符文和属性碎片' }],
    fetchImpl: async (_url, init) => {
      structuredBodies.push(JSON.parse(init.body));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                replyText: '已切换为巫术主系并调整属性碎片。',
                loadoutProposal: validPatch,
              }),
            },
          }],
        }),
      };
    },
  });
  assert.equal(structuredBodies.length, 1);
  assert.equal(structuredBodies[0].response_format?.type, 'json_schema');
  assert.equal(structuredBodies[0].response_format?.json_schema?.strict, true);
  assert.equal(structuredReply.loadoutProtocolIncluded, true);
  assert.equal(structuredReply.responseFormatMode, 'structured');
  assert.equal(structuredReply.text, '已切换为巫术主系并调整属性碎片。');
  assert.deepEqual(structuredReply.loadoutProposal, validPatch);
  assert.equal(validateRuneProposal(stage, structuredReply.loadoutProposal).ok, true);

  // 3. 端点返回 HTTP 400（不支持 json_schema）时，自动无感重试一次去掉 response_format 的请求并解析代码块
  const fallbackBodies = [];
  const fallbackReply = await requestTacticalReply({
    channel: 'OPENAI_A',
    apiChannels,
    contextSnapshot: snap,
    includeContext: true,
    messages: [{ role: 'user', text: '帮我改一套中单符文' }],
    fetchImpl: async (_url, init) => {
      fallbackBodies.push(JSON.parse(init.body));
      if (fallbackBodies.length === 1) {
        return {
          ok: false,
          status: 400,
          text: async () => '{"error":{"message":"response_format json_schema is not supported by this model"}}',
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{
            message: {
              content: `已回退文本模式给出配装建议。\n\n\`\`\`miccheck-loadout\n${JSON.stringify(validPatch)}\n\`\`\``,
            },
          }],
        }),
      };
    },
  });
  assert.equal(fallbackBodies.length, 2);
  assert.ok(fallbackBodies[0].response_format, '首次请求应携带 response_format');
  assert.equal(Object.hasOwn(fallbackBodies[1], 'response_format'), false, '回退重试不得携带 response_format');
  assert.equal(fallbackReply.loadoutProtocolIncluded, true);
  assert.equal(fallbackReply.responseFormatMode, 'fallback_text');
  assert.equal(fallbackReply.text, '已回退文本模式给出配装建议。');
  assert.deepEqual(fallbackReply.loadoutProposal, validPatch);
  assert.equal(validateRuneProposal(stage, fallbackReply.loadoutProposal).ok, true);

  // 4. TacticalBoard 端到端消费结构化回复：展示确认卡片并经严格校验应用
  app.tacticalBoard.requestReply = async () => structuredReply;
  app.tacticalBoard.mode = 'bp';
  app.tacticalBoard.includeContext = true;
  const uiMsg = await app.tacticalBoard.sendMessage('帮我调整中单符文');
  assert.ok(uiMsg?.loadoutProposal);
  assert.deepEqual(uiMsg.loadoutProposal.patch, validPatch);
  assert.equal(uiMsg.loadoutProposal.error, '');
  assert.equal(await app.tacticalBoard.applyLoadoutProposal(uiMsg.id), true);
  assert.equal(app.pure.board.slots.BLUE[2].loadout.primaryTreeId, validPatch.primaryTreeId);

  // 5. 非 response_format 类错误（如 401）不得无意义重试
  let authAttempts = 0;
  await assert.rejects(
    requestTacticalReply({
      channel: 'OPENAI_A',
      apiChannels,
      contextSnapshot: snap,
      includeContext: true,
      messages: [{ role: 'user', text: '帮我改一套符文' }],
      fetchImpl: async () => {
        authAttempts += 1;
        return { ok: false, status: 401, text: async () => 'Invalid API key' };
      },
    }),
    /HTTP 401/,
  );
  assert.equal(authAttempts, 1);
});

test('scripts/verify_live_model.mjs 未设置环境变量时安全提示、正常退出且零 API Key 泄漏', () => {
  const scriptPath = fileURLToPath(new URL('../scripts/verify_live_model.mjs', import.meta.url));
  const cleanEnv = { ...process.env };
  delete cleanEnv.MICCHECK_LIVE_BASE_URL;
  delete cleanEnv.MICCHECK_LIVE_API_KEY;
  delete cleanEnv.MICCHECK_LIVE_MODEL;

  const stdout = execFileSync(process.execPath, [scriptPath], {
    env: cleanEnv,
    encoding: 'utf8',
  });
  assert.match(stdout, /MICCHECK_LIVE_BASE_URL/);
  assert.match(stdout, /MICCHECK_LIVE_API_KEY/);
  assert.match(stdout, /MICCHECK_LIVE_MODEL/);
  assert.match(stdout, /已安全跳过/);

  // 仅传入 API Key（缺少其他变量）时，输出绝不能包含实际 Key 值
  const fakeSecret = 'sk-super-secret-never-print-1234567890';
  const partialStdout = execFileSync(process.execPath, [scriptPath], {
    env: { ...cleanEnv, MICCHECK_LIVE_API_KEY: fakeSecret },
    encoding: 'utf8',
  });
  assert.equal(partialStdout.includes(fakeSecret), false, '绝不得在输出中泄露 API Key');

  // 传入 --require 时以退出码 1 退出
  let failedWithCode1 = false;
  try {
    execFileSync(process.execPath, [scriptPath, '--require'], {
      env: cleanEnv,
      encoding: 'utf8',
      stdio: 'pipe',
    });
  } catch (err) {
    failedWithCode1 = err?.status === 1;
  }
  assert.equal(failedWithCode1, true, '--require 在缺少变量时应以退出码 1 退出');
});
