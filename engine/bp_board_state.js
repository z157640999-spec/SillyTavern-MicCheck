/**
 * BP 棋盘纯状态机与落子合法性裁判 (1v1 Chess-Style BP State Machine)
 */

export const SIDES = ['BLUE', 'RED'];
export const CONTROLLERS = ['HUMAN', 'OPENAI_A', 'OPENAI_B', 'SILLYTAVERN', 'LOCAL_SMART', 'SESSION_BRIDGE'];
export const ROLES = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];
export const getOtherSide = (side) => side === 'BLUE' ? 'RED' : 'BLUE';
export const ROLE_LABELS_CN = {
  Top: '上单',
  Jungle: '打野',
  Mid: '中单',
  ADC: '下路',
  Support: '辅助',
};

// A career protagonist is a player, not a fixed color. Never narrate another player as them.
export function resolveMatchPerspective(povConfig, protagonist, blueTeam, redTeam) {
  if (!povConfig?.enabled || !protagonist?.ign) return povConfig;
  const ign = String(protagonist.ign).trim().toLowerCase();
  const starters = [["BLUE", blueTeam], ["RED", redTeam]].flatMap(([side, team]) => ROLES.flatMap((role) => {
    const player = team?.players?.[role];
    return player?.isCustomProtagonist === true && String(player.ign).trim().toLowerCase() === ign ? [{ side, role }] : [];
  }));
  return starters.length === 1 ? { ...povConfig, ...starters[0] } : { ...povConfig, enabled: false };
}

/**
 * 初始化一盘新的 BP 棋局状态
 */
export function createBPBoardState({ stagePool, userSide = 'BLUE', blueTeam, redTeam, povRole = 'Mid', controllers, povConfig, seriesContext = null }) {
  const legacyUser = SIDES.includes(userSide) ? userSide : 'BLUE';
  const configured = Object.fromEntries(SIDES.map((side) => [
    side, CONTROLLERS.includes(controllers?.[side]) ? controllers[side] : side === legacyUser ? 'HUMAN' : 'OPENAI_A',
  ]));
  const humans = SIDES.filter((side) => configured[side] === 'HUMAN');
  const perspective = {
    enabled: povConfig?.enabled ?? humans.length > 0,
    side: SIDES.includes(povConfig?.side) ? povConfig.side : humans.length === 1 ? humans[0] : legacyUser,
    role: ROLES.includes(povConfig?.role) ? povConfig.role : ROLES.includes(povRole) ? povRole : 'Mid',
  };
  const compatibilityUser = humans.length === 1 ? humans[0] : perspective.side;
  const is6Ban = stagePool.stage.draft_rule === '6ban';
  const banCount = is6Ban ? 3 : 5;

  const makeTeamSlots = (team, sidePrefix) =>
    ROLES.map((role, idx) => ({
      slotIndex: idx,
      pickSlotId: `${sidePrefix}_PICK_${idx + 1}`,
      assignedRole: role, // 1L~5L 默认对应 Top/Jg/Mid/ADC/Sup，在终局交换阶段落位英雄
      ign: team.players?.[role]?.ign || `${sidePrefix}${idx + 1}`,
      ovr: team.players?.[role]?.ovr || 85,
      signatures: team.players?.[role]?.signatures || [],
      hoverChampId: null,
      lockedChampId: null,
    }));

  return {
    stagePool,
    controllers: configured,
    povConfig: perspective,
    // v2 compatibility only; controller-aware code must use controllers instead.
    userSide: compatibilityUser,
    aiSide: getOtherSide(compatibilityUser),
    povRole: perspective.role,
    blueTeam: { ...blueTeam },
    redTeam: { ...redTeam },
    bans: {
      BLUE: new Array(banCount).fill(null),
      RED: new Array(banCount).fill(null),
    },
    slots: {
      BLUE: makeTeamSlots(blueTeam, 'B'),
      RED: makeTeamSlots(redTeam, 'R'),
    },
    turns: stagePool.draftTurns,
    turnCursor: 0,
    phase: 'DRAFTING', // 'DRAFTING' | 'SWAP' | 'COMPLETE'
    pendingSelections: [], // 当前回合预亮（Hover）的英雄 ID 列表（长度 <= 当前回合所需名额数）
    pendingNote: '',       // 玩家可选填写的本手落子意图备注
    usedChampionIds: new Set(),
    history: [],           // 逐步棋谱记录
    swapNotes: { BLUE: '', RED: '' },
    swapResolved: { BLUE: false, RED: false },
    opponentSwapNote: '',  // v2 compatibility
    seriesContext: seriesContext ? structuredClone(seriesContext) : null,
  };
}

export function getControllerForSide(state, side) {
  if (!SIDES.includes(side)) return null;
  return state.controllers?.[side] ?? (side === state.userSide ? 'HUMAN' : 'OPENAI_A');
}

export function getTeamForSide(state, side) {
  return side === 'BLUE' ? state.blueTeam : side === 'RED' ? state.redTeam : null;
}

export function isHumanTurn(state) {
  return getControllerForSide(state, getCurrentTurn(state)?.side) === 'HUMAN';
}

export function isSpectatorCricketMode(state) {
  return SIDES.every((side) => getControllerForSide(state, side) !== 'HUMAN');
}

/** During SWAP, the opponent only sees original public picks, never the current private slot order. */
export function getPublicDraftPicks(state, side) {
  const picks = state.history.filter((entry) => entry.side === side && entry.type === 'PICK')
    .flatMap((entry) => entry.championIds);
  if (picks.length) return picks;
  // v2/synthetic states without draft history still expose only an unordered set of heroes.
  return (state.slots[side] ?? []).map(({ lockedChampId }) => lockedChampId).filter(Boolean).sort();
}

export function getCurrentTurn(state) {
  if (state.phase !== 'DRAFTING') return null;
  return state.turns[state.turnCursor] || null;
}

export function isChampionSelectable(state, champId) {
  const info = state.stagePool.byId[champId];
  if (!info || info.status !== 'AVAILABLE') return false;
  if (state.usedChampionIds.has(champId)) return false;
  return true;
}

/**
 * 玩家在当前我方回合点击英雄头像进行预亮（Hover / 取消预亮）
 */
export function toggleHoverSelection(state, champId) {
  const turn = getCurrentTurn(state);
  if (!turn || !isHumanTurn(state)) return state;
  if (!isChampionSelectable(state, champId)) return state;

  const needed = turn.slots.length;
  const idx = state.pendingSelections.indexOf(champId);

  if (idx >= 0) {
    state.pendingSelections.splice(idx, 1);
  } else {
    if (needed === 1) {
      state.pendingSelections = [champId];
    } else if (state.pendingSelections.length < needed) {
      state.pendingSelections.push(champId);
    } else {
      // 双选已满2个时，替换最后一个预亮英雄，手感与游戏客户端一致
      state.pendingSelections[needed - 1] = champId;
    }
  }

  syncHoverToSlots(state, turn, state.pendingSelections);
  return state;
}

/**
 * 将预亮英雄同步映射到选手选人槽位（供 UI 实时显示呼吸灯预选原画）
 */
export function syncHoverToSlots(state, turn, hoverIds) {
  for (const side of ['BLUE', 'RED']) {
    for (const s of state.slots[side]) s.hoverChampId = null;
  }
  if (!turn || turn.type !== 'PICK') return;
  const teamSlots = state.slots[turn.side];
  turn.slots.forEach((slotCode, i) => {
    const slotNum = Number(slotCode.split('_').pop()) - 1;
    if (teamSlots[slotNum]) {
      teamSlots[slotNum].hoverChampId = hoverIds[i] || null;
    }
  });
}

/**
 * 正式提交当前回合的禁用或选用落子（玩家与线上对手 API 共用同一严格裁判）
 */
export function commitTurnAction(state, { championIds, publicNote = '', hiddenCoachReasoning = '' }) {
  const turn = getCurrentTurn(state);
  if (!turn) throw new Error('当前不在 BP 选禁阶段');

  const needed = turn.slots.length;
  if (!Array.isArray(championIds) || championIds.length !== needed) {
    throw new Error(`回合 [${turn.label}] 需要提交 ${needed} 名英雄，实际收到 ${championIds?.length || 0} 名`);
  }

  const uniqueCheck = new Set(championIds);
  if (uniqueCheck.size !== championIds.length) {
    throw new Error('同一回合不能重复选择相同英雄');
  }

  for (const cid of championIds) {
    const info = typeof cid === 'string' && Object.hasOwn(state.stagePool.byId, cid) ? state.stagePool.byId[cid] : null;
    if (!info) throw new Error(`未知英雄 ID: ${cid}`);
    if (info.status === 'NOT_RELEASED') {
      throw new Error(`违规串台拦截：${info.name_cn}(${cid}) 在当前版本 ${state.stagePool.stage.patch} 尚未上线！`);
    }
    if (info.status === 'EVENT_DISABLED') {
      throw new Error(`赛事规则拦截：${info.name_cn}(${cid}) 在本赛事中被官方默认禁用！`);
    }
    if (state.usedChampionIds.has(cid)) {
      throw new Error(`重复禁选拦截：${info.name_cn}(${cid}) 已经被禁用或选用！`);
    }
  }

  // 写入棋盘槽位
  championIds.forEach((cid, i) => {
    state.usedChampionIds.add(cid);
    const slotCode = turn.slots[i]; // e.g., 'B_BAN_1' or 'R_PICK_2'
    const slotNum = Number(slotCode.split('_').pop()) - 1;
    if (turn.type === 'BAN') {
      state.bans[turn.side][slotNum] = cid;
    } else {
      state.slots[turn.side][slotNum].hoverChampId = null;
      state.slots[turn.side][slotNum].lockedChampId = cid;
    }
  });

  state.history.push({
    turnIndex: turn.turnIndex,
    phase: turn.phase,
    side: turn.side,
    type: turn.type,
    slots: [...turn.slots],
    label: turn.label,
    championIds: [...championIds],
    publicNote: publicNote.trim(),
    hiddenCoachReasoning: hiddenCoachReasoning.trim(),
  });

  state.pendingSelections = [];
  state.pendingNote = '';
  state.turnCursor += 1;

  if (state.turnCursor >= state.turns.length) {
    state.phase = 'SWAP';
  }

  return state;
}

/**
 * 交换同队两名选手手中的锁定英雄（对应客户端最后20秒英雄互换按钮）
 */
export function swapSideChampions(state, side, slotIdxA, slotIdxB) {
  if (state.phase !== 'SWAP') return state;
  const list = state.slots[side];
  if (!list?.[slotIdxA] || !list[slotIdxB] || slotIdxA === slotIdxB) return state;
  const tmp = list[slotIdxA].lockedChampId;
  list[slotIdxA].lockedChampId = list[slotIdxB].lockedChampId;
  list[slotIdxB].lockedChampId = tmp;
  return state;
}

/**
 * 应用对手 AI 最终确认的五位置英雄归属（确保对手最终落位是原锁定5英雄的合法排列）
 */
export function applyFinalAssignmentForSide(state, side, roleMap, swapExplanation = '') {
  const slots = state.slots[side];
  if (state.phase !== 'SWAP' || !SIDES.includes(side) || !slots || !roleMap) return state;
  const locked = new Set(slots.map((slot) => slot.lockedChampId));
  const proposed = ROLES.map((role) => Object.hasOwn(roleMap, role) ? roleMap[role] : null);
  if (new Set(proposed).size !== ROLES.length || proposed.some((id) => typeof id !== 'string' || !locked.has(id))) return state;
  slots.forEach((slot, idx) => { slot.lockedChampId = proposed[idx]; });
  (state.swapResolved ??= {})[side] = true;
  (state.swapNotes ??= {})[side] = String(swapExplanation || '');
  if (side === state.aiSide) state.opponentSwapNote = state.swapNotes[side];
  return state;
}

export function applyAiFinalAssignment(state, roleMap, swapExplanation = '') {
  return applyFinalAssignmentForSide(state, state.aiSide, roleMap, swapExplanation);
}

export function completeBPBoard(state) {
  state.phase = 'COMPLETE';
  return state;
}
