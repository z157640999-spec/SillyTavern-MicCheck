/**
 * 悬浮战术板「战术储备分析」多会话持久化存储模块 (Tactical Reserve Store)
 * 职责：
 * 1. 使用独立 localStorage 键持久化多组战术储备会话（最多 40 组，单会话最多 80 条消息）；
 * 2. 在无 localStorage、隐私模式或存储配额异常时优雅回退为内存状态，绝不抛错；
 * 3. 提供纯函数式会话增删改查、置顶排序与首条消息自动命名工具。
 */

export const TACTICAL_RESERVE_STORAGE_KEY = 'st_miccheck_v4_tactical_reserve_v1';
export const MAX_RESERVE_SESSIONS = 40;
export const MAX_SESSION_MESSAGES = 80;
export const DEFAULT_SESSION_TITLE = '新战术储备';

let fallbackSeq = 0;

function makeInstanceNonce() {
  try {
    if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
      const values = new Uint32Array(2);
      globalThis.crypto.getRandomValues(values);
      return Array.from(values, (value) => value.toString(36)).join('');
    }
  } catch { /* 使用下面的 Math.random 兜底 */ }
  return `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

// 每个页面/模块实例有独立随机段，两个标签页同一毫秒初始化也不会撞会话 ID。
const instanceNonce = makeInstanceNonce();

function nextSessionId(now = Date.now()) {
  fallbackSeq = (fallbackSeq + 1) % 100000;
  return `tb_res_${now}_${fallbackSeq}_${instanceNonce}`;
}

export function deriveSessionTitle(rawText, maxLen = 18) {
  const cleaned = String(rawText ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return DEFAULT_SESSION_TITLE;
  const limit = Number.isInteger(maxLen) && maxLen > 0 ? maxLen : 18;
  return cleaned.length > limit ? cleaned.slice(0, limit) : cleaned;
}

export function sortReserveSessions(sessions) {
  const list = Array.isArray(sessions) ? [...sessions] : [];
  return list.sort((a, b) => {
    const pinDiff = Number(Boolean(b?.pinned)) - Number(Boolean(a?.pinned));
    if (pinDiff !== 0) return pinDiff;
    const timeDiff = (Number(b?.updatedAt) || 0) - (Number(a?.updatedAt) || 0);
    if (timeDiff !== 0) return timeDiff;
    return String(b?.id || '').localeCompare(String(a?.id || ''));
  });
}

function sanitizeMessage(msg, idx) {
  if (!msg || typeof msg !== 'object') return null;
  const role = msg.role === 'user' || msg.role === 'assistant' ? msg.role : null;
  const text = typeof msg.text === 'string' ? msg.text : '';
  if (!role || !text.trim()) return null;
  const createdAt = Number.isFinite(Number(msg.createdAt)) ? Number(msg.createdAt) : Date.now();
  const baseId = typeof msg.id === 'string' && msg.id.trim() ? msg.id.trim() : `tb_msg_restored_${idx}`;
  return {
    id: canonicalMessageId({ id: baseId, role, text, createdAt }),
    role,
    text,
    channelLabel: typeof msg.channelLabel === 'string' ? msg.channelLabel : '',
    createdAt,
  };
}

function sanitizeSession(raw, idx, now = Date.now()) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `tb_res_restored_${now}_${idx}`;
  const rawTitle = typeof raw.title === 'string' ? raw.title.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  const createdAt = Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : now;
  const updatedAt = Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : createdAt;
  const seenMessageIds = new Set();
  const sanitizedMessages = [];
  for (const [i, rawMessage] of (Array.isArray(raw.messages) ? raw.messages : []).entries()) {
    const clean = sanitizeMessage(rawMessage, i);
    // 旧版跨页合并 bug 可能在存储中留下同内容、不同后缀 ID 的副本；按稳定身份去重。
    if (!clean || seenMessageIds.has(clean.id)) continue;
    seenMessageIds.add(clean.id);
    sanitizedMessages.push(clean);
  }
  const messages = sanitizedMessages.slice(-MAX_SESSION_MESSAGES);
  return {
    id,
    title: rawTitle || DEFAULT_SESSION_TITLE,
    pinned: Boolean(raw.pinned),
    createdAt,
    updatedAt,
    messages,
  };
}

function enforceSessionCap(sessions, activeSessionId) {
  const sorted = sortReserveSessions(sessions);
  if (sorted.length <= MAX_RESERVE_SESSIONS) return sorted;
  const kept = [...sorted];
  while (kept.length > MAX_RESERVE_SESSIONS) {
    // 优先淘汰最旧的非置顶、非当前激活会话
    let removeIdx = -1;
    for (let i = kept.length - 1; i >= 0; i--) {
      if (!kept[i].pinned && kept[i].id !== activeSessionId) {
        removeIdx = i;
        break;
      }
    }
    if (removeIdx === -1) {
      for (let i = kept.length - 1; i >= 0; i--) {
        if (kept[i].id !== activeSessionId) {
          removeIdx = i;
          break;
        }
      }
    }
    if (removeIdx === -1) removeIdx = kept.length - 1;
    kept.splice(removeIdx, 1);
  }
  return sortReserveSessions(kept);
}

function makeEmptySession(title = DEFAULT_SESSION_TITLE, now = Date.now()) {
  const cleanTitle = typeof title === 'string' && title.trim()
    ? title.replace(/\s+/g, ' ').trim().slice(0, 40)
    : DEFAULT_SESSION_TITLE;
  return {
    id: nextSessionId(now),
    title: cleanTitle,
    pinned: false,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function resolveStorage(storage) {
  if (storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function') {
    return storage;
  }
  try {
    const ls = globalThis.localStorage;
    if (ls && typeof ls.getItem === 'function' && typeof ls.setItem === 'function') return ls;
  } catch { /* ignore */ }
  return null;
}

export function readReserveStore(storage = null, now = Date.now()) {
  const target = resolveStorage(storage);
  let parsed = null;
  if (target) {
    try {
      const raw = target.getItem(TACTICAL_RESERVE_STORAGE_KEY);
      if (typeof raw === 'string' && raw.trim()) {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) parsed = obj;
      }
    } catch {
      parsed = null;
    }
  }
  const seen = new Set();
  const rawSessions = Array.isArray(parsed?.sessions) ? parsed.sessions : [];
  const sessions = [];
  for (let i = 0; i < rawSessions.length; i++) {
    const clean = sanitizeSession(rawSessions[i], i, now);
    if (!clean || seen.has(clean.id)) continue;
    seen.add(clean.id);
    sessions.push(clean);
  }
  if (!sessions.length) return null;
  const capped = enforceSessionCap(sessions, parsed?.activeSessionId);
  const activeValid = typeof parsed?.activeSessionId === 'string'
    && capped.some((s) => s.id === parsed.activeSessionId);
  return {
    version: 1,
    activeSessionId: activeValid ? parsed.activeSessionId : capped[0].id,
    sessions: capped,
  };
}

export function loadReserveStore(storage = null, now = Date.now()) {
  const loaded = readReserveStore(storage, now);
  if (loaded) return loaded;
  const initial = makeEmptySession(DEFAULT_SESSION_TITLE, now);
  return {
    version: 1,
    activeSessionId: initial.id,
    sessions: [initial],
  };
}

function cloneMessage(message) {
  const role = message.role;
  const text = String(message.text ?? '');
  const createdAt = Number(message.createdAt) || 0;
  const baseId = String(message.id || '');
  return {
    ...message,
    id: canonicalMessageId({ id: baseId, role, text, createdAt }),
    role,
    text,
    channelLabel: String(message.channelLabel ?? ''),
    createdAt,
  };
}

function cloneSession(session) {
  return {
    ...session,
    id: String(session.id || ''),
    title: String(session.title || DEFAULT_SESSION_TITLE),
    pinned: Boolean(session.pinned),
    createdAt: Number(session.createdAt) || 0,
    updatedAt: Number(session.updatedAt) || 0,
    messages: (Array.isArray(session.messages) ? session.messages : []).map(cloneMessage),
  };
}

export function cloneReserveStore(store) {
  return {
    version: 1,
    activeSessionId: typeof store?.activeSessionId === 'string' ? store.activeSessionId : '',
    sessions: (Array.isArray(store?.sessions) ? store.sessions : []).map(cloneSession),
  };
}

export function reserveStoresEqual(a, b) {
  return JSON.stringify(cloneReserveStore(a)) === JSON.stringify(cloneReserveStore(b));
}

function messageFingerprint(message) {
  return `${message.role}\u0000${message.text}\u0000${message.createdAt}`;
}

function messageHash(message) {
  let hash = 2166136261;
  const source = messageFingerprint(message);
  for (let i = 0; i < source.length; i++) {
    hash = Math.imul(hash ^ source.charCodeAt(i), 16777619);
  }
  return (hash >>> 0).toString(36);
}

/**
 * 消息 ID 使用「原始 ID + 内容指纹」作为稳定身份：
 * - 相同消息被两个页面各自保存时始终得到同一个 ID，合并时直接去重；
 * - 旧版冲突 ID（_c... 后缀）会归一到同一身份，避免每合并一次就多出一份；
 * - 同一原始 ID 下内容不同的旧消息因指纹不同仍会分别保留。
 */
function canonicalMessageId(message) {
  const rawId = String(message.id || 'tb_msg_restored').trim() || 'tb_msg_restored';
  const hash = messageHash(message);
  const legacySuffix = `_c${hash}`;
  const canonicalSuffix = `::${hash}`;
  let rootId = rawId;
  // 旧版每次跨页合并可能反复追加同一后缀，需循环剥离后得到同一原始身份。
  while (rootId.endsWith(canonicalSuffix)) rootId = rootId.slice(0, -canonicalSuffix.length);
  while (rootId.endsWith(legacySuffix)) rootId = rootId.slice(0, -legacySuffix.length);
  return `${rootId || 'tb_msg_restored'}::${hash}`;
}

function mergeSessionMessages(base, local, remote) {
  const baseMessages = (base?.messages || []).map(cloneMessage);
  const remoteMessages = (remote?.messages || []).map(cloneMessage);
  const localMessages = (local.messages || []).map(cloneMessage);
  const baseIds = new Set(baseMessages.map((m) => m.id));
  const localIds = new Set(localMessages.map((m) => m.id));
  const remoteIds = new Set(remoteMessages.map((m) => m.id));
  // 任一页面主动删除/清空基线中的消息后，不让另一页的旧副本把它复活；
  // 删除后新增、且不在基线中的消息仍按并集保留。
  const removedLocally = new Set([...baseIds].filter((id) => !localIds.has(id)));
  const removedRemotely = new Set([...baseIds].filter((id) => !remoteIds.has(id)));
  const raw = [];
  let order = 0;
  const append = (message) => {
    if (removedLocally.has(message.id) || removedRemotely.has(message.id)) return;
    raw.push({ ...message, _order: order++ });
  };
  for (const message of remoteMessages) append(message);
  for (const message of localMessages) append(message);

  const deduped = new Map();
  for (const message of raw) {
    // 相同身份只保留一份；相同内容在不同页面重复出现时不会生成新的后缀 ID。
    if (!deduped.has(message.id)) deduped.set(message.id, message);
  }
  return [...deduped.values()]
    .sort((a, b) => (a.createdAt - b.createdAt) || (a._order - b._order))
    .slice(-MAX_SESSION_MESSAGES)
    .map(({ _order, ...message }) => message);
}

function pickSessionField(base, local, remote, field) {
  const hasBase = Boolean(base);
  const localChanged = !hasBase || local[field] !== base[field];
  const remoteChanged = !hasBase || remote[field] !== base[field];
  if (localChanged && !remoteChanged) return local[field];
  if (remoteChanged && !localChanged) return remote[field];
  if (localChanged && remoteChanged) {
    return (Number(local.updatedAt) || 0) >= (Number(remote.updatedAt) || 0) ? local[field] : remote[field];
  }
  return (Number(local.updatedAt) || 0) >= (Number(remote.updatedAt) || 0) ? local[field] : remote[field];
}

function mergeSession(base, local, remote) {
  return {
    id: local.id,
    title: pickSessionField(base, local, remote, 'title'),
    pinned: pickSessionField(base, local, remote, 'pinned'),
    createdAt: Math.min(Number(local.createdAt) || 0, Number(remote.createdAt) || 0) || local.createdAt || remote.createdAt,
    updatedAt: Math.max(Number(local.updatedAt) || 0, Number(remote.updatedAt) || 0),
    messages: mergeSessionMessages(base, local, remote),
  };
}

/**
 * 合并另一页面已保存的储备与当前页内存中的修改：
 * - 删除操作优先于旧副本，避免删除的会话被合并回来；
 * - 双方新增的消息按 ID 取并集，不同内容即使撞 ID 也分别保留；
 * - 标题、置顶等元数据只沿用真正改动过的一侧；
 * - 当前页显式清空的消息不会被旧存储重新复活，但另一页新增的消息仍保留。
 */
export function mergeReserveStores(base, local, remote) {
  const baseById = new Map((base?.sessions || []).map((s) => [s.id, cloneSession(s)]));
  const localById = new Map((local?.sessions || []).map((s) => [s.id, cloneSession(s)]));
  const remoteById = new Map((remote?.sessions || []).map((s) => [s.id, cloneSession(s)]));
  const merged = new Map();

  for (const [id, remoteSession] of remoteById) {
    if (baseById.has(id) && !localById.has(id)) continue; // 当前页已删除，不让旧副本复活
    const localSession = localById.get(id);
    if (!localSession) {
      merged.set(id, remoteSession);
      continue;
    }
    const combined = mergeSession(baseById.get(id), localSession, remoteSession);
    merged.set(id, combined);
  }
  for (const [id, localSession] of localById) {
    if (merged.has(id) || remoteById.has(id)) continue;
    // 另一页已删除该会话时，删除优先于旧页面随后产生的标题、置顶或迟到回复。
    if (baseById.has(id)) continue;
    merged.set(id, localSession);
  }

  const activeLocal = typeof local?.activeSessionId === 'string' && merged.has(local.activeSessionId)
    ? local.activeSessionId
    : '';
  const activeRemote = typeof remote?.activeSessionId === 'string' && merged.has(remote.activeSessionId)
    ? remote.activeSessionId
    : '';
  const sessions = enforceSessionCap([...merged.values()], activeLocal || activeRemote);
  return {
    version: 1,
    activeSessionId: activeLocal || activeRemote || sessions[0]?.id || '',
    sessions,
  };
}

export function saveReserveStore(storage, store) {
  const target = resolveStorage(storage);
  if (!target || !store || typeof store !== 'object') return false;
  try {
    const payload = {
      version: 1,
      activeSessionId: typeof store.activeSessionId === 'string' ? store.activeSessionId : '',
      sessions: enforceSessionCap(Array.isArray(store.sessions) ? store.sessions : [], store.activeSessionId)
        .map((s) => ({
          id: s.id,
          title: s.title,
          pinned: Boolean(s.pinned),
          createdAt: Number(s.createdAt) || Date.now(),
          updatedAt: Number(s.updatedAt) || Date.now(),
          messages: (Array.isArray(s.messages) ? s.messages : []).slice(-MAX_SESSION_MESSAGES).map(cloneMessage),
        })),
    };
    target.setItem(TACTICAL_RESERVE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function createReserveSession(store, { title = DEFAULT_SESSION_TITLE, now = Date.now() } = {}) {
  const session = makeEmptySession(title, now);
  const prevSessions = Array.isArray(store?.sessions) ? store.sessions : [];
  const sessions = enforceSessionCap([session, ...prevSessions], session.id);
  return {
    session,
    store: {
      version: 1,
      activeSessionId: session.id,
      sessions,
    },
  };
}

export function renameReserveSession(store, sessionId, newTitle, now = Date.now()) {
  const cleanTitle = String(newTitle ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!cleanTitle || !store?.sessions?.length) return store;
  const sessions = store.sessions.map((s) => (
    s.id === sessionId ? { ...s, title: cleanTitle, updatedAt: now } : s
  ));
  return {
    ...store,
    sessions: sortReserveSessions(sessions),
  };
}

export function togglePinReserveSession(store, sessionId, now = Date.now()) {
  if (!store?.sessions?.length) return store;
  const sessions = store.sessions.map((s) => (
    s.id === sessionId ? { ...s, pinned: !s.pinned, updatedAt: s.updatedAt || now } : s
  ));
  return {
    ...store,
    sessions: sortReserveSessions(sessions),
  };
}

export function deleteReserveSession(store, sessionId, now = Date.now()) {
  const remaining = sortReserveSessions(
    (Array.isArray(store?.sessions) ? store.sessions : []).filter((s) => s.id !== sessionId),
  );
  if (!remaining.length) {
    const fresh = makeEmptySession(DEFAULT_SESSION_TITLE, now);
    return {
      version: 1,
      activeSessionId: fresh.id,
      sessions: [fresh],
    };
  }
  const nextActive = store?.activeSessionId === sessionId
    ? remaining[0].id
    : (remaining.some((s) => s.id === store?.activeSessionId) ? store.activeSessionId : remaining[0].id);
  return {
    version: 1,
    activeSessionId: nextActive,
    sessions: remaining,
  };
}

export function appendReserveMessage(store, sessionId, message, now = Date.now()) {
  if (!store?.sessions?.length || !message) return store;
  const sessions = store.sessions.map((s) => {
    if (s.id !== sessionId) return s;
    const prevMessages = Array.isArray(s.messages) ? s.messages : [];
    const hasUserMsgBefore = prevMessages.some((m) => m.role === 'user');
    const shouldAutoName = message.role === 'user'
      && !hasUserMsgBefore
      && (!s.title || s.title === DEFAULT_SESSION_TITLE);
    const nextTitle = shouldAutoName ? deriveSessionTitle(message.text, 18) : s.title;
    const nextMessages = [...prevMessages.map(cloneMessage), cloneMessage(message)].slice(-MAX_SESSION_MESSAGES);
    return {
      ...s,
      title: nextTitle,
      updatedAt: now,
      messages: nextMessages,
    };
  });
  return {
    ...store,
    sessions: sortReserveSessions(sessions),
  };
}

export function clearReserveSessionMessages(store, sessionId, now = Date.now()) {
  if (!store?.sessions?.length) return store;
  const sessions = store.sessions.map((s) => (
    s.id === sessionId ? { ...s, messages: [], updatedAt: now } : s
  ));
  return {
    ...store,
    sessions: sortReserveSessions(sessions),
  };
}

export function clearReserveStore(storage = null, now = Date.now()) {
  const fresh = makeEmptySession(DEFAULT_SESSION_TITLE, now);
  const nextStore = {
    version: 1,
    activeSessionId: fresh.id,
    sessions: [fresh],
  };
  saveReserveStore(storage, nextStore);
  return nextStore;
}
