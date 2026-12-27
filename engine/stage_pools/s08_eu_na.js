/**
 * S8（2018）EU + NA 世界书预设赛段精修英雄池。
 * 涵盖 7 支预设：S8_FNC（5）、S8_G2（5）、S8_VIT（3）、S8_C9（3）、S8_TL（全部 6 赛段）、S8_100T（1）、S8_100T_SPRING（2）。
 * 严格遵循：
 * - OVR -> 英雄池上限：ovr >= 95 ? 7 : Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 * - 零重复、全部通过 buildStageChampionPool(champions, stage) === 'AVAILABLE'
 * - 严格防穿越：8.4 无 Kaisa/Pyke/Neeko；8.6/8.8 无 Pyke/Neeko；全 S8 无 Neeko 及 S9+ 英雄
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

export const STAGE_POOLS_S08_EU_NA = deepFreeze({
  // ── EU LCS: Fnatic（Bwipo／Caps 阵容，5 赛段）──
  S8_FNC: {
    S8_SPRING_PO: {
      players: {
        Top: ['Swain', 'Sion', 'Ornn', 'Chogath', 'Gangplank', 'Urgot'],
        Jungle: ['Trundle', 'Olaf', 'Gragas', 'Sejuani', 'LeeSin', 'Skarner'],
        Mid: ['Swain', 'Azir', 'Ryze', 'Cassiopeia', 'Zoe', 'Taliyah', 'Yasuo'],
        ADC: ['Tristana', 'Sivir', 'Xayah', 'Kaisa', 'Varus', 'Jhin'],
        Support: ['Rakan', 'Braum', 'Alistar', 'Morgana', 'Shen', 'TahmKench'],
      },
      bench: {
        sOAZ: ['Ornn', 'Sion', 'Gnar', 'Chogath', 'Shen'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Ornn', 'Sion', 'Swain', 'Chogath', 'Urgot', 'Vladimir'],
        Jungle: ['Trundle', 'Olaf', 'LeeSin', 'Graves', 'Gragas', 'Skarner'],
        Mid: ['Irelia', 'Yasuo', 'Zoe', 'Leblanc', 'Taliyah', 'Swain', 'Azir'],
        ADC: ['Sivir', 'Ezreal', 'Xayah', 'Kaisa', 'Tristana', 'Jhin'],
        Support: ['Rakan', 'Morgana', 'Braum', 'Alistar', 'Shen', 'TahmKench'],
      },
      bench: {
        sOAZ: ['Ornn', 'Sion', 'Gnar', 'Chogath', 'Shen'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Swain', 'Aatrox', 'Urgot', 'Ornn', 'Sion', 'Vladimir'],
        Jungle: ['Taliyah', 'LeeSin', 'XinZhao', 'Trundle', 'Olaf', 'Gragas'],
        Mid: ['Irelia', 'Zoe', 'Leblanc', 'Swain', 'Yasuo', 'Azir', 'Galio'],
        ADC: ['Sivir', 'Kaisa', 'Xayah', 'Tristana', 'Ezreal', 'Jhin'],
        Support: ['Pyke', 'Rakan', 'Alistar', 'Morgana', 'Shen', 'Braum'],
      },
      bench: {
        sOAZ: ['Ornn', 'Sion', 'Gnar', 'Chogath', 'Gangplank'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Swain', 'Ornn', 'Sion', 'Chogath'],
        Jungle: ['Gragas', 'LeeSin', 'Olaf', 'Trundle', 'XinZhao', 'Taliyah'],
        Mid: ['Akali', 'Irelia', 'Zoe', 'Leblanc', 'Azir', 'Swain', 'Ryze'],
        ADC: ['Sivir', 'Kaisa', 'Xayah', 'Tristana', 'Ezreal', 'Jhin'],
        Support: ['Pyke', 'Rakan', 'Alistar', 'Braum', 'Morgana', 'Shen'],
      },
      bench: {
        sOAZ: ['Ornn', 'Sion', 'Chogath', 'Shen', 'Gnar'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Viktor', 'Urgot', 'Swain', 'Ornn', 'Sion', 'Aatrox'],
        Jungle: ['LeeSin', 'XinZhao', 'Taliyah', 'Gragas', 'Olaf', 'Trundle'],
        Mid: ['Irelia', 'Akali', 'Zoe', 'Leblanc', 'Azir', 'Swain', 'Yasuo'],
        ADC: ['Sivir', 'Tristana', 'Kaisa', 'Xayah', 'Ezreal', 'Jhin'],
        Support: ['Pyke', 'Alistar', 'Rakan', 'Braum', 'Morgana', 'Shen'],
      },
      bench: {
        sOAZ: ['Sion', 'Ornn', 'Shen', 'Chogath', 'Urgot'],
      },
    },
  },

  // ── EU LCS: G2 Esports（5 赛段；Hjarnan 夏季起大头下路首位）──
  S8_G2: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gangplank', 'Camille', 'Gnar', 'Ornn', 'Sion', 'Vladimir'],
        Jungle: ['Sejuani', 'Skarner', 'Olaf', 'Zac', 'LeeSin', 'Camille'],
        Mid: ['Ryze', 'Zoe', 'Azir', 'Galio', 'Corki', 'Cassiopeia', 'Leblanc'],
        ADC: ['Varus', 'Jhin', 'Ezreal', 'Xayah', 'Sivir'],
        Support: ['TahmKench', 'Braum', 'Alistar', 'Rakan', 'Shen'],
      },
      bench: {
        Sacre: ['Gnar', 'Ornn', 'Sion'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Camille', 'Gangplank', 'Ornn', 'Sion', 'Kled', 'Swain'],
        Jungle: ['Olaf', 'Skarner', 'Gragas', 'Sejuani', 'Trundle', 'Camille'],
        Mid: ['Swain', 'Ryze', 'Azir', 'Zoe', 'Cassiopeia', 'Galio', 'Leblanc'],
        ADC: ['Varus', 'Xayah', 'Kaisa', 'Jhin', 'Sivir'],
        Support: ['TahmKench', 'Rakan', 'Braum', 'Alistar', 'Thresh'],
      },
      bench: {
        Sacre: ['Ornn', 'Sion', 'Gnar'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Camille', 'Gangplank', 'Kled', 'Ornn', 'Sion'],
        Jungle: ['Taliyah', 'Camille', 'Olaf', 'Gragas', 'LeeSin', 'Skarner'],
        Mid: ['Aatrox', 'Irelia', 'Zoe', 'Leblanc', 'Ryze', 'Kaisa', 'Yasuo'],
        ADC: ['Heimerdinger', 'Jhin', 'Varus', 'Sivir', 'Xayah'],
        Support: ['TahmKench', 'Rakan', 'Shen', 'Alistar', 'Braum'],
      },
      bench: {
        Sacre: ['Sion', 'Ornn', 'Camille'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Urgot', 'Camille', 'Gangplank', 'Kled', 'Sion'],
        Jungle: ['Olaf', 'Gragas', 'Camille', 'Taliyah', 'LeeSin', 'Skarner'],
        Mid: ['Leblanc', 'Irelia', 'Akali', 'Aatrox', 'Ryze', 'Zoe', 'Yasuo'],
        ADC: ['Heimerdinger', 'Jhin', 'Varus', 'Sivir', 'Xayah'],
        Support: ['TahmKench', 'Alistar', 'Braum', 'Rakan', 'Thresh'],
      },
      bench: {
        Sacre: ['Ornn', 'Sion', 'Camille'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Aatrox', 'Urgot', 'Camille', 'Gangplank', 'Kled', 'Sion'],
        Jungle: ['Olaf', 'LeeSin', 'Camille', 'Taliyah', 'Gragas', 'Skarner'],
        Mid: ['Leblanc', 'Irelia', 'Aatrox', 'Ryze', 'Akali', 'Zoe', 'Yasuo'],
        ADC: ['Heimerdinger', 'Jhin', 'Varus', 'Sivir', 'Xayah'],
        Support: ['TahmKench', 'Rakan', 'Braum', 'Alistar', 'Thresh'],
      },
      bench: {
        Sacre: ['Sion', 'Ornn', 'Camille'],
      },
    },
  },

  // ── EU LCS: Team Vitality（夏季 Kikis 阵容，3 赛段）──
  S8_VIT: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Gnar', 'Camille', 'Ornn'],
        Jungle: ['Nocturne', 'Taliyah', 'Camille', 'XinZhao', 'Gragas'],
        Mid: ['Ekko', 'Ryze', 'Leblanc', 'Zoe', 'Kassadin', 'Zilean'],
        ADC: ['Draven', 'Kaisa', 'Lucian', 'Xayah', 'Varus'],
        Support: ['Thresh', 'Rakan', 'Alistar', 'Morgana', 'TahmKench'],
      },
      bench: {
        Gilius: ['Sejuani', 'Zac', 'Kindred', 'JarvanIV'],
        Dreams: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Urgot', 'Gangplank', 'Gnar', 'Ornn'],
        Jungle: ['Nocturne', 'Gragas', 'Olaf', 'XinZhao', 'Taliyah'],
        Mid: ['Ekko', 'Ryze', 'Leblanc', 'Zoe', 'Kassadin', 'Zilean'],
        ADC: ['Draven', 'Kaisa', 'Xayah', 'Lucian', 'Varus'],
        Support: ['Thresh', 'Alistar', 'Rakan', 'TahmKench', 'Braum'],
      },
      bench: {
        Gilius: ['Sejuani', 'Kindred', 'Zac', 'JarvanIV'],
        Dreams: ['Alistar', 'Braum', 'Rakan'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Gangplank', 'Sion', 'Ornn'],
        Jungle: ['Nocturne', 'Gragas', 'XinZhao', 'Taliyah', 'Camille'],
        Mid: ['Ekko', 'Ryze', 'Leblanc', 'Zoe', 'Kassadin', 'Zilean'],
        ADC: ['Draven', 'Kaisa', 'Xayah', 'Lucian', 'Sivir'],
        Support: ['Thresh', 'Alistar', 'Rakan', 'TahmKench', 'Braum'],
      },
      bench: {
        Gilius: ['Sejuani', 'Kindred', 'LeeSin', 'JarvanIV'],
        Dreams: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
  },

  // ── NA LCS: Cloud9（夏季／世界赛，3 赛段）──
  S8_C9: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Ornn', 'Hecarim', 'Singed', 'Gangplank', 'Shen'],
        Jungle: ['Graves', 'Taliyah', 'Nocturne', 'XinZhao', 'LeeSin', 'Camille'],
        Mid: ['Zilean', 'Lissandra', 'Ryze', 'Syndra', 'Zoe', 'Leblanc'],
        ADC: ['Lucian', 'Kaisa', 'Xayah', 'Sivir', 'Ezreal', 'Varus'],
        Support: ['Braum', 'Alistar', 'TahmKench', 'Rakan', 'Shen', 'Morgana'],
      },
      bench: {
        Blaber: ['Kindred', 'Nocturne', 'Camille', 'XinZhao', 'Gragas'],
        Goldenglue: ['Malzahar', 'Zoe', 'Orianna', 'Syndra'],
        Keith: ['Ezreal', 'Varus', 'Lucian'],
        Smoothie: ['Alistar', 'Braum', 'Thresh', 'TahmKench', 'Rakan'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Hecarim', 'Ornn', 'Urgot', 'Aatrox', 'Singed', 'Shen'],
        Jungle: ['Graves', 'LeeSin', 'XinZhao', 'Nocturne', 'Taliyah', 'Gragas'],
        Mid: ['Zilean', 'Lissandra', 'Ryze', 'Syndra', 'Zoe', 'Leblanc'],
        ADC: ['Kaisa', 'Lucian', 'Sivir', 'Xayah', 'Varus', 'Ezreal'],
        Support: ['Alistar', 'Braum', 'TahmKench', 'Rakan', 'Shen', 'Thresh'],
      },
      bench: {
        Blaber: ['Kindred', 'Nocturne', 'Camille', 'XinZhao', 'Gragas'],
        Goldenglue: ['Malzahar', 'Orianna', 'Syndra', 'Zoe'],
        Keith: ['Ezreal', 'Varus', 'Xayah'],
        Smoothie: ['Alistar', 'Braum', 'Thresh', 'TahmKench', 'Rakan'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Ornn', 'Hecarim', 'Urgot', 'Aatrox', 'Lissandra', 'Shen'],
        Jungle: ['Graves', 'LeeSin', 'XinZhao', 'Taliyah', 'Nocturne', 'Gragas'],
        Mid: ['Zilean', 'Lissandra', 'Ryze', 'Syndra', 'Zoe', 'Leblanc'],
        ADC: ['Lucian', 'Sivir', 'Xayah', 'Kaisa', 'Ezreal', 'Varus'],
        Support: ['Braum', 'Alistar', 'TahmKench', 'Rakan', 'Thresh', 'Leona'],
      },
      bench: {
        Blaber: ['Kindred', 'Nocturne', 'Camille', 'XinZhao', 'Gragas'],
        Goldenglue: ['Malzahar', 'Orianna', 'Syndra', 'Zoe'],
        Keith: ['Ezreal', 'Varus', 'Xayah'],
        Smoothie: ['Alistar', 'Braum', 'Thresh', 'TahmKench', 'Rakan'],
      },
    },
  },

  // ── NA LCS: Team Liquid（全年 6 赛段）──
  S8_TL: {
    S8_SPRING_REG: {
      players: {
        Top: ['Ornn', 'Shen', 'Sion', 'Gangplank', 'Chogath', 'Gnar'],
        Jungle: ['Sejuani', 'Skarner', 'Zac', 'JarvanIV', 'Olaf', 'Khazix'],
        Mid: ['Azir', 'Ryze', 'Galio', 'Malzahar', 'Corki'],
        ADC: ['Varus', 'Xayah', 'Ezreal', 'Caitlyn', 'Tristana', 'Kalista', 'Jhin'],
        Support: ['Braum', 'TahmKench', 'Alistar', 'Rakan', 'Thresh'],
      },
      bench: {
        Joey: ['Braum', 'TahmKench', 'Alistar'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Sion', 'Ornn', 'Shen', 'Chogath', 'Gangplank', 'Gnar'],
        Jungle: ['Olaf', 'Trundle', 'Skarner', 'Sejuani', 'Gragas', 'Zac'],
        Mid: ['Galio', 'Malzahar', 'Ryze', 'Azir', 'Taliyah'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Caitlyn', 'Ezreal', 'Jhin', 'Tristana'],
        Support: ['Morgana', 'TahmKench', 'Rakan', 'Braum', 'Alistar'],
      },
      bench: {
        Joey: ['Braum', 'Alistar', 'TahmKench'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Ornn', 'Sion', 'Chogath', 'Shen', 'Gangplank', 'Vladimir'],
        Jungle: ['Trundle', 'Olaf', 'Skarner', 'Graves', 'Sejuani', 'Gragas'],
        Mid: ['Malzahar', 'Galio', 'Karma', 'Ryze', 'Swain'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'Caitlyn', 'Varus', 'Jhin', 'KogMaw'],
        Support: ['Morgana', 'TahmKench', 'Rakan', 'Braum', 'Janna'],
      },
      bench: {
        Joey: ['Braum', 'TahmKench', 'Rakan'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Ornn', 'Shen', 'Sion', 'Gangplank', 'Gnar', 'Aatrox'],
        Jungle: ['Trundle', 'Skarner', 'Gragas', 'Nocturne', 'Taliyah', 'Olaf'],
        Mid: ['Galio', 'Malzahar', 'Ryze', 'Orianna', 'Swain'],
        ADC: ['Kaisa', 'Xayah', 'Lucian', 'Ezreal', 'Varus', 'Sivir', 'Tristana'],
        Support: ['TahmKench', 'Rakan', 'Alistar', 'Braum', 'Morgana'],
      },
      bench: {
        Joey: ['Braum', 'Alistar', 'TahmKench'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Urgot', 'Shen', 'Chogath', 'Gangplank'],
        Jungle: ['Gragas', 'Olaf', 'Trundle', 'Skarner', 'Sejuani', 'Kindred'],
        Mid: ['Malzahar', 'Galio', 'Ryze', 'Corki', 'Syndra'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Ezreal', 'Tristana', 'Sivir', 'Ashe'],
        Support: ['TahmKench', 'Braum', 'Alistar', 'Rakan', 'Morgana'],
      },
      bench: {
        Joey: ['Braum', 'Alistar', 'TahmKench'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Sion', 'Ornn', 'Urgot', 'Shen', 'Aatrox', 'Chogath'],
        Jungle: ['Gragas', 'Olaf', 'Trundle', 'Skarner', 'Sejuani', 'Nocturne'],
        Mid: ['Malzahar', 'Galio', 'Ryze', 'Lissandra', 'Corki'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Varus', 'Sivir', 'Lucian', 'Tristana'],
        Support: ['TahmKench', 'Alistar', 'Braum', 'Rakan', 'Leona'],
      },
      bench: {
        Joey: ['Braum', 'Alistar', 'TahmKench'],
      },
    },
  },

  // ── NA LCS: 100 Thieves（世界赛实际出场阵容，1 赛段）──
  S8_100T: {
    S8_WORLDS: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Sion', 'Ornn', 'Gangplank', 'Gnar'],
        Jungle: ['Gragas', 'XinZhao', 'Taliyah', 'Nocturne', 'Olaf'],
        Mid: ['Lissandra', 'Ryze', 'Malzahar', 'Corki', 'Galio'],
        ADC: ['Sivir', 'Xayah', 'Kaisa', 'Jhin'],
        Support: ['Braum', 'Alistar', 'Rakan', 'TahmKench', 'Thresh', 'Leona'],
      },
      bench: {
        'Cody Sun': ['Tristana', 'Kaisa', 'Xayah', 'Varus', 'Ezreal'],
        Levi: ['Khazix', 'LeeSin', 'Graves', 'Nocturne', 'Camille'],
        Brandini: ['Ornn', 'Sion', 'Gnar'],
      },
    },
  },

  // ── NA LCS: 100 Thieves（春季 Meteos／Cody Sun，2 赛段）──
  S8_100T_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Ornn', 'Gnar', 'Gangplank', 'Sion', 'Camille', 'Chogath'],
        Jungle: ['Zac', 'Sejuani', 'Skarner', 'JarvanIV', 'Olaf', 'Khazix'],
        Mid: ['Ryze', 'Malzahar', 'Galio', 'Azir', 'Taliyah'],
        ADC: ['Tristana', 'Varus', 'Caitlyn', 'Xayah', 'Ezreal', 'Jhin'],
        Support: ['Braum', 'TahmKench', 'Alistar', 'Rakan', 'Thresh', 'Morgana'],
      },
      bench: {
        Levi: ['Khazix', 'LeeSin', 'Graves', 'Nocturne', 'Rengar'],
        Rikara: ['Varus', 'Jhin', 'Xayah'],
        Brandini: ['Ornn', 'Sion', 'Gnar'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Gangplank', 'Gnar', 'Camille', 'Chogath'],
        Jungle: ['Zac', 'Sejuani', 'Skarner', 'Trundle', 'Olaf', 'Gragas'],
        Mid: ['Ryze', 'Malzahar', 'Galio', 'Azir', 'Orianna'],
        ADC: ['Tristana', 'Kaisa', 'Xayah', 'Varus', 'Caitlyn', 'Ezreal'],
        Support: ['Braum', 'TahmKench', 'Alistar', 'Rakan', 'Morgana', 'Thresh'],
      },
      bench: {
        Levi: ['Khazix', 'LeeSin', 'Graves', 'Nocturne', 'Olaf'],
        Rikara: ['Kaisa', 'Varus', 'Jhin'],
        Brandini: ['Ornn', 'Sion', 'Gnar'],
      },
    },
  },
});
