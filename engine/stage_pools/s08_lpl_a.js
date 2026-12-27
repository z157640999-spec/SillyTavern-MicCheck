/**
 * S8（2018）LPL A 组（三大世界赛豪门）6 支战队预设的赛段级精修英雄池。
 * 覆盖预设：S8_IG（3 赛段）/ S8_IG_SPRING（2 赛段）/ S8_RNG（3 赛段）/ S8_RNG_SPRING（3 赛段）/ S8_EDG（3 赛段）/ S8_EDG_SPRING（2 赛段）
 * 规则：
 * - 每位首发与替补的英雄数量严格匹配 getSignaturePoolCap(ovr)（95+→7, 90–94→6, 85–89→5, 80–84→4, 75–79→3, 70–74→2, <70→1）。
 * - 全部处于当期赛段 buildStageChampionPool(champions, stage) 的 AVAILABLE 池、零重复、第 1 位为头号招牌。
 * - 严格防穿越：8.4 无 Kaisa/Pyke/Neeko；8.6/8.8 无 Pyke/Neeko；全 S8 无 Neeko 及 S9+ 英雄（Sylas/Yuumi/Qiyana/Senna/Aphelios）。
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

export const STAGE_POOLS_S08_LPL_A = deepFreeze({
  // ── Invictus Gaming（夏/季后/世界赛·仁川登峰造极）──
  S8_IG: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Jayce', 'Aatrox', 'Camille', 'Fiora', 'Vladimir', 'Irelia', 'Gangplank'],
        Jungle: ['Camille', 'Taliyah', 'XinZhao', 'Gragas', 'LeeSin', 'Zac'],
        Mid: ['Leblanc', 'Syndra', 'Irelia', 'Zoe', 'Orianna', 'Galio', 'Ryze'],
        ADC: ['Kaisa', 'Xayah', 'Lucian', 'Ezreal', 'Draven', 'Sivir'],
        Support: ['Rakan', 'Alistar', 'TahmKench', 'Braum', 'Thresh'],
      },
      bench: {
        Duke: ['Ornn', 'Gnar', 'Gangplank', 'Sion', 'Urgot'],
        West: ['Varus', 'Ezreal', 'Ashe'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Jayce', 'Akali', 'Irelia', 'Fiora', 'Camille', 'Sion'],
        Jungle: ['Camille', 'Gragas', 'XinZhao', 'LeeSin', 'Taliyah', 'JarvanIV'],
        Mid: ['Leblanc', 'Syndra', 'Akali', 'Irelia', 'Ryze', 'Orianna', 'Zoe'],
        ADC: ['Kaisa', 'Xayah', 'Draven', 'Lucian', 'Ezreal', 'Sivir'],
        Support: ['Rakan', 'Alistar', 'Braum', 'TahmKench', 'Leona'],
      },
      bench: {
        Duke: ['Ornn', 'Urgot', 'Sion', 'Gnar', 'Gangplank'],
        West: ['Varus', 'Ashe', 'Ezreal'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Aatrox', 'Jayce', 'Irelia', 'Fiora', 'Akali', 'Sion', 'Camille'],
        Jungle: ['Camille', 'Gragas', 'XinZhao', 'LeeSin', 'JarvanIV', 'Taliyah'],
        Mid: ['Leblanc', 'Lissandra', 'Irelia', 'Syndra', 'Akali', 'Jayce', 'Orianna'],
        ADC: ['Kaisa', 'Xayah', 'Draven', 'Lucian', 'Ezreal', 'Sivir'],
        Support: ['Rakan', 'Alistar', 'Braum', 'Leona', 'TahmKench'],
      },
      bench: {
        Duke: ['Ornn', 'Urgot', 'Sion', 'Gnar', 'Gangplank'],
        West: ['Varus', 'Ezreal', 'Ashe'],
      },
    },
  },

  // ── Invictus Gaming（春/季后·18连胜常规赛）──
  S8_IG_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Jayce', 'Vladimir', 'Camille', 'Fiora', 'Gnar', 'Gangplank'],
        Jungle: ['JarvanIV', 'Sejuani', 'Zac', 'Camille', 'LeeSin', 'Khazix'],
        Mid: ['Orianna', 'Syndra', 'Azir', 'Taliyah', 'Ryze', 'Zoe', 'Galio'],
        ADC: ['Xayah', 'Draven', 'Varus', 'Ezreal', 'Tristana', 'Caitlyn'],
        Support: ['Rakan', 'Braum', 'TahmKench', 'Alistar', 'Taric'],
      },
      bench: {
        Duke: ['Ornn', 'Gnar', 'Gangplank', 'Sion', 'Chogath'],
        West: ['Varus', 'Ashe', 'Caitlyn'],
        Kid: ['Gragas', 'JarvanIV', 'Sejuani'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Vladimir', 'Jayce', 'Camille', 'Fiora', 'Gangplank', 'Sion'],
        Jungle: ['Zac', 'Sejuani', 'Gragas', 'Olaf', 'Camille', 'JarvanIV'],
        Mid: ['Orianna', 'Syndra', 'Ryze', 'Azir', 'Taliyah', 'Swain', 'Galio'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Draven', 'Ezreal', 'Caitlyn'],
        Support: ['Rakan', 'TahmKench', 'Braum', 'Alistar', 'Thresh'],
      },
      bench: {
        Duke: ['Ornn', 'Sion', 'Gangplank', 'Gnar', 'Chogath'],
        West: ['Varus', 'Caitlyn', 'Ashe'],
        Kid: ['Gragas', 'Sejuani', 'JarvanIV'],
      },
    },
  },

  // ── Royal Never Give Up（夏/季后/世界赛）──
  S8_RNG: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Ornn', 'Sion', 'Chogath', 'Shen', 'Gnar', 'Urgot'],
        Jungle: ['Trundle', 'Camille', 'Gragas', 'Sejuani', 'XinZhao', 'JarvanIV'],
        Mid: ['Zoe', 'Galio', 'Ryze', 'Leblanc', 'Vladimir', 'Sion'],
        ADC: ['Kaisa', 'Ezreal', 'Lucian', 'Xayah', 'Varus', 'Vayne', 'Sivir'],
        Support: ['Rakan', 'Alistar', 'Shen', 'Morgana', 'TahmKench', 'Braum', 'Thresh'],
      },
      bench: {
        Zz1tai: ['Swain', 'Vladimir', 'Camille', 'Ornn'],
        Mlxg: ['Nocturne', 'Camille', 'JarvanIV', 'LeeSin', 'Olaf', 'Sejuani'],
        Able: ['Kaisa', 'Vladimir', 'Ezreal', 'Xayah'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Ornn', 'Urgot', 'Sion', 'Chogath', 'Shen', 'Gnar'],
        Jungle: ['Trundle', 'Gragas', 'Camille', 'Sejuani', 'XinZhao', 'LeeSin'],
        Mid: ['Ryze', 'Galio', 'Zoe', 'Leblanc', 'Lissandra', 'Sion'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Ezreal', 'Sivir', 'Vayne', 'Ashe'],
        Support: ['Alistar', 'Rakan', 'Braum', 'TahmKench', 'Shen', 'Morgana', 'Thresh'],
      },
      bench: {
        Zz1tai: ['Swain', 'Camille', 'Ornn', 'Vladimir'],
        Mlxg: ['Olaf', 'Nocturne', 'Camille', 'JarvanIV', 'LeeSin', 'Sejuani'],
        Able: ['Kaisa', 'Xayah', 'Ezreal', 'Varus'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Ornn', 'Sion', 'Urgot', 'Chogath', 'Shen', 'Gnar'],
        Jungle: ['Camille', 'Trundle', 'Gragas', 'XinZhao', 'JarvanIV', 'LeeSin'],
        Mid: ['Lissandra', 'Galio', 'Sion', 'Ryze', 'Leblanc', 'Zoe'],
        ADC: ['Kaisa', 'Xayah', 'Lucian', 'Sivir', 'Ezreal', 'Vayne', 'Ashe'],
        Support: ['Alistar', 'Rakan', 'Braum', 'TahmKench', 'Shen', 'Thresh', 'Morgana'],
      },
      bench: {
        Zz1tai: ['Camille', 'Swain', 'Ornn', 'Vladimir'],
        Mlxg: ['JarvanIV', 'LeeSin', 'Olaf', 'Nocturne', 'Camille', 'Sejuani'],
        Able: ['Kaisa', 'Xayah', 'Ezreal', 'Lucian'],
      },
    },
  },

  // ── Royal Never Give Up（春/季后/巴黎 MSI 冠军）──
  S8_RNG_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Ornn', 'Sion', 'Chogath', 'Gnar', 'Shen', 'Vladimir'],
        Jungle: ['Sejuani', 'Skarner', 'JarvanIV', 'Olaf', 'Khazix', 'LeeSin'],
        Mid: ['Ryze', 'Sion', 'Galio', 'Zoe', 'Vladimir', 'Syndra'],
        ADC: ['Ezreal', 'Caitlyn', 'Xayah', 'Varus', 'KogMaw', 'Tristana', 'Vayne'],
        Support: ['Braum', 'TahmKench', 'Alistar', 'Rakan', 'Shen', 'Morgana'],
      },
      bench: {
        Zz1tai: ['Vladimir', 'Camille', 'Swain', 'Ornn'],
        Mlxg: ['JarvanIV', 'Sejuani', 'Olaf', 'LeeSin', 'Camille', 'Nocturne'],
        Able: ['Ezreal', 'Xayah', 'Varus', 'KogMaw'],
        Y4: ['Varus', 'Caitlyn', 'Ezreal'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Chogath', 'Shen', 'Vladimir', 'Gnar'],
        Jungle: ['Trundle', 'Sejuani', 'Skarner', 'Olaf', 'Gragas', 'Camille'],
        Mid: ['Ryze', 'Sion', 'Galio', 'Vladimir', 'Zoe', 'Taliyah'],
        ADC: ['Kaisa', 'Ezreal', 'Caitlyn', 'Xayah', 'Varus', 'KogMaw', 'Vayne'],
        Support: ['TahmKench', 'Braum', 'Rakan', 'Morgana', 'Alistar', 'Thresh'],
      },
      bench: {
        Zz1tai: ['Swain', 'Ornn', 'Vladimir', 'Camille'],
        Mlxg: ['Olaf', 'JarvanIV', 'Sejuani', 'Nocturne', 'LeeSin', 'Camille'],
        Able: ['Kaisa', 'Ezreal', 'Xayah', 'KogMaw'],
        Y4: ['Varus', 'Caitlyn', 'Ezreal'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Ornn', 'Sion', 'Chogath', 'Shen', 'Vladimir', 'Gnar'],
        Jungle: ['Trundle', 'Sejuani', 'Skarner', 'Olaf', 'Gragas', 'LeeSin'],
        Mid: ['Vladimir', 'Ryze', 'Sion', 'Galio', 'Zoe', 'Leblanc'],
        ADC: ['Kaisa', 'Ezreal', 'Caitlyn', 'Xayah', 'Varus', 'KogMaw', 'Tristana'],
        Support: ['Rakan', 'TahmKench', 'Morgana', 'Braum', 'Alistar', 'Thresh'],
      },
      bench: {
        Zz1tai: ['Vladimir', 'Camille', 'Ornn', 'Swain'],
        Mlxg: ['JarvanIV', 'Olaf', 'Sejuani', 'Camille', 'LeeSin', 'Nocturne'],
        Able: ['Kaisa', 'Ezreal', 'KogMaw', 'Xayah'],
        Y4: ['Ezreal', 'Caitlyn', 'Varus'],
      },
    },
  },

  // ── EDward Gaming（夏/季后/冒泡赛/世界赛）──
  S8_EDG: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Darius', 'Kennen', 'Gragas', 'Ornn', 'Aatrox'],
        Jungle: ['Kindred', 'Camille', 'Taliyah', 'XinZhao', 'Gragas'],
        Mid: ['Ryze', 'Irelia', 'Leblanc', 'Zoe', 'Azir', 'Syndra'],
        ADC: ['Kaisa', 'Lucian', 'Ezreal', 'Varus', 'Xayah', 'Ashe'],
        Support: ['Rakan', 'TahmKench', 'Shen', 'Fiddlesticks', 'Alistar', 'Morgana'],
      },
      bench: {
        Clearlove: ['Trundle', 'Sejuani', 'Gragas', 'Nocturne', 'Skarner'],
        Hope: ['Kaisa', 'Ezreal', 'Varus'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Kennen', 'Ornn', 'Urgot', 'Aatrox', 'Gragas'],
        Jungle: ['Camille', 'Kindred', 'LeeSin', 'XinZhao', 'Gragas'],
        Mid: ['Ryze', 'Akali', 'Irelia', 'Leblanc', 'Syndra', 'Orianna'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Ashe', 'Ezreal', 'Tristana'],
        Support: ['Alistar', 'Rakan', 'TahmKench', 'Braum', 'Shen', 'Leona'],
      },
      bench: {
        Clearlove: ['Trundle', 'Gragas', 'Sejuani', 'Olaf', 'Skarner'],
        Hope: ['Kaisa', 'Varus', 'Xayah'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Ornn', 'Urgot', 'Aatrox', 'Kennen', 'Sion'],
        Jungle: ['XinZhao', 'Camille', 'LeeSin', 'Gragas', 'Kindred'],
        Mid: ['Leblanc', 'Akali', 'Irelia', 'Lissandra', 'Syndra', 'Ryze'],
        ADC: ['Kaisa', 'Xayah', 'Lucian', 'Sivir', 'Tristana', 'Varus'],
        Support: ['Alistar', 'Rakan', 'TahmKench', 'Braum', 'Leona', 'Thresh'],
      },
      bench: {
        Clearlove: ['Gragas', 'Trundle', 'Sejuani', 'Nocturne', 'XinZhao'],
        Hope: ['Kaisa', 'Xayah', 'Varus'],
      },
    },
  },

  // ── EDward Gaming（春/季后）──
  S8_EDG_SPRING: {
    S8_SPRING_REG: {
      players: {
        Top: ['Chogath', 'Sion', 'Ornn', 'Gnar'],
        Jungle: ['Sejuani', 'JarvanIV', 'Zac', 'Khazix'],
        Mid: ['Azir', 'Ryze', 'Taliyah', 'Zoe', 'Malzahar', 'Galio'],
        ADC: ['Varus', 'Caitlyn', 'Ezreal', 'Xayah', 'KogMaw'],
        Support: ['TahmKench', 'Braum', 'Alistar', 'Rakan', 'Shen', 'Thresh'],
      },
      bench: {
        Clearlove: ['Sejuani', 'Skarner', 'Zac', 'JarvanIV', 'Gragas'],
        Mole: ['Ryze', 'Zoe', 'Yasuo', 'Irelia'],
        Hope: ['Varus', 'Ezreal', 'Xayah'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Chogath', 'Gnar'],
        Jungle: ['Sejuani', 'Zac', 'Olaf', 'Khazix'],
        Mid: ['Ryze', 'Azir', 'Taliyah', 'Swain', 'Cassiopeia', 'Malzahar'],
        ADC: ['Kaisa', 'Varus', 'Caitlyn', 'Ezreal', 'Xayah'],
        Support: ['TahmKench', 'Braum', 'Rakan', 'Alistar', 'Morgana', 'Thresh'],
      },
      bench: {
        Clearlove: ['Sejuani', 'Trundle', 'Skarner', 'Gragas', 'Olaf'],
        Mole: ['Ryze', 'Zoe', 'Irelia', 'Yasuo'],
        Hope: ['Varus', 'Xayah', 'Kaisa'],
      },
    },
  },
});
