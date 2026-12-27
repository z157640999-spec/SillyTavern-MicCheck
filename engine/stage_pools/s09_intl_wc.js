/**
 * S9 (2019) LMS + VCS + 外卡 IWC 十五支战队分赛段精修英雄池（15 支战队，24 个赛段包）
 * 覆盖：S9_AHQ(3), S9_JT(5), S9_FW(1), S9_HKA(1), S9_GAM(2), S9_PVB(1), S9_LK(1),
 *       S9_DBL(3), S9_UOL(1), S9_ISG(1), S9_RYL(1), S9_MMM(1), S9_DFM(1), S9_MEGA(1), S9_FLA(1)
 *
 * 规则约束：
 * - OVR → 池容量：95+→7, 90–94→6, 85–89→5, 80–84→4, 75–79→3, 70–74→2, <70→1
 * - 严格防穿越：
 *   - S9_SPRING_REG (9.4) / S9_SPRING_PO (9.6) / S9_MSI (9.8)：无 Yuumi / Qiyana / Senna / Aphelios
 *   - S9_SUMMER_REG (9.13)：Qiyana 官方禁用，无 Senna / Aphelios
 *   - S9_SUMMER_PO (9.16) / S9_WORLDS (9.19)：无 Senna / Aphelios
 * - 关键名场面与绝活：
 *   - JT FoFo（阿卡丽/塞拉斯/瑞兹/佐伊/发条/岩雀/奇亚娜[9.16/9.19]）& Rest 赛恩/船长/鳄鱼
 *   - GAM Levi（LeeSin/Elise/Gragas/Nocturne/Qiyana[9.16/9.19]/Karthus）& Kiaya 摇摆小炮/克烈
 *   - PVB (MSI 9.8 双杀 G2) & DBL 班底（Zeros / Raizo / Meliodas / Naul / BigKoro / Palette / XuHao）
 *   - DFM Ceros 首位 Heimerdinger（大头中单）+ Zilean，Evi 波比/纳尔
 *   - FLA brTT 首位 Draven（德莱文），UOL Innaxe 大头下路，RYL Closer 奇亚娜/瞎子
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

export const STAGE_POOLS_S09_INTL_WC = deepFreeze({
  // ==================== S9 LMS: ahq e-Sports Club (3 stages) ====================
  S9_AHQ: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Renekton', 'Gangplank', 'Mordekaiser', 'Gnar'], // Ziv (88 -> 5)
        Jungle: ['Sejuani', 'JarvanIV', 'Gragas', 'LeeSin', 'Olaf'], // Alex (87 -> 5)
        Mid: ['Azir', 'Corki', 'Sylas', 'Karma', 'Ryze'], // Apex (86 -> 5)
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Ezreal', 'Varus'], // Wako (87 -> 5)
        Support: ['Nautilus', 'TahmKench', 'Rakan', 'Yuumi', 'Leona'], // Ysera (86 -> 5)
      },
      bench: {
        Rainbow: ['Azir', 'Akali', 'Zoe', 'Syndra'], // (82 -> 4)
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Renekton', 'Mordekaiser', 'Gnar'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'LeeSin', 'Olaf'],
        Mid: ['Corki', 'Azir', 'Sylas', 'Qiyana', 'Ryze'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Sivir', 'Varus'],
        Support: ['Nautilus', 'Rakan', 'Yuumi', 'TahmKench', 'Leona'],
      },
      bench: {
        Rainbow: ['Akali', 'Azir', 'Zoe', 'Syndra'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gangplank', 'Gnar', 'Aatrox', 'Ornn'],
        Jungle: ['LeeSin', 'Gragas', 'Elise', 'JarvanIV', 'Sejuani'],
        Mid: ['Ryze', 'Sylas', 'Qiyana', 'Syndra', 'Azir'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Varus', 'Caitlyn'],
        Support: ['Nautilus', 'Rakan', 'Leona', 'Thresh', 'TahmKench'],
      },
      bench: {
        Rainbow: ['Akali', 'Syndra', 'Orianna', 'Zoe'],
      },
    },
  },

  // ==================== S9 LMS: J Team (all 5 stages) ====================
  S9_JT: {
    S9_SPRING_REG: {
      players: {
        Top: ['Jayce', 'Aatrox', 'Sion', 'Gangplank', 'Kennen', 'Vladimir'], // Rest (90 -> 6)
        Jungle: ['LeeSin', 'JarvanIV', 'Gragas', 'Sejuani', 'RekSai'], // Hana (89 -> 5)
        Mid: ['Sylas', 'Zoe', 'Akali', 'Ryze', 'Orianna', 'Taliyah', 'Leblanc'], // FoFo (95 -> 7)
        ADC: ['Lucian', 'Ezreal', 'Kaisa', 'Varus', 'Xayah'], // LilV (88 -> 5)
        Support: ['Alistar', 'TahmKench', 'Galio', 'Braum', 'Rakan'], // Koala (89 -> 5)
      },
      bench: {
        Breaker: ['JarvanIV', 'LeeSin', 'Sejuani'], // (76 -> 3)
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Jayce', 'Gangplank', 'Ryze', 'Kennen', 'Vladimir', 'Sylas'],
        Jungle: ['RekSai', 'JarvanIV', 'LeeSin', 'Gragas', 'Sejuani'],
        Mid: ['Sylas', 'Ryze', 'Zoe', 'Akali', 'Orianna', 'Taliyah', 'Azir'],
        ADC: ['Varus', 'Kaisa', 'Ezreal', 'Xayah', 'Kalista'],
        Support: ['TahmKench', 'Galio', 'Braum', 'Nautilus', 'Alistar'],
      },
      bench: {
        Breaker: ['JarvanIV', 'LeeSin', 'Gragas'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Jayce', 'Renekton', 'Gangplank', 'Mordekaiser', 'Kennen'],
        Jungle: ['Sejuani', 'JarvanIV', 'Gragas', 'LeeSin', 'Olaf'],
        Mid: ['Sylas', 'Akali', 'Ryze', 'Zoe', 'Orianna', 'Taliyah', 'Azir'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Ezreal', 'Varus'],
        Support: ['Nautilus', 'TahmKench', 'Rakan', 'Yuumi', 'Alistar'],
      },
      bench: {
        Breaker: ['Sejuani', 'JarvanIV', 'Gragas'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Renekton', 'Mordekaiser', 'Jayce', 'Akali'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'LeeSin', 'Olaf'],
        Mid: ['Akali', 'Qiyana', 'Sylas', 'Ryze', 'Zoe', 'Orianna', 'Taliyah'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Sivir', 'Varus'],
        Support: ['Nautilus', 'Rakan', 'Yuumi', 'TahmKench', 'Leona'],
      },
      bench: {
        Breaker: ['Sejuani', 'Gragas', 'JarvanIV'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Sion', 'Gangplank', 'Renekton', 'Akali', 'Ornn', 'Aatrox'],
        Jungle: ['Gragas', 'LeeSin', 'JarvanIV', 'Elise', 'Olaf'],
        Mid: ['Akali', 'Ryze', 'Qiyana', 'Sylas', 'Zoe', 'Orianna', 'Taliyah'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Varus', 'Lucian'],
        Support: ['Rakan', 'Nautilus', 'Alistar', 'Leona', 'Thresh'],
      },
      bench: {
        Breaker: ['LeeSin', 'Gragas', 'JarvanIV'],
      },
    },
  },

  // ==================== S9 LMS: Flash Wolves (MSI 9.8) ====================
  S9_FW: {
    S9_MSI: {
      players: {
        Top: ['Jayce', 'Kennen', 'Aatrox', 'Sylas'], // Hanabi (82 -> 4)
        Jungle: ['JarvanIV', 'RekSai', 'LeeSin', 'Olaf'], // Bugi (81 -> 4)
        Mid: ['Ryze', 'Sylas', 'Lissandra', 'Azir'], // Rather (81 -> 4)
        ADC: ['Varus', 'Kaisa', 'Ezreal', 'Kalista'], // Betty (84 -> 4)
        Support: ['Galio', 'Alistar', 'TahmKench', 'Nautilus'], // ShiauC (81 -> 4)
      },
      bench: {
        Enso: ['Sejuani', 'Gragas', 'JarvanIV'], // (79 -> 3)
      },
    },
  },

  // ==================== S9 LMS: Hong Kong Attitude (Worlds 9.19) ====================
  S9_HKA: {
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gnar', 'Gangplank', 'Ornn'], // 3z (80 -> 4)
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'RekSai'], // Crash (82 -> 4)
        Mid: ['Qiyana', 'Syndra', 'Leblanc', 'Ryze'], // M1ssion (81 -> 4)
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Caitlyn'], // Unified (82 -> 4)
        Support: ['Nautilus', 'Rakan', 'Thresh', 'Leona'], // Kaiwing (82 -> 4)
      },
      bench: {
        Gemini: ['Gragas', 'JarvanIV', 'LeeSin'], // (75 -> 3)
        MnM: ['Kaisa', 'Xayah', 'Ezreal'], // (76 -> 3)
      },
    },
  },

  // ==================== S9 VCS: GAM Esports (2 stages) ====================
  S9_GAM: {
    S9_SUMMER_PO: {
      players: {
        Top: ['Renekton', 'Aatrox', 'Akali', 'Jayce', 'Kled', 'Camille'], // Zeros (92 -> 6)
        Jungle: ['LeeSin', 'Qiyana', 'Gragas', 'Elise', 'Nocturne', 'Karthus'], // Levi (93 -> 6)
        Mid: ['Kled', 'Ryze', 'Syndra', 'Qiyana', 'Tristana'], // Kiaya (89 -> 5)
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Heimerdinger', 'Lucian'], // Zin (85 -> 5)
        Support: ['Nautilus', 'Rakan', 'Leona', 'Alistar', 'Yuumi'], // Hieu3 (85 -> 5)
      },
      bench: {
        Yoshino: ['Aatrox', 'Akali', 'Renekton', 'Jayce'], // (82 -> 4)
        Slay: ['Nautilus', 'Rakan', 'Thresh', 'Alistar'], // (84 -> 4)
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Akali', 'Jayce', 'Gangplank', 'Kled', 'Aatrox'],
        Jungle: ['LeeSin', 'Elise', 'Qiyana', 'Gragas', 'Nocturne', 'Karthus'],
        Mid: ['Tristana', 'Ryze', 'Kled', 'Syndra', 'Qiyana'],
        ADC: ['Kaisa', 'Xayah', 'Heimerdinger', 'Ezreal', 'Syndra'],
        Support: ['Nautilus', 'Rakan', 'Leona', 'Alistar', 'Thresh'],
      },
      bench: {
        Yoshino: ['Renekton', 'Akali', 'Jayce', 'Aatrox'],
        Slay: ['Thresh', 'Nautilus', 'Rakan', 'Alistar'],
      },
    },
  },

  // ==================== S9 VCS: Phong Vu Buffalo (MSI 9.8 双杀 G2) ====================
  S9_PVB: {
    S9_MSI: {
      players: {
        Top: ['Jayce', 'Irelia', 'Aatrox', 'Akali'], // Zeros (84 -> 4)
        Jungle: ['RekSai', 'JarvanIV', 'LeeSin', 'Olaf'], // Meliodas (81 -> 4)
        Mid: ['Ryze', 'Sylas', 'Lissandra', 'Syndra'], // Naul (82 -> 4)
        ADC: ['Kaisa', 'Lucian', 'Ezreal', 'Varus'], // BigKoro (82 -> 4)
        Support: ['Alistar', 'Braum', 'TahmKench', 'Galio'], // Palette (82 -> 4)
      },
      bench: {
        XuHao: ['LeeSin', 'JarvanIV', 'RekSai'], // (77 -> 3)
      },
    },
  },

  // ==================== S9 VCS: Lowkey Esports (Worlds 9.19) ====================
  S9_LK: {
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gnar', 'Aatrox'], // Hani (79 -> 3)
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'Qiyana'], // DNK (81 -> 4)
        Mid: ['Syndra', 'Leblanc', 'Qiyana', 'Akali'], // Artifact (82 -> 4)
        ADC: ['Kaisa', 'Xayah', 'Lucian', 'Ezreal'], // Celebrity (82 -> 4)
        Support: ['Nautilus', 'Rakan', 'Thresh', 'Leona'], // Venus (80 -> 4)
      },
      bench: {
        KingJ: ['Camille', 'Aatrox', 'Gangplank'], // (76 -> 3)
      },
    },
  },

  // ==================== S9 VCS: Dashing Buffalo (3 stages) ====================
  S9_DBL: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Renekton', 'Gnar', 'Mordekaiser'], // Raizo (80 -> 4)
        Jungle: ['Sejuani', 'RekSai', 'LeeSin', 'Gragas'], // Meliodas (81 -> 4)
        Mid: ['Sylas', 'Syndra', 'Ryze', 'Leblanc'], // Naul (82 -> 4)
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Lucian'], // BigKoro (82 -> 4)
        Support: ['Nautilus', 'Rakan', 'Alistar', 'TahmKench'], // Palette (82 -> 4)
      },
      bench: {
        XuHao: ['LeeSin', 'JarvanIV', 'RekSai'], // (77 -> 3)
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Renekton', 'Gangplank', 'Gnar'],
        Jungle: ['Gragas', 'Sejuani', 'LeeSin', 'RekSai'],
        Mid: ['Syndra', 'Ryze', 'Qiyana', 'Leblanc'],
        ADC: ['Xayah', 'Kaisa', 'Lucian', 'Ezreal'],
        Support: ['Nautilus', 'Rakan', 'Alistar', 'Yuumi'],
      },
      bench: {
        XuHao: ['LeeSin', 'JarvanIV', 'Elise'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gangplank', 'Gnar', 'Aatrox'],
        Jungle: ['LeeSin', 'Gragas', 'RekSai', 'Elise'],
        Mid: ['Ryze', 'Syndra', 'Leblanc', 'Qiyana'],
        ADC: ['Kaisa', 'Xayah', 'Lucian', 'Ezreal'],
        Support: ['Nautilus', 'Rakan', 'Alistar', 'Thresh'],
      },
      bench: {
        XuHao: ['LeeSin', 'Elise', 'RekSai'],
      },
    },
  },

  // ==================== S9 LCL (CIS): Unicorns of Love (Worlds 9.19) ====================
  S9_UOL: {
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gangplank', 'Gnar', 'Poppy'], // BOSS (80 -> 4)
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'Olaf'], // AHaHaCiK (81 -> 4)
        Mid: ['Orianna', 'Syndra', 'Kassadin', 'Ryze'], // Nomanz (82 -> 4)
        ADC: ['Kaisa', 'Xayah', 'Heimerdinger', 'Ezreal'], // Innaxe (80 -> 4)
        Support: ['Nautilus', 'Rakan', 'Thresh', 'Blitzcrank'], // Edward (80 -> 4)
      },
      bench: {},
    },
  },

  // ==================== S9 LLA (Latin America): Isurus Gaming (Worlds 9.19) ====================
  S9_ISG: {
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gangplank', 'Aatrox'], // Buggax (79 -> 3)
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'JarvanIV'], // Oddie (81 -> 4)
        Mid: ['Syndra', 'Orianna', 'Leblanc', 'Qiyana'], // Seiya (82 -> 4)
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Varus'], // Warangelus (80 -> 4)
        Support: ['Nautilus', 'Rakan', 'Thresh'], // Slow (79 -> 3)
      },
      bench: {
        KouZZe: ['Kaisa', 'Xayah'], // (73 -> 2)
      },
    },
  },

  // ==================== S9 TCL (Turkey): Royal Youth (Worlds 9.19) ====================
  S9_RYL: {
    S9_WORLDS: {
      players: {
        Top: ['Gnar', 'Renekton', 'Gangplank', 'Aatrox'], // Armut (81 -> 4)
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'Qiyana'], // Closer (82 -> 4)
        Mid: ['Syndra', 'Orianna', 'Leblanc', 'Akali'], // Cyeol (80 -> 4)
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Lucian'], // Pilot (81 -> 4)
        Support: ['Nautilus', 'Rakan', 'Thresh'], // Tolerant (79 -> 3)
      },
      bench: {},
    },
  },

  // ==================== S9 OPL (Oceania): Mammoth (Worlds 9.19) ====================
  S9_MMM: {
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gangplank', 'Gnar', 'Aatrox'], // Fudge (80 -> 4)
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'RekSai'], // Babip (80 -> 4)
        Mid: ['Syndra', 'Orianna', 'Ryze', 'Akali'], // Triple (80 -> 4)
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Caitlyn'], // k1ng (81 -> 4)
        Support: ['Nautilus', 'Rakan', 'Thresh', 'Leona'], // Destiny (80 -> 4)
      },
      bench: {
        Topoon: ['Aatrox', 'Kennen', 'Renekton'], // (76 -> 3)
      },
    },
  },

  // ==================== S9 LJL (Japan): DetonatioN FocusMe (Worlds 9.19) ====================
  S9_DFM: {
    S9_WORLDS: {
      players: {
        Top: ['Gnar', 'Renekton', 'Gangplank', 'Poppy'], // Evi (81 -> 4)
        Jungle: ['LeeSin', 'Gragas', 'Elise', 'JarvanIV'], // Steal (80 -> 4)
        Mid: ['Heimerdinger', 'Orianna', 'Syndra', 'Zilean'], // Ceros (81 -> 4) 大头中单首位
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Vayne'], // Yutapon (81 -> 4)
        Support: ['Nautilus', 'Rakan', 'Thresh', 'Leona'], // Gaeng (80 -> 4)
      },
      bench: {
        Ramune: ['Orianna', 'Syndra', 'Ryze'], // (78 -> 3)
      },
    },
  },

  // ==================== S9 LST (Southeast Asia): MEGA Esports (Worlds 9.19) ====================
  S9_MEGA: {
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gnar', 'Aatrox'], // Rockky (78 -> 3)
        Jungle: ['LeeSin', 'Elise', 'Gragas'], // Lloyd (79 -> 3)
        Mid: ['Syndra', 'Leblanc', 'Orianna', 'Ryze'], // G4 (80 -> 4)
        ADC: ['Kaisa', 'Xayah', 'Ezreal'], // DeuL (79 -> 3)
        Support: ['Nautilus', 'Rakan', 'Thresh'], // PoP (78 -> 3)
      },
      bench: {},
    },
  },

  // ==================== S9 CBLOL (Brazil): Flamengo Esports (Worlds 9.19) ====================
  S9_FLA: {
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gangplank', 'Aatrox', 'Kled'], // Robo (80 -> 4)
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'RekSai'], // Shrimp (81 -> 4)
        Mid: ['Syndra', 'Orianna', 'Ryze', 'Akali'], // Goku (80 -> 4)
        ADC: ['Draven', 'Kaisa', 'Xayah', 'Lucian'], // brTT (81 -> 4) 德莱文首位
        Support: ['Nautilus', 'Rakan', 'Thresh', 'Leona'], // Luci (81 -> 4)
      },
      bench: {
        Juzo: ['Kaisa', 'Xayah'], // (74 -> 2)
      },
    },
  },
});
