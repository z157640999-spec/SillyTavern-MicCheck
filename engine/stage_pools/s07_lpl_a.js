/**
 * S7（2017）LPL A 组 6 支战队预设的赛段级精修英雄池。
 * 覆盖预设：S7_RNG（6 赛段）/ S7_WE（6 赛段）/ S7_EDG（2 赛段）/ S7_EDG_ZET（3 赛段）/ S7_OMG（4 赛段）/ S7_DAN（2 赛段）
 * 规则：
 * - 每位首发与替补的英雄数量严格匹配 getSignaturePoolCap(ovr)（95+→7, 90–94→6, 85–89→5, 80–84→4, 75–79→3, 70–74→2, <70→1）。
 * - 全部处于当期赛段 buildStageChampionPool(champions, stage) 的 AVAILABLE 池、零重复、第 1 位为头号招牌。
 * - 防穿越：7.4/7.7 无 Xayah/Rakan/Kayn/Ornn/Zoe；7.8 MSI 官方禁用霞洛；7.13 解禁霞洛与 7.9 坦克重做，仍无 Kayn/Ornn/Zoe；
 *   7.16 解禁 Kayn 与 7.15 重做厄加特，仍无 Ornn/Zoe；7.18 世界赛官方禁用 Ornn，无 Zoe。
 */

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) {
      deepFreeze(v);
    }
  }
  return value;
}

export const STAGE_POOLS_S07_LPL_A = deepFreeze({
  // ── Royal Never Give Up (S7 全华班) ──
  S7_RNG: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Nautilus', 'Rumble', 'Poppy'],
        Jungle: ['LeeSin', 'Khazix', 'Rengar', 'Graves', 'Elise', 'RekSai'],
        Mid: ['Leblanc', 'Corki', 'Ryze', 'Syndra', 'Orianna', 'Cassiopeia'],
        ADC: ['Caitlyn', 'Ezreal', 'Varus', 'Ashe', 'Jhin', 'Twitch', 'Vayne'],
        Support: ['Malzahar', 'Zyra', 'Karma', 'Lulu', 'Thresh', 'TahmKench'],
      },
      bench: {
        Koro1: ['Maokai', 'Poppy', 'Nautilus', 'Shen'],
        Baybay: ['LeeSin', 'Elise'],
        Yihan: ['Gragas', 'RekSai', 'Elise'],
        Again: ['Orianna', 'Syndra'],
        Wuxx: ['Varus', 'Ashe', 'Ezreal', 'Jhin'],
        Y4: ['Caitlyn', 'Ashe', 'Varus', 'Jhin'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Rumble', 'Gragas', 'Nautilus', 'Camille'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Ivern', 'Khazix', 'Olaf'],
        Mid: ['Leblanc', 'Syndra', 'Orianna', 'Taliyah', 'Ahri', 'Corki'],
        ADC: ['Caitlyn', 'Ashe', 'Lucian', 'Ezreal', 'KogMaw', 'Twitch', 'Vayne'],
        Support: ['Lulu', 'Karma', 'Malzahar', 'Nami', 'Thresh', 'Braum'],
      },
      bench: {
        Koro1: ['Maokai', 'Shen', 'Nautilus', 'Gnar'],
        Baybay: ['LeeSin', 'Graves'],
        Yihan: ['Gragas', 'RekSai', 'LeeSin'],
        Again: ['Syndra', 'Orianna'],
        Wuxx: ['Ashe', 'Ezreal', 'Lucian', 'Varus'],
        Y4: ['Caitlyn', 'Ashe', 'Lucian', 'Varus'],
      },
    },
    S7_MSI: {
      players: {
        Top: ['Shen', 'Gragas', 'Rumble', 'Galio', 'Kled'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Ivern', 'Olaf', 'Nocturne'],
        Mid: ['Leblanc', 'Syndra', 'Taliyah', 'Orianna', 'Lucian', 'Corki'],
        ADC: ['Caitlyn', 'Ashe', 'Varus', 'Twitch', 'KogMaw', 'Ezreal', 'Vayne'],
        Support: ['Lulu', 'Karma', 'TahmKench', 'Thresh', 'Braum', 'Zyra'],
      },
      bench: {
        Koro1: ['Shen', 'Gragas', 'Galio', 'Maokai'],
        Baybay: ['LeeSin', 'Elise'],
        Yihan: ['Gragas', 'Elise', 'LeeSin'],
        Again: ['Orianna', 'Taliyah'],
        Wuxx: ['Ashe', 'Varus', 'Ezreal', 'Caitlyn'],
        Y4: ['Caitlyn', 'Ashe', 'Varus', 'KogMaw'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['JarvanIV', 'Shen', 'Gnar', 'Rumble', 'Kled'],
        Jungle: ['RekSai', 'Elise', 'LeeSin', 'Gragas', 'Sejuani', 'JarvanIV'],
        Mid: ['Corki', 'Taliyah', 'Galio', 'Syndra', 'Lucian', 'Orianna'],
        ADC: ['Xayah', 'Caitlyn', 'KogMaw', 'Tristana', 'Twitch', 'Varus', 'Vayne'],
        Support: ['Rakan', 'Thresh', 'Braum', 'TahmKench', 'Lulu', 'Alistar'],
      },
      bench: {
        Koro1: ['Shen', 'Gnar', 'Maokai', 'JarvanIV'],
        Baybay: ['LeeSin', 'Gragas'],
        Yihan: ['Gragas', 'Sejuani', 'RekSai'],
        Again: ['Taliyah', 'Corki'],
        Wuxx: ['Varus', 'Ashe', 'Xayah', 'Caitlyn'],
        Y4: ['Xayah', 'Caitlyn', 'Ashe', 'Varus'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Chogath', 'Maokai', 'Gnar', 'JarvanIV', 'Shen'],
        Jungle: ['JarvanIV', 'Sejuani', 'Gragas', 'RekSai', 'Zac', 'LeeSin'],
        Mid: ['Corki', 'Taliyah', 'Galio', 'Orianna', 'Syndra', 'Lucian'],
        ADC: ['Tristana', 'Xayah', 'KogMaw', 'Twitch', 'Varus', 'Caitlyn', 'Vayne'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Alistar', 'Taric', 'Braum'],
      },
      bench: {
        Koro1: ['Maokai', 'Chogath', 'Gnar', 'Shen'],
        Baybay: ['LeeSin', 'Gragas'],
        Yihan: ['Sejuani', 'Gragas', 'RekSai'],
        Again: ['Orianna', 'Corki'],
        Wuxx: ['Xayah', 'Tristana', 'Varus', 'Ashe'],
        Y4: ['Tristana', 'Xayah', 'Caitlyn', 'Varus'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Chogath', 'Maokai', 'Shen', 'Gnar', 'JarvanIV'],
        Jungle: ['JarvanIV', 'Sejuani', 'Gragas', 'LeeSin', 'RekSai', 'Olaf'],
        Mid: ['Corki', 'Galio', 'Taliyah', 'Malzahar', 'Orianna', 'Syndra'],
        ADC: ['Twitch', 'Xayah', 'KogMaw', 'Tristana', 'Varus', 'Vayne', 'Caitlyn'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Taric', 'Braum', 'Alistar'],
      },
      bench: {
        Koro1: ['Maokai', 'Chogath', 'Shen', 'Gnar'],
        Baybay: ['LeeSin', 'Gragas'],
        Yihan: ['Sejuani', 'Gragas', 'JarvanIV'],
        Again: ['Orianna', 'Malzahar'],
        Wuxx: ['Tristana', 'Xayah', 'Varus', 'Twitch'],
        Y4: ['Xayah', 'Tristana', 'Caitlyn', 'KogMaw'],
      },
    },
  },

  // ── Team WE (S7 春冠 & 世界四强) ──
  S7_WE: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Nautilus', 'Rumble', 'Kled', 'Poppy'],
        Jungle: ['Rengar', 'Khazix', 'Graves', 'LeeSin', 'RekSai', 'Elise'],
        Mid: ['Leblanc', 'Corki', 'Syndra', 'Ryze', 'Cassiopeia', 'Jayce'],
        ADC: ['Varus', 'Jhin', 'Ashe', 'Caitlyn', 'Ezreal', 'KogMaw'],
        Support: ['Karma', 'Malzahar', 'Zyra', 'Lulu', 'TahmKench'],
      },
      bench: {
        Raison: ['Varus', 'Jhin', 'Ashe'],
        Zero: ['Thresh', 'Braum', 'TahmKench', 'Karma'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Kled', 'Shen', 'Rumble', 'Gragas', 'Nautilus', 'Kennen'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Ivern', 'Gragas', 'Rengar'],
        Mid: ['Ahri', 'Leblanc', 'Taliyah', 'Syndra', 'Lucian', 'Karma'],
        ADC: ['Caitlyn', 'KogMaw', 'Ashe', 'Lucian', 'Varus', 'Ezreal'],
        Support: ['Lulu', 'Karma', 'TahmKench', 'Nami', 'Thresh'],
      },
      bench: {
        Raison: ['Ashe', 'Caitlyn', 'Varus'],
        Zero: ['Braum', 'TahmKench', 'Thresh', 'Alistar'],
      },
    },
    S7_MSI: {
      players: {
        Top: ['Kled', 'Shen', 'Galio', 'Gragas', 'Rumble', 'Fizz'],
        Jungle: ['LeeSin', 'Ivern', 'Graves', 'Elise', 'Olaf', 'Gragas'],
        Mid: ['Lucian', 'Taliyah', 'Kassadin', 'Leblanc', 'Orianna', 'Ahri'],
        ADC: ['KogMaw', 'Caitlyn', 'Ashe', 'Varus', 'Twitch', 'Ezreal'],
        Support: ['Lulu', 'Karma', 'TahmKench', 'Braum', 'Nami'],
      },
      bench: {
        Raison: ['Caitlyn', 'Ashe', 'Varus'],
        Zero: ['TahmKench', 'Braum', 'Thresh', 'Lulu'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['JarvanIV', 'Kled', 'Galio', 'Gnar', 'Shen', 'Renekton'],
        Jungle: ['JarvanIV', 'Gragas', 'RekSai', 'LeeSin', 'Elise', 'Zac'],
        Mid: ['Galio', 'Taliyah', 'Corki', 'Lucian', 'Kassadin', 'Syndra'],
        ADC: ['KogMaw', 'Caitlyn', 'Xayah', 'Varus', 'Ashe', 'Tristana'],
        Support: ['Rakan', 'Lulu', 'Braum', 'TahmKench', 'Thresh'],
      },
      bench: {
        Raison: ['Caitlyn', 'Ashe', 'Xayah'],
        Zero: ['Braum', 'TahmKench', 'Thresh', 'Alistar'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Chogath', 'Maokai', 'JarvanIV', 'Shen', 'Kled'],
        Jungle: ['JarvanIV', 'Sejuani', 'Gragas', 'RekSai', 'Zac', 'LeeSin'],
        Mid: ['Taliyah', 'Corki', 'Galio', 'Lucian', 'Kassadin', 'Orianna'],
        ADC: ['KogMaw', 'Xayah', 'Caitlyn', 'Tristana', 'Varus', 'Ashe'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Taric', 'TahmKench'],
      },
      bench: {
        Raison: ['Caitlyn', 'Xayah', 'Ashe'],
        Zero: ['TahmKench', 'Braum', 'Alistar', 'Thresh'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Chogath', 'Shen', 'JarvanIV', 'Maokai', 'Rumble'],
        Jungle: ['JarvanIV', 'Sejuani', 'Gragas', 'LeeSin', 'RekSai', 'Ivern'],
        Mid: ['Jayce', 'Taliyah', 'Corki', 'Galio', 'Lucian', 'Kassadin'],
        ADC: ['KogMaw', 'Xayah', 'Caitlyn', 'Tristana', 'Varus', 'Ashe'],
        Support: ['Lulu', 'Janna', 'Rakan', 'Taric', 'TahmKench'],
      },
      bench: {
        Raison: ['Caitlyn', 'Xayah', 'Ashe'],
        Zero: ['Braum', 'TahmKench', 'Alistar', 'Thresh'],
      },
    },
  },

  // ── EDward Gaming（夏季后赛/世界赛·iBoy）──
  S7_EDG: {
    S7_SUMMER_PO: {
      players: {
        Top: ['Maokai', 'Chogath', 'JarvanIV', 'Renekton'],
        Jungle: ['RekSai', 'Sejuani', 'Gragas', 'JarvanIV', 'Zac', 'Elise'],
        Mid: ['Lucian', 'Leblanc', 'Taliyah', 'Corki', 'Syndra', 'Orianna'],
        ADC: ['Tristana', 'Xayah', 'KogMaw', 'Kalista', 'Ashe'],
        Support: ['Rakan', 'Lulu', 'Janna', 'Thresh', 'Braum', 'Alistar'],
      },
      bench: {
        Audi: ['JarvanIV', 'Renekton', 'Gnar'],
        Fireloli: ['Gragas', 'RekSai', 'Sejuani'],
        Zet: ['Ashe', 'Varus', 'Xayah', 'Tristana'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Chogath', 'Maokai', 'Shen', 'Rumble'],
        Jungle: ['Sejuani', 'Gragas', 'RekSai', 'JarvanIV', 'Evelynn', 'LeeSin'],
        Mid: ['Leblanc', 'Syndra', 'Corki', 'Ryze', 'Taliyah', 'Lucian'],
        ADC: ['Tristana', 'Xayah', 'KogMaw', 'Varus', 'Twitch'],
        Support: ['Rakan', 'Lulu', 'Janna', 'Taric', 'Thresh', 'Braum'],
      },
      bench: {
        Audi: ['JarvanIV', 'Renekton', 'Camille'],
        Fireloli: ['Sejuani', 'Gragas', 'RekSai'],
        Zet: ['Varus', 'Ashe', 'Xayah', 'Caitlyn'],
      },
    },
  },

  // ── EDward Gaming（春至夏常规赛·Zet）──
  S7_EDG_ZET: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Nautilus', 'Camille'],
        Jungle: ['RekSai', 'Elise', 'Graves', 'Rengar', 'Khazix', 'LeeSin'],
        Mid: ['Syndra', 'Leblanc', 'Ryze', 'Jayce', 'Taliyah', 'Corki'],
        ADC: ['Varus', 'Ashe', 'Ezreal', 'Jhin'],
        Support: ['Zyra', 'Malzahar', 'Lulu', 'Karma', 'Thresh', 'TahmKench'],
      },
      bench: {
        Koro1: ['Maokai', 'Shen', 'Poppy', 'Nautilus'],
        Audi: ['Renekton', 'Camille', 'Jayce'],
        Fireloli: ['Graves', 'RekSai', 'Elise'],
        iBoy: ['Ashe', 'Caitlyn', 'Ezreal', 'Varus', 'Twitch'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Gragas', 'Nautilus', 'Rumble'],
        Jungle: ['Graves', 'Elise', 'RekSai', 'Rengar', 'LeeSin', 'Ivern'],
        Mid: ['Leblanc', 'Syndra', 'Taliyah', 'Orianna', 'Ahri', 'Vladimir'],
        ADC: ['Ashe', 'Caitlyn', 'Varus', 'Ezreal'],
        Support: ['Lulu', 'Karma', 'Malzahar', 'Thresh', 'TahmKench', 'Nami'],
      },
      bench: {
        Koro1: ['Shen', 'Maokai', 'Gragas', 'Nautilus'],
        Audi: ['Camille', 'Renekton', 'Gragas'],
        Fireloli: ['Graves', 'Elise', 'RekSai'],
        iBoy: ['Caitlyn', 'Ashe', 'Lucian', 'Ezreal', 'KogMaw'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['JarvanIV', 'Gragas', 'Maokai', 'Renekton'],
        Jungle: ['RekSai', 'Elise', 'Gragas', 'Sejuani', 'Zac', 'LeeSin'],
        Mid: ['Taliyah', 'Corki', 'Syndra', 'Leblanc', 'Galio', 'Lucian'],
        ADC: ['Ashe', 'Varus', 'Xayah', 'Caitlyn'],
        Support: ['Rakan', 'Thresh', 'Braum', 'Lulu', 'TahmKench', 'Alistar'],
      },
      bench: {
        Koro1: ['Maokai', 'Shen', 'Gnar', 'JarvanIV'],
        Audi: ['JarvanIV', 'Renekton', 'Gnar'],
        Fireloli: ['RekSai', 'Gragas', 'Elise'],
        iBoy: ['Xayah', 'Caitlyn', 'Kalista', 'Ashe', 'KogMaw'],
      },
    },
  },

  // ── Oh My God（Xiyang/World6/Icon/Smlz/Five）──
  S7_OMG: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Nautilus', 'Gragas'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Khazix'],
        Mid: ['Leblanc', 'Syndra', 'Ryze', 'Cassiopeia', 'Jayce'],
        ADC: ['Jhin', 'Varus', 'Caitlyn', 'Ashe', 'Ezreal', 'KogMaw'],
        Support: ['Malzahar', 'Lulu', 'Karma', 'Nami'],
      },
      bench: {
        Memory: ['Maokai', 'Shen'],
        juejue: ['RekSai', 'LeeSin', 'Gragas'],
        Jiekou: ['Elise', 'Gragas'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Gragas', 'Nautilus', 'Kled'],
        Jungle: ['Graves', 'LeeSin', 'Elise', 'RekSai'],
        Mid: ['Leblanc', 'Syndra', 'Ahri', 'Galio', 'Cassiopeia'],
        ADC: ['KogMaw', 'Caitlyn', 'Lucian', 'Ashe', 'Varus', 'Jhin'],
        Support: ['Lulu', 'Karma', 'Malzahar', 'TahmKench'],
      },
      bench: {
        Memory: ['Shen', 'Renekton'],
        juejue: ['Gragas', 'LeeSin', 'RekSai'],
        Jiekou: ['Gragas', 'Elise'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['JarvanIV', 'Shen', 'Gragas', 'Galio'],
        Jungle: ['LeeSin', 'RekSai', 'Elise', 'Zac'],
        Mid: ['Leblanc', 'Syndra', 'Corki', 'Galio', 'Ahri'],
        ADC: ['KogMaw', 'Xayah', 'Caitlyn', 'Varus', 'Tristana', 'Jhin'],
        Support: ['Rakan', 'Lulu', 'TahmKench', 'Thresh'],
      },
      bench: {
        Memory: ['Maokai', 'Shen'],
        juejue: ['RekSai', 'Gragas', 'LeeSin'],
        Jiekou: ['Elise', 'Sejuani'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Chogath', 'Maokai', 'Shen', 'JarvanIV'],
        Jungle: ['Sejuani', 'Gragas', 'RekSai', 'Zac'],
        Mid: ['Corki', 'Syndra', 'Leblanc', 'Galio', 'Ahri'],
        ADC: ['KogMaw', 'Tristana', 'Xayah', 'Caitlyn', 'Varus', 'Jhin'],
        Support: ['Janna', 'Lulu', 'Rakan', 'TahmKench'],
      },
      bench: {
        Memory: ['Maokai', 'Renekton'],
        juejue: ['Gragas', 'RekSai', 'Sejuani'],
        Jiekou: ['Sejuani', 'Gragas'],
      },
    },
  },

  // ── DAN Gaming（夏·升班）──
  S7_DAN: {
    S7_SUMMER_REG: {
      players: {
        Top: ['Rumble', 'Shen', 'JarvanIV'],
        Jungle: ['Gragas', 'Zac', 'Khazix'],
        Mid: ['Taliyah', 'Corki', 'Syndra', 'Jayce'],
        ADC: ['Varus', 'Caitlyn', 'Xayah', 'Kalista'],
        Support: ['Thresh', 'TahmKench', 'Blitzcrank', 'Rakan'],
      },
      bench: {
        Moyu: ['Maokai', 'Shen'],
        Fishball: ['Gragas', 'RekSai'],
        qi: ['Taliyah', 'Syndra'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['JarvanIV', 'Gnar', 'Shen'],
        Jungle: ['Sejuani', 'Gragas', 'Zac'],
        Mid: ['Taliyah', 'Orianna', 'Corki', 'Syndra'],
        ADC: ['Tristana', 'Xayah', 'Varus', 'Kalista'],
        Support: ['Rakan', 'Thresh', 'TahmKench', 'Blitzcrank'],
      },
      bench: {
        Moyu: ['Maokai', 'Chogath'],
        Fishball: ['Sejuani', 'Gragas'],
        qi: ['Orianna', 'Taliyah'],
      },
    },
  },
});
