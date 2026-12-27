export function getSignaturePoolCap(ovr) {
  const score = Number(ovr);
  if (!Number.isFinite(score)) return 3;
  if (score >= 95) return 7;
  return Math.max(1, 7 - Math.ceil((95 - score) / 5));
}

/**
 * 若战队预设附带 stage_signatures[stageId]，则返回套用当期精修英雄池的浅克隆对象；
 * 不修改原始对象，确保切日/切赛段可逆、自定义覆写不被破坏。
 */
export function applyStageSignaturesToTeam(team, stageId) {
  if (!team || typeof team !== 'object' || !stageId) return team;
  const pack = team.stage_signatures?.[stageId];
  if (!pack || typeof pack !== 'object') return team;
  const nextPlayers = team.players && typeof team.players === 'object'
    ? Object.fromEntries(
        Object.entries(team.players).map(([role, pl]) => {
          const stageSigs = pack.players?.[role];
          if (!pl || !Array.isArray(stageSigs) || !stageSigs.length) return [role, pl];
          return [role, { ...pl, signatures: [...stageSigs] }];
        }),
      )
    : team.players;
  const nextBench = Array.isArray(team.bench)
    ? team.bench.map((b) => {
        if (!b || !b.ign) return b;
        const stageSigs = pack.bench?.[b.ign]
          ?? Object.entries(pack.bench || {}).find(([k]) => k.toLowerCase() === String(b.ign).toLowerCase())?.[1];
        if (!Array.isArray(stageSigs) || !stageSigs.length) return b;
        return { ...b, signatures: [...stageSigs] };
      })
    : team.bench;
  return { ...team, players: nextPlayers, bench: nextBench };
}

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

const FAST_WORLDBOOK_MAX_CHARS = 220;
const STRATEGIC_WORLDBOOK_MAX_CHARS = 1800;
const DEFAULT_WORLDBOOK_MAX_CHARS = 2500;

/**
 * 根据思考模式裁剪并提炼赛段脱敏后的世界书：
 * - 'fast'（快速思考）：提炼核心执教风格首段与最新转会/主角动态锚点，压缩至 ~220 字以内，大幅降低推理耗时与断连率；
 * - 'strategic'（战略审视）：保留完整战术体系、选手联动细节与补充词条（安全封顶 1800 字防极端粘贴撑爆上下文）；
 * - 未指定（兼容旧接口）：仅执行脱敏与 2500 字安全上限。
 */
export function formatWorldbookForThinkingMode(stagePool, entry, thinkingMode) {
  const clean = getStageWorldbook(stagePool, entry).replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return '';
  if (thinkingMode === 'fast') {
    const lines = clean.split('\n').map((l) => l.trim()).filter(Boolean);
    const dynamicNotes = lines.filter((l) => /^【(?:转会锁定|自定义主角)/.test(l));
    const coreLines = lines.filter((l) => !/^【(?:转会锁定|自定义主角)/.test(l));
    const coreJoined = coreLines.join(' ').replace(/\s+/g, ' ');
    // 取前两句核心战术定调（按句号/分号切分），避免截出半截句子
    const sentences = coreJoined.split(/(?<=[。！？；;])/u).map((s) => s.trim()).filter(Boolean);
    let digest = '';
    const capCore = dynamicNotes.length ? 150 : FAST_WORLDBOOK_MAX_CHARS;
    for (const s of sentences) {
      if (digest && digest.length + s.length > capCore) break;
      digest += s;
      if (digest.length >= capCore) break;
    }
    if (!digest) digest = coreJoined;
    if (digest.length > capCore) digest = `${digest.slice(0, capCore - 1)}…`;
    if (dynamicNotes.length) {
      const latestNote = dynamicNotes.at(-1).replace(/\s+/g, ' ');
      const shortNote = latestNote.length > 66 ? `${latestNote.slice(0, 65)}…` : latestNote;
      const combined = `${digest} ${shortNote}`.trim();
      return combined.length > FAST_WORLDBOOK_MAX_CHARS ? `${combined.slice(0, FAST_WORLDBOOK_MAX_CHARS - 1)}…` : combined;
    }
    return digest;
  }
  if (thinkingMode === 'strategic') {
    return clean.length > STRATEGIC_WORLDBOOK_MAX_CHARS
      ? `${clean.slice(0, STRATEGIC_WORLDBOOK_MAX_CHARS - 1)}…`
      : clean;
  }
  return clean.length > DEFAULT_WORLDBOOK_MAX_CHARS
    ? clean.slice(0, DEFAULT_WORLDBOOK_MAX_CHARS)
    : clean;
}
