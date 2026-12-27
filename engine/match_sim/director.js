// S6（6.18）对战导演引擎：无 DOM、无网络，串联 createMatch、10 人 item_shop、map_coords 与 narrator_s6。
import { createMatch } from './index.js';
import { ROLES } from './economy.js';
import { selectAction } from './tactics.js';
import {
  buyItem,
  commitInventory,
  consumeSlot,
  createInventory,
  getItem,
  planAutoPurchases,
  quotePurchase,
  sellSlot,
  setEarnedGold,
  setTrinket,
  toPowerFacts,
  undoLastAction,
} from './item_shop.js';
import { buildTurnFramePositions, computeTurretStates } from './map_coords.js';
import { buildHandoffPrompt, buildOpeningBrief, formatTurnCast } from './narrator_s6.js';

const SIDES = Object.freeze(['BLUE', 'RED']);
const MAX_PREBUY_ITEMS = 6;

const POT_BY_PHASE = Object.freeze({
  OPENING: 450,
  EARLY: 600,
  MID: 1000,
  LATE: 1450,
  ENDGAME: 1800,
  FINAL: 1800,
});

const OBJECTIVE_LABELS = Object.freeze({
  HERALD: '峡谷先锋',
  BARON: '纳什男爵',
  DRAGON: '元素亚龙',
  ELDER: '远古巨龙',
  LANE: '边路推进',
  JUNGLE: '野区争夺',
});

const POKER_RULES = Object.freeze([
  Object.freeze({
    id: 'CLASH',
    title: '进攻对上同区',
    tag: '加倍决战',
    detail: '双攻同区 → 拼绝对经济与战力，赢家全吃底池',
  }),
  Object.freeze({
    id: 'TRADE',
    title: '进攻错开异区',
    tag: '互换资源',
    detail: '双攻异区 → 各拿一边，败者保底 0.65R',
  }),
  Object.freeze({
    id: 'COUNTER',
    title: '防守猜中方向',
    tag: '反咬一口',
    detail: '反蹲命中 → +20% 胜率，反打赢拿 1.25R',
  }),
  Object.freeze({
    id: 'FOLD',
    title: '防守未猜中',
    tag: '少损止损',
    detail: '扑空放弃大收益，仅留少许发育止损',
  }),
]);

const CHAMP_NAMES_CN = Object.freeze({
  Poppy: '波比',
  Olaf: '奥拉夫',
  Orianna: '奥莉安娜',
  Ezreal: '伊泽瑞尔',
  Karma: '卡尔玛',
  Kennen: '凯南',
  LeeSin: '李青',
  Syndra: '辛德拉',
  Jhin: '烬',
  Zyra: '婕拉',
  Gnar: '纳尔',
  RekSai: '雷克塞',
  Viktor: '维克托',
  Caitlyn: '凯特琳',
  Nami: '娜美',
  Rumble: '兰博',
  Graves: '格雷福斯',
  Ryze: '瑞兹',
  Lucian: '卢锡安',
  Alistar: '阿利斯塔',
  Jayce: '杰斯',
  Nidalee: '奈德丽',
  Cassiopeia: '卡西奥佩娅',
  Sivir: '希维尔',
  Braum: '布隆',
  Trundle: '特朗德尔',
  Elise: '伊莉丝',
  Vladimir: '弗拉基米尔',
  Ashe: '艾希',
  Bard: '巴德',
});

export const S6_PRESET_MATCHUPS = Object.freeze([
  Object.freeze({
    id: 'skt_vs_rox',
    label: 'SKT vs ROX',
    blueTeam: 'SKT',
    redTeam: 'ROX',
    blue: Object.freeze([
      Object.freeze({ role: 'Top', champId: 'Poppy', ign: 'Duke', ovr: 89 }),
      Object.freeze({ role: 'Jungle', champId: 'Olaf', ign: 'Bengi', ovr: 88 }),
      Object.freeze({ role: 'Mid', champId: 'Orianna', ign: 'Faker', ovr: 95 }),
      Object.freeze({ role: 'ADC', champId: 'Ezreal', ign: 'Bang', ovr: 92 }),
      Object.freeze({ role: 'Support', champId: 'Karma', ign: 'Wolf', ovr: 88 }),
    ]),
    red: Object.freeze([
      Object.freeze({ role: 'Top', champId: 'Kennen', ign: 'Smeb', ovr: 93 }),
      Object.freeze({ role: 'Jungle', champId: 'LeeSin', ign: 'Peanut', ovr: 91 }),
      Object.freeze({ role: 'Mid', champId: 'Syndra', ign: 'Kuro', ovr: 87 }),
      Object.freeze({ role: 'ADC', champId: 'Jhin', ign: 'PraY', ovr: 91 }),
      Object.freeze({ role: 'Support', champId: 'Zyra', ign: 'GorillA', ovr: 90 }),
    ]),
  }),
  Object.freeze({
    id: 'edg_vs_rng',
    label: 'EDG vs RNG',
    blueTeam: 'EDG',
    redTeam: 'RNG',
    blue: Object.freeze([
      Object.freeze({ role: 'Top', champId: 'Gnar', ign: 'Koro1', ovr: 87 }),
      Object.freeze({ role: 'Jungle', champId: 'RekSai', ign: 'Clearlove', ovr: 89 }),
      Object.freeze({ role: 'Mid', champId: 'Viktor', ign: 'Scout', ovr: 89 }),
      Object.freeze({ role: 'ADC', champId: 'Caitlyn', ign: 'Deft', ovr: 92 }),
      Object.freeze({ role: 'Support', champId: 'Nami', ign: 'Meiko', ovr: 90 }),
    ]),
    red: Object.freeze([
      Object.freeze({ role: 'Top', champId: 'Rumble', ign: 'Looper', ovr: 88 }),
      Object.freeze({ role: 'Jungle', champId: 'Graves', ign: 'Mlxg', ovr: 88 }),
      Object.freeze({ role: 'Mid', champId: 'Ryze', ign: 'Xiaohu', ovr: 89 }),
      Object.freeze({ role: 'ADC', champId: 'Lucian', ign: 'Uzi', ovr: 93 }),
      Object.freeze({ role: 'Support', champId: 'Alistar', ign: 'Mata', ovr: 91 }),
    ]),
  }),
  Object.freeze({
    id: 'ssg_vs_h2k',
    label: 'SSG vs H2K',
    blueTeam: 'SSG',
    redTeam: 'H2K',
    blue: Object.freeze([
      Object.freeze({ role: 'Top', champId: 'Jayce', ign: 'CuVee', ovr: 89 }),
      Object.freeze({ role: 'Jungle', champId: 'Nidalee', ign: 'Ambition', ovr: 89 }),
      Object.freeze({ role: 'Mid', champId: 'Cassiopeia', ign: 'Crown', ovr: 90 }),
      Object.freeze({ role: 'ADC', champId: 'Sivir', ign: 'Ruler', ovr: 88 }),
      Object.freeze({ role: 'Support', champId: 'Braum', ign: 'CoreJJ', ovr: 89 }),
    ]),
    red: Object.freeze([
      Object.freeze({ role: 'Top', champId: 'Trundle', ign: 'Odoamne', ovr: 86 }),
      Object.freeze({ role: 'Jungle', champId: 'Elise', ign: 'Jankos', ovr: 88 }),
      Object.freeze({ role: 'Mid', champId: 'Vladimir', ign: 'Ryu', ovr: 86 }),
      Object.freeze({ role: 'ADC', champId: 'Ashe', ign: 'FORG1VEN', ovr: 89 }),
      Object.freeze({ role: 'Support', champId: 'Bard', ign: 'Vander', ovr: 85 }),
    ]),
  }),
]);

export function buildPresetBoard(presetId, { blueSideName, redSideName } = {}) {
  const preset = S6_PRESET_MATCHUPS.find((p) => p.id === presetId);
  if (!preset) {
    throw new Error(`未知的 S6 预设对阵: ${presetId}`);
  }
  const byId = {};
  const makeSlots = (lineup) =>
    lineup.map((entry) => {
      byId[entry.champId] = {
        id: entry.champId,
        name_cn: CHAMP_NAMES_CN[entry.champId] ?? entry.champId,
        status: 'AVAILABLE',
        active_form: 'base',
        role_tiers: { [entry.role]: 'T1' },
      };
      return {
        assignedRole: entry.role,
        lockedChampId: entry.champId,
        ign: entry.ign,
        ovr: entry.ovr,
      };
    });

  return {
    phase: 'COMPLETE',
    teamNames: {
      BLUE: blueSideName ?? preset.blueTeam,
      RED: redSideName ?? preset.redTeam,
    },
    stagePool: {
      stage: {
        patch: '6.18',
        currentDate: '2016-10-22',
      },
      byId,
    },
    seriesContext: {
      currentSides: { BLUE: 'A', RED: 'B' },
    },
    slots: {
      BLUE: makeSlots(preset.blue),
      RED: makeSlots(preset.red),
    },
  };
}

function createSideInventories() {
  const out = {};
  for (const role of ROLES) {
    out[role] = createInventory({
      earnedGold: 500,
      trinketId: role === 'Jungle' || role === 'Support' ? '3341' : '3340',
    });
  }
  return out;
}

function cloneInventories(inventories) {
  return {
    BLUE: Object.fromEntries(ROLES.map((r) => [r, structuredClone(inventories.BLUE[r])])),
    RED: Object.fromEntries(ROLES.map((r) => [r, structuredClone(inventories.RED[r])])),
  };
}

function createSidePrebuys() {
  return {
    Top: [],
    Jungle: [],
    Mid: [],
    ADC: [],
    Support: [],
  };
}

function clonePrebuys(prebuys) {
  return {
    BLUE: Object.fromEntries(ROLES.map((r) => [r, [...prebuys.BLUE[r]]])),
    RED: Object.fromEntries(ROLES.map((r) => [r, [...prebuys.RED[r]]])),
  };
}

// 令牌只用于识别本地对局实例，不参与随机流；相同种子重开也不能沿用旧按钮。
let matchSerial = 0;

/** 单个面板只能执一方，或双 AI 观战。换边须新开对局。
 * 手动提交：submitTurn({turnKey: state.snapshot.next.turnKey, [己方]: 行动ID})。
 * 自动提交同时托管战术和装备；对手的牌、预购及交易历史不会发给面板。
 */
export function createS6MatchDirector({
  board,
  catalog,
  powerProfiles = [],
  teamNames,
  mode = 'B',
  controllers = { BLUE: 'HUMAN', RED: 'LOCAL_AI' },
  channel = 'official',
  seed = 42,
  runId = 's6-sim',
} = {}) {
  if (!board || board.phase !== 'COMPLETE') {
    throw new Error('需要 COMPLETE 状态的 BP 棋盘');
  }
  if (!catalog || !catalog.byId) {
    throw new Error('缺少有效的装备目录 catalog');
  }

  const resolvedTeamNames = {
    BLUE: teamNames?.BLUE ?? board.teamNames?.BLUE ?? '蓝方',
    RED: teamNames?.RED ?? board.teamNames?.RED ?? '红方',
  };
  const currentSides = {
    BLUE: board.seriesContext?.currentSides?.BLUE ?? 'A',
    RED: board.seriesContext?.currentSides?.RED ?? 'B',
  };

  let activeMode = mode === 'A' ? 'A' : 'B';
  let activeChannel = ['official', 'casual', 'hype'].includes(channel) ? channel : 'official';
  const activeControllers = { BLUE: controllers?.BLUE, RED: controllers?.RED };
  if (SIDES.some(side => !['LOCAL_AI', 'HUMAN'].includes(activeControllers[side])) ||
      SIDES.every(side => activeControllers[side] === 'HUMAN')) {
    throw new Error('对战面板仅支持单方执子或双 AI 观战');
  }
  const humanSide = SIDES.find(side => activeControllers[side] === 'HUMAN');
  if (typeof runId !== 'string' || !runId.length) throw new Error('无效对战编号');
  const match = createMatch(board, {
    seed,
    runId: `${runId}:${++matchSerial}`,
    powerProfiles,
    currentSides,
  });

  let inventories = {
    BLUE: createSideInventories(),
    RED: createSideInventories(),
  };

  let prebuys = {
    BLUE: createSidePrebuys(),
    RED: createSidePrebuys(),
  };
  let lastPrebuyEvents = [];

  const history = [];
  let lastEvent = null;
  let lastFramePositions = null;
  let lastCast = null;
  let handoffCursor = 1;
  let confirmed = false;

  const initialSnapshot = match.snapshot();
  let openingBrief = buildOpeningBrief(board, initialSnapshot, {
    channel: activeChannel,
    teamNames: resolvedTeamNames,
  });

  function checkSide(side) {
    if (!SIDES.includes(side)) throw new Error(`无效阵营: ${side}`);
  }
  function checkRole(role) {
    if (!ROLES.includes(role)) throw new Error(`无效位置: ${role}`);
  }

  function requireControl(side) {
    checkSide(side);
    if (side !== humanSide) throw new Error('不能操作非执子方');
    if (match.snapshot().winningSide) throw new Error('小局已经结束');
  }

  function checkPurchase(side, role, itemId) {
    const item = getItem(catalog, itemId);
    if (!item) throw new Error(`未知装备 ID: ${itemId}`);
    if (!item.gold.purchasable) throw new Error('该装备不可直接购买');
    const champId = initialSnapshot.teams[side].players.find(p => p.role === role).champId;
    if (item.requiredChampion && item.requiredChampion !== champId) throw new Error('该装备为其他英雄专属');
    if (champId === 'Cassiopeia' && item.isBoots) throw new Error('卡西奥佩娅不能购买鞋子');
  }

  function addPrebuy(side, role, itemId) {
    requireControl(side);
    checkRole(role);
    checkPurchase(side, role, itemId);
    if (quotePurchase(catalog, inventories[side][role], itemId).reason === 'ITEM_CONFLICT') {
      throw new Error('与已持有的装备互斥');
    }
    const queue = prebuys[side][role];
    if (queue.length < MAX_PREBUY_ITEMS && !queue.includes(itemId)) {
      queue.push(itemId);
    }
    return [...queue];
  }

  function removePrebuy(side, role, indexOrItemId) {
    requireControl(side);
    checkRole(role);
    const queue = prebuys[side][role];
    if (typeof indexOrItemId === 'number') {
      if (indexOrItemId >= 0 && indexOrItemId < queue.length) {
        queue.splice(indexOrItemId, 1);
      }
    } else {
      const idx = queue.indexOf(indexOrItemId);
      if (idx !== -1) {
        queue.splice(idx, 1);
      }
    }
    return [...queue];
  }

  function clearPrebuy(side, role) {
    requireControl(side);
    checkRole(role);
    prebuys[side][role] = [];
    return [];
  }

  function fillPrebuys(side, bags, queues) {
    const executed = [];
    for (const role of ROLES) {
      const queue = queues[role];
      while (queue.length) {
        const itemId = queue[0];
        const quote = quotePurchase(catalog, bags[role], itemId);
        // 手动购买或前一单可能已占用互斥类别；失效订单不应永久阻塞托管。
        if (quote.reason === 'ITEM_CONFLICT') {
          queue.shift();
          continue;
        }
        if (!quote.canBuy) break;
        bags[role] = buyItem(catalog, bags[role], itemId);
        queue.shift();
        executed.push({ side, role, itemId, itemName: quote.item.name, cost: quote.effectiveCost });
      }
    }
    return executed;
  }

  function processPrebuysForSide(side) {
    requireControl(side);
    const bags = { ...inventories[side] };
    const queues = structuredClone(prebuys[side]);
    const events = fillPrebuys(side, bags, queues);
    inventories[side] = bags;
    prebuys[side] = queues;
    lastPrebuyEvents.push(...events);
    return structuredClone(events);
  }

  function equip(players, bags, queues) {
    const bought = [];
    for (const { role, champId, level } of players) {
      if (queues[role].length) continue; // 不动用为预购保留的金币。
      const start = bags[role];
      const plan = planAutoPurchases(catalog, start, role, champId, { level });
      for (const itemId of plan) {
        bags[role] = buyItem(catalog, bags[role], itemId);
        bought.push({ role, itemId });
      }
      // 只在能立即换成下一件大件时卖掉上轮的多兰装，不为散件腾格或撤掉本轮手动购买。
      const full = bags[role];
      if (start.history.length || full.slots.includes(null)) continue;
      const index = full.slots.findIndex(s => ['1054', '1055', '1056'].includes(s.itemId));
      if (index < 0) continue;
      const sold = sellSlot(catalog, full, index);
      const [upgrade] = planAutoPurchases(catalog, sold, role, champId, { level });
      if (!getItem(catalog, upgrade)?.isCore) continue;
      bags[role] = buyItem(catalog, sold, upgrade);
      bought.push({ role, itemId: upgrade, soldItemId: full.slots[index].itemId });
    }
    return bought;
  }

  function autoBuyForSide(side) {
    requireControl(side);
    const bags = { ...inventories[side] };
    const bought = equip(match.snapshot().teams[side].players, bags, prebuys[side]);
    inventories[side] = bags;
    return bought;
  }

  function buildCombatState(bags) {
    const combatState = {};
    for (const side of SIDES) {
      combatState[currentSides[side]] = Object.fromEntries(
        ROLES.map(role => [role, toPowerFacts(catalog, bags[side][role])]),
      );
    }
    return combatState;
  }

  function computeNeedsHumanInput(snap) {
    if (snap.winningSide || !humanSide) return false;
    if (activeMode === 'A') {
      const keyTurn = snap.next?.keyTurn;
      return keyTurn === 'OPENING' || keyTurn === 'HERALD';
    }
    return true;
  }

  function getStatus(snap) {
    if (snap.winningSide) {
      return confirmed ? 'CONFIRMED' : 'ENDED';
    }
    return computeNeedsHumanInput(snap) ? 'CHOOSING' : 'READY';
  }

  function buildPublicEvents(snap) {
    const phase = snap.next?.phase ?? 'EARLY';
    const keyTurn = snap.next?.keyTurn ?? null;
    const isFinal = phase === 'FINAL' || keyTurn === 'FINAL';
    const isOpening = phase === 'OPENING' || keyTurn === 'OPENING';
    const pot = POT_BY_PHASE[phase] ?? (isFinal ? 1800 : isOpening ? 450 : 600);

    let slots;
    if (isFinal) {
      slots = [
        {
          id: 'UPPER',
          zone: 'U',
          label: '正面强开',
          objective: null,
          objectiveLabel: '强开决战',
          desc: '正面集火强开，克制侧翼切入，怕反手保护',
        },
        {
          id: 'LOWER',
          zone: 'L',
          label: '反手保护',
          objective: null,
          objectiveLabel: '反手反打',
          desc: '保核心反手接团，克制正面强开，怕侧翼切入',
        },
        {
          id: 'CONTROL',
          zone: 'T',
          label: '侧翼切入',
          objective: null,
          objectiveLabel: '绕后切C',
          desc: '侧翼包夹切后排，克制反手保护，怕正面强开',
        },
      ];
    } else {
      const windows = Array.isArray(snap.next?.windows) ? snap.next.windows : [];
      const uWin = windows.find((w) => w.zone === 'U') ?? null;
      const lWin = windows.find((w) => w.zone === 'L') ?? null;
      const uObj = uWin?.objective ?? null;
      const lObj = lWin?.objective ?? null;
      slots = [
        {
          id: 'UPPER',
          zone: 'U',
          label: '上半区事件',
          objective: uObj,
          objectiveLabel: OBJECTIVE_LABELS[uObj] ?? uWin?.label ?? '上半区',
          desc: uWin?.desc ?? '争夺上半区视野、兵线与大型中立资源',
        },
        {
          id: 'LOWER',
          zone: 'L',
          label: '下半区事件',
          objective: lObj,
          objectiveLabel: OBJECTIVE_LABELS[lObj] ?? lWin?.label ?? '下半区',
          desc: lWin?.desc ?? '争夺下半区视野、小龙与双人路推进',
        },
        {
          id: 'CONTROL',
          zone: 'T',
          label: '止损 / 控节奏',
          objective: null,
          objectiveLabel: '置换/反蹲',
          desc: '放弃大收益换稳健发育，或猜中对面方向反咬一口',
        },
      ];
    }

    return {
      pot,
      isFinal,
      isOpening,
      slots,
      pokerRules: POKER_RULES.map((r) => ({ ...r })),
    };
  }

  function getState() {
    const snap = match.snapshot();
    const turrets = computeTurretStates(snap.teams.BLUE.progress, snap.teams.RED.progress);
    const result = match.result();
    const offers = { BLUE: null, RED: null };
    if (humanSide && snap.next) offers[humanSide] = match.choices(humanSide);
    const needsHumanInput = computeNeedsHumanInput(snap);
    return {
      status: getStatus(snap),
      mode: activeMode,
      channel: activeChannel,
      controllers: { ...activeControllers },
      teamNames: { ...resolvedTeamNames },
      snapshot: snap,
      offers,
      inventories: cloneInventories(inventories),
      prebuys: humanSide ? { [humanSide]: structuredClone(prebuys[humanSide]) } : {},
      lastPrebuyEvents: structuredClone(lastPrebuyEvents),
      publicEvents: buildPublicEvents(snap),
      turrets,
      lastEvent: lastEvent ? structuredClone(lastEvent) : null,
      lastFramePositions: lastFramePositions ? structuredClone(lastFramePositions) : null,
      lastCast: lastCast ? structuredClone(lastCast) : null,
      openingBrief: structuredClone(openingBrief),
      history: structuredClone(history),
      result: result ? structuredClone(result) : null,
      winningSide: snap.winningSide,
      handoffCursor,
      needsHumanInput,
    };
  }

  function setChannel(nextChannel) {
    if (['official', 'casual', 'hype'].includes(nextChannel)) {
      activeChannel = nextChannel;
      openingBrief = buildOpeningBrief(board, match.snapshot(), {
        channel: activeChannel,
        teamNames: resolvedTeamNames,
      });
      if (lastEvent) {
        lastCast = formatTurnCast(lastEvent, match.snapshot(), {
          channel: activeChannel,
          teamNames: resolvedTeamNames,
        });
      }
    }
    return getState();
  }

  function setMode(nextMode) {
    if (nextMode === 'A' || nextMode === 'B') {
      activeMode = nextMode;
    }
    return getState();
  }

  function trade(side, role, operation, arg) {
    requireControl(side);
    checkRole(role);
    if (operation === buyItem) checkPurchase(side, role, arg);
    const updated = operation(catalog, inventories[side][role], arg);
    inventories[side][role] = updated;
    return structuredClone(updated);
  }

  function submitTurn(command) {
    const before = match.snapshot();
    if (!before.next) throw new Error('小局已经结束');
    const turnKey = command?.turnKey;
    if (turnKey !== before.next.turnKey) throw new Error('缺少回合令牌，或回合过期、重复提交');
    const decisions = { BLUE: 'AUTO', RED: 'AUTO' };
    for (const side of SIDES) {
      const id = command[side];
      if (side === humanSide) {
        selectAction(match.choices(side), id);
        decisions[side] = id;
      } else if (id !== undefined && id !== 'AUTO') {
        throw new Error('不能指定 AI 的行动');
      }
    }

    // 先验证，再在草稿购物。商店函数返回新背包，队列则会原位出队，必须独立复制。
    const bags = { BLUE: { ...inventories.BLUE }, RED: { ...inventories.RED } };
    const queues = clonePrebuys(prebuys);
    const orders = humanSide ? fillPrebuys(humanSide, bags[humanSide], queues[humanSide]) : [];
    for (const side of SIDES) {
      if (decisions[side] === 'AUTO') equip(before.teams[side].players, bags[side], queues[side]);
    }

    let record;
    match.step(turnKey, decisions, buildCombatState(bags), (event, after) => {
      for (const side of SIDES) {
        for (const { role, gold } of after.teams[side].players) {
          const locked = commitInventory(bags[side][role]);
          if (gold < locked.earnedGold) throw new Error('回合收入不能回退');
          bags[side][role] = setEarnedGold(catalog, locked, gold);
        }
      }
      const progress = { BLUE: after.teams.BLUE.progress, RED: after.teams.RED.progress };
      record = {
        event,
        frames: buildTurnFramePositions(event, progress),
        cast: formatTurnCast(event, after, { channel: activeChannel, teamNames: resolvedTeamNames }),
        turrets: computeTurretStates(progress.BLUE, progress.RED),
      };
    });
    inventories = bags;
    prebuys = queues;
    lastPrebuyEvents = orders;
    lastEvent = record.event;
    lastFramePositions = record.frames;
    lastCast = record.cast;
    history.push(record);
    handoffCursor = lastEvent.turn;
    return getState();
  }

  function autoPlayTurn(turnKey = match.snapshot().next?.turnKey) {
    return submitTurn({ turnKey, BLUE: 'AUTO', RED: 'AUTO' });
  }

  function autoPlayUntilPause() {
    let snap = match.snapshot();
    while (!snap.winningSide) {
      if (computeNeedsHumanInput(snap)) break;
      autoPlayTurn();
      snap = match.snapshot();
    }
    return getState();
  }

  function autoPlayToEnd() {
    while (!match.snapshot().winningSide) {
      autoPlayTurn();
    }
    return getState();
  }

  function confirmMatch() {
    const snap = match.snapshot();
    if (!snap.winningSide) {
      throw new Error('小局尚未结束，无法确认结果');
    }
    confirmed = true;
    return getState();
  }

  function getHandoffPacket({ fromTurn = 1, toTurn = history.length } = {}) {
    const timeline = history.map((h) => h.event);
    return buildHandoffPrompt({
      mode: activeMode,
      channel: activeChannel,
      teamNames: resolvedTeamNames,
      board,
      timeline,
      result: match.result(),
      fromTurn,
      toTurn,
    });
  }

  function getPendingHumanChoices() {
    if (!humanSide || match.snapshot().winningSide) return {};
    return { [humanSide]: match.choices(humanSide) };
  }

  function getPlayerView(side, role) {
    checkSide(side);
    checkRole(role);
    const snap = match.snapshot();
    const player = snap.teams[side]?.players?.find((p) => p.role === role) ?? null;
    const inv = inventories[side][role];
    const powerFacts = toPowerFacts(catalog, inv);
    const heroProfile = player ? board.stagePool.byId[player.champId] ?? null : null;
    return {
      side,
      role,
      player: player ? structuredClone(player) : null,
      inventory: structuredClone(inv),
      powerFacts,
      heroProfile: heroProfile ? structuredClone(heroProfile) : null,
    };
  }

  return Object.freeze({
    getState,
    setChannel,
    setMode,
    buyForPlayer: (side, role, itemId) => trade(side, role, buyItem, itemId),
    sellForPlayer: (side, role, index) => trade(side, role, sellSlot, index),
    consumeForPlayer: (side, role, index) => trade(side, role, consumeSlot, index),
    undoForPlayer: (side, role) => trade(side, role, undoLastAction),
    setTrinketForPlayer: (side, role, itemId) => trade(side, role, setTrinket, itemId),
    addPrebuy,
    removePrebuy,
    clearPrebuy,
    processPrebuysForSide,
    autoBuyForSide,
    submitTurn,
    autoPlayTurn,
    autoPlayUntilPause,
    autoPlayToEnd,
    confirmMatch,
    getHandoffPacket,
    getPendingHumanChoices,
    getPlayerView,
  });
}
