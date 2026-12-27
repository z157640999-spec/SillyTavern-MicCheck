/**
 * S7 (2017) LMS + VCS 战队分赛段精修英雄池（6 支战队，17 个赛段包）
 * 覆盖：S7_FW, S7_AHQ, S7_HKA, S7_GAM, S7_GAM_SPRING, S7_YG
 *
 * 规则约束：
 * - OVR → 池容量：95+→7, 90–94→6, 85–89→5, 80–84→4, 75–79→3, 70–74→2, <70→1
 * - 版本防穿越：
 *   - S7_SPRING_REG (7.4)：无 Xayah / Rakan / Kayn / Ornn / Zoe（加里奥尚未重做）
 *   - S7_SPRING_PO (7.7)：无 Xayah / Rakan / Kayn / Ornn / Zoe（7.6 重做加里奥上线）
 *   - S7_MSI (7.8)：Xayah / Rakan 官方全局禁用，无 Kayn / Ornn / Zoe
 *   - S7_SUMMER_REG (7.13)：霞洛解禁；无 Kayn / Ornn / Zoe
 *   - S7_SUMMER_PO (7.16)：7.14 凯隐上线；无 Ornn / Zoe
 *   - S7_WORLDS (7.18)：Ornn 官方全局禁用，无 Zoe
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

export const STAGE_POOLS_S07_LMS_VCS = deepFreeze({
  // ==================== S7 LMS: Flash Wolves (all 6 stages) ====================
  S7_FW: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Nautilus', 'Poppy', 'Rumble'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Khazix', 'RekSai', 'Rengar', 'Olaf'],
        Mid: ['Syndra', 'Leblanc', 'Ryze', 'Corki', 'Orianna', 'Taliyah'],
        ADC: ['Varus', 'Ashe', 'Jhin', 'Caitlyn', 'Ezreal'],
        Support: ['Karma', 'Lulu', 'Thresh', 'TahmKench', 'Braum', 'Zyra'],
      },
      bench: {},
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Nautilus', 'Gragas', 'Galio', 'Rumble'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Khazix', 'RekSai', 'Gragas', 'Rengar'],
        Mid: ['Syndra', 'Leblanc', 'Orianna', 'Taliyah', 'AurelionSol', 'Ryze'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'KogMaw', 'Lucian'],
        Support: ['Lulu', 'Karma', 'Thresh', 'TahmKench', 'Braum', 'Nami'],
      },
      bench: {},
    },
    S7_MSI: {
      players: {
        Top: ['Shen', 'Galio', 'Gragas', 'Nautilus', 'Rumble'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Khazix', 'Gragas', 'RekSai', 'Olaf'],
        Mid: ['Syndra', 'Leblanc', 'Orianna', 'Taliyah', 'Corki', 'Ryze'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'KogMaw', 'Ezreal'],
        Support: ['Lulu', 'Karma', 'TahmKench', 'Thresh', 'Braum', 'Alistar'],
      },
      bench: {},
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['Shen', 'Galio', 'Gnar', 'JarvanIV', 'Gragas'],
        Jungle: ['LeeSin', 'Elise', 'RekSai', 'Gragas', 'Sejuani', 'JarvanIV', 'Zac'],
        Mid: ['Taliyah', 'Syndra', 'Galio', 'Corki', 'Orianna', 'Leblanc'],
        ADC: ['Varus', 'Caitlyn', 'Xayah', 'Ashe', 'Tristana'],
        Support: ['Rakan', 'Thresh', 'Braum', 'TahmKench', 'Alistar', 'Lulu'],
      },
      bench: {},
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Maokai', 'Chogath', 'Shen', 'Gnar', 'JarvanIV'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'RekSai', 'Elise', 'LeeSin', 'Graves'],
        Mid: ['Taliyah', 'Syndra', 'Orianna', 'Galio', 'Corki', 'Leblanc'],
        ADC: ['Tristana', 'Xayah', 'KogMaw', 'Varus', 'Caitlyn'],
        Support: ['Rakan', 'Janna', 'Lulu', 'Alistar', 'Thresh', 'TahmKench'],
      },
      bench: {},
    },
    S7_WORLDS: {
      players: {
        Top: ['Maokai', 'Chogath', 'Shen', 'Gnar', 'JarvanIV'],
        Jungle: ['Sejuani', 'JarvanIV', 'Gragas', 'RekSai', 'LeeSin', 'Elise', 'Graves'],
        Mid: ['Taliyah', 'Syndra', 'Orianna', 'Galio', 'Corki', 'Ryze'],
        ADC: ['Tristana', 'Xayah', 'Varus', 'KogMaw', 'Caitlyn'],
        Support: ['Rakan', 'Janna', 'Lulu', 'Alistar', 'Thresh', 'Braum'],
      },
      bench: {},
    },
  },

  // ==================== S7 LMS: ahq e-Sports Club (3 stages) ====================
  S7_AHQ: {
    S7_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Shen', 'JarvanIV', 'Rumble', 'Maokai', 'Renekton'],
        Jungle: ['RekSai', 'Sejuani', 'Gragas', 'LeeSin', 'JarvanIV'],
        Mid: ['Fizz', 'TwistedFate', 'Kassadin', 'Galio', 'Taliyah'],
        ADC: ['Varus', 'Caitlyn', 'Xayah', 'Twitch', 'Tristana'],
        Support: ['Rakan', 'Thresh', 'Lulu', 'Braum', 'Alistar'],
      },
      bench: {
        Chawy: ['Orianna', 'Syndra', 'Taliyah', 'Corki', 'Cassiopeia'],
        RD: ['Sivir', 'Jhin', 'Ezreal'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Maokai', 'Chogath', 'Shen', 'JarvanIV', 'Rumble'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'RekSai', 'LeeSin'],
        Mid: ['Fizz', 'Galio', 'TwistedFate', 'Kassadin', 'Zed'],
        ADC: ['Tristana', 'Twitch', 'KogMaw', 'Xayah', 'Varus'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Taric', 'Alistar'],
      },
      bench: {
        Chawy: ['Orianna', 'Syndra', 'Corki', 'Taliyah', 'Cassiopeia'],
        RD: ['Sivir', 'Ezreal', 'Lucian'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Maokai', 'Chogath', 'Shen', 'JarvanIV', 'Rumble'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'RekSai', 'LeeSin'],
        Mid: ['Fizz', 'Galio', 'TwistedFate', 'Kassadin', 'Taliyah'],
        ADC: ['Tristana', 'Twitch', 'Varus', 'KogMaw', 'Xayah'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Taric', 'Karma'],
      },
      bench: {
        Chawy: ['Orianna', 'Syndra', 'Cassiopeia', 'Taliyah', 'Corki'],
        RD: ['Sivir', 'Jhin', 'Lucian'],
      },
    },
  },

  // ==================== S7 LMS: Hong Kong Attitude (1 stage) ====================
  S7_HKA: {
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Maokai', 'Shen', 'Chogath'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV'],
        Mid: ['Taliyah', 'Orianna', 'Syndra', 'Corki'],
        ADC: ['Tristana', 'Xayah', 'KogMaw', 'Varus'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Taric'],
      },
      bench: {
        Gemini: ['Sejuani', 'JarvanIV', 'LeeSin'],
        MapleSnow: ['Maokai', 'Poppy', 'Shen'],
      },
    },
  },

  // ==================== S7 VCS: GIGABYTE Marines (3 stages) ====================
  S7_GAM: {
    S7_SUMMER_REG: {
      players: {
        Top: ['Maokai', 'Gnar', 'Shen', 'Galio', 'Gragas'],
        Jungle: ['LeeSin', 'Khazix', 'Graves', 'Gragas', 'JarvanIV', 'Nocturne'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Galio', 'Ryze'],
        ADC: ['Tristana', 'Xayah', 'Varus', 'KogMaw', 'Twitch'],
        Support: ['Rakan', 'Lulu', 'Karma', 'Thresh', 'Alistar'],
      },
      bench: {
        Nevan: ['Gnar', 'Renekton', 'Shen'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Maokai', 'Chogath', 'Gnar', 'Shen', 'JarvanIV'],
        Jungle: ['Khazix', 'LeeSin', 'Gragas', 'Kayn', 'JarvanIV', 'Nocturne'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Galio', 'Corki'],
        ADC: ['Tristana', 'KogMaw', 'Xayah', 'Varus', 'Twitch'],
        Support: ['Lulu', 'Janna', 'Rakan', 'Taric', 'Alistar'],
      },
      bench: {
        Nevan: ['Gnar', 'Renekton', 'Shen'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Maokai', 'Chogath', 'Gnar', 'Shen', 'Galio'],
        Jungle: ['Nocturne', 'Khazix', 'LeeSin', 'Gragas', 'Kayn', 'JarvanIV'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Galio', 'Ryze'],
        ADC: ['Tristana', 'KogMaw', 'Xayah', 'Varus', 'Twitch'],
        Support: ['Lulu', 'Janna', 'Rakan', 'Taric', 'Karma'],
      },
      bench: {
        Nevan: ['Gnar', 'Shen', 'Karma'],
      },
    },
  },

  // ==================== S7 VCS: GIGABYTE Marines Spring/MSI (3 stages) ====================
  S7_GAM_SPRING: {
    S7_SPRING_REG: {
      players: {
        Top: ['Gragas', 'Shen', 'Nautilus', 'Maokai', 'Renekton'],
        Jungle: ['LeeSin', 'Graves', 'Khazix', 'Evelynn', 'Rengar', 'Elise'],
        Mid: ['Syndra', 'Orianna', 'Taliyah', 'Leblanc', 'Ryze'],
        ADC: ['Varus', 'Ashe', 'Jhin', 'Caitlyn', 'Ezreal'],
        Support: ['Malzahar', 'Karma', 'Zyra', 'Lulu', 'Thresh'],
      },
      bench: {
        Sergh: ['Karma', 'Thresh'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Galio', 'Gragas', 'Shen', 'Nautilus', 'Rumble'],
        Jungle: ['LeeSin', 'Graves', 'Khazix', 'Elise', 'Evelynn', 'Gragas'],
        Mid: ['Syndra', 'Orianna', 'Taliyah', 'Ahri', 'Leblanc'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'Ezreal', 'Twitch'],
        Support: ['Lulu', 'Karma', 'Malzahar', 'Zyra', 'TahmKench'],
      },
      bench: {
        Sergh: ['Lulu', 'Karma'],
      },
    },
    S7_MSI: {
      players: {
        Top: ['Galio', 'Gragas', 'Shen', 'Nautilus', 'Fizz'],
        Jungle: ['LeeSin', 'Graves', 'Khazix', 'Elise', 'Gragas', 'Evelynn'],
        Mid: ['Syndra', 'Orianna', 'Taliyah', 'Ahri', 'Leblanc'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'Ezreal', 'Twitch'],
        Support: ['Karma', 'Lulu', 'Malzahar', 'Nautilus', 'Zyra'],
      },
      bench: {
        Sergh: ['Lulu', 'Braum'],
      },
    },
  },

  // ==================== S7 VCS: Young Generation (1 stage) ====================
  S7_YG: {
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Shen', 'Maokai'],
        Jungle: ['Gragas', 'RekSai', 'JarvanIV'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Corki'],
        ADC: ['Tristana', 'Xayah', 'Varus', 'KogMaw'],
        Support: ['Rakan', 'Lulu', 'Janna', 'Taric'],
      },
      bench: {
        Ren: ['Gnar', 'Maokai', 'Chogath'],
      },
    },
  },
});
