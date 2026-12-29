const V2 = 'st_miccheck_v2_config';
const CAMPAIGN = 'st_miccheck_v3_config';
const PREFERENCES = 'st_miccheck_v4_preferences';
const UNREAD = Symbol('unread'); // distinct from a successfully read missing key

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isString = (value) => typeof value === 'string';
const isBoolean = (value) => typeof value === 'boolean';
const stringList = (value) => Array.isArray(value) ? value.filter(isString) : undefined;
const blockedKey = (key) => /^api[-_\s]?key$/i.test(key) || ['__proto__', 'constructor', 'prototype'].includes(key);

function pick(value, fields) {
  const result = {};
  if (isObject(value)) {
    for (const [key, clean] of Object.entries(fields)) {
      if (!Object.hasOwn(value, key)) continue;
      const accepted = clean(value[key]);
      if (accepted !== undefined) result[key] = accepted;
    }
  }
  return result;
}

const field = (check) => (value) => check(value) ? value : undefined;
const string = field(isString);
const boolean = field(isBoolean);
const number = field(Number.isFinite);
const shape = (fields) => (value) => {
  const result = pick(value, fields);
  return Object.keys(result).length ? result : undefined;
};
const channel = shape({ baseUrl: string, model: string, temperature: number });
const apiPresetItem = shape({ id: string, name: string, baseUrl: string, model: string, temperature: number });
const thinkingModeField = (value) => (value === 'fast' || value === 'strategic' ? value : undefined);
const apiPresetList = (value) => {
  if (!Array.isArray(value)) return undefined;
  return value
    .map(apiPresetItem)
    .filter((item) => item && typeof item.id === 'string' && item.id && typeof item.name === 'string' && item.name && typeof item.baseUrl === 'string' && item.baseUrl)
    .slice(0, 24);
};
const casterOverrideEntry = shape({
  nickname: string,
  styleSummary: string,
  draftLens: string,
  innovationReaction: string,
  catchphrases: stringList,
});
const casterOverridesField = (value) => {
  if (!isObject(value)) return undefined;
  const out = {};
  for (const [key, entry] of Object.entries(value)) {
    if (blockedKey(key)) continue;
    const cleaned = casterOverrideEntry(entry);
    if (cleaned) out[key] = cleaned;
  }
  return out;
};
const customMilestoneItem = shape({
  id: string,
  casterId: string,
  date: string,
  type: string,
  label: string,
  detail: string,
  visibleInMainCalendar: boolean,
  hiddenCalendarBucket: (value) => (value === 'PRE_S6' || value === 'FUTURE_S10_PLUS' || value === null ? value : undefined),
  approx: boolean,
  isCustom: boolean,
});
const customMilestonesList = (value) => {
  if (!Array.isArray(value)) return undefined;
  return value
    .map(customMilestoneItem)
    .filter((item) => item && item.casterId && !blockedKey(item.casterId) && item.date && item.label)
    .slice(0, 200);
};
const casterPreferencesField = (value) => {
  if (!isObject(value)) return undefined;
  const result = {};
  if (Object.hasOwn(value, 'casterOverrides')) {
    const cleaned = casterOverridesField(value.casterOverrides);
    if (cleaned !== undefined) result.casterOverrides = cleaned;
  }
  if (Object.hasOwn(value, 'preferredPairingId') && isString(value.preferredPairingId)) {
    result.preferredPairingId = blockedKey(value.preferredPairingId) ? '' : value.preferredPairingId;
  }
  if (Object.hasOwn(value, 'preferredCasterIds')) {
    const cleaned = stringList(value.preferredCasterIds);
    if (cleaned !== undefined) {
      result.preferredCasterIds = cleaned.filter((id) => id && !blockedKey(id)).slice(0, 3);
    }
  }
  if (Object.hasOwn(value, 'customMilestones')) {
    const cleaned = customMilestonesList(value.customMilestones);
    if (cleaned !== undefined) result.customMilestones = cleaned;
  }
  return Object.keys(result).length ? result : undefined;
};
const preferenceFields = {
  controllers: shape({ BLUE: string, RED: string }),
  showCrossEraPresets: boolean,
  enableChannelB: boolean,
  thinkingMode: thinkingModeField,
  apiChannels: shape({ A: channel, B: channel }),
  tacticalBoardApi: shape({
    channel: string,
    baseUrl: string,
    model: string,
    temperature: number,
    systemPromptExtra: string,
  }),
  apiPresets: apiPresetList,
  activeApiPresetIds: shape({ A: string, B: string }),
  povConfig: shape({ enabled: boolean, side: string, role: string }),
  seriesFormat: string,
  pace: number,
  revealReasoning: boolean,
  soundEnabled: boolean,
  bgmEnabled: boolean,
  enabledBpBgmIds: stringList,
  customBgmUrl: string,
  matchDayAnthemEnabled: boolean,
  enabledAnthems: stringList,
  customAnthemUrls: (value) => isObject(value)
    ? Object.fromEntries(Object.entries(value).filter(([key, url]) => !blockedKey(key) && isString(url)))
    : undefined,
  nativeCleanMode: boolean,
  mobileBpMode: boolean,
  calendarDisplayFilters: shape({
    matches: boolean,
    champion: boolean,
    system: boolean,
    transfer: boolean,
    realmPBE: boolean,
    realmTR: boolean,
    realmCN: boolean,
    realmKR: boolean,
    hotfix: boolean,
  }),
  casterPreferences: casterPreferencesField,
};

function readRaw(storage, key) {
  try {
    const raw = storage.getItem(key);
    return typeof raw === 'string' ? raw : raw == null ? null : UNREAD;
  } catch { return UNREAD; }
}

function parseObject(raw) {
  if (typeof raw !== 'string') return null;
  try {
    const value = JSON.parse(raw);
    return isObject(value) ? value : null;
  } catch { return null; }
}

/** A sanitized overlay, not a complete config. No reads from V2/V3 and no writes. */
export function readHubPreferences(storage) {
  return pick(parseObject(readRaw(storage, PREFERENCES)), preferenceFields);
}

function stableJson(value, redact = false) {
  const sorted = new WeakMap();
  return JSON.stringify(value, (_key, child) => {
    if (!isObject(child)) return child;
    if (!sorted.has(child)) {
      sorted.set(child, Object.fromEntries(Object.keys(child).sort()
        .filter((key) => !redact || !blockedKey(key))
        .map((key) => [key, child[key]])));
    }
    return sorted.get(child);
  });
}

function snapshot(config, isPreferences) {
  try {
    if (isPreferences) return stableJson(pick(config, preferenceFields));
    const keys = Object.keys(config ?? {}).filter((key) => !Object.hasOwn(preferenceFields, key) && !blockedKey(key));
    return stableJson(Object.fromEntries(keys.map((key) => [key, config[key]])), true);
  } catch { return UNREAD; }
}

function hasLegacyPreferences(config) {
  if (!config) return false;
  return Object.keys(pick(config, preferenceFields)).length > 0
    || config.userSide === 'BLUE' || config.userSide === 'RED' || isString(config.povRole)
    || Boolean(channel(config.api)) || isString(config.api?.mode);
}

function legacyPreferences(storage, campaignRaw) {
  if (campaignRaw === UNREAD) return UNREAD;
  const v3 = parseObject(campaignRaw);
  if (v3) return hasLegacyPreferences(v3);
  const v2Raw = readRaw(storage, V2);
  return v2Raw === UNREAD ? UNREAD : hasLegacyPreferences(parseObject(v2Raw));
}

function committed(lane, next, raw) {
  lane.snapshot = next;
  lane.raw = raw;
}

function checkWrite(storage, lane, next) {
  const raw = readRaw(storage, lane.key);
  if (raw === UNREAD) return 'unavailable';
  // Compare the entire stored value (not a redacted/projection subset) for convergence.
  if (raw === next || (raw !== lane.raw && stableJson(parseObject(raw)) === next)) {
    committed(lane, next, raw);
    return 'unchanged';
  }
  if (lane.raw === UNREAD || lane.snapshot === UNREAD) return 'unavailable';
  // Do NOT adopt conflicting raw bytes: the in-memory UI is still based on the old snapshot.
  return raw === lane.raw ? null : 'conflict';
}

function write(storage, lane, next) {
  try {
    storage.setItem(lane.key, next);
  } catch { return 'unavailable'; }
  committed(lane, next, next);
  return 'saved';
}

function attempt(storage, lane, next) {
  if (next === UNREAD) return 'unavailable';
  if (next === lane.snapshot) return 'unchanged';
  return checkWrite(storage, lane, next) ?? write(storage, lane, next);
}

/**
 * Capture baselines from a fully migrated in-memory config and this storage instance.
 * Checks are synchronous and best-effort: localStorage has no atomic compare-and-set.
 */
export function createHubStorage(storage, initialConfig) {
  const prefs = { key: PREFERENCES, snapshot: snapshot(initialConfig, true), raw: readRaw(storage, PREFERENCES) };
  const career = { key: CAMPAIGN, snapshot: snapshot(initialConfig, false), raw: readRaw(storage, CAMPAIGN) };
  let legacy = legacyPreferences(storage, career.raw);

  return {
    save(config, { preferencesOnly = false, campaignOnly = false } = {}) {
      // A calendar reset must not also save pending preference edits. If legacy
      // settings would be hidden by the split, seed them from the loaded baseline.
      const nextPreferences = campaignOnly ? prefs.snapshot : snapshot(config, true);
      let preferences = campaignOnly ? 'unchanged' : attempt(storage, prefs, nextPreferences);
      let campaign = 'unchanged';
      if (!preferencesOnly) {
        const next = snapshot(config, false);
        if (next === UNREAD) campaign = 'unavailable';
        else if (next !== career.snapshot) {
          campaign = checkWrite(storage, career, next);
          if (campaign === null && legacy !== false) {
            // One compatibility exception to clean-lane no writes: before a pure
            // V3 write masks the legacy settings, seed missing V4 with those settings.
            const raw = readRaw(storage, PREFERENCES);
            if (raw === UNREAD) campaign = 'unavailable';
            else if (raw === null) {
              if (legacy === UNREAD || prefs.raw === UNREAD || nextPreferences === UNREAD) campaign = 'unavailable';
              else if (prefs.raw !== null || preferences === 'conflict') campaign = 'conflict';
              else if (preferences === 'unavailable') campaign = 'unavailable';
              else {
                preferences = write(storage, prefs, nextPreferences);
                if (preferences !== 'saved') campaign = preferences;
              }
            } else if (!parseObject(raw)) {
              // Do not discard the fallback when V4 exists but is unreadable as settings.
              campaign = preferences === 'conflict' ? 'conflict' : 'unavailable';
            }
            if (campaign === null) campaign = checkWrite(storage, career, next);
          }
          if (campaign === null) campaign = write(storage, career, next);
          if (campaign === 'saved' || campaign === 'unchanged') legacy = false;
        }
      }
      const status = ['conflict', 'unavailable', 'saved', 'unchanged']
        .find((state) => preferences === state || campaign === state);
      return { status, preferences, campaign };
    },
    /**
     * 关联更新（如换边）同时涉及偏好层和生涯层。先检查两条 lane 的基线，
     * 任一冲突或不可用时都不写；成功写入两条，失败时尽力回滚已写的那条。
     */
    saveLinked(config) {
      const unavailable = { status: 'unavailable', preferences: 'unavailable', campaign: 'unavailable' };
      const nextPreferences = snapshot(config, true);
      const nextCampaign = snapshot(config, false);
      if (nextPreferences === UNREAD || nextCampaign === UNREAD) return unavailable;
      const preferencesRaw = readRaw(storage, PREFERENCES);
      const campaignRaw = readRaw(storage, CAMPAIGN);
      if (preferencesRaw === UNREAD || campaignRaw === UNREAD) return unavailable;
      const preferencesConflict = preferencesRaw !== prefs.raw && preferencesRaw !== nextPreferences;
      const campaignConflict = campaignRaw !== career.raw && campaignRaw !== nextCampaign;
      if (preferencesConflict || campaignConflict) {
        return {
          status: 'conflict',
          preferences: preferencesConflict ? 'conflict' : 'unchanged',
          campaign: campaignConflict ? 'conflict' : 'unchanged',
        };
      }
      const writePreferences = preferencesRaw !== nextPreferences
        && (nextPreferences !== prefs.snapshot || legacy === true);
      const writeCampaign = campaignRaw !== nextCampaign && nextCampaign !== career.snapshot;
      if (writePreferences) {
        try { storage.setItem(PREFERENCES, nextPreferences); }
        catch { return unavailable; }
      }
      if (writeCampaign) {
        try { storage.setItem(CAMPAIGN, nextCampaign); }
        catch {
          if (writePreferences) {
            try {
              if (preferencesRaw === null) storage.removeItem?.(PREFERENCES);
              else storage.setItem(PREFERENCES, preferencesRaw);
            } catch { /* best-effort rollback */ }
          }
          return unavailable;
        }
      }
      committed(prefs, nextPreferences, writePreferences ? nextPreferences : preferencesRaw);
      committed(career, nextCampaign, writeCampaign ? nextCampaign : campaignRaw);
      if (writePreferences || writeCampaign) legacy = false;
      return {
        status: writePreferences || writeCampaign ? 'saved' : 'unchanged',
        preferences: writePreferences ? 'saved' : 'unchanged',
        campaign: writeCampaign ? 'saved' : 'unchanged',
      };
    },
  };
}
