/**
 * S7（2017）LPL C 组世界书赛段精修英雄池
 * 覆盖预设：S7_QG, S7_NB_SPRING, S7_NB_SUMMER, S7_LGD_SPRING, S7_LGD_SUMMER, S7_GT, S7_VG
 * 补丁基准：7.4（S7_SPRING_REG）/ 7.7（S7_SPRING_PO）/ 7.13（S7_SUMMER_REG）/ 7.16（S7_SUMMER_PO）
 * 英雄池上限：ovr >= 95 -> 7；其余 Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 * 防穿越：7.4/7.7 无 Xayah/Rakan/Kayn/Ornn/Zoe；7.13 无 Kayn/Ornn/Zoe；7.16 无 Ornn/Zoe；全 S7 无 S8+
 * 关键版本演进：7.6 加里奥重做仅从 S7_SPRING_PO 起引入；7.9 坦克重做仅从 S7_SUMMER_REG 起引入；
 *              7.13/7.16 霞洛与香炉体系逐步接管下辅梯度。
 */

function deepFreeze(obj) {
  if (obj && typeof obj === 'object') {
    if (!Object.isFrozen(obj)) Object.freeze(obj);
    for (const value of Object.values(obj)) {
      deepFreeze(value);
    }
  }
  return obj;
}

export const STAGE_POOLS_S07_LPL_C = Object.freeze({
  S7_QG: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Nautilus', 'Shen'],
        Jungle: ['LeeSin', 'Elise', 'Graves', 'Rengar', 'RekSai'],
        Mid: ['Viktor', 'Ryze', 'Leblanc', 'Orianna', 'Karma', 'Kassadin'],
        ADC: ['Jhin', 'Varus', 'Ezreal'],
        Support: ['TahmKench', 'Karma', 'Lulu'],
      },
      bench: {
        Xinyi: ['RekSai', 'Elise', 'Gragas'],
        LokeN: ['Caitlyn', 'Jhin', 'Varus', 'Ezreal'],
        Candyseven: ['Ashe', 'Varus'],
        Cloud: ['Thresh', 'TahmKench', 'Braum'],
        Ahri: ['Karma', 'Lulu'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Nautilus', 'Camille'],
        Jungle: ['LeeSin', 'Elise', 'Graves', 'Rengar', 'Khazix'],
        Mid: ['Viktor', 'Ryze', 'Galio', 'Orianna', 'Leblanc', 'Kassadin'],
        ADC: ['Ezreal', 'Varus', 'Jhin'],
        Support: ['TahmKench', 'Karma', 'Braum'],
      },
      bench: {
        Xinyi: ['Gragas', 'Elise', 'LeeSin'],
        LokeN: ['Caitlyn', 'Ezreal', 'Varus', 'Ashe'],
        Candyseven: ['Ashe', 'Varus'],
        Cloud: ['Thresh', 'TahmKench', 'Braum'],
        Ahri: ['Karma', 'Nami'],
      },
    },
  },

  S7_NB_SPRING: {
    S7_SPRING_REG: {
      players: {
        Top: ['Nautilus', 'Shen', 'Maokai', 'Camille'],
        Jungle: ['Rengar', 'Khazix', 'LeeSin', 'Graves', 'Elise'],
        Mid: ['Jayce', 'Ryze', 'Syndra', 'Corki'],
        ADC: ['Ezreal', 'Varus', 'Caitlyn', 'Ashe'],
        Support: ['Karma', 'Malzahar', 'Zyra', 'Lulu'],
      },
      bench: {
        Cool: ['Orianna', 'Syndra', 'Ryze', 'Corki'],
        Happy: ['Ezreal', 'Jhin', 'Ashe'],
        Crisp: ['Karma', 'Thresh', 'Lulu', 'Braum'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Nautilus', 'Camille', 'Rumble'],
        Jungle: ['Rengar', 'LeeSin', 'Graves', 'Khazix', 'Elise'],
        Mid: ['Jayce', 'Syndra', 'Orianna', 'Ryze'],
        ADC: ['Caitlyn', 'Ezreal', 'Lucian', 'Varus'],
        Support: ['Karma', 'Malzahar', 'Zyra', 'TahmKench'],
      },
      bench: {
        Cool: ['Orianna', 'Syndra', 'Ryze', 'Taliyah'],
        Happy: ['Ezreal', 'Ashe', 'Caitlyn'],
        Crisp: ['Karma', 'Thresh', 'TahmKench', 'Braum'],
      },
    },
  },

  S7_NB_SUMMER: {
    S7_SUMMER_REG: {
      players: {
        Top: ['Renekton', 'JarvanIV', 'Fiora', 'Lucian'],
        Jungle: ['LeeSin', 'Gragas', 'Elise', 'Sejuani', 'Nidalee'],
        Mid: ['Kassadin', 'Corki', 'Leblanc', 'Ekko'],
        ADC: ['KogMaw', 'Varus', 'Xayah', 'Kalista', 'Caitlyn'],
        Support: ['Rakan', 'Thresh', 'Braum', 'Lulu'],
      },
      bench: {
        Skye: ['JarvanIV', 'Shen'],
        Coco: ['Jayce', 'Syndra', 'Corki', 'Orianna'],
        Happy: ['Ashe', 'Jhin', 'Sivir'],
        Vasilii: ['Tristana', 'Twitch', 'Caitlyn'],
        Mor: ['Braum', 'Lulu', 'Karma'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Renekton', 'Gnar', 'Maokai', 'JarvanIV'],
        Jungle: ['Gragas', 'Sejuani', 'Elise', 'LeeSin', 'RekSai'],
        Mid: ['Corki', 'Kassadin', 'Orianna', 'Ekko'],
        ADC: ['KogMaw', 'Tristana', 'Xayah', 'Kalista', 'Twitch'],
        Support: ['Rakan', 'Lulu', 'Thresh', 'Braum'],
      },
      bench: {
        Skye: ['Maokai', 'Shen'],
        Coco: ['Orianna', 'Syndra', 'Corki', 'Cassiopeia'],
        Happy: ['Sivir', 'Ashe', 'Caitlyn'],
        Vasilii: ['Tristana', 'Twitch', 'Caitlyn'],
        Mor: ['Lulu', 'Janna', 'Braum'],
      },
    },
  },

  S7_LGD_SPRING: {
    S7_SPRING_REG: {
      players: {
        Top: ['Fiora', 'Rumble', 'Riven', 'Jayce', 'Renekton'],
        Jungle: ['Graves', 'LeeSin', 'RekSai'],
        Mid: ['Orianna', 'Syndra', 'Viktor', 'Ekko', 'Cassiopeia'],
        ADC: ['Caitlyn', 'Ashe', 'Ezreal', 'Varus', 'Jhin', 'Sivir'],
        Support: ['Lulu', 'Karma', 'Zyra', 'Malzahar', 'Thresh'],
      },
      bench: {
        Punished: ['Maokai', 'Nautilus'],
        Intruder: ['RekSai', 'Elise', 'Gragas'],
        Croc: ['LeeSin', 'Elise'],
        sukiM: ['Ashe', 'Varus'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Rumble', 'Fiora', 'Riven', 'Renekton', 'Fizz'],
        Jungle: ['Graves', 'LeeSin', 'Elise'],
        Mid: ['Orianna', 'Syndra', 'Ekko', 'Viktor', 'Vladimir'],
        ADC: ['Caitlyn', 'Ezreal', 'Ashe', 'Lucian', 'Twitch', 'Varus'],
        Support: ['Karma', 'Malzahar', 'Zyra', 'Lulu', 'Thresh'],
      },
      bench: {
        Punished: ['Nautilus', 'Shen'],
        Intruder: ['Elise', 'Gragas', 'LeeSin'],
        Croc: ['LeeSin', 'Elise'],
        sukiM: ['Ashe', 'Varus'],
      },
    },
  },

  S7_LGD_SUMMER: {
    S7_SUMMER_REG: {
      players: {
        Top: ['Renekton', 'JarvanIV', 'Fiora', 'Rumble', 'Riven'],
        Jungle: ['Elise', 'Gragas', 'Zac'],
        Mid: ['Orianna', 'Taliyah', 'Syndra', 'Cassiopeia'],
        ADC: ['Kalista', 'Twitch', 'Varus', 'Xayah', 'Tristana', 'KogMaw'],
        Support: ['Thresh', 'Bard', 'Braum', 'Rakan'],
      },
      bench: {
        Banana: ['JarvanIV', 'Renekton'],
        Intruder: ['Elise', 'RekSai', 'Gragas'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Renekton', 'Rumble', 'JarvanIV', 'Kennen', 'Fiora'],
        Jungle: ['Gragas', 'Elise', 'Sejuani'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Cassiopeia'],
        ADC: ['Kalista', 'Twitch', 'Tristana', 'KogMaw', 'Xayah', 'Sivir'],
        Support: ['Thresh', 'Bard', 'Alistar', 'Rakan'],
      },
      bench: {
        Banana: ['Maokai', 'Renekton'],
        Intruder: ['Gragas', 'RekSai', 'Elise'],
      },
    },
  },

  S7_GT: {
    S7_SPRING_REG: {
      players: {
        Top: ['Rumble', 'Maokai', 'Kled', 'Fiora', 'Nautilus'],
        Jungle: ['Khazix', 'RekSai', 'Graves'],
        Mid: ['Ryze', 'Orianna', 'Syndra', 'Viktor'],
        ADC: ['Caitlyn', 'Jhin', 'Varus'],
        Support: ['Malzahar', 'TahmKench', 'Karma'],
      },
      bench: {
        WuShuang: ['RekSai', 'Elise', 'LeeSin'],
        PentaQ: ['Caitlyn', 'Ashe', 'Jhin'],
        Xubin: ['Varus', 'Ashe'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Rumble', 'Kled', 'Fiora', 'Shen', 'Gragas'],
        Jungle: ['Khazix', 'Graves', 'LeeSin'],
        Mid: ['Orianna', 'Syndra', 'Ryze', 'Taliyah'],
        ADC: ['Caitlyn', 'Ezreal', 'Varus'],
        Support: ['Malzahar', 'Karma', 'TahmKench'],
      },
      bench: {
        WuShuang: ['Elise', 'LeeSin', 'Gragas'],
        PentaQ: ['Caitlyn', 'Ashe', 'Ezreal'],
        Xubin: ['Ashe', 'Varus'],
      },
    },
  },

  S7_VG: {
    S7_SPRING_REG: {
      players: {
        Top: ['Shen', 'Rumble', 'Maokai', 'Nautilus'],
        Jungle: ['Elise', 'LeeSin', 'RekSai', 'Graves', 'Gragas'],
        Mid: ['Orianna', 'Azir', 'Ryze', 'Taliyah', 'Karma'],
        ADC: ['Ashe', 'Caitlyn', 'Jhin'],
        Support: ['Karma', 'Zyra', 'TahmKench'],
      },
      bench: {
        Crash: ['LeeSin', 'Khazix', 'Elise'],
        XuanXuanPi: ['Jhin', 'Ashe', 'Ezreal'],
        Caveman: ['TahmKench', 'Thresh', 'Braum'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Rumble', 'Gragas', 'Nautilus'],
        Jungle: ['Elise', 'LeeSin', 'Graves', 'Gragas', 'RekSai'],
        Mid: ['Orianna', 'Azir', 'Taliyah', 'Galio', 'Karma'],
        ADC: ['Ashe', 'Caitlyn', 'Ezreal'],
        Support: ['Karma', 'TahmKench', 'Zyra'],
      },
      bench: {
        Crash: ['LeeSin', 'Elise', 'Rengar'],
        XuanXuanPi: ['Ashe', 'Ezreal', 'Caitlyn'],
        Caveman: ['TahmKench', 'Thresh', 'Braum'],
      },
    },
  },
});

deepFreeze(STAGE_POOLS_S07_LPL_C);
