#!/usr/bin/env node
/**
 * 离线拉取 S6（6.18.1）召唤师峡谷小地图与 30 位世界赛核心英雄头像 PNG。
 * 来源：Riot Data Dragon 6.18.1
 * 输出：
 *   - assets/match_sim/map11_6_18.png
 *   - assets/match_sim/champions/<champId>.png
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'assets', 'match_sim');
const CHAMP_DIR = path.join(OUT_DIR, 'champions');
const VERSION = '6.18.1';
const BASE = `https://ddragon.leagueoflegends.com/cdn/${VERSION}/img`;

// S6 世界赛 6.18 五位置各 Top 6 共 30 位核心英雄
const CORE_CHAMPS = [
  'Rumble', 'Poppy', 'Jayce', 'Kennen', 'Gnar', 'Trundle',
  'LeeSin', 'Olaf', 'Elise', 'RekSai', 'Nidalee', 'Graves',
  'Viktor', 'Cassiopeia', 'Ryze', 'Syndra', 'Vladimir', 'Orianna',
  'Jhin', 'Caitlyn', 'Ezreal', 'Sivir', 'Lucian', 'Ashe',
  'Karma', 'Nami', 'Alistar', 'Zyra', 'Braum', 'Bard',
];

// DDragon 6.18.1 内部文件名与常见 ID 差异（全部先检查）
const DDRAGON_FILE_ALIAS = {
  // 留空，6.18.1 中 LeeSin/RekSai 等本身就是标准驼峰文件名
};

const force = process.argv.includes('--force');
fs.mkdirSync(CHAMP_DIR, { recursive: true });

async function download(url, dest) {
  if (!force && fs.existsSync(dest) && fs.statSync(dest).size > 0) {
    return { skipped: true, bytes: fs.statSync(dest).size };
  }
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
  const buf = Buffer.from(await resp.arrayBuffer());
  fs.writeFileSync(dest, buf);
  return { skipped: false, bytes: buf.length };
}

const mapRes = await download(`${BASE}/map/map11.png`, path.join(OUT_DIR, 'map11_6_18.png'));
let totalBytes = mapRes.bytes;
let downloaded = mapRes.skipped ? 0 : 1;

for (let i = 0; i < CORE_CHAMPS.length; i += 6) {
  const batch = CORE_CHAMPS.slice(i, i + 6);
  const results = await Promise.all(
    batch.map(async (id) => {
      const remoteName = DDRAGON_FILE_ALIAS[id] || id;
      const res = await download(`${BASE}/champion/${remoteName}.png`, path.join(CHAMP_DIR, `${id}.png`));
      return res;
    })
  );
  for (const r of results) {
    totalBytes += r.bytes;
    if (!r.skipped) downloaded += 1;
  }
}

console.log(JSON.stringify({
  version: VERSION,
  mapBytes: mapRes.bytes,
  champions: CORE_CHAMPS.length,
  downloaded,
  totalBytes,
}));
