/**
 * S8（2018）LCK B 组 7 支战队世界书赛段英雄池精修表
 * 覆盖预设：
 * - S8_SKT（4 赛段：SPRING_REG / SPRING_PO / SUMMER_REG / SUMMER_PO）
 * - S8_ROX（3 赛段：SPRING_REG / SPRING_PO / MSI）
 * - S8_HLE（3 赛段：SUMMER_REG / SUMMER_PO / WORLDS）
 * - S8_JAG（6 赛段：全 S8）
 * - S8_MVP（6 赛段：全 S8）
 * - S8_BBQ（6 赛段：全 S8）
 * - S8_KDM（3 赛段：SPRING_REG / SPRING_PO / MSI）
 *
 * 严格遵循：
 * - OVR → 英雄池数量上限：ovr >= 95 ? 7 : Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 *   95+→7 / 90–94→6 / 85–89→5 / 80–84→4 / 75–79→3 / 70–74→2 / <70→1
 * - 严格防穿越：
 *   - S8_SPRING_REG（8.4）：无 Kaisa / Pyke / Neeko 及 S9+ 英雄；未重做 Irelia(8.7)/Akali(8.15)/Aatrox(8.13) 及未回调 Leblanc(8.8) 不入核心池
 *   - S8_SPRING_PO（8.6）/ S8_MSI（8.8）：开放 Kaisa；无 Pyke / Neeko 及 S9+ 英雄
 *   - S8_SUMMER_REG（8.13）：开放 Pyke / 重做 Aatrox / 法核下路；无重做 Akali(8.15) 与 Neeko
 *   - S8_SUMMER_PO（8.16）/ S8_WORLDS（8.19）：开放重做 Akali / 暴击 AD 回暖；无 Neeko 及 S9+ 英雄
 * - 每位选手第 1 位为当期头号绝活，贴合 2018 LCK 史实与版本演进。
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

export const STAGE_POOLS_S08_LCK_B = deepFreeze({
  S8_SKT: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gangplank', 'Gnar', 'Ornn', 'Darius'],
        Jungle: ['Sejuani', 'JarvanIV', 'Zac', 'Skarner', 'Gragas'],
        Mid: ['Ryze', 'Azir', 'Galio', 'Zoe', 'Swain', 'Cassiopeia', 'Orianna'],
        ADC: ['Ezreal', 'Varus', 'Xayah', 'Kalista', 'Caitlyn', 'Tristana'],
        Support: ['Braum', 'TahmKench', 'Rakan', 'Alistar', 'Thresh'],
      },
      bench: {
        Untara: ['Gnar', 'Ornn', 'Shen', 'Maokai'],
        Blossom: ['JarvanIV', 'Zac', 'Sejuani', 'Khazix'],
        Pirean: ['Galio', 'Orianna', 'Swain', 'Ryze'],
        Leo: ['Ezreal', 'Varus', 'Xayah'],
        Wolf: ['Alistar', 'Braum', 'TahmKench', 'Rakan', 'Taric'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Gangplank', 'Ornn', 'Swain', 'Darius'],
        Jungle: ['Trundle', 'Sejuani', 'Olaf', 'Skarner', 'Gragas'],
        Mid: ['Swain', 'Ryze', 'Galio', 'Azir', 'Cassiopeia', 'Zoe', 'Taliyah'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Ezreal', 'Caitlyn', 'KogMaw'],
        Support: ['TahmKench', 'Braum', 'Rakan', 'Alistar', 'Morgana'],
      },
      bench: {
        Untara: ['Ornn', 'Sion', 'Shen', 'Gnar'],
        Blossom: ['Olaf', 'Sejuani', 'Khazix', 'Gragas'],
        Pirean: ['Swain', 'Galio', 'Orianna', 'Ryze'],
        Leo: ['Kaisa', 'Ezreal', 'Varus'],
        Wolf: ['TahmKench', 'Alistar', 'Braum', 'Rakan', 'Morgana'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Darius', 'Gangplank', 'DrMundo'],
        Jungle: ['Trundle', 'Sejuani', 'Kindred', 'Nocturne', 'Camille'],
        Mid: ['Zoe', 'Irelia', 'Galio', 'Leblanc', 'Ryze', 'Yasuo', 'Swain'],
        ADC: ['Kaisa', 'Ezreal', 'Lucian', 'Swain', 'Vladimir', 'Xayah'],
        Support: ['Rakan', 'Alistar', 'Shen', 'TahmKench', 'Pyke'],
      },
      bench: {
        Untara: ['DrMundo', 'Ornn', 'Aatrox', 'Shen'],
        Blossom: ['Trundle', 'Camille', 'Kindred', 'Sejuani'],
        Pirean: ['Orianna', 'Galio', 'Lulu', 'Swain'],
        Leo: ['Kaisa', 'Ezreal', 'Lucian'],
        Wolf: ['Alistar', 'Rakan', 'TahmKench', 'Shen', 'Braum'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Urgot', 'Ornn', 'Gangplank'],
        Jungle: ['Gragas', 'Trundle', 'Sejuani', 'Kindred', 'Olaf'],
        Mid: ['Akali', 'Irelia', 'Ryze', 'Leblanc', 'Galio', 'Zoe', 'Lissandra'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Ezreal', 'Tristana', 'Ashe'],
        Support: ['Alistar', 'Braum', 'TahmKench', 'Rakan', 'Leona'],
      },
      bench: {
        Untara: ['Ornn', 'Urgot', 'Sion', 'Aatrox'],
        Blossom: ['Gragas', 'Kindred', 'Camille', 'Olaf'],
        Pirean: ['Orianna', 'Galio', 'Ryze', 'Lissandra'],
        Leo: ['Kaisa', 'Varus', 'Ezreal'],
        Wolf: ['Alistar', 'TahmKench', 'Braum', 'Rakan', 'Shen'],
      },
    },
  },

  S8_ROX: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gnar', 'Ornn', 'Sion', 'Gangplank'],
        Jungle: ['Sejuani', 'Skarner', 'JarvanIV', 'Zac'],
        Mid: ['Azir', 'Taliyah', 'Ryze', 'Zoe'],
        ADC: ['Varus', 'Ezreal', 'Xayah', 'Kalista'],
        Support: ['TahmKench', 'Braum', 'Alistar', 'Rakan'],
      },
      bench: {
        Mightybear: ['Sejuani', 'JarvanIV', 'Zac'],
        Kuzan: ['Orianna', 'Azir', 'Taliyah', 'Ryze'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Swain', 'Gangplank'],
        Jungle: ['Skarner', 'Trundle', 'Olaf', 'Sejuani'],
        Mid: ['Azir', 'Swain', 'Ryze', 'Taliyah'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Caitlyn'],
        Support: ['TahmKench', 'Braum', 'Rakan', 'Morgana'],
      },
      bench: {
        Mightybear: ['Sejuani', 'Gragas', 'Trundle'],
        Kuzan: ['Azir', 'Orianna', 'Swain', 'Taliyah'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Ornn', 'Camille', 'Vladimir', 'Sion'],
        Jungle: ['Trundle', 'Olaf', 'Graves', 'Skarner'],
        Mid: ['Irelia', 'Zoe', 'Taliyah', 'Leblanc'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'KogMaw'],
        Support: ['Rakan', 'TahmKench', 'Morgana', 'Braum'],
      },
      bench: {
        Mightybear: ['Trundle', 'Gragas', 'Sejuani'],
        Kuzan: ['Taliyah', 'Swain', 'Ryze', 'Galio'],
      },
    },
  },

  S8_HLE: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Ornn', 'Gangplank', 'DrMundo'],
        Jungle: ['Trundle', 'Kindred', 'Sejuani', 'Graves'],
        Mid: ['Zoe', 'Irelia', 'Ryze', 'Galio'],
        ADC: ['Kaisa', 'Ezreal', 'Varus', 'Swain'],
        Support: ['Alistar', 'TahmKench', 'Rakan', 'Shen'],
      },
      bench: {
        Mightybear: ['Trundle', 'Sejuani', 'Camille'],
        Kuzan: ['Orianna', 'Galio', 'Azir', 'Swain'],
        Clever: ['Kaisa', 'Ezreal', 'Lucian'],
        Asper: ['Alistar', 'Rakan', 'TahmKench'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Ornn', 'Gangplank'],
        Jungle: ['Gragas', 'Trundle', 'Kindred', 'Olaf'],
        Mid: ['Ryze', 'Zoe', 'Akali', 'Irelia'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Ezreal'],
        Support: ['Alistar', 'TahmKench', 'Braum', 'Rakan'],
      },
      bench: {
        Mightybear: ['Sejuani', 'Gragas', 'Trundle'],
        Kuzan: ['Orianna', 'Galio', 'Ryze', 'Malzahar'],
        Clever: ['Kaisa', 'Varus', 'Xayah'],
        Asper: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Sion', 'Ornn'],
        Jungle: ['XinZhao', 'Gragas', 'Camille', 'Nocturne'],
        Mid: ['Leblanc', 'Irelia', 'Lissandra', 'Ryze'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Varus'],
        Support: ['Alistar', 'Rakan', 'Braum', 'TahmKench'],
      },
      bench: {
        Mightybear: ['Gragas', 'JarvanIV', 'Olaf'],
        Kuzan: ['Lissandra', 'Azir', 'Galio', 'Swain'],
        Clever: ['Kaisa', 'Xayah', 'Sivir'],
        Asper: ['Alistar', 'Braum', 'Rakan'],
      },
    },
  },

  S8_JAG: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gnar', 'Ornn', 'Gangplank', 'Camille'],
        Jungle: ['Sejuani', 'JarvanIV', 'Zac', 'Skarner'],
        Mid: ['Azir', 'Orianna', 'Ryze', 'Galio'],
        ADC: ['Sivir', 'Ezreal', 'Caitlyn', 'KogMaw', 'Xayah'],
        Support: ['TahmKench', 'Braum', 'Alistar', 'Rakan'],
      },
      bench: {
        KaKAO: ['LeeSin', 'Sejuani', 'JarvanIV', 'Khazix'],
        Justice: ['Orianna', 'Galio', 'Taliyah'],
        Nova: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Gangplank', 'Sion', 'Camille'],
        Jungle: ['Sejuani', 'Trundle', 'Gragas', 'Olaf'],
        Mid: ['Azir', 'Swain', 'Ryze', 'Orianna'],
        ADC: ['Kaisa', 'Sivir', 'Xayah', 'Caitlyn', 'KogMaw'],
        Support: ['TahmKench', 'Braum', 'Morgana', 'Rakan'],
      },
      bench: {
        KaKAO: ['Sejuani', 'Gragas', 'Trundle', 'LeeSin'],
        Justice: ['Orianna', 'Swain', 'Galio'],
        Nova: ['Braum', 'TahmKench', 'Rakan'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Ornn', 'Camille', 'Gangplank', 'Sion'],
        Jungle: ['Trundle', 'Graves', 'Sejuani', 'Olaf'],
        Mid: ['Zoe', 'Taliyah', 'Ryze', 'Swain'],
        ADC: ['Kaisa', 'Ezreal', 'Sivir', 'KogMaw', 'Xayah'],
        Support: ['TahmKench', 'Braum', 'Rakan', 'Morgana'],
      },
      bench: {
        KaKAO: ['Trundle', 'Graves', 'LeeSin', 'Sejuani'],
        Justice: ['Taliyah', 'Swain', 'Galio'],
        Nova: ['Rakan', 'Braum', 'TahmKench'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Ornn', 'Gangplank', 'Camille'],
        Jungle: ['Trundle', 'Sejuani', 'Taliyah', 'Kindred'],
        Mid: ['Zoe', 'Galio', 'Orianna', 'Irelia'],
        ADC: ['Kaisa', 'Ezreal', 'Sivir', 'Xayah', 'Lucian'],
        Support: ['TahmKench', 'Rakan', 'Shen', 'Alistar'],
      },
      bench: {
        KaKAO: ['Trundle', 'Sejuani', 'Nocturne', 'Camille'],
        Justice: ['Galio', 'Orianna', 'Zoe'],
        Nova: ['Rakan', 'Alistar', 'TahmKench'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Ornn', 'Gangplank'],
        Jungle: ['Gragas', 'Trundle', 'Sejuani', 'Olaf'],
        Mid: ['Ryze', 'Zoe', 'Orianna', 'Galio'],
        ADC: ['Kaisa', 'Sivir', 'Xayah', 'Ezreal', 'Varus'],
        Support: ['TahmKench', 'Braum', 'Alistar', 'Rakan'],
      },
      bench: {
        KaKAO: ['Gragas', 'Trundle', 'LeeSin', 'Sejuani'],
        Justice: ['Orianna', 'Galio', 'Ryze'],
        Nova: ['Alistar', 'Braum', 'Rakan'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Sion', 'Ornn'],
        Jungle: ['XinZhao', 'Gragas', 'LeeSin', 'Camille'],
        Mid: ['Lissandra', 'Azir', 'Ryze', 'Syndra'],
        ADC: ['Sivir', 'Kaisa', 'Xayah', 'Ezreal', 'Varus'],
        Support: ['TahmKench', 'Braum', 'Alistar', 'Rakan'],
      },
      bench: {
        KaKAO: ['LeeSin', 'XinZhao', 'Gragas', 'Nocturne'],
        Justice: ['Galio', 'Lissandra', 'Syndra'],
        Nova: ['Alistar', 'Rakan', 'Braum'],
      },
    },
  },

  S8_MVP: {
    S8_SPRING_REG: {
      players: {
        Top: ['Sion', 'Ornn', 'Chogath', 'Maokai'],
        Jungle: ['Sejuani', 'Zac', 'JarvanIV', 'Skarner'],
        Mid: ['Galio', 'Orianna', 'Ryze', 'Azir'],
        ADC: ['Ezreal', 'Varus', 'Xayah', 'Kalista'],
        Support: ['Alistar', 'Braum', 'TahmKench', 'Rakan'],
      },
      bench: {
        MaHa: ['Varus', 'Ashe', 'Ezreal'],
        Motive: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Sion', 'Ornn', 'Shen', 'Chogath'],
        Jungle: ['Sejuani', 'Gragas', 'Trundle', 'Olaf'],
        Mid: ['Galio', 'Swain', 'Ryze', 'Orianna'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Ezreal'],
        Support: ['Alistar', 'TahmKench', 'Braum', 'Morgana'],
      },
      bench: {
        MaHa: ['Varus', 'Ashe', 'Kaisa'],
        Motive: ['Braum', 'TahmKench', 'Rakan'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Ornn', 'Sion', 'Chogath', 'Shen'],
        Jungle: ['Trundle', 'Olaf', 'Sejuani', 'Zac'],
        Mid: ['Galio', 'Taliyah', 'Ryze', 'Swain'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'Caitlyn'],
        Support: ['Rakan', 'TahmKench', 'Braum', 'Morgana'],
      },
      bench: {
        MaHa: ['Ezreal', 'Varus', 'Kaisa'],
        Motive: ['Rakan', 'TahmKench', 'Braum'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Ornn', 'DrMundo', 'Gnar'],
        Jungle: ['Trundle', 'Sejuani', 'Camille', 'Nocturne'],
        Mid: ['Galio', 'Zoe', 'Irelia', 'Orianna'],
        ADC: ['Kaisa', 'Ezreal', 'Lucian', 'Swain'],
        Support: ['Alistar', 'Rakan', 'Shen', 'TahmKench'],
      },
      bench: {
        MaHa: ['Ezreal', 'Varus', 'Lucian'],
        Motive: ['Alistar', 'Rakan', 'TahmKench'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Urgot', 'Sion', 'Ornn', 'Aatrox'],
        Jungle: ['Gragas', 'Trundle', 'Sejuani', 'Olaf'],
        Mid: ['Galio', 'Ryze', 'Zoe', 'Orianna'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Ezreal'],
        Support: ['Alistar', 'Braum', 'TahmKench', 'Rakan'],
      },
      bench: {
        MaHa: ['Varus', 'Ashe', 'Sivir'],
        Motive: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Sion', 'Urgot', 'Ornn', 'Aatrox'],
        Jungle: ['Gragas', 'XinZhao', 'Nocturne', 'JarvanIV'],
        Mid: ['Galio', 'Lissandra', 'Ryze', 'Syndra'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Varus'],
        Support: ['Alistar', 'Braum', 'Rakan', 'Leona'],
      },
      bench: {
        MaHa: ['Sivir', 'Varus', 'Ezreal'],
        Motive: ['Alistar', 'Braum', 'Rakan'],
      },
    },
  },

  S8_BBQ: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gnar', 'Ornn', 'Gangplank', 'Sion'],
        Jungle: ['Sejuani', 'Zac', 'Skarner', 'JarvanIV'],
        Mid: ['Ryze', 'Azir', 'Zoe', 'Orianna'],
        ADC: ['Varus', 'Ezreal', 'Xayah', 'Kalista'],
        Support: ['Alistar', 'Rakan', 'Thresh', 'Braum'],
      },
      bench: {
        Bono: ['Sejuani', 'JarvanIV', 'Zac'],
        Aries: ['Ezreal', 'Varus', 'Xayah'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Gangplank', 'Camille'],
        Jungle: ['Sejuani', 'Gragas', 'Trundle', 'Olaf'],
        Mid: ['Ryze', 'Swain', 'Azir', 'Zoe'],
        ADC: ['Kaisa', 'Varus', 'Xayah', 'Ezreal'],
        Support: ['Rakan', 'Alistar', 'Thresh', 'Morgana'],
      },
      bench: {
        Bono: ['Trundle', 'Gragas', 'Sejuani'],
        Aries: ['Kaisa', 'Ezreal', 'Xayah'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Ornn', 'Camille', 'Gangplank', 'Gnar'],
        Jungle: ['Trundle', 'Graves', 'Olaf', 'Sejuani'],
        Mid: ['Zoe', 'Irelia', 'Ryze', 'Leblanc'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'Varus'],
        Support: ['Rakan', 'Alistar', 'Morgana', 'Thresh'],
      },
      bench: {
        Bono: ['Trundle', 'Olaf', 'Graves'],
        Aries: ['Kaisa', 'Ezreal', 'Xayah'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Ornn', 'DrMundo', 'Camille'],
        Jungle: ['Trundle', 'Sejuani', 'Kindred', 'Camille'],
        Mid: ['Zoe', 'Irelia', 'Leblanc', 'Galio'],
        ADC: ['Varus', 'Kaisa', 'Ezreal', 'Swain'],
        Support: ['Rakan', 'Alistar', 'Pyke', 'Shen'],
      },
      bench: {
        Bono: ['Trundle', 'Kindred', 'Graves'],
        Aries: ['Kaisa', 'Ezreal', 'Lucian'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Ornn', 'Gangplank'],
        Jungle: ['Gragas', 'Trundle', 'Sejuani', 'Kindred'],
        Mid: ['Ryze', 'Zoe', 'Akali', 'Irelia'],
        ADC: ['Varus', 'Kaisa', 'Xayah', 'Ashe'],
        Support: ['Alistar', 'Rakan', 'Leona', 'Thresh'],
      },
      bench: {
        Bono: ['Gragas', 'Trundle', 'Kindred'],
        Aries: ['Kaisa', 'Varus', 'Xayah'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Sion', 'Ornn'],
        Jungle: ['Gragas', 'XinZhao', 'Camille', 'Olaf'],
        Mid: ['Leblanc', 'Irelia', 'Akali', 'Syndra'],
        ADC: ['Sivir', 'Varus', 'Kaisa', 'Xayah'],
        Support: ['Alistar', 'Rakan', 'Leona', 'Thresh'],
      },
      bench: {
        Bono: ['XinZhao', 'Gragas', 'Kindred'],
        Aries: ['Kaisa', 'Xayah', 'Varus'],
      },
    },
  },

  S8_KDM: {
    S8_SPRING_REG: {
      players: {
        Top: ['Ornn', 'Gnar', 'Sion', 'Gangplank'],
        Jungle: ['Sejuani', 'JarvanIV', 'Skarner'],
        Mid: ['Azir', 'Ryze', 'Orianna', 'Galio'],
        ADC: ['Varus', 'Ezreal', 'Xayah', 'Kalista'],
        Support: ['TahmKench', 'Braum', 'Alistar'],
      },
      bench: {
        'U Jun': ['Sejuani', 'JarvanIV', 'Khazix'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Gangplank', 'Swain'],
        Jungle: ['Sejuani', 'Gragas', 'Trundle'],
        Mid: ['Azir', 'Swain', 'Ryze', 'Orianna'],
        ADC: ['Kaisa', 'Varus', 'Ezreal', 'Xayah'],
        Support: ['TahmKench', 'Braum', 'Rakan'],
      },
      bench: {
        'U Jun': ['Sejuani', 'Gragas', 'Khazix'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Ornn', 'Sion', 'Camille', 'Gangplank'],
        Jungle: ['Trundle', 'Graves', 'Sejuani'],
        Mid: ['Zoe', 'Taliyah', 'Ryze', 'Swain'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'Caitlyn'],
        Support: ['Rakan', 'TahmKench', 'Braum'],
      },
      bench: {
        'U Jun': ['Trundle', 'Khazix', 'Sejuani'],
      },
    },
  },
});
