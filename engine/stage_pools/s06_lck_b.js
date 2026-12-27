/**
 * S6（2016）LCK B 组 7 支战队分赛段精修英雄池：
 * S6_AFS / S6_JAG / S6_LZ / S6_CJ / S6_KDM / S6_MVP / S6_ESC
 *
 * 严格遵循：
 * - OVR → 英雄池上限：95+→7, 90–94→6, 85–89→5, 80–84→4, 75–79→3, 70–74→2, <70→1
 * - 赛段版本可用性：6.4（无龙王/岩雀/克烈）、6.6/6.8（无岩雀/克烈）、6.13/6.15（无克烈）、6.18（禁用约里克，无艾翁/卡蜜尔）
 * - 保留各战队核心选手绝活与风格印记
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

export const STAGE_POOLS_S06_LCK_B = Object.freeze({
  S6_AFS: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Gragas', 'Nautilus', 'Rumble'],
        Jungle: ['Nidalee', 'Elise', 'Graves', 'RekSai'],
        Mid: ['Zed', 'Leblanc', 'TwistedFate', 'Ahri'],
        ADC: ['Lucian', 'Kalista', 'Corki', 'Ezreal'],
        Support: ['Thresh', 'Bard', 'Alistar', 'Braum'],
      },
      bench: {
        Lindarang: ['Poppy', 'Maokai', 'Nautilus'],
        SeongHwan: ['Gragas', 'Elise', 'RekSai'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy', 'Gragas'],
        Jungle: ['Nidalee', 'Graves', 'RekSai', 'LeeSin'],
        Mid: ['Leblanc', 'Zed', 'TwistedFate', 'Lissandra'],
        ADC: ['Kalista', 'Lucian', 'Sivir', 'Jhin'],
        Support: ['Bard', 'Thresh', 'Alistar', 'Trundle'],
      },
      bench: {
        Lindarang: ['Poppy', 'Maokai', 'Ekko'],
        SeongHwan: ['Gragas', 'RekSai', 'Nidalee'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Maokai', 'Ekko', 'Poppy', 'Gragas'],
        Jungle: ['Nidalee', 'Elise', 'LeeSin', 'RekSai'],
        Mid: ['Leblanc', 'Zed', 'TwistedFate', 'Ekko'],
        ADC: ['Lucian', 'Sivir', 'Caitlyn', 'Jhin'],
        Support: ['Bard', 'Thresh', 'Nami', 'Alistar'],
      },
      bench: {
        Lindarang: ['Maokai', 'Poppy', 'Ekko'],
        SeongHwan: ['Elise', 'Gragas', 'RekSai'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Rumble', 'Gnar', 'Shen', 'Maokai'],
        Jungle: ['RekSai', 'Nidalee', 'Elise', 'LeeSin'],
        Mid: ['Leblanc', 'TwistedFate', 'Taliyah', 'Kassadin'],
        ADC: ['Jhin', 'Ashe', 'Sivir', 'Lucian'],
        Support: ['Nami', 'Bard', 'Karma', 'Thresh'],
      },
      bench: {
        Lindarang: ['Gnar', 'Maokai', 'Trundle'],
        SeongHwan: ['RekSai', 'Gragas', 'Elise'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Rumble', 'Ekko', 'Shen'],
        Jungle: ['Elise', 'RekSai', 'Nidalee', 'LeeSin'],
        Mid: ['Kassadin', 'Leblanc', 'Taliyah', 'Viktor'],
        ADC: ['Ashe', 'Jhin', 'Sivir', 'Ezreal'],
        Support: ['Karma', 'Bard', 'Nami', 'TahmKench'],
      },
      bench: {
        Lindarang: ['Gnar', 'Ekko', 'Shen'],
        SeongHwan: ['Gragas', 'RekSai', 'Elise'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Rumble', 'Kennen', 'Gnar', 'Poppy'],
        Jungle: ['Nidalee', 'LeeSin', 'Elise', 'RekSai'],
        Mid: ['Leblanc', 'Zed', 'TwistedFate', 'Ryze'],
        ADC: ['Jhin', 'Caitlyn', 'Ezreal', 'Ashe'],
        Support: ['Nami', 'Karma', 'Bard', 'Thresh'],
      },
      bench: {
        Lindarang: ['Poppy', 'Gnar', 'Rumble'],
        SeongHwan: ['Elise', 'RekSai', 'LeeSin'],
      },
    },
  },

  S6_JAG: {
    S6_SPRING_REG: {
      players: {
        Top: ['Gangplank', 'Poppy', 'Graves', 'Maokai'],
        Jungle: ['Elise', 'Graves', 'RekSai', 'Gragas'],
        Mid: ['Viktor', 'Azir', 'Ryze', 'Lissandra'],
        ADC: ['Ezreal', 'Kalista', 'Lucian', 'Corki'],
        Support: ['Alistar', 'Braum', 'Trundle', 'Thresh'],
      },
      bench: {
        SoHwan: ['Fiora', 'Poppy', 'Gnar'],
        Blanc: ['Viktor', 'Azir', 'Leblanc', 'Lissandra'],
        Sweet: ['Braum', 'Alistar', 'Trundle'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Poppy', 'Maokai', 'Graves', 'Gangplank'],
        Jungle: ['Kindred', 'Graves', 'Gragas', 'Elise'],
        Mid: ['Azir', 'Ryze', 'Viktor', 'Lissandra'],
        ADC: ['Sivir', 'Ezreal', 'Kalista', 'Lucian'],
        Support: ['Alistar', 'Braum', 'Trundle', 'Karma'],
      },
      bench: {
        SoHwan: ['Ekko', 'Poppy', 'Fiora'],
        Blanc: ['Azir', 'Leblanc', 'Ryze', 'Lissandra'],
        Sweet: ['Braum', 'Alistar', 'Trundle'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Maokai', 'Poppy', 'Graves', 'Trundle'],
        Jungle: ['Kindred', 'Graves', 'Elise', 'RekSai'],
        Mid: ['Azir', 'Ryze', 'Viktor', 'Lissandra'],
        ADC: ['Sivir', 'Ezreal', 'Caitlyn', 'Lucian'],
        Support: ['Alistar', 'Braum', 'Karma', 'Bard'],
      },
      bench: {
        SoHwan: ['Ekko', 'Poppy', 'Fiora'],
        Blanc: ['Azir', 'Leblanc', 'Ryze', 'Ekko'],
        Sweet: ['Braum', 'Alistar', 'Karma'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Maokai', 'Trundle', 'Shen', 'Gnar'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Kindred'],
        Mid: ['Viktor', 'Azir', 'Ryze', 'Vladimir'],
        ADC: ['Sivir', 'Ezreal', 'Ashe', 'Jhin'],
        Support: ['Karma', 'Braum', 'Nami', 'Alistar'],
      },
      bench: {
        SoHwan: ['Gnar', 'Irelia', 'Ekko'],
        Blanc: ['Viktor', 'Azir', 'Vladimir', 'Leblanc'],
        Sweet: ['Karma', 'Braum', 'Trundle'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gangplank', 'Gnar', 'Shen', 'Trundle'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Hecarim'],
        Mid: ['Viktor', 'Taliyah', 'Vladimir', 'Ryze'],
        ADC: ['Sivir', 'Ashe', 'Jhin', 'Ezreal'],
        Support: ['Braum', 'Karma', 'TahmKench', 'Trundle'],
      },
      bench: {
        SoHwan: ['Gnar', 'Ekko', 'Irelia'],
        Blanc: ['Vladimir', 'Viktor', 'Taliyah', 'Leblanc'],
        Sweet: ['Braum', 'Trundle', 'Karma'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Poppy', 'Gnar', 'Trundle', 'Rumble'],
        Jungle: ['Elise', 'RekSai', 'Olaf', 'LeeSin'],
        Mid: ['Viktor', 'Ryze', 'Cassiopeia', 'Orianna'],
        ADC: ['Ezreal', 'Caitlyn', 'Sivir', 'Jhin'],
        Support: ['Karma', 'Braum', 'Nami', 'Alistar'],
      },
      bench: {
        SoHwan: ['Gnar', 'Poppy', 'Irelia'],
        Blanc: ['Viktor', 'Vladimir', 'Syndra', 'Ryze'],
        Sweet: ['Karma', 'Braum', 'Alistar'],
      },
    },
  },

  S6_LZ: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Maokai', 'Fiora', 'Gnar'],
        Jungle: ['Nidalee', 'Elise', 'Graves', 'RekSai'],
        Mid: ['Azir', 'Viktor', 'Corki', 'Leblanc'],
        ADC: ['Lucian', 'Kalista', 'Ezreal', 'Corki'],
        Support: ['Alistar', 'Braum', 'Bard', 'Thresh'],
      },
      bench: {
        Flame: ['Fiora', 'Gangplank', 'Poppy', 'Gnar'],
        Crash: ['Nidalee', 'LeeSin', 'Graves', 'Elise'],
        Frozen: ['Viktor', 'Azir', 'Lissandra', 'Orianna'],
        'Cpt Jack': ['Kalista', 'Lucian', 'Ezreal', 'Sivir'],
        Emperor: ['Lucian', 'Kalista', 'Ezreal', 'Caitlyn'],
        Zzus: ['Alistar', 'Braum', 'Trundle'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy', 'Trundle'],
        Jungle: ['Nidalee', 'Kindred', 'Graves', 'Elise'],
        Mid: ['Azir', 'Ryze', 'Leblanc', 'Corki'],
        ADC: ['Kalista', 'Lucian', 'Sivir', 'Ezreal'],
        Support: ['Alistar', 'Braum', 'Bard', 'Trundle'],
      },
      bench: {
        Flame: ['Ekko', 'Poppy', 'Fiora', 'Gangplank'],
        Crash: ['Nidalee', 'LeeSin', 'Kindred', 'Gragas'],
        Frozen: ['Azir', 'Lissandra', 'Karma', 'Orianna'],
        'Cpt Jack': ['Sivir', 'Kalista', 'Ezreal', 'Lucian'],
        Emperor: ['Lucian', 'Kalista', 'Jhin', 'Ezreal'],
        Zzus: ['Alistar', 'Braum', 'Trundle'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Maokai', 'Ekko', 'Poppy', 'Trundle'],
        Jungle: ['Nidalee', 'Kindred', 'Elise', 'Graves'],
        Mid: ['Azir', 'Ryze', 'Leblanc', 'Lulu'],
        ADC: ['Lucian', 'Caitlyn', 'Sivir', 'Ezreal'],
        Support: ['Alistar', 'Braum', 'Bard', 'Karma'],
      },
      bench: {
        Flame: ['Ekko', 'Fiora', 'Gnar', 'Maokai'],
        Crash: ['Nidalee', 'Kindred', 'LeeSin', 'Graves'],
        Frozen: ['Azir', 'Lissandra', 'Ryze', 'Orianna'],
        'Cpt Jack': ['Sivir', 'Caitlyn', 'Ezreal', 'Kalista'],
        Emperor: ['Lucian', 'Caitlyn', 'Jhin', 'Ezreal'],
        Zzus: ['Alistar', 'Braum', 'Trundle'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Irelia', 'Gnar', 'Maokai', 'Trundle'],
        Jungle: ['Nidalee', 'Elise', 'RekSai', 'Gragas'],
        Mid: ['Azir', 'Viktor', 'Vladimir', 'Leblanc'],
        ADC: ['Sivir', 'Jhin', 'Lucian', 'Ezreal'],
        Support: ['Karma', 'Braum', 'Bard', 'Nami'],
      },
      bench: {
        Flame: ['Gnar', 'Rumble', 'Irelia', 'Ekko'],
        Crash: ['Nidalee', 'RekSai', 'Gragas', 'LeeSin'],
        Frozen: ['Viktor', 'Azir', 'Malzahar', 'Cassiopeia'],
        'Cpt Jack': ['Sivir', 'Ashe', 'Ezreal', 'Caitlyn'],
        Emperor: ['Jhin', 'Lucian', 'Ashe', 'Caitlyn'],
        Zzus: ['Braum', 'Alistar', 'Karma'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Irelia', 'Shen', 'Ekko'],
        Jungle: ['RekSai', 'Elise', 'Nidalee', 'Gragas'],
        Mid: ['Viktor', 'Vladimir', 'Taliyah', 'Cassiopeia'],
        ADC: ['Sivir', 'Ashe', 'Jhin', 'Ezreal'],
        Support: ['TahmKench', 'Braum', 'Karma', 'Bard'],
      },
      bench: {
        Flame: ['Gnar', 'Rumble', 'Ekko', 'Irelia'],
        Crash: ['Gragas', 'RekSai', 'Nidalee', 'LeeSin'],
        Frozen: ['Malzahar', 'Viktor', 'Cassiopeia', 'Taliyah'],
        'Cpt Jack': ['Sivir', 'Ashe', 'Caitlyn', 'Ezreal'],
        Emperor: ['Jhin', 'Ashe', 'Lucian', 'Ezreal'],
        Zzus: ['Braum', 'Trundle', 'TahmKench'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Gnar', 'Irelia', 'Poppy', 'Trundle'],
        Jungle: ['Nidalee', 'Elise', 'LeeSin', 'Olaf'],
        Mid: ['Syndra', 'Viktor', 'Ryze', 'Cassiopeia'],
        ADC: ['Ezreal', 'Jhin', 'Caitlyn', 'Lucian'],
        Support: ['Karma', 'Nami', 'Alistar', 'Braum'],
      },
      bench: {
        Flame: ['Kennen', 'Rumble', 'Gnar', 'Jayce'],
        Crash: ['LeeSin', 'Nidalee', 'Olaf', 'Elise'],
        Frozen: ['Viktor', 'Cassiopeia', 'Malzahar', 'Syndra'],
        'Cpt Jack': ['Sivir', 'Ezreal', 'Caitlyn', 'Ashe'],
        Emperor: ['Jhin', 'Ezreal', 'Lucian', 'Caitlyn'],
        Zzus: ['Braum', 'Alistar', 'Karma'],
      },
    },
  },

  S6_CJ: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Maokai', 'Nautilus', 'Fiora'],
        Jungle: ['Gragas', 'Elise', 'RekSai'],
        Mid: ['Zed', 'Azir', 'Viktor', 'Leblanc'],
        ADC: ['Ezreal', 'Lucian', 'Kalista', 'Jhin'],
        Support: ['Thresh', 'Alistar', 'Braum', 'Blitzcrank'],
      },
      bench: {
        Shy: ['Poppy', 'Maokai', 'Shen', 'Gnar'],
        Haru: ['Elise', 'Gragas', 'RekSai', 'LeeSin'],
        Sky: ['Viktor', 'Lissandra', 'Lulu', 'Azir'],
        Ghost: ['Ezreal', 'Lucian', 'Sivir'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy', 'Trundle'],
        Jungle: ['Gragas', 'RekSai', 'Kindred'],
        Mid: ['Azir', 'Zed', 'Ryze', 'Leblanc'],
        ADC: ['Lucian', 'Ezreal', 'Jhin', 'Sivir'],
        Support: ['Thresh', 'Alistar', 'Braum', 'Bard'],
      },
      bench: {
        Shy: ['Maokai', 'Poppy', 'Trundle', 'Shen'],
        Haru: ['Gragas', 'RekSai', 'Elise', 'LeeSin'],
        Sky: ['Lissandra', 'Azir', 'Lulu', 'Corki'],
        Ghost: ['Lucian', 'Sivir', 'Ezreal'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy', 'Gnar'],
        Jungle: ['Gragas', 'Elise', 'RekSai'],
        Mid: ['Azir', 'Ryze', 'Leblanc', 'Zed'],
        ADC: ['Lucian', 'Ezreal', 'Caitlyn', 'Jhin'],
        Support: ['Thresh', 'Bard', 'Alistar', 'Braum'],
      },
      bench: {
        Shy: ['Maokai', 'Poppy', 'Trundle', 'Gnar'],
        Haru: ['Elise', 'RekSai', 'Gragas', 'LeeSin'],
        Sky: ['Lissandra', 'Azir', 'Lulu', 'Ryze'],
        Ghost: ['Lucian', 'Sivir', 'Caitlyn'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Maokai', 'Trundle', 'Shen'],
        Jungle: ['Gragas', 'RekSai', 'Elise'],
        Mid: ['Azir', 'Viktor', 'Taliyah', 'Leblanc'],
        ADC: ['Jhin', 'Sivir', 'Ashe', 'Ezreal'],
        Support: ['Thresh', 'Bard', 'Braum', 'Blitzcrank'],
      },
      bench: {
        Shy: ['Shen', 'Maokai', 'Gnar', 'Jax'],
        Haru: ['RekSai', 'Gragas', 'Elise', 'LeeSin'],
        Sky: ['Viktor', 'Taliyah', 'Malzahar', 'Lissandra'],
        Ghost: ['Ashe', 'Sivir', 'Jhin'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Ekko', 'Gnar', 'Shen', 'Trundle'],
        Jungle: ['Gragas', 'RekSai', 'Elise'],
        Mid: ['Taliyah', 'Viktor', 'Malzahar', 'Ryze'],
        ADC: ['Jhin', 'Ashe', 'Sivir', 'Ezreal'],
        Support: ['Thresh', 'Braum', 'Bard', 'Alistar'],
      },
      bench: {
        Shy: ['Shen', 'Gnar', 'Irelia', 'Maokai'],
        Haru: ['Gragas', 'RekSai', 'Elise', 'Hecarim'],
        Sky: ['Taliyah', 'Malzahar', 'Viktor', 'Lissandra'],
        Ghost: ['Ashe', 'Jhin', 'Sivir'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Poppy', 'Gnar', 'Ekko', 'Rumble'],
        Jungle: ['Elise', 'RekSai', 'Olaf'],
        Mid: ['Syndra', 'Viktor', 'Ryze', 'Orianna'],
        ADC: ['Jhin', 'Ezreal', 'Caitlyn', 'Lucian'],
        Support: ['Thresh', 'Alistar', 'Braum', 'Bard'],
      },
      bench: {
        Shy: ['Poppy', 'Gnar', 'Rumble', 'Shen'],
        Haru: ['LeeSin', 'Elise', 'RekSai', 'Olaf'],
        Sky: ['Viktor', 'Malzahar', 'Orianna', 'Ryze'],
        Ghost: ['Ashe', 'Ezreal', 'Jhin'],
      },
    },
  },

  S6_KDM: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Nautilus', 'Maokai'],
        Jungle: ['Gragas', 'Elise', 'RekSai'],
        Mid: ['Viktor', 'Azir', 'Lissandra', 'Corki'],
        ADC: ['Lucian', 'Ezreal', 'Kalista', 'Corki'],
        Support: ['Alistar', 'Braum', 'Trundle'],
      },
      bench: {
        Roach: ['Poppy', 'Maokai', 'Trundle'],
        Punch: ['Gragas', 'Elise', 'RekSai'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Poppy', 'Maokai', 'Ekko'],
        Jungle: ['Gragas', 'Kindred', 'Elise'],
        Mid: ['Azir', 'Ryze', 'Lissandra', 'Corki'],
        ADC: ['Sivir', 'Lucian', 'Ezreal', 'Kalista'],
        Support: ['Alistar', 'Braum', 'Trundle'],
      },
      bench: {
        Roach: ['Ekko', 'Poppy', 'Maokai'],
        Punch: ['Kindred', 'Gragas', 'Elise'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Maokai', 'Poppy', 'Ekko'],
        Jungle: ['Kindred', 'Elise', 'Gragas'],
        Mid: ['Azir', 'Ryze', 'Lissandra', 'Leblanc'],
        ADC: ['Sivir', 'Lucian', 'Caitlyn', 'Ezreal'],
        Support: ['Alistar', 'Braum', 'Bard'],
      },
      bench: {
        Roach: ['Maokai', 'Ekko', 'Poppy'],
        Punch: ['Kindred', 'Gragas', 'Elise'],
      },
    },
  },

  S6_MVP: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Sion', 'Gnar', 'Shen', 'Maokai'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Hecarim'],
        Mid: ['Viktor', 'Malzahar', 'Vladimir', 'Azir'],
        ADC: ['Sivir', 'Jhin', 'Ashe', 'Caitlyn'],
        Support: ['Sion', 'Bard', 'Karma', 'Braum'],
      },
      bench: {},
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Sion', 'Gnar', 'Ekko', 'Shen'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Hecarim'],
        Mid: ['Malzahar', 'Taliyah', 'Viktor', 'Syndra'],
        ADC: ['Ashe', 'Jhin', 'Sivir', 'Caitlyn'],
        Support: ['Sion', 'Karma', 'TahmKench', 'Bard'],
      },
      bench: {},
    },
    S6_WORLDS: {
      players: {
        Top: ['Sion', 'Poppy', 'Gnar', 'Ekko'],
        Jungle: ['Elise', 'RekSai', 'Olaf', 'Zac'],
        Mid: ['Syndra', 'Viktor', 'Malzahar', 'Cassiopeia'],
        ADC: ['Jhin', 'Caitlyn', 'Ashe', 'Sivir'],
        Support: ['Sion', 'Karma', 'Zyra', 'Nami'],
      },
      bench: {},
    },
  },

  S6_ESC: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Shen', 'Maokai', 'Irelia'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Nidalee'],
        Mid: ['Viktor', 'Azir', 'Cassiopeia', 'Vladimir'],
        ADC: ['Jhin', 'Sivir', 'Ashe', 'Ezreal'],
        Support: ['Bard', 'Thresh', 'Karma', 'Braum'],
      },
      bench: {
        Ares: ['RekSai', 'Gragas', 'Elise'],
        Totoro: ['Karma', 'Braum', 'Alistar'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Shen', 'Ekko', 'Irelia'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Hecarim'],
        Mid: ['Taliyah', 'Viktor', 'Cassiopeia', 'Syndra'],
        ADC: ['Jhin', 'Ashe', 'Sivir', 'Ezreal'],
        Support: ['Bard', 'Thresh', 'Karma', 'TahmKench'],
      },
      bench: {
        Ares: ['Gragas', 'RekSai', 'Elise'],
        Totoro: ['TahmKench', 'Braum', 'Karma'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Gnar', 'Poppy', 'Ekko', 'Rumble'],
        Jungle: ['Elise', 'RekSai', 'Olaf', 'LeeSin'],
        Mid: ['Syndra', 'Cassiopeia', 'Viktor', 'Ryze'],
        ADC: ['Jhin', 'Ezreal', 'Caitlyn', 'Ashe'],
        Support: ['Bard', 'Thresh', 'Karma', 'Nami'],
      },
      bench: {
        Ares: ['LeeSin', 'Elise', 'RekSai'],
        Totoro: ['Karma', 'Braum', 'TahmKench'],
      },
    },
  },
});

deepFreeze(STAGE_POOLS_S06_LCK_B);
