import fs from 'node:fs';
import path from 'node:path';
import { randomUUID, timingSafeEqual } from 'node:crypto';

export const BRIDGE_PREFIX = '/__miccheck/bridge';
const MAX_TOKEN_BYTES = 256;
const MAX_TURN_BYTES = 48 * 1024;
const MAX_REPLY_BYTES = 12 * 1024;
const MAX_CONTEXT_DEPTH = 16;
const MAX_CONTEXT_NODES = 4096;
const MAX_LEGAL_IDS = 200;
const MAX_WAIT_SECONDS = 25;
const CHAMPION_ID = /^[A-Za-z][A-Za-z0-9]{0,31}$/;
const TASK_ID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const utf8 = new TextDecoder('utf-8', { fatal: true });

export function readBridgeCredentials(tokenFile) {
  const credentials = { token: null, paths: [], file: null };
  if (typeof tokenFile !== 'string' || !tokenFile) return credentials;
  const configuredPath = path.resolve(tokenFile);
  credentials.paths.push(configuredPath);
  let fd;
  try {
    const canonicalPath = fs.realpathSync(configuredPath);
    credentials.paths.push(canonicalPath);
    if (!fs.statSync(canonicalPath).isFile()) return credentials;
    fd = fs.openSync(canonicalPath, 'r');
    const stat = fs.fstatSync(fd, { bigint: true });
    if (!stat.isFile()) return credentials;
    credentials.file = { ino: stat.ino, dev: stat.dev };
    if (stat.size === 0n || stat.size > BigInt(MAX_TOKEN_BYTES + 2)) return credentials;
    const buffer = Buffer.alloc(MAX_TOKEN_BYTES + 3);
    let size = 0;
    while (size < buffer.length) {
      const n = fs.readSync(fd, buffer, size, buffer.length - size, size);
      if (!n) break;
      size += n;
    }
    const token = utf8.decode(buffer.subarray(0, size)).replace(/\r?\n$/, '');
    // An optional file-ending newline is not part of the single bearer token.
    if (token.length <= MAX_TOKEN_BYTES && /^[A-Za-z0-9._~+/-]+=*$/.test(token)) credentials.token = token;
  } catch {
    // A missing, unreadable or invalid credential file never enables the bridge.
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
  return credentials;
}

export function singleHeader(req, name) {
  const values = req.headersDistinct[name];
  return values?.length === 1 ? values[0] : undefined;
}

export function sendJson(res, status, data, close = false) {
  if (res.destroyed || res.writableEnded) return false;
  const text = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'Cache-Control': 'no-store',
    ...(close ? { Connection: 'close' } : {}),
  });
  res.end(text);
  return true;
}

function sendNoTurn(res) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(204, { 'Cache-Control': 'no-store' });
  res.end();
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function readJson(req, res, limit) {
  if (singleHeader(req, 'content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    throw new HttpError(415, 'Expected application/json');
  }
  const contentLength = singleHeader(req, 'content-length');
  if (contentLength !== undefined && Number(contentLength) > limit) throw new HttpError(413, 'Request body too large');
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    const timeout = setTimeout(() => {
      req.pause();
      finish(new HttpError(408, 'Request body timed out'));
    }, 10_000);
    timeout.unref();
    const onData = (chunk) => {
      size += chunk.length;
      if (size > limit) {
        req.pause();
        finish(new HttpError(413, 'Request body too large'));
      } else {
        chunks.push(chunk);
      }
    };
    const onEnd = () => {
      let parsed;
      try {
        parsed = JSON.parse(utf8.decode(Buffer.concat(chunks, size)));
      } catch {
        finish(new HttpError(400, 'Invalid JSON body'));
        return;
      }
      finish(null, parsed);
    };
    const onClose = () => finish(new HttpError(400, 'Request disconnected'));
    const finish = (error, value) => {
      clearTimeout(timeout);
      req.off('data', onData);
      req.off('end', onEnd);
      req.off('error', onClose);
      res.off('close', onClose);
      if (error) reject(error);
      else resolve(value);
    };
    req.on('data', onData);
    req.once('end', onEnd);
    req.once('error', onClose);
    res.once('close', onClose);
    if (res.destroyed || req.destroyed) onClose();
  });
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function validContext(context) {
  if (!isRecord(context)) return false;
  let nodes = 0;
  function walk(value, depth) {
    if (++nodes > MAX_CONTEXT_NODES || depth > MAX_CONTEXT_DEPTH) return false;
    if (!value || typeof value !== 'object') return true;
    for (const child of Object.values(value)) {
      if (!walk(child, depth + 1)) return false;
    }
    return true;
  }
  return walk(context, 0);
}

function validChampionIds(ids, min, max) {
  return Array.isArray(ids) && ids.length >= min && ids.length <= max &&
    ids.every((id) => typeof id === 'string' && CHAMPION_ID.test(id)) && new Set(ids).size === ids.length;
}

function parseTurn(body) {
  if (!isRecord(body)) throw new HttpError(400, 'Expected a turn object');
  const { kind, turn, legalIds, context } = body;
  if (kind !== 'move' && kind !== 'swap') throw new HttpError(400, 'Invalid turn kind');
  if (!isRecord(turn)) throw new HttpError(400, 'Invalid turn descriptor');
  const { label, side, type, count } = turn;
  if (typeof label !== 'string' || !label.trim() || label.length > 200 || (side !== 'BLUE' && side !== 'RED')) {
    throw new HttpError(400, 'Invalid turn label or side');
  }
  if (kind === 'move' && ((count !== 1 && count !== 2) || (type !== 'BAN' && type !== 'PICK'))) {
    throw new HttpError(400, 'A move must be a one- or two-champion BAN or PICK');
  }
  if (kind === 'swap' && (count !== 5 || type !== 'SWAP')) throw new HttpError(400, 'A swap must assign five champions');
  if (!validChampionIds(legalIds, count, kind === 'swap' ? 5 : MAX_LEGAL_IDS)) {
    throw new HttpError(400, 'Invalid or repeated legal champion ID');
  }
  if (!validContext(context)) throw new HttpError(400, 'Expected a bounded context object');
  return { kind, turn: { label, side, type, count }, legalIds, context };
}

function requireMethod(req, res, expected) {
  if (req.method === expected) return true;
  res.setHeader('Allow', expected);
  sendJson(res, 405, { error: 'Method not allowed' }, true);
  return false;
}

export function createSessionBridge({ token = null, turnTimeoutMs = 150_000, maxTasks = 8, maxWaiters = 8 } = {}) {
  const auth = token ? Buffer.from(`Bearer ${token}`) : null;
  const tasks = new Map();
  const waiters = new Set();
  let activeBodyReads = 0;

  async function readBody(req, res, limit) {
    if (activeBodyReads >= 16) throw new HttpError(429, 'Bridge body reader queue is full');
    activeBodyReads++;
    try {
      return await readJson(req, res, limit);
    } finally {
      activeBodyReads--;
    }
  }

  function isAgent(req) {
    const value = singleHeader(req, 'authorization');
    if (typeof value !== 'string' || value.length !== auth.length) return false;
    const supplied = Buffer.from(value);
    return supplied.length === auth.length && timingSafeEqual(supplied, auth);
  }

  function finishTask(task) {
    if (!tasks.delete(task.id)) return false;
    clearTimeout(task.timeout);
    task.res.off('close', task.onClose);
    return true;
  }

  function removeWaiter(waiter) {
    if (!waiters.delete(waiter)) return false;
    clearTimeout(waiter.timeout);
    waiter.res.off('close', waiter.onClose);
    return true;
  }

  function firstTurn() {
    for (const task of tasks.values()) {
      if (!(task.res.destroyed || task.res.writableEnded)) return task;
      finishTask(task);
    }
    return null;
  }

  function sendTurn(res, task) {
    sendJson(res, 200, { id: task.id, ...task.payload });
  }

  function wakeAgentWaiters() {
    const task = firstTurn();
    if (!task) return;
    // Peek rather than claim: an interrupted local agent can fetch the same pending turn again.
    for (const waiter of waiters) {
      if (removeWaiter(waiter)) sendTurn(waiter.res, task);
    }
  }

  return async function handleBridge(req, res, route, query, origin) {
    if (route === `${BRIDGE_PREFIX}/status`) {
      if (requireMethod(req, res, 'GET')) sendJson(res, 200, { enabled: Boolean(auth) });
      return;
    }
    const browserTurn = route === `${BRIDGE_PREFIX}/turn`;
    const next = route === `${BRIDGE_PREFIX}/agent/next`;
    const reply = route === `${BRIDGE_PREFIX}/agent/reply`;
    if (!auth || (!browserTurn && !next && !reply)) {
      sendJson(res, 404, { error: 'Bridge endpoint unavailable' }, true);
      return;
    }
    if (!requireMethod(req, res, next ? 'GET' : 'POST')) return;
    if (browserTurn) {
      if (singleHeader(req, 'origin') !== origin || singleHeader(req, 'x-miccheck-bridge') !== '1') {
        sendJson(res, 403, { error: 'Expected a same-origin MicCheck request' }, true);
        return;
      }
    } else {
      if (req.headersDistinct.origin && singleHeader(req, 'origin') !== origin) {
        sendJson(res, 403, { error: 'Foreign origin' }, true);
        return;
      }
      if (!isAgent(req)) {
        res.setHeader('WWW-Authenticate', 'Bearer');
        sendJson(res, 401, { error: 'Invalid bridge credentials' }, true);
        return;
      }
    }

    try {
      if (browserTurn) {
        if (tasks.size >= maxTasks) throw new HttpError(429, 'Bridge turn queue is full');
        const payload = parseTurn(await readBody(req, res, MAX_TURN_BYTES));
        if (res.destroyed || res.writableEnded) return;
        if (tasks.size >= maxTasks) throw new HttpError(429, 'Bridge turn queue is full');
        const task = { id: randomUUID(), payload, res };
        task.onClose = () => finishTask(task);
        task.timeout = setTimeout(() => {
          if (finishTask(task)) sendJson(res, 504, { error: 'Opponent reply timed out' });
        }, turnTimeoutMs);
        task.timeout.unref();
        tasks.set(task.id, task);
        res.once('close', task.onClose);
        wakeAgentWaiters();
        return;
      }

      if (next) {
        const waits = new URLSearchParams(query).getAll('wait');
        const seconds = waits.length ? Number(waits[0]) : 0;
        if (waits.length > 1 || (waits.length === 1 && !/^(0|[1-9]\d?)$/.test(waits[0])) || seconds > MAX_WAIT_SECONDS) {
          throw new HttpError(400, 'wait must be an integer from 0 to 25');
        }
        const task = firstTurn();
        if (task) return sendTurn(res, task);
        if (!seconds) return sendNoTurn(res);
        if (waiters.size >= maxWaiters) throw new HttpError(429, 'Bridge agent wait queue is full');
        const waiter = { res };
        waiter.onClose = () => removeWaiter(waiter);
        waiter.timeout = setTimeout(() => {
          if (removeWaiter(waiter)) sendNoTurn(res);
        }, seconds * 1000);
        waiter.timeout.unref();
        waiters.add(waiter);
        res.once('close', waiter.onClose);
        return;
      }

      const body = await readBody(req, res, MAX_REPLY_BYTES);
      if (!isRecord(body) || typeof body.id !== 'string' || !TASK_ID.test(body.id)) {
        throw new HttpError(400, 'Invalid bridge turn ID');
      }
      const task = tasks.get(body.id);
      if (!task || task.res.destroyed || task.res.writableEnded) {
        if (task) finishTask(task);
        throw new HttpError(404, 'Bridge turn is no longer pending');
      }
      const { championIds, coachReasoning } = body;
      const { count } = task.payload.turn;
      if (!validChampionIds(championIds, count, count) || !championIds.every((id) => task.payload.legalIds.includes(id))) {
        throw new HttpError(400, 'Expected the required number of distinct, legal champion IDs');
      }
      if (typeof coachReasoning !== 'string' || coachReasoning.length > 2000) {
        throw new HttpError(400, 'Invalid coach reasoning');
      }
      // For SWAP preserve the agent's exact Top/Jungle/Mid/ADC/Support ordering.
      finishTask(task);
      sendJson(task.res, 200, { championIds, coachReasoning });
      sendJson(res, 200, { ok: true });
    } catch (error) {
      if (error instanceof HttpError) sendJson(res, error.status, { error: error.message }, !req.complete);
      else sendJson(res, 500, { error: 'Bridge request failed' }, true);
    }
  };
}
