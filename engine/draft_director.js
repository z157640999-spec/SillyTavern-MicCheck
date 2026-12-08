import {
  ROLES, SIDES, applyFinalAssignmentForSide, commitTurnAction, completeBPBoard,
  getControllerForSide, getCurrentTurn, isSpectatorCricketMode,
} from './bp_board_state.js';
import { computeSmartFallbackMove, requestAICoachMove, requestFinalSwapForSide } from './ai_coach_client.js';
import { requestSessionDecisionForSide } from './session_opponent.js';

async function withCancellation(signal, work) {
  signal.throwIfAborted();
  let onAbort;
  const canceled = new Promise((_, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    return await Promise.race([canceled, Promise.resolve().then(() => {
      signal.throwIfAborted();
      return work();
    })]);
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}

function delay(ms, signal) {
  if (!ms) return Promise.resolve();
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve(); }, ms);
    const onAbort = () => { clearTimeout(timer); reject(signal.reason); };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/** Sequences coaches without granting either one control of the other side or private contexts. */
export class DraftDirector {
  #task = null;
  #disposed = false;

  constructor({ board, channels = {}, enableChannelB = false, thinkingMode = null, pace = 0, onUpdate = () => {} }) {
    this.board = board;
    this.channels = channels;
    this.enableChannelB = enableChannelB;
    this.thinkingMode = thinkingMode === 'fast' || thinkingMode === 'strategic' ? thinkingMode : null;
    const requestedPace = Number(pace?.delayMs ?? pace);
    this.pace = Number.isFinite(requestedPace) ? Math.max(0, requestedPace) : 0;
    this.onUpdate = onUpdate;
    this.paused = true;
    this.busy = false;
    this.error = '';
    this.actingSide = null;
  }

  #emit() {
    this.onUpdate({ board: this.board, paused: this.paused, busy: this.busy, error: this.error, actingSide: this.actingSide });
  }

  #cancelTask() {
    const previous = this.#task;
    this.#task = null;
    this.busy = false;
    this.actingSide = null;
    previous?.controller.abort(new DOMException('对弈已暂停或退出。', 'AbortError'));
  }

  play() {
    if (this.#disposed) return Promise.resolve(false);
    this.paused = false;
    this.#emit();
    return this.advance();
  }

  pause() {
    if (this.#disposed) return;
    this.paused = true;
    this.#cancelTask();
    this.#emit();
  }

  dispose() {
    if (this.#disposed) return;
    this.#disposed = true;
    this.paused = true;
    this.#cancelTask();
  }

  step({ useLocal = false } = {}) {
    if (this.#disposed || this.busy) return Promise.resolve(false);
    this.paused = true;
    return this.#run({ useLocal, continuous: false });
  }

  advance() {
    if (this.#disposed || this.paused || this.busy) return Promise.resolve(false);
    return this.#run({ useLocal: false, continuous: true });
  }

  #nextAction() {
    const { board } = this;
    const turn = getCurrentTurn(board);
    if (turn) return getControllerForSide(board, turn.side) === 'HUMAN' ? null : { type: 'move', sides: [turn.side] };
    if (board.phase !== 'SWAP') return null;
    const sides = SIDES.filter((side) => getControllerForSide(board, side) !== 'HUMAN' && !board.swapResolved?.[side]);
    return sides.length || isSpectatorCricketMode(board) ? { type: 'swap', sides } : null;
  }

  #controllerConfig(side, useLocal) {
    const controller = useLocal ? 'LOCAL_SMART' : getControllerForSide(this.board, side);
    const modePatch = this.thinkingMode ? { thinkingMode: this.thinkingMode } : {};
    switch (controller) {
      case 'LOCAL_SMART': return { mode: 'local_smart' };
      case 'SILLYTAVERN': return { mode: 'sillytavern', ...modePatch };
      case 'SESSION_BRIDGE': return { mode: 'session_bridge' };
      case 'OPENAI_A': return { ...this.channels.A, mode: 'openai_compat', ...modePatch };
      case 'OPENAI_B': return { ...this.channels[this.enableChannelB ? 'B' : 'A'], mode: 'openai_compat', ...modePatch };
      default: throw new Error('该方未配置可用的 AI 棋手');
    }
  }

  async #resolveMove(side, useLocal, signal) {
    const config = this.#controllerConfig(side, useLocal);
    if (config.mode === 'session_bridge') return requestSessionDecisionForSide(this.board, side, { signal });
    if (config.mode === 'local_smart') {
      const move = computeSmartFallbackMove(this.board, side);
      return useLocal ? { ...move, coachReasoning: `本机策略代为落子：${move.coachReasoning}` } : move;
    }
    return requestAICoachMove(this.board, side, config, { signal });
  }

  async #resolveSwap(side, useLocal, signal) {
    const config = this.#controllerConfig(side, useLocal);
    if (config.mode === 'session_bridge') {
      const move = await requestSessionDecisionForSide(this.board, side, { signal });
      return {
        roleMap: Object.fromEntries(ROLES.map((role, index) => [role, move.championIds[index]])),
        swapExplanation: move.coachReasoning,
      };
    }
    const move = await requestFinalSwapForSide(this.board, side, config, { signal });
    return useLocal ? { ...move, swapExplanation: `本机策略代为落位：${move.swapExplanation}` } : move;
  }

  async #run({ useLocal, continuous }) {
    const action = this.#nextAction();
    if (!action) return false;
    const { board } = this;
    const phase = board.phase;
    const cursor = board.turnCursor;
    const controller = new AbortController();
    const { signal } = controller;
    const task = { controller };
    const current = () => this.#task === task && !signal.aborted && board.phase === phase && board.turnCursor === cursor;
    this.#task = task;
    this.busy = true;
    this.error = '';
    this.actingSide = action.sides[0] ?? null;
    this.#emit();
    let moved = false;
    try {
      if (continuous && action.type === 'move') await delay(this.pace, signal);
      if (!current()) return false;
      if (action.type === 'move') {
        const move = await withCancellation(signal, () => this.#resolveMove(action.sides[0], useLocal, signal));
        if (!current()) return false;
        commitTurnAction(board, { championIds: move.championIds, hiddenCoachReasoning: move.coachReasoning });
      } else {
        const answers = [];
        for (const side of action.sides) {
          if (!current()) return false;
          if (this.actingSide !== side) { this.actingSide = side; this.#emit(); }
          answers.push([side, await withCancellation(signal, () => this.#resolveSwap(side, useLocal, signal))]);
        }
        if (!current()) return false;
        // Do not reveal a partial answer or provide it to the other side's model.
        for (const [side, result] of answers) {
          applyFinalAssignmentForSide(board, side, result.roleMap, result.swapExplanation);
        }
        if (isSpectatorCricketMode(board) && SIDES.every((side) => board.swapResolved?.[side])) completeBPBoard(board);
      }
      moved = true;
    } catch (error) {
      if (this.#task === task && !signal.aborted) this.error = error?.message || String(error || 'AI 请求失败');
    } finally {
      if (this.#task === task) {
        this.#task = null;
        this.busy = false;
        this.actingSide = null;
        this.#emit();
      }
    }
    // Playback may have been enabled while a single step was waiting for a coach.
    if (moved && !this.paused && !this.#disposed) void this.advance();
    return moved;
  }
}
