/**
 * S6（2016）LCK A 组（核心豪门）世界书赛段英雄池精修表
 * 覆盖预设：S6_SKT（6 赛段）、S6_ROX（6 赛段）、S6_KT（4 赛段）、S6_SSG（1 赛段）、S6_SSG_WRAITH（2 赛段）
 *
 * 严格遵循：
 * - OVR -> 英雄池数量：95+→7 / 90–94→6 / 85–89→5 / 80–84→4 / 75–79→3 / 70–74→2 / <70→1
 *   （注：presets 实值为 Bengi=91→6、Peanut=94→6、PraY=94→6、Bang=94→6、Ssumday=94→6、Crown(WORLDS)=94→6、Ambition(WORLDS)=92→6）
 * - 严格防穿越：
 *   S6_SPRING_REG (6.4) 无 AurelionSol/Taliyah/Kled/Ivern/Camille
 *   S6_SPRING_PO  (6.6) 无 AurelionSol/Taliyah/Kled/Ivern/Camille（索尔 6.7 赛场解禁）
 *   S6_MSI        (6.8) 无 Taliyah/Kled/Ivern/Camille
 *   S6_SUMMER_REG (6.13) / S6_SUMMER_PO (6.15) 无 Kled/Ivern/Camille
 *   S6_WORLDS     (6.18) 禁用 Yorick，无 Ivern/Camille
 */

const freezeDeep = (val) => {
  if (val && typeof val === 'object' && !Object.isFrozen(val)) {
    Object.freeze(val);
    for (const v of Object.values(val)) freezeDeep(v);
  }
  return val;
};

export const STAGE_POOLS_S06_LCK_A = freezeDeep({
  S6_SKT: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Trundle', 'Gangplank', 'Fiora', 'Nautilus', 'Maokai'],
        Jungle: ['Elise', 'RekSai', 'Gragas', 'LeeSin', 'Nidalee', 'Kindred'],
        Mid: ['Lulu', 'Ryze', 'Corki', 'Viktor', 'TwistedFate', 'Leblanc', 'Azir'],
        ADC: ['Kalista', 'Lucian', 'Ezreal', 'Sivir', 'Caitlyn', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Bard', 'TahmKench', 'Janna', 'Trundle'],
      },
      bench: {
        Blank: ['Graves', 'Nidalee', 'Kindred', 'Elise', 'Gragas'],
        Scout: ['Azir', 'Leblanc', 'Viktor', 'Corki'],
        TaeHoon: ['Alistar', 'Braum', 'Thresh'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Poppy', 'Maokai', 'Trundle', 'Gangplank', 'Nautilus'],
        Jungle: ['Elise', 'RekSai', 'Gragas', 'LeeSin', 'Kindred', 'Olaf'],
        Mid: ['Ryze', 'Azir', 'Lulu', 'Leblanc', 'Corki', 'Viktor', 'Zilean'],
        ADC: ['Kalista', 'Lucian', 'Ezreal', 'Sivir', 'Jhin', 'Caitlyn'],
        Support: ['Alistar', 'Braum', 'Trundle', 'Bard', 'Karma', 'TahmKench'],
      },
      bench: {
        Blank: ['Kindred', 'Nidalee', 'Graves', 'Gragas', 'Elise'],
        Scout: ['Azir', 'Leblanc', 'Ryze', 'Corki'],
        TaeHoon: ['Alistar', 'Braum', 'Karma'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy', 'Trundle', 'Nautilus', 'Gnar'],
        Jungle: ['Elise', 'RekSai', 'Gragas', 'LeeSin', 'Kindred', 'Olaf'],
        Mid: ['Ryze', 'Azir', 'Leblanc', 'Ekko', 'Karma', 'Lulu', 'Zilean'],
        ADC: ['Lucian', 'Sivir', 'Caitlyn', 'Ezreal', 'Kalista', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Bard', 'Karma', 'Nami', 'TahmKench'],
      },
      bench: {
        Blank: ['Kindred', 'Nidalee', 'Graves', 'Elise', 'Gragas'],
        Scout: ['Azir', 'Leblanc', 'Ryze', 'Viktor'],
        TaeHoon: ['Alistar', 'Braum', 'Karma'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Trundle', 'Gnar', 'Shen', 'Irelia', 'Ekko', 'Maokai'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Olaf', 'LeeSin', 'Nidalee'],
        Mid: ['Taliyah', 'Vladimir', 'Viktor', 'Karma', 'Azir', 'Ryze', 'Cassiopeia'],
        ADC: ['Sivir', 'Jhin', 'Ashe', 'Caitlyn', 'Ezreal', 'Lucian'],
        Support: ['Karma', 'Braum', 'Nami', 'Zyra', 'Alistar', 'Bard'],
      },
      bench: {
        Blank: ['RekSai', 'Gragas', 'Nidalee', 'Elise', 'Graves'],
        Scout: ['Azir', 'Viktor', 'Vladimir', 'Taliyah'],
        TaeHoon: ['Karma', 'Braum', 'Nami'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Gangplank', 'Ekko', 'Shen', 'Trundle', 'Irelia'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Olaf', 'LeeSin', 'Nidalee'],
        Mid: ['Taliyah', 'Vladimir', 'Viktor', 'Karma', 'Ryze', 'Cassiopeia', 'Malzahar'],
        ADC: ['Ashe', 'Jhin', 'Sivir', 'Ezreal', 'Caitlyn', 'Lucian'],
        Support: ['Karma', 'Braum', 'TahmKench', 'Nami', 'Alistar', 'Bard'],
      },
      bench: {
        Blank: ['Gragas', 'RekSai', 'Elise', 'Nidalee', 'Hecarim'],
        Scout: ['Taliyah', 'Vladimir', 'Viktor', 'Cassiopeia'],
        TaeHoon: ['Karma', 'Braum', 'TahmKench'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Trundle', 'Poppy', 'Gnar', 'Ekko', 'Jayce', 'Rumble'],
        Jungle: ['Olaf', 'Elise', 'LeeSin', 'Nidalee', 'RekSai', 'Gragas'],
        Mid: ['Syndra', 'Ryze', 'Orianna', 'Viktor', 'Cassiopeia', 'AurelionSol', 'Zilean'],
        ADC: ['Ezreal', 'Jhin', 'Ashe', 'Caitlyn', 'Sivir', 'Lucian'],
        Support: ['Nami', 'Karma', 'Zyra', 'Alistar', 'Braum', 'TahmKench'],
      },
      bench: {
        Blank: ['Zac', 'Elise', 'Olaf', 'Nidalee', 'Graves'],
        Scout: ['Ryze', 'Syndra', 'Cassiopeia', 'Viktor'],
        TaeHoon: ['Karma', 'Braum', 'Nami'],
      },
    },
  },

  S6_ROX: {
    S6_SPRING_REG: {
      players: {
        Top: ['Fiora', 'Gangplank', 'Poppy', 'Rumble', 'Ekko', 'Gnar', 'Graves'],
        Jungle: ['Nidalee', 'Elise', 'Kindred', 'Graves', 'LeeSin', 'RekSai'],
        Mid: ['Viktor', 'Corki', 'Lulu', 'Leblanc', 'Orianna'],
        ADC: ['Kalista', 'Ezreal', 'Sivir', 'Jhin', 'Ashe', 'Caitlyn'],
        Support: ['Alistar', 'Braum', 'Bard', 'TahmKench', 'Janna', 'Trundle', 'Thresh'],
      },
      bench: {
        Sylph: ['Poppy', 'Nautilus'],
        Cry: ['Viktor', 'Azir', 'Lulu', 'Leblanc'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Poppy', 'Maokai', 'Gangplank', 'Graves', 'Fiora', 'Rumble'],
        Jungle: ['Kindred', 'Nidalee', 'Graves', 'Elise', 'LeeSin', 'RekSai'],
        Mid: ['Viktor', 'Azir', 'Lulu', 'Karma', 'Orianna'],
        ADC: ['Kalista', 'Sivir', 'Ezreal', 'Jhin', 'Ashe', 'Twitch'],
        Support: ['Alistar', 'Braum', 'Trundle', 'Bard', 'Karma', 'TahmKench', 'Thresh'],
      },
      bench: {
        Sylph: ['Poppy', 'Maokai'],
        Cry: ['Azir', 'Viktor', 'Ryze', 'Lulu'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy', 'Fiora', 'Graves', 'Trundle', 'Gnar'],
        Jungle: ['Kindred', 'Nidalee', 'Graves', 'Elise', 'LeeSin', 'RekSai'],
        Mid: ['Azir', 'Karma', 'Lulu', 'Viktor', 'AurelionSol'],
        ADC: ['Sivir', 'Caitlyn', 'Ezreal', 'Kalista', 'Jhin', 'Twitch'],
        Support: ['Alistar', 'Braum', 'Bard', 'Karma', 'Nami', 'TahmKench', 'Trundle'],
      },
      bench: {
        Sylph: ['Maokai', 'Poppy'],
        Cry: ['Azir', 'Ryze', 'Leblanc', 'Viktor'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Irelia', 'Gnar', 'Rumble', 'Shen', 'Trundle', 'Gangplank', 'Ekko'],
        Jungle: ['Nidalee', 'Elise', 'RekSai', 'Graves', 'Kindred', 'LeeSin'],
        Mid: ['Viktor', 'Taliyah', 'Vladimir', 'Malzahar', 'Karma'],
        ADC: ['Ashe', 'Jhin', 'Sivir', 'Caitlyn', 'Ezreal', 'Twitch'],
        Support: ['Karma', 'Braum', 'Nami', 'Zyra', 'Alistar', 'Bard', 'TahmKench'],
      },
      bench: {
        Sylph: ['Maokai', 'Trundle'],
        Cry: ['Viktor', 'Azir', 'Malzahar', 'Taliyah'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Gangplank', 'Rumble', 'Irelia', 'Shen', 'Ekko', 'Kennen'],
        Jungle: ['RekSai', 'Elise', 'Nidalee', 'Graves', 'Olaf', 'LeeSin'],
        Mid: ['Taliyah', 'Viktor', 'Vladimir', 'Malzahar', 'Karma'],
        ADC: ['Ashe', 'Jhin', 'Sivir', 'Ezreal', 'Caitlyn', 'Twitch'],
        Support: ['Karma', 'Braum', 'TahmKench', 'Nami', 'Alistar', 'Bard', 'Zyra'],
      },
      bench: {
        Sylph: ['Maokai', 'Shen'],
        Cry: ['Taliyah', 'Malzahar', 'Viktor', 'Vladimir'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Kennen', 'Rumble', 'Jayce', 'Poppy', 'Gnar', 'Irelia', 'Kled'],
        Jungle: ['LeeSin', 'Nidalee', 'Elise', 'Olaf', 'RekSai', 'Graves'],
        Mid: ['Viktor', 'Karma', 'AurelionSol', 'Orianna', 'Malzahar'],
        ADC: ['Ashe', 'Jhin', 'Ezreal', 'Caitlyn', 'Sivir', 'Twitch'],
        Support: ['MissFortune', 'Zyra', 'Karma', 'Nami', 'Alistar', 'Braum', 'TahmKench'],
      },
      bench: {
        Sylph: ['Poppy', 'Trundle'],
        Cry: ['Viktor', 'Malzahar', 'Ryze', 'Cassiopeia'],
      },
    },
  },

  S6_KT: {
    S6_SPRING_REG: {
      players: {
        Top: ['Fiora', 'Gangplank', 'Poppy', 'Nautilus', 'Maokai', 'Trundle'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Nidalee', 'Graves', 'Kindred', 'LeeSin'],
        Mid: ['Lissandra', 'Viktor', 'Azir', 'Lulu', 'Corki'],
        ADC: ['Kalista', 'Lucian', 'Ezreal', 'Sivir', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Bard', 'TahmKench', 'Trundle'],
      },
      bench: {
        Steal: ['RekSai', 'Gragas', 'Elise'],
        IgNar: ['Thresh', 'Alistar', 'Braum', 'Bard'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Poppy', 'Maokai', 'Gangplank', 'Trundle', 'Graves'],
        Jungle: ['Gragas', 'Kindred', 'Nidalee', 'Graves', 'Elise', 'RekSai', 'LeeSin'],
        Mid: ['Lissandra', 'Azir', 'Ryze', 'Lulu', 'Karma'],
        ADC: ['Sivir', 'Ezreal', 'Jhin', 'Lucian', 'Kalista'],
        Support: ['Alistar', 'Braum', 'Trundle', 'Bard', 'TahmKench'],
      },
      bench: {
        Steal: ['Gragas', 'RekSai', 'Elise'],
        IgNar: ['Alistar', 'Braum', 'Bard', 'Thresh'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Shen', 'Trundle', 'Gnar', 'Irelia', 'Ekko', 'Gangplank'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Nidalee', 'Graves', 'Hecarim', 'Kindred'],
        Mid: ['AurelionSol', 'Taliyah', 'Viktor', 'Azir', 'Karma'],
        ADC: ['Sivir', 'Jhin', 'Ashe', 'Ezreal', 'Lucian'],
        Support: ['Braum', 'Bard', 'Alistar', 'Trundle', 'TahmKench'],
      },
      bench: {
        Steal: ['RekSai', 'Gragas', 'Elise'],
        IgNar: ['Bard', 'Alistar', 'Braum', 'Thresh'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Gangplank', 'Ekko', 'Shen', 'Irelia', 'Trundle'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Nidalee', 'Graves', 'Hecarim', 'Olaf'],
        Mid: ['Taliyah', 'AurelionSol', 'Malzahar', 'Karma', 'Viktor'],
        ADC: ['Ashe', 'Jhin', 'Sivir', 'Ezreal', 'Lucian'],
        Support: ['TahmKench', 'Braum', 'Trundle', 'Bard', 'Alistar'],
      },
      bench: {
        Steal: ['Gragas', 'RekSai', 'Elise'],
        IgNar: ['Bard', 'Alistar', 'Braum', 'Thresh'],
      },
    },
  },

  S6_SSG: {
    S6_WORLDS: {
      players: {
        Top: ['Kennen', 'Rumble', 'Gnar', 'Poppy', 'Ekko', 'Jayce'],
        Jungle: ['Olaf', 'RekSai', 'Skarner', 'Elise', 'LeeSin', 'Nidalee'],
        Mid: ['Viktor', 'Cassiopeia', 'Ryze', 'Orianna', 'Malzahar', 'Varus'],
        ADC: ['Jhin', 'Ezreal', 'Caitlyn', 'Ashe', 'Sivir', 'Lucian'],
        Support: ['Zyra', 'Karma', 'TahmKench', 'Nami', 'Braum', 'Alistar'],
      },
      bench: {
        Helper: ['Poppy', 'Gnar', 'Trundle', 'Ekko'],
        Stitch: ['Ezreal', 'Lucian', 'Jhin', 'Sivir'],
        Wraith: ['Alistar', 'TahmKench', 'Braum', 'Bard', 'Karma'],
      },
    },
  },

  S6_SSG_WRAITH: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Shen', 'Ekko', 'Irelia', 'Rumble', 'Poppy'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Nidalee', 'Graves', 'Olaf'],
        Mid: ['Viktor', 'Azir', 'Vladimir', 'Taliyah', 'Cassiopeia', 'Ryze'],
        ADC: ['Ashe', 'Sivir', 'Jhin', 'Ezreal', 'Caitlyn'],
        Support: ['Braum', 'Karma', 'TahmKench', 'Alistar', 'Bard'],
      },
      bench: {
        Helper: ['Maokai', 'Trundle', 'Gnar', 'Shen'],
        Stitch: ['Lucian', 'Ezreal', 'Sivir', 'Jhin'],
        CoreJJ: ['Zyra', 'Karma', 'Nami', 'TahmKench', 'Braum', 'Bard'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Shen', 'Ekko', 'Gangplank', 'Poppy', 'Rumble'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Nidalee', 'Olaf', 'Hecarim'],
        Mid: ['Viktor', 'Taliyah', 'Vladimir', 'Cassiopeia', 'Malzahar', 'Ryze'],
        ADC: ['Ashe', 'Jhin', 'Sivir', 'Ezreal', 'Caitlyn'],
        Support: ['TahmKench', 'Braum', 'Karma', 'Alistar', 'Bard'],
      },
      bench: {
        Helper: ['Gnar', 'Trundle', 'Shen', 'Maokai'],
        Stitch: ['Sivir', 'Jhin', 'Ezreal', 'Lucian'],
        CoreJJ: ['TahmKench', 'Karma', 'Braum', 'Nami', 'Zyra', 'Alistar'],
      },
    },
  },
});
