/**
 * S9（2019）LPL B 组世界书赛段精修英雄池
 * 覆盖预设：S9_TES, S9_TOP, S9_EDG, S9_EDG_SPRING, S9_JDG, S9_JDG_SPRING, S9_WE
 * 补丁基准：9.4（S9_SPRING_REG）/ 9.6（S9_SPRING_PO）/ 9.13（S9_SUMMER_REG）/ 9.16（S9_SUMMER_PO）
 * 规则：
 * - 英雄池上限：ovr >= 95 -> 7；其余 Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 * - 第 1 位为选手头号招牌；贴合 9.4 镀层塞拉斯/冰女/掘墓、9.6 滑板鞋/瑞兹、9.13 悠米/铁男/卡尔玛与 9.16 奇亚娜解禁演进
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

export const STAGE_POOLS_S09_LPL_B = deepFreeze({
  // ── Top Esports（夏·原 TOP·369/Xx/Knight/LokeN/Ben）──
  S9_TES: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Kennen', 'Vladimir', 'Jayce', 'Renekton'],
        Jungle: ['Gragas', 'JarvanIV', 'Sejuani', 'Olaf', 'RekSai'],
        Mid: ['Zoe', 'Sylas', 'Akali', 'Irelia', 'Jayce', 'Ekko', 'Corki'],
        ADC: ['Ezreal', 'Xayah', 'Kaisa', 'Sivir', 'Lucian'],
        Support: ['Nautilus', 'Lux', 'Yuumi', 'TahmKench', 'Rakan'],
      },
      bench: {
        Moyu: ['Aatrox', 'Ornn', 'Sion', 'Mordekaiser'],
        QiuQiu: ['TahmKench', 'Nautilus', 'Rakan'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Renekton', 'Kennen', 'Vladimir', 'Jax'],
        Jungle: ['Gragas', 'Sejuani', 'JarvanIV', 'Olaf', 'LeeSin'],
        Mid: ['Qiyana', 'Ekko', 'Sylas', 'Akali', 'Irelia', 'Zoe', 'Jayce'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Lucian', 'Caitlyn'],
        Support: ['Nautilus', 'Yuumi', 'Rakan', 'TahmKench', 'Thresh'],
      },
      bench: {
        Moyu: ['Aatrox', 'Ornn', 'Renekton', 'Mordekaiser'],
        QiuQiu: ['Nautilus', 'TahmKench', 'Braum'],
      },
    },
  },

  // ── Topsports Gaming（春·369/Xx/Knight/LokeN/Ben）──
  S9_TOP: {
    S9_SPRING_REG: {
      players: {
        Top: ['Vladimir', 'Renekton', 'Jayce', 'Urgot', 'Sion'],
        Jungle: ['Olaf', 'JarvanIV', 'Aatrox', 'Sejuani', 'RekSai'],
        Mid: ['Zoe', 'Leblanc', 'Akali', 'Sylas', 'Lissandra', 'Ryze'],
        ADC: ['Kaisa', 'Ezreal', 'Lucian', 'Kalista', 'Varus'],
        Support: ['Galio', 'TahmKench', 'Alistar', 'Thresh', 'Braum'],
      },
      bench: {
        Moyu: ['Sion', 'Urgot', 'Aatrox', 'Ornn'],
        QiuQiu: ['Ezreal', 'Varus', 'Sivir'],
        Cat: ['TahmKench', 'Braum', 'Alistar'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Jayce', 'Vladimir', 'Aatrox', 'Renekton', 'Jax'],
        Jungle: ['JarvanIV', 'Olaf', 'RekSai', 'LeeSin', 'Sejuani'],
        Mid: ['Zoe', 'Sylas', 'Leblanc', 'Akali', 'Irelia', 'Ryze'],
        ADC: ['Kalista', 'Kaisa', 'Ezreal', 'Lucian', 'Varus'],
        Support: ['TahmKench', 'Galio', 'Braum', 'Thresh', 'Alistar'],
      },
      bench: {
        Moyu: ['Aatrox', 'Ornn', 'Sion', 'Gangplank'],
        QiuQiu: ['Varus', 'Ezreal', 'Ashe'],
        Cat: ['TahmKench', 'Braum', 'Thresh'],
      },
    },
  },

  // ── EDward Gaming（夏·Jinoo/Jiejie/Scout/iBoy/Meiko）──
  S9_EDG: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Renekton', 'Aatrox', 'Vladimir', 'Irelia', 'Camille'],
        Jungle: ['JarvanIV', 'Olaf', 'LeeSin', 'Elise', 'RekSai'],
        Mid: ['Akali', 'Azir', 'Sylas', 'Irelia', 'Leblanc', 'Ryze'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Ezreal', 'Lucian', 'Caitlyn'],
        Support: ['Rakan', 'Yuumi', 'Lux', 'TahmKench', 'Nautilus', 'Braum'],
      },
      bench: {
        Ray: ['Aatrox', 'Vladimir', 'Jayce', 'Kennen'],
        Clearlove: ['Sejuani', 'JarvanIV', 'RekSai', 'Gragas'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Renekton', 'Aatrox', 'Irelia', 'Vladimir', 'Gangplank'],
        Jungle: ['JarvanIV', 'Gragas', 'LeeSin', 'Elise', 'Olaf'],
        Mid: ['Akali', 'Azir', 'Qiyana', 'Sylas', 'Irelia', 'Leblanc'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Lucian', 'Sivir', 'Caitlyn'],
        Support: ['Rakan', 'Yuumi', 'Nautilus', 'TahmKench', 'Braum', 'Thresh'],
      },
      bench: {
        Ray: ['Aatrox', 'Vladimir', 'Kennen', 'Renekton'],
        Clearlove: ['Sejuani', 'Gragas', 'JarvanIV', 'Olaf'],
      },
    },
  },

  // ── EDward Gaming（春·Ray/Clearlove/Scout/iBoy/Meiko）──
  S9_EDG_SPRING: {
    S9_SPRING_REG: {
      players: {
        Top: ['Urgot', 'Vladimir', 'Jayce', 'Akali'],
        Jungle: ['JarvanIV', 'RekSai', 'Skarner', 'XinZhao', 'Sejuani'],
        Mid: ['Lissandra', 'Zoe', 'Leblanc', 'Syndra', 'Irelia', 'Akali'],
        ADC: ['Ezreal', 'Xayah', 'Lucian', 'Sivir', 'Kaisa'],
        Support: ['TahmKench', 'Rakan', 'Galio', 'Braum', 'Thresh', 'Alistar'],
      },
      bench: {
        Haro: ['LeeSin', 'JarvanIV', 'RekSai', 'XinZhao'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Jayce', 'Vladimir', 'Akali', 'Kennen'],
        Jungle: ['JarvanIV', 'RekSai', 'Skarner', 'Gragas', 'Sejuani'],
        Mid: ['Lissandra', 'Sylas', 'Leblanc', 'Ryze', 'Zoe', 'Irelia'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Lucian', 'Sivir'],
        Support: ['TahmKench', 'Galio', 'Braum', 'Rakan', 'Nautilus', 'Thresh'],
      },
      bench: {
        Haro: ['LeeSin', 'JarvanIV', 'RekSai', 'Gragas'],
      },
    },
  },

  // ── JD Gaming（夏·Zoom/Flawless/Yagao/imp/LvMao）──
  S9_JDG: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Renekton', 'Gangplank', 'Mordekaiser', 'Vladimir', 'Camille'],
        Jungle: ['JarvanIV', 'Sejuani', 'Gragas', 'Karthus'],
        Mid: ['Zoe', 'Sylas', 'Azir', 'Leblanc', 'Jayce'],
        ADC: ['Kaisa', 'Sivir', 'Xayah', 'Lucian', 'Kalista'],
        Support: ['Bard', 'Nautilus', 'Yuumi', 'Leona', 'Rakan', 'TahmKench'],
      },
      bench: {
        Kanavi: ['LeeSin', 'Elise', 'Gragas', 'Taliyah', 'Sylas'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Renekton', 'Aatrox', 'Gangplank', 'Mordekaiser', 'Ornn', 'Camille'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'Olaf'],
        Mid: ['Zoe', 'Qiyana', 'Sylas', 'Azir', 'Leblanc'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Lucian', 'Ezreal'],
        Support: ['Bard', 'Nautilus', 'Thresh', 'Rakan', 'TahmKench', 'Yuumi'],
      },
      bench: {
        Kanavi: ['LeeSin', 'Qiyana', 'Elise', 'Gragas', 'Taliyah'],
      },
    },
  },

  // ── JD Gaming（春·Zoom/Flawless/Yagao/imp/LvMao）──
  S9_JDG_SPRING: {
    S9_SPRING_REG: {
      players: {
        Top: ['Yorick', 'Vladimir', 'Renekton', 'Aatrox', 'Urgot', 'Gangplank'],
        Jungle: ['JarvanIV', 'LeeSin', 'Gragas', 'Nocturne', 'RekSai'],
        Mid: ['Zoe', 'Lissandra', 'Leblanc', 'Ryze', 'Sylas', 'Azir'],
        ADC: ['Kaisa', 'Vayne', 'Kalista', 'Lucian', 'Ezreal', 'Varus'],
        Support: ['Bard', 'Rakan', 'Thresh', 'TahmKench', 'Galio', 'Braum'],
      },
      bench: {
        Bvoy: ['Ezreal', 'Kaisa', 'Varus'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Gangplank', 'Vladimir', 'Renekton', 'Aatrox', 'Ornn', 'Camille'],
        Jungle: ['JarvanIV', 'Gragas', 'LeeSin', 'RekSai', 'Olaf'],
        Mid: ['Zoe', 'Ryze', 'Leblanc', 'Sylas', 'Lissandra', 'Azir'],
        ADC: ['Kalista', 'Kaisa', 'Vayne', 'Varus', 'Lucian', 'Ezreal'],
        Support: ['Bard', 'TahmKench', 'Nautilus', 'Thresh', 'Rakan', 'Galio'],
      },
      bench: {
        Bvoy: ['Varus', 'Ezreal', 'Xayah'],
      },
    },
  },

  // ── Team WE（全 S9 四赛段·Poss/beishang/xiye/Mystic/Missing）──
  S9_WE: {
    S9_SPRING_REG: {
      players: {
        Top: ['Urgot', 'Sion', 'Renekton', 'Ryze'],
        Jungle: ['JarvanIV', 'LeeSin', 'Olaf', 'RekSai', 'Sejuani'],
        Mid: ['Lissandra', 'Leblanc', 'Corki', 'Irelia', 'Zoe', 'Galio'],
        ADC: ['Kaisa', 'Ezreal', 'Lucian', 'Ashe', 'Xayah', 'Varus'],
        Support: ['Braum', 'Alistar', 'TahmKench', 'Thresh', 'Galio'],
      },
      bench: {
        '957': ['Sion', 'Poppy', 'Ornn'],
        Magic: ['LeeSin', 'JarvanIV', 'RekSai'],
        Jiumeng: ['Kaisa', 'Ezreal', 'Varus'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Ryze', 'Sion', 'Renekton', 'Jayce'],
        Jungle: ['JarvanIV', 'RekSai', 'LeeSin', 'Olaf', 'Gragas'],
        Mid: ['Lissandra', 'Leblanc', 'Corki', 'Sylas', 'Ryze', 'Zoe'],
        ADC: ['Kaisa', 'Ezreal', 'Lucian', 'Xayah', 'Varus', 'Ashe'],
        Support: ['TahmKench', 'Braum', 'Alistar', 'Thresh', 'Nautilus'],
      },
      bench: {
        '957': ['Sion', 'Ornn', 'Gnar'],
        Magic: ['RekSai', 'JarvanIV', 'LeeSin'],
        Jiumeng: ['Kaisa', 'Xayah', 'Varus'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Renekton', 'Aatrox', 'Ryze', 'Sion'],
        Jungle: ['JarvanIV', 'Olaf', 'Sejuani', 'LeeSin', 'RekSai'],
        Mid: ['Corki', 'Leblanc', 'Sylas', 'Irelia', 'Azir', 'Zoe'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'Sivir', 'Lucian', 'Ashe'],
        Support: ['TahmKench', 'Nautilus', 'Braum', 'Thresh', 'Rakan'],
      },
      bench: {
        '957': ['Ornn', 'Poppy', 'Gnar'],
        Magic: ['Sejuani', 'JarvanIV', 'RekSai'],
        Jiumeng: ['Kaisa', 'Xayah', 'Ezreal'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Renekton', 'Gangplank', 'Ryze'],
        Jungle: ['JarvanIV', 'LeeSin', 'Olaf', 'Sejuani', 'Gragas'],
        Mid: ['Corki', 'Leblanc', 'Azir', 'Sylas', 'Irelia', 'Zoe'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Lucian', 'Caitlyn', 'Ashe'],
        Support: ['Nautilus', 'Rakan', 'TahmKench', 'Thresh', 'Braum'],
      },
      bench: {
        '957': ['Ornn', 'Gnar', 'Sion'],
        Magic: ['Sejuani', 'JarvanIV', 'LeeSin'],
        Jiumeng: ['Kaisa', 'Xayah', 'Ezreal'],
      },
    },
  },
});
