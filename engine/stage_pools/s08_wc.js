/**
 * S8 (2018) 外卡 IWC 八支世界赛代表队精修英雄池（8 支战队，8 个赛段包）
 * 覆盖：S8_INF, S8_SUP, S8_KBM, S8_GMB, S8_DW, S8_ASC, S8_DFM, S8_KLG
 *
 * 规则约束：
 * - OVR → 池容量：95+→7, 90–94→6, 85–89→5, 80–84→4, 75–79→3, 70–74→2, <70→1
 * - 基准版本：S8_WORLDS (8.19 仁川登峰造极版本)
 * - 严格防穿越：无 Neeko 及任何 S9+ 英雄（Sylas / Yuumi / Qiyana / Senna / Aphelios 均未发布）
 * - 还原 S8 入围赛名场面与选手绝活：
 *   - DFM Ceros 大发明家 / 时光 / 炸弹人，Evi 厄加特 / 波比 / 赛恩 / 凯南
 *   - INF 爆冷击败 EDG 阵容（Relic 赛恩 / SolidSnake 梦魇 / Cotopaco 刀妹 / Renyu 霞 / Arce 洛）
 *   - SUP GBM 时光 / 瑞兹 / 斯维因 / 发条，Stomaged 蝎子 / 奥拉夫 / 巨魔
 *   - GMB 对阵 C9 五局鏖战绝活（Kira 冰鸟 / Diamondprox 波比、梦魇 / PvPStejos 大树 / Edward 锤石）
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

export const STAGE_POOLS_S08_WC = deepFreeze({
  // ==================== S8 LLN (Latin America North): Infinity Esports ====================
  S8_INF: {
    S8_WORLDS: {
      players: {
        Top: ['Sion', 'Urgot', 'Aatrox'], // Relic (79 -> 3)
        Jungle: ['Nocturne', 'Gragas', 'XinZhao', 'Kindred'], // SolidSnake (81 -> 4)
        Mid: ['Irelia', 'Ryze', 'Lissandra', 'Syndra'], // Cotopaco (80 -> 4)
        ADC: ['Xayah', 'Kaisa', 'Varus', 'Lucian'], // Renyu (80 -> 4)
        Support: ['Rakan', 'Alistar', 'Braum'], // Arce (79 -> 3)
      },
      bench: {},
    },
  },

  // ==================== S8 TCL (Turkey): SuperMassive eSports ====================
  S8_SUP: {
    S8_WORLDS: {
      players: {
        Top: ['Sion', 'Urgot', 'Aatrox', 'Ornn'], // fabFabulous (80 -> 4)
        Jungle: ['Gragas', 'Olaf', 'Trundle', 'Skarner'], // Stomaged (80 -> 4)
        Mid: ['Zilean', 'Ryze', 'Swain', 'Orianna'], // GBM (81 -> 4)
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Lucian'], // Zeitnot (82 -> 4)
        Support: ['Alistar', 'TahmKench', 'Braum', 'Rakan'], // SnowFlower (83 -> 4)
      },
      bench: {},
    },
  },

  // ==================== S8 CBLOL (Brazil): KaBuM! e-Sports ====================
  S8_KBM: {
    S8_WORLDS: {
      players: {
        Top: ['Sion', 'Urgot', 'Ornn'], // Zantins (78 -> 3)
        Jungle: ['Gragas', 'XinZhao', 'Taliyah'], // Ranger (79 -> 3)
        Mid: ['Irelia', 'Leblanc', 'Ryze', 'Syndra'], // dyNquedo (80 -> 4)
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Lucian'], // TitaN (80 -> 4)
        Support: ['Alistar', 'Braum', 'TahmKench'], // Riyev (78 -> 3)
      },
      bench: {
        Wos: ['Alistar', 'Thresh'], // (74 -> 2)
      },
    },
  },

  // ==================== S8 LCL (CIS): Gambit Esports ====================
  S8_GMB: {
    S8_WORLDS: {
      players: {
        Top: ['Urgot', 'Sion', 'Aatrox', 'Maokai'], // PvPStejos (80 -> 4)
        Jungle: ['Gragas', 'Nocturne', 'XinZhao', 'Poppy'], // Diamondprox (82 -> 4)
        Mid: ['Anivia', 'Leblanc', 'Syndra', 'Ryze'], // Kira (81 -> 4)
        ADC: ['Varus', 'Kaisa', 'Xayah', 'Lucian'], // Lodik (80 -> 4)
        Support: ['Alistar', 'Thresh', 'TahmKench', 'Braum'], // Edward (80 -> 4)
      },
      bench: {},
    },
  },

  // ==================== S8 OPL (Oceania): Dire Wolves ====================
  S8_DW: {
    S8_WORLDS: {
      players: {
        Top: ['Sion', 'Urgot', 'Ornn'], // BioPanther (78 -> 3)
        Jungle: ['Taliyah', 'Gragas', 'XinZhao', 'Kindred'], // Shernfire (80 -> 4)
        Mid: ['Ryze', 'Syndra', 'Leblanc'], // Triple (79 -> 3)
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Lucian'], // k1ng (80 -> 4)
        Support: ['Alistar', 'TahmKench', 'Braum'], // Cupcake (78 -> 3)
      },
      bench: {
        UDYSOF: ['Trundle', 'Gragas'], // (73 -> 2)
        Rippii: ['Gragas', 'JarvanIV'], // (72 -> 2)
      },
    },
  },

  // ==================== S8 SEA (Southeast Asia): Ascension Gaming ====================
  S8_ASC: {
    S8_WORLDS: {
      players: {
        Top: ['Sion', 'Urgot', 'Ornn'], // Rockky (77 -> 3)
        Jungle: ['Gragas', 'XinZhao', 'Kindred'], // Lloyd (78 -> 3)
        Mid: ['Ryze', 'Syndra', 'Leblanc'], // G4 (79 -> 3)
        ADC: ['Kaisa', 'Varus', 'Xayah'], // Niksar (77 -> 3)
        Support: ['Alistar', 'Braum', 'TahmKench'], // Rich (77 -> 3)
      },
      bench: {
        InTreso: ['Gragas', 'Olaf', 'Trundle'], // (75 -> 3)
        SunSunSun: ['Syndra', 'Ryze'], // (72 -> 2)
      },
    },
  },

  // ==================== S8 LJL (Japan): DetonatioN FocusMe ====================
  S8_DFM: {
    S8_WORLDS: {
      players: {
        Top: ['Urgot', 'Poppy', 'Sion', 'Kennen'], // Evi (81 -> 4)
        Jungle: ['Kindred', 'Nocturne', 'Gragas', 'Olaf'], // Steal (80 -> 4)
        Mid: ['Heimerdinger', 'Zilean', 'Ziggs', 'Syndra'], // Ceros (81 -> 4)
        ADC: ['Kaisa', 'Ezreal', 'Varus', 'Xayah'], // Yutapon (81 -> 4)
        Support: ['TahmKench', 'Alistar', 'Braum'], // viviD (79 -> 3)
      },
      bench: {},
    },
  },

  // ==================== S8 CLS (Latin America South): Kaos Latin Gamers ====================
  S8_KLG: {
    S8_WORLDS: {
      players: {
        Top: ['Sion', 'Urgot', 'Ornn'], // Nate (76 -> 3)
        Jungle: ['Gragas', 'XinZhao', 'Trundle'], // Tierwulf (78 -> 3)
        Mid: ['Ryze', 'Lissandra', 'Syndra'], // Plugo (78 -> 3)
        ADC: ['Kaisa', 'Xayah', 'Varus'], // Fix (78 -> 3)
        Support: ['Alistar', 'Braum', 'TahmKench'], // Slow (77 -> 3)
      },
      bench: {},
    },
  },
});
