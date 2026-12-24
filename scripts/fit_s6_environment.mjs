// node scripts/fit_s6_environment.mjs <2016 WCS Oracle's Elixir CSV>
// 不训练战斗胜率。50 局小组样本估算经济来源；另外 27 局只看均值误差。
import { readFileSync } from 'node:fs';
import { ROLES, openLedger, phaseAt, projectTeam, displayStats } from '../engine/match_sim/economy.js';
import { s6Camp, s6Passive, s6Wave } from '../engine/match_sim/s6_environment.js';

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
const rows = lines.map(cells => {
  if (cells.length !== header.length) throw new Error('缺列');
  return Object.fromEntries(header.map((key, i) => [key, cells[i]]));
}).filter(r => r.league === 'WCS' && r.patch === '6.18' && r.datacompleteness === 'complete');
const names = ['top', 'jng', 'mid', 'bot', 'sup'];
const train = [], test = [];
for (const r of rows) {
  const day = Date.parse(r.date.split(' ')[0] + ' UTC');
  if (!Number.isFinite(day)) throw new Error('不支持的日期');
  (day < Date.UTC(2016, 9, 12) ? train : test).push(r);
}
for (const [set, count] of [[train, 50], [test, 27]]) {
  if (new Set(set.map(r => r.gameid)).size !== count || set.length !== count * 12) throw new Error('样本与基准不符');
}
const avg = (set, prop) => set.reduce((n, r) => {
  if (!r[prop] || !Number.isFinite(+r[prop])) throw new Error(`样本缺项 ${prop}`);
  return n + Number(r[prop]);
}, 0) / set.length;
const sum = list => list.reduce((a,b) => a + b, 0);
const round = n => Math.round(n * 100) / 100;
const camps = ['GROMP','BLUE','WOLVES','RAPTORS','RED','KRUGS'].map(c => s6Camp(c, { jungleItem: true }));
for (const t of [10, 15]) {
  // 基线不模拟交锋和拆塔，波均到达并结算延迟试取 50s。CS 包含线上选手跨区补野。
  const waves = [];
  for (let i=1; s6Wave(i).spawn + 50 <= t*60; i++) waves.push(s6Wave(i));
  const available = sum(waves.map(w => sum(w.count)));
  const gold = sum(waves.map(w => sum(w.count.map((v, i) => v * w.gold[i]))));
  const solo = sum(waves.map(w => w.xp)), duo = sum(waves.map(w => w.sharedXp / 2));
  const previous = { players: ROLES.map(() => ({ value: 500, study: 0 })) };
  let minute = 0;
  while (phaseAt(minute).end <= t) {
    openLedger(previous).accrue(phaseAt(minute)); minute = phaseAt(minute).end;
  }
  const old = projectTeam(previous, phaseAt(minute), t*60).players.map(displayStats);
  const report = [];
  for (const [i, pos] of names.entries()) {
    const fit = train.filter(r => r.position === pos), hold = test.filter(r => r.position === pos);
    const measure = (set, metric) => avg(set, `${metric}at${t}`);
    const cs = measure(fit, 'cs'), xp = measure(fit, 'xp'), g = measure(fit, 'gold');
    const jungle = pos === 'jng';
    const amount = jungle ? cs / sum(camps.map(c => c.cs)) : cs / available;
    const farm = amount * (jungle ? sum(camps.map(c => c.gold)) : gold);
    const xpPool = jungle ? amount * sum(camps.map(c => c.xp)) + 80 : i >= 3 ? duo : solo;
    const rate = Math.round(cs * 2) / 2, ratio = Math.round(xp / xpPool * 100) / 100;
    // 未知的击杀、塔、工资装等只列为残差，不发入回放账本。按 25 金一档拟合。
    const fixed = 500 + s6Passive(t*60);
    const residual = Math.round((g - fixed - farm) / 25) * 25;
    report.push({ role: ROLES[i], cs: rate, farm: round(farm), residual, xpRate: ratio,
      refGold: Math.round(fixed + farm * rate / cs + residual), refXP: Math.round((xpPool - (jungle ? 80 : 0)) * rate / cs * ratio + (jungle ? 80 * ratio : 0)),
      holdGold: round(measure(hold, 'gold')), holdXP: round(measure(hold, 'xp')),
      oldGold: old[i].gold, oldXP: old[i].xp });
  }
  console.log({ minute: t, waves: waves.length, available, gold, solo, duo });
  console.table(report);
  for (const metric of ['Gold','XP']) {
    const out = {};
    for (const tag of ['old','ref','hold']) {
      out[tag] = round(sum(report.map(r => r[tag+metric])));
      if (tag !== 'hold') out[tag+'MAE'] = round(sum(report.map(r => Math.abs(r[tag+metric]-r['hold'+metric]))) / 5);
    }
    console.log(metric, out);
  }
}
