/**
 * S9（2019）LPL E 组世界书赛段精修英雄池
 * 覆盖预设：S9_LGD, S9_LGD_SPRING, S9_VG, S9_VG_SPRING, S9_V5, S9_V5_SPRING
 * 补丁基准：9.4（S9_SPRING_REG）/ 9.6（S9_SPRING_PO）/ 9.13（S9_SUMMER_REG）/ 9.16（S9_SUMMER_PO）
 * 规则：
 * - 英雄池上限：ovr >= 95 -> 7；其余 Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 * - 第 1 位为选手头号招牌；按 9.4→9.6 与 9.13→9.16 版本演进（9.3 削弱青钢影打野、9.4 约里克/厄加特/赛恩、9.6 瑞兹/塞拉斯/凯南与卡莉丝塔/韦鲁斯、9.13 悠米/拉克丝/卡尔玛/轮子妈、9.16 奇亚娜解禁与泰坦/洛/剑魔/鳄鱼）
 * - 严格防穿越：9.4/9.6 无 Yuumi/Qiyana/Senna/Aphelios；9.13 禁用 Qiyana 且无 Senna/Aphelios；9.16 无 Senna/Aphelios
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

export const STAGE_POOLS_S09_LPL_E = deepFreeze({
  // ── LGD Gaming（夏·Garvey/BadeMan/Yuuki/Kramer/PyL）──
  S9_LGD: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Irelia', 'Akali', 'Aatrox'],
        Jungle: ['XinZhao', 'JarvanIV', 'Olaf'],
        Mid: ['Azir', 'Karma', 'Sylas', 'Akali'],
        ADC: ['Sivir', 'Ezreal', 'Kaisa', 'Xayah', 'Lucian'],
        Support: ['TahmKench', 'Yuumi', 'Lux', 'Braum'],
      },
      bench: {
        Lies: ['Aatrox', 'Renekton', 'Sion'],
        Eimy: ['Sejuani', 'JarvanIV', 'Trundle'],
        Ian: ['Zoe', 'Sylas', 'Corki'],
        RD: ['Rakan', 'Nautilus', 'Alistar'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Irelia', 'Aatrox', 'Akali'],
        Jungle: ['XinZhao', 'Gragas', 'JarvanIV'],
        Mid: ['Azir', 'Akali', 'Corki', 'Sylas'],
        ADC: ['Sivir', 'Xayah', 'Kaisa', 'Ezreal', 'Lucian'],
        Support: ['TahmKench', 'Yuumi', 'Nautilus', 'Rakan'],
      },
      bench: {
        Lies: ['Aatrox', 'Renekton', 'Kennen'],
        Eimy: ['Sejuani', 'Gragas', 'JarvanIV'],
        Ian: ['Zoe', 'Corki', 'Sylas'],
        RD: ['Rakan', 'Nautilus', 'Thresh'],
      },
    },
  },

  // ── LGD Gaming（春·Lies/Condi/Yuuki/Kramer/PyL）──
  S9_LGD_SPRING: {
    S9_SPRING_REG: {
      players: {
        Top: ['Yorick', 'Sion', 'Urgot'],
        Jungle: ['LeeSin', 'RekSai', 'XinZhao', 'JarvanIV'],
        Mid: ['Lissandra', 'Zoe', 'Leblanc', 'Akali'],
        ADC: ['Kaisa', 'Ezreal', 'Lucian', 'Varus', 'Sivir'],
        Support: ['TahmKench', 'Galio', 'Braum', 'Alistar', 'Thresh'],
      },
      bench: {
        Eimy: ['Sejuani', 'JarvanIV', 'Gragas'],
        Ian: ['Zoe', 'Lissandra', 'Sylas'],
        RD: ['Rakan', 'Alistar', 'Thresh'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Yorick', 'Kennen', 'Sion'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Gragas'],
        Mid: ['Lissandra', 'Zoe', 'Sylas', 'Leblanc'],
        ADC: ['Kaisa', 'Varus', 'Kalista', 'Lucian', 'Ezreal'],
        Support: ['TahmKench', 'Galio', 'Braum', 'Taric', 'Nautilus'],
      },
      bench: {
        Eimy: ['Sejuani', 'Gragas', 'JarvanIV'],
        Ian: ['Zoe', 'Ryze', 'Sylas'],
        RD: ['Rakan', 'Nautilus', 'Thresh'],
      },
    },
  },

  // ── Vici Gaming（夏·Chelizi/Aix/Jay/Puff/Southwind）──
  S9_VG: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Kennen', 'Neeko', 'Renekton'],
        Jungle: ['XinZhao', 'Sejuani', 'Sylas', 'Gragas'],
        Mid: ['Zoe', 'Taliyah', 'Ryze', 'Corki'],
        ADC: ['Xayah', 'Ezreal', 'Lucian', 'Kaisa'],
        Support: ['TahmKench', 'Yuumi', 'Rakan', 'Braum'],
      },
      bench: {
        Cube: ['Aatrox', 'Renekton', 'Kennen'],
        Youdang: ['LeeSin', 'Olaf', 'JarvanIV'],
        Corn: ['Corki', 'Ryze', 'Lissandra'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Kennen', 'Renekton', 'Rumble'],
        Jungle: ['XinZhao', 'Sejuani', 'Gragas', 'Sylas'],
        Mid: ['Zoe', 'Taliyah', 'Corki', 'Azir'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Lucian'],
        Support: ['TahmKench', 'Yuumi', 'Rakan', 'Nautilus'],
      },
      bench: {
        Cube: ['Aatrox', 'Renekton', 'Vladimir'],
        Youdang: ['LeeSin', 'JarvanIV', 'Gragas'],
        Corn: ['Corki', 'Ryze', 'Malzahar'],
      },
    },
  },

  // ── Vici Gaming（春·Zdz/Aix/Jay/Puff/Southwind）──
  S9_VG_SPRING: {
    S9_SPRING_REG: {
      players: {
        Top: ['Gangplank', 'Kennen', 'Irelia'],
        Jungle: ['JarvanIV', 'LeeSin', 'Olaf', 'Nocturne'],
        Mid: ['Lissandra', 'Zoe', 'Syndra'],
        ADC: ['Ezreal', 'Vayne', 'Kalista', 'Neeko'],
        Support: ['Braum', 'Galio', 'TahmKench', 'Alistar'],
      },
      bench: {
        Chelizi: ['Aatrox', 'Sion', 'Sylas'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Gangplank', 'Kennen', 'Ryze'],
        Jungle: ['JarvanIV', 'LeeSin', 'RekSai', 'Olaf'],
        Mid: ['Lissandra', 'Ryze', 'Zoe'],
        ADC: ['Ezreal', 'Kalista', 'Vayne', 'Varus'],
        Support: ['Braum', 'Galio', 'TahmKench', 'Taric'],
      },
      bench: {
        Chelizi: ['Aatrox', 'Sylas', 'Kennen'],
      },
    },
  },

  // ── Victory Five（夏·Mole/Ben4/Windy/Y4/Max）──
  S9_V5: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Sylas', 'Camille', 'Ryze', 'Aatrox', 'Neeko'],
        Jungle: ['Olaf', 'JarvanIV', 'LeeSin', 'Gragas'],
        Mid: ['Yasuo', 'Ryze', 'Vladimir', 'Aatrox'],
        ADC: ['Xayah', 'Sivir', 'Kaisa', 'Lucian'],
        Support: ['Nautilus', 'TahmKench', 'Yuumi', 'Lux'],
      },
      bench: {
        Aliez: ['Aatrox', 'Renekton', 'Sylas'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Sylas', 'Camille', 'Aatrox', 'Renekton', 'Akali'],
        Jungle: ['Olaf', 'Gragas', 'Sejuani', 'LeeSin'],
        Mid: ['Yasuo', 'Aatrox', 'Ryze', 'Qiyana'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Lucian'],
        Support: ['Nautilus', 'Yuumi', 'Rakan', 'TahmKench'],
      },
      bench: {
        Aliez: ['Aatrox', 'Renekton', 'Kennen'],
      },
    },
  },

  // ── Victory Five（春·Jinoo/Ben4/Corn/Y4/Ley）──
  S9_V5_SPRING: {
    S9_SPRING_REG: {
      players: {
        Top: ['Riven', 'Jayce', 'Vladimir', 'Kennen', 'Sylas'],
        Jungle: ['JarvanIV', 'Gragas', 'Aatrox', 'RekSai'],
        Mid: ['Lissandra', 'Galio', 'Syndra', 'Urgot'],
        ADC: ['Lucian', 'Ezreal', 'Kaisa', 'Ashe'],
        Support: ['Alistar', 'TahmKench', 'Galio'],
      },
      bench: {
        Pepper: ['LeeSin', 'Olaf', 'JarvanIV'],
        Road: ['Alistar', 'TahmKench', 'Braum', 'Thresh'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Riven', 'Jayce', 'Kennen', 'Sylas', 'Vladimir'],
        Jungle: ['JarvanIV', 'RekSai', 'Gragas', 'LeeSin'],
        Mid: ['Lissandra', 'Zoe', 'Syndra', 'Ryze'],
        ADC: ['Lucian', 'Varus', 'Kaisa', 'Ezreal'],
        Support: ['Alistar', 'TahmKench', 'Morgana'],
      },
      bench: {
        Pepper: ['LeeSin', 'RekSai', 'JarvanIV'],
        Road: ['Alistar', 'TahmKench', 'Braum', 'Nautilus'],
      },
    },
  },
});
