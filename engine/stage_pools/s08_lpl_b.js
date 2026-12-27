/**
 * S8（2018）LPL B 组世界书赛段精修英雄池
 * 覆盖预设：S8_RW_SPRING, S8_RW_SUMMER, S8_JDG, S8_BLG_SPRING,
 *          S8_BLG_SUMMER, S8_WE_SPRING, S8_WE_SUMMER
 * 补丁基准：8.4（S8_SPRING_REG）/ 8.6（S8_SPRING_PO）/ 8.13（S8_SUMMER_REG）/ 8.16（S8_SUMMER_PO）
 * 规则：
 * - 英雄池上限：ovr >= 95 -> 7；其余 Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 * - 第 1 位为选手头号绝活，跨春→夏体现 8.5 卡莎、8.11 派克与下路变奏、8.13 剑魔重做与中单克烈/男刀/刀妹、8.15 厄加特/阿卡丽崛起
 * - 严格防穿越：8.4 无 Kaisa/Pyke/Neeko；8.6 无 Pyke/Neeko；全 S8 无 Neeko 及 S9+ 英雄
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

export const STAGE_POOLS_S08_LPL_B = deepFreeze({
  S8_RW_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Ornn', 'Chogath', 'Sion', 'Poppy'],
        Jungle: ['LeeSin', 'Sejuani', 'JarvanIV', 'Khazix', 'Olaf'],
        Mid: ['Karma', 'Ryze', 'Galio', 'Cassiopeia', 'Sion', 'Viktor'],
        ADC: ['KogMaw', 'Varus', 'Caitlyn', 'Xayah', 'Ezreal', 'Kalista'],
        Support: ['Rakan', 'TahmKench', 'Braum', 'Alistar'],
      },
      bench: {},
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Chogath', 'Gangplank'],
        Jungle: ['LeeSin', 'Olaf', 'Sejuani', 'Camille', 'Khazix'],
        Mid: ['Karma', 'Ryze', 'Galio', 'Lulu', 'Cassiopeia', 'Sion'],
        ADC: ['Kaisa', 'KogMaw', 'Xayah', 'Varus', 'Caitlyn', 'Jhin'],
        Support: ['TahmKench', 'Braum', 'Rakan', 'Alistar'],
      },
      bench: {},
    },
  },

  S8_RW_SUMMER: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Chogath', 'Ornn', 'Sion', 'Singed'],
        Jungle: ['Camille', 'Taliyah', 'Kindred', 'Nocturne', 'Trundle'],
        Mid: ['Kled', 'Ryze', 'Lulu', 'Galio', 'Karma', 'Viktor'],
        ADC: ['Kaisa', 'Lucian', 'Varus', 'Ezreal', 'MissFortune', 'Xayah'],
        Support: ['Rakan', 'Alistar', 'TahmKench', 'Pyke', 'Shen'],
      },
      bench: {
        Holder: ['Camille', 'Gangplank', 'Gnar'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Chogath', 'Poppy'],
        Jungle: ['Camille', 'Kindred', 'Sejuani', 'LeeSin', 'Taliyah'],
        Mid: ['Kled', 'Ryze', 'Galio', 'Lissandra', 'Lulu', 'Viktor'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'KogMaw', 'Lucian', 'Jhin'],
        Support: ['Rakan', 'Alistar', 'Braum', 'TahmKench', 'Pyke'],
      },
      bench: {
        Holder: ['Ornn', 'Camille', 'Gangplank'],
      },
    },
  },

  S8_JDG: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gangplank', 'Ornn', 'Sion', 'Gnar', 'Swain'],
        Jungle: ['LeeSin', 'Camille', 'RekSai', 'Khazix', 'Zac', 'JarvanIV'],
        Mid: ['Zoe', 'Azir', 'Ryze', 'Galio', 'Orianna'],
        ADC: ['Varus', 'Xayah', 'Ezreal', 'KogMaw', 'Caitlyn'],
        Support: ['Bard', 'Thresh', 'TahmKench', 'Braum', 'Rakan'],
      },
      bench: {
        RD: ['Varus', 'Ezreal', 'Xayah'],
        Xiaohan: ['Sejuani', 'JarvanIV', 'Zac'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Gangplank', 'Sion', 'Swain', 'Gnar'],
        Jungle: ['LeeSin', 'Gragas', 'Camille', 'RekSai', 'Khazix', 'Zac'],
        Mid: ['Azir', 'Ryze', 'Zoe', 'Galio', 'Orianna'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Ezreal', 'KogMaw'],
        Support: ['Bard', 'TahmKench', 'Braum', 'Rakan', 'Thresh'],
      },
      bench: {
        RD: ['Xayah', 'Varus', 'Caitlyn'],
        Xiaohan: ['Sejuani', 'Gragas', 'Camille'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Ornn', 'Gnar', 'Sion'],
        Jungle: ['LeeSin', 'Camille', 'Taliyah', 'Kindred', 'Gragas', 'RekSai'],
        Mid: ['Zoe', 'Leblanc', 'Galio', 'Ryze', 'Azir'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'Varus', 'Lucian'],
        Support: ['Bard', 'Rakan', 'TahmKench', 'Pyke', 'Thresh'],
      },
      bench: {
        RD: ['Kaisa', 'Ezreal', 'Xayah'],
        Xiaohan: ['Camille', 'Sejuani', 'Trundle'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Urgot', 'Ornn', 'Gangplank', 'Sion'],
        Jungle: ['LeeSin', 'Camille', 'Gragas', 'Kindred', 'Taliyah', 'RekSai'],
        Mid: ['Zoe', 'Leblanc', 'Ryze', 'Galio', 'Azir'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Ezreal', 'Jhin'],
        Support: ['Bard', 'Braum', 'TahmKench', 'Rakan', 'Pyke'],
      },
      bench: {
        RD: ['Kaisa', 'Varus', 'Xayah'],
        Xiaohan: ['Gragas', 'Sejuani', 'Camille'],
      },
    },
  },

  S8_BLG_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Ornn', 'Sion', 'Gangplank', 'Darius', 'Poppy'],
        Jungle: ['Skarner', 'Sejuani', 'Khazix', 'JarvanIV'],
        Mid: ['Azir', 'Ryze', 'Zoe', 'Taliyah'],
        ADC: ['Xayah', 'Varus', 'Caitlyn', 'Tristana'],
        Support: ['Braum', 'Rakan', 'Shen', 'Janna'],
      },
      bench: {
        Sks: ['Sejuani', 'JarvanIV', 'Skarner'],
        M1anhua: ['Sejuani', 'Zac', 'Skarner'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Gangplank', 'Darius', 'Vladimir'],
        Jungle: ['Skarner', 'Sejuani', 'Olaf', 'RekSai'],
        Mid: ['Azir', 'Ryze', 'Taliyah', 'Swain'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Caitlyn'],
        Support: ['Braum', 'Rakan', 'TahmKench', 'Janna'],
      },
      bench: {
        Sks: ['Sejuani', 'Trundle', 'Gragas'],
        M1anhua: ['Sejuani', 'Zac', 'Gragas'],
      },
    },
  },

  S8_BLG_SUMMER: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Darius', 'Ornn', 'Gangplank', 'Poppy'],
        Jungle: ['Camille', 'Nocturne', 'Sejuani', 'Trundle'],
        Mid: ['Irelia', 'Yasuo', 'Zoe', 'Talon'],
        ADC: ['Kaisa', 'Swain', 'Varus', 'Xayah'],
        Support: ['Alistar', 'Rakan', 'Pyke', 'Morgana'],
      },
      bench: {
        Sks: ['Trundle', 'Sejuani', 'Camille'],
        M1anhua: ['Sejuani', 'Trundle', 'Nocturne'],
        Athena: ['Zoe', 'Orianna', 'Azir', 'Ryze'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Gangplank', 'Poppy'],
        Jungle: ['Sejuani', 'Camille', 'Nocturne', 'RekSai'],
        Mid: ['Irelia', 'Zoe', 'Ryze', 'Akali'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Ezreal'],
        Support: ['Alistar', 'Braum', 'Rakan', 'Pyke'],
      },
      bench: {
        Sks: ['Gragas', 'Sejuani', 'Trundle'],
        M1anhua: ['Gragas', 'Sejuani', 'Olaf'],
        Athena: ['Ryze', 'Zoe', 'Orianna', 'Azir'],
      },
    },
  },

  S8_WE_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gnar', 'Sion', 'Gangplank', 'Ornn', 'Vladimir'],
        Jungle: ['JarvanIV', 'Zac', 'Sejuani', 'Khazix'],
        Mid: ['Taliyah', 'Galio', 'Kassadin', 'Lucian', 'Zoe', 'Ryze'],
        ADC: ['Xayah', 'Caitlyn', 'Varus', 'Ezreal', 'Kalista', 'KogMaw'],
        Support: ['Braum', 'TahmKench', 'Taric', 'Thresh', 'Alistar'],
      },
      bench: {
        Magic: ['Sejuani', 'JarvanIV', 'Zac'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Sion', 'Ornn', 'Gangplank', 'Gnar', 'Vladimir'],
        Jungle: ['Sejuani', 'Zac', 'Olaf', 'Khazix'],
        Mid: ['Taliyah', 'Galio', 'Kassadin', 'Zoe', 'Lucian', 'Cassiopeia'],
        ADC: ['Xayah', 'Kaisa', 'Caitlyn', 'Varus', 'Ezreal', 'KogMaw'],
        Support: ['TahmKench', 'Braum', 'Rakan', 'Thresh', 'Taric'],
      },
      bench: {
        Magic: ['Sejuani', 'Zac', 'Gragas'],
      },
    },
  },

  S8_WE_SUMMER: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Ornn', 'Chogath', 'Kled', 'Aatrox'],
        Jungle: ['Kindred', 'XinZhao', 'Trundle'],
        Mid: ['Zoe', 'Galio', 'Lucian', 'Kassadin', 'Taliyah', 'Leblanc'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'Lucian', 'Varus', 'Ashe'],
        Support: ['Rakan', 'Morgana', 'Shen', 'Pyke'],
      },
      bench: {
        Condi: ['Sejuani', 'Trundle', 'Camille', 'LeeSin'],
        imp: ['Kaisa', 'Lucian', 'Ezreal', 'Varus'],
        Ben: ['Rakan', 'TahmKench', 'Braum', 'Alistar'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Ornn', 'Chogath', 'Gnar', 'Urgot', 'Aatrox'],
        Jungle: ['Olaf', 'Kindred', 'XinZhao'],
        Mid: ['Zoe', 'Galio', 'Lissandra', 'Kassadin', 'Taliyah', 'Lucian'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Ezreal', 'Ashe', 'Tristana'],
        Support: ['Rakan', 'TahmKench', 'Morgana', 'Shen'],
      },
      bench: {
        Condi: ['Gragas', 'Sejuani', 'LeeSin', 'JarvanIV'],
        imp: ['Kaisa', 'Varus', 'Ezreal', 'Xayah'],
        Ben: ['TahmKench', 'Braum', 'Rakan', 'Thresh'],
      },
    },
  },
});
