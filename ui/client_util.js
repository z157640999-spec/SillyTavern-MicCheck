export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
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
  return copy;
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
