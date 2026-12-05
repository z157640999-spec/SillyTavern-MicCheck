// 预设可出现在代表阵容有效的赛段；这不是赛事参赛队名单。
export const PRESET_REGIONS = Object.freeze({
  LPL: 'LPL · 中国大陆',
  LCK: 'LCK · 韩国',
  EU: 'EU LCS / LEC · 欧洲',
  NA: 'NA LCS / LCS · 北美',
  LMS: 'LMS · 港澳台',
  VCS: 'VCS · 越南',
  WILDCARD: '其他外卡赛区',
});

export function isPresetActiveOnDate(preset, dateStr) {
  const d = String(dateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return true;
  if (preset.active_from && d < preset.active_from) return false;
  if (preset.active_to && d > preset.active_to) return false;
  return true;
}

export function isPresetAvailable(preset, stage, currentDate = null) {
  const stageYear = String(2010 + Number(String(stage?.season || '').slice(1)));
  const dateMatchesSeason = typeof currentDate === 'string' && currentDate.startsWith(`${stageYear}-`);
  if (dateMatchesSeason && (preset.active_from || preset.active_to)) {
    return isPresetActiveOnDate(preset, currentDate);
  }
  return preset.season === stage.season && (!preset.stage_ids || preset.stage_ids.includes(stage.id));
}

export function groupWorldbookPresets(presets, stage, showCrossEra = false, currentDate = null) {
  const groups = new Map();
  const seenKey = new Map();
  for (const preset of presets) {
    if (!showCrossEra && !isPresetAvailable(preset, stage, currentDate)) continue;
    if (!showCrossEra && currentDate) {
      const k = `${preset.region}:${preset.team_tag.toLowerCase()}`;
      const existing = seenKey.get(k);
      if (existing) {
        const curMatchesStage = !preset.stage_ids || preset.stage_ids.includes(stage.id);
        const oldMatchesStage = !existing.stage_ids || existing.stage_ids.includes(stage.id);
        if (curMatchesStage && !oldMatchesStage) {
          const arr = groups.get(preset.region);
          const idx = arr.indexOf(existing);
          if (idx >= 0) arr[idx] = preset;
          seenKey.set(k, preset);
        }
        continue;
      }
      seenKey.set(k, preset);
    }
    if (!groups.has(preset.region)) groups.set(preset.region, []);
    groups.get(preset.region).push(preset);
  }
  const regions = [...Object.keys(PRESET_REGIONS), ...[...groups.keys()].filter((r) => !Object.hasOwn(PRESET_REGIONS, r))];
  return regions.filter((region) => groups.has(region)).map((region) => ({
    region,
    label: PRESET_REGIONS[region] || region,
    presets: groups.get(region).sort((a, b) =>
      a.season.localeCompare(b.season) || a.team_tag.localeCompare(b.team_tag, 'en') || a.preset_id.localeCompare(b.preset_id),
    ),
  }));
}
