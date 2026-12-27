/**
 * S8（2018）LPL D 组世界书赛段精修英雄池
 * 覆盖预设：S8_OMG_SUMMER, S8_SS_SPRING, S8_SS_SUMMER,
 *          S8_LGD_SPRING, S8_LGD_SUMMER, S8_VG_SPRING, S8_VG_SUMMER
 * 补丁基准：8.4（S8_SPRING_REG）/ 8.6（S8_SPRING_PO）/ 8.13（S8_SUMMER_REG）/ 8.16（S8_SUMMER_PO）
 * 规则：
 * - 英雄池上限：ovr >= 95 -> 7；其余 Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 * - 第 1 位为选手头号招牌；按 8.4→8.6→8.13→8.16 版本演进（8.6 卡莎解禁、8.11 下路法核与野核漏斗、8.13 重做剑魔与派克、8.15 重做阿卡丽与 8.16 暴击 AD 回暖）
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

export const STAGE_POOLS_S08_LPL_D = deepFreeze({
  // ── Oh My God（夏·Xiyang/jiekou/Icon/Chelly/Five）──
  S8_OMG_SUMMER: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Ornn', 'Gangplank', 'Malphite', 'DrMundo'],
        Jungle: ['Trundle', 'XinZhao', 'Camille', 'Taliyah'],
        Mid: ['Ryze', 'Zoe', 'Yasuo', 'Leblanc', 'Fiora'],
        ADC: ['Kaisa', 'Swain', 'Xayah'],
        Support: ['Alistar', 'Rakan', 'Pyke', 'Fiddlesticks'],
      },
      bench: {
        Casual: ['Camille', 'Gangplank', 'Ornn'],
        Mountain: ['Trundle', 'Sejuani', 'Nocturne', 'Gragas'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Ornn', 'Urgot', 'Sion', 'Gangplank'],
        Jungle: ['Trundle', 'Gragas', 'Camille', 'XinZhao'],
        Mid: ['Ryze', 'Akali', 'Irelia', 'Zoe', 'Leblanc'],
        ADC: ['Kaisa', 'Xayah', 'Varus'],
        Support: ['Alistar', 'Rakan', 'TahmKench', 'Pyke'],
      },
      bench: {
        Casual: ['Camille', 'Ornn', 'Urgot'],
        Mountain: ['Gragas', 'Sejuani', 'Trundle', 'Olaf'],
      },
    },
  },

  // ── Snake Esports（春·Flandre/SofM/Guoguo/kRYST4L/Hudie）──
  S8_SS_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Kled', 'Gangplank', 'Ornn', 'Vladimir', 'Jayce'],
        Jungle: ['RekSai', 'LeeSin', 'Sejuani', 'JarvanIV', 'Zac'],
        Mid: ['Ryze', 'Azir', 'Orianna', 'Cassiopeia'],
        ADC: ['Draven', 'Varus', 'Ezreal', 'Vayne'],
        Support: ['Braum', 'TahmKench', 'Alistar', 'Rakan'],
      },
      bench: {},
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Kled', 'Ornn', 'Gangplank', 'Vladimir', 'Rumble'],
        Jungle: ['RekSai', 'LeeSin', 'Sejuani', 'Olaf', 'Trundle'],
        Mid: ['Ryze', 'Azir', 'Swain', 'Cassiopeia'],
        ADC: ['Draven', 'Kaisa', 'Varus', 'Ezreal'],
        Support: ['TahmKench', 'Braum', 'Rakan', 'Morgana'],
      },
      bench: {},
    },
  },

  // ── Snake Esports（夏·Flandre/SofM/Guoguo/Light/Maestro）──
  S8_SS_SUMMER: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Kled', 'Aatrox', 'Ornn', 'Ryze', 'Gangplank'],
        Jungle: ['LeeSin', 'Graves', 'Taliyah', 'Camille', 'Kindred', 'Trundle'],
        Mid: ['Orianna', 'Galio', 'Ryze', 'Vladimir'],
        ADC: ['Kaisa', 'Swain', 'Varus', 'Ashe'],
        Support: ['TahmKench', 'Morgana', 'Alistar'],
      },
      bench: {
        kRYST4L: ['Draven', 'Kaisa', 'Varus', 'Ezreal'],
        Hudie: ['Rakan', 'Alistar', 'TahmKench', 'Pyke'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Kled', 'Aatrox', 'Urgot', 'Ornn', 'Jayce'],
        Jungle: ['LeeSin', 'Gragas', 'Kindred', 'Camille', 'Trundle', 'Sejuani'],
        Mid: ['Ryze', 'Galio', 'Orianna', 'Syndra'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Ashe'],
        Support: ['TahmKench', 'Braum', 'Alistar'],
      },
      bench: {
        kRYST4L: ['Draven', 'Kaisa', 'Varus', 'Vayne'],
        Hudie: ['Braum', 'TahmKench', 'Alistar', 'Rakan'],
      },
    },
  },

  // ── LGD Gaming（春·Jinoo/Eimy/Yuuki/imp/PyL）──
  S8_LGD_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Riven', 'Fiora', 'Jayce', 'Gangplank', 'Camille'],
        Jungle: ['JarvanIV', 'Sejuani', 'Zac'],
        Mid: ['Ryze', 'Zoe', 'Azir'],
        ADC: ['Varus', 'Ezreal', 'Caitlyn', 'Kalista', 'Twitch'],
        Support: ['Braum', 'TahmKench', 'Rakan', 'Thresh'],
      },
      bench: {
        FDY: ['Ezreal', 'Varus', 'Caitlyn'],
        '1ntruder': ['JarvanIV', 'Sejuani', 'Khazix'],
        Nanzhu: ['Ryze', 'Azir', 'Galio'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Riven', 'Fiora', 'Rumble', 'Gangplank', 'Camille'],
        Jungle: ['Sejuani', 'Zac', 'Trundle'],
        Mid: ['Ryze', 'Azir', 'Cassiopeia'],
        ADC: ['Kaisa', 'Varus', 'Caitlyn', 'Xayah', 'Twitch'],
        Support: ['Braum', 'TahmKench', 'Rakan', 'Morgana'],
      },
      bench: {
        FDY: ['Kaisa', 'Varus', 'Caitlyn'],
        '1ntruder': ['Sejuani', 'Khazix', 'Gragas'],
        Nanzhu: ['Ryze', 'Azir', 'Orianna'],
      },
    },
  },

  // ── LGD Gaming（夏·Jinoo/Eimy/Yuuki/Y4/PyL）──
  S8_LGD_SUMMER: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Riven', 'Aatrox', 'Fiora', 'Jayce', 'Kennen'],
        Jungle: ['Nocturne', 'Trundle', 'Gragas'],
        Mid: ['Yasuo', 'Zoe', 'Irelia', 'Talon'],
        ADC: ['Swain', 'Varus', 'MissFortune'],
        Support: ['TahmKench', 'Alistar', 'Morgana', 'Fiddlesticks'],
      },
      bench: {
        FDY: ['Kaisa', 'Ezreal', 'Varus'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Riven', 'Aatrox', 'Fiora', 'Kennen', 'Ornn'],
        Jungle: ['Gragas', 'Nocturne', 'Trundle'],
        Mid: ['Irelia', 'Zoe', 'Akali', 'Yasuo'],
        ADC: ['Varus', 'Kaisa', 'Xayah'],
        Support: ['TahmKench', 'Alistar', 'Braum', 'Morgana'],
      },
      bench: {
        FDY: ['Kaisa', 'Varus', 'Ezreal'],
      },
    },
  },

  // ── Vici Gaming（春·New/Swift/Easyhoon/Snow/Caveman）──
  S8_VG_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gangplank', 'Camille', 'Ornn'],
        Jungle: ['Sejuani', 'Nidalee', 'JarvanIV', 'Khazix', 'LeeSin'],
        Mid: ['Azir', 'Orianna', 'Ryze', 'Malzahar', 'Cassiopeia'],
        ADC: ['Xayah', 'Caitlyn', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Rakan', 'Bard'],
      },
      bench: {
        Loong: ['Ornn', 'Sion', 'Gnar'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Gangplank', 'Camille'],
        Jungle: ['Sejuani', 'Nidalee', 'Olaf', 'Khazix', 'Trundle'],
        Mid: ['Azir', 'Orianna', 'Ryze', 'Cassiopeia', 'Swain'],
        ADC: ['Kaisa', 'Xayah', 'Caitlyn'],
        Support: ['Braum', 'TahmKench', 'Rakan', 'Alistar'],
      },
      bench: {
        Loong: ['Ornn', 'Sion', 'Maokai'],
      },
    },
  },

  // ── Vici Gaming（夏·Aodi/Youdang/FireRain/Martin/Xintai）──
  S8_VG_SUMMER: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Darius', 'Ornn'],
        Jungle: ['Taliyah', 'XinZhao', 'Gragas'],
        Mid: ['Irelia', 'Galio', 'Talon'],
        ADC: ['Ezreal', 'Varus', 'Ashe'],
        Support: ['Rakan', 'TahmKench', 'Morgana'],
      },
      bench: {
        New: ['Gangplank', 'Camille', 'Ornn'],
        Easyhoon: ['Azir', 'Orianna', 'Galio', 'Ryze', 'Malzahar'],
        Snow: ['Xayah', 'Caitlyn', 'Kaisa'],
        Caveman: ['Alistar', 'Rakan', 'Braum', 'Bard'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Ornn', 'Urgot'],
        Jungle: ['Gragas', 'XinZhao', 'Taliyah'],
        Mid: ['Irelia', 'Galio', 'Akali'],
        ADC: ['Ezreal', 'Varus', 'Kaisa'],
        Support: ['TahmKench', 'Braum', 'Rakan'],
      },
      bench: {
        New: ['Gangplank', 'Camille', 'Ornn'],
        Easyhoon: ['Azir', 'Ryze', 'Galio', 'Malzahar', 'Orianna'],
        Snow: ['Xayah', 'Kaisa', 'Jhin'],
        Caveman: ['Alistar', 'Braum', 'Rakan', 'TahmKench'],
      },
    },
  },
});
