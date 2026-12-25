import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ITEMS_PATH = path.resolve(__dirname, '..', 'data', 'items_s6_6_18.json');
const DRY_RUN = process.argv.includes('--dry-run');

/**
 * 从中文装备 description 解析 extraStats 与 goldGen，并在 plaintext 为空时兜底补齐。
 */
function parseExtraStats(desc) {
  const extra = {};
  const cdr = desc.match(/\+(\d+)\s*%\s*冷却缩减/);
  if (cdr) extra.cdrPct = Number(cdr[1]);

  const hpRegen = desc.match(/\+(\d+)\s*%\s*基础生命回复/);
  if (hpRegen) extra.baseHpRegenPct = Number(hpRegen[1]);

  const mpRegen = desc.match(/\+(\d+)\s*%\s*基础法力回复/);
  if (mpRegen) extra.baseMpRegenPct = Number(mpRegen[1]);

  const gp10 = desc.match(/\+(\d+)\s*金币?\/10秒/);
  if (gp10) extra.gp10 = Number(gp10[1]);

  return Object.keys(extra).length > 0 ? extra : null;
}

function parseGoldGen(desc, extraStats) {
  const gp10 = extraStats?.gp10 ?? 0;

  if (desc.includes('唯一被动—恩惠')) {
    const perMinion = desc.match(/为你提供(\d+)金币/);
    return {
      kind: 'COIN',
      gp10,
      perMinionGold: perMinion ? Number(perMinion[1]) : 4,
    };
  }

  if (desc.includes('唯一被动—战利品')) {
    const charges = desc.match(/最多拥有(\d+)层充能/);
    return {
      kind: 'RELIC',
      gp10,
      charges: charges ? Number(charges[1]) : 2,
    };
  }

  if (desc.includes('唯一被动—贡品')) {
    const perHit = desc.match(/获得(\d+)金币/);
    return {
      kind: 'TRIBUTE',
      gp10,
      perHitGold: perHit ? Number(perHit[1]) : 8,
    };
  }

  return null;
}

function fallbackPlaintext(desc) {
  const firstLine = desc
    .split('\n')
    .map(l => l.trim())
    .find(l => l.length > 0);
  if (!firstLine) return '';
  return firstLine.length > 28 ? firstLine.slice(0, 28) : firstLine;
}

function main() {
  const raw = fs.readFileSync(ITEMS_PATH, 'utf8');
  const data = JSON.parse(raw);
  const items = Array.isArray(data.items) ? data.items : [];

  let statsCount = 0;
  let goldGenCount = 0;
  let plaintextCount = 0;

  for (const item of items) {
    const desc = typeof item.description === 'string' ? item.description : '';
    if (!desc) continue;

    const extraStats = parseExtraStats(desc);
    if (extraStats) {
      item.extraStats = extraStats;
      statsCount++;
    } else {
      delete item.extraStats;
    }

    const goldGen = parseGoldGen(desc, extraStats);
    if (goldGen) {
      item.goldGen = goldGen;
      goldGenCount++;
    } else {
      delete item.goldGen;
    }

    if ((!item.plaintext || !String(item.plaintext).trim()) && desc) {
      const fb = fallbackPlaintext(desc);
      if (fb) {
        item.plaintext = fb;
        plaintextCount++;
      }
    }
  }

  console.log(
    `[enrich_s6_items] scanned=${items.length} extraStats=${statsCount} goldGen=${goldGenCount} plaintextFilled=${plaintextCount} dryRun=${DRY_RUN}`
  );

  if (!DRY_RUN) {
    fs.writeFileSync(ITEMS_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log(`[enrich_s6_items] written -> ${ITEMS_PATH}`);
  }
}

main();
