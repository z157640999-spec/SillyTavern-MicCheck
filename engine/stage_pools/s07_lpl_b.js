/**
 * S7（2017）LPL B 组世界书赛段精修英雄池
 * 覆盖预设：S7_IG_SPRING, S7_IG_SUMMER, S7_IM_SPRING, S7_IM_SUMMER,
 *          S7_JDG, S7_SNG, S7_SS_SPRING, S7_SS_SUMMER
 * 补丁基准：7.4（S7_SPRING_REG）/ 7.7（S7_SPRING_PO）/ 7.13（S7_SUMMER_REG）/ 7.16（S7_SUMMER_PO）
 * 规则：
 * - 英雄池上限：ovr >= 95 -> 7；其余 Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 * - 第 1 位为选手头号绝活，跨春→夏体现 7.9 坦克大改、7.10 霞洛解禁与 7.15 凯隐/厄加特上线
 * - 严格防穿越：7.4/7.7 无 Xayah/Rakan/Kayn/Ornn/Zoe；7.13 无 Kayn/Ornn/Zoe；7.16 无 Ornn/Zoe
 */

function deepFreeze(obj) {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const value of Object.values(obj)) {
      deepFreeze(value);
    }
  }
  return obj;
}

export const STAGE_POOLS_S07_LPL_B = deepFreeze({
  S7_IG_SPRING: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Nautilus', 'Shen', 'Rumble', 'Poppy'],
        Jungle: ['RekSai', 'Elise', 'Rengar', 'Khazix'],
        Mid: ['Orianna', 'Syndra', 'Leblanc', 'Ryze', 'Corki', 'Taliyah', 'Katarina'],
        ADC: ['Varus', 'Ashe', 'Jhin'],
        Support: ['Zyra', 'Nami', 'Karma', 'Lulu'],
      },
      bench: {
        Rio: ['Elise', 'LeeSin'],
        JackeyLove: ['Draven', 'Varus', 'Ashe', 'Caitlyn'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Rumble', 'Shen', 'Nautilus', 'Gragas', 'Camille'],
        Jungle: ['Elise', 'Khazix', 'Rengar', 'Graves'],
        Mid: ['Syndra', 'Orianna', 'Leblanc', 'Taliyah', 'Ryze', 'Corki', 'Lucian'],
        ADC: ['Ashe', 'Ezreal', 'Varus'],
        Support: ['Lulu', 'Karma', 'Nami', 'Thresh'],
      },
      bench: {
        Rio: ['LeeSin', 'Gragas'],
        JackeyLove: ['Draven', 'Lucian', 'Caitlyn', 'Ashe'],
      },
    },
  },

  S7_IG_SUMMER: {
    S7_SUMMER_REG: {
      players: {
        Top: ['Fiora', 'Jayce', 'Rumble', 'Renekton', 'JarvanIV'],
        Jungle: ['LeeSin', 'RekSai', 'Elise', 'Gragas', 'JarvanIV'],
        Mid: ['Syndra', 'Orianna', 'Taliyah', 'Galio', 'Lucian', 'Corki', 'Leblanc'],
        ADC: ['Varus', 'Caitlyn', 'KogMaw'],
        Support: ['Rakan', 'Thresh', 'Braum', 'Lulu'],
      },
      bench: {
        Duke: ['Gnar', 'Renekton', 'Shen', 'Rumble', 'JarvanIV'],
        Kid: ['RekSai', 'Elise', 'Gragas', 'Khazix'],
        JackeyLove: ['Draven', 'Xayah', 'Caitlyn', 'Lucian'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Jayce', 'Fiora', 'Gnar', 'Rumble', 'JarvanIV'],
        Jungle: ['LeeSin', 'Sejuani', 'Gragas', 'JarvanIV', 'RekSai'],
        Mid: ['Orianna', 'Syndra', 'Galio', 'Lucian', 'Taliyah', 'Corki', 'Cassiopeia'],
        ADC: ['KogMaw', 'Varus', 'Tristana'],
        Support: ['Rakan', 'Lulu', 'Thresh', 'Alistar'],
      },
      bench: {
        Duke: ['Maokai', 'Gnar', 'Chogath', 'Shen', 'JarvanIV'],
        Kid: ['RekSai', 'Sejuani', 'Gragas', 'Elise'],
        JackeyLove: ['Draven', 'Xayah', 'Tristana', 'Kalista'],
      },
    },
  },

  S7_IM_SPRING: {
    S7_SPRING_REG: {
      players: {
        Top: ['Nautilus', 'Maokai', 'Shen', 'Camille', 'Poppy'],
        Jungle: ['LeeSin', 'Khazix', 'Graves'],
        Mid: ['Orianna', 'Corki', 'Ryze', 'Vladimir'],
        ADC: ['Varus', 'Ashe', 'Jhin', 'Caitlyn'],
        Support: ['Thresh', 'Zyra', 'TahmKench', 'Lulu'],
      },
      bench: {
        Flawless: ['LeeSin', 'Elise', 'Rengar', 'Khazix'],
        Maestro: ['TahmKench', 'Braum', 'Thresh'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Nautilus', 'Shen', 'Gragas', 'Rumble', 'Camille'],
        Jungle: ['LeeSin', 'Graves', 'Elise'],
        Mid: ['Orianna', 'Vladimir', 'Taliyah', 'Ahri'],
        ADC: ['Ashe', 'Caitlyn', 'Varus', 'Ezreal'],
        Support: ['Lulu', 'Karma', 'Thresh', 'TahmKench'],
      },
      bench: {
        Flawless: ['LeeSin', 'Elise', 'Graves', 'Gragas'],
        Maestro: ['TahmKench', 'Braum', 'Nami'],
      },
    },
  },

  S7_IM_SUMMER: {
    S7_SUMMER_REG: {
      players: {
        Top: ['JarvanIV', 'Kled', 'Renekton', 'Galio', 'Camille'],
        Jungle: ['Gragas', 'Sejuani', 'RekSai'],
        Mid: ['Corki', 'Taliyah', 'Orianna', 'Galio'],
        ADC: ['Caitlyn', 'Kalista', 'Xayah', 'KogMaw'],
        Support: ['Rakan', 'Thresh', 'Braum', 'TahmKench'],
      },
      bench: {
        Flawless: ['LeeSin', 'Elise', 'Gragas', 'Zac'],
        Ben4: ['LeeSin', 'Elise', 'RekSai'],
        Maestro: ['Braum', 'Alistar', 'TahmKench'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Chogath', 'JarvanIV', 'Maokai', 'Gnar', 'Kled'],
        Jungle: ['Sejuani', 'Gragas', 'Maokai'],
        Mid: ['Corki', 'Orianna', 'Taliyah', 'Kassadin'],
        ADC: ['Kalista', 'Tristana', 'KogMaw', 'Xayah'],
        Support: ['Rakan', 'TahmKench', 'Alistar', 'Braum'],
      },
      bench: {
        Flawless: ['LeeSin', 'Sejuani', 'Gragas', 'JarvanIV'],
        Ben4: ['LeeSin', 'JarvanIV', 'Elise'],
        Maestro: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
  },

  S7_JDG: {
    S7_SUMMER_REG: {
      players: {
        Top: ['JarvanIV', 'Shen', 'Gragas'],
        Jungle: ['RekSai', 'Gragas', 'Sejuani'],
        Mid: ['Viktor', 'Galio', 'Taliyah', 'Karma', 'Kassadin', 'Ryze'],
        ADC: ['Caitlyn', 'Varus', 'Kalista', 'Xayah', 'KogMaw'],
        Support: ['Thresh', 'Braum', 'TahmKench', 'Rakan'],
      },
      bench: {
        Clid: ['LeeSin', 'Elise', 'RekSai', 'Zac', 'Gragas'],
        Cloud: ['Thresh', 'Braum', 'TahmKench'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Maokai', 'JarvanIV', 'Shen'],
        Jungle: ['Sejuani', 'Gragas', 'Zac'],
        Mid: ['Viktor', 'Galio', 'Taliyah', 'Kassadin', 'Karma', 'Orianna'],
        ADC: ['Kalista', 'Tristana', 'Xayah', 'KogMaw', 'Varus'],
        Support: ['Alistar', 'Rakan', 'Thresh', 'TahmKench'],
      },
      bench: {
        Clid: ['LeeSin', 'Gragas', 'JarvanIV', 'Elise', 'Kayn'],
        Cloud: ['Thresh', 'TahmKench', 'Alistar'],
      },
    },
  },

  S7_SNG: {
    S7_SUMMER_REG: {
      players: {
        Top: ['JarvanIV', 'Rumble', 'Renekton', 'Jax'],
        Jungle: ['Elise', 'LeeSin', 'RekSai', 'Zac'],
        Mid: ['Taliyah', 'Galio', 'Kassadin', 'Lucian'],
        ADC: ['Ashe', 'Caitlyn', 'Xayah', 'Varus'],
        Support: ['Rakan', 'TahmKench', 'Thresh'],
      },
      bench: {
        Avoidless: ['Gragas', 'RekSai', 'Elise', 'Sejuani'],
        dian: ['Syndra', 'Taliyah', 'Corki'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['JarvanIV', 'Gnar', 'Maokai', 'Rumble'],
        Jungle: ['Elise', 'Sejuani', 'Gragas', 'RekSai'],
        Mid: ['Galio', 'Lucian', 'Taliyah', 'Kassadin'],
        ADC: ['Xayah', 'Tristana', 'KogMaw', 'Varus'],
        Support: ['Rakan', 'Lulu', 'TahmKench'],
      },
      bench: {
        Avoidless: ['Sejuani', 'Gragas', 'RekSai', 'Zac'],
        dian: ['Orianna', 'Syndra', 'Corki'],
      },
    },
  },

  S7_SS_SPRING: {
    S7_SPRING_REG: {
      players: {
        Top: ['Rumble', 'Maokai', 'Renekton', 'Fiora', 'Kled'],
        Jungle: ['RekSai', 'LeeSin', 'Graves', 'Elise', 'Khazix'],
        Mid: ['Orianna', 'Syndra', 'Ekko', 'Ryze', 'Corki'],
        ADC: ['Ashe', 'Jhin', 'Ezreal'],
        Support: ['Thresh', 'Karma', 'Nami', 'Lulu'],
      },
      bench: {
        Zzr: ['Elise', 'RekSai', 'Gragas'],
        Mint: ['Varus', 'Ashe', 'Caitlyn'],
        Mo: ['Karma', 'Thresh', 'Lulu'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Rumble', 'Kled', 'Renekton', 'Fiora', 'Gragas'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Gragas', 'Khazix'],
        Mid: ['Orianna', 'Ahri', 'Syndra', 'Ekko', 'Leblanc'],
        ADC: ['Ashe', 'Ezreal', 'Lucian'],
        Support: ['Lulu', 'Karma', 'Nami', 'Thresh'],
      },
      bench: {
        Zzr: ['Elise', 'Gragas', 'Graves'],
        Mint: ['Caitlyn', 'Ashe', 'Varus'],
        Mo: ['Lulu', 'Karma', 'Braum'],
      },
    },
  },

  S7_SS_SUMMER: {
    S7_SUMMER_REG: {
      players: {
        Top: ['Kled', 'JarvanIV', 'Renekton', 'Fiora', 'Rumble'],
        Jungle: ['RekSai', 'LeeSin', 'Gragas', 'Elise', 'Sejuani', 'JarvanIV'],
        Mid: ['Viktor', 'Orianna', 'Leblanc', 'Kassadin'],
        ADC: ['Draven', 'Varus', 'Caitlyn', 'Xayah'],
        Support: ['Rakan', 'Braum', 'TahmKench'],
      },
      bench: {
        Zzr: ['RekSai', 'Elise', 'Gragas'],
        Guoguo: ['Taliyah', 'Syndra', 'Orianna'],
        Mint: ['Caitlyn', 'Varus', 'Ashe'],
        Mo: ['Thresh', 'Braum', 'Lulu'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Kled', 'Maokai', 'JarvanIV', 'Gnar', 'Renekton'],
        Jungle: ['RekSai', 'Sejuani', 'Gragas', 'JarvanIV', 'LeeSin', 'Elise'],
        Mid: ['Orianna', 'Viktor', 'Leblanc', 'Kassadin'],
        ADC: ['Draven', 'Tristana', 'KogMaw', 'Xayah'],
        Support: ['Rakan', 'TahmKench', 'Braum'],
      },
      bench: {
        Zzr: ['Gragas', 'Sejuani', 'RekSai'],
        Guoguo: ['Orianna', 'Syndra', 'Taliyah'],
        Mint: ['Varus', 'Tristana', 'Caitlyn'],
        Mo: ['Lulu', 'Thresh', 'Braum'],
      },
    },
  },
});
