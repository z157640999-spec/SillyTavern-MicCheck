#!/usr/bin/env node
/**
 * S6（6.18.1）召唤师峡谷装备数据与原版图标离线同步脚本
 * 可重复执行：node scripts/sync_s6_items.mjs [--force]
 * 来源：Riot Data Dragon 6.18.1 zh_CN
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ENTRY = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(ENTRY), '..');

const DDRAGON_VERSION = '6.18.1';
const ITEM_JSON_URL = `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/data/zh_CN/item.json`;
const ITEM_ICON_BASE = `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/item`;
const OUT_JSON = path.join(ROOT, 'data', 'items_s6_6_18.json');
const OUT_ICON_DIR = path.join(ROOT, 'assets', 'items', '6.18');
const FORCE = process.argv.includes('--force');
const CONCURRENCY = 8;

// 6.18.1 中 maps['11'] === true 但实际非召唤师峡谷常规商店物品的条目：
// - 3631..3649：枢纽攻防战（Nexus Siege）模式物品 / 空条目 3632
// - 3671..3675：非标准打野附魔（1625g，无打野刀前缀）
// - 2009/2010/2050/2052/2054：饼干/探索者守卫/魄罗佳肴（不可购且非合成前置）
// - 3361/3362：已移除的高级图腾饰品（inStore: false）
// - 3007/3008/3029/3043/3048/3073：水晶之痕/快速充能版本女神泪系列
const EXCLUDED_IDS = new Set([
  '3631', '3632', '3634', '3635', '3636', '3640', '3641', '3642', '3643', '3645', '3647', '3648', '3649',
  '3671', '3672', '3673', '3675',
  '2009', '2010', '2050', '2052', '2054',
  '3361', '3362',
  '3007', '3008', '3029', '3043', '3048', '3073',
]);

// S6 经典出门装 ID（不含消耗品与饰品）
const STARTER_IDS = new Set([
  '1054', '1055', '1056', // 多兰三件套
  '1082', '1083',         // 黑暗封印 / 萃取
  '1039', '1041',         // 猎人的护身符 / 猎人的宽刃刀
  '3301', '3302', '3303', // 上古钱币 / 圣物之盾 / 窃法之刃
  '3599', '3200',         // 英雄专属初始道具：黑色长矛 / 海克斯核心原型
]);

// 6.18 打野刀附魔前缀辨识（原版 JSON 三种刀的附魔同名）
const JUNGLE_KNIFE_LABEL = {
  '3706': '蓝惩', // 追猎者的刀锋
  '3711': '绿惩', // 追踪者的匕首
  '3715': '红惩', // 游击者的军刀
};

// 女神泪升级后的成装形态（虽 inStore: false，但属于合法终局装备）
const TRANSFORMED_LEGENDARY_IDS = new Set(['3040', '3042']);
// 仍保留在成装栏的进阶前终局装备（大天使 / 魔宗）
const PRE_TRANSFORM_LEGENDARY_IDS = new Set(['3003', '3004']);

const JUNGLE_ENCHANT_IDS = new Set([
  '1400', '1401', '1402', '1416',
  '1408', '1409', '1410', '1418',
  '1412', '1413', '1414', '1419',
]);

const HTML_ENTITIES = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
};

function cleanDescription(raw) {
  if (!raw) return '';
  let text = String(raw)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:stats|unique|active|passive|aura|consumable|rules|groupLimit|mana|font|levelScale)>/gi, '')
    .replace(/<[^>]+>/g, '');
  text = text.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => HTML_ENTITIES[m] ?? m);
  return text
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function deriveStatFilters(raw, desc) {
  const filters = new Set();
  const tags = raw.tags || [];
  const stats = raw.stats || {};

  if (tags.includes('Damage') || stats.FlatPhysicalDamageMod || tags.includes('LifeSteal') || stats.PercentLifeStealMod) filters.add('AD');
  if (tags.includes('SpellDamage') || stats.FlatMagicDamageMod || tags.includes('SpellVamp')) filters.add('AP');
  if (tags.includes('AttackSpeed') || stats.PercentAttackSpeedMod) filters.add('AS');
  if (tags.includes('CriticalStrike') || stats.FlatCritChanceMod) filters.add('CRIT');
  if (tags.includes('ArmorPenetration') || tags.includes('MagicPenetration') || /护甲穿透|法术穿透/.test(desc)) filters.add('PEN');
  if (tags.includes('CooldownReduction') || /冷却缩减/.test(desc)) filters.add('CDR');
  if (tags.includes('Health') || stats.FlatHPPoolMod || tags.includes('HealthRegen') || stats.FlatHPRegenMod) filters.add('HP');
  if (tags.includes('Armor') || stats.FlatArmorMod) filters.add('ARMOR');
  if (tags.includes('SpellBlock') || stats.FlatSpellBlockMod) filters.add('MR');
  if (tags.includes('Boots') || tags.includes('NonbootsMovement') || stats.FlatMovementSpeedMod || stats.PercentMovementSpeedMod) filters.add('MS');
  if (tags.includes('Mana') || stats.FlatMPPoolMod || tags.includes('ManaRegen')) filters.add('MANA');

  return [...filters];
}

function deriveClassTags(id, raw, statFilters, tier) {
  const classes = new Set();
  const tags = new Set(raw.tags || []);
  const f = new Set(statFilters);

  if (tier === 'TRINKET' || tier === 'CONSUMABLE') return [];

  // 辅助与视野装
  if (tags.has('GoldPer') || tags.has('Vision') || tags.has('Aura') || ['2045', '2049', '3107', '3190', '3222', '3504', '3050'].includes(id)) {
    classes.add('SUPPORT');
  }
  // 打野装
  if (tags.has('Jungle') || JUNGLE_ENCHANT_IDS.has(id)) {
    classes.add('FIGHTER');
    if (f.has('AP')) classes.add('MAGE');
    if (f.has('HP') || id === '1401' || id === '1409' || id === '1413') classes.add('TANK');
    if (f.has('AS') || id === '1416' || id === '1418' || id === '1419') classes.add('MARKSMAN');
  }
  // 射手
  if (f.has('CRIT') || (f.has('AS') && (f.has('AD') || tags.has('OnHit'))) || tags.has('LifeSteal')) {
    classes.add('MARKSMAN');
  }
  // 法师
  if (f.has('AP') || tags.has('MagicPenetration') || (f.has('MANA') && !f.has('ARMOR') && !f.has('AD'))) {
    classes.add('MAGE');
  }
  // 刺客（AD 穿透 / 爆发型 / 暮刃幽梦饮魔刀等）
  if ((f.has('AD') && (tags.has('ArmorPenetration') || f.has('CDR') || f.has('MS') || ['3142', '3147', '3156', '3074', '3134', '3035', '3033', '3036', '3812', '3139'].includes(id))) ||
      (f.has('AP') && f.has('PEN') && ['3152', '3100', '3285', '3146'].includes(id))) {
    classes.add('ASSASSIN');
  }
  // 战士（AD + HP/护甲/魔抗/攻速/吸血）
  if (f.has('AD') && (f.has('HP') || f.has('ARMOR') || f.has('MR') || f.has('CDR') || tags.has('OnHit') || tags.has('LifeSteal'))) {
    classes.add('FIGHTER');
  }
  // 坦克
  if ((f.has('HP') && (f.has('ARMOR') || f.has('MR'))) || (f.has('ARMOR') && f.has('MR')) || tags.has('Tenacity') || id === '3068' || id === '3110' || id === '3065' || id === '3742' || id === '3143' || id === '3083' || id === '3512') {
    classes.add('TANK');
  }
  // 基础装宽容归类
  if (classes.size === 0) {
    if (f.has('AD')) classes.add('FIGHTER').add('MARKSMAN');
    if (f.has('AP')) classes.add('MAGE');
    if (f.has('AS')) classes.add('MARKSMAN');
    if (f.has('ARMOR') || f.has('MR') || f.has('HP')) classes.add('TANK');
    if (f.has('MANA')) classes.add('MAGE').add('SUPPORT');
    if (tier === 'BOOTS') {
      ['FIGHTER', 'MARKSMAN', 'MAGE', 'ASSASSIN', 'TANK', 'SUPPORT'].forEach((c) => classes.add(c));
    }
  }
  // 鞋子按常见定位精细化
  if (id === '3006') return ['MARKSMAN', 'FIGHTER'];
  if (id === '3020') return ['MAGE', 'ASSASSIN'];
  if (id === '3047' || id === '3111') return ['TANK', 'FIGHTER', 'ASSASSIN'];
  if (id === '3117') return ['SUPPORT', 'ASSASSIN', 'FIGHTER'];
  if (id === '3009') return ['TANK', 'FIGHTER', 'MARKSMAN', 'SUPPORT'];
  if (id === '3158') return ['MAGE', 'SUPPORT', 'ASSASSIN', 'FIGHTER'];
  if (id === '1001') return ['FIGHTER', 'MARKSMAN', 'MAGE', 'ASSASSIN', 'TANK', 'SUPPORT'];

  return [...classes];
}

function classifyTier(id, raw, validFrom, validInto) {
  const tags = raw.tags || [];
  if (tags.includes('Trinket')) return 'TRINKET';
  if (tags.includes('Consumable') || (raw.consumed && !raw.requiredChampion)) return 'CONSUMABLE';
  if (raw.requiredChampion === 'Gangplank') return 'CONSUMABLE';
  if (tags.includes('Boots')) return 'BOOTS';
  if (STARTER_IDS.has(id)) return 'STARTER';
  if (TRANSFORMED_LEGENDARY_IDS.has(id) || PRE_TRANSFORM_LEGENDARY_IDS.has(id) || JUNGLE_ENCHANT_IDS.has(id)) {
    return 'LEGENDARY';
  }
  if (id === '3198') return 'LEGENDARY';
  if (id === '3196' || id === '3197') return 'EPIC';
  if (validInto.length === 0) return 'LEGENDARY';
  if (validFrom.length > 0) return 'EPIC';
  return 'BASIC';
}

function resolveDisplayName(id, raw, validFrom) {
  const baseName = String(raw.name || '').trim();
  if (JUNGLE_ENCHANT_IDS.has(id)) {
    const knifeId = validFrom.find((fid) => Object.hasOwn(JUNGLE_KNIFE_LABEL, fid));
    if (knifeId) return `${baseName}（${JUNGLE_KNIFE_LABEL[knifeId]}）`;
  }
  return baseName;
}

function resolveEffectiveTags(id, raw) {
  const tags = [...(raw.tags || [])];
  if (JUNGLE_ENCHANT_IDS.has(id)) {
    if (!tags.includes('Jungle')) tags.push('Jungle');
    if (['1400', '1408', '1412'].includes(id)) {
      if (!tags.includes('Damage')) tags.push('Damage');
      if (!tags.includes('CooldownReduction')) tags.push('CooldownReduction');
    } else if (['1401', '1409', '1413'].includes(id)) {
      if (!tags.includes('Health')) tags.push('Health');
      if (!tags.includes('Aura')) tags.push('Aura');
    } else if (['1402', '1410', '1414'].includes(id)) {
      if (!tags.includes('SpellDamage')) tags.push('SpellDamage');
      if (!tags.includes('NonbootsMovement')) tags.push('NonbootsMovement');
    } else if (['1416', '1418', '1419'].includes(id)) {
      if (!tags.includes('AttackSpeed')) tags.push('AttackSpeed');
      if (!tags.includes('OnHit')) tags.push('OnHit');
    }
  }
  return tags.sort();
}

async function fileExistsNonEmpty(filePath) {
  try {
    const st = await fs.stat(filePath);
    return st.isFile() && st.size > 0;
  } catch {
    return false;
  }
}

async function downloadIcon(id) {
  const outPath = path.join(OUT_ICON_DIR, `${id}.png`);
  if (!FORCE && await fileExistsNonEmpty(outPath)) {
    const st = await fs.stat(outPath);
    return { id, status: 'cached', bytes: st.size };
  }
  const url = `${ITEM_ICON_BASE}/${id}.png`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`下载图标失败 ${id} (${url}): HTTP ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0) {
    throw new Error(`图标为空: ${id}`);
  }
  await fs.writeFile(outPath, buf);
  return { id, status: 'downloaded', bytes: buf.length };
}

async function runPool(items, worker, limit) {
  const results = new Array(items.length);
  let cursor = 0;
  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
  return results;
}

async function main() {
  console.log(`正在拉取 Data Dragon ${DDRAGON_VERSION} 中文装备数据...`);
  const res = await fetch(ITEM_JSON_URL);
  if (!res.ok) throw new Error(`拉取 item.json 失败: HTTP ${res.status}`);
  const payload = await res.json();
  if (payload?.version !== DDRAGON_VERSION || !payload?.data) {
    throw new Error(`异常数据版本: ${payload?.version}`);
  }

  // 第一步：初筛召唤师峡谷物品，并补齐被合法物品引用的前置组件
  const keptIds = new Set();
  for (const [id, raw] of Object.entries(payload.data)) {
    if (EXCLUDED_IDS.has(id)) continue;
    if (raw?.maps?.['11'] !== true) continue;
    if (!String(raw?.name || '').trim()) continue;
    keptIds.add(id);
  }

  // 递归确保所有 from 组件均存在于集合中（不引入 excluded 外键断链）
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const id of [...keptIds]) {
      const raw = payload.data[id];
      for (const fid of raw.from || []) {
        if (!keptIds.has(fid) && payload.data[fid] && !EXCLUDED_IDS.has(fid)) {
          keptIds.add(fid);
          expanded = true;
        }
      }
    }
  }

  // 第二步：构建规范化对象并确保 from / into 零断链
  const sortedIds = [...keptIds].sort((a, b) => Number(a) - Number(b));
  const items = sortedIds.map((id) => {
    const raw = payload.data[id];
    const validFrom = (raw.from || []).filter((fid) => keptIds.has(fid));
    const validInto = (raw.into || []).filter((tid) => keptIds.has(tid));
    const total = Number(raw.gold?.total ?? 0);
    const base = Number(raw.gold?.base ?? 0);
    // 修正 6.18.1 DDragon 历史脏数据：炽天使之拥/魔切 sell > total
    const rawSell = Number(raw.gold?.sell ?? 0);
    const sell = Math.min(Math.max(0, rawSell), Math.max(0, total));
    const purchasable = raw.inStore !== false && raw.gold?.purchasable !== false;
    const description = cleanDescription(raw.description);
    const tags = resolveEffectiveTags(id, raw);
    const augmentedRaw = { ...raw, tags };
    const tier = classifyTier(id, augmentedRaw, validFrom, validInto);
    const statFilters = deriveStatFilters(augmentedRaw, description);
    const classTags = deriveClassTags(id, augmentedRaw, statFilters, tier);
    const isTrinket = tier === 'TRINKET';
    const isBoots = tier === 'BOOTS';
    const consumed = Boolean(raw.consumed);
    const requiredChampion = raw.requiredChampion || null;
    const isCore = tier === 'LEGENDARY' && !isBoots && !isTrinket && !consumed;

    return {
      id,
      name: resolveDisplayName(id, raw, validFrom),
      plaintext: String(raw.plaintext || '').trim(),
      description,
      gold: { base, total, sell, purchasable },
      from: validFrom,
      into: validInto,
      depth: Number.isInteger(raw.depth) ? raw.depth : (validFrom.length ? 2 : 1),
      tier,
      tags,
      stats: raw.stats || {},
      statFilters,
      classTags,
      maxStack: Number.isInteger(raw.stacks) && raw.stacks > 0 ? raw.stacks : 1,
      consumed,
      isTrinket,
      isBoots,
      isCore,
      requiredChampion,
      image: `/assets/items/6.18/${id}.png`,
    };
  });

  // 校验零断链
  const idSet = new Set(items.map((it) => it.id));
  for (const it of items) {
    for (const ref of [...it.from, ...it.into]) {
      if (!idSet.has(ref)) throw new Error(`检测到断链引用: ${it.id} -> ${ref}`);
    }
  }

  // 第三步：输出离线 JSON
  await fs.mkdir(path.dirname(OUT_JSON), { recursive: true });
  await fs.mkdir(OUT_ICON_DIR, { recursive: true });

  const outData = {
    version: DDRAGON_VERSION,
    source: ITEM_JSON_URL,
    items,
  };
  await fs.writeFile(OUT_JSON, JSON.stringify(outData, null, 2) + '\n', 'utf8');

  // 第四步：去重并发下载图标
  const uniqueIds = [...new Set(items.map((it) => it.id))];
  const dlResults = await runPool(uniqueIds, downloadIcon, CONCURRENCY);
  const downloaded = dlResults.filter((r) => r.status === 'downloaded').length;
  const cached = dlResults.filter((r) => r.status === 'cached').length;
  const totalBytes = dlResults.reduce((s, r) => s + r.bytes, 0);

  const tierCounts = {};
  for (const it of items) tierCounts[it.tier] = (tierCounts[it.tier] || 0) + 1;

  console.log(`同步完成！`);
  console.log(`- JSON: ${path.relative(ROOT, OUT_JSON)} (${items.length} 件装备)`);
  console.log(`- 层级统计: ${JSON.stringify(tierCounts)}`);
  console.log(`- 图标: ${uniqueIds.length} 张 (新下载 ${downloaded}, 复用缓存 ${cached}, 总计 ${(totalBytes / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error('[sync_s6_items] 失败:', err.message);
  process.exit(1);
});
