import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createPreviewServer } from '../dev_server.mjs';

const prefix = '/__miccheck/bridge';
const token = '123456789012345678901234567890abcdefabcdefabcdefabcdefabcdef1234';
const auth = { Authorization: `Bearer ${token}` };
const previewOrigin = (port, host = '127.0.0.1') => `http://${host}:${port}`;
const move = {
  kind: 'move',
  turn: { label: '蓝方一二楼', side: 'BLUE', type: 'PICK', count: 2 },
  legalIds: ['Ashe', 'MonkeyKing', 'JarvanIV'],
  context: { stage: 'S7_WORLDS', gameplay: { history: [] } },
};
const replyFor = (id, championIds = ['Ashe', 'MonkeyKing']) => ({ id, championIds, coachReasoning: '保住下路线权' });

async function setup(t, options = {}) {
  const tempRoot = path.resolve(os.tmpdir());
  const dir = await fs.mkdtemp(path.join(tempRoot, 'miccheck-session-test-'));
  assert.equal(path.dirname(path.resolve(dir)), tempRoot);
  assert.ok(path.basename(dir).startsWith('miccheck-session-test-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const tokenFile = path.join(dir, 'token.txt');
  if (options.enabled !== false) await fs.writeFile(tokenFile, `${options.token ?? token}\r\n`, 'utf8');
  if (options.prepare) await options.prepare(dir, tokenFile);
  const server = createPreviewServer({
    root: options.fixtureAssets ? dir : undefined,
    tokenFile: options.publicToken ? path.join(dir, 'data', 'worldbook_presets.json') : tokenFile,
    bridgeOptions: options.bridgeOptions,
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  }));
  const { port, address } = server.address();
  assert.equal(address, '127.0.0.1');
  assert.ok(port > 0 && port !== 8787);
  return port;
}

function open(port, route, { method = 'GET', headers = {}, body, chunks } = {}) {
  let request;
  const result = new Promise((resolve, reject) => {
    request = http.request({ host: '127.0.0.1', port, method, path: route, headers, agent: false }, (res) => {
      res.setEncoding('utf8');
      let text = '';
      res.on('data', (chunk) => { text += chunk; });
      res.once('error', reject);
      res.once('end', () => {
        let data;
        try { data = JSON.parse(text); } catch { /* Static resources and empty 204s aren't JSON. */ }
        resolve({ status: res.statusCode, headers: res.headers, text, data });
      });
    });
    request.once('error', reject);
    if (chunks) {
      for (const chunk of chunks) request.write(chunk);
    }
    request.end(body);
  });
  return { request, result };
}

const request = (...args) => open(...args).result;
const status = (port, headers) => request(port, `${prefix}/status`, { headers });
const next = (port, wait = 0, headers = auth) => request(port, `${prefix}/agent/next?wait=${wait}`, { headers });
const browserHeaders = (port, host) => ({ Origin: previewOrigin(port, host), 'Content-Type': 'application/json', 'X-MicCheck-Bridge': '1' });
const submit = (port, turn = move, headers = browserHeaders(port)) => open(port, `${prefix}/turn`, {
  method: 'POST', headers, body: JSON.stringify(turn),
});
const answer = (port, body, headers = auth) => request(port, `${prefix}/agent/reply`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
});

function checkError(response, code) {
  assert.equal(response.status, code);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.equal(response.headers['access-control-allow-origin'], undefined);
  assert.ok(typeof response.data?.error === 'string' && response.data.error.length > 0);
  assert.ok(!response.text.includes(token));
}

async function untilNoTurn(port) {
  for (let i = 0; i < 20; i++) {
    if ((await next(port)).status === 204) return;
    await delay(10);
  }
  assert.fail('Canceled task remained in the queue');
}

test('missing or invalid credentials leave the bridge off, but the preview stays available', async (t) => {
  const off = await setup(t, { enabled: false });
  const invalid = await setup(t, { token: 'invalid token with spaces' });
  for (const port of [off, invalid]) {
    const enabled = await status(port);
    assert.deepEqual(enabled.data, { enabled: false });
    assert.equal(enabled.headers['cache-control'], 'no-store');
    checkError(await next(port), 404);
    checkError(await submit(port).result, 404);
    const preview = await request(port, '/preview.html');
    assert.equal(preview.status, 200);
    assert.match(preview.text, /MicCheck|传奇永不灭/);
  }
});

test('a browser can submit at the real loopback origin and retry an agent peek until answered', async (t) => {
  const port = await setup(t);
  const enabled = await status(port);
  assert.deepEqual(enabled.data, { enabled: true });
  assert.equal(enabled.headers['cache-control'], 'no-store');
  assert.ok(!enabled.text.includes(token));
  assert.equal((await next(port)).status, 204);
  const agentLongPoll = next(port, 1);
  const browser = submit(port, move, { Host: `localhost:${port}`, ...browserHeaders(port, 'localhost') });
  const offered = await agentLongPoll;
  assert.equal(offered.status, 200);
  assert.equal(offered.headers['cache-control'], 'no-store');
  const { id, ...payload } = offered.data;
  assert.match(id, /^[\da-f-]{36}$/);
  assert.deepEqual(payload, move);
  assert.equal((await next(port)).data.id, id);
  const response = replyFor(id);
  assert.deepEqual((await answer(port, response)).data, { ok: true });
  const finished = await browser.result;
  assert.equal(finished.status, 200);
  assert.equal(finished.headers['cache-control'], 'no-store');
  assert.deepEqual(finished.data, { championIds: response.championIds, coachReasoning: response.coachReasoning });
  checkError(await answer(port, response), 404);
  assert.equal((await next(port)).status, 204);
});

test('same-origin, Host, request marker, content type and exact bearer are enforced', async (t) => {
  const port = await setup(t);
  const headers = browserHeaders(port);
  for (const changed of [
    { Origin: 'https://example.invalid' },
    { Origin: `http://localhost:${port}` },
    { Origin: `http://127.0.0.1:${port + 1}` },
    { Origin: [headers.Origin, headers.Origin] },
    { Origin: 'null' },
    { Host: `example.invalid:${port}` },
    { 'X-MicCheck-Bridge': '0' },
    { 'X-MicCheck-Bridge': ['1', '1'] },
  ]) checkError(await submit(port, move, { ...headers, ...changed }).result, 403);
  const { Origin, ...missingOrigin } = headers;
  checkError(await submit(port, move, missingOrigin).result, 403);
  const { ['X-MicCheck-Bridge']: marker, ...missingMarker } = headers;
  checkError(await submit(port, move, missingMarker).result, 403);
  checkError(await submit(port, move, { ...headers, 'Content-Type': 'text/plain' }).result, 415);
  for (const credentials of [{}, { Authorization: 'Bearer wrong' }, { Authorization: `bearer ${token}` }, { Authorization: `Bearer  ${token}` }]) {
    checkError(await next(port, 0, credentials), 401);
    checkError(await answer(port, { id: 'fake' }, credentials), 401);
  }
  checkError(await next(port, 0, { ...auth, Origin: 'https://example.invalid' }), 403);
  checkError(await status(port, { Host: 'example.invalid' }), 403);
  checkError(await request(port, `${prefix}/turn`, { method: 'OPTIONS', headers: { Origin: 'https://example.invalid' } }), 405);
  assert.equal((await next(port)).status, 204);
});

test('validates submitted IDs, descriptor shape, context depth, request size and polling limits', async (t) => {
  const port = await setup(t);
  const badTurns = [
    { ...move, legalIds: ['Ashe_', 'MonkeyKing'] },
    { ...move, legalIds: ['Ashe\n', 'MonkeyKing'] },
    { ...move, legalIds: ['Ashe', 'Ashe'] },
    { ...move, legalIds: ['Ashe'] },
    { ...move, turn: { ...move.turn, side: 'blue' } },
    { ...move, turn: { ...move.turn, count: 3 } },
    { ...move, context: [] },
    { ...move, context: { large: Array.from({ length: 5000 }, () => 0) } },
    { ...move, context: Array.from({ length: 30 }).reduce((result) => ({ nested: result }), {}) },
    { ...move, kind: 'swap', turn: { label: '分路', side: 'RED', type: 'SWAP', count: 5 } },
    { ...move, kind: 'move', turn: { ...move.turn, type: 'SWAP' } },
  ];
  for (const body of badTurns) checkError(await submit(port, body).result, 400);
  const oversize = JSON.stringify({ ...move, context: { tooLong: 'x'.repeat(49 * 1024) } });
  checkError(await request(port, `${prefix}/turn`, {
    method: 'POST', headers: { ...browserHeaders(port), 'Content-Length': Buffer.byteLength(oversize) }, body: oversize,
  }), 413);
  checkError(await request(port, `${prefix}/turn`, {
    method: 'POST', headers: browserHeaders(port), chunks: [oversize.slice(0, 1200), oversize.slice(1200)],
  }), 413);
  checkError(await request(port, `${prefix}/turn`, {
    method: 'POST', headers: browserHeaders(port), body: '{malformed',
  }), 400);
  for (const wait of [26, -1, '1.2', '1&wait=0', '']) checkError(await next(port, wait), 400);
});

test('rejecting bad replies does not consume the turn, and SWAP array ordering is preserved', async (t) => {
  const port = await setup(t);
  const swap = {
    kind: 'swap', turn: { label: '最后 20 秒交换', side: 'RED', type: 'SWAP', count: 5 },
    legalIds: ['Ashe', 'JarvanIV', 'Galio', 'Camille', 'Braum'], context: {},
  };
  const browser = submit(port, swap);
  const { data: { id } } = await next(port, 1);
  for (const ids of [
    ['Ashe'], ['Ashe', 'JarvanIV', 'Galio', 'Camille', 'Camille'],
    ['Ashe', 'JarvanIV', 'Galio', 'Camille', 'Wrong'],
    ['ashe', 'JarvanIV', 'Galio', 'Camille', 'Braum'],
  ]) checkError(await answer(port, replyFor(id, ids)), 400);
  checkError(await answer(port, { ...replyFor(id, swap.legalIds), coachReasoning: 'x'.repeat(2001) }), 400);
  assert.equal((await next(port)).data.id, id);
  const chosen = ['Camille', 'JarvanIV', 'Galio', 'Ashe', 'Braum'];
  const [one, two] = await Promise.all([answer(port, replyFor(id, chosen)), answer(port, replyFor(id, chosen))]);
  assert.deepEqual([one.status, two.status].sort(), [200, 404]);
  assert.deepEqual((await browser.result).data, { championIds: chosen, coachReasoning: '保住下路线权' });
});

test('canceling a browser request releases the pending turn and capacity', async (t) => {
  const port = await setup(t, { bridgeOptions: { maxTasks: 1 } });
  const browser = submit(port);
  const ignored = browser.result.catch((error) => error);
  const { data: { id } } = await next(port, 1);
  checkError(await submit(port).result, 429);
  browser.request.destroy();
  assert.ok(await ignored instanceof Error);
  await untilNoTurn(port);
  checkError(await answer(port, replyFor(id)), 404);
  const later = submit(port, { ...move, turn: { ...move.turn, count: 1 } });
  const newOffer = await next(port, 1);
  assert.notEqual(newOffer.data.id, id);
  assert.equal((await answer(port, replyFor(newOffer.data.id, ['Ashe']))).status, 200);
  assert.deepEqual((await later.result).data.championIds, ['Ashe']);
});

test('turns time out with JSON; an empty long poll finishes with 204', async (t) => {
  const port = await setup(t, { bridgeOptions: { turnTimeoutMs: 150 } });
  const browser = submit(port);
  const { data: { id } } = await next(port, 1);
  checkError(await browser.result, 504);
  checkError(await answer(port, replyFor(id)), 404);
  const empty = await next(port, 1);
  assert.equal(empty.status, 204);
  assert.equal(empty.text, '');
  assert.equal(empty.headers['cache-control'], 'no-store');
});

test('agent long-poll waiters are bounded, and a disconnected waiter releases capacity', async (t) => {
  const port = await setup(t, { bridgeOptions: { maxWaiters: 1 } });
  function watch() {
    const pending = open(port, `${prefix}/agent/next?wait=2`, { headers: auth });
    pending.observed = pending.result.then((response) => ({ pending, response }), (error) => ({ pending, error }));
    return pending;
  }
  const left = watch();
  const right = watch();
  const overflow = await Promise.race([left.observed, right.observed]);
  checkError(overflow.response, 429);
  const waiting = overflow.pending === left ? right : left;
  waiting.request.destroy();
  assert.ok((await waiting.observed).error instanceof Error);

  // Start another waiter after letting the TCP close reach the preview process.
  await delay(20);
  const replacement = watch();
  const browser = submit(port);
  const offered = await replacement.observed;
  assert.equal(offered.response.status, 200);
  assert.equal((await answer(port, replyFor(offered.response.data.id))).status, 200);
  assert.equal((await browser.result).status, 200);
});

test('static routing permits only app assets and never serves bridge token files', async (t) => {
  const port = await setup(t, {
    fixtureAssets: true, publicToken: true,
    async prepare(dir, tokenFile) {
      await fs.mkdir(path.join(dir, 'data'));
      await fs.mkdir(path.join(dir, 'ui'));
      await fs.writeFile(path.join(dir, 'preview.html'), '<!doctype html><title>preview</title>');
      const secret = path.join(dir, 'data', 'worldbook_presets.json');
      await fs.writeFile(secret, token);
      await fs.writeFile(path.join(dir, 'data', 'unused.json'), token);
      await fs.writeFile(path.join(dir, '.env'), token);
      await fs.link(secret, path.join(dir, 'data', 'champions.json'));
    },
  });
  assert.deepEqual((await status(port)).data, { enabled: true });
  const safe = await request(port, '/?cache=bust');
  assert.equal(safe.status, 200);
  assert.equal(safe.headers['cache-control'], 'no-store');
  assert.match(safe.headers['content-type'], /text\/html/);
  const head = await request(port, '/preview.html', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.text, '');
  for (const route of [
    '/data/worldbook_presets.json', '/data/champions.json', '/.env', '/data/unused.json', '/token.txt', '/session_bridge.mjs',
    '/dev_server.mjs', '/tests/session_bridge.test.mjs', '/data/../token.txt', '/data/%2e%2e/token.txt', '/data/%2etxt',
    '/%E0%A4%A', '/data/..\\token.txt',
  ]) checkError(await request(port, route), 404);
});
