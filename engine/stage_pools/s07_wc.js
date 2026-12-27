/**
 * S7 (2017) 外卡 IWC 七支世界赛代表队精修英雄池（7 支战队，7 个赛段包）
 * 覆盖：S7_FB, S7_ONE, S7_GMB, S7_LYN, S7_KLG, S7_DW, S7_RPG
 *
 * 规则约束：
 * - OVR → 池容量：95+→7, 90–94→6, 85–89→5, 80–84→4, 75–79→3, 70–74→2, <70→1
 * - 基准版本：S7_WORLDS (7.18 终极香炉怪版本)
 * - 严格防穿越：Ornn 官方禁用，无 Zoe 及任何 S8+ 英雄
 * - 保留各赛区代表队核心选手绝活与风格印记（如 GMB Diamondprox 寡妇/盲僧、Kira 冰鸟/蚂蚱/加里奥/岩雀、Edward 锤石/风女/璐璐）
 */

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }
  return value;
}

export const STAGE_POOLS_S07_WC = deepFreeze({
  // ==================== S7 TCL (Turkey): 1907 Fenerbahçe ====================
  S7_FB: {
    S7_WORLDS: {
      players: {
        Top: ['Maokai', 'Chogath', 'Shen', 'Gnar'], // Thaldrin (80 -> 4)
        Jungle: ['JarvanIV', 'Gragas', 'Sejuani', 'Elise'], // Crash (82 -> 4)
        Mid: ['Syndra', 'Orianna', 'Taliyah', 'Ryze'], // Frozen (83 -> 4)
        ADC: ['Tristana', 'Xayah', 'KogMaw', 'Kalista'], // Padden (80 -> 4)
        Support: ['Janna', 'Rakan', 'Lulu'], // Japone (79 -> 3)
      },
      bench: {
        Move: ['Gragas', 'Sejuani', 'JarvanIV', 'RekSai'], // (81 -> 4)
      },
    },
  },

  // ==================== S7 CBLOL (Brazil): Team oNe eSports ====================
  S7_ONE: {
    S7_WORLDS: {
      players: {
        Top: ['Maokai', 'Chogath', 'Shen'], // VVvert (78 -> 3)
        Jungle: ['Sejuani', 'RekSai', 'Gragas'], // 4LaN (79 -> 3)
        Mid: ['Orianna', 'Syndra', 'Galio'], // Brucer (79 -> 3)
        ADC: ['Tristana', 'Xayah', 'Twitch'], // Absolut (79 -> 3)
        Support: ['Lulu', 'Janna', 'Rakan'], // RedBert (79 -> 3)
      },
      bench: {
        Marf: ['Orianna', 'Syndra', 'Taliyah'], // (75 -> 3)
      },
    },
  },

  // ==================== S7 LCL (CIS): Gambit Esports ====================
  S7_GMB: {
    S7_WORLDS: {
      players: {
        Top: ['Chogath', 'Maokai', 'Gnar', 'Shen'], // PvPStejos (80 -> 4)
        Jungle: ['Evelynn', 'LeeSin', 'Sejuani', 'Gragas'], // Diamondprox (81 -> 4)
        Mid: ['Anivia', 'Malzahar', 'Galio', 'Taliyah'], // Kira (80 -> 4)
        ADC: ['Tristana', 'Varus', 'Xayah'], // Blasting (78 -> 3)
        Support: ['Thresh', 'Janna', 'Lulu'], // Edward (79 -> 3)
      },
      bench: {
        NikSar: ['Varus', 'Caitlyn', 'Ashe'], // (75 -> 3)
      },
    },
  },

  // ==================== S7 LLN (Latin America North): Lyon Gaming ====================
  S7_LYN: {
    S7_WORLDS: {
      players: {
        Top: ['Maokai', 'Shen', 'Gnar'], // Jirall (79 -> 3)
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'RekSai'], // Oddie (81 -> 4)
        Mid: ['Orianna', 'Syndra', 'Ryze', 'Cassiopeia'], // Seiya (82 -> 4)
        ADC: ['Tristana', 'Xayah', 'Twitch', 'Varus'], // WhiteLotus (81 -> 4)
        Support: ['Lulu', 'Janna', 'Rakan'], // Genthix (79 -> 3)
      },
      bench: {
        MarioMe: ['Tristana', 'Varus'], // (74 -> 2)
      },
    },
  },

  // ==================== S7 CLS (Latin America South): Kaos Latin Gamers ====================
  S7_KLG: {
    S7_WORLDS: {
      players: {
        Top: ['Maokai', 'Chogath', 'Gnar'], // MANTARRAYA (76 -> 3)
        Jungle: ['Sejuani', 'JarvanIV', 'Gragas'], // Tierwulf (78 -> 3)
        Mid: ['Orianna', 'Taliyah', 'Syndra'], // Plugo (78 -> 3)
        ADC: ['Tristana', 'Xayah', 'Varus'], // Fix (78 -> 3)
        Support: ['Janna', 'Lulu', 'Rakan'], // Slow (77 -> 3)
      },
      bench: {
        Focho: ['Orianna', 'Syndra'], // (72 -> 2)
      },
    },
  },

  // ==================== S7 OPL (Oceania): Dire Wolves ====================
  S7_DW: {
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Maokai', 'Shen'], // Chippys (78 -> 3)
        Jungle: ['Gragas', 'Sejuani', 'JarvanIV', 'Khazix'], // Shernfire (80 -> 4)
        Mid: ['Orianna', 'Syndra', 'Taliyah'], // Phantiks (78 -> 3)
        ADC: ['Tristana', 'Xayah', 'KogMaw', 'Twitch'], // k1ng (80 -> 4)
        Support: ['Janna', 'Lulu', 'Rakan'], // Destiny (79 -> 3)
      },
      bench: {
        Rippii: ['Gragas', 'Sejuani'], // (72 -> 2)
      },
    },
  },

  // ==================== S7 LJL (Japan): Rampage ====================
  S7_RPG: {
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Shen', 'Maokai'], // Evi (79 -> 3)
        Jungle: ['Gragas', 'Sejuani', 'JarvanIV'], // Tussle (78 -> 3)
        Mid: ['Orianna', 'Syndra', 'Taliyah'], // Ramune (78 -> 3)
        ADC: ['Tristana', 'Xayah', 'Varus'], // YutoriMoyashi (79 -> 3)
        Support: ['Lulu', 'Janna', 'Rakan'], // Dara (79 -> 3)
      },
      bench: {},
    },
  },
});
