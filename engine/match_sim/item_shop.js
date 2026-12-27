// S6（6.18.1）局内装备商店与装备栏位纯规则引擎。
// 无 DOM、无网络，严格对接 power_model.js 的 evaluatePlayerPower 接口与 match_sim/index.js 的 combatState。
import { ROLES } from './economy.js';

export const INVENTORY_SLOTS = 6;

export const ITEM_TIERS = Object.freeze([
  'STARTER',
  'CONSUMABLE',
  'BOOTS',
  'BASIC',
  'EPIC',
  'LEGENDARY',
  'TRINKET',
]);

export const ITEM_TIER_LABELS = Object.freeze({
  STARTER: '出门装',
  CONSUMABLE: '消耗品',
  BOOTS: '鞋子',
  BASIC: '基础',
  EPIC: '进阶',
  LEGENDARY: '成装',
  TRINKET: '饰品',
});

export const ITEM_STAT_FILTERS = Object.freeze([
  { id: 'AD', label: '攻击力' },
  { id: 'AP', label: '法术强度' },
  { id: 'AS', label: '攻击速度' },
  { id: 'CRIT', label: '暴击' },
  { id: 'PEN', label: '穿透' },
  { id: 'CDR', label: '冷却缩减' },
  { id: 'HP', label: '生命值' },
  { id: 'ARMOR', label: '护甲' },
  { id: 'MR', label: '魔抗' },
  { id: 'MS', label: '移动速度' },
  { id: 'MANA', label: '法力/回复' },
]);

export const ITEM_CLASS_TAGS = Object.freeze([
  { id: 'FIGHTER', label: '战士' },
  { id: 'MARKSMAN', label: '射手' },
  { id: 'MAGE', label: '法师' },
  { id: 'ASSASSIN', label: '刺客' },
  { id: 'TANK', label: '坦克' },
  { id: 'SUPPORT', label: '辅助' },
]);

// S6 世界赛（6.18）各位置经典推荐出装（按阶段分组）
export const S6_ROLE_RECOMMENDATIONS = Object.freeze({
  Top: Object.freeze({
    starter: Object.freeze(['1054', '1055', '2033', '2003']),
    boots: Object.freeze(['3047', '3111', '3009']),
    core: Object.freeze(['3071', '3078', '3068', '3742', '3065', '3143']),
    situational: Object.freeze(['3748', '3025', '3110', '3053', '3026', '3512']),
    consumable: Object.freeze(['2043', '2138', '3340', '3363']),
  }),
  Jungle: Object.freeze({
    starter: Object.freeze(['1041', '1039', '2031', '2003']),
    boots: Object.freeze(['3117', '3111', '3047']),
    core: Object.freeze(['1408', '1409', '1402', '1419', '3071', '3742']),
    situational: Object.freeze(['3065', '3143', '3190', '3156', '3026', '3078']),
    consumable: Object.freeze(['2043', '2138', '3341', '3364']),
  }),
  Mid: Object.freeze({
    starter: Object.freeze(['1056', '1082', '2003', '2031']),
    boots: Object.freeze(['3020', '3158', '3111']),
    core: Object.freeze(['3165', '3116', '3157', '3089', '3135', '3285']),
    situational: Object.freeze(['3001', '3027', '3003', '3100', '3152', '3151']),
    consumable: Object.freeze(['2043', '2139', '3340', '3363']),
  }),
  ADC: Object.freeze({
    starter: Object.freeze(['1055', '1083', '2003']),
    boots: Object.freeze(['3006', '3009', '3158']),
    core: Object.freeze(['3031', '3085', '3094', '3087', '3046', '3072']),
    situational: Object.freeze(['3036', '3033', '3139', '3142', '3508', '3026']),
    consumable: Object.freeze(['2043', '2140', '3340', '3363']),
  }),
  Support: Object.freeze({
    starter: Object.freeze(['3301', '3302', '3303', '2003', '2043']),
    boots: Object.freeze(['3117', '3158', '3009']),
    core: Object.freeze(['2049', '2045', '2301', '2302', '2303', '3190']),
    situational: Object.freeze(['3222', '3504', '3050', '3401', '3069', '3092']),
    consumable: Object.freeze(['2043', '2138', '3341', '3364']),
  }),
});

// 常见中文简称与英文缩写别名索引（小写）
const SEARCH_ALIASES = Object.freeze({
  ie: ['3031'],
  '无尽': ['3031'],
  bt: ['3072'],
  '饮血': ['3072'],
  tf: ['3078'],
  trinity: ['3078'],
  '三相': ['3078'],
  '帽子': ['3089'],
  '死帽': ['3089'],
  rabadon: ['3089'],
  '中娅': ['3157'],
  '金身': ['3157'],
  '沙漏': ['3157'],
  zhonya: ['3157'],
  '复活甲': ['3026'],
  '春哥': ['3026'],
  ga: ['3026'],
  '电刀': ['3087'],
  shiv: ['3087'],
  '火炮': ['3094'],
  rfc: ['3094'],
  '飓风': ['3085'],
  runaan: ['3085'],
  '绿叉': ['3046'],
  pd: ['3046'],
  '破败': ['3153'],
  botrk: ['3153'],
  bork: ['3153'],
  '幽梦': ['3142'],
  youmuu: ['3142'],
  '黑切': ['3071'],
  bc: ['3071'],
  '暮刃': ['3147'],
  '幕刃': ['3147'],
  duskblade: ['3147'],
  '饮魔刀': ['3156', '3155'],
  maw: ['3156'],
  '大轻语': ['3036', '3033'],
  '轻语': ['3035', '3036', '3033'],
  lw: ['3035', '3036', '3033'],
  '重伤': ['3033', '3123', '3165'],
  '水银': ['3140', '3139'],
  qss: ['3140', '3139'],
  '水银弯刀': ['3139'],
  '冰心': ['3110'],
  '大冰心': ['3110'],
  fh: ['3110'],
  '冰拳': ['3025'],
  '冰脉': ['3025'],
  ibg: ['3025'],
  '兰顿': ['3143'],
  randuin: ['3143'],
  '振奋': ['3065'],
  '绿甲': ['3065'],
  sv: ['3065'],
  '日炎': ['3068'],
  sunfire: ['3068'],
  '亡板': ['3742'],
  '板甲': ['3742'],
  dmp: ['3742'],
  '狂徒': ['3083'],
  warmog: ['3083'],
  '鬼书': ['3165'],
  morello: ['3165'],
  '时光': ['3027'],
  roa: ['3027'],
  '饭盒': ['3010'],
  '卢登': ['3285'],
  luden: ['3285'],
  '冰杖': ['3116'],
  rylai: ['3116'],
  '大面具': ['3151'],
  '面具': ['3136', '3151'],
  liandry: ['3151'],
  '法穿棒': ['3135'],
  '虚空': ['3135'],
  void: ['3135'],
  '深渊': ['3001'],
  abyssal: ['3001'],
  '巫妖': ['3100'],
  lich: ['3100'],
  '大天使': ['3003', '3040'],
  '炽天使': ['3040'],
  seraph: ['3040'],
  '魔宗': ['3004', '3042'],
  '魔切': ['3042'],
  muramana: ['3042'],
  '女神泪': ['3070'],
  tear: ['3070'],
  '杀人书': ['3041'],
  '窃魂卷': ['3041'],
  mejai: ['3041'],
  '推推棒': ['3152'],
  '腰带': ['3152'],
  protobelt: ['3152'],
  '科技枪': ['3146'],
  gunblade: ['3146'],
  '鸟盾': ['3190'],
  '军团': ['3105', '3190'],
  locket: ['3190'],
  '香炉': ['3504'],
  ardent: ['3504'],
  '坩埚': ['3222'],
  mikael: ['3222'],
  '基克': ['3050'],
  zeke: ['3050'],
  '眼石': ['2049', '2045'],
  '红眼石': ['2045'],
  '山岳': ['3401'],
  '飞升': ['3069'],
  '冰霜女皇': ['3092'],
  '贪欲': ['3074'],
  '九头蛇': ['3074', '3748'],
  '巨九': ['3748'],
  '血手': ['3053'],
  '死舞': ['3812'],
  dd: ['3812'],
  '吸蓝刀': ['3508'],
  er: ['3508'],
  '暴风大剑': ['1038'],
  bf: ['1038'],
  '大剑': ['1038'],
  '蓝惩': ['3706', '1400', '1401', '1402', '1416'],
  '绿惩': ['3711', '1408', '1409', '1410', '1418'],
  '红惩': ['3715', '1412', '1413', '1414', '1419'],
  '战士': ['1400', '1408', '1412'],
  '熔渣': ['1401', '1409', '1413', '3751'],
  '符能': ['1402', '1410', '1414'],
  '血刃': ['1416', '1418', '1419'],
  '布甲鞋': ['3047'],
  tabi: ['3047'],
  '水银鞋': ['3111'],
  mercs: ['3111'],
  '攻速鞋': ['3006'],
  '法穿鞋': ['3020'],
  '五速鞋': ['3117'],
  '三速鞋': ['3009'],
  'cd鞋': ['3158'],
  '明朗鞋': ['3158'],
  '真眼': ['2043'],
  '粉眼': ['2043'],
  '红药': ['2003'],
  '血瓶': ['2003'],
  '复用': ['2031'],
  '腐败': ['2033'],
  '多兰剑': ['1055'],
  '多兰戒': ['1056'],
  '多兰盾': ['1054'],
  '黄饰品': ['3340'],
  '黄眼': ['3340'],
  '扫描': ['3341', '3364'],
  '蓝饰品': ['3363'],
  '远见': ['3363'],
  '神谕': ['3364'],
});

const whole = (n) => Number.isSafeInteger(n) && n >= 0;

function cloneSlots(slots) {
  return slots.map((slot) => (slot ? { ...slot } : null));
}

function normalizeSlot(slot) {
  if (!slot) return null;
  if (typeof slot.itemId !== 'string' || !slot.itemId || !whole(slot.count) || slot.count < 1 || !whole(slot.paidGold)) {
    throw new Error('装备栏位数据无效');
  }
  return { itemId: slot.itemId, count: slot.count, paidGold: slot.paidGold };
}

function makeInventoryState({ earnedGold, spentGold, realizedLoss, trinketId, slots, history }) {
  const safeEarned = earnedGold;
  const safeSpent = spentGold;
  const safeLoss = realizedLoss;
  const pocketGold = Math.max(0, safeEarned - safeSpent - safeLoss);
  return {
    earnedGold: safeEarned,
    spentGold: safeSpent,
    realizedLoss: safeLoss,
    pocketGold,
    trinketId: trinketId ?? null,
    slots: cloneSlots(slots),
    history: [...history],
  };
}

/** 从离线 JSON（data/items_s6_6_18.json）创建只读装备目录并校验引用完整性。 */
export function createItemCatalog(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.items)) {
    throw new Error('装备数据格式无效：缺少 items 数组');
  }
  const byId = new Map();
  const items = [];
  for (const raw of data.items) {
    if (!raw || typeof raw.id !== 'string' || !raw.id.trim()) {
      throw new Error('装备条目缺少合法 ID');
    }
    if (byId.has(raw.id)) {
      throw new Error(`装备 ID 重复: ${raw.id}`);
    }
    const item = {
      ...raw,
      from: [...(raw.from || [])],
      into: [...(raw.into || [])],
      tags: [...(raw.tags || [])],
      stats: { ...(raw.stats || {}) },
      statFilters: [...(raw.statFilters || [])],
      classTags: [...(raw.classTags || [])],
      gold: { ...raw.gold },
    };
    byId.set(item.id, item);
    items.push(item);
  }
  for (const item of items) {
    for (const ref of [...item.from, ...item.into]) {
      if (!byId.has(ref)) {
        throw new Error(`装备合成树存在断链引用: ${item.id} -> ${ref}`);
      }
    }
  }
  return {
    version: String(data.version || '6.18.1'),
    items,
    byId,
  };
}

export function getItem(catalog, itemId) {
  if (typeof itemId !== 'string') return null;
  return catalog?.byId?.get(itemId) ?? null;
}

/** 展开指定装备的交互式合成树（上方可合成 → 当前装备 → 下方递归合成配方）。 */
export function getBuildTree(catalog, itemId) {
  const item = getItem(catalog, itemId);
  if (!item) return null;

  const buildFrom = (id, pathSet) => {
    const node = getItem(catalog, id);
    if (!node) return null;
    if (pathSet.has(id)) {
      return { item: node, children: [] };
    }
    const nextPath = new Set(pathSet);
    nextPath.add(id);
    return {
      item: node,
      children: node.from.map((fid) => buildFrom(fid, nextPath)).filter(Boolean),
    };
  };

  return {
    item,
    fromTree: buildFrom(item.id, new Set()),
    into: item.into.map((tid) => getItem(catalog, tid)).filter(Boolean),
  };
}

/** 中文名、ID、描述与常见简称/英文缩写搜索。 */
export function searchItems(catalog, query, items = catalog.items) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return [...items];

  const aliasIds = new Set();
  for (const [alias, ids] of Object.entries(SEARCH_ALIASES)) {
    if (alias.includes(q) || q.includes(alias)) {
      if (alias === q || (q.length >= 2 && alias.includes(q))) {
        ids.forEach((id) => aliasIds.add(id));
      }
    }
  }

  return items.filter((item) => {
    if (aliasIds.has(item.id)) return true;
    if (item.id === q || item.id.includes(q)) return true;
    if (item.name.toLowerCase().includes(q)) return true;
    if (item.plaintext && item.plaintext.toLowerCase().includes(q)) return true;
    if (item.description && item.description.toLowerCase().includes(q)) return true;
    return false;
  });
}

/** 获取某个位置在 S6 6.18 下的默认推荐装备分组。 */
export function getRoleRecommendations(catalog, role = 'ADC') {
  const key = ROLES.includes(role) ? role : 'ADC';
  const def = S6_ROLE_RECOMMENDATIONS[key];
  const resolveList = (ids) => ids.map((id) => getItem(catalog, id)).filter(Boolean);
  return {
    role: key,
    groups: [
      { id: 'starter', label: '出门装', items: resolveList(def.starter) },
      { id: 'boots', label: '鞋子选择', items: resolveList(def.boots) },
      { id: 'core', label: '核心成装', items: resolveList(def.core) },
      { id: 'situational', label: '进阶 / 局势装', items: resolveList(def.situational) },
      { id: 'consumable', label: '消耗品与饰品', items: resolveList(def.consumable) },
    ],
  };
}

/** 综合筛选装备列表。 */
export function filterItems(catalog, {
  query = '',
  classTag = '',
  stats = [],
  tier = '',
  champion = '',
  includeUnpurchasable = false,
} = {}) {
  const requiredStats = Array.isArray(stats) ? stats.filter(Boolean) : [];
  let list = catalog.items.filter((item) => {
    if (!includeUnpurchasable && !item.gold.purchasable) return false;
    if (item.requiredChampion && champion && item.requiredChampion !== champion) return false;
    if (classTag && !item.classTags.includes(classTag)) return false;
    if (tier && item.tier !== tier) return false;
    if (requiredStats.length > 0 && !requiredStats.every((st) => item.statFilters.includes(st))) return false;
    return true;
  });
  if (String(query ?? '').trim()) {
    list = searchItems(catalog, query, list);
  }
  return list;
}

/** 创建不可变风格的初始装备栏（6 主格 + 1 饰品格 + 撤销栈）。 */
export function createInventory({
  earnedGold = 500,
  trinketId = '3340',
  slots = null,
  spentGold = 0,
  realizedLoss = 0,
  history = [],
} = {}) {
  if (!whole(earnedGold) || !whole(spentGold) || !whole(realizedLoss)) {
    throw new Error('金币金额必须为非负安全整数');
  }
  if (spentGold + realizedLoss > earnedGold) {
    throw new Error('已投入金币与折损之和不能超过总获得金币');
  }
  const normalizedSlots = slots
    ? slots.map(normalizeSlot)
    : Array.from({ length: INVENTORY_SLOTS }, () => null);
  if (normalizedSlots.length !== INVENTORY_SLOTS) {
    throw new Error(`装备主栏位数量必须为 ${INVENTORY_SLOTS}`);
  }
  return makeInventoryState({
    earnedGold,
    spentGold,
    realizedLoss,
    trinketId: trinketId ?? null,
    slots: normalizedSlots,
    history,
  });
}

/**
 * 调整总获得金币（如预览页切换对局时间轴）。
 * 若新金币低于当前已投入+折损，则安全清空栏位以确保 0 <= spentGold <= earnedGold。
 */
export function setEarnedGold(catalog, inventory, nextEarnedGold) {
  if (!whole(nextEarnedGold)) throw new Error('总获得金币必须为非负安全整数');
  if (nextEarnedGold < inventory.spentGold + inventory.realizedLoss) {
    return createInventory({
      earnedGold: nextEarnedGold,
      trinketId: inventory.trinketId,
    });
  }
  return makeInventoryState({
    earnedGold: nextEarnedGold,
    spentGold: inventory.spentGold,
    realizedLoss: inventory.realizedLoss,
    trinketId: inventory.trinketId,
    slots: inventory.slots,
    history: inventory.history,
  });
}

/** 提交本回合的装备变更，下一回合不能撤销已提交的操作。 */
export function commitInventory(inventory) {
  return makeInventoryState({ ...inventory, history: [] });
}

function unitPaidGold(slot) {
  if (!slot || slot.count <= 0) return 0;
  return Math.floor(slot.paidGold / slot.count);
}

// Jungle 标签也包含药水、饰品和须同时参与合成的 1039 + 1041；只限制打野刀及其附魔。
const S6_JUNGLE_BLADES = new Set(['3706', '3711', '3715']);
const S6_HEALTH_POTIONS = new Set(['2003', '2031', '2032', '2033']);

function exclusiveGroup(item) {
  if (!item) return null;
  if (item.isBoots) return 'BOOTS';
  if (item.tags.includes('GoldPer')) return 'GOLD_INCOME';
  if (S6_JUNGLE_BLADES.has(item.id) || item.from.some((id) => S6_JUNGLE_BLADES.has(id))) return 'JUNGLE';
  if (S6_HEALTH_POTIONS.has(item.id)) return 'HEALTH_POTION';
  return null;
}

/**
 * 递归抵扣已拥有的合成组件（含重复组件如两把长剑），返回实际还需花费与栏位变更预测。
 * 满 6 格时，若本次购买能消耗至少 1 个已拥有组件并腾出位置，仍允许合成购买。
 */
export function quotePurchase(catalog, inventory, itemId) {
  const item = getItem(catalog, itemId);
  if (!item) {
    return {
      itemId,
      item: null,
      baseCost: 0,
      effectiveCost: 0,
      creditedGold: 0,
      consumedSlots: [],
      matchedItemIds: [],
      resultingSlotCount: inventory.slots.filter(Boolean).length,
      stacksIntoSlot: null,
      isTrinket: false,
      canBuy: false,
      reason: 'ITEM_NOT_FOUND',
      shortfall: 0,
    };
  }

  const usedCount = inventory.slots.filter(Boolean).length;
  const baseCost = item.gold.total;

  // 饰品独立栏位管理，不占主格、免费切换
  if (item.isTrinket) {
    const canBuy = item.gold.purchasable && baseCost <= inventory.pocketGold;
    return {
      itemId: item.id,
      item,
      baseCost,
      effectiveCost: baseCost,
      creditedGold: 0,
      consumedSlots: [],
      matchedItemIds: [],
      resultingSlotCount: usedCount,
      stacksIntoSlot: null,
      isTrinket: true,
      canBuy,
      reason: !item.gold.purchasable ? 'NOT_PURCHASABLE' : (canBuy ? null : 'INSUFFICIENT_GOLD'),
      shortfall: canBuy ? 0 : Math.max(0, baseCost - inventory.pocketGold),
    };
  }

  if (!item.gold.purchasable) {
    return {
      itemId: item.id,
      item,
      baseCost,
      effectiveCost: baseCost,
      creditedGold: 0,
      consumedSlots: [],
      matchedItemIds: [],
      resultingSlotCount: usedCount,
      stacksIntoSlot: null,
      isTrinket: false,
      canBuy: false,
      reason: 'NOT_PURCHASABLE',
      shortfall: 0,
    };
  }

  // 可堆叠消耗品处理
  const stackable = item.maxStack > 1;
  let stacksIntoSlot = null;
  if (stackable) {
    const existingIndex = inventory.slots.findIndex((s) => s && s.itemId === item.id);
    stacksIntoSlot = existingIndex >= 0 ? existingIndex : null;
    const totalOwned = inventory.slots.reduce((acc, s) => acc + (s && s.itemId === item.id ? s.count : 0), 0);
    if (totalOwned >= item.maxStack) {
      return {
        itemId: item.id,
        item,
        baseCost,
        effectiveCost: baseCost,
        creditedGold: 0,
        consumedSlots: [],
        matchedItemIds: [],
        resultingSlotCount: usedCount,
        stacksIntoSlot,
        isTrinket: false,
        canBuy: false,
        reason: 'MAX_STACK',
        shortfall: 0,
      };
    }
  }

  // 普通装备 / 合成装：自顶向下贪心匹配已拥有的组件（支持重复组件如多把长剑）
  const reserved = new Set();
  const consumedSlots = [];
  const matchedItemIds = [];
  let creditedGold = 0;

  function matchChildren(parentItem) {
    for (const childId of parentItem.from) {
      const childIdx = inventory.slots.findIndex((s, idx) => s && !reserved.has(idx) && s.itemId === childId);
      if (childIdx >= 0) {
        const childItem = getItem(catalog, childId);
        reserved.add(childIdx);
        consumedSlots.push(childIdx);
        matchedItemIds.push(childId);
        // 抵扣按原价计算（商店合成抵扣规则：已拥有组件全额折算）
        creditedGold += childItem ? childItem.gold.total : inventory.slots[childIdx].paidGold;
        continue;
      }
      const childItem = getItem(catalog, childId);
      if (childItem && childItem.from.length > 0) {
        matchChildren(childItem);
      }
    }
  }

  if (!stackable && item.from.length > 0) {
    matchChildren(item);
  }

  // 只检查购买后仍会独立存在的栏位，允许原件升级及同种药水续叠。
  const group = exclusiveGroup(item);
  const conflict = group && inventory.slots.some((slot, idx) =>
    slot && idx !== stacksIntoSlot && !reserved.has(idx) && exclusiveGroup(getItem(catalog, slot.itemId)) === group);

  consumedSlots.sort((a, b) => a - b);
  creditedGold = Math.min(baseCost, creditedGold);
  const effectiveCost = Math.max(0, baseCost - creditedGold);
  const resultingSlotCount = usedCount - consumedSlots.length + (stacksIntoSlot === null ? 1 : 0);
  const hasGold = effectiveCost <= inventory.pocketGold;
  let reason = null;
  if (conflict) reason = 'ITEM_CONFLICT';
  else if (resultingSlotCount > INVENTORY_SLOTS) reason = 'INVENTORY_FULL';
  else if (!hasGold) reason = 'INSUFFICIENT_GOLD';

  return {
    itemId: item.id,
    item,
    baseCost,
    effectiveCost,
    creditedGold,
    consumedSlots,
    matchedItemIds,
    resultingSlotCount,
    stacksIntoSlot,
    isTrinket: false,
    canBuy: reason === null,
    reason,
    shortfall: Math.max(0, effectiveCost - inventory.pocketGold),
  };
}

function pushHistory(inventory, kind, meta = {}) {
  return [
    ...inventory.history,
    {
      kind,
      meta,
      prev: {
        earnedGold: inventory.earnedGold,
        spentGold: inventory.spentGold,
        realizedLoss: inventory.realizedLoss,
        trinketId: inventory.trinketId,
        slots: cloneSlots(inventory.slots),
      },
    },
  ];
}

/** 独立饰品格管理（不占 6 个主格、不计入 coreItems）。 */
export function setTrinket(catalog, inventory, itemId) {
  if (itemId === null) {
    return makeInventoryState({
      earnedGold: inventory.earnedGold,
      spentGold: inventory.spentGold,
      realizedLoss: inventory.realizedLoss,
      trinketId: null,
      slots: inventory.slots,
      history: pushHistory(inventory, 'TRINKET', { itemId: null }),
    });
  }
  const item = getItem(catalog, itemId);
  if (!item || !item.isTrinket) {
    throw new Error(`不是合法的 S6 饰品装备: ${itemId}`);
  }
  if (!item.gold.purchasable) {
    throw new Error(`该饰品不可购买: ${item.name}`);
  }
  if (inventory.trinketId === item.id) return inventory;
  const cost = item.gold.total;
  if (cost > inventory.pocketGold) {
    throw new Error(`金币不足，无法更换饰品 ${item.name}`);
  }
  return makeInventoryState({
    earnedGold: inventory.earnedGold,
    spentGold: inventory.spentGold + cost,
    realizedLoss: inventory.realizedLoss,
    trinketId: item.id,
    slots: inventory.slots,
    history: pushHistory(inventory, 'TRINKET', { itemId: item.id, cost }),
  });
}

/** 购买装备（返回新状态，不修改原 inventory 对象）。 */
export function buyItem(catalog, inventory, itemId) {
  const quote = quotePurchase(catalog, inventory, itemId);
  if (!quote.canBuy) {
    const labels = {
      ITEM_NOT_FOUND: '装备不存在',
      NOT_PURCHASABLE: '该装备不可直接购买',
      ITEM_CONFLICT: '装备冲突：该装备与已有装备互斥',
      MAX_STACK: '已达最大堆叠上限',
      INVENTORY_FULL: '装备栏已满',
      INSUFFICIENT_GOLD: `金币不足，还差 ${quote.shortfall}`,
    };
    const error = new Error(labels[quote.reason] || '无法购买该装备');
    error.reason = quote.reason;
    throw error;
  }

  if (quote.isTrinket) {
    return setTrinket(catalog, inventory, itemId);
  }

  const nextSlots = cloneSlots(inventory.slots);
  let nextSpent = inventory.spentGold;

  if (quote.stacksIntoSlot !== null) {
    const target = nextSlots[quote.stacksIntoSlot];
    nextSlots[quote.stacksIntoSlot] = {
      itemId: target.itemId,
      count: target.count + 1,
      paidGold: target.paidGold + quote.effectiveCost,
    };
    nextSpent += quote.effectiveCost;
  } else {
    let consumedPaidSum = 0;
    for (const idx of quote.consumedSlots) {
      const removed = nextSlots[idx];
      if (removed) consumedPaidSum += removed.paidGold;
      nextSlots[idx] = null;
    }
    const targetIdx = nextSlots.findIndex((s) => s === null);
    if (targetIdx < 0) throw new Error('装备栏已满');
    nextSlots[targetIdx] = {
      itemId: quote.item.id,
      count: 1,
      paidGold: consumedPaidSum + quote.effectiveCost,
    };
    nextSpent += quote.effectiveCost;
  }

  return makeInventoryState({
    earnedGold: inventory.earnedGold,
    spentGold: nextSpent,
    realizedLoss: inventory.realizedLoss,
    trinketId: inventory.trinketId,
    slots: nextSlots,
    history: pushHistory(inventory, 'BUY', {
      itemId: quote.item.id,
      effectiveCost: quote.effectiveCost,
      creditedGold: quote.creditedGold,
      consumedSlots: [...quote.consumedSlots],
    }),
  });
}

/** 按 item.gold.sell 出售指定主格装备；保持总 earnedGold 不变，0 <= spentGold <= earnedGold。 */
export function sellSlot(catalog, inventory, slotIndex) {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= INVENTORY_SLOTS) {
    throw new Error('装备栏索引越界');
  }
  const slot = inventory.slots[slotIndex];
  if (!slot) throw new Error('该栏位为空');
  const item = getItem(catalog, slot.itemId);
  if (!item) throw new Error(`未知装备: ${slot.itemId}`);

  const nextSlots = cloneSlots(inventory.slots);
  const removedPaid = unitPaidGold(slot);
  const refund = Math.min(item.gold.sell, removedPaid);
  const loss = Math.max(0, removedPaid - refund);

  if (slot.count > 1) {
    nextSlots[slotIndex] = {
      itemId: slot.itemId,
      count: slot.count - 1,
      paidGold: slot.paidGold - removedPaid,
    };
  } else {
    nextSlots[slotIndex] = null;
  }

  const nextSpent = Math.max(0, inventory.spentGold - removedPaid);
  const nextLoss = Math.min(inventory.earnedGold - nextSpent, inventory.realizedLoss + loss);

  return makeInventoryState({
    earnedGold: inventory.earnedGold,
    spentGold: nextSpent,
    realizedLoss: nextLoss,
    trinketId: inventory.trinketId,
    slots: nextSlots,
    history: pushHistory(inventory, 'SELL', {
      slotIndex,
      itemId: item.id,
      refund,
      loss,
    }),
  });
}

/** 使用消耗品（例如生命药水、合剂、真视守卫）。 */
export function consumeSlot(catalog, inventory, slotIndex) {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= INVENTORY_SLOTS) {
    throw new Error('装备栏索引越界');
  }
  const slot = inventory.slots[slotIndex];
  if (!slot) throw new Error('该栏位为空');
  const item = getItem(catalog, slot.itemId);
  if (!item) throw new Error(`未知装备: ${slot.itemId}`);
  if (!item.consumed) {
    throw new Error(`${item.name} 不是可消耗物品`);
  }

  const nextSlots = cloneSlots(inventory.slots);
  const removedPaid = unitPaidGold(slot);

  if (slot.count > 1) {
    nextSlots[slotIndex] = {
      itemId: slot.itemId,
      count: slot.count - 1,
      paidGold: slot.paidGold - removedPaid,
    };
  } else {
    nextSlots[slotIndex] = null;
  }

  const nextSpent = Math.max(0, inventory.spentGold - removedPaid);
  const nextLoss = Math.min(inventory.earnedGold - nextSpent, inventory.realizedLoss + removedPaid);

  return makeInventoryState({
    earnedGold: inventory.earnedGold,
    spentGold: nextSpent,
    realizedLoss: nextLoss,
    trinketId: inventory.trinketId,
    slots: nextSlots,
    history: pushHistory(inventory, 'CONSUME', {
      slotIndex,
      itemId: item.id,
    }),
  });
}

/** 只撤销商店操作，不回滚之后获得的收入。 */
export function undoLastAction(catalog, inventory) {
  if (!inventory.history.length) return inventory;
  const nextHistory = [...inventory.history];
  const { prev } = nextHistory.pop();
  // 出售后若向前回拨时间轴，当前收入可能已不足以恢复原装备。
  if (prev.spentGold + prev.realizedLoss > inventory.earnedGold) {
    throw new Error('当前金币不足，无法撤销该操作');
  }
  return makeInventoryState({ ...prev, earnedGold: inventory.earnedGold, history: nextHistory });
}

/**
 * 转换为 evaluatePlayerPower 严格接收的 facts 对象：{ spentGold, coreItems }。
 * 不含任何未允许字段；保证 coreItems 为最多 6 个不重复成装 ID，且非空时 spentGold > 0。
 */
export function toPowerFacts(catalog, inventory) {
  const spentGold = Math.min(
    Math.max(0, Math.floor(inventory.spentGold)),
    Math.max(0, Math.floor(inventory.earnedGold)),
  );
  const coreSet = new Set();
  for (const slot of inventory.slots) {
    if (!slot) continue;
    const item = getItem(catalog, slot.itemId);
    if (!item || !item.isCore || item.isBoots || item.isTrinket || item.consumed) continue;
    coreSet.add(item.id);
    if (coreSet.size >= INVENTORY_SLOTS) break;
  }
  const coreItems = [...coreSet];
  //  defensive guard：若意外出现核心成装但 spentGold 为 0，不向 evaluatePlayerPower 抛异常
  return {
    spentGold,
    coreItems: spentGold > 0 ? coreItems : [],
  };
}

/**
 * 拼装可传入 createMatch().step(turnKey, decisions, combatState) 的局内装备补丁。
 * sideKey 必须是系列赛身份 'A' 或 'B'。
 */
export function toCombatStatePatch(catalog, sideKey, role, inventory, extra = {}) {
  if (sideKey !== 'A' && sideKey !== 'B') {
    throw new Error('sideKey 须为 A 或 B');
  }
  if (!ROLES.includes(role)) {
    throw new Error(`非法位置: ${role}`);
  }
  const facts = toPowerFacts(catalog, inventory);
  if (Object.hasOwn(extra, 'ultReady') && typeof extra.ultReady === 'boolean') {
    facts.ultReady = extra.ultReady;
  }
  if (Object.hasOwn(extra, 'stacks') && extra.stacks && typeof extra.stacks === 'object') {
    facts.stacks = { ...extra.stacks };
  }
  return {
    [sideKey]: {
      [role]: facts,
    },
  };
}

// 6.18：出门装、第一大件、鞋、后续大件。按位置匹配英雄，避免把别路的打野刀/工资装带过来。
// 核心对照 s6_power_profiles；魔切、炽天使只买合法前身，蛇女不买鞋。
const S6_AUTO_BUILDS = {
  Top: {
    default: ['1054', '3071', '3047', '3742', '3065', '3143', '3026'],
    Poppy:   ['1054', '3068', '3111', '3025', '3065', '3026', '3143'],
    Kennen:  ['1055', '3152', '3020', '3157', '3001', '3135', '3089'],
    Gnar:    ['1055', '3071', '3047', '3022', '3065', '3143', '3026'],
    Rumble:  ['1054', '3151', '3020', '3116', '3157', '3135', '3089'],
    Jayce:   ['1055', '3142', '3158', '3071', '3156', '3036', '3026'],
    Trundle: ['1054', '3068', '3111', '3065', '3748', '3143', '3026'],
  },
  Jungle: {
    default: ['1041', '1408', '3111', '3071', '3742', '3065', '3026'],
    Olaf:    ['1039', '1401', '3009', '3065', '3742', '3071', '3026'],
    LeeSin:  ['1041', '1400', '3117', '3071', '3742', '3065', '3026'],
    RekSai:  ['1041', '1401', '3111', '3748', '3065', '3742', '3026'],
    Graves:  ['1041', '1412', '3047', '3046', '3071', '3156', '3026'],
    Nidalee: ['1039', '1402', '3158', '3116', '3157', '3135', '3089'],
    Elise:   ['1039', '1402', '3020', '3116', '3151', '3157', '3135'],
  },
  Mid: {
    default:    ['1056', '3165', '3020', '3116', '3157', '3135', '3089'],
    Orianna:    ['1056', '3165', '3020', '3116', '3089', '3135', '3157'],
    Syndra:     ['1056', '3165', '3020', '3116', '3135', '3089', '3157'],
    Viktor:     ['1056', '3198', '3020', '3116', '3100', '3135', '3089'],
    Ryze:       ['1027', '3027', '3158', '3003', '3116', '3135', '3089'],
    Cassiopeia: ['1027', '3003', null,   '3116', '3151', '3135', '3089', '3157'],
    Vladimir:   ['1054', '3152', '3158', '3116', '3157', '3135', '3089'],
  },
  ADC: {
    default: ['1055', '3031', '3006', '3094', '3036', '3072', '3026'],
    Ezreal:  ['1055', '3004', '3158', '3025', '3153', '3036', '3139'],
    Jhin:    ['1055', '3142', '3009', '3147', '3094', '3031', '3036'],
    Caitlyn: ['1055', '3031', '3006', '3085', '3094', '3036', '3072'],
    Lucian:  ['1055', '3142', '3158', '3071', '3094', '3031', '3036'],
    Sivir:   ['1055', '3508', '3006', '3046', '3031', '3036', '3072'],
    Ashe:    ['1055', '3508', '3006', '3085', '3031', '3036', '3072'],
  },
  Support: {
    default: ['3301', '2302', '3117', '3190', '3222', '3504', '3050'],
    Karma:   ['3303', '2301', '3158', '3190', '3504', '3222', '3174'],
    Zyra:    ['3303', '2301', '3020', '3116', '3151', '3135', '3157'],
    Nami:    ['3303', '2301', '3158', '3190', '3504', '3222', '3174'],
    Alistar: ['3302', '2303', '3117', '3190', '3110', '3143', '3065'],
    Braum:   ['3302', '2303', '3111', '3190', '3143', '3050', '3065'],
    Bard:    ['3303', '2301', '3117', '3190', '3050', '3222', '3742'],
  },
};

// 接管手动出装时保留已有惩戒颜色和工资装路线；已成型的不另买一套。
function autoShopFirstItem(catalog, first, owned) {
  const target = getItem(catalog, first);
  if (exclusiveGroup(target) === 'JUNGLE') {
    const blade = owned.find((item) => exclusiveGroup(item) === 'JUNGLE');
    if (blade?.isCore) return blade.id;
    if (blade && !target.from.includes(blade.id)) {
      // 同附魔不同惩戒的配方共用非打野刀部件。
      return blade.into.find((id) => getItem(catalog, id).from.some((part) => target.from.includes(part))) ?? first;
    }
  }
  if (target?.goldGen) {
    const income = owned.find((item) => item.goldGen);
    if (income?.isCore) return income.from.includes('2049') ? income.id : '2045';
    const kind = income?.goldGen.kind ?? target.goldGen.kind;
    const needSightstone = !owned.some((item) => item.id === '2045');
    return catalog.items.find((item) => item.isCore && item.goldGen?.kind === kind &&
      item.from.includes('2049') === needSightstone)?.id ?? first;
  }
  return first;
}

// 只为当前目标垫小件；优先惩戒、眼石、女神泪、遗失的章节，再选能合出的高阶组件。
function autoShopComponent(catalog, inv, goal, champId) {
  const parts = new Set(goal.item.from);
  for (const id of parts) {
    for (const child of getItem(catalog, id).from) parts.add(child);
  }
  const priority = (item) => S6_JUNGLE_BLADES.has(item.id) || ['2049', '3070', '3802'].includes(item.id);
  const candidates = [...parts].map((id) => getItem(catalog, id))
    .sort((a, b) => priority(b) - priority(a) || b.gold.total - a.gold.total);
  for (const part of candidates) {
    if (part.requiredChampion && part.requiredChampion !== champId) continue;
    const q = quotePurchase(catalog, inv, part.id);
    if (!q.canBuy || !q.effectiveCost) continue;
    // 最后一格留给成装；满格仍可原位升级、合并已有散件。
    if (q.resultingSlotCount === INVENTORY_SLOTS && !q.consumedSlots.length) continue;
    const next = buyItem(catalog, inv, part.id);
    const after = quotePurchase(catalog, next, goal.itemId);
    // 复用商店的多级抵扣与重复件匹配：每一金都须真正推进目标，不能多买一把剑卡格。
    if (after.reason === 'INSUFFICIENT_GOLD' && goal.effectiveCost - after.effectiveCost === q.effectiveCost) {
      return part.id;
    }
  }
  return null;
}

/** 纯规划：结果按顺序逐次 buyItem 即可，不自动出售、消耗、进化或改动玩家饰品。 */
export function planAutoPurchases(catalog, inventory, role, champId, { level = 1 } = {}) {
  const builds = ROLES.includes(role) ? S6_AUTO_BUILDS[role] : S6_AUTO_BUILDS.ADC;
  const [starter, first, boots, ...later] = Object.hasOwn(builds, champId) ? builds[champId] : builds.default;
  const owned = inventory.slots.filter(Boolean).map((slot) => getItem(catalog, slot.itemId)).filter(Boolean);
  // 只在开局买一次。药水不会自动消耗，不用它填满余额；囤金或中途接管直接走合成路线。
  if (level <= 1 && inventory.earnedGold <= 500) {
    return !owned.some((item) => !item.consumed) && quotePurchase(catalog, inventory, starter).canBuy ? [starter] : [];
  }

  const targets = [autoShopFirstItem(catalog, first, owned), boots, ...later].filter(Boolean);
  const done = new Set(owned.map((item) => item.id));
  if (done.has('3040')) done.add('3003');
  if (done.has('3042')) done.add('3004');
  if (owned.some((item) => item.isBoots && item.id !== '1001')) done.add(boots);
  if (first === '3027' && !done.has(first) && !done.has('3003') && !quotePurchase(catalog, inventory, first).canBuy) {
    targets.unshift('3070'); // 瑞兹先垫泪，时光后再合大天使。
  }

  const plan = [];
  let inv = inventory;
  // 每步重报价，能整买就不拆单。满格或互斥时继续找可升级项；仅缺金币时不跳去买下一件。
  while (inv.pocketGold > 0 && plan.length < INVENTORY_SLOTS * 2) {
    let nextId = null;
    for (const id of targets) {
      if (done.has(id)) continue;
      const q = quotePurchase(catalog, inv, id);
      if (q.item?.requiredChampion && q.item.requiredChampion !== champId) continue;
      if (q.canBuy) {
        nextId = id;
        done.add(id);
        break;
      }
      if (q.reason !== 'INSUFFICIENT_GOLD') continue;
      nextId = autoShopComponent(catalog, inv, q, champId);
      if (!nextId && boots && !done.has(boots)) {
        const base = quotePurchase(catalog, inv, '1001');
        if (base.canBuy && base.resultingSlotCount < INVENTORY_SLOTS) nextId = '1001';
      }
      break;
    }
    if (!nextId) break;
    inv = buyItem(catalog, inv, nextId);
    plan.push(nextId);
  }
  return plan;
}
