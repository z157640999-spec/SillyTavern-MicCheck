// node scripts/fit_s6_environment.mjs <2016 WCS Oracle's Elixir CSV>
// 小组 50 局只定路线与补刀，淘汰 27 局只作对照，不回填金币/经验残差。
import { readFileSync } from 'node:fs';
import { ROLES, openLedger, phaseAt, projectTeam, displayStats, sum } from '../engine/match_sim/economy.js';
import { replayS6 } from '../engine/match_sim/s6_environment.js';
import { s6FarmRoute } from './s6_farm_route.mjs';

function csv(line) {
  const cells = [];
  let cell = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && quoted && line[i+1] === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === ',' && !quoted) { cells.push(cell); cell = ''; }
    else cell += ch;
  }
  if (quoted) throw new Error('CSV 行未闭合');
  return [...cells, cell];
}
const file = process.argv[2];
if (!file) throw new Error('需要 2016 WCS Oracle’s Elixir CSV 路径');
const [header, ...lines] = readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/).map(csv);
const names = ['top', 'jng', 'mid', 'bot', 'sup'];
const train = [], test = [], seen = new Set();
for (const cells of lines) {
  if (cells.length !== header.length) throw new Error('缺列');
  const r = Object.fromEntries(header.map((key, i) => [key, cells[i]]));
  if (r.league !== 'WCS' || r.patch !== '6.18' || r.datacompleteness !== 'complete') continue;
  const [month, day, year] = r.date.split(' ')[0].split('/').map(Number);
  const when = new Date(Date.UTC(year, month - 1, day));
  if (year !== 2016 || when.getUTCMonth() !== month - 1 || when.getUTCDate() !== day) throw new Error('日期无效');
  const key = `${r.gameid}:${r.side}:${r.position}`;
  if (!r.gameid || seen.has(key) || !['Blue', 'Red'].includes(r.side) || ![...names, 'team'].includes(r.position)) {
    throw new Error(`重复或无效的队伍位置：${key}`);
  }
  seen.add(key);
  (when.getTime() < Date.UTC(2016, 9, 12) ? train : test).push(r);
}
for (const [set, count] of [[train, 50], [test, 27]]) {
  if (new Set(set.map(r => r.gameid)).size !== count || set.length !== count * 12) throw new Error('样本与基准不符');
}
function values(set, pos, metric, minute) {
  const key = `${metric}at${minute}`;
  return set.filter(r => r.position === pos).map(r => {
    if (!r[key]?.trim() || !Number.isFinite(+r[key])) throw new Error(`样本缺项 ${key}`);
    return Number(r[key]);
  }).sort((a, b) => a - b);
}
const avg = a => sum(a) / a.length;
const round = n => Math.round(n * 100) / 100;
const targets = {};
for (const t of [10, 15]) {
  targets[t] = Object.fromEntries(ROLES.map((role, i) => [role, Math.round(avg(values(train, names[i], 'cs', t)))]));
}
const route = s6FarmRoute(targets);
for (const t of [10, 15]) {
  const replay = replayS6(route, t * 60);
  const farm = replay.teams.A;
  const previous = { players: ROLES.map(() => ({ value: 500, study: 0 })) };
  let minute = 0;
  while (phaseAt(minute).end <= t) {
    openLedger(previous).accrue(phaseAt(minute)); minute = phaseAt(minute).end;
  }
  const old = projectTeam(previous, phaseAt(minute), t * 60).players.map(displayStats);
  console.log(`\n${t}:00 训练目标 CS`, targets[t], ' 仅发育回放；实战另含击杀、塔、工资装等');
  const report = ROLES.map((role, i) => {
    const p = farm.players[role];
    return { role, cs: p.cs, gold: p.gold, xp: p.xp, absolute: p.absolute, level: p.level,
      realGold: round(avg(values(test, names[i], 'gold', t))), realXP: round(avg(values(test, names[i], 'xp', t))),
      oldGold: old[i].gold, oldXP: old[i].xp };
  });
  console.table(report);
  for (const metric of ['cs', 'gold', 'xp']) {
    const team = values(test, 'team', metric, t);
    const out = { farm: farm[metric], real: round(avg(team)), gap: round(farm[metric] - avg(team)),
      p25: team[Math.ceil(team.length / 4) - 1], p75: team[Math.ceil(team.length * 0.75) - 1] };
    if (metric !== 'cs') {
      const mae = players => round(avg(names.map((pos, i) => Math.abs(players[i][metric] - avg(values(test, pos, metric, t))))));
      out.oldRoleMAE = mae(old);
      out.farmRoleMAE = mae(report);
    }
    console.log(metric, out);
  }
}
