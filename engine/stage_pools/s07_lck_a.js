/**
 * S7（2017）LCK A 组（四大豪门）世界书赛段英雄池精修表
 * 覆盖预设：S7_SKT（6 赛段）、S7_SSG（5 赛段）、S7_KT（4 赛段）、S7_LZ（3 赛段）
 *
 * 严格遵循：
 * - OVR -> 英雄池数量：ovr >= 95 ? 7 : Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 *   95+→7 / 90–94→6 / 85–89→5 / 80–84→4 / 75–79→3 / 70–74→2 / <70→1
 * - 严格防穿越：
 *   S7_SPRING_REG (7.4) / S7_SPRING_PO (7.7) 无 Xayah/Rakan/Kayn/Ornn/Zoe
 *   S7_MSI        (7.8) 全局禁用 Xayah/Rakan，无 Kayn/Ornn/Zoe
 *   S7_SUMMER_REG (7.13) 无 Kayn/Ornn/Zoe
 *   S7_SUMMER_PO  (7.16) 无 Ornn/Zoe
 *   S7_WORLDS     (7.18) 全局禁用 Ornn，无 Zoe
 * - 每位选手第 1 位为当期头号绝活，严格贴合 S7 LCK 史实与版本演进（加里奥 7.6 重做 / 霞洛 7.13 解禁 / 炽热香炉体系）。
 */

const freezeDeep = (val) => {
  if (val && typeof val === 'object' && !Object.isFrozen(val)) {
    Object.freeze(val);
    for (const v of Object.values(val)) freezeDeep(v);
  }
  return val;
};

export const STAGE_POOLS_S07_LCK_A = freezeDeep({
  S7_SKT: {
    S7_SPRING_REG: {
      players: {
        Top: ['Rumble', 'Camille', 'Poppy', 'Fiora', 'Maokai', 'Jayce'],
        Jungle: ['LeeSin', 'Rengar', 'Graves', 'Elise', 'Khazix', 'RekSai'],
        Mid: ['Ryze', 'Leblanc', 'Orianna', 'Cassiopeia', 'Syndra', 'Corki', 'Taliyah'],
        ADC: ['Varus', 'Jhin', 'Ezreal', 'Ashe', 'Caitlyn'],
        Support: ['Karma', 'Lulu', 'Nami', 'Zyra', 'TahmKench', 'Thresh'],
      },
      bench: {
        Untara: ['Maokai', 'Shen', 'Gragas', 'Rumble'],
        Profit: ['Rumble', 'Maokai', 'Nautilus', 'Shen'],
        Blank: ['Graves', 'LeeSin', 'Elise', 'Rengar', 'Khazix'],
        Sky: ['Orianna', 'Viktor', 'Syndra', 'Taliyah'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Rumble', 'Gragas', 'Camille', 'Shen', 'Fiora', 'Kennen'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Rengar', 'Khazix', 'Olaf'],
        Mid: ['Leblanc', 'Orianna', 'Syndra', 'Ahri', 'Karma', 'Fizz', 'Ryze'],
        ADC: ['Ashe', 'Ezreal', 'Varus', 'Lucian', 'Caitlyn'],
        Support: ['Lulu', 'Karma', 'TahmKench', 'Nami', 'Braum', 'Thresh'],
      },
      bench: {
        Untara: ['Rumble', 'Shen', 'Gragas', 'Nautilus'],
        Profit: ['Rumble', 'Shen', 'Nautilus', 'Gragas'],
        Blank: ['Elise', 'Graves', 'LeeSin', 'Ivern', 'Olaf'],
        Sky: ['Orianna', 'Syndra', 'Taliyah', 'Karma'],
      },
    },
    S7_MSI: {
      players: {
        Top: ['Rumble', 'Galio', 'Gragas', 'Kennen', 'Shen', 'Fizz'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Rengar', 'Olaf', 'Ivern'],
        Mid: ['Orianna', 'Cassiopeia', 'Syndra', 'Ahri', 'Leblanc', 'Karma', 'Fizz'],
        ADC: ['Ashe', 'Caitlyn', 'Varus', 'Twitch', 'Ezreal'],
        Support: ['Lulu', 'Karma', 'Braum', 'Thresh', 'TahmKench', 'Zyra'],
      },
      bench: {
        Untara: ['Rumble', 'Shen', 'Gragas', 'Galio'],
        Profit: ['Rumble', 'Shen', 'Gragas', 'Nautilus'],
        Blank: ['Elise', 'LeeSin', 'Ivern', 'Graves', 'Gragas'],
        Sky: ['Orianna', 'Syndra', 'Taliyah', 'Karma'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['Rumble', 'JarvanIV', 'Gnar', 'Gragas', 'Renekton', 'Fiora'],
        Jungle: ['Elise', 'LeeSin', 'Gragas', 'Zac', 'Sejuani', 'RekSai'],
        Mid: ['Orianna', 'Taliyah', 'Galio', 'Cassiopeia', 'Syndra', 'Corki', 'Lucian'],
        ADC: ['Caitlyn', 'Varus', 'Xayah', 'Ashe', 'Kalista'],
        Support: ['Rakan', 'Thresh', 'Braum', 'TahmKench', 'Lulu', 'Karma'],
      },
      bench: {
        Untara: ['Gnar', 'Rumble', 'Gragas', 'Shen'],
        Profit: ['Rumble', 'Shen', 'Gragas', 'Renekton'],
        Blank: ['Elise', 'Gragas', 'Zac', 'Sejuani', 'RekSai'],
        Sky: ['Orianna', 'Taliyah', 'Syndra', 'Galio'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'JarvanIV', 'Chogath', 'Jayce', 'Rumble', 'Trundle'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'Zac', 'Elise', 'Maokai'],
        Mid: ['Taliyah', 'Galio', 'Orianna', 'Cassiopeia', 'Corki', 'Lucian', 'Syndra'],
        ADC: ['Tristana', 'Xayah', 'Kalista', 'Varus', 'KogMaw'],
        Support: ['Rakan', 'Lulu', 'Janna', 'Alistar', 'TahmKench', 'Taric'],
      },
      bench: {
        Untara: ['Gnar', 'Maokai', 'Chogath', 'Shen'],
        Profit: ['Rumble', 'Maokai', 'Shen', 'Chogath'],
        Blank: ['Gragas', 'Sejuani', 'JarvanIV', 'Zac', 'Elise'],
        Sky: ['Orianna', 'Taliyah', 'Syndra', 'Galio'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Trundle', 'Jayce', 'Gnar', 'Chogath', 'Rumble', 'Camille'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'LeeSin', 'Elise', 'RekSai'],
        Mid: ['Galio', 'Ryze', 'Orianna', 'Cassiopeia', 'Taliyah', 'Malzahar', 'Corki'],
        ADC: ['Tristana', 'Twitch', 'Varus', 'Xayah', 'KogMaw'],
        Support: ['Janna', 'Lulu', 'Taric', 'Rakan', 'Alistar', 'Nami'],
      },
      bench: {
        Untara: ['Chogath', 'Maokai', 'Shen', 'Gnar'],
        Profit: ['Maokai', 'Shen', 'Chogath', 'Rumble'],
        Blank: ['Sejuani', 'Gragas', 'JarvanIV', 'Zac', 'Elise'],
        Sky: ['Orianna', 'Galio', 'Taliyah', 'Syndra'],
      },
    },
  },

  S7_SSG: {
    S7_SPRING_REG: {
      players: {
        Top: ['Camille', 'Maokai', 'Shen', 'Nautilus', 'Rumble', 'Renekton'],
        Jungle: ['Graves', 'Elise', 'LeeSin', 'Khazix', 'RekSai', 'Olaf'],
        Mid: ['Viktor', 'Taliyah', 'Ryze', 'Orianna', 'Syndra', 'Cassiopeia'],
        ADC: ['Varus', 'Ashe', 'Jhin', 'Ezreal', 'Caitlyn', 'KogMaw', 'Kalista'],
        Support: ['Karma', 'Zyra', 'TahmKench', 'Lulu', 'Nami', 'Braum', 'Malzahar'],
      },
      bench: {
        Haru: ['Rengar', 'Khazix', 'LeeSin', 'Elise', 'Graves'],
        Stitch: ['Varus', 'Ashe', 'Jhin', 'Ezreal'],
        Wraith: ['Karma', 'Braum', 'TahmKench', 'Thresh', 'Zyra'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Kennen', 'Shen', 'Camille', 'Rumble', 'Gragas', 'Nautilus'],
        Jungle: ['Graves', 'LeeSin', 'Elise', 'Olaf', 'Ivern', 'Gragas'],
        Mid: ['Viktor', 'Taliyah', 'Orianna', 'Syndra', 'Ahri', 'Leblanc'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'Ezreal', 'KogMaw', 'Twitch', 'Jhin'],
        Support: ['Lulu', 'Karma', 'TahmKench', 'Malzahar', 'Nami', 'Braum', 'Zyra'],
      },
      bench: {
        Haru: ['Graves', 'LeeSin', 'Elise', 'Rengar', 'Khazix'],
        Stitch: ['Ashe', 'Varus', 'Ezreal', 'Caitlyn'],
        Wraith: ['Karma', 'Braum', 'TahmKench', 'Thresh', 'Lulu'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Kennen', 'JarvanIV', 'Shen', 'Camille', 'Renekton'],
        Jungle: ['Zac', 'Sejuani', 'Gragas', 'RekSai', 'JarvanIV', 'Elise'],
        Mid: ['Taliyah', 'Galio', 'Viktor', 'Orianna', 'Malzahar', 'Syndra'],
        ADC: ['Varus', 'Xayah', 'Ashe', 'Caitlyn', 'Kalista', 'Tristana', 'Twitch'],
        Support: ['Rakan', 'TahmKench', 'Braum', 'Lulu', 'Karma', 'Thresh', 'Alistar'],
      },
      bench: {
        Haru: ['LeeSin', 'Elise', 'Khazix', 'RekSai', 'Gragas'],
        Stitch: ['Varus', 'Caitlyn', 'Ashe', 'Xayah'],
        Wraith: ['Braum', 'Karma', 'TahmKench', 'Thresh', 'Rakan'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Chogath', 'JarvanIV', 'Shen', 'Kennen', 'Maokai'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'Zac', 'RekSai', 'Elise'],
        Mid: ['Taliyah', 'Galio', 'Malzahar', 'Orianna', 'Viktor', 'Cassiopeia'],
        ADC: ['Xayah', 'Varus', 'Tristana', 'KogMaw', 'Twitch', 'Ashe', 'Kalista'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Taric', 'TahmKench', 'Braum', 'Karma'],
      },
      bench: {
        Haru: ['Elise', 'Gragas', 'Sejuani', 'LeeSin', 'RekSai'],
        Stitch: ['Varus', 'Tristana', 'Xayah', 'Ashe'],
        Wraith: ['Braum', 'TahmKench', 'Rakan', 'Janna', 'Lulu'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Chogath', 'Shen', 'Kennen', 'JarvanIV', 'Rumble'],
        Jungle: ['Sejuani', 'JarvanIV', 'Gragas', 'RekSai', 'Zac', 'LeeSin'],
        Mid: ['Malzahar', 'Viktor', 'Taliyah', 'Galio', 'Orianna', 'Ryze'],
        ADC: ['Varus', 'Xayah', 'Tristana', 'Twitch', 'KogMaw', 'Ashe', 'Kalista'],
        Support: ['Janna', 'Lulu', 'Taric', 'Rakan', 'TahmKench', 'Braum', 'Karma'],
      },
      bench: {
        Haru: ['LeeSin', 'Ezreal', 'Elise', 'Khazix', 'Sejuani'],
        Stitch: ['Varus', 'Xayah', 'Tristana', 'Ashe'],
        Wraith: ['Braum', 'TahmKench', 'Janna', 'Lulu', 'Rakan'],
      },
    },
  },

  S7_KT: {
    S7_SPRING_REG: {
      players: {
        Top: ['Rumble', 'Maokai', 'Camille', 'Jayce', 'Fiora', 'Renekton', 'Poppy'],
        Jungle: ['Elise', 'LeeSin', 'RekSai', 'Rengar', 'Khazix', 'Graves', 'Ivern'],
        Mid: ['Taliyah', 'Orianna', 'Syndra', 'Corki', 'Cassiopeia', 'Ryze'],
        ADC: ['Varus', 'Jhin', 'Caitlyn', 'Ashe', 'Ezreal', 'Sivir', 'Kalista'],
        Support: ['Zyra', 'Karma', 'Malzahar', 'Thresh', 'TahmKench', 'Braum', 'Nami'],
      },
      bench: {
        Chance: ['Thresh', 'Braum', 'Karma'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Rumble', 'Kennen', 'Renekton', 'Jayce', 'Camille', 'Fiora', 'Shen'],
        Jungle: ['Elise', 'LeeSin', 'Graves', 'Ivern', 'Rengar', 'Gragas', 'Olaf'],
        Mid: ['Taliyah', 'Orianna', 'Syndra', 'Leblanc', 'Galio', 'Cassiopeia'],
        ADC: ['Caitlyn', 'Ashe', 'Varus', 'Ezreal', 'Lucian', 'Kalista', 'Jhin'],
        Support: ['Karma', 'Lulu', 'Zyra', 'Thresh', 'TahmKench', 'Braum', 'Nami'],
      },
      bench: {
        Chance: ['Thresh', 'Braum', 'Lulu'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['JarvanIV', 'Renekton', 'Rumble', 'Fiora', 'Kennen', 'Jayce', 'Gnar'],
        Jungle: ['RekSai', 'Elise', 'Gragas', 'LeeSin', 'Sejuani', 'Zac', 'Ivern'],
        Mid: ['Taliyah', 'Galio', 'Orianna', 'Corki', 'Syndra', 'Cassiopeia'],
        ADC: ['Caitlyn', 'Kalista', 'Varus', 'Xayah', 'Ashe', 'Tristana', 'KogMaw'],
        Support: ['Thresh', 'Rakan', 'Alistar', 'Braum', 'TahmKench', 'Karma', 'Blitzcrank'],
      },
      bench: {
        Chance: ['Thresh', 'Braum', 'Rakan'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Fiora', 'Rumble', 'Jayce', 'Kennen', 'Renekton', 'JarvanIV', 'Maokai'],
        Jungle: ['RekSai', 'Sejuani', 'Gragas', 'JarvanIV', 'Elise', 'LeeSin', 'Ivern'],
        Mid: ['Taliyah', 'Galio', 'Corki', 'Orianna', 'Syndra', 'Cassiopeia'],
        ADC: ['Caitlyn', 'Kalista', 'Varus', 'Xayah', 'Tristana', 'KogMaw', 'Jhin'],
        Support: ['Thresh', 'Rakan', 'Alistar', 'Braum', 'TahmKench', 'Karma', 'Lulu'],
      },
      bench: {
        Chance: ['Thresh', 'Braum', 'Lulu'],
      },
    },
  },

  S7_LZ: {
    S7_SUMMER_REG: {
      players: {
        Top: ['Jayce', 'Fiora', 'Jax', 'JarvanIV', 'Renekton', 'Gnar', 'Camille'],
        Jungle: ['JarvanIV', 'RekSai', 'Zac', 'Gragas', 'Sejuani', 'Elise'],
        Mid: ['Taliyah', 'Galio', 'Syndra', 'Orianna', 'Corki', 'Lucian'],
        ADC: ['Varus', 'Ashe', 'Caitlyn', 'Xayah', 'Tristana', 'KogMaw'],
        Support: ['Rakan', 'Braum', 'TahmKench', 'Alistar', 'Lulu', 'Janna'],
      },
      bench: {
        Rascal: ['Renekton', 'Gnar', 'Shen', 'JarvanIV'],
        Justice: ['Taliyah', 'Orianna', 'Syndra'],
        Zzus: ['Braum', 'Alistar', 'TahmKench'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Jayce', 'Jax', 'Fiora', 'Trundle', 'Gnar', 'JarvanIV', 'Renekton'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'Zac', 'RekSai', 'Elise'],
        Mid: ['Taliyah', 'Galio', 'Orianna', 'Syndra', 'Corki', 'Lucian'],
        ADC: ['Xayah', 'Varus', 'Tristana', 'KogMaw', 'Ashe', 'Caitlyn'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Alistar', 'Taric', 'Braum'],
      },
      bench: {
        Rascal: ['Gnar', 'Maokai', 'Shen', 'Renekton'],
        Justice: ['Orianna', 'Taliyah', 'Syndra'],
        Zzus: ['Braum', 'Alistar', 'TahmKench'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Jayce', 'Jax', 'Fiora', 'Trundle', 'Nasus', 'Gnar', 'JarvanIV'],
        Jungle: ['JarvanIV', 'Sejuani', 'Gragas', 'RekSai', 'Zac', 'Elise'],
        Mid: ['Taliyah', 'Galio', 'Syndra', 'Orianna', 'Corki', 'Lucian'],
        ADC: ['Varus', 'Xayah', 'Tristana', 'KogMaw', 'Ashe', 'Caitlyn'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Taric', 'Braum', 'TahmKench'],
      },
      bench: {
        Rascal: ['Gnar', 'Maokai', 'Shen', 'Chogath'],
        Justice: ['Orianna', 'Taliyah', 'Galio'],
        Zzus: ['Alistar', 'TahmKench', 'Braum'],
      },
    },
  },
});
