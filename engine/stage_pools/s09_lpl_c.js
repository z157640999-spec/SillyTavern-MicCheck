/**
 * S9（2019）LPL C 组世界书赛段精修英雄池
 * 覆盖预设：S9_BLG, S9_BLG_SPRING, S9_SN, S9_SN_SPRING, S9_LNG, S9_SS
 * 补丁基准：9.4（S9_SPRING_REG）/ 9.6（S9_SPRING_PO）/ 9.13（S9_SUMMER_REG）/ 9.16（S9_SUMMER_PO）
 * 英雄池上限：ovr >= 95 -> 7；其余 Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 * 防穿越：9.4/9.6 无 Yuumi/Qiyana/Senna/Aphelios；9.13 禁用 Qiyana 且无 Senna/Aphelios；
 *         9.16 无 Senna/Aphelios。
 * 关键版本演进：9.3 塞拉斯解禁（砍青钢影野区眩晕/阿卡丽防塔隐身）；9.6 杰斯/瑞兹/凯南上路与卡莉斯塔/韦鲁斯崛起；
 *              9.13 悠米/铁男登场且卡尔玛三路摇摆；9.16 奇亚娜全面解禁，上路重装（剑魔/船长/鳄鱼）与霞/卡莎双核主导。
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

export const STAGE_POOLS_S09_LPL_C = deepFreeze({
  // ── Bilibili Gaming（夏·ADD/Meteor/Kuro/Jinjiao/XinMo）──
  S9_BLG: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Gangplank', 'Aatrox', 'Gnar', 'Ryze', 'Karma'],
        Jungle: ['RekSai', 'Gragas', 'LeeSin', 'Elise', 'JarvanIV', 'Sejuani'],
        Mid: ['Azir', 'Corki', 'Karma', 'Rumble', 'Sylas', 'Neeko'],
        ADC: ['Xayah', 'Sivir', 'Ezreal', 'Varus', 'Kaisa'],
        Support: ['Nautilus', 'TahmKench', 'Yuumi', 'Lux', 'Rakan'],
      },
      bench: {
        Mni: ['Nautilus', 'TahmKench', 'Braum'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Gangplank', 'Aatrox', 'Gnar', 'Renekton', 'Mordekaiser'],
        Jungle: ['RekSai', 'Gragas', 'LeeSin', 'Elise', 'Qiyana', 'JarvanIV'],
        Mid: ['Azir', 'Corki', 'Karma', 'Rumble', 'Sylas', 'Zoe'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Ezreal', 'Lucian'],
        Support: ['Nautilus', 'Rakan', 'Yuumi', 'TahmKench', 'Braum'],
      },
      bench: {
        Mni: ['Nautilus', 'TahmKench', 'Braum'],
      },
    },
  },

  // ── Bilibili Gaming（春·ADD/Meteor/Kuro/Jinjiao/Mni）──
  S9_BLG_SPRING: {
    S9_SPRING_REG: {
      players: {
        Top: ['Sion', 'Urgot', 'Gangplank', 'Poppy'],
        Jungle: ['JarvanIV', 'RekSai', 'Olaf', 'LeeSin', 'Nocturne'],
        Mid: ['Lissandra', 'Zoe', 'Leblanc', 'Sylas', 'Akali'],
        ADC: ['Ezreal', 'Lucian', 'Kalista', 'Sivir', 'Kaisa'],
        Support: ['TahmKench', 'Braum', 'Alistar'],
      },
      bench: {
        Kine: ['Braum', 'TahmKench', 'Alistar'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Gangplank', 'Sion', 'Kennen', 'Ryze'],
        Jungle: ['JarvanIV', 'RekSai', 'LeeSin', 'Gragas', 'Elise'],
        Mid: ['Lissandra', 'Zoe', 'Ryze', 'Leblanc', 'Sylas'],
        ADC: ['Kalista', 'Ezreal', 'Lucian', 'Varus', 'Kaisa'],
        Support: ['Galio', 'TahmKench', 'Braum'],
      },
      bench: {
        Kine: ['Braum', 'TahmKench', 'Thresh'],
      },
    },
  },

  // ── Suning（夏·Angel/WeiWei/Maple/Smlz/SwordArt）──
  S9_SN: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Akali', 'TwistedFate', 'Zoe', 'Karma'],
        Jungle: ['Gragas', 'JarvanIV', 'RekSai', 'XinZhao'],
        Mid: ['Sylas', 'Neeko', 'Azir', 'Corki', 'Karma'],
        ADC: ['Sivir', 'Xayah', 'Kaisa', 'Lucian', 'Ezreal'],
        Support: ['TahmKench', 'Nautilus', 'Lux', 'Yuumi', 'Rakan', 'Alistar'],
      },
      bench: {
        Biubiu: ['Aatrox', 'Mordekaiser', 'Renekton'],
        H4cker: ['JarvanIV', 'Sejuani', 'LeeSin', 'RekSai'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Akali', 'TwistedFate', 'Renekton', 'Sylas'],
        Jungle: ['Gragas', 'JarvanIV', 'Sejuani', 'Sylas'],
        Mid: ['Azir', 'Corki', 'Sylas', 'Qiyana', 'Akali'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Lucian', 'Ezreal'],
        Support: ['Nautilus', 'TahmKench', 'Yuumi', 'Rakan', 'Braum', 'Thresh'],
      },
      bench: {
        Biubiu: ['Aatrox', 'Gangplank', 'Renekton'],
        H4cker: ['Sejuani', 'JarvanIV', 'Elise', 'LeeSin'],
      },
    },
  },

  // ── Suning（春·XiaoAL/H4cker/Maple/Smlz/SwordArt）──
  S9_SN_SPRING: {
    S9_SPRING_REG: {
      players: {
        Top: ['Urgot', 'Yorick', 'Renekton', 'Gangplank'],
        Jungle: ['Olaf', 'JarvanIV', 'LeeSin', 'RekSai', 'XinZhao'],
        Mid: ['Lissandra', 'Galio', 'Zoe', 'Syndra', 'Sylas'],
        ADC: ['Ezreal', 'Lucian', 'Kaisa', 'Viktor', 'Kalista', 'Sivir'],
        Support: ['TahmKench', 'Thresh', 'Alistar', 'Braum', 'Galio', 'Rakan'],
      },
      bench: {
        Angel: ['Akali', 'Sylas', 'Corki', 'Irelia'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Gangplank', 'Jayce', 'Kennen', 'Sion'],
        Jungle: ['JarvanIV', 'Olaf', 'RekSai', 'LeeSin', 'Gragas'],
        Mid: ['Lissandra', 'Zoe', 'Ryze', 'Sylas', 'Syndra'],
        ADC: ['Ezreal', 'Lucian', 'Kaisa', 'Kalista', 'Varus', 'Xayah'],
        Support: ['TahmKench', 'Galio', 'Braum', 'Thresh', 'Alistar', 'Taric'],
      },
      bench: {
        Angel: ['Sylas', 'Akali', 'Corki', 'Zoe'],
      },
    },
  },

  // ── LNG Esports（夏·Flandre/SofM/fenfen/Asura/Duan）──
  S9_LNG: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Kennen', 'Aatrox', 'Akali', 'Karma', 'Camille', 'Vladimir'],
        Jungle: ['LeeSin', 'RekSai', 'Gragas', 'Elise', 'JarvanIV', 'Sejuani'],
        Mid: ['Lissandra', 'Renekton', 'Tristana', 'Karma'],
        ADC: ['Kaisa', 'Sivir', 'Xayah', 'Ezreal'],
        Support: ['Lux', 'Alistar', 'Braum', 'Nautilus', 'Galio'],
      },
      bench: {
        Plex: ['Akali', 'Sylas', 'Azir', 'Corki'],
        Maestro: ['TahmKench', 'Braum', 'Alistar'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Akali', 'Kennen', 'Renekton', 'Gangplank', 'Camille'],
        Jungle: ['LeeSin', 'RekSai', 'Gragas', 'Elise', 'JarvanIV', 'Qiyana'],
        Mid: ['Lissandra', 'Renekton', 'Tristana', 'Corki'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Lucian'],
        Support: ['Nautilus', 'Rakan', 'Braum', 'Alistar', 'TahmKench'],
      },
      bench: {
        Plex: ['Akali', 'Corki', 'Azir', 'Qiyana'],
        Maestro: ['TahmKench', 'Braum', 'Thresh'],
      },
    },
  },

  // ── Snake Esports（春·Flandre/SofM/fenfen/Asura/Maestro）──
  S9_SS: {
    S9_SPRING_REG: {
      players: {
        Top: ['Urgot', 'Vladimir', 'Aatrox', 'Akali', 'Kennen'],
        Jungle: ['LeeSin', 'JarvanIV', 'RekSai', 'Khazix', 'Olaf', 'Gragas'],
        Mid: ['Zoe', 'Leblanc', 'Sylas', 'Lissandra'],
        ADC: ['Kaisa', 'Ezreal', 'Lucian', 'Vayne'],
        Support: ['Braum', 'TahmKench', 'Alistar'],
      },
      bench: {},
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Vladimir', 'Kennen', 'Jayce', 'Ryze', 'Akali'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Gragas', 'Elise', 'Olaf'],
        Mid: ['Zoe', 'Sylas', 'Leblanc', 'Ryze'],
        ADC: ['Kaisa', 'Ezreal', 'Lucian', 'Varus'],
        Support: ['TahmKench', 'Braum', 'Galio'],
      },
      bench: {},
    },
  },
});
