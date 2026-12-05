/**
 * 时间轴总控引擎 (Timeline & Era Meta Engine)
 * 职责：
 * 1. 管理 S6–S9 共 24 个赛事阶段的时间节点切换；
 * 2. 控制赛场英雄出场时间（未上线隐藏 / 官方规则禁用置灰 / 正常可用）与重做当期技能形态；
 * 3. 提供当前阶段的各位置英雄 T 度表（含核弹级高优 T0+）；
 * 4. 输出当前阶段的真实赛场 BP 回合序列（S6 经典 6-Ban 16名额 vs S7–S9 两阶段 10-Ban 20名额）。
 */

export function patchToOrdinal(patchStr) {
  if (typeof patchStr === 'number') return patchStr;
  const [maj, min] = String(patchStr).split('.').map(Number);
  return maj * 100 + (min || 0);
}

/**
 * 获取指定赛段的真实赛场 BP 回合序列（按实际落子窗口组织，双选合并为同一决策回合）
 * @param {'6ban' | '10ban'} draftRule
 */
export function getDraftTurnSequence(draftRule) {
  if (draftRule === '6ban') {
    // S6 经典 6-Ban 一阶段蛇形（共 12 个决策窗口，16 个名额）
    return [
      { turnIndex: 0, phase: 'BAN_1', side: 'BLUE', type: 'BAN', slots: ['B_BAN_1'], label: '蓝方第 1 禁' },
      { turnIndex: 1, phase: 'BAN_1', side: 'RED',  type: 'BAN', slots: ['R_BAN_1'], label: '红方第 1 禁' },
      { turnIndex: 2, phase: 'BAN_1', side: 'BLUE', type: 'BAN', slots: ['B_BAN_2'], label: '蓝方第 2 禁' },
      { turnIndex: 3, phase: 'BAN_1', side: 'RED',  type: 'BAN', slots: ['R_BAN_2'], label: '红方第 2 禁' },
      { turnIndex: 4, phase: 'BAN_1', side: 'BLUE', type: 'BAN', slots: ['B_BAN_3'], label: '蓝方第 3 禁' },
      { turnIndex: 5, phase: 'BAN_1', side: 'RED',  type: 'BAN', slots: ['R_BAN_3'], label: '红方第 3 禁' },
      { turnIndex: 6, phase: 'PICK_1', side: 'BLUE', type: 'PICK', slots: ['B_PICK_1'], label: '蓝方一抢 (B1)' },
      { turnIndex: 7, phase: 'PICK_1', side: 'RED',  type: 'PICK', slots: ['R_PICK_1', 'R_PICK_2'], label: '红方一二楼连选 (R1+R2)' },
      { turnIndex: 8, phase: 'PICK_1', side: 'BLUE', type: 'PICK', slots: ['B_PICK_2', 'B_PICK_3'], label: '蓝方二三楼连选 (B2+B3)' },
      { turnIndex: 9, phase: 'PICK_1', side: 'RED',  type: 'PICK', slots: ['R_PICK_3', 'R_PICK_4'], label: '红方三四楼连选 (R3+R4)' },
      { turnIndex: 10, phase: 'PICK_1', side: 'BLUE', type: 'PICK', slots: ['B_PICK_4', 'B_PICK_5'], label: '蓝方四五楼连选 (B4+B5)' },
      { turnIndex: 11, phase: 'PICK_1', side: 'RED',  type: 'PICK', slots: ['R_PICK_5'], label: '红方五楼 Counter 位 (R5)' },
    ];
  }

  // S7–S9 两阶段 10-Ban 蛇形（共 17 个决策窗口，20 个名额；注意第二阶段红方先禁先选！）
  return [
    // 第一轮禁用（蓝先红后）
    { turnIndex: 0, phase: 'BAN_1', side: 'BLUE', type: 'BAN', slots: ['B_BAN_1'], label: '第一轮 · 蓝方第 1 禁' },
    { turnIndex: 1, phase: 'BAN_1', side: 'RED',  type: 'BAN', slots: ['R_BAN_1'], label: '第一轮 · 红方第 1 禁' },
    { turnIndex: 2, phase: 'BAN_1', side: 'BLUE', type: 'BAN', slots: ['B_BAN_2'], label: '第一轮 · 蓝方第 2 禁' },
    { turnIndex: 3, phase: 'BAN_1', side: 'RED',  type: 'BAN', slots: ['R_BAN_2'], label: '第一轮 · 红方第 2 禁' },
    { turnIndex: 4, phase: 'BAN_1', side: 'BLUE', type: 'BAN', slots: ['B_BAN_3'], label: '第一轮 · 蓝方第 3 禁' },
    { turnIndex: 5, phase: 'BAN_1', side: 'RED',  type: 'BAN', slots: ['R_BAN_3'], label: '第一轮 · 红方第 3 禁' },
    // 第一轮选用（蓝一抢，红单收 R3）
    { turnIndex: 6, phase: 'PICK_1', side: 'BLUE', type: 'PICK', slots: ['B_PICK_1'], label: '第一轮 · 蓝方一抢 (B1)' },
    { turnIndex: 7, phase: 'PICK_1', side: 'RED',  type: 'PICK', slots: ['R_PICK_1', 'R_PICK_2'], label: '第一轮 · 红方连选 (R1+R2)' },
    { turnIndex: 8, phase: 'PICK_1', side: 'BLUE', type: 'PICK', slots: ['B_PICK_2', 'B_PICK_3'], label: '第一轮 · 蓝方连选 (B2+B3)' },
    { turnIndex: 9, phase: 'PICK_1', side: 'RED',  type: 'PICK', slots: ['R_PICK_3'], label: '第一轮 · 红方三楼 (R3)' },
    // 第二轮禁用（先后手反转：红先蓝后！）
    { turnIndex: 10, phase: 'BAN_2', side: 'RED',  type: 'BAN', slots: ['R_BAN_4'], label: '第二轮 · 红方第 4 禁' },
    { turnIndex: 11, phase: 'BAN_2', side: 'BLUE', type: 'BAN', slots: ['B_BAN_4'], label: '第二轮 · 蓝方第 4 禁' },
    { turnIndex: 12, phase: 'BAN_2', side: 'RED',  type: 'BAN', slots: ['R_BAN_5'], label: '第二轮 · 红方第 5 禁' },
    { turnIndex: 13, phase: 'BAN_2', side: 'BLUE', type: 'BAN', slots: ['B_BAN_5'], label: '第二轮 · 蓝方第 5 禁' },
    // 第二轮选用（红先拿 R4，蓝连拿 B4+B5，红留最终 Counter 位 R5）
    { turnIndex: 14, phase: 'PICK_2', side: 'RED',  type: 'PICK', slots: ['R_PICK_4'], label: '第二轮 · 红方四楼先选 (R4)' },
    { turnIndex: 15, phase: 'PICK_2', side: 'BLUE', type: 'PICK', slots: ['B_PICK_4', 'B_PICK_5'], label: '第二轮 · 蓝方尾轮连选 (B4+B5)' },
    { turnIndex: 16, phase: 'PICK_2', side: 'RED',  type: 'PICK', slots: ['R_PICK_5'], label: '第二轮 · 红方最终 Counter 位 (R5)' },
  ];
}

/**
 * 解析某个英雄在指定补丁序号下的当期真实技能形态
 */
export function resolveChampionEraForm(champion, patchOrdinal) {
  const forms = champion.era_forms || [];
  const matched = forms.find((f) => patchOrdinal >= f.from && patchOrdinal <= f.to);
  if (matched) return matched;
  return forms[forms.length - 1] || { form: champion.name_cn, note: '' };
}

/**
 * 根据选定的时间轴阶段，生成全英雄池的出场可用性、重做形态与阶段 T 度视图
 */
export function buildStageChampionPool(championsDict, stageMeta) {
  const patchOrd = stageMeta.patch_ordinal ?? patchToOrdinal(stageMeta.patch);
  const disabledSet = new Set(stageMeta.event_disabled || []);
  const nuclearSet = new Set(stageMeta.observed_nuclear_bans || []);

  // 构建分位置与最高 T 度反向索引
  const roleTierLookup = {};
  const bestTierRank = {};
  const TIER_ORDER = { 'T0+': 0, T0: 1, T1: 2, T2: 3, T3: 4 };

  for (const [role, tiersObj] of Object.entries(stageMeta.tiers || {})) {
    for (const [tierLabel, ids] of Object.entries(tiersObj)) {
      for (const id of ids) {
        if (!roleTierLookup[id]) roleTierLookup[id] = {};
        const effectiveTier = nuclearSet.has(id) && tierLabel === 'T0' ? 'T0+' : tierLabel;
        roleTierLookup[id][role] = effectiveTier;
        if (bestTierRank[id] === undefined || TIER_ORDER[effectiveTier] < TIER_ORDER[bestTierRank[id]]) {
          bestTierRank[id] = effectiveTier;
        }
      }
    }
  }

  const available = [];
  const eventDisabled = [];
  const unreleased = [];
  const byId = {};

  for (const champ of Object.values(championsDict)) {
    if (champ.release_ordinal > patchOrd) {
      const item = { ...champ, status: 'NOT_RELEASED' };
      unreleased.push(item);
      byId[champ.id] = item;
      continue;
    }

    const eraForm = resolveChampionEraForm(champ, patchOrd);
    const isEventDisabled = disabledSet.has(champ.id);
    const topTier = isEventDisabled
      ? 'DISABLED'
      : bestTierRank[champ.id] || (nuclearSet.has(champ.id) ? 'T0+' : 'T3');

    const enriched = {
      ...champ,
      status: isEventDisabled ? 'EVENT_DISABLED' : 'AVAILABLE',
      disabled_reason: isEventDisabled ? `${stageMeta.stage_name} 官方规则默认禁用` : null,
      active_form: eraForm.form,
      active_form_note: eraForm.note,
      is_nuclear_threat: nuclearSet.has(champ.id),
      best_tier: topTier,
      role_tiers: roleTierLookup[champ.id] || {},
    };

    byId[champ.id] = enriched;
    if (isEventDisabled) {
      eventDisabled.push(enriched);
    } else {
      available.push(enriched);
    }
  }

  // 按 T 度优先级与英文 ID 稳定排序
  available.sort((a, b) => {
    const ra = TIER_ORDER[a.best_tier] ?? 9;
    const rb = TIER_ORDER[b.best_tier] ?? 9;
    return ra !== rb ? ra - rb : a.id.localeCompare(b.id);
  });

  return {
    stage: stageMeta,
    draftTurns: getDraftTurnSequence(stageMeta.draft_rule),
    availableCount: available.length,
    eventDisabledCount: eventDisabled.length,
    unreleasedCount: unreleased.length,
    available,
    eventDisabled,
    unreleased,
    byId,
  };
}
