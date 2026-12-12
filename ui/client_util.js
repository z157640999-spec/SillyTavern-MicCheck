export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

export function escapeCssUrl(value) {
  const safe = String(value ?? '').trim().replace(/[\u0000-\u0020'"()\\]/g, (ch) => `%${ch.charCodeAt(0).toString(16).padStart(2, '0')}`);
  return escapeHtml(safe);
}

export function withoutApiKeys(config) {
  const copy = { ...config };
  const redact = (channel) => {
    if (!channel || typeof channel !== 'object') return channel;
    const { apiKey: _, ...rest } = channel;
    return rest;
  };
  if (copy.api) copy.api = redact(copy.api);
  if (copy.apiChannels) copy.apiChannels = Object.fromEntries(Object.entries(copy.apiChannels).map(([name, channel]) => [name, redact(channel)]));
  if (Array.isArray(copy.apiPresets)) copy.apiPresets = copy.apiPresets.map(redact);
  return copy;
}

export function apiKeyEndpoint(baseUrl) {
  try {
    const url = new URL(String(baseUrl ?? '').trim());
    const localHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((!localHttp && url.protocol !== 'https:') || url.username || url.password || url.search || url.hash) return null;
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

// A preset and a manual channel can share an endpoint without sharing a Key.
export function apiPresetKeyId(preset, baseUrl) {
  if (!preset?.id) return '';
  const endpoint = apiKeyEndpoint(baseUrl);
  const presetEndpoint = apiKeyEndpoint(preset.baseUrl);
  return endpoint && endpoint === presetEndpoint ? preset.id : '';
}

const SAFE_PRESET_ID = /^[A-Za-z0-9_-]{1,64}$/;

// A separate, explicitly opted-in record for each channel (and saved API preset).
// This is browser storage, not encrypted storage; normal settings must still pass through withoutApiKeys().
export function createApiKeyStore(storage) {
  const nameFor = (id) => id === 'A' || id === 'B' ? `st_miccheck_remembered_api_key_v1_${id}` : null;
  const presetNameFor = (presetId) => typeof presetId === 'string' && SAFE_PRESET_ID.test(presetId)
    ? `st_miccheck_remembered_api_key_preset_v1_${presetId}`
    : null;
  const sessionPresetKeys = new Map();

  // A channel or preset may now point somewhere else (including after another tab saved it).
  // A missing record is not a successful removal, and a storage failure is not a miss.
  function removeMatching(name, endpoint) {
    if (!name || !endpoint) return 'missing';
    if (!storage) return 'failed';
    try {
      const raw = storage.getItem(name);
      if (raw == null || apiKeyEndpoint(JSON.parse(raw)?.endpoint) !== endpoint) return 'missing';
      storage.removeItem(name);
      return 'removed';
    } catch { return 'failed'; }
  }

  return {
    forgetForEndpoint(id, baseUrl, { presetId = '', includeManual = false } = {}) {
      const endpoint = apiKeyEndpoint(baseUrl);
      if (!endpoint) return 'missing';
      const results = [];
      if (presetId) {
        if (sessionPresetKeys.get(presetId)?.endpoint === endpoint) sessionPresetKeys.delete(presetId);
        results.push(removeMatching(presetNameFor(presetId), endpoint));
      }
      if (!presetId || includeManual) results.push(removeMatching(nameFor(id), endpoint));
      if (results.includes('failed')) return 'failed';
      return results.includes('removed') ? 'removed' : 'missing';
    },
    load(id, baseUrl) {
      const name = nameFor(id), endpoint = apiKeyEndpoint(baseUrl);
      if (!name || !endpoint) return '';
      try {
        const saved = JSON.parse(storage?.getItem(name) ?? 'null');
        return saved?.endpoint === endpoint && typeof saved.key === 'string' ? saved.key.trim() : '';
      } catch { return ''; }
    },
    remember(id, baseUrl, key) {
      const name = nameFor(id), endpoint = apiKeyEndpoint(baseUrl);
      if (!storage || !name || !endpoint || typeof key !== 'string' || !key.trim()) return false;
      try {
        storage.setItem(name, JSON.stringify({ endpoint, key: key.trim() }));
        return true;
      } catch { return false; }
    },
    forget(id) {
      const name = nameFor(id);
      if (!storage || !name) return false;
      try { storage.removeItem(name); return true; } catch { return false; }
    },
    setSessionPreset(presetId, baseUrl, key) {
      if (typeof presetId !== 'string' || !SAFE_PRESET_ID.test(presetId)) return false;
      const endpoint = apiKeyEndpoint(baseUrl);
      if (!endpoint) return false;
      const trimmedKey = typeof key === 'string' ? key.trim() : '';
      if (!trimmedKey) {
        if (sessionPresetKeys.get(presetId)?.endpoint === endpoint) sessionPresetKeys.delete(presetId);
        return false;
      }
      sessionPresetKeys.set(presetId, { endpoint, key: trimmedKey });
      return true;
    },
    loadPreset(presetId, baseUrl) {
      if (typeof presetId !== 'string' || !SAFE_PRESET_ID.test(presetId)) return '';
      const endpoint = apiKeyEndpoint(baseUrl);
      const mem = sessionPresetKeys.get(presetId);
      if (endpoint && mem?.endpoint === endpoint) return mem.key;
      const name = presetNameFor(presetId);
      if (!name || !endpoint) return '';
      try {
        const saved = JSON.parse(storage?.getItem(name) ?? 'null');
        return saved?.endpoint === endpoint && typeof saved.key === 'string' ? saved.key.trim() : '';
      } catch { return ''; }
    },
    isPresetRemembered(presetId, baseUrl, key) {
      const name = presetNameFor(presetId), endpoint = apiKeyEndpoint(baseUrl);
      if (!name || !endpoint) return false;
      try {
        const saved = JSON.parse(storage?.getItem(name) ?? 'null');
        return Boolean(saved?.endpoint === endpoint && typeof saved.key === 'string' && saved.key.trim()
          && (key === undefined || saved.key.trim() === key));
      } catch { return false; }
    },
    rememberPreset(presetId, baseUrl, key) {
      const name = presetNameFor(presetId), endpoint = apiKeyEndpoint(baseUrl);
      if (!storage || !name || !endpoint || typeof key !== 'string' || !key.trim()) return false;
      sessionPresetKeys.set(presetId, { endpoint, key: key.trim() });
      try {
        storage.setItem(name, JSON.stringify({ endpoint, key: key.trim() }));
        return true;
      } catch { return false; }
    },
    forgetPreset(presetId) {
      sessionPresetKeys.delete(presetId);
      const name = presetNameFor(presetId);
      if (!storage || !name) return false;
      try { storage.removeItem(name); return true; } catch { return false; }
    },
  };
}

export function detachPreset(team) {
  delete team.preset_id;
  delete team.season;
  delete team.stage_ids;
}

export async function copyText(text, { clipboard = globalThis.navigator?.clipboard, doc = globalThis.document } = {}) {
  try {
    if (clipboard?.writeText) {
      await clipboard.writeText(text);
      return true;
    }
  } catch { /* A plain HTTP origin or denied permission may still allow the legacy copy command. */ }
  if (!doc?.body || typeof doc.execCommand !== 'function') return false;
  const previous = doc.activeElement;
  const target = doc.createElement('textarea');
  target.value = text;
  target.readOnly = true;
  target.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
  doc.body.appendChild(target);
  try {
    target.select();
    return doc.execCommand('copy') === true;
  } catch {
    return false;
  } finally {
    target.remove();
    previous?.focus?.({ preventScroll: true });
  }
}

export function bindCommittedSearch(input, apply) {
  let composing = false;
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; apply(input.value); });
  input.addEventListener('input', (event) => {
    if (!composing && !event.isComposing) apply(input.value);
  });
}
