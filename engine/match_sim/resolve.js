import { ALL, ROLES, clamp, openLedger, power } from './economy.js';
import { draw, participants } from './tactics.js';
import { claim, push } from './objectives.js';
import { encounterPower } from './power_model.js';

const KEYS = ['A', 'B'];
const other = key => key === 'A' ? 'B' : 'A';
const beats = { ENGAGE: 'FLANK', FLANK: 'PEEL', PEEL: 'ENGAGE' };
const attack = id => id === 'AU' || id === 'AL';

// 全部对局在固定 A/B 顺序下结算。换颜色不改变同一参赛者的抽样。
function matchup(a, b, final) {
  if (final) return { kind: 'FINAL', edge: a === b ? 0 : beats[a] === b ? 0.06 : -0.06 };
  if (a === 'S' || b === 'S') return { kind: 'SQUEEZE', attacker: a === 'S' ? 'A' : 'B' };
  if (!attack(a) && !attack(b)) return { kind: 'FARM' };
  if (attack(a) && attack(b)) return { kind: a === b ? 'FIGHT' : 'RACE', edge: 0 };
  const attacker = attack(a) ? 'A' : 'B';
  if (a === 'T' || b === 'T') return { kind: 'TRADE', attacker };
  if (a[1] !== b[1]) return { kind: 'MISS', attacker };
  return { kind: 'COUNTER', attacker, edge: attacker === 'A' ? -0.20 : 0.20 };
}

function clash(teams, frame, actions, pairing, settings, group, projected) {
  const { kind, edge } = pairing;
  const race = kind === 'RACE';
  const risk = frame.final ? 1.5 : race ? 1 : 1.25;
  const strength = {}, performers = {};
  for (const k of KEYS) {
    const team = teams[k];
    strength[k] = projected?.[k] ?? power(team, group, frame);
    const eligible = race ? participants(actions[k].zone) : group;
    const special = !race && actions[k].actor !== undefined;
    const index = special ? actions[k].actor : eligible[Math.floor(draw(settings.seed, frame.turn, 10, k) * eligible.length)];
    const player = team.players[index];
    const errorRate = clamp((0.06 + (85 - player.ovr) * 0.0032) * risk * (special ? 1.2 : 1), 0.01, 0.18);
    const mistake = settings.mistakes && draw(settings.seed, frame.turn, 11, k) < errorRate;
    if (mistake) player.impact--;
    performers[k] = { role: player.role, mistake };
  }
  const total = strength.A + strength.B;
  const delta = total ? 2 * (strength.A - strength.B) / total : 0;
  const faults = Number(performers.B.mistake) - Number(performers.A.mistake);
  const chance = clamp(0.5 + 1.45 * clamp(delta, -0.18, 0.18) + edge + 0.12 * faults, 0.08, 0.92);
  const winner = draw(settings.seed, frame.turn, 12) < chance ? 'A' : 'B';
  const performer = performers[winner];
  if (!performer.mistake) teams[winner].players[ROLES.indexOf(performer.role)].impact += 2;
  return { winner, performers };
}

// 只能在双方选择验证完毕后调用；输赢、推进、资源和转移只在这里落账。
export function settle(teams, map, frame, actions, offers, settings) {
  const book = { A: openLedger(teams.A), B: openLedger(teams.B) };
  const ids = {};
  for (const k of KEYS) ids[k] = actions[k].base ?? actions[k].id;
  const pairing = matchup(ids.A, ids.B, frame.final);
  const { kind, attacker } = pairing;
  // 仅真实竞争读取交锋时快照。校验和投影先于入账，错误可原回合重试。
  const participantsNow = kind === 'RACE' || frame.final ? ALL : participants(actions.A.zone);
  const projected = ['FIGHT', 'COUNTER', 'RACE', 'FINAL'].includes(kind)
    ? encounterPower(teams, participantsNow, frame, actions, kind, settings.combatState) : null;
  for (const k of KEYS) {
    book[k].accrue(frame);
    if (offers[k].spotlight) teams[k].offered.push(offers[k].spotlight.actor);
  }
  const result = { kind, winner: null, performers: {}, spotlights: {}, transfers: {}, objective: null, progress: 0 };
  const R = frame.pot;
  if (kind === 'SQUEEZE') {
    book[attacker].award('squeeze', Math.round(R * 0.65));
    if (ids[other(attacker)] === 'T') book[other(attacker)].award('trade', Math.round(R * 0.40));
  } else if (kind === 'TRADE' || kind === 'MISS') {
    result.winner = attacker;
    book[other(attacker)].award('trade', Math.round(R * (kind === 'TRADE' ? 0.65 : 0.20)));
  } else if (kind !== 'FARM') {
    Object.assign(result, clash(teams, frame, actions, pairing, settings, participantsNow, projected));
    if (kind === 'RACE') book[other(result.winner)].award('trade', Math.round(R * 0.65));
  }

  const direct = kind === 'FIGHT' || kind === 'COUNTER';
  let bonus = 0;
  for (const k of KEYS) {
    if (actions[k].actor === undefined) continue;
    const won = result.winner === k;
    const outcome = !direct ? 'NO_WINDOW' : won
      ? result.performers[k].mistake ? 'TEAM_RECOVERED' : 'HIGHLIGHT'
      : result.performers[k].mistake ? 'MISTAKE' : 'DENIED';
    // 无接触不公开未实际执行的个人意图。
    if (direct) result.spotlights[k] = { role: actions[k].role, move: actions[k].move, outcome };
    if (direct && (!won || outcome === 'HIGHLIGHT')) bonus = Math.max(bonus, won ? 0.20 : 0.25);
  }

  const winner = result.winner;
  if (winner) {
    const team = teams[winner];
    const counter = kind === 'COUNTER' && attacker !== winner;
    const group = participants(actions[winner].zone);
    const reward = Math.round(R * (counter ? 1.25 : 1)) + Math.round(R * bonus);
    book[winner].award('clash', reward, group);
    const objective = frame.windows.find(o => o.id === actions[winner].objectiveId);
    // 先用已有推进增益，再领取本轮资源；不重复支付同一格塔钱。
    result.progress = push(team, frame, book[winner], counter, objective);
    if (objective) {
      claim(map, team, objective, book[winner], frame);
      result.objective = { ...objective };
    }
    for (const i of group) team.players[i].impact += objective ? 2 : 1;
  }

  for (const k of KEYS) {
    const transfer = offers[k].transfer;
    if (transfer) {
      const { from, to, percent } = transfer;
      const foe = other(k);
      const hitRoute = [from, to].some(role => participants(actions[foe].zone).includes(ROLES.indexOf(role)));
      // 对手必须实际进攻、获胜并命中资源路线，而非仅仅拥有入侵能力。
      if (winner === foe && attack(ids[foe]) && hitRoute) {
        teams[k].routeCut = true;
      } else {
        result.transfers[k] = book[k].transfer(ROLES.indexOf(from), ROLES.indexOf(to), percent);
      }
    }
    book[k].verify();
  }
  return result;
}
