/**
 * S6（2016）EU + NA 世界书预设赛段精修英雄池。
 * 涵盖 7 支预设：S6_G2, S6_G2_MSI, S6_H2K, S6_SPY, S6_C9, S6_CLG（全部 6 赛段）, S6_TSM。
 * 严格遵循：
 * - OVR -> 英雄池上限：95+→7, 90–94→6, 85–89→5, 80–84→4, 75–79→3, 70–74→2, <70→1
 * - 零重复、全部通过 buildStageChampionPool(champions, stage) === 'AVAILABLE'
 * - 防穿越：6.4 无龙王/岩雀/克烈；6.6/6.8 无岩雀/克烈；6.13/6.15 无克烈；6.18 禁约里克且无艾翁/卡蜜尔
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

export const STAGE_POOLS_S06_EU_NA = deepFreeze({
  // ── EU LCS: G2 Esports（夏季 Zven / Mithy）──
  S6_G2: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Shen', 'Gnar', 'Irelia', 'Trundle', 'Ekko'],
        Jungle: ['RekSai', 'Nidalee', 'Graves', 'Gragas', 'Elise', 'Kindred'],
        Mid: ['Azir', 'Viktor', 'Leblanc', 'Taliyah', 'Ryze'],
        ADC: ['Sivir', 'Jhin', 'Caitlyn', 'Ashe', 'Lucian', 'Ezreal'],
        Support: ['Karma', 'Braum', 'Alistar', 'TahmKench', 'Nami', 'Bard'],
      },
      bench: {
        Kikis: ['Trundle', 'Maokai', 'Ekko', 'Poppy'],
        Unlimited: ['Braum', 'Alistar'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Shen', 'Ekko', 'Gangplank', 'Irelia'],
        Jungle: ['Graves', 'RekSai', 'Gragas', 'Nidalee', 'Elise', 'Olaf'],
        Mid: ['Taliyah', 'Viktor', 'Leblanc', 'Syndra', 'Ryze'],
        ADC: ['Sivir', 'Jhin', 'Ashe', 'Caitlyn', 'Ezreal', 'Lucian'],
        Support: ['TahmKench', 'Karma', 'Braum', 'Trundle', 'Alistar', 'Bard'],
      },
      bench: {
        Kikis: ['Ekko', 'Trundle', 'Maokai', 'Poppy'],
        Unlimited: ['Braum', 'Alistar'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Gnar', 'Poppy', 'Ekko', 'Jayce', 'Kennen'],
        Jungle: ['Nidalee', 'Olaf', 'Graves', 'RekSai', 'Elise', 'LeeSin'],
        Mid: ['Syndra', 'Ryze', 'Viktor', 'Leblanc', 'Taliyah'],
        ADC: ['Jhin', 'Caitlyn', 'Ezreal', 'Sivir', 'Ashe', 'Lucian'],
        Support: ['Karma', 'TahmKench', 'Alistar', 'Braum', 'Nami', 'Bard'],
      },
      bench: {
        Kikis: ['Poppy', 'Ekko', 'Trundle', 'Maokai'],
        Unlimited: ['Alistar', 'Braum'],
      },
    },
  },

  // ── EU LCS: G2 Esports（S6 MSI 6.8）──
  S6_G2_MSI: {
    S6_MSI: {
      players: {
        Top: ['Ekko', 'Poppy', 'Maokai', 'Trundle'],
        Jungle: ['Kindred', 'Nidalee', 'Graves', 'Elise', 'Gragas'],
        Mid: ['Azir', 'Ryze', 'Leblanc', 'Ekko', 'Lissandra'],
        ADC: ['Lucian', 'Ezreal', 'Kalista', 'Sivir'],
        Support: ['Braum', 'Alistar', 'Bard', 'Trundle'],
      },
      bench: {
        Tornell: ['Poppy', 'Maokai'],
      },
    },
  },

  // ── EU LCS: H2k-Gaming（FORG1VEN 阵容）──
  S6_H2K: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Fiora', 'Maokai', 'Graves', 'Gnar', 'Nautilus'],
        Jungle: ['Elise', 'Nidalee', 'LeeSin', 'RekSai', 'Graves', 'Gragas'],
        Mid: ['Lissandra', 'Viktor', 'Corki', 'Leblanc', 'TwistedFate'],
        ADC: ['Lucian', 'Caitlyn', 'Ezreal', 'Sivir', 'Kalista', 'Corki'],
        Support: ['Alistar', 'Braum', 'Bard', 'Thresh', 'Morgana'],
      },
      bench: {
        Selfie: ['Corki', 'Viktor', 'Leblanc'],
        Freeze: ['Draven', 'Lucian', 'Sivir', 'Jhin'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Poppy', 'Ekko', 'Maokai', 'Trundle', 'Graves', 'Kennen'],
        Jungle: ['Elise', 'Nidalee', 'LeeSin', 'RekSai', 'Graves', 'Kindred'],
        Mid: ['Ryze', 'Lissandra', 'Azir', 'Leblanc', 'Corki'],
        ADC: ['Lucian', 'Sivir', 'Caitlyn', 'Ezreal', 'Kalista', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Bard', 'Karma', 'Thresh'],
      },
      bench: {
        Selfie: ['Leblanc', 'Corki', 'Lissandra'],
        Freeze: ['Draven', 'Lucian', 'Sivir', 'Jhin'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Rumble', 'Kennen', 'Shen', 'Ekko', 'Gangplank'],
        Jungle: ['Elise', 'RekSai', 'Olaf', 'Nidalee', 'LeeSin', 'Gragas'],
        Mid: ['Taliyah', 'Vladimir', 'Cassiopeia', 'Viktor', 'Syndra'],
        ADC: ['Caitlyn', 'Sivir', 'Jhin', 'Lucian', 'Ezreal', 'Ashe'],
        Support: ['Karma', 'Nami', 'Braum', 'Alistar', 'Bard'],
      },
      bench: {
        Selfie: ['Viktor', 'Leblanc', 'Lissandra'],
        Freeze: ['Sivir', 'Jhin', 'Lucian', 'Draven'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Kennen', 'Rumble', 'Jayce', 'Gnar', 'Poppy', 'Ekko'],
        Jungle: ['Olaf', 'LeeSin', 'Elise', 'RekSai', 'Nidalee', 'Graves'],
        Mid: ['Ryze', 'Syndra', 'Cassiopeia', 'Vladimir', 'Viktor'],
        ADC: ['Caitlyn', 'Sivir', 'Lucian', 'Jhin', 'Ezreal', 'Ashe'],
        Support: ['Karma', 'Zyra', 'Nami', 'Alistar', 'Braum'],
      },
      bench: {
        Selfie: ['Viktor', 'Leblanc', 'Lissandra'],
        Freeze: ['Jhin', 'Sivir', 'Lucian', 'Draven'],
      },
    },
  },

  // ── EU LCS: Splyce ──
  S6_SPY: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Shen', 'Irelia', 'Trundle', 'Rumble'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Hecarim', 'Olaf'],
        Mid: ['Viktor', 'Cassiopeia', 'Malzahar', 'Taliyah', 'Ryze'],
        ADC: ['Jhin', 'Sivir', 'Ashe', 'Caitlyn', 'Ezreal'],
        Support: ['Karma', 'Nami', 'Zyra', 'Bard', 'Braum'],
      },
      bench: {
        Gripex: ['LeeSin', 'RekSai'],
        Nisbeth: ['Braum', 'Alistar', 'Trundle'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Shen', 'Ekko', 'Gangplank', 'Kennen'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Olaf', 'Hecarim'],
        Mid: ['Malzahar', 'Taliyah', 'Cassiopeia', 'Viktor', 'Syndra'],
        ADC: ['Jhin', 'Sivir', 'Ashe', 'Caitlyn', 'Ezreal'],
        Support: ['Karma', 'Bard', 'Nami', 'TahmKench', 'Braum'],
      },
      bench: {
        Gripex: ['LeeSin', 'Gragas'],
        Nisbeth: ['Braum', 'Trundle', 'Alistar'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Kennen', 'Gnar', 'Poppy', 'Jayce', 'Rumble'],
        Jungle: ['Olaf', 'RekSai', 'LeeSin', 'Elise', 'Skarner'],
        Mid: ['Syndra', 'Ryze', 'Viktor', 'Cassiopeia', 'Malzahar'],
        ADC: ['Jhin', 'Caitlyn', 'Ezreal', 'Sivir', 'Ashe'],
        Support: ['Karma', 'Zyra', 'Nami', 'Bard', 'Alistar'],
      },
      bench: {
        Gripex: ['LeeSin', 'RekSai'],
        Nisbeth: ['Alistar', 'Braum', 'Thresh'],
      },
    },
  },

  // ── NA LCS: Cloud9 ──
  S6_C9: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Shen', 'Ekko', 'Rumble', 'Irelia', 'Trundle'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Graves', 'Zac'],
        Mid: ['Viktor', 'Cassiopeia', 'Azir', 'Vladimir', 'Ryze', 'Zilean'],
        ADC: ['Jhin', 'Ashe', 'Sivir', 'Caitlyn', 'Ezreal'],
        Support: ['Karma', 'Nami', 'Braum', 'Alistar', 'Bard'],
      },
      bench: {
        Balls: ['Rumble', 'Maokai', 'Gangplank', 'Poppy'],
        Rush: ['Nidalee', 'Gragas', 'Kindred', 'LeeSin', 'RekSai'],
        Hai: ['Braum', 'Alistar', 'Bard', 'Morgana'],
        'Bunny FuFuu': ['Thresh', 'Bard', 'Braum', 'Alistar'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Ekko', 'Shen', 'Rumble', 'Kennen', 'Gangplank'],
        Jungle: ['RekSai', 'Elise', 'Zac', 'Olaf', 'Gragas'],
        Mid: ['Cassiopeia', 'Viktor', 'Taliyah', 'Syndra', 'Ryze', 'Zilean'],
        ADC: ['Ashe', 'Jhin', 'Sivir', 'Caitlyn', 'Ezreal'],
        Support: ['Karma', 'Braum', 'TahmKench', 'Alistar', 'Nami'],
      },
      bench: {
        Balls: ['Gangplank', 'Rumble', 'Maokai', 'Poppy'],
        Rush: ['Nidalee', 'Gragas', 'LeeSin', 'RekSai', 'Elise'],
        Hai: ['Braum', 'Alistar', 'Bard', 'Morgana'],
        'Bunny FuFuu': ['Thresh', 'Bard', 'Braum', 'Alistar'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Gnar', 'Kennen', 'Rumble', 'Ekko', 'Jayce', 'Poppy'],
        Jungle: ['LeeSin', 'Olaf', 'RekSai', 'Elise', 'Zac'],
        Mid: ['Cassiopeia', 'Orianna', 'Viktor', 'Syndra', 'Zilean', 'Ryze'],
        ADC: ['Jhin', 'Caitlyn', 'Ashe', 'Sivir', 'Ezreal'],
        Support: ['Karma', 'Nami', 'Alistar', 'Braum', 'TahmKench'],
      },
      bench: {
        Balls: ['Poppy', 'Rumble', 'Gangplank', 'Maokai'],
        Rush: ['LeeSin', 'Nidalee', 'Elise', 'RekSai', 'Kindred'],
        Hai: ['Alistar', 'Braum', 'Bard', 'Morgana'],
        'Bunny FuFuu': ['Thresh', 'Alistar', 'Braum', 'Bard'],
      },
    },
  },

  // ── NA LCS: Counter Logic Gaming（全 6 赛段）──
  S6_CLG: {
    S6_SPRING_REG: {
      players: {
        Top: ['Fiora', 'Poppy', 'Ekko', 'Trundle', 'Gnar'],
        Jungle: ['Graves', 'Kindred', 'RekSai', 'Gragas', 'Nidalee'],
        Mid: ['Ryze', 'Azir', 'Corki', 'Lissandra', 'Leblanc'],
        ADC: ['Caitlyn', 'Lucian', 'Ezreal', 'Kalista', 'Sivir', 'Tristana'],
        Support: ['Bard', 'Alistar', 'Braum', 'Thresh', 'Janna', 'Soraka'],
      },
      bench: {
        Joey: ['Alistar', 'Braum'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Poppy', 'Maokai', 'Trundle', 'Fiora'],
        Jungle: ['Kindred', 'Graves', 'Gragas', 'RekSai', 'Nidalee'],
        Mid: ['Ryze', 'Azir', 'Ekko', 'Leblanc', 'Lissandra'],
        ADC: ['Caitlyn', 'Lucian', 'Sivir', 'Ezreal', 'Kalista', 'Tristana'],
        Support: ['Bard', 'Alistar', 'Braum', 'Thresh', 'Janna', 'Soraka'],
      },
      bench: {
        Joey: ['Alistar', 'Braum'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Poppy', 'Ekko', 'Maokai', 'Trundle', 'Fiora'],
        Jungle: ['Kindred', 'Graves', 'Gragas', 'Nidalee', 'RekSai'],
        Mid: ['Azir', 'Ryze', 'Ekko', 'Leblanc', 'Lissandra'],
        ADC: ['Caitlyn', 'Lucian', 'Ezreal', 'Sivir', 'Tristana', 'Kalista'],
        Support: ['Soraka', 'Nami', 'Bard', 'Janna', 'Alistar', 'Braum'],
      },
      bench: {
        Joey: ['Alistar', 'Braum'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Ekko', 'Trundle', 'Irelia', 'Gnar', 'Shen'],
        Jungle: ['RekSai', 'Gragas', 'Kindred', 'Graves', 'Elise'],
        Mid: ['AurelionSol', 'Vladimir', 'Taliyah', 'Viktor', 'Ryze'],
        ADC: ['Caitlyn', 'Sivir', 'Jhin', 'Lucian', 'Ezreal', 'Ashe'],
        Support: ['Bard', 'Nami', 'Karma', 'Soraka', 'Braum', 'Alistar'],
      },
      bench: {
        Joey: ['Braum', 'Karma'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Ekko', 'Trundle', 'Shen', 'Irelia'],
        Jungle: ['Gragas', 'RekSai', 'Graves', 'Olaf', 'Elise'],
        Mid: ['AurelionSol', 'Taliyah', 'Vladimir', 'Viktor', 'Cassiopeia'],
        ADC: ['Caitlyn', 'Jhin', 'Sivir', 'Ashe', 'Ezreal', 'Lucian'],
        Support: ['Bard', 'Karma', 'Nami', 'Braum', 'Alistar', 'Thresh'],
      },
      bench: {
        Joey: ['Braum', 'Karma'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Poppy', 'Jayce', 'Ekko', 'Gnar', 'Fiora'],
        Jungle: ['Olaf', 'Skarner', 'RekSai', 'Graves', 'Kindred'],
        Mid: ['AurelionSol', 'Ryze', 'Vladimir', 'Syndra', 'Cassiopeia'],
        ADC: ['Caitlyn', 'Ezreal', 'Jhin', 'Lucian', 'Sivir', 'Tristana'],
        Support: ['Bard', 'Nami', 'Karma', 'Soraka', 'Thresh', 'Alistar'],
      },
      bench: {
        Joey: ['Karma', 'Braum'],
      },
    },
  },

  // ── NA LCS: Team SoloMid（夏季 Biofrost 阵容）──
  S6_TSM: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Shen', 'Gnar', 'Irelia', 'Rumble', 'Swain'],
        Jungle: ['RekSai', 'Gragas', 'Nidalee', 'Elise', 'Graves', 'LeeSin'],
        Mid: ['Viktor', 'Cassiopeia', 'Azir', 'Vladimir', 'Ryze', 'Leblanc', 'Zilean'],
        ADC: ['Lucian', 'Sivir', 'Jhin', 'Ashe', 'Caitlyn', 'Ezreal'],
        Support: ['Karma', 'Nami', 'Braum', 'Bard', 'Alistar'],
      },
      bench: {
        YellOwStaR: ['Braum', 'Alistar', 'Trundle', 'Janna'],
        Reginald: ['TwistedFate', 'Karthus'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Shen', 'Irelia', 'Rumble', 'Kennen'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Nidalee', 'Olaf', 'Graves'],
        Mid: ['Cassiopeia', 'Viktor', 'Taliyah', 'Vladimir', 'Syndra', 'Zilean', 'Leblanc'],
        ADC: ['Jhin', 'Ashe', 'Sivir', 'Caitlyn', 'Lucian', 'Ezreal'],
        Support: ['Karma', 'Braum', 'TahmKench', 'Bard', 'Nami'],
      },
      bench: {
        YellOwStaR: ['Braum', 'Trundle', 'Alistar', 'TahmKench'],
        Reginald: ['TwistedFate', 'Karthus'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Poppy', 'Kennen', 'Gnar', 'Jayce', 'Rumble'],
        Jungle: ['LeeSin', 'Nidalee', 'Olaf', 'RekSai', 'Elise', 'Graves'],
        Mid: ['Syndra', 'Ryze', 'Orianna', 'Viktor', 'Cassiopeia', 'Zilean', 'Zed'],
        ADC: ['Lucian', 'Jhin', 'Caitlyn', 'Ashe', 'Sivir', 'Ezreal'],
        Support: ['Karma', 'Nami', 'Braum', 'Bard', 'Alistar'],
      },
      bench: {
        YellOwStaR: ['Alistar', 'Braum', 'Trundle', 'Janna'],
        Reginald: ['TwistedFate', 'Karthus'],
      },
    },
  },
});
