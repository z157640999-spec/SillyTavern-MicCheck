export function getStageSignatures(stagePool, signatures) {
  const byId = stagePool?.byId ?? {};
  return Array.isArray(signatures)
    ? signatures.filter((id) => typeof id === 'string' && Object.hasOwn(byId, id) && byId[id]?.status === 'AVAILABLE')
    : [];
}

const MASK = '〔本赛段不可用英雄〕';
const WORD = /[\p{L}\p{N}_]/u;
const LATIN_WORD = /[\p{Script=Latin}\p{N}_]/u;
const HAS_HAN = /\p{Script=Han}/u;
const UNAVAILABLE = new Set(['NOT_RELEASED', 'EVENT_DISABLED']);
const AMBIGUOUS_ALIASES = new Set(['猫', '猫咪', '羊', '小菊', '掘墓']);
const ENGLISH_VARIANTS = new Map([
  ['AurelionSol', ['Aurelion Sol']], ['Kaisa', ["Kai'Sa", 'Kai’Sa']],
]);
// Known draft compounds are safe even when their one-character components are not.
const DRAFT_COMPOUNDS = [
  ['霞洛', ['Xayah', 'Rakan']], ['洛霞', ['Xayah', 'Rakan']], ['盖伦猫', ['Garen', 'Yuumi']],
];
const SHORT_NAME_SUFFIX = new Map([
  ['霞', /^(?:倒钩|开大|有自保|保自救|可保命)/u],
  ['洛', /^(?:先手|开团|强开|反开|补进场|掀第一拍)/u],
]);
const escapePattern = (token) => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Conservative redaction for known in-game vocabulary, not general Chinese word segmentation.
 * Rejects shared aliases and Latin substrings; single Han names require delimiters or explicitly
 * listed BP context. Unlisted shorthand, ambiguous words and semantic allusions may remain.
 * Never rewrites the saved entry or affects the roster/engine legality check.
 */
export function getStageWorldbook(stagePool, entry) {
  const text = String(entry ?? '');
  if (!text) return text;
  const byId = stagePool?.byId ?? {};
  const labels = new Map();
  for (const [id, champion] of Object.entries(byId)) {
    if (!champion) continue;
    const terms = [id, champion.name_cn, champion.epithet_cn, ...(ENGLISH_VARIANTS.get(id) ?? []),
      ...(Array.isArray(champion.aliases) ? champion.aliases.filter((alias) => !AMBIGUOUS_ALIASES.has(alias)) : [])];
    for (const term of terms) {
      if (typeof term !== 'string' || !term.trim()) continue;
      const key = term.trim().toLowerCase();
      if (!labels.has(key)) labels.set(key, new Set());
      labels.get(key).add(id);
    }
  }
  const unavailable = (id) => Object.hasOwn(byId, id) && UNAVAILABLE.has(byId[id]?.status);
  const redact = new Map();
  for (const [term, owners] of labels) {
    if (owners.size === 1 && unavailable(owners.values().next().value)) {
      redact.set(term, HAS_HAN.test(term) ? ([...term].length === 1 ? 'short-han' : 'han') : 'latin');
    }
  }
  for (const [term, ids] of DRAFT_COMPOUNDS) {
    if (ids.some(unavailable)) redact.set(term, 'han');
  }
  if (!redact.size) return text;
  const pattern = new RegExp([...redact.keys()].sort((a, b) => b.length - a.length).map(escapePattern).join('|'), 'giu');
  return text.replace(pattern, (match, offset) => {
    const term = match.toLowerCase();
    const rule = redact.get(term);
    if (!rule) return match;
    const before = text.slice(Math.max(0, offset - 2), offset);
    const after = text.slice(offset + match.length);
    const left = [...before].at(-1) ?? '';
    const rightCodePoint = after.codePointAt(0);
    const right = rightCodePoint === undefined ? '' : String.fromCodePoint(rightCodePoint);
    if (rule === 'latin' && (LATIN_WORD.test(left) || LATIN_WORD.test(right))) return match;
    if (rule === 'short-han' && (WORD.test(left) || (WORD.test(right) && !SHORT_NAME_SUFFIX.get(term)?.test(after)))) return match;
    if (term === '龙王' && /^(?:庙|鲸|爷)/u.test(after)) return match;
    return MASK;
  });
}
