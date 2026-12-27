/**
 * S8（2018）LPL C 组世界书赛段精修英雄池
 * 覆盖预设：S8_FPX_SPRING, S8_FPX_SUMMER, S8_SNG_SPRING, S8_SNG_SUMMER, S8_TOP_SPRING, S8_TOP_SUMMER, S8_OMG_SPRING
 * 补丁基准：8.4（S8_SPRING_REG）/ 8.6（S8_SPRING_PO）/ 8.13（S8_SUMMER_REG）/ 8.16（S8_SUMMER_PO）
 * 英雄池上限：ovr >= 95 -> 7；其余 Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 * 防穿越：8.4 无 Kaisa/Pyke/Neeko；8.6 无 Pyke/Neeko；8.13/8.16 无 Neeko；全 S8 无 S9+ 英雄。
 * 关键版本演进：8.4/8.6 刀妹/剑魔/阿卡丽仍为重做前形态；8.6 引入卡莎；8.8 妖姬回调；
 *              8.13 进入重做刀妹/剑魔、派克及法核下路（乌鸦/吸血鬼/卡莎）版本；
 *              8.16 重做阿卡丽与厄加特登顶，下路回归射手（卡莎/韦鲁斯/霞）。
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

export const STAGE_POOLS_S08_LPL_C = deepFreeze({
  S8_FPX_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gangplank', 'Vladimir', 'Fiora', 'Ornn', 'Gnar'],
        Jungle: ['Sejuani', 'JarvanIV', 'Khazix'],
        Mid: ['Ryze', 'Azir', 'Cassiopeia', 'Swain', 'Galio'],
        ADC: ['Tristana', 'Caitlyn', 'KogMaw', 'Ezreal', 'Varus'],
        Support: ['Alistar', 'Rakan', 'Braum', 'TahmKench', 'Thresh'],
      },
      bench: {
        Xinyi: ['Sejuani', 'JarvanIV', 'Gragas'],
        Bing: ['Azir', 'Ryze', 'Taliyah'],
        Disappear: ['Braum', 'TahmKench'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Gangplank', 'Vladimir', 'Fiora', 'Sion'],
        Jungle: ['Sejuani', 'Olaf', 'Khazix'],
        Mid: ['Swain', 'Ryze', 'Azir', 'Cassiopeia', 'Karma'],
        ADC: ['Kaisa', 'Caitlyn', 'Varus', 'KogMaw', 'Ezreal'],
        Support: ['Rakan', 'TahmKench', 'Braum', 'Alistar', 'Morgana'],
      },
      bench: {
        Xinyi: ['Trundle', 'Sejuani', 'Gragas'],
        Bing: ['Ryze', 'Azir', 'Taliyah'],
        Disappear: ['TahmKench', 'Braum'],
      },
    },
  },

  S8_FPX_SUMMER: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Ornn', 'Kled', 'Urgot'],
        Jungle: ['Kindred', 'Nocturne', 'Trundle', 'Sejuani'],
        Mid: ['Zoe', 'Irelia', 'Galio', 'Orianna'],
        ADC: ['Kaisa', 'Swain', 'Lucian', 'Ezreal', 'Xayah'],
        Support: ['Rakan', 'Alistar', 'Pyke', 'TahmKench', 'Shen'],
      },
      bench: {
        Xinyi: ['Trundle', 'Sejuani', 'Gragas'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Gangplank', 'Aatrox', 'Urgot', 'Ornn', 'Fiora'],
        Jungle: ['Kindred', 'Trundle', 'Nocturne', 'Sejuani'],
        Mid: ['Zoe', 'Irelia', 'Galio', 'Ryze'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Ezreal', 'Tristana'],
        Support: ['Alistar', 'Rakan', 'Braum', 'TahmKench', 'Pyke'],
      },
      bench: {
        Xinyi: ['Gragas', 'Trundle', 'Sejuani'],
      },
    },
  },

  S8_SNG_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Sion', 'Ornn', 'Gangplank', 'Camille'],
        Jungle: ['Sejuani', 'JarvanIV', 'Zac', 'Olaf', 'Khazix'],
        Mid: ['Ekko', 'Zoe', 'Ryze', 'Galio', 'Azir', 'Leblanc'],
        ADC: ['Ezreal', 'Varus', 'Kalista', 'Xayah'],
        Support: ['TahmKench', 'Braum', 'Rakan', 'Alistar'],
      },
      bench: {
        fenfen: ['Galio', 'Ryze', 'Taliyah'],
        Tian: ['Sejuani', 'Camille', 'LeeSin'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Gangplank', 'Camille'],
        Jungle: ['Olaf', 'Sejuani', 'Trundle', 'Zac', 'Khazix'],
        Mid: ['Zoe', 'Ekko', 'Ryze', 'Azir', 'Galio', 'Lissandra'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Ezreal'],
        Support: ['TahmKench', 'Braum', 'Rakan', 'Alistar'],
      },
      bench: {
        fenfen: ['Ryze', 'Galio', 'Taliyah'],
        Tian: ['Sejuani', 'Gragas', 'Camille'],
      },
    },
  },

  S8_SNG_SUMMER: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Ornn', 'Camille'],
        Jungle: ['Nocturne', 'Trundle', 'Camille', 'Graves', 'Taliyah'],
        Mid: ['Zoe', 'Yasuo', 'Ryze', 'Lissandra'],
        ADC: ['Swain', 'Kaisa', 'Vladimir', 'Ahri'],
        Support: ['Rakan', 'Shen', 'Alistar', 'TahmKench'],
      },
      bench: {
        fenfen: ['Galio', 'Zoe', 'Orianna'],
        Tian: ['Taliyah', 'Camille', 'Sejuani'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Ornn', 'Urgot', 'Aatrox', 'Sion'],
        Jungle: ['Camille', 'Gragas', 'Olaf', 'Trundle', 'Nocturne'],
        Mid: ['Ryze', 'Zoe', 'Lissandra', 'Akali'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Ezreal'],
        Support: ['Alistar', 'Rakan', 'TahmKench', 'Shen'],
      },
      bench: {
        fenfen: ['Galio', 'Ryze', 'Orianna'],
        Tian: ['Gragas', 'Camille', 'LeeSin'],
      },
    },
  },

  S8_TOP_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Ornn', 'Sion', 'Gnar'],
        Jungle: ['JarvanIV', 'Sejuani', 'Zac'],
        Mid: ['Galio', 'Ryze', 'Taliyah', 'Orianna'],
        ADC: ['Varus', 'Xayah', 'Ezreal', 'Caitlyn'],
        Support: ['TahmKench', 'Alistar', 'Braum'],
      },
      bench: {
        MaRin: ['Rumble', 'Gnar', 'Gangplank', 'Ornn'],
        Cat: ['Alistar', 'TahmKench', 'Braum', 'Thresh'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Shen'],
        Jungle: ['Sejuani', 'Zac', 'Khazix'],
        Mid: ['Ryze', 'Galio', 'Taliyah', 'Orianna'],
        ADC: ['Kaisa', 'Varus', 'Caitlyn', 'Xayah'],
        Support: ['TahmKench', 'Braum', 'Alistar'],
      },
      bench: {
        MaRin: ['Rumble', 'Gnar', 'Gangplank', 'Ornn'],
        Cat: ['TahmKench', 'Braum', 'Alistar', 'Thresh'],
      },
    },
  },

  S8_TOP_SUMMER: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Kled', 'Kennen', 'Gangplank', 'Gnar'],
        Jungle: ['Camille', 'Taliyah', 'Graves', 'Gragas'],
        Mid: ['Irelia', 'Yasuo', 'Talon', 'Orianna'],
        ADC: ['Swain', 'Lucian', 'Kaisa', 'Varus'],
        Support: ['Alistar', 'Pyke', 'TahmKench', 'Rakan'],
      },
      bench: {
        Lies: ['Ornn', 'Gnar', 'Sion'],
        Karin: ['Sejuani', 'Trundle', 'JarvanIV'],
        Fage: ['Alistar', 'TahmKench', 'Braum'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Gangplank', 'Kennen', 'Urgot', 'Aatrox'],
        Jungle: ['Gragas', 'Camille', 'Olaf', 'Trundle'],
        Mid: ['Irelia', 'Akali', 'Orianna', 'Ryze'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Ezreal'],
        Support: ['Alistar', 'TahmKench', 'Braum', 'Pyke'],
      },
      bench: {
        Lies: ['Ornn', 'Sion', 'Chogath'],
        Karin: ['Sejuani', 'Trundle', 'XinZhao'],
        Fage: ['Alistar', 'TahmKench', 'Braum'],
      },
    },
  },

  S8_OMG_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Ornn', 'Gnar', 'Gangplank', 'Shen'],
        Jungle: ['Sejuani', 'Olaf', 'Trundle'],
        Mid: ['Ryze', 'Zoe', 'Azir', 'Galio', 'Vladimir'],
        ADC: ['Varus', 'Ezreal', 'Kalista'],
        Support: ['Braum', 'Alistar', 'Rakan', 'Shen'],
      },
      bench: {
        Casual: ['Camille', 'Gangplank', 'Ornn'],
        Fireloli: ['Sejuani', 'JarvanIV', 'Camille'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Gangplank', 'Shen'],
        Jungle: ['Olaf', 'Trundle', 'Sejuani'],
        Mid: ['Ryze', 'Azir', 'Zoe', 'Swain', 'Vladimir'],
        ADC: ['Kaisa', 'Varus', 'Ezreal'],
        Support: ['Braum', 'Rakan', 'Alistar', 'Shen'],
      },
      bench: {
        Casual: ['Ornn', 'Gangplank', 'Camille'],
        Fireloli: ['Sejuani', 'Trundle', 'Camille'],
      },
    },
  },
});
