#!/usr/bin/env node
/**
 * 从本机 Oracle's Elixir 2016.csv（WCS 6.18，77 局完全样本）提取脱敏聚合基准 JSON。
 * 不将原始 CSV 打包进插件；输出 data/s6_worlds_benchmark.json 供预览页与经济校准使用。
 * 用法：node scripts/extract_s6_benchmark.mjs "C:\Users\0\Downloads\MicCheck-S6-S9-research\2016.csv"
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_CSV = 'C:\\Users\\0\\Downloads\\MicCheck-S6-S9-research\\2016.csv';
const OUT_FILE = path.join(ROOT, 'data', 's6_worlds_benchmark.json');

const ROLE_MAP = {
  top: 'Top',
  jng: 'Jungle',
  mid: 'Mid',
  bot: 'ADC',
  sup: 'Support',
};
const ROLES = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];

function parseCsvLine(line) {
  const cells = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"' && quoted && line[i + 1] === '"') {
      cell += '"';
      i += 1;
    } else if (ch === '"') {
      quoted = !quoted;
    } else if (ch === ',' && !quoted) {
      cells.push(cell);
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (quoted) throw new Error('CSV 行未闭合');
  cells.push(cell);
  return cells;
}

const r2 = (n) => Math.round(n * 100) / 100;
const avg = (arr) => (arr.length ? r2(arr.reduce((a, b) => a + b, 0) / arr.length) : 0);
function quantile(sorted, q) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * q) - 1));
  return r2(sorted[idx]);
}
function summarize(nums) {
  const valid = nums.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  return {
    mean: avg(valid),
    p25: quantile(valid, 0.25),
    p50: quantile(valid, 0.5),
    p75: quantile(valid, 0.75),
  };
}
const num = (v) => {
  if (v === undefined || v === null || String(v).trim() === '') return NaN;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};

const csvPath = process.argv[2] || DEFAULT_CSV;
if (!fs.existsSync(csvPath)) {
  throw new Error(`找不到 2016 CSV 文件：${csvPath}`);
}
const rawBuf = fs.readFileSync(csvPath);
const sha256 = crypto.createHash('sha256').update(rawBuf).digest('hex').toUpperCase();
const [header, ...lines] = rawBuf.toString('utf8').replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/).map(parseCsvLine);

const rows = lines
  .map((cells) => Object.fromEntries(header.map((k, i) => [k, cells[i]])))
  .filter((r) => r.league === 'WCS' && r.patch === '6.18' && r.datacompleteness === 'complete');

const gameIds = new Set(rows.map((r) => r.gameid));
const teamRows = rows.filter((r) => r.position === 'team');
const playerRows = rows.filter((r) => Object.hasOwn(ROLE_MAP, r.position));

// 角色级 10/15 分钟与终局统计
const roles = {};
for (const [csvPos, role] of Object.entries(ROLE_MAP)) {
  const pr = playerRows.filter((r) => r.position === csvPos);
  const champGroups = new Map();
  for (const r of pr) {
    if (!r.champion) continue;
    if (!champGroups.has(r.champion)) champGroups.set(r.champion, []);
    champGroups.get(r.champion).push(r);
  }
  const topChampions = [...champGroups.entries()]
    .map(([champion, list]) => {
      const wins = list.filter((r) => num(r.result) === 1).length;
      const games = list.length;
      return {
        champion,
        games,
        wins,
        winRate: r2((wins / games) * 100),
        avgKills: avg(list.map((r) => num(r.kills))),
        avgDeaths: avg(list.map((r) => num(r.deaths))),
        avgAssists: avg(list.map((r) => num(r.assists))),
        goldAt10: avg(list.map((r) => num(r.goldat10))),
        xpAt10: avg(list.map((r) => num(r.xpat10))),
        csAt10: avg(list.map((r) => num(r.csat10))),
        goldAt15: avg(list.map((r) => num(r.goldat15))),
        xpAt15: avg(list.map((r) => num(r.xpat15))),
        csAt15: avg(list.map((r) => num(r.csat15))),
        damageShare: avg(list.map((r) => num(r.damageshare) * 100)),
        earnedGoldShare: avg(list.map((r) => num(r.earnedgoldshare) * 100)),
      };
    })
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate || a.champion.localeCompare(b.champion))
    .slice(0, 12);

  roles[role] = {
    samples: pr.length,
    at10: {
      gold: summarize(pr.map((r) => num(r.goldat10))),
      xp: summarize(pr.map((r) => num(r.xpat10))),
      cs: summarize(pr.map((r) => num(r.csat10))),
      kills: avg(pr.map((r) => num(r.killsat10))),
      deaths: avg(pr.map((r) => num(r.deathsat10))),
      assists: avg(pr.map((r) => num(r.assistsat10))),
    },
    at15: {
      gold: summarize(pr.map((r) => num(r.goldat15))),
      xp: summarize(pr.map((r) => num(r.xpat15))),
      cs: summarize(pr.map((r) => num(r.csat15))),
      kills: avg(pr.map((r) => num(r.killsat15))),
      deaths: avg(pr.map((r) => num(r.deathsat15))),
      assists: avg(pr.map((r) => num(r.assistsat15))),
    },
    endgame: {
      totalGold: summarize(pr.map((r) => num(r.totalgold))),
      earnedGold: summarize(pr.map((r) => num(r.earnedgold))),
      goldSpent: summarize(pr.map((r) => num(r.goldspent))),
      cs: avg(pr.map((r) => num(r['total cs']))),
      kills: avg(pr.map((r) => num(r.kills))),
      deaths: avg(pr.map((r) => num(r.deaths))),
      assists: avg(pr.map((r) => num(r.assists))),
      damageSharePct: avg(pr.map((r) => num(r.damageshare) * 100)),
      earnedGoldSharePct: avg(pr.map((r) => num(r.earnedgoldshare) * 100)),
    },
    topChampions,
  };
}

// 队伍级统计
const team = {
  samples: teamRows.length,
  avgGameLengthSec: Math.round(avg(teamRows.map((r) => num(r.gamelength)))),
  avgGameLengthMin: avg(teamRows.map((r) => num(r.gamelength) / 60)),
  at10: {
    gold: summarize(teamRows.map((r) => num(r.goldat10))),
    xp: summarize(teamRows.map((r) => num(r.xpat10))),
    cs: summarize(teamRows.map((r) => num(r.csat10))),
    kills: avg(teamRows.map((r) => num(r.killsat10))),
    assists: avg(teamRows.map((r) => num(r.assistsat10))),
    deaths: avg(teamRows.map((r) => num(r.deathsat10))),
  },
  at15: {
    gold: summarize(teamRows.map((r) => num(r.goldat15))),
    xp: summarize(teamRows.map((r) => num(r.xpat15))),
    cs: summarize(teamRows.map((r) => num(r.csat15))),
    kills: avg(teamRows.map((r) => num(r.killsat15))),
    assists: avg(teamRows.map((r) => num(r.assistsat15))),
    deaths: avg(teamRows.map((r) => num(r.deathsat15))),
  },
  endgame: {
    kills: avg(teamRows.map((r) => num(r.teamkills))),
    deaths: avg(teamRows.map((r) => num(r.teamdeaths))),
    dragons: avg(teamRows.map((r) => num(r.dragons))),
    infernals: avg(teamRows.map((r) => num(r.infernals))),
    mountains: avg(teamRows.map((r) => num(r.mountains))),
    clouds: avg(teamRows.map((r) => num(r.clouds))),
    oceans: avg(teamRows.map((r) => num(r.oceans))),
    elders: avg(teamRows.map((r) => num(r.elders))),
    heralds: avg(teamRows.map((r) => num(r.heralds))),
    barons: avg(teamRows.map((r) => num(r.barons))),
    towers: avg(teamRows.map((r) => num(r.towers))),
    inhibitors: avg(teamRows.map((r) => num(r.inhibitors))),
  },
};

// S6 击杀/助攻每队平均经济估算摘要（便于校准对照）
const economyGapNotes = {
  avgKillsPerTeamAt10: team.at10.kills,
  avgAssistsPerTeamAt10: team.at10.assists,
  avgKillsPerTeamAt15: team.at15.kills,
  avgAssistsPerTeamAt15: team.at15.assists,
  supportGoldAt10: roles.Support.at10.gold.mean,
  supportGoldAt15: roles.Support.at15.gold.mean,
};

const output = {
  schemaVersion: 1,
  season: 'S6',
  patch: '6.18',
  source: {
    dataset: "Oracle's Elixir 2016 WCS (complete)",
    games: gameIds.size,
    teamEntries: teamRows.length,
    playerEntries: playerRows.length,
    csvSha256: sha256,
  },
  roleOrder: ROLES,
  team,
  roles,
  economyGapNotes,
};

fs.writeFileSync(OUT_FILE, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({
  out: OUT_FILE,
  bytes: fs.statSync(OUT_FILE).size,
  games: gameIds.size,
  avgGameLengthMin: team.avgGameLengthMin,
  teamAt10: { gold: team.at10.gold.mean, xp: team.at10.xp.mean, kills: team.at10.kills, assists: team.at10.assists },
  teamAt15: { gold: team.at15.gold.mean, xp: team.at15.xp.mean, kills: team.at15.kills, assists: team.at15.assists },
  topChampsPerRole: Object.fromEntries(ROLES.map((r) => [r, roles[r].topChampions.slice(0, 5).map((c) => `${c.champion}(${c.games})`)])),
}, null, 2));
