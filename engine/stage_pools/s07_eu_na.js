/**
 * S7（2017）EU + NA 世界书预设赛段精修英雄池。
 * 涵盖 7 支预设：S7_G2（全部 6 赛段）、S7_FNC（5）、S7_MSF（3）、S7_C9（5）、S7_IMT（3）、S7_TSM（3）、S7_TSM_SPRING（3）。
 * 严格遵循：
 * - OVR -> 英雄池上限：ovr >= 95 ? 7 : Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 * - 零重复、全部通过 buildStageChampionPool(champions, stage) === 'AVAILABLE'
 * - 严格防穿越：7.4/7.7 无 Xayah/Rakan/Kayn/Ornn/Zoe；7.8 MSI 禁用 Xayah/Rakan 且无 Kayn/Ornn/Zoe；
 *   7.13 无 Kayn/Ornn/Zoe；7.16 无 Ornn/Zoe；7.18 世界赛禁用 Ornn 且无 Zoe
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

export const STAGE_POOLS_S07_EU_NA = deepFreeze({
  // ── EU LCS: G2 Esports（全年 6 赛段）──
  S7_G2: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Nautilus', 'Rumble', 'Camille'],
        Jungle: ['Graves', 'Ivern', 'Rengar', 'Khazix', 'Elise', 'LeeSin'],
        Mid: ['Leblanc', 'Ryze', 'Syndra', 'Cassiopeia', 'Orianna', 'Corki'],
        ADC: ['Varus', 'Jhin', 'Ashe', 'Ezreal', 'Caitlyn', 'KogMaw'],
        Support: ['Karma', 'Malzahar', 'Zyra', 'TahmKench', 'Lulu', 'Braum'],
      },
      bench: {
        Send0o: ['Maokai', 'Nautilus'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Gragas', 'Rumble', 'Nautilus', 'Camille'],
        Jungle: ['Graves', 'Ivern', 'LeeSin', 'Elise', 'Rengar', 'Olaf'],
        Mid: ['Syndra', 'Orianna', 'Leblanc', 'Ryze', 'Taliyah', 'Ahri'],
        ADC: ['Caitlyn', 'Ashe', 'Varus', 'Ezreal', 'Lucian', 'KogMaw'],
        Support: ['Lulu', 'Karma', 'TahmKench', 'Thresh', 'Braum', 'Malzahar'],
      },
      bench: {
        Send0o: ['Shen', 'Gragas'],
      },
    },
    S7_MSI: {
      players: {
        Top: ['Shen', 'Gragas', 'Rumble', 'Galio', 'Kennen'],
        Jungle: ['Ivern', 'Gragas', 'Elise', 'Graves', 'LeeSin', 'Nunu'],
        Mid: ['Syndra', 'Orianna', 'Leblanc', 'Lucian', 'Ryze', 'Jayce'],
        ADC: ['Caitlyn', 'Varus', 'Ezreal', 'Ashe', 'KogMaw', 'Twitch'],
        Support: ['TahmKench', 'Lulu', 'Karma', 'Braum', 'Thresh', 'Nami'],
      },
      bench: {
        Send0o: ['Shen', 'Gragas'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['JarvanIV', 'Galio', 'Gragas', 'Gnar', 'Shen'],
        Jungle: ['Sejuani', 'Gragas', 'Zac', 'Elise', 'LeeSin', 'Ivern'],
        Mid: ['Syndra', 'Orianna', 'Taliyah', 'Lucian', 'Cassiopeia', 'Galio'],
        ADC: ['Xayah', 'Caitlyn', 'Kalista', 'Varus', 'Tristana', 'Ezreal'],
        Support: ['TahmKench', 'Rakan', 'Braum', 'Thresh', 'Karma', 'Lulu'],
      },
      bench: {
        Send0o: ['Gnar', 'Maokai'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Chogath', 'Maokai', 'Gnar', 'JarvanIV', 'Shen'],
        Jungle: ['Sejuani', 'Gragas', 'Zac', 'JarvanIV', 'RekSai', 'Elise'],
        Mid: ['Orianna', 'Syndra', 'Lucian', 'Taliyah', 'Galio', 'Cassiopeia'],
        ADC: ['Xayah', 'Tristana', 'Caitlyn', 'Kalista', 'KogMaw', 'Twitch'],
        Support: ['Rakan', 'TahmKench', 'Janna', 'Lulu', 'Alistar', 'Braum'],
      },
      bench: {
        Send0o: ['Maokai', 'Gnar'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Chogath', 'Shen', 'Maokai', 'Gnar', 'JarvanIV'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'RekSai', 'Elise', 'LeeSin'],
        Mid: ['Ryze', 'Syndra', 'Orianna', 'Taliyah', 'Galio', 'Lucian'],
        ADC: ['Tristana', 'Xayah', 'Varus', 'KogMaw', 'Twitch', 'Caitlyn'],
        Support: ['Taric', 'Janna', 'Lulu', 'Rakan', 'TahmKench', 'Karma'],
      },
      bench: {
        Send0o: ['Gnar', 'Maokai'],
      },
    },
  },

  // ── EU LCS: Fnatic（Broxah 阵容）──
  S7_FNC: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Nautilus', 'Gnar', 'Kled'],
        Jungle: ['LeeSin', 'Elise', 'Graves', 'Ivern', 'RekSai'],
        Mid: ['Ryze', 'Leblanc', 'Orianna', 'Corki', 'AurelionSol', 'Syndra'],
        ADC: ['Kennen', 'Varus', 'Jhin', 'Sivir', 'Caitlyn', 'Ezreal'],
        Support: ['Karma', 'Malzahar', 'Zyra', 'TahmKench', 'Lulu'],
      },
      bench: {
        Amazing: ['LeeSin', 'Elise', 'Graves', 'RekSai'],
        Kikis: ['Camille', 'Gnar', 'Renekton', 'Shen'],
        MrRalleZ: ['Varus', 'Ashe', 'Ezreal', 'Caitlyn'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Gnar', 'Gragas', 'Kled', 'Rumble'],
        Jungle: ['LeeSin', 'Elise', 'Ivern', 'Graves', 'RekSai'],
        Mid: ['Corki', 'Leblanc', 'Orianna', 'Taliyah', 'AurelionSol', 'Ryze'],
        ADC: ['Kennen', 'Twitch', 'Varus', 'Caitlyn', 'Sivir', 'Tristana'],
        Support: ['Lulu', 'Karma', 'TahmKench', 'Thresh', 'Nami'],
      },
      bench: {
        Amazing: ['LeeSin', 'Gragas', 'Elise', 'RekSai'],
        Kikis: ['Camille', 'Gnar', 'Renekton', 'Shen'],
        MrRalleZ: ['Ashe', 'Varus', 'Ezreal', 'Caitlyn'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['Shen', 'Gnar', 'Kled', 'Gragas', 'JarvanIV'],
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'Sejuani', 'RekSai'],
        Mid: ['Taliyah', 'Corki', 'Orianna', 'Galio', 'AurelionSol', 'Leblanc'],
        ADC: ['Tristana', 'Kennen', 'Twitch', 'Xayah', 'Sivir', 'Varus'],
        Support: ['Rakan', 'Karma', 'Thresh', 'Braum', 'Lulu'],
      },
      bench: {
        Amazing: ['LeeSin', 'Gragas', 'RekSai', 'Elise'],
        Kikis: ['Gnar', 'Renekton', 'Shen', 'Camille'],
        MrRalleZ: ['Caitlyn', 'Varus', 'Ashe', 'Tristana'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Chogath', 'Maokai', 'Shen', 'Gnar', 'Kled'],
        Jungle: ['Gragas', 'Sejuani', 'JarvanIV', 'Elise', 'RekSai'],
        Mid: ['Corki', 'Orianna', 'Taliyah', 'Galio', 'Kayn', 'Leblanc'],
        ADC: ['Tristana', 'Xayah', 'Twitch', 'Kennen', 'Varus', 'Caitlyn'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Karma', 'Braum'],
      },
      bench: {
        Amazing: ['Gragas', 'RekSai', 'LeeSin', 'Elise'],
        Kikis: ['Gnar', 'Shen', 'Camille', 'Renekton'],
        MrRalleZ: ['Varus', 'Ashe', 'Caitlyn', 'Tristana'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Chogath', 'Maokai', 'Shen', 'Gnar', 'Kled'],
        Jungle: ['LeeSin', 'JarvanIV', 'Sejuani', 'Gragas', 'Elise'],
        Mid: ['Ryze', 'Taliyah', 'Corki', 'Orianna', 'Galio', 'AurelionSol'],
        ADC: ['Tristana', 'Xayah', 'Twitch', 'Varus', 'Sivir', 'Kennen'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Karma', 'Taric'],
      },
      bench: {
        Amazing: ['Gragas', 'Sejuani', 'LeeSin', 'Elise'],
        Kikis: ['Gnar', 'Shen', 'Camille', 'Renekton'],
        MrRalleZ: ['Varus', 'Caitlyn', 'Ashe', 'Tristana'],
      },
    },
  },

  // ── EU LCS: Misfits Gaming（夏季 Maxlore 阵容）──
  S7_MSF: {
    S7_SUMMER_REG: {
      players: {
        Top: ['JarvanIV', 'Gnar', 'Rumble', 'Shen', 'Renekton'],
        Jungle: ['Ivern', 'Gragas', 'Sejuani', 'Zac', 'Elise', 'RekSai'],
        Mid: ['Orianna', 'Syndra', 'Cassiopeia', 'Leblanc', 'Galio', 'Taliyah'],
        ADC: ['Caitlyn', 'Xayah', 'Tristana', 'Draven', 'Varus', 'Kalista'],
        Support: ['Thresh', 'Rakan', 'Blitzcrank', 'Karma', 'Lulu', 'Braum'],
      },
      bench: {
        KaKAO: ['LeeSin', 'Khazix', 'Elise', 'Rengar'],
        Hiiva: ['Braum', 'Thresh'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'JarvanIV', 'Shen', 'Maokai', 'Rumble'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'RekSai', 'Zac', 'Ivern'],
        Mid: ['Orianna', 'Syndra', 'Cassiopeia', 'Galio', 'Leblanc', 'Kassadin'],
        ADC: ['Tristana', 'Xayah', 'Kalista', 'Draven', 'Caitlyn', 'Twitch'],
        Support: ['Rakan', 'Thresh', 'Blitzcrank', 'Lulu', 'Karma', 'Alistar'],
      },
      bench: {
        KaKAO: ['LeeSin', 'Khazix', 'Elise', 'Gragas'],
        Hiiva: ['Braum', 'TahmKench'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Rumble', 'JarvanIV', 'Shen', 'Maokai'],
        Jungle: ['Ivern', 'Sejuani', 'Gragas', 'JarvanIV', 'RekSai', 'Elise'],
        Mid: ['Orianna', 'Syndra', 'Cassiopeia', 'Varus', 'Leblanc', 'Galio'],
        ADC: ['Tristana', 'Xayah', 'Caitlyn', 'Twitch', 'KogMaw', 'Draven'],
        Support: ['Leona', 'Blitzcrank', 'Rakan', 'Thresh', 'Karma', 'Lulu'],
      },
      bench: {
        KaKAO: ['LeeSin', 'Khazix', 'Elise', 'RekSai'],
        Hiiva: ['Braum', 'Thresh'],
      },
    },
  },

  // ── NA LCS: Cloud9 ──
  S7_C9: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Nautilus', 'Rumble', 'Gnar', 'Poppy'],
        Jungle: ['Graves', 'Rengar', 'Khazix', 'RekSai', 'LeeSin', 'Elise'],
        Mid: ['Orianna', 'Syndra', 'Cassiopeia', 'Ryze', 'Leblanc', 'Zilean'],
        ADC: ['Jhin', 'Varus', 'Ashe', 'Caitlyn', 'Ezreal', 'Sivir'],
        Support: ['Karma', 'Malzahar', 'Zyra', 'Lulu', 'TahmKench', 'Thresh'],
      },
      bench: {
        Ray: ['Kled', 'Fiora', 'Rumble', 'Jayce'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Rumble', 'Nautilus', 'Maokai', 'Gnar', 'Gragas'],
        Jungle: ['Graves', 'LeeSin', 'Elise', 'Rengar', 'Khazix', 'Ivern'],
        Mid: ['Syndra', 'Orianna', 'Leblanc', 'Taliyah', 'Cassiopeia', 'Zilean'],
        ADC: ['Caitlyn', 'Ashe', 'Varus', 'Lucian', 'Ezreal', 'Jhin'],
        Support: ['Lulu', 'Karma', 'TahmKench', 'Thresh', 'Braum', 'Nami'],
      },
      bench: {
        Ray: ['Kennen', 'Rumble', 'Kled', 'Fiora'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Shen', 'Maokai', 'Rumble', 'JarvanIV', 'Gragas'],
        Jungle: ['RekSai', 'Gragas', 'Sejuani', 'Zac', 'Elise', 'Khazix'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Cassiopeia', 'Leblanc', 'Zilean'],
        ADC: ['Caitlyn', 'Xayah', 'Varus', 'Tristana', 'KogMaw', 'Jhin'],
        Support: ['Rakan', 'Thresh', 'Braum', 'TahmKench', 'Lulu', 'Karma'],
      },
      bench: {
        Ray: ['JarvanIV', 'Kled', 'Fiora', 'Kennen'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Chogath', 'Maokai', 'Gnar', 'Shen', 'Rumble', 'JarvanIV'],
        Jungle: ['Gragas', 'Sejuani', 'JarvanIV', 'RekSai', 'Zac', 'Graves'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Cassiopeia', 'Leblanc', 'Ryze'],
        ADC: ['Xayah', 'Tristana', 'Caitlyn', 'KogMaw', 'Varus', 'Jhin'],
        Support: ['Rakan', 'Janna', 'Lulu', 'Alistar', 'Taric', 'Braum'],
      },
      bench: {
        Ray: ['JarvanIV', 'Kennen', 'Fiora', 'Kled'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Shen', 'Chogath', 'Maokai', 'Rumble', 'Singed'],
        Jungle: ['RekSai', 'Gragas', 'Sejuani', 'JarvanIV', 'Graves', 'Ezreal'],
        Mid: ['Orianna', 'Syndra', 'Cassiopeia', 'Ryze', 'Taliyah', 'Leblanc'],
        ADC: ['Xayah', 'Tristana', 'Varus', 'Caitlyn', 'KogMaw', 'Jhin'],
        Support: ['Lulu', 'Janna', 'Rakan', 'Alistar', 'Taric', 'Braum'],
      },
      bench: {
        Ray: ['JarvanIV', 'Kennen', 'Fiora', 'Rumble'],
      },
    },
  },

  // ── NA LCS: Immortals（夏季 Xmithie 阵容）──
  S7_IMT: {
    S7_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'JarvanIV', 'Renekton', 'Shen', 'Camille', 'Rumble'],
        Jungle: ['Gragas', 'Sejuani', 'Zac', 'Elise', 'RekSai', 'JarvanIV'],
        Mid: ['Taliyah', 'Orianna', 'Corki', 'Galio', 'Syndra'],
        ADC: ['Tristana', 'Varus', 'Caitlyn', 'Xayah', 'KogMaw'],
        Support: ['Morgana', 'Rakan', 'Thresh', 'Bard', 'Lulu', 'Janna'],
      },
      bench: {
        Dardoch: ['LeeSin', 'Khazix', 'Rengar', 'Graves', 'Elise'],
        AnDa: ['Gragas', 'Sejuani', 'Elise'],
        Stunt: ['Thresh', 'Rakan', 'Lulu'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Chogath', 'Maokai', 'JarvanIV', 'Shen', 'Camille'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'Zac', 'RekSai', 'Elise'],
        Mid: ['Orianna', 'Taliyah', 'Corki', 'Galio', 'Syndra'],
        ADC: ['Tristana', 'Xayah', 'KogMaw', 'Varus', 'Kalista'],
        Support: ['Rakan', 'Morgana', 'Thresh', 'Janna', 'Lulu', 'Bard'],
      },
      bench: {
        Dardoch: ['LeeSin', 'Graves', 'Khazix', 'Elise', 'JarvanIV'],
        AnDa: ['Sejuani', 'Gragas', 'JarvanIV'],
        Stunt: ['Rakan', 'Janna', 'Lulu'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Chogath', 'Maokai', 'Shen', 'Gnar', 'JarvanIV', 'Camille'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'RekSai', 'Ezreal', 'Zac'],
        Mid: ['Taliyah', 'Orianna', 'Corki', 'Galio', 'Ryze'],
        ADC: ['Tristana', 'Xayah', 'Varus', 'KogMaw', 'Twitch'],
        Support: ['Morgana', 'Rakan', 'Thresh', 'Janna', 'Lulu', 'Bard'],
      },
      bench: {
        Dardoch: ['LeeSin', 'Graves', 'Khazix', 'Elise', 'JarvanIV'],
        AnDa: ['Sejuani', 'Gragas', 'JarvanIV'],
        Stunt: ['Janna', 'Lulu', 'Rakan'],
      },
    },
  },

  // ── NA LCS: Team SoloMid（夏季 Doublelift）──
  S7_TSM: {
    S7_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'JarvanIV', 'Renekton', 'Shen', 'Kled', 'Gragas'],
        Jungle: ['LeeSin', 'Gragas', 'Sejuani', 'RekSai', 'Elise'],
        Mid: ['Syndra', 'Orianna', 'Corki', 'Taliyah', 'Galio', 'Kassadin', 'Zilean'],
        ADC: ['Caitlyn', 'Tristana', 'Xayah', 'Varus', 'Lucian', 'KogMaw'],
        Support: ['Rakan', 'Thresh', 'Braum', 'Karma', 'Lulu'],
      },
      bench: {
        MrRalleZ: ['Caitlyn', 'Varus', 'Tristana'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Chogath', 'Maokai', 'JarvanIV', 'Shen', 'Camille'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'RekSai', 'LeeSin'],
        Mid: ['Syndra', 'Orianna', 'Corki', 'Taliyah', 'Galio', 'Kassadin', 'Ryze'],
        ADC: ['Tristana', 'Xayah', 'Twitch', 'KogMaw', 'Varus', 'Caitlyn'],
        Support: ['Rakan', 'Janna', 'Lulu', 'Braum', 'Alistar'],
      },
      bench: {
        MrRalleZ: ['Tristana', 'Caitlyn', 'Varus'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Chogath', 'Shen', 'Maokai', 'Jayce', 'JarvanIV'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'RekSai', 'LeeSin'],
        Mid: ['Ryze', 'Syndra', 'Orianna', 'Corki', 'Taliyah', 'Galio', 'Kassadin'],
        ADC: ['Tristana', 'Xayah', 'Twitch', 'KogMaw', 'Varus', 'Caitlyn'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Taric', 'Braum'],
      },
      bench: {
        MrRalleZ: ['Tristana', 'Caitlyn', 'Sivir'],
      },
    },
  },

  // ── NA LCS: Team SoloMid（春季／MSI WildTurtle）──
  S7_TSM_SPRING: {
    S7_SPRING_REG: {
      players: {
        Top: ['Camille', 'Maokai', 'Shen', 'Nautilus', 'Rumble', 'Poppy'],
        Jungle: ['LeeSin', 'Rengar', 'Khazix', 'Graves', 'Ivern', 'Elise'],
        Mid: ['Syndra', 'Orianna', 'Ryze', 'Corki', 'Leblanc', 'Zilean', 'Taliyah'],
        ADC: ['Ashe', 'Varus', 'Jhin', 'Caitlyn', 'Ezreal'],
        Support: ['Karma', 'Malzahar', 'Lulu', 'Thresh', 'Braum'],
      },
      bench: {
        Doublelift: ['Varus', 'Jhin', 'Ashe', 'Caitlyn', 'Ezreal', 'Sivir'],
        Reginald: ['TwistedFate'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Camille', 'Shen', 'Rumble', 'Gragas', 'Nautilus', 'Kennen'],
        Jungle: ['LeeSin', 'Graves', 'Ivern', 'Elise', 'Rengar', 'Olaf'],
        Mid: ['Syndra', 'Orianna', 'Ryze', 'Taliyah', 'Zilean', 'Leblanc', 'Ahri'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'Lucian', 'Ezreal'],
        Support: ['Lulu', 'Karma', 'Braum', 'Thresh', 'Nami'],
      },
      bench: {
        Doublelift: ['Caitlyn', 'Ashe', 'Varus', 'Lucian', 'Ezreal', 'Jhin'],
        Reginald: ['TwistedFate'],
      },
    },
    S7_MSI: {
      players: {
        Top: ['Shen', 'Rumble', 'Gragas', 'Galio', 'Kennen', 'Fizz'],
        Jungle: ['LeeSin', 'Ivern', 'Graves', 'Elise', 'Olaf', 'Khazix'],
        Mid: ['Syndra', 'Orianna', 'Ryze', 'Taliyah', 'Leblanc', 'Zilean', 'Ahri'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'Ezreal', 'Twitch'],
        Support: ['Lulu', 'Karma', 'TahmKench', 'Thresh', 'Braum'],
      },
      bench: {
        Doublelift: ['Caitlyn', 'Ashe', 'Varus', 'Twitch', 'Ezreal', 'Lucian'],
        Reginald: ['TwistedFate'],
      },
    },
  },
});
