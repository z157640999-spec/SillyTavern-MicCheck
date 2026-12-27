/**
 * S6 (2016) LMS + VCS + WILDCARD 战队分赛段精修英雄池（9 支战队，40 个赛段包）
 * 覆盖：S6_AHQ, S6_FW, S6_ANX, S6_SUP, S6_INTZ, S6_CHF, S6_LYN, S6_RPG, S6_SAJ
 *
 * 规则约束：
 * - OVR → 池容量：95+→7, 90–94→6, 85–89→5, 80–84→4, 75–79→3, 70–74→2, <70→1
 * - 版本防穿越：
 *   - S6_SPRING_REG (6.4)：无 AurelionSol / Taliyah / Kled / Ivern / Camille
 *   - S6_SPRING_PO (6.6) & S6_MSI (6.8)：无 Taliyah / Kled / Ivern / Camille
 *   - S6_SUMMER_REG (6.13) & S6_SUMMER_PO (6.15)：无 Kled / Ivern / Camille
 *   - S6_WORLDS (6.18)：Yorick 官方禁用，无 Ivern / Camille
 */

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }
  return value;
}

export const STAGE_POOLS_S06_INTL = deepFreeze({
  // ==================== S6 LMS: ahq e-Sports Club (5 stages) ====================
  S6_AHQ: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Maokai', 'Trundle', 'Gnar', 'Ekko', 'Rumble'],
        Jungle: ['Nidalee', 'Elise', 'RekSai', 'LeeSin', 'Gragas'],
        Mid: ['Fizz', 'TwistedFate', 'Zed', 'Kassadin', 'Lissandra'],
        ADC: ['Lucian', 'Ezreal', 'Caitlyn', 'Jhin', 'Jinx'],
        Support: ['Alistar', 'Braum', 'Bard', 'TahmKench', 'Thresh'],
      },
      bench: {
        BayBay: ['Gragas', 'RekSai', 'Elise'],
        Chawy: ['Viktor', 'Azir', 'Lulu', 'Orianna', 'Leblanc'],
        RD: ['Lucian', 'Ezreal', 'Jhin'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Poppy', 'Maokai', 'Trundle', 'Gnar', 'Rumble'],
        Jungle: ['Kindred', 'Nidalee', 'Gragas', 'RekSai', 'LeeSin'],
        Mid: ['Fizz', 'TwistedFate', 'Zed', 'Kassadin', 'Lissandra'],
        ADC: ['Lucian', 'Ezreal', 'Jhin', 'Caitlyn', 'Jinx'],
        Support: ['Alistar', 'Braum', 'Trundle', 'Bard', 'TahmKench'],
      },
      bench: {
        BayBay: ['Gragas', 'RekSai', 'Kindred'],
        Chawy: ['Azir', 'Ryze', 'Viktor', 'Orianna', 'Karma'],
        RD: ['Lucian', 'Ezreal', 'Sivir'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Maokai', 'Trundle', 'Ekko', 'Rumble', 'Poppy'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Nidalee', 'Olaf'],
        Mid: ['Fizz', 'TwistedFate', 'Zed', 'Kassadin', 'Vladimir'],
        ADC: ['Jhin', 'Ashe', 'Caitlyn', 'Ezreal', 'Sivir'],
        Support: ['Karma', 'Braum', 'Nami', 'Bard', 'Alistar'],
      },
      bench: {
        BayBay: ['RekSai', 'Gragas', 'Elise'],
        Chawy: ['Azir', 'Viktor', 'Vladimir', 'Taliyah', 'Cassiopeia'],
        RD: ['Sivir', 'Jhin', 'Ashe'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Ekko', 'Trundle', 'Rumble', 'Maokai', 'Kennen'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Olaf', 'LeeSin'],
        Mid: ['Fizz', 'TwistedFate', 'Kassadin', 'Zed', 'Malzahar'],
        ADC: ['Ashe', 'Jhin', 'Caitlyn', 'Ezreal', 'Sivir'],
        Support: ['TahmKench', 'Braum', 'Karma', 'Bard', 'Trundle'],
      },
      bench: {
        BayBay: ['Gragas', 'RekSai', 'Elise'],
        Chawy: ['Taliyah', 'Vladimir', 'Viktor', 'Cassiopeia', 'Malzahar'],
        RD: ['Ashe', 'Jhin', 'Ezreal'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Poppy', 'Gnar', 'Rumble', 'Kennen', 'Ekko', 'Jayce'],
        Jungle: ['LeeSin', 'RekSai', 'Elise', 'Olaf', 'Nidalee'],
        Mid: ['Fizz', 'TwistedFate', 'Zed', 'Kassadin', 'Malzahar'],
        ADC: ['Jhin', 'Caitlyn', 'Ashe', 'Ezreal', 'Jinx'],
        Support: ['Karma', 'Alistar', 'Braum', 'TahmKench', 'Nami'],
      },
      bench: {
        BayBay: ['LeeSin', 'RekSai', 'Elise'],
        Chawy: ['Viktor', 'Cassiopeia', 'Syndra', 'Orianna', 'Ryze'],
        RD: ['Jhin', 'Ezreal', 'Lucian'],
      },
    },
  },

  // ==================== S6 LMS: Flash Wolves (all 6 stages) ====================
  S6_FW: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Maokai', 'Trundle', 'Shen', 'Gnar'],
        Jungle: ['Nidalee', 'Graves', 'Elise', 'RekSai', 'LeeSin', 'Kindred'],
        Mid: ['Viktor', 'Azir', 'Ryze', 'Leblanc', 'Corki', 'Lulu'],
        ADC: ['Kalista', 'Lucian', 'Ezreal', 'Caitlyn', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Thresh', 'Bard', 'TahmKench', 'Karma'],
      },
      bench: {
        Rins: ['Poppy', 'Maokai', 'Gnar'],
        Breeze: ['Lucian', 'Ezreal', 'Caitlyn'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Poppy', 'Maokai', 'Trundle', 'Gnar'],
        Jungle: ['Nidalee', 'Kindred', 'Graves', 'Elise', 'RekSai', 'LeeSin'],
        Mid: ['Azir', 'Ryze', 'Leblanc', 'Viktor', 'AurelionSol', 'Lissandra'],
        ADC: ['Kalista', 'Lucian', 'Sivir', 'Ezreal', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Bard', 'Karma', 'TahmKench', 'Trundle'],
      },
      bench: {
        Rins: ['Ekko', 'Maokai', 'Poppy'],
        Breeze: ['Lucian', 'Ezreal', 'Jhin'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy', 'Trundle', 'Gnar'],
        Jungle: ['Kindred', 'Nidalee', 'Graves', 'Elise', 'LeeSin', 'RekSai'],
        Mid: ['Azir', 'Ryze', 'Leblanc', 'AurelionSol', 'Viktor', 'Lissandra'],
        ADC: ['Lucian', 'Caitlyn', 'Sivir', 'Ezreal', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Bard', 'Karma', 'TahmKench', 'Nami'],
      },
      bench: {
        Rins: ['Ekko', 'Maokai', 'Poppy'],
        Breeze: ['Lucian', 'Caitlyn', 'Ezreal'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Shen', 'Trundle', 'Gnar', 'Maokai', 'Ekko'],
        Jungle: ['RekSai', 'Nidalee', 'Elise', 'Graves', 'Kindred', 'LeeSin'],
        Mid: ['Vladimir', 'Azir', 'Viktor', 'Taliyah', 'Ryze', 'AurelionSol'],
        ADC: ['Sivir', 'Jhin', 'Ashe', 'Caitlyn', 'Ezreal'],
        Support: ['Karma', 'Braum', 'Alistar', 'Bard', 'TahmKench', 'Zyra'],
      },
      bench: {
        Rins: ['Gnar', 'Maokai', 'Ekko'],
        Breeze: ['Sivir', 'Jhin', 'Ezreal'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Shen', 'Ekko', 'Trundle', 'Poppy'],
        Jungle: ['RekSai', 'Elise', 'Nidalee', 'Olaf', 'Graves', 'LeeSin'],
        Mid: ['Taliyah', 'Vladimir', 'Viktor', 'Ryze', 'Syndra', 'AurelionSol'],
        ADC: ['Ashe', 'Jhin', 'Sivir', 'Caitlyn', 'Ezreal'],
        Support: ['TahmKench', 'Braum', 'Karma', 'Bard', 'Alistar', 'Zyra'],
      },
      bench: {
        Rins: ['Gnar', 'Ekko', 'Poppy'],
        Breeze: ['Jhin', 'Ezreal', 'Caitlyn'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Poppy', 'Gnar', 'Trundle', 'Ekko', 'Shen'],
        Jungle: ['Nidalee', 'LeeSin', 'Olaf', 'Elise', 'RekSai', 'Graves'],
        Mid: ['AurelionSol', 'Syndra', 'Ryze', 'Viktor', 'Vladimir', 'Taliyah'],
        ADC: ['Jhin', 'Caitlyn', 'Ashe', 'Ezreal', 'Sivir'],
        Support: ['Karma', 'Alistar', 'Braum', 'TahmKench', 'Bard', 'Zyra'],
      },
      bench: {
        Rins: ['Poppy', 'Gnar', 'Ekko'],
        Breeze: ['Jhin', 'Caitlyn', 'Ezreal'],
      },
    },
  },

  // ==================== S6 WILDCARD (LCL): Albus NoX Luna (3 stages) ====================
  S6_ANX: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Trundle', 'Poppy', 'Gnar', 'Maokai', 'Shen'],
        Jungle: ['Nidalee', 'Olaf', 'Graves', 'RekSai', 'Elise'],
        Mid: ['Anivia', 'Vladimir', 'Viktor', 'Malzahar', 'AurelionSol'],
        ADC: ['Jhin', 'Ezreal', 'Sivir', 'Lucian'],
        Support: ['Brand', 'TahmKench', 'Bard', 'Alistar', 'Taric'],
      },
      bench: {
        unho1y: ['Sivir', 'Ezreal'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Poppy', 'Trundle', 'Shen', 'Ekko'],
        Jungle: ['RekSai', 'Elise', 'Nidalee', 'Olaf', 'Graves'],
        Mid: ['Anivia', 'Vladimir', 'Viktor', 'Malzahar', 'AurelionSol'],
        ADC: ['Jhin', 'Ezreal', 'Ashe', 'Lucian'],
        Support: ['Brand', 'TahmKench', 'Bard', 'Alistar', 'Taric'],
      },
      bench: {
        unho1y: ['Jhin', 'Ashe'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Poppy', 'Trundle', 'Gnar', 'Jayce', 'Rumble'],
        Jungle: ['Nidalee', 'Olaf', 'Graves', 'RekSai', 'LeeSin'],
        Mid: ['Anivia', 'Vladimir', 'Viktor', 'Malzahar', 'AurelionSol'],
        ADC: ['Jhin', 'Ezreal', 'Caitlyn', 'Lucian'],
        Support: ['Brand', 'TahmKench', 'Bard', 'Alistar', 'Taric'],
      },
      bench: {
        unho1y: ['Jhin', 'Ezreal'],
      },
    },
  },

  // ==================== S6 WILDCARD (TCL): SuperMassive eSports (MSI 6.8) ====================
  S6_SUP: {
    S6_MSI: {
      players: {
        Top: ['Maokai', 'Poppy', 'Ekko'],
        Jungle: ['Kindred', 'Graves', 'Gragas'],
        Mid: ['Azir', 'Ryze', 'Leblanc', 'Lissandra'],
        ADC: ['Lucian', 'Sivir', 'Caitlyn'],
        Support: ['Bard', 'Braum', 'Alistar', 'Karma'],
      },
      bench: {
        fabFabulous: ['Poppy', 'Ekko', 'Maokai', 'Trundle'],
        Theokoles: ['Elise', 'RekSai', 'LeeSin'],
      },
    },
  },

  // ==================== S6 WILDCARD (CBLOL): INTZ e-Sports (Worlds 6.18) ====================
  S6_INTZ: {
    S6_WORLDS: {
      players: {
        Top: ['Gnar', 'Kennen', 'Rumble', 'Poppy'],
        Jungle: ['LeeSin', 'Elise', 'RekSai', 'Olaf'],
        Mid: ['Syndra', 'Viktor', 'Cassiopeia', 'Vladimir'],
        ADC: ['Jhin', 'Ezreal', 'Ashe', 'Caitlyn'],
        Support: ['Nami', 'Zyra', 'Karma', 'Bard'],
      },
      bench: {
        Shido: ['RekSai', 'Elise'],
        sNk: ['Lucian', 'Ezreal'],
      },
    },
  },

  // ==================== S6 WILDCARD (OPL): The Chiefs eSports Club (all 6 stages) ====================
  S6_CHF: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Maokai', 'Gnar'],
        Jungle: ['RekSai', 'Elise', 'Gragas'],
        Mid: ['Viktor', 'Azir', 'Leblanc', 'Corki'],
        ADC: ['Lucian', 'Ezreal', 'Kalista', 'Caitlyn'],
        Support: ['Alistar', 'Braum', 'Thresh'],
      },
      bench: {
        Rosey: ['Alistar', 'Braum', 'Trundle'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy'],
        Jungle: ['Gragas', 'Elise', 'Kindred'],
        Mid: ['Azir', 'Ryze', 'Viktor', 'Leblanc'],
        ADC: ['Lucian', 'Ezreal', 'Sivir', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Bard'],
      },
      bench: {
        Rosey: ['Alistar', 'Trundle', 'Thresh'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Maokai', 'Ekko', 'Poppy'],
        Jungle: ['Kindred', 'Gragas', 'Elise'],
        Mid: ['Azir', 'Ryze', 'Leblanc', 'Lissandra'],
        ADC: ['Lucian', 'Caitlyn', 'Sivir', 'Ezreal'],
        Support: ['Alistar', 'Braum', 'Bard'],
      },
      bench: {
        Rosey: ['Braum', 'Trundle', 'Karma'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Maokai', 'Trundle'],
        Jungle: ['RekSai', 'Gragas', 'Elise'],
        Mid: ['Viktor', 'Azir', 'Vladimir', 'Taliyah'],
        ADC: ['Sivir', 'Jhin', 'Lucian', 'Ezreal'],
        Support: ['Karma', 'Braum', 'Nami'],
      },
      bench: {
        Rosey: ['Alistar', 'Braum', 'Thresh'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Ekko', 'Rumble'],
        Jungle: ['RekSai', 'Gragas', 'Elise'],
        Mid: ['Viktor', 'Taliyah', 'Vladimir', 'Syndra'],
        ADC: ['Jhin', 'Ashe', 'Sivir', 'Ezreal'],
        Support: ['Braum', 'Karma', 'TahmKench'],
      },
      bench: {
        Rosey: ['Alistar', 'Trundle', 'Bard'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Gnar', 'Rumble', 'Poppy'],
        Jungle: ['RekSai', 'Elise', 'Olaf'],
        Mid: ['Viktor', 'Syndra', 'Cassiopeia', 'Ryze'],
        ADC: ['Jhin', 'Caitlyn', 'Ezreal', 'Lucian'],
        Support: ['Karma', 'Braum', 'Alistar'],
      },
      bench: {
        Rosey: ['Alistar', 'Braum', 'Thresh'],
      },
    },
  },

  // ==================== S6 WILDCARD (LLN): Lyon Gaming (all 6 stages) ====================
  S6_LYN: {
    S6_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Poppy', 'Shen'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'LeeSin'],
        Mid: ['Viktor', 'Azir', 'Leblanc', 'Corki'],
        ADC: ['Lucian', 'Ezreal', 'Kalista', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Thresh'],
      },
      bench: {
        Boom69: ['Maokai', 'Poppy'],
        Zqbd: ['Alistar', 'Braum', 'Thresh'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy'],
        Jungle: ['Gragas', 'Elise', 'Kindred', 'RekSai'],
        Mid: ['Azir', 'Ryze', 'Leblanc', 'Viktor'],
        ADC: ['Lucian', 'Ezreal', 'Jhin', 'Kalista'],
        Support: ['Alistar', 'Braum', 'Karma'],
      },
      bench: {
        Boom69: ['Poppy', 'Gnar'],
        Zqbd: ['Alistar', 'Braum', 'Bard'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Maokai', 'Ekko', 'Shen'],
        Jungle: ['Kindred', 'Graves', 'Elise', 'Gragas'],
        Mid: ['Azir', 'Ryze', 'Leblanc', 'AurelionSol'],
        ADC: ['Lucian', 'Caitlyn', 'Ezreal', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Bard'],
      },
      bench: {
        Boom69: ['Maokai', 'Poppy'],
        Zqbd: ['Alistar', 'Bard', 'Thresh'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Shen', 'Gnar', 'Maokai'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Nidalee'],
        Mid: ['Viktor', 'Azir', 'Vladimir', 'Taliyah'],
        ADC: ['Jhin', 'Sivir', 'Lucian', 'Ezreal'],
        Support: ['Karma', 'Braum', 'Nami'],
      },
      bench: {
        Boom69: ['Gnar', 'Shen'],
        Zqbd: ['Braum', 'Alistar', 'Bard'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Shen', 'Ekko'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Nidalee'],
        Mid: ['Taliyah', 'Vladimir', 'Viktor', 'Syndra'],
        ADC: ['Jhin', 'Ezreal', 'Ashe', 'Sivir'],
        Support: ['Karma', 'Braum', 'TahmKench'],
      },
      bench: {
        Boom69: ['Maokai', 'Gnar'],
        Zqbd: ['Alistar', 'Braum', 'Bard'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Gnar', 'Poppy', 'Shen'],
        Jungle: ['LeeSin', 'RekSai', 'Elise', 'Olaf'],
        Mid: ['Syndra', 'Viktor', 'Cassiopeia', 'Ryze'],
        ADC: ['Jhin', 'Caitlyn', 'Ezreal', 'Lucian'],
        Support: ['Karma', 'Braum', 'Alistar'],
      },
      bench: {
        Boom69: ['Poppy', 'Gnar'],
        Zqbd: ['Alistar', 'Braum', 'Bard'],
      },
    },
  },

  // ==================== S6 WILDCARD (LJL): Rampage (all 6 stages) ====================
  // Note: worldbook_presets.json rosters Roki (Mid) & Lem0n (bench Mid); Ceros belongs to DFM (S8/S9).
  S6_RPG: {
    S6_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Gnar', 'Poppy'],
        Jungle: ['Gragas', 'RekSai', 'Elise'],
        Mid: ['Viktor', 'Azir', 'Lissandra'],
        ADC: ['Ezreal', 'Lucian', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Thresh', 'Janna'],
      },
      bench: {
        Lem0n: ['Viktor', 'Lissandra'],
        tei: ['Alistar', 'Braum'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy'],
        Jungle: ['Gragas', 'RekSai', 'Kindred'],
        Mid: ['Azir', 'Lissandra', 'Ryze'],
        ADC: ['Sivir', 'Ezreal', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Trundle', 'Bard'],
      },
      bench: {
        Lem0n: ['Azir', 'Lissandra'],
        tei: ['Alistar', 'Thresh'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Maokai', 'Ekko', 'Gnar'],
        Jungle: ['Kindred', 'Gragas', 'Elise'],
        Mid: ['Azir', 'Ryze', 'Lissandra'],
        ADC: ['Sivir', 'Caitlyn', 'Ezreal'],
        Support: ['Alistar', 'Braum', 'Bard', 'Karma'],
      },
      bench: {
        Lem0n: ['Azir', 'Viktor'],
        tei: ['Braum', 'Karma'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Maokai', 'Shen'],
        Jungle: ['RekSai', 'Gragas', 'Elise'],
        Mid: ['Viktor', 'Azir', 'Vladimir'],
        ADC: ['Sivir', 'Jhin', 'Ashe'],
        Support: ['Braum', 'Karma', 'Nami', 'Alistar'],
      },
      bench: {
        Lem0n: ['Viktor', 'Azir'],
        tei: ['Braum', 'Karma'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Ekko', 'Shen'],
        Jungle: ['Gragas', 'RekSai', 'Elise'],
        Mid: ['Viktor', 'Taliyah', 'Zilean'],
        ADC: ['Jhin', 'Sivir', 'Ashe'],
        Support: ['Braum', 'Karma', 'TahmKench', 'Alistar'],
      },
      bench: {
        Lem0n: ['Viktor', 'Lissandra'],
        tei: ['Alistar', 'Karma'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Gnar', 'Poppy', 'Ekko'],
        Jungle: ['Elise', 'RekSai', 'Olaf'],
        Mid: ['Viktor', 'Syndra', 'Zilean'],
        ADC: ['Jhin', 'Ezreal', 'Sivir'],
        Support: ['Braum', 'Alistar', 'Karma', 'Nami'],
      },
      bench: {
        Lem0n: ['Viktor', 'Syndra'],
        tei: ['Alistar', 'Braum'],
      },
    },
  },

  // ==================== S6 VCS (GPL): Saigon Jokers (all 6 stages) ====================
  S6_SAJ: {
    S6_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Poppy', 'Shen'],
        Jungle: ['RekSai', 'Gragas', 'Elise'],
        Mid: ['Viktor', 'Azir', 'Lissandra'],
        ADC: ['Lucian', 'Ezreal', 'Kalista', 'Caitlyn'],
        Support: ['Alistar', 'Braum', 'Thresh'],
      },
      bench: {
        Heaven: ['LeeSin', 'Gragas', 'Nidalee'],
        Warzone: ['Leblanc', 'Azir', 'Viktor'],
        Tsu: ['Alistar', 'Braum', 'Thresh'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy'],
        Jungle: ['Gragas', 'RekSai', 'Kindred'],
        Mid: ['Azir', 'Ryze', 'Lissandra'],
        ADC: ['Lucian', 'Ezreal', 'Kalista', 'Sivir'],
        Support: ['Alistar', 'Braum', 'Trundle'],
      },
      bench: {
        Heaven: ['LeeSin', 'Nidalee', 'Gragas'],
        Warzone: ['Leblanc', 'Azir', 'Ryze'],
        Tsu: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Maokai', 'Ekko', 'Shen'],
        Jungle: ['Kindred', 'Elise', 'Gragas'],
        Mid: ['Azir', 'Ryze', 'Leblanc'],
        ADC: ['Lucian', 'Caitlyn', 'Ezreal', 'Sivir'],
        Support: ['Alistar', 'Braum', 'Bard'],
      },
      bench: {
        Heaven: ['LeeSin', 'Nidalee', 'RekSai'],
        Warzone: ['Leblanc', 'Azir', 'Lissandra'],
        Tsu: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Shen', 'Gnar', 'Maokai'],
        Jungle: ['RekSai', 'Gragas', 'Elise'],
        Mid: ['Viktor', 'Azir', 'Vladimir'],
        ADC: ['Lucian', 'Jhin', 'Sivir', 'Caitlyn'],
        Support: ['Karma', 'Braum', 'Nami'],
      },
      bench: {
        Heaven: ['RekSai', 'Nidalee', 'LeeSin'],
        Warzone: ['Azir', 'Viktor', 'Cassiopeia'],
        Tsu: ['Alistar', 'Braum', 'Thresh'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Shen', 'Ekko'],
        Jungle: ['Gragas', 'RekSai', 'Elise'],
        Mid: ['Viktor', 'Taliyah', 'Lissandra'],
        ADC: ['Jhin', 'Sivir', 'Caitlyn', 'Ashe'],
        Support: ['Braum', 'Karma', 'TahmKench'],
      },
      bench: {
        Heaven: ['Gragas', 'RekSai', 'LeeSin'],
        Warzone: ['Leblanc', 'Viktor', 'Cassiopeia'],
        Tsu: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Gnar', 'Poppy', 'Shen'],
        Jungle: ['RekSai', 'Elise', 'Olaf'],
        Mid: ['Viktor', 'Syndra', 'Lissandra'],
        ADC: ['Jhin', 'Caitlyn', 'Lucian', 'Ezreal'],
        Support: ['Karma', 'Braum', 'Alistar'],
      },
      bench: {
        Heaven: ['LeeSin', 'Nidalee', 'RekSai'],
        Warzone: ['Viktor', 'Cassiopeia', 'Leblanc'],
        Tsu: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
  },
});
