/**
 * S9（2019）LCK A 组（三大世界赛豪门）世界书赛段英雄池精修表
 * 覆盖预设：
 * - S9_DWG（6 赛段：SPRING_REG / SPRING_PO / MSI / SUMMER_REG / SUMMER_PO / WORLDS）
 * - S9_SKT（3 赛段：SUMMER_REG / SUMMER_PO / WORLDS）
 * - S9_SKT_SPRING（3 赛段：SPRING_REG / SPRING_PO / MSI）
 * - S9_GRF（4 赛段：SPRING_REG / SPRING_PO / SUMMER_REG / SUMMER_PO）
 * - S9_GRF_WORLDS（1 赛段：WORLDS）
 *
 * 严格遵循：
 * - OVR → 英雄池数量：ovr >= 95 ? 7 : Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 *   95+→7 / 90–94→6 / 85–89→5 / 80–84→4 / 75–79→3 / 70–74→2 / <70→1
 * - 严格防穿越与版本节点对齐：
 *   - S9_SPRING_REG (9.4)  无 Yuumi / Qiyana / Senna / Aphelios；9.3 已削青钢影打野眩晕与阿卡丽防塔隐身
 *   - S9_SPRING_PO  (9.6)  9.5 重做凯尔上线；无 Yuumi / Qiyana / Senna / Aphelios
 *   - S9_MSI        (9.8)  塞拉斯 100% BP 巅峰；无 Yuumi / Qiyana / Senna / Aphelios
 *   - S9_SUMMER_REG (9.13) 悠米(9.10)解禁，奇亚娜(9.13)洲际赛默认禁用；无 Qiyana / Senna / Aphelios
 *   - S9_SUMMER_PO  (9.16) 奇亚娜与重做潘森(9.16)解禁；无 Senna / Aphelios
 *   - S9_WORLDS     (9.19) 潘森/奇亚娜/悠米主导，盖伦猫体系成型；无 Senna / Aphelios
 * - 每位选手第 1 位为当期头号绝活，严格贴合 S9 LCK 三强史实与战队体系特色。
 */

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    if (!Object.isFrozen(value)) Object.freeze(value);
    for (const nested of Object.values(value)) {
      deepFreeze(nested);
    }
  }
  return value;
}

export const STAGE_POOLS_S09_LCK_A = deepFreeze({
  S9_DWG: {
    S9_SPRING_REG: {
      players: {
        Top: ['Vladimir', 'Kennen', 'Jayce', 'Camille', 'Aatrox', 'Ryze', 'Sylas'],
        Jungle: ['Taliyah', 'LeeSin', 'RekSai', 'Elise', 'Karthus', 'Gragas'],
        Mid: ['Akali', 'Leblanc', 'Sylas', 'Ryze', 'Corki', 'Syndra'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'Sivir', 'Lucian'],
        Support: ['Alistar', 'Rakan', 'Nautilus', 'Thresh', 'Braum'],
      },
      bench: {
        Flame: ['Gangplank', 'Aatrox', 'Urgot', 'Ornn'],
        Punch: ['JarvanIV', 'Sejuani', 'XinZhao', 'Gragas'],
        Hoit: ['TahmKench', 'Braum', 'Alistar', 'Thresh'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Kennen', 'Vladimir', 'Jayce', 'Kayle', 'Camille', 'Sylas', 'Gangplank'],
        Jungle: ['Taliyah', 'LeeSin', 'RekSai', 'Gragas', 'Elise', 'Karthus'],
        Mid: ['Akali', 'Leblanc', 'Sylas', 'Ryze', 'Corki', 'Syndra'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'Varus', 'Lucian'],
        Support: ['Nautilus', 'Alistar', 'Rakan', 'Thresh', 'Braum'],
      },
      bench: {
        Flame: ['Gangplank', 'Ryze', 'Aatrox', 'Jayce'],
        Punch: ['JarvanIV', 'Gragas', 'Sejuani', 'RekSai'],
        Hoit: ['TahmKench', 'Braum', 'Thresh', 'Alistar'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Kennen', 'Vladimir', 'Jayce', 'Sylas', 'Akali', 'Camille', 'Irelia'],
        Jungle: ['Taliyah', 'LeeSin', 'RekSai', 'Elise', 'JarvanIV', 'Gragas'],
        Mid: ['Akali', 'Sylas', 'Leblanc', 'Ryze', 'Irelia', 'Corki'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Varus', 'Lucian'],
        Support: ['Nautilus', 'Rakan', 'Alistar', 'Thresh', 'Pyke'],
      },
      bench: {
        Flame: ['Gangplank', 'Aatrox', 'Ryze', 'Jayce'],
        Punch: ['JarvanIV', 'RekSai', 'Gragas', 'Sejuani'],
        Hoit: ['Braum', 'TahmKench', 'Alistar', 'Thresh'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Vladimir', 'Kennen', 'Jayce', 'Camille', 'Aatrox', 'Karma', 'Gangplank'],
        Jungle: ['Taliyah', 'LeeSin', 'Gragas', 'Elise', 'Sylas', 'Karthus'],
        Mid: ['Akali', 'Sylas', 'Corki', 'Leblanc', 'Ryze', 'TwistedFate'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Ezreal', 'Yasuo'],
        Support: ['Nautilus', 'Rakan', 'Alistar', 'Leona', 'Thresh'],
      },
      bench: {
        Flame: ['Gangplank', 'Aatrox', 'Ryze', 'Ornn'],
        Punch: ['Sejuani', 'JarvanIV', 'Gragas', 'XinZhao'],
        Hoit: ['TahmKench', 'Braum', 'Nautilus', 'Thresh'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Vladimir', 'Kennen', 'Camille', 'Akali', 'Gangplank', 'Jayce', 'Aatrox'],
        Jungle: ['Taliyah', 'LeeSin', 'Gragas', 'Elise', 'Qiyana', 'Karthus'],
        Mid: ['Akali', 'Qiyana', 'Corki', 'Sylas', 'Leblanc', 'Ryze'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Ezreal', 'Yasuo'],
        Support: ['Rakan', 'Nautilus', 'Alistar', 'Pantheon', 'Leona'],
      },
      bench: {
        Flame: ['Gangplank', 'Aatrox', 'Ornn', 'Renekton'],
        Punch: ['Sejuani', 'Gragas', 'JarvanIV', 'Olaf'],
        Hoit: ['TahmKench', 'Braum', 'Nautilus', 'Thresh'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Kennen', 'Vladimir', 'Jayce', 'Kayle', 'Akali', 'Camille', 'Gangplank'],
        Jungle: ['Taliyah', 'LeeSin', 'Gragas', 'Elise', 'Qiyana', 'RekSai'],
        Mid: ['Akali', 'Leblanc', 'Ryze', 'Syndra', 'Qiyana', 'Sylas'],
        ADC: ['Kaisa', 'Xayah', 'Yasuo', 'Ezreal', 'Sivir'],
        Support: ['Rakan', 'Nautilus', 'Pantheon', 'Alistar', 'Leona'],
      },
      bench: {
        Flame: ['Gangplank', 'Ornn', 'Ryze', 'Aatrox'],
        Punch: ['Gragas', 'JarvanIV', 'Olaf', 'Sejuani'],
        Hoit: ['Thresh', 'TahmKench', 'Nautilus', 'Leona'],
      },
    },
  },

  S9_SKT: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Renekton', 'Aatrox', 'Jayce', 'Gangplank', 'Vladimir', 'Fiora', 'Quinn'],
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'RekSai', 'JarvanIV', 'Olaf', 'Sejuani'],
        Mid: ['Azir', 'Ryze', 'Akali', 'Sylas', 'Leblanc', 'Corki', 'TwistedFate'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Ezreal', 'Varus', 'Caitlyn', 'Yasuo'],
        Support: ['Nautilus', 'Rakan', 'Thresh', 'Leona', 'Pyke', 'TahmKench'],
      },
      bench: {
        Crazy: ['Aatrox', 'Renekton', 'Gnar', 'Ornn'],
        Haru: ['Gragas', 'Sejuani', 'LeeSin', 'RekSai', 'Kindred'],
        Leo: ['Kaisa', 'Xayah', 'Sivir'],
        Mata: ['TahmKench', 'Nautilus', 'Braum', 'Alistar', 'Galio', 'Thresh'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Renekton', 'Aatrox', 'Gangplank', 'Fiora', 'Jayce', 'Vladimir', 'Quinn'],
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'RekSai', 'JarvanIV', 'Qiyana', 'Olaf'],
        Mid: ['Akali', 'Qiyana', 'Azir', 'Ryze', 'Sylas', 'Leblanc', 'Corki'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Sivir', 'Caitlyn', 'Varus', 'Yasuo'],
        Support: ['Rakan', 'Nautilus', 'Thresh', 'Leona', 'Pyke', 'Alistar'],
      },
      bench: {
        Crazy: ['Aatrox', 'Renekton', 'Ornn', 'Gnar'],
        Haru: ['Gragas', 'Sejuani', 'LeeSin', 'Olaf', 'Kindred'],
        Leo: ['Kaisa', 'Xayah', 'Ezreal'],
        Mata: ['TahmKench', 'Nautilus', 'Braum', 'Alistar', 'Thresh', 'Rakan'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Fiora', 'Jayce', 'Vladimir', 'Gangplank', 'Aatrox', 'Quinn'],
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'RekSai', 'JarvanIV', 'Qiyana', 'Olaf'],
        Mid: ['Ryze', 'Akali', 'Qiyana', 'Leblanc', 'Sylas', 'Azir', 'Orianna'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Sivir', 'Varus', 'Yasuo', 'Caitlyn'],
        Support: ['Rakan', 'Nautilus', 'Thresh', 'Leona', 'Pyke', 'Alistar'],
      },
      bench: {
        Crazy: ['Renekton', 'Ornn', 'Aatrox', 'Gnar'],
        Haru: ['Gragas', 'LeeSin', 'RekSai', 'Olaf', 'Kindred'],
        Leo: ['Kaisa', 'Xayah', 'Ezreal'],
        Mata: ['Nautilus', 'TahmKench', 'Braum', 'Alistar', 'Thresh', 'Leona'],
      },
    },
  },

  S9_SKT_SPRING: {
    S9_SPRING_REG: {
      players: {
        Top: ['Jayce', 'Fiora', 'Aatrox', 'Vladimir', 'Gangplank', 'Urgot'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Elise', 'Gragas', 'Olaf', 'XinZhao'],
        Mid: ['Lissandra', 'Ryze', 'Leblanc', 'Sylas', 'Azir', 'Akali', 'Zoe'],
        ADC: ['Ezreal', 'Kaisa', 'Varus', 'Sivir', 'Xayah', 'Lucian', 'Kalista'],
        Support: ['Galio', 'TahmKench', 'Braum', 'Alistar', 'Thresh', 'Rakan'],
      },
      bench: {
        Crazy: ['Aatrox', 'Urgot', 'Ornn', 'Renekton'],
        Haru: ['Gragas', 'LeeSin', 'Sejuani', 'RekSai', 'Kindred'],
        Leo: ['Kaisa', 'Ezreal', 'Xayah'],
        Effort: ['Alistar', 'Rakan', 'Nautilus', 'Thresh', 'Pyke'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Jayce', 'Fiora', 'Vladimir', 'Gangplank', 'Aatrox', 'Kennen'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Elise', 'Gragas', 'Olaf', 'Kindred'],
        Mid: ['Ryze', 'Sylas', 'Azir', 'Leblanc', 'Lissandra', 'Akali', 'Neeko'],
        ADC: ['Ezreal', 'Kaisa', 'Varus', 'Xayah', 'Kalista', 'Lucian', 'Sivir'],
        Support: ['Galio', 'TahmKench', 'Braum', 'Alistar', 'Nautilus', 'Thresh'],
      },
      bench: {
        Crazy: ['Aatrox', 'Gnar', 'Ornn', 'Renekton'],
        Haru: ['Gragas', 'Kindred', 'LeeSin', 'Sejuani', 'RekSai'],
        Leo: ['Kaisa', 'Xayah', 'Varus'],
        Effort: ['Nautilus', 'Rakan', 'Alistar', 'Thresh', 'Pyke'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Jayce', 'Aatrox', 'Fiora', 'Vladimir', 'Renekton', 'Gangplank'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Elise', 'Gragas', 'Olaf', 'Kindred'],
        Mid: ['Sylas', 'Azir', 'Leblanc', 'Ryze', 'Lissandra', 'Akali', 'Neeko'],
        ADC: ['Kaisa', 'Varus', 'Ezreal', 'Xayah', 'Sivir', 'Kalista', 'Lucian'],
        Support: ['Galio', 'Braum', 'Nautilus', 'TahmKench', 'Alistar', 'Thresh'],
      },
      bench: {
        Crazy: ['Aatrox', 'Gnar', 'Ornn', 'Renekton'],
        Haru: ['Gragas', 'Kindred', 'LeeSin', 'RekSai', 'JarvanIV'],
        Leo: ['Kaisa', 'Xayah', 'Ezreal'],
        Effort: ['Nautilus', 'Rakan', 'Pyke', 'Alistar', 'Thresh'],
      },
    },
  },

  S9_GRF: {
    S9_SPRING_REG: {
      players: {
        Top: ['Urgot', 'Sion', 'Aatrox', 'Jayce', 'Ornn'],
        Jungle: ['Elise', 'LeeSin', 'Sejuani', 'RekSai', 'Olaf', 'Gragas', 'Taliyah'],
        Mid: ['Galio', 'Sion', 'Akali', 'Irelia', 'Sylas', 'Ryze', 'Leblanc'],
        ADC: ['Kaisa', 'Xayah', 'Lucian', 'Ezreal', 'Vladimir', 'Taliyah', 'Sivir'],
        Support: ['Shen', 'Elise', 'Rakan', 'Thresh', 'Nautilus', 'Singed', 'Galio'],
      },
      bench: {
        Doran: ['Aatrox', 'Jayce', 'Kennen', 'Vladimir', 'Camille'],
        Kanavi: ['LeeSin', 'RekSai', 'Elise', 'Kindred'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Jayce', 'Urgot', 'Sion', 'Aatrox', 'Ornn'],
        Jungle: ['Elise', 'LeeSin', 'RekSai', 'Gragas', 'Olaf', 'Taliyah', 'Sejuani'],
        Mid: ['Sylas', 'Akali', 'Irelia', 'Ryze', 'Galio', 'Sion', 'Leblanc'],
        ADC: ['Kaisa', 'Xayah', 'Lucian', 'Ezreal', 'Vladimir', 'Taliyah', 'Sona'],
        Support: ['Shen', 'Elise', 'Rakan', 'Nautilus', 'Thresh', 'Singed', 'Morgana'],
      },
      bench: {
        Doran: ['Jayce', 'Kennen', 'Vladimir', 'Aatrox', 'Camille'],
        Kanavi: ['RekSai', 'LeeSin', 'Kindred', 'Elise'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Jayce', 'Ornn', 'Sion', 'Gnar'],
        Jungle: ['Elise', 'LeeSin', 'Sejuani', 'Gragas', 'Sylas', 'Taliyah', 'Olaf'],
        Mid: ['Akali', 'Sylas', 'Irelia', 'Ryze', 'Galio', 'Poppy', 'Leblanc'],
        ADC: ['Kaisa', 'Xayah', 'Taliyah', 'Vladimir', 'Lucian', 'Sivir', 'Ezreal'],
        Support: ['Yuumi', 'Shen', 'Elise', 'Nautilus', 'Thresh', 'Rakan', 'Singed'],
      },
      bench: {
        Doran: ['Aatrox', 'Camille', 'Kennen', 'Jayce', 'Vladimir'],
        Kanavi: ['LeeSin', 'RekSai', 'Elise', 'Kindred'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Jayce', 'Ornn', 'Gnar', 'Renekton'],
        Jungle: ['Elise', 'LeeSin', 'Gragas', 'Qiyana', 'Taliyah', 'RekSai', 'Olaf'],
        Mid: ['Akali', 'Sylas', 'Ryze', 'Irelia', 'Galio', 'Poppy', 'Sion'],
        ADC: ['Kaisa', 'Xayah', 'Taliyah', 'Vladimir', 'Lucian', 'Ezreal', 'Yasuo'],
        Support: ['Yuumi', 'Shen', 'Elise', 'Nautilus', 'Thresh', 'Rakan', 'Singed'],
      },
      bench: {
        Doran: ['Aatrox', 'Camille', 'Kennen', 'Jayce', 'Vladimir'],
        Kanavi: ['LeeSin', 'Elise', 'RekSai', 'Kindred'],
      },
    },
  },

  S9_GRF_WORLDS: {
    S9_WORLDS: {
      players: {
        Top: ['Jayce', 'Aatrox', 'Gnar', 'Ornn', 'Sion'],
        Jungle: ['Elise', 'LeeSin', 'Gragas', 'Qiyana', 'Taliyah', 'RekSai', 'Olaf'],
        Mid: ['Akali', 'Ryze', 'Sion', 'Galio', 'Poppy', 'Irelia', 'Sylas'],
        ADC: ['Kaisa', 'Xayah', 'Garen', 'Taliyah', 'Vladimir', 'Lucian', 'Ezreal'],
        Support: ['Yuumi', 'Shen', 'Elise', 'Nautilus', 'Thresh', 'Rakan', 'Singed'],
      },
      bench: {
        Doran: ['Aatrox', 'Camille', 'Kennen', 'Jayce', 'Vladimir'],
      },
    },
  },
});
