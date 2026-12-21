import { patchToOrdinal, resolveActiveRiftMechanics } from '../timeline_rules.js';
import { ROLES, combatProfile, displayStats, phaseAt, pressure, teamValue, visibleGold } from './economy.js';
import { normalizePlan, makeOptions, selectAction } from './tactics.js';
import { createMap, objectiveWindows } from './objectives.js';
import { settle } from './resolve.js';
import { compilePowerProfiles } from './power_model.js';

const SIDES = ['BLUE', 'RED'];
const both = fn => ({ BLUE: fn('BLUE'), RED: fn('RED') });

function readLineup(board, side, key, options, patch, used, profileFor) {
  const slots = board.slots?.[side];
  if (!Array.isArray(slots) || slots.length !== 5) throw new Error(`${side} 阵容不完整`);
  const players = ROLES.map(role => {
    const slot = slots.find(s => s?.assignedRole === role);
    const champId = slot?.lockedChampId;
    const champ = board.stagePool.byId?.[champId];
    if (typeof champId !== 'string' || !champId || !champ || champ.status !== 'AVAILABLE' || used.has(champId)) {
      throw new Error(`${side} ${role} 缺少合法且唯一的锁定英雄`);
    }
    used.add(champId);
    const ovr = slot.ovr == null || slot.ovr === '' ? 85 : Number(slot.ovr);
    if (!Number.isFinite(ovr) || ovr < 0 || ovr > 100) throw new Error('选手 OVR 越界');
    const curve = options.curves?.[side]?.[role];
    return {
      champId, champName: String(champ.name_cn ?? champId), role, ign: String(slot.ign ?? ''), ovr,
      form: champ.active_form, profile: profileFor(champId, role, champ.active_form),
      keystoneId: slot.loadout?.keystoneId ?? slot.loadout?.runes?.keystone,
      ...combatProfile(role, champId, champ.role_tiers?.[role], curve),
      value: 500, study: 0, impact: 0,
    };
  });
  return {
    key, players, plan: normalizePlan(options.plans?.[side] ?? {}, patch), routeCut: false,
    progress: 0, dragons: 0, claims: [], offered: [], siegeUntil: 0, heraldUntil: 0, elderUntil: 0,
  };
}

function scoreboard(team) {
  const players = team.players.map(p => ({
    role: p.role, ign: p.ign, champId: p.champId, champName: p.champName, ...displayStats(p),
  }));
  return { players, gold: visibleGold(team), progress: team.progress, dragons: team.dragons, claims: [...team.claims] };
}

/**
 * 基于 COMPLETE 棋盘创建一小局，不回写 BP、系列赛或日历。无网络、无 DOM。
 * snapshot() 给观众；choices(side) 只给该方。两方独立取牌后同时调用一次
 * step(turnKey, { BLUE: 'AU', RED: 'AUTO' })。同一场的 runId 由调用方确定。
 * setPlan(side, plan) 替换该方计划并使旧 turnKey 失效，不重抽机会。
 * 选传 options.powerProfiles 启用发力档案。step 的第三参数是本轮可信交锋快照，不能由玩家行动提供：
 * { atSec: 650, A: { Top: { stacks: { nasusQ: 120 } }, ADC: { spentGold, coreItems, ultReady } }, B: {...} }。
 * A/B 是系列赛身份而非颜色。stacks 是该英雄当前总量，单位由档案约定，如 Q 累计伤害而非补刀数。
 * 未传不猜层数、装备或大招状态；回放需携带同一档案与逐轮快照。
 */
export function createMatch(board, options = {}) {
  if (board?.phase !== 'COMPLETE') throw new Error('须先完成 BP 和分路交换');
  const stage = board.stagePool?.stage;
  if (!stage || (!stage.patch && !stage.currentDate)) throw new Error('缺少赛事版本');
  const version = resolveActiveRiftMechanics(stage.currentDate, stage).effectivePatch;
  const patch = patchToOrdinal(version);
  if (!Number.isFinite(patch) || patch < 524 || patch > 924.5) throw new Error('对战仅支持 S6–S9');
  const { seed = 1, runId = 'local', mistakes = true, spotlights = true } = options;
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('seed 必须是无符号 32 位整数');
  if (typeof runId !== 'string' || !runId.length || typeof mistakes !== 'boolean' || typeof spotlights !== 'boolean') {
    throw new Error('无效对战配置');
  }
  const sides = { ...(options.currentSides ?? board.seriesContext?.currentSides ?? { BLUE: 'A', RED: 'B' }) };
  if (!['A', 'B'].includes(sides.BLUE) || !['A', 'B'].includes(sides.RED) || sides.BLUE === sides.RED) {
    throw new Error('双方须各绑定一个 A/B 身份');
  }
  const color = key => key === null ? null : key === sides.BLUE ? 'BLUE' : 'RED';
  const teams = {}, map = createMap(patch), used = new Set();
  const profileFor = compilePowerProfiles(options.powerProfiles ?? [], patch, stage.currentDate);
  for (const side of SIDES) teams[sides[side]] = readLineup(board, side, sides[side], options, patch, used, profileFor);
  const timeline = [];
  let minute = 0, turn = 1, revision = 0, lastLeader = null, winningSide = null;
  const checkSide = side => { if (!SIDES.includes(side)) throw new Error('阵营无效'); };
  const checkLive = () => { if (winningSide) throw new Error('小局已经结束'); };

  function prepare() {
    const phase = phaseAt(minute);
    const leader = pressure(lastLeader, teamValue(teams.A) - teamValue(teams.B), phase);
    const windows = objectiveWindows(map, phase);
    const keyTurn = phase.final ? 'FINAL' : !minute ? 'OPENING'
      : !map.firstHeraldSeen && windows.some(o => o.kind === 'HERALD') ? 'HERALD' : null;
    const frame = { ...phase, leader, windows, keyTurn, turn, turnKey: `${runId}:${turn}:${revision}` };
    const offers = {
      A: makeOptions(teams.A, teams.B, frame, seed, spotlights),
      B: makeOptions(teams.B, teams.A, frame, seed, spotlights),
    };
    return { frame, offers };
  }
  let ready = prepare();

  function snapshot() {
    const f = ready?.frame;
    return {
      patch: version, minute, completedTurns: timeline.length, winningSide,
      teams: both(side => scoreboard(teams[sides[side]])),
      next: !f ? null : { turn, turnKey: f.turnKey, end: f.end, phase: f.phase,
        keyTurn: f.keyTurn, attacker: color(f.leader), windows: f.windows.map(o => ({ ...o })) },
    };
  }

  function choices(side) {
    checkLive();
    checkSide(side);
    return { turnKey: ready.frame.turnKey, ...structuredClone(ready.offers[sides[side]]) };
  }

  function setPlan(side, plan) {
    checkLive();
    checkSide(side);
    const team = teams[sides[side]];
    team.plan = normalizePlan(plan, patch);
    team.routeCut = false;
    revision++;
    ready = prepare();
    return choices(side);
  }

  function step(turnKey, decisions, combatState) {
    checkLive();
    const { frame, offers } = ready;
    if (turnKey !== frame.turnKey) throw new Error('过期或重复的回合');
    const actions = {};
    // 两侧动作全部验证完成才入账，不向先提交的一方揭示另一方意图。
    for (const side of SIDES) actions[sides[side]] = selectAction(offers[sides[side]], decisions?.[side]);
    const outcome = settle(teams, map, frame, actions, offers, { seed, mistakes, combatState });
    const event = {
      turn, start: minute, end: frame.end, phase: frame.phase, keyTurn: frame.keyTurn, kind: outcome.kind,
      attacker: color(frame.leader), winner: color(outcome.winner), progress: outcome.progress,
      objective: outcome.objective,
      sides: both(side => {
        const k = sides[side];
        return {
          action: actions[k].base ?? actions[k].id, performer: outcome.performers[k] ?? null,
          spotlight: outcome.spotlights[k] ?? null, transfer: outcome.transfers[k] ?? null,
          gold: visibleGold(teams[k]),
        };
      }),
    };
    timeline.push(event);
    if (frame.keyTurn === 'HERALD') map.firstHeraldSeen = true;
    lastLeader = frame.leader;
    minute = frame.end;
    turn++;
    if (outcome.winner && teams[outcome.winner].progress === 6) winningSide = color(outcome.winner);
    ready = winningSide ? null : prepare();
    return structuredClone(event);
  }

  function result() {
    if (!winningSide) return null;
    const lineup = side => teams[sides[side]].players.map(p => ({
      role: p.role, champId: p.champId, champName: p.champName, ign: p.ign, impactScore: p.impact,
    }));
    const mvp = lineup(winningSide).reduce((best, p) => p.impactScore > best.impactScore ? p : best);
    return {
      ...snapshot(), timeline: structuredClone(timeline),
      gameSummary: { blueLineup: lineup('BLUE'), redLineup: lineup('RED'), mvp },
    };
  }

  function run() {
    while (ready) step(ready.frame.turnKey, { BLUE: 'AUTO', RED: 'AUTO' });
    return result();
  }
  return Object.freeze({ snapshot, choices, setPlan, step, result, run });
}

/** 全托管：simulateGame(completeBoard, { seed: 42, plans: { BLUE: { style: 'FARM' } } }) */
export function simulateGame(board, options) {
  return createMatch(board, options).run();
}
