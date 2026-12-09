import { getCurrentTurn, getOtherSide, getTeamForSide, getPublicDraftPicks, isChampionSelectable, ROLES } from './bp_board_state.js';
import { getStageSignatures, getStageWorldbook } from './stage_team_profile.js';

const BRIDGE_PATH = '/__miccheck/bridge';

export async function isSessionOpponentAvailable() {
  if (!['localhost', '127.0.0.1'].includes(globalThis.location?.hostname)) return false;
  try {
    const result = await fetch(`${BRIDGE_PATH}/status`, { cache: 'no-store' });
    return result.ok && (await result.json()).enabled === true;
  } catch {
    return false;
  }
}

function summarizeTeam(stagePool, team) {
  return {
    tag: team?.team_tag || '',
    name: team?.team_name || '',
    coach: team?.coach_name || '',
    worldbook: getStageWorldbook(stagePool, team?.worldbook_entry).slice(0, 2500),
    players: Object.fromEntries(ROLES.map((role) => {
      const player = team?.players?.[role] || {};
      return [role, { ign: player.ign || role, signatures: getStageSignatures(stagePool, player.signatures).slice(0, 12) }];
    })),
  };
}

export async function requestSessionDecision(board, signal) {
  return requestSessionDecisionForSide(board, board.aiSide, { signal });
}

export async function requestSessionDecisionForSide(board, side, { signal } = {}) {
  signal?.throwIfAborted();
  const turn = getCurrentTurn(board);
  const swapping = board.phase === 'SWAP';
  const actingTeam = getTeamForSide(board, side);
  if (!actingTeam || (!swapping && (!turn || turn.side !== side))) throw new Error('当前不是该方回合');
  const otherSide = getOtherSide(side);
  const ownPicks = (board.slots?.[side] || []).map((slot) => slot?.lockedChampId).filter(Boolean);
  const champions = swapping ? ownPicks.map((id) => board.stagePool?.byId?.[id]).filter(Boolean) :
    (board.stagePool?.available || []).filter((champion) => isChampionSelectable(board, champion.id));
  const { stage } = board.stagePool;
  const request = {
    kind: swapping ? 'swap' : 'move',
    turn: { label: swapping ? '对手分路落位（上／野／中／下／辅）' : turn.label, side, type: swapping ? 'SWAP' : turn.type, count: swapping ? 5 : turn.slots.length },
    legalIds: champions.map((champion) => champion.id),
    context: {
      stage: { id: stage.id, name: stage.stage_name, patch: stage.patch, rule: stage.draft_rule },
      opponent: summarizeTeam(board.stagePool, actingTeam),
      player: summarizeTeam(board.stagePool, getTeamForSide(board, otherSide)),
      history: board.history.map((h) => ({ side: h.side, phase: h.phase, type: h.type, ids: h.championIds })),
      opponentPicks: ownPicks, playerPicks: getPublicDraftPicks(board, otherSide),
      tierHighlights: champions.filter((c) => swapping || ['T0+', 'T0', 'T1'].includes(c.best_tier))
        .map((c) => [c.id, c.name_cn, c.best_tier, c.roles]),
    },
  };
  // Only game context above is transmitted; no settings, credentials, browser state, or Tavern messages.
  const response = await fetch(`${BRIDGE_PATH}/turn`, {
    method: 'POST', headers: { 'X-MicCheck-Bridge': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify(request), signal, cache: 'no-store',
  });
  signal?.throwIfAborted();
  const move = await response.json().catch(() => ({}));
  signal?.throwIfAborted();
  if (response.status === 504) throw new Error('大肥龙暂未回手。可以重试，或本手改用本地模拟。');
  if (!response.ok) throw new Error(move.error || '本机对手桥未响应，可重试或改用本地模拟。');
  if (!Array.isArray(move.championIds) || move.championIds.length !== request.turn.count ||
      new Set(move.championIds).size !== request.turn.count ||
      !move.championIds.every((id) => request.legalIds.includes(id))) {
    throw new Error('对手桥返回了非法落子，请重试。');
  }
  return move;
}
