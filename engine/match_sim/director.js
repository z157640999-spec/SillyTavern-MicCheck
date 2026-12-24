// S6（6.18）对战导演引擎：无 DOM、无网络，串联 createMatch、10 人 item_shop、map_coords 与 narrator_s6。
import { createMatch } from './index.js';
import { ROLES } from './economy.js';
import {
  S6_ROLE_RECOMMENDATIONS,
  buyItem,
  createInventory,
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
  let activeControllers = {
    BLUE: controllers?.BLUE === 'LOCAL_AI' ? 'LOCAL_AI' : 'HUMAN',
    RED: controllers?.RED === 'LOCAL_AI' ? 'LOCAL_AI' : 'HUMAN',
  };

  const match = createMatch(board, {
    seed,
    runId,
    powerProfiles,
    currentSides,
  });

  const inventories = {
    BLUE: createSideInventories(),
    RED: createSideInventories(),
  };

  const prebuys = {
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

  function syncAllGold() {
    const snap = match.snapshot();
    for (const side of SIDES) {
      const players = snap.teams[side]?.players ?? [];
      for (const p of players) {
        if (!ROLES.includes(p.role)) continue;
        const nextGold = Math.max(0, Math.floor(Number(p.gold) || 0));
        inventories[side][p.role] = setEarnedGold(catalog, inventories[side][p.role], nextGold);
      }
    }
  }

  function ownedItemIds(inv) {
    const set = new Set();
    for (const slot of inv.slots) {
      if (slot && slot.itemId) set.add(slot.itemId);
    }
    return set;
  }

  function getCatalogItem(itemId) {
    if (!catalog?.byId) return null;
    if (catalog.byId instanceof Map) return catalog.byId.get(itemId) ?? null;
    return catalog.byId[itemId] ?? null;
  }

  function addPrebuy(side, role, itemId) {
    checkSide(side);
    checkRole(role);
    const item = getCatalogItem(itemId);
    if (!item) {
      throw new Error(`未知装备 ID: ${itemId}`);
    }
    const queue = prebuys[side][role];
    if (queue.length < MAX_PREBUY_ITEMS && !queue.includes(itemId)) {
      queue.push(itemId);
    }
    return [...queue];
  }

  function removePrebuy(side, role, indexOrItemId) {
    checkSide(side);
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
    checkSide(side);
    checkRole(role);
    prebuys[side][role] = [];
    return [];
  }

  function processPrebuysForSide(side) {
    checkSide(side);
    syncAllGold();
    const executed = [];
    for (const role of ROLES) {
      const queue = prebuys[side][role];
      while (queue.length > 0) {
        const itemId = queue[0];
        const inv = inventories[side][role];
        const quote = quotePurchase(catalog, inv, itemId);
        if (!quote.canBuy) {
          break;
        }
        try {
          inventories[side][role] = buyItem(catalog, inv, itemId);
          queue.shift();
          const item = getCatalogItem(itemId);
          const ev = {
            side,
            role,
            itemId,
            itemName: item?.name_cn ?? item?.name ?? itemId,
            cost: Number(quote.cost ?? quote.finalCost ?? 0),
          };
          executed.push(ev);
          lastPrebuyEvents.push(ev);
        } catch {
          break;
        }
      }
    }
    return executed;
  }

  function autoBuyForSide(side) {
    checkSide(side);
    syncAllGold();
    const bought = [];
    for (const role of ROLES) {
      if (prebuys[side][role].length > 0) continue;
      const rec = S6_ROLE_RECOMMENDATIONS[role];
      if (!rec) continue;
      const candidates = [
        ...rec.core,
        ...rec.boots,
        ...rec.situational,
        ...rec.starter,
      ];
      let inv = inventories[side][role];
      let purchasedCount = 0;
      for (const itemId of candidates) {
        if (purchasedCount >= 2) break;
        const owned = ownedItemIds(inv);
        if (owned.has(itemId)) continue;
        const quote = quotePurchase(catalog, inv, itemId);
        if (!quote.canBuy) continue;
        try {
          inv = buyItem(catalog, inv, itemId);
          inventories[side][role] = inv;
          bought.push({ role, itemId });
          purchasedCount++;
        } catch {
          // 跳过无法购买的装备，保证 spentGold <= earnedGold 永不越界
        }
      }
    }
    return bought;
  }

  function buildCombatState(snap) {
    const combatState = {};
    for (const side of SIDES) {
      const sideKey = currentSides[side];
      combatState[sideKey] = {};
      const players = snap.teams[side]?.players ?? [];
      for (const p of players) {
        if (!ROLES.includes(p.role)) continue;
        const inv = inventories[side][p.role];
        const facts = toPowerFacts(catalog, inv);
        const maxGold = Math.max(0, Math.floor(Number(p.gold) || 0));
        const safeSpent = Math.min(facts.spentGold, maxGold);
        const entry = { spentGold: safeSpent };
        if (safeSpent > 0 && facts.coreItems.length > 0) {
          entry.coreItems = facts.coreItems;
        }
        combatState[sideKey][p.role] = entry;
      }
    }
    return combatState;
  }

  function computeOffers(snap) {
    if (snap.winningSide) return { BLUE: null, RED: null };
    return {
      BLUE: match.choices('BLUE'),
      RED: match.choices('RED'),
    };
  }

  function computeNeedsHumanInput(snap) {
    if (snap.winningSide) return false;
    const hasHuman = activeControllers.BLUE === 'HUMAN' || activeControllers.RED === 'HUMAN';
    if (!hasHuman) return false;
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
    const offers = computeOffers(snap);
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
      prebuys: clonePrebuys(prebuys),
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

  function setControllers(next = {}) {
    activeControllers = {
      BLUE: next.BLUE === 'LOCAL_AI' ? 'LOCAL_AI' : next.BLUE === 'HUMAN' ? 'HUMAN' : activeControllers.BLUE,
      RED: next.RED === 'LOCAL_AI' ? 'LOCAL_AI' : next.RED === 'HUMAN' ? 'HUMAN' : activeControllers.RED,
    };
    return getState();
  }

  function buyForPlayer(side, role, itemId) {
    checkSide(side);
    checkRole(role);
    syncAllGold();
    inventories[side][role] = buyItem(catalog, inventories[side][role], itemId);
    return structuredClone(inventories[side][role]);
  }

  function sellForPlayer(side, role, slotIndex) {
    checkSide(side);
    checkRole(role);
    inventories[side][role] = sellSlot(catalog, inventories[side][role], slotIndex);
    return structuredClone(inventories[side][role]);
  }

  function undoForPlayer(side, role) {
    checkSide(side);
    checkRole(role);
    inventories[side][role] = undoLastAction(catalog, inventories[side][role]);
    return structuredClone(inventories[side][role]);
  }

  function setTrinketForPlayer(side, role, itemId) {
    checkSide(side);
    checkRole(role);
    inventories[side][role] = setTrinket(catalog, inventories[side][role], itemId);
    return structuredClone(inventories[side][role]);
  }

  function submitTurn(decisions = { BLUE: 'AUTO', RED: 'AUTO' }) {
    const beforeSnap = match.snapshot();
    if (beforeSnap.winningSide) {
      throw new Error('小局已经结束');
    }

    lastPrebuyEvents = [];
    syncAllGold();
    for (const side of SIDES) {
      processPrebuysForSide(side);
    }
    for (const side of SIDES) {
      if (activeControllers[side] === 'LOCAL_AI') {
        autoBuyForSide(side);
      }
    }

    const combatState = buildCombatState(beforeSnap);
    const turnKey = beforeSnap.next.turnKey;
    const event = match.step(turnKey, decisions, combatState);

    const afterSnap = match.snapshot();
    syncAllGold();

    const frames = buildTurnFramePositions(event, {
      BLUE: afterSnap.teams.BLUE.progress,
      RED: afterSnap.teams.RED.progress,
    });
    const cast = formatTurnCast(event, afterSnap, {
      channel: activeChannel,
      teamNames: resolvedTeamNames,
    });
    const turrets = computeTurretStates(afterSnap.teams.BLUE.progress, afterSnap.teams.RED.progress);

    lastEvent = event;
    lastFramePositions = frames;
    lastCast = cast;
    history.push({ event, frames, cast, turrets });
    handoffCursor = event.turn;

    return getState();
  }

  function autoPlayTurn() {
    return submitTurn({ BLUE: 'AUTO', RED: 'AUTO' });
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
    const snap = match.snapshot();
    if (snap.winningSide) return {};
    const pending = {};
    for (const side of SIDES) {
      if (activeControllers[side] === 'HUMAN') {
        pending[side] = match.choices(side);
      }
    }
    return pending;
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
    setControllers,
    buyForPlayer,
    sellForPlayer,
    undoForPlayer,
    setTrinketForPlayer,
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
