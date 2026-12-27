/**
 * S9（2019）LPL A 组（三大传奇世界赛豪门）5 支战队预设的赛段级精修英雄池。
 * 覆盖预设：S9_FPX（6 赛段）/ S9_IG（3 赛段）/ S9_IG_SPRING（3 赛段）/ S9_RNG（3 赛段）/ S9_RNG_SPRING（2 赛段）
 * 规则：
 * - 每位首发与替补的英雄数量严格匹配 getSignaturePoolCap(ovr)（95+→7, 90–94→6, 85–89→5, 80–84→4, 75–79→3, 70–74→2, <70→1）。
 * - 全部处于当期赛段 buildStageChampionPool(champions, stage) 的 AVAILABLE 池、零重复、第 1 位为头号绝活。
 * - 严格防穿越：9.4/9.6/9.8 无 Yuumi/Qiyana/Senna/Aphelios；9.13 禁用 Qiyana 且无 Senna/Aphelios；9.16/9.19 无 Senna/Aphelios。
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

export const STAGE_POOLS_S09_LPL_A = deepFreeze({
  // ── FunPlus Phoenix（S9 凤凰涅槃冠军·全 6 赛段）──
  S9_FPX: {
    S9_SPRING_REG: {
      players: {
        Top: ['Gangplank', 'Sion', 'Urgot', 'Aatrox', 'Gnar', 'Poppy'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Gragas', 'Elise', 'Olaf', 'Sejuani'],
        Mid: ['Lissandra', 'Ryze', 'Galio', 'Kled', 'Rumble', 'Sion', 'Nautilus'],
        ADC: ['Kaisa', 'Lucian', 'Ezreal', 'Vayne', 'Varus', 'Sivir'],
        Support: ['Thresh', 'Nautilus', 'TahmKench', 'Braum', 'Alistar', 'Rakan', 'Galio'],
      },
      bench: {
        Xinyi: ['Sejuani', 'JarvanIV', 'Gragas'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Gangplank', 'Kennen', 'Aatrox', 'Gnar', 'Sion', 'Poppy'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Gragas', 'Elise', 'Olaf', 'Sejuani'],
        Mid: ['Ryze', 'Lissandra', 'Galio', 'Kled', 'Rumble', 'Nautilus', 'Morgana'],
        ADC: ['Kaisa', 'Varus', 'Lucian', 'Vayne', 'Ezreal', 'Xayah'],
        Support: ['Thresh', 'Nautilus', 'Rakan', 'TahmKench', 'Braum', 'Alistar', 'Galio'],
      },
      bench: {
        Xinyi: ['Sejuani', 'JarvanIV', 'Gragas'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Gangplank', 'Aatrox', 'Renekton', 'Gnar', 'Kennen', 'Poppy'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Elise', 'Gragas', 'Olaf', 'Kindred'],
        Mid: ['Nautilus', 'Ryze', 'Galio', 'Lissandra', 'Rumble', 'Kled', 'Sylas'],
        ADC: ['Kaisa', 'Varus', 'Lucian', 'Xayah', 'Vayne', 'Ezreal'],
        Support: ['Thresh', 'Nautilus', 'Rakan', 'TahmKench', 'Braum', 'Alistar', 'Pyke'],
      },
      bench: {
        Xinyi: ['Sejuani', 'JarvanIV', 'Gragas'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Gangplank', 'Renekton', 'Aatrox', 'Mordekaiser', 'Kled', 'Poppy'],
        Jungle: ['LeeSin', 'Gragas', 'Elise', 'JarvanIV', 'Sejuani', 'Olaf', 'RekSai'],
        Mid: ['Nautilus', 'Rumble', 'Kled', 'Karma', 'Ryze', 'Galio', 'Malphite'],
        ADC: ['Kaisa', 'Sivir', 'Xayah', 'Varus', 'Lucian', 'Ezreal'],
        Support: ['Nautilus', 'Thresh', 'Rakan', 'TahmKench', 'Braum', 'Alistar', 'Pyke'],
      },
      bench: {
        Xinyi: ['Sejuani', 'JarvanIV', 'Gragas'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Gangplank', 'Mordekaiser', 'Renekton', 'Aatrox', 'Kled', 'Gnar'],
        Jungle: ['LeeSin', 'Qiyana', 'Gragas', 'Elise', 'JarvanIV', 'RekSai', 'Olaf'],
        Mid: ['Nautilus', 'Ryze', 'Rumble', 'Kled', 'Galio', 'Malphite', 'Pantheon'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Varus', 'Lucian', 'Vayne'],
        Support: ['Nautilus', 'Thresh', 'Rakan', 'TahmKench', 'Braum', 'Alistar', 'Pyke'],
      },
      bench: {
        Xinyi: ['Sejuani', 'JarvanIV', 'Gragas'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Gangplank', 'Mordekaiser', 'Renekton', 'Aatrox', 'Gnar', 'Kled'],
        Jungle: ['LeeSin', 'Qiyana', 'Gragas', 'Elise', 'RekSai', 'JarvanIV', 'Olaf'],
        Mid: ['Nautilus', 'Ryze', 'Rumble', 'Malphite', 'Galio', 'Lissandra', 'Kled'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Vayne', 'Lucian', 'Ezreal'],
        Support: ['Thresh', 'Nautilus', 'Rakan', 'TahmKench', 'Braum', 'Alistar', 'Pyke'],
      },
      bench: {
        Xinyi: ['Sejuani', 'JarvanIV', 'Gragas'],
      },
    },
  },

  // ── Invictus Gaming（夏/季后/世界赛·TheShy/Ning）──
  S9_IG: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Jayce', 'Vladimir', 'Kennen', 'Neeko', 'Akali', 'Irelia'],
        Jungle: ['JarvanIV', 'Olaf', 'RekSai', 'Sejuani', 'Gragas', 'LeeSin'],
        Mid: ['Corki', 'Sylas', 'Neeko', 'Syndra', 'Orianna', 'Leblanc', 'Ryze'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Ezreal', 'Lucian', 'Draven', 'Vayne'],
        Support: ['Rakan', 'Yuumi', 'Nautilus', 'Braum', 'TahmKench'],
      },
      bench: {
        Duke: ['Ornn', 'Gnar', 'Sion', 'Urgot'],
        Leyan: ['Gragas', 'Karthus', 'Taliyah', 'JarvanIV'],
        West: ['Ezreal', 'Ashe', 'Varus'],
        Lucas: ['Nautilus', 'Braum', 'TahmKench'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Vladimir', 'Akali', 'Jayce', 'Kennen', 'Fiora', 'Irelia'],
        Jungle: ['Gragas', 'LeeSin', 'JarvanIV', 'Olaf', 'Elise', 'Sejuani'],
        Mid: ['Qiyana', 'Syndra', 'Orianna', 'Leblanc', 'Ryze', 'Corki', 'Akali'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Lucian', 'Sivir', 'Draven', 'Vayne'],
        Support: ['Rakan', 'Nautilus', 'Braum', 'Thresh', 'TahmKench'],
      },
      bench: {
        Duke: ['Ornn', 'Gnar', 'Sion', 'Urgot'],
        Leyan: ['Gragas', 'Qiyana', 'Karthus', 'Taliyah'],
        West: ['Ezreal', 'Ashe', 'Varus'],
        Lucas: ['Nautilus', 'Braum', 'TahmKench'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Kayle', 'Vladimir', 'Jayce', 'Akali', 'Aatrox', 'Fiora', 'Irelia'],
        Jungle: ['LeeSin', 'Gragas', 'Elise', 'Camille', 'JarvanIV', 'Kayn'],
        Mid: ['Qiyana', 'Syndra', 'Orianna', 'Leblanc', 'Ryze', 'Jayce', 'Lucian'],
        ADC: ['Kaisa', 'Xayah', 'Draven', 'Lucian', 'Ezreal', 'Vayne', 'Sivir'],
        Support: ['Rakan', 'Nautilus', 'Thresh', 'Leona', 'Braum'],
      },
      bench: {
        Duke: ['Ornn', 'Gnar', 'Sion', 'Urgot'],
        Leyan: ['Gragas', 'Qiyana', 'Karthus', 'Taliyah'],
        West: ['Ezreal', 'Ashe', 'Varus'],
        Lucas: ['Nautilus', 'Braum', 'TahmKench'],
      },
    },
  },

  // ── Invictus Gaming（春/季后/MSI·冠军原班）──
  S9_IG_SPRING: {
    S9_SPRING_REG: {
      players: {
        Top: ['Jayce', 'Aatrox', 'Vladimir', 'Urgot', 'Kennen', 'Fiora', 'Irelia'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Gragas', 'Kayn', 'Kindred'],
        Mid: ['Syndra', 'Lissandra', 'Ryze', 'Leblanc', 'Zoe', 'Orianna', 'Jayce'],
        ADC: ['Kaisa', 'Lucian', 'Ezreal', 'Kalista', 'Xayah', 'Vayne'],
        Support: ['Galio', 'Rakan', 'Braum', 'Thresh', 'Alistar'],
      },
      bench: {
        Duke: ['Ornn', 'Gnar', 'Sion', 'Urgot'],
        West: ['Ezreal', 'Ashe', 'Varus'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Jayce', 'Vladimir', 'Aatrox', 'Kennen', 'Kayle', 'Ryze', 'Akali'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Kayn', 'Kindred', 'Elise'],
        Mid: ['Syndra', 'Ryze', 'Lissandra', 'Leblanc', 'Orianna', 'Zoe', 'Akali'],
        ADC: ['Kalista', 'Kaisa', 'Xayah', 'Vayne', 'Draven', 'Ezreal'],
        Support: ['Galio', 'Rakan', 'Braum', 'Thresh', 'Nautilus'],
      },
      bench: {
        Duke: ['Ornn', 'Gnar', 'Sion', 'Urgot'],
        West: ['Ezreal', 'Ashe', 'Varus'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Aatrox', 'Jayce', 'Akali', 'Vladimir', 'Irelia', 'Kennen', 'Ryze'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Elise', 'Kayn', 'Kindred'],
        Mid: ['Syndra', 'Leblanc', 'Ryze', 'Sylas', 'Akali', 'Orianna', 'Jayce'],
        ADC: ['Kaisa', 'Xayah', 'Draven', 'Kalista', 'Lucian', 'Ezreal'],
        Support: ['Rakan', 'Galio', 'Nautilus', 'Braum', 'TahmKench'],
      },
      bench: {
        Duke: ['Ornn', 'Gnar', 'Sion', 'Urgot'],
        West: ['Ezreal', 'Ashe', 'Varus'],
      },
    },
  },

  // ── Royal Never Give Up（夏/季后/世界赛·Langx）──
  S9_RNG: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Renekton', 'Aatrox', 'Vladimir', 'Irelia', 'Karma'],
        Jungle: ['JarvanIV', 'Gragas', 'Olaf', 'Sejuani', 'RekSai', 'Elise'],
        Mid: ['Corki', 'Sylas', 'Karma', 'Ryze', 'Akali', 'Neeko'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Ezreal', 'Caitlyn', 'Lucian', 'Vayne'],
        Support: ['Nautilus', 'TahmKench', 'Yuumi', 'Rakan', 'Alistar', 'Braum'],
      },
      bench: {
        LoveZrr: ['Aatrox', 'Renekton', 'Kennen'],
        Wink: ['Kaisa', 'Xayah', 'Ezreal'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Renekton', 'Aatrox', 'Mordekaiser', 'Kled', 'Vladimir'],
        Jungle: ['JarvanIV', 'Gragas', 'Olaf', 'Elise', 'Skarner', 'LeeSin'],
        Mid: ['Corki', 'Sylas', 'Ryze', 'Akali', 'Karma', 'Galio'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Ezreal', 'Caitlyn', 'Lucian', 'Vayne'],
        Support: ['Nautilus', 'Rakan', 'TahmKench', 'Braum', 'Thresh', 'Alistar'],
      },
      bench: {
        LoveZrr: ['Aatrox', 'Renekton', 'Kennen'],
        Wink: ['Kaisa', 'Xayah', 'Ezreal'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Mordekaiser', 'Gangplank', 'Gnar', 'Aatrox'],
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'JarvanIV', 'RekSai', 'Olaf'],
        Mid: ['Ryze', 'Kayle', 'Galio', 'Sylas', 'Lissandra', 'Corki'],
        ADC: ['Kaisa', 'Xayah', 'Vayne', 'Ezreal', 'Lucian', 'Caitlyn', 'Sivir'],
        Support: ['Nautilus', 'Thresh', 'Rakan', 'Braum', 'Alistar', 'TahmKench'],
      },
      bench: {
        LoveZrr: ['Aatrox', 'Renekton', 'Kennen'],
        Wink: ['Kaisa', 'Xayah', 'Ezreal'],
      },
    },
  },

  // ── Royal Never Give Up（春/季后·AmazingJ）──
  S9_RNG_SPRING: {
    S9_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Urgot', 'Sion', 'Kennen'],
        Jungle: ['LeeSin', 'JarvanIV', 'RekSai', 'Olaf', 'Gragas', 'Khazix'],
        Mid: ['Lissandra', 'Zoe', 'Galio', 'Ryze', 'Sylas', 'Corki'],
        ADC: ['Kaisa', 'Vayne', 'Lucian', 'Ezreal', 'Kalista', 'Sivir', 'Xayah'],
        Support: ['Alistar', 'Galio', 'TahmKench', 'Braum', 'Morgana', 'Thresh'],
      },
      bench: {
        Letme: ['Ornn', 'Chogath', 'Sion', 'Shen'],
        Zz1tai: ['Vladimir', 'Ryze', 'Aatrox', 'Kennen'],
        Wink: ['Kaisa', 'Xayah', 'Ezreal'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Poppy', 'Kennen', 'Sion', 'Gangplank'],
        Jungle: ['LeeSin', 'JarvanIV', 'RekSai', 'Gragas', 'Elise', 'Olaf'],
        Mid: ['Ryze', 'Lissandra', 'Zoe', 'Galio', 'Sylas', 'Corki'],
        ADC: ['Kaisa', 'Vayne', 'Lucian', 'Kalista', 'Ezreal', 'Xayah', 'Varus'],
        Support: ['Galio', 'Alistar', 'TahmKench', 'Braum', 'Morgana', 'Nautilus'],
      },
      bench: {
        Letme: ['Ornn', 'Chogath', 'Sion', 'Shen'],
        Zz1tai: ['Vladimir', 'Ryze', 'Aatrox', 'Kennen'],
        Wink: ['Kaisa', 'Xayah', 'Ezreal'],
      },
    },
  },
});
