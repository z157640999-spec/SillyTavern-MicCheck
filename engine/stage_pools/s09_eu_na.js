/**
 * S9（2019）EU + NA 六大豪门世界书预设赛段精修英雄池。
 * 涵盖 6 支预设：S9_G2（全部 6 赛段）、S9_FNC（5）、S9_SPY（5）、S9_TL（全部 6 赛段）、S9_C9（5）、S9_CG（3）。
 * 严格遵循：
 * - OVR -> 英雄池上限：ovr >= 95 ? 7 : Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 * - 零重复、全部通过 buildStageChampionPool(champions, stage) === 'AVAILABLE'
 * - 严格防穿越：9.4/9.6/9.8 无 Yuumi/Qiyana/Senna/Aphelios；9.13 禁用 Qiyana 且无 Senna/Aphelios；
 *   9.16/9.19 无 Senna/Aphelios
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

export const STAGE_POOLS_S09_EU_NA = deepFreeze({
  // ── LEC: G2 Esports（S9 MSI 冠军 · 欧洲艺术队，全部 6 赛段）──
  S9_G2: {
    S9_SPRING_REG: {
      players: {
        Top: ['Jayce', 'Aatrox', 'Ryze', 'Camille', 'Vladimir', 'Ornn'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Elise', 'Gragas', 'Olaf'],
        Mid: ['Sylas', 'Leblanc', 'Akali', 'Ryze', 'Syndra', 'Orianna', 'Zoe'],
        ADC: ['Lucian', 'Ezreal', 'Kaisa', 'Xayah', 'Sivir', 'Yasuo', 'Zoe'],
        Support: ['Rakan', 'TahmKench', 'Braum', 'Thresh', 'Nautilus', 'Gragas'],
      },
      bench: {
        Promisq: ['TahmKench', 'Braum', 'Alistar'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Jayce', 'Ryze', 'Camille', 'Aatrox', 'Vladimir', 'Ornn'],
        Jungle: ['RekSai', 'JarvanIV', 'Elise', 'Gragas', 'LeeSin', 'Olaf'],
        Mid: ['Sylas', 'Ryze', 'Akali', 'Leblanc', 'Syndra', 'Orianna', 'Zoe'],
        ADC: ['Xayah', 'Kaisa', 'Yasuo', 'Sona', 'Ezreal', 'Sivir', 'Zoe'],
        Support: ['TahmKench', 'Rakan', 'Braum', 'Nautilus', 'Thresh', 'Pyke'],
      },
      bench: {
        Promisq: ['TahmKench', 'Braum', 'Alistar'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Pyke', 'Ryze', 'Aatrox', 'Jayce', 'Camille', 'Vladimir'],
        Jungle: ['RekSai', 'JarvanIV', 'Elise', 'LeeSin', 'Olaf', 'Gragas'],
        Mid: ['Pyke', 'Sylas', 'Akali', 'Ryze', 'Leblanc', 'Syndra', 'Orianna'],
        ADC: ['Xayah', 'Kaisa', 'Yasuo', 'Syndra', 'Ezreal', 'Sivir', 'Zoe'],
        Support: ['Rakan', 'Nautilus', 'Braum', 'TahmKench', 'Pyke', 'Thresh'],
      },
      bench: {
        Promisq: ['TahmKench', 'Braum', 'Alistar'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Pyke', 'Aatrox', 'Camille', 'Ryze', 'Vladimir', 'Ornn'],
        Jungle: ['Elise', 'Olaf', 'JarvanIV', 'Gragas', 'RekSai', 'LeeSin'],
        Mid: ['Pyke', 'Sylas', 'Akali', 'Ryze', 'Leblanc', 'Syndra', 'Orianna'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Ezreal', 'Yasuo', 'Syndra', 'Zoe'],
        Support: ['Rakan', 'Gragas', 'Nautilus', 'TahmKench', 'Pyke', 'Braum'],
      },
      bench: {
        Promisq: ['TahmKench', 'Nautilus', 'Braum'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Pyke', 'Aatrox', 'Camille', 'Ryze', 'Ornn', 'Vladimir'],
        Jungle: ['Gragas', 'Elise', 'Qiyana', 'JarvanIV', 'Olaf', 'LeeSin'],
        Mid: ['Pyke', 'Akali', 'Ryze', 'Sylas', 'Leblanc', 'Syndra', 'Orianna'],
        ADC: ['Xayah', 'Kaisa', 'Syndra', 'Yasuo', 'Ezreal', 'Sivir', 'Zoe'],
        Support: ['Rakan', 'Gragas', 'Nautilus', 'Thresh', 'TahmKench', 'Pyke'],
      },
      bench: {
        Promisq: ['TahmKench', 'Nautilus', 'Braum'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Pyke', 'Camille', 'Aatrox', 'Ryze', 'Ornn', 'Vladimir'],
        Jungle: ['Gragas', 'Elise', 'LeeSin', 'RekSai', 'Qiyana', 'Olaf'],
        Mid: ['Pyke', 'Ryze', 'Akali', 'Sylas', 'Leblanc', 'Syndra', 'Orianna'],
        ADC: ['Xayah', 'Kaisa', 'Syndra', 'Yasuo', 'Ezreal', 'Sivir', 'Zoe'],
        Support: ['Rakan', 'Gragas', 'Nautilus', 'Thresh', 'TahmKench', 'Pyke'],
      },
      bench: {
        Promisq: ['Rakan', 'TahmKench', 'Braum'],
      },
    },
  },

  // ── LEC: Fnatic（5 赛段；夏/世界赛盖伦+悠米黑科技）──
  S9_FNC: {
    S9_SPRING_REG: {
      players: {
        Top: ['Rengar', 'Aatrox', 'Swain', 'Gangplank', 'Ornn', 'Sion'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Elise', 'Gragas', 'Olaf'],
        Mid: ['TwistedFate', 'Ryze', 'Orianna', 'Corki', 'Akali', 'Lissandra'],
        ADC: ['Xayah', 'Sivir', 'Tristana', 'Kaisa', 'Ezreal', 'Vayne'],
        Support: ['Pyke', 'Rakan', 'Braum', 'Thresh', 'Nautilus', 'Alistar'],
      },
      bench: {
        Dan: ['JarvanIV', 'Sejuani', 'Elise'],
        MagiFelix: ['Ryze', 'Corki', 'Orianna'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Rengar', 'Swain', 'Gangplank', 'Aatrox', 'Ornn', 'Vladimir'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Elise', 'Gragas', 'Hecarim'],
        Mid: ['TwistedFate', 'Ryze', 'Orianna', 'Corki', 'Akali', 'Sylas'],
        ADC: ['Xayah', 'Sivir', 'Tristana', 'Kaisa', 'Ezreal', 'Lucian'],
        Support: ['Pyke', 'Rakan', 'Braum', 'Thresh', 'Nautilus', 'Morgana'],
      },
      bench: {
        Dan: ['JarvanIV', 'Elise', 'Gragas'],
        MagiFelix: ['Ryze', 'Orianna', 'Syndra'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Rengar', 'Aatrox', 'Gangplank', 'Swain', 'Ornn', 'Renekton'],
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'RekSai', 'JarvanIV', 'Sejuani'],
        Mid: ['TwistedFate', 'Veigar', 'Corki', 'Ryze', 'Akali', 'Orianna'],
        ADC: ['Xayah', 'Garen', 'Kaisa', 'Sivir', 'Tristana', 'Ezreal'],
        Support: ['Pyke', 'Yuumi', 'Rakan', 'Nautilus', 'Thresh', 'Braum'],
      },
      bench: {
        Dan: ['Sejuani', 'JarvanIV', 'Gragas'],
        MagiFelix: ['Corki', 'Azir', 'Orianna'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Rengar', 'Aatrox', 'Gangplank', 'Renekton', 'Swain', 'Ornn'],
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'JarvanIV', 'RekSai', 'Sejuani'],
        Mid: ['TwistedFate', 'Veigar', 'Corki', 'Akali', 'Ryze', 'Orianna'],
        ADC: ['Garen', 'Xayah', 'Kaisa', 'Sivir', 'Tristana', 'Ezreal'],
        Support: ['Pyke', 'Yuumi', 'Rakan', 'Nautilus', 'Thresh', 'Braum'],
      },
      bench: {
        Dan: ['Sejuani', 'Gragas', 'JarvanIV'],
        MagiFelix: ['Corki', 'Ryze', 'Syndra'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Rengar', 'Gangplank', 'Aatrox', 'Swain', 'Ornn', 'Renekton'],
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'RekSai', 'JarvanIV', 'Olaf'],
        Mid: ['TwistedFate', 'Veigar', 'Orianna', 'Ryze', 'Corki', 'Akali'],
        ADC: ['Garen', 'Xayah', 'Kaisa', 'Sivir', 'Tristana', 'Ezreal'],
        Support: ['Pyke', 'Yuumi', 'Rakan', 'Nautilus', 'Thresh', 'Braum'],
      },
      bench: {
        Dan: ['Gragas', 'Elise', 'JarvanIV'],
        MagiFelix: ['Ryze', 'Orianna', 'Syndra'],
      },
    },
  },

  // ── LEC: Splyce（5 赛段）──
  S9_SPY: {
    S9_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Gangplank', 'Gnar', 'Kennen', 'Sion'],
        Jungle: ['Gragas', 'RekSai', 'Karthus', 'Olaf', 'JarvanIV', 'Sejuani'],
        Mid: ['Azir', 'Corki', 'Ryze', 'Akali', 'Sylas', 'Lissandra'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Ezreal', 'Vayne', 'Lucian'],
        Support: ['Nautilus', 'Leona', 'Rakan', 'TahmKench', 'Braum'],
      },
      bench: {
        Orome: ['Aatrox', 'Ornn', 'Gnar'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Poppy', 'Gangplank', 'Kennen', 'Gnar', 'Chogath'],
        Jungle: ['Gragas', 'RekSai', 'Skarner', 'Karthus', 'JarvanIV', 'Elise'],
        Mid: ['Azir', 'Ryze', 'Corki', 'Sylas', 'Akali', 'Zoe'],
        ADC: ['Xayah', 'Kaisa', 'Tristana', 'Vayne', 'Sivir', 'Varus'],
        Support: ['Nautilus', 'TahmKench', 'Braum', 'Leona', 'Rakan'],
      },
      bench: {
        Orome: ['Gangplank', 'Gnar', 'Ornn'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Gangplank', 'Poppy', 'Kennen', 'Gnar', 'Aatrox'],
        Jungle: ['Gragas', 'Sejuani', 'Skarner', 'RekSai', 'JarvanIV', 'Olaf'],
        Mid: ['Azir', 'Corki', 'Akali', 'Sylas', 'Ryze', 'TwistedFate'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Tristana', 'Ezreal', 'Caitlyn'],
        Support: ['Nautilus', 'Rakan', 'TahmKench', 'Leona', 'Braum'],
      },
      bench: {
        Orome: ['Aatrox', 'Gangplank', 'Gnar'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Gangplank', 'Poppy', 'Gnar', 'Kennen', 'Mordekaiser'],
        Jungle: ['Gragas', 'Sejuani', 'Skarner', 'RekSai', 'JarvanIV', 'Elise'],
        Mid: ['Azir', 'Corki', 'Akali', 'Ryze', 'Qiyana', 'Sylas'],
        ADC: ['Xayah', 'Kaisa', 'Tristana', 'Sivir', 'Ezreal', 'Caitlyn'],
        Support: ['Nautilus', 'Rakan', 'Leona', 'TahmKench', 'Thresh'],
      },
      bench: {
        Orome: ['Aatrox', 'Gangplank', 'Ornn'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Gangplank', 'Poppy', 'Ornn', 'Gnar', 'Kennen'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Olaf', 'JarvanIV', 'Karthus'],
        Mid: ['Azir', 'Ryze', 'Akali', 'Orianna', 'Qiyana', 'Corki'],
        ADC: ['Xayah', 'Kaisa', 'Tristana', 'Sivir', 'Ezreal', 'Vayne'],
        Support: ['Nautilus', 'Rakan', 'Leona', 'Thresh', 'TahmKench'],
      },
      bench: {
        Orome: ['Ornn', 'Gangplank', 'Aatrox'],
      },
    },
  },

  // ── LCS: Team Liquid（S9 春夏冠 · MSI 亚军，全部 6 赛段）──
  S9_TL: {
    S9_SPRING_REG: {
      players: {
        Top: ['Neeko', 'Aatrox', 'Sion', 'Gangplank', 'Kennen', 'Vladimir'],
        Jungle: ['Skarner', 'JarvanIV', 'RekSai', 'Sejuani', 'Olaf', 'Gragas'],
        Mid: ['Sylas', 'Lissandra', 'Orianna', 'Leblanc', 'Zilean', 'Azir'],
        ADC: ['Kaisa', 'Xayah', 'Lucian', 'Ezreal', 'Varus', 'Sivir', 'Kalista'],
        Support: ['TahmKench', 'Rakan', 'Braum', 'Galio', 'Alistar', 'Thresh', 'Morgana'],
      },
      bench: {
        Jenkins: ['Aatrox', 'Kennen', 'Ornn'],
        Insanity: ['Orianna', 'Zoe', 'Syndra'],
        Matt: ['Thresh', 'Braum', 'Alistar'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Neeko', 'Kennen', 'Gangplank', 'Vladimir', 'Sion', 'Ornn'],
        Jungle: ['Skarner', 'JarvanIV', 'RekSai', 'Gragas', 'Olaf', 'Sejuani'],
        Mid: ['Sylas', 'Orianna', 'Leblanc', 'Lissandra', 'Azir', 'Zoe'],
        ADC: ['Kaisa', 'Xayah', 'Sona', 'Varus', 'Lucian', 'Ezreal', 'Kalista'],
        Support: ['TahmKench', 'Taric', 'Galio', 'Braum', 'Rakan', 'Alistar', 'Thresh'],
      },
      bench: {
        Jenkins: ['Kennen', 'Ornn', 'Gangplank'],
        Insanity: ['Orianna', 'Zoe', 'Ryze'],
        Matt: ['Braum', 'Thresh', 'Alistar'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Neeko', 'Aatrox', 'Kennen', 'Gangplank', 'Sylas', 'Ornn'],
        Jungle: ['Skarner', 'JarvanIV', 'RekSai', 'Olaf', 'Gragas', 'Sejuani'],
        Mid: ['Sylas', 'Leblanc', 'Orianna', 'Azir', 'Lissandra', 'Akali'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Sona', 'Lucian', 'Ezreal', 'Sivir'],
        Support: ['TahmKench', 'Galio', 'Rakan', 'Braum', 'Taric', 'Nautilus', 'Alistar'],
      },
      bench: {
        Jenkins: ['Aatrox', 'Kennen', 'Ornn'],
        Insanity: ['Orianna', 'Zoe', 'Ryze'],
        Matt: ['Braum', 'Rakan', 'Alistar'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Neeko', 'Aatrox', 'Mordekaiser', 'Kennen', 'Gangplank', 'Renekton'],
        Jungle: ['Skarner', 'Sejuani', 'Olaf', 'JarvanIV', 'Trundle', 'RekSai'],
        Mid: ['Azir', 'Corki', 'Sylas', 'Orianna', 'Leblanc', 'Akali'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Ezreal', 'Varus', 'Sona', 'Caitlyn'],
        Support: ['TahmKench', 'Rakan', 'Braum', 'Nautilus', 'Taric', 'Yuumi', 'Lux'],
      },
      bench: {
        Jenkins: ['Aatrox', 'Renekton', 'Kennen'],
        Insanity: ['Orianna', 'Zoe', 'Azir'],
        Matt: ['Rakan', 'Braum', 'Thresh'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Renekton', 'Mordekaiser', 'Kennen', 'Neeko'],
        Jungle: ['Skarner', 'Sejuani', 'Gragas', 'JarvanIV', 'Olaf', 'RekSai'],
        Mid: ['Azir', 'Corki', 'Sylas', 'Akali', 'Orianna', 'Leblanc'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Ezreal', 'Varus', 'Lucian', 'Caitlyn'],
        Support: ['TahmKench', 'Rakan', 'Braum', 'Nautilus', 'Yuumi', 'Thresh', 'Alistar'],
      },
      bench: {
        Jenkins: ['Aatrox', 'Renekton', 'Kennen'],
        Insanity: ['Orianna', 'Zoe', 'Syndra'],
        Matt: ['Thresh', 'Rakan', 'Braum'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Renekton', 'Mordekaiser', 'Ornn', 'Kennen'],
        Jungle: ['Skarner', 'Gragas', 'Olaf', 'RekSai', 'JarvanIV', 'LeeSin'],
        Mid: ['Orianna', 'Leblanc', 'Syndra', 'Azir', 'Akali', 'Ryze'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Sivir', 'Varus', 'Lucian', 'Caitlyn'],
        Support: ['TahmKench', 'Rakan', 'Nautilus', 'Braum', 'Thresh', 'Leona', 'Yuumi'],
      },
      bench: {
        Jenkins: ['Renekton', 'Ornn', 'Aatrox'],
        Insanity: ['Orianna', 'Syndra', 'Ryze'],
        Matt: ['Thresh', 'Rakan', 'Braum'],
      },
    },
  },

  // ── LCS: Cloud9（5 赛段）──
  S9_C9: {
    S9_SPRING_REG: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Camille', 'Gnar', 'Kennen', 'Sion'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Sejuani', 'Gragas', 'Nocturne'],
        Mid: ['Sylas', 'Irelia', 'Zoe', 'Yasuo', 'Lissandra', 'Akali'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Ezreal', 'Lucian'],
        Support: ['Rakan', 'TahmKench', 'Alistar', 'Braum', 'Galio'],
      },
      bench: {
        Blaber: ['Kindred', 'Elise', 'LeeSin', 'XinZhao', 'Gragas'],
        Goldenglue: ['Malzahar', 'Zoe', 'Orianna', 'Syndra'],
        Deftly: ['Ezreal', 'Varus', 'Xayah', 'Kaisa'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Gangplank', 'Kennen', 'Hecarim', 'Aatrox', 'Gnar', 'Camille'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Gragas', 'Sejuani', 'Hecarim'],
        Mid: ['Sylas', 'Zoe', 'Irelia', 'Akali', 'Yasuo', 'Corki'],
        ADC: ['Sona', 'Xayah', 'Kaisa', 'Sivir', 'Ezreal'],
        Support: ['Taric', 'TahmKench', 'Rakan', 'Alistar', 'Braum'],
      },
      bench: {
        Blaber: ['Kindred', 'Elise', 'LeeSin', 'Gragas', 'Hecarim'],
        Goldenglue: ['Malzahar', 'Zoe', 'Orianna', 'Syndra'],
        Deftly: ['Ezreal', 'Varus', 'Kaisa', 'Xayah'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Kennen', 'Camille', 'Gnar', 'Kled'],
        Jungle: ['Sejuani', 'Gragas', 'LeeSin', 'JarvanIV', 'Olaf', 'RekSai'],
        Mid: ['Irelia', 'Sylas', 'Yasuo', 'Zoe', 'Corki', 'TwistedFate'],
        ADC: ['Sona', 'Sivir', 'Xayah', 'Kaisa', 'Ezreal'],
        Support: ['Rakan', 'TahmKench', 'Taric', 'Nautilus', 'Yuumi'],
      },
      bench: {
        Blaber: ['Kindred', 'Elise', 'Gragas', 'LeeSin', 'Olaf'],
        Goldenglue: ['Malzahar', 'Orianna', 'Zoe', 'Syndra'],
        Deftly: ['Ezreal', 'Xayah', 'Kaisa', 'Heimerdinger'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Kled', 'Camille', 'Kennen', 'Renekton'],
        Jungle: ['Gragas', 'Sejuani', 'LeeSin', 'JarvanIV', 'Olaf', 'Sylas'],
        Mid: ['Qiyana', 'Irelia', 'Sylas', 'Akali', 'Zoe', 'Corki'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Ezreal', 'Sona'],
        Support: ['Rakan', 'TahmKench', 'Nautilus', 'Alistar', 'Yuumi'],
      },
      bench: {
        Blaber: ['Kindred', 'Gragas', 'Qiyana', 'Elise', 'LeeSin'],
        Goldenglue: ['Malzahar', 'Orianna', 'Syndra', 'Zoe'],
        Deftly: ['Ezreal', 'Xayah', 'Kaisa', 'Heimerdinger'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Gangplank', 'Fiora', 'Camille', 'Kled', 'Gnar', 'Ornn'],
        Jungle: ['LeeSin', 'Gragas', 'Elise', 'RekSai', 'Olaf', 'JarvanIV'],
        Mid: ['Qiyana', 'Yasuo', 'Irelia', 'Zoe', 'Akali', 'Ryze'],
        ADC: ['Xayah', 'Kaisa', 'Heimerdinger', 'Sivir', 'Ezreal'],
        Support: ['Rakan', 'TahmKench', 'Nautilus', 'Alistar', 'Thresh'],
      },
      bench: {
        Blaber: ['Gragas', 'Qiyana', 'Kindred', 'LeeSin', 'Elise'],
        Goldenglue: ['Malzahar', 'Orianna', 'Syndra', 'Zoe'],
        Deftly: ['Heimerdinger', 'Ezreal', 'Xayah', 'Kaisa'],
      },
    },
  },

  // ── LCS: Clutch Gaming（夏季 Cody Sun 阵容，3 赛段）──
  S9_CG: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Rumble', 'Gangplank', 'Renekton', 'Jayce', 'Aatrox', 'Tristana'],
        Jungle: ['Skarner', 'Sejuani', 'JarvanIV', 'Elise', 'RekSai'],
        Mid: ['Akali', 'Irelia', 'Syndra', 'Sylas', 'Corki', 'Yasuo'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Tristana', 'Ezreal', 'Caitlyn'],
        Support: ['Rakan', 'Nautilus', 'TahmKench', 'Leona', 'Braum', 'Lux'],
      },
      bench: {
        Piglet: ['Ezreal', 'Varus', 'Caitlyn', 'Ashe'],
        Rikara: ['Kaisa', 'Xayah', 'Sivir'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Rumble', 'Gangplank', 'Renekton', 'Tristana', 'Jayce', 'Mordekaiser'],
        Jungle: ['Skarner', 'Sejuani', 'JarvanIV', 'Gragas', 'Elise'],
        Mid: ['Qiyana', 'Akali', 'Irelia', 'Syndra', 'Sylas', 'Rumble'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Tristana', 'Ezreal', 'Caitlyn'],
        Support: ['Rakan', 'Nautilus', 'TahmKench', 'Leona', 'Braum', 'Thresh'],
      },
      bench: {
        Piglet: ['Ezreal', 'Caitlyn', 'Varus', 'Ashe'],
        Rikara: ['Kaisa', 'Xayah', 'Sivir'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Rumble', 'Gangplank', 'Renekton', 'Tristana', 'Jayce', 'Gnar'],
        Jungle: ['Skarner', 'RekSai', 'Elise', 'Gragas', 'JarvanIV'],
        Mid: ['Qiyana', 'Akali', 'Syndra', 'Irelia', 'Ryze', 'Galio'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Tristana', 'Ezreal', 'Heimerdinger'],
        Support: ['Rakan', 'Nautilus', 'TahmKench', 'Leona', 'Thresh', 'Blitzcrank'],
      },
      bench: {
        Piglet: ['Ezreal', 'Caitlyn', 'Varus', 'Orianna'],
        Rikara: ['Kaisa', 'Xayah', 'Varus'],
      },
    },
  },
});
