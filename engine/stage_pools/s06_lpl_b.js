/**
 * S6（2016）LPL B 组世界书赛段精修英雄池
 * 覆盖预设：S6_IG_SPRING, S6_IG_SUMMER, S6_LGD_SPRING, S6_LGD_SUMMER,
 *          S6_OMG_SPRING, S6_OMG_SUMMER, S6_VG_SPRING, S6_VG_SUMMER
 * 补丁基准：6.4（S6_SPRING_REG）/ 6.6（S6_SPRING_PO）/ 6.13（S6_SUMMER_REG）/ 6.15（S6_SUMMER_PO）
 * 英雄池上限：ovr >= 95 -> 7；其余 Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 */

function deepFreeze(obj) {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const value of Object.values(obj)) {
      deepFreeze(value);
    }
  }
  return obj;
}

export const STAGE_POOLS_S06_LPL_B = Object.freeze({
  S6_IG_SPRING: deepFreeze({
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Fiora', 'Gangplank', 'Trundle'],
        Jungle: ['Gragas', 'Elise', 'Graves', 'Nidalee'],
        Mid: ['Leblanc', 'Corki', 'Lulu', 'Viktor', 'Orianna', 'TwistedFate'],
        ADC: ['Ezreal', 'Sivir', 'KogMaw'],
        Support: ['Braum', 'Alistar', 'Thresh'],
      },
      bench: {
        Save: ['Gnar', 'Maokai', 'Fiora', 'Poppy'],
        Time: ['Lucian', 'Kalista', 'Ezreal'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Poppy', 'Ekko', 'Trundle', 'Gangplank'],
        Jungle: ['Gragas', 'Kindred', 'Graves', 'Nidalee'],
        Mid: ['Leblanc', 'Ryze', 'Azir', 'Lulu', 'Corki', 'Orianna'],
        ADC: ['Ezreal', 'Sivir', 'Lucian'],
        Support: ['Braum', 'Alistar', 'Trundle'],
      },
      bench: {
        Save: ['Maokai', 'Gnar', 'Poppy', 'Ekko'],
        Time: ['Lucian', 'Kalista', 'Sivir'],
      },
    },
  }),

  S6_IG_SUMMER: deepFreeze({
    S6_SUMMER_REG: {
      players: {
        Top: ['Shen', 'Ekko', 'Maokai', 'Irelia'],
        Jungle: ['Gragas', 'Graves', 'Elise', 'Hecarim'],
        Mid: ['Viktor', 'Leblanc', 'Taliyah', 'TwistedFate', 'Azir', 'Ryze'],
        ADC: ['Ezreal', 'Jhin', 'Ashe'],
        Support: ['Braum', 'Taric', 'Trundle'],
      },
      bench: {
        Save: ['Gnar', 'Maokai', 'Irelia', 'Trundle'],
        Time: ['Lucian', 'Ezreal', 'Sivir'],
        Tabe: ['Annie', 'Alistar'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Shen', 'Ekko', 'Gnar', 'Gangplank'],
        Jungle: ['Gragas', 'RekSai', 'Hecarim', 'Elise'],
        Mid: ['Taliyah', 'Viktor', 'Leblanc', 'Syndra', 'Kassadin', 'Orianna'],
        ADC: ['Ezreal', 'Ashe', 'Jhin'],
        Support: ['Braum', 'Taric', 'TahmKench'],
      },
      bench: {
        Save: ['Gnar', 'Ekko', 'Shen', 'Trundle'],
        Time: ['Lucian', 'Sivir', 'Ashe'],
        Tabe: ['Annie', 'Braum'],
      },
    },
  }),

  S6_LGD_SPRING: deepFreeze({
    S6_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Poppy', 'Gangplank', 'Fiora', 'Lissandra', 'Gnar'],
        Jungle: ['Graves', 'Kindred', 'Gragas'],
        Mid: ['Azir', 'Lulu', 'Varus', 'Corki', 'Ezreal'],
        ADC: ['Lucian', 'Kalista', 'Ezreal', 'Sivir', 'KogMaw', 'Tristana'],
        Support: ['Thresh', 'Alistar', 'Braum', 'Bard', 'Trundle'],
      },
      bench: {
        Acorn: ['Maokai', 'Poppy', 'Nautilus', 'Gnar'],
        Xiaoxi: ['Gragas', 'Elise'],
        Yu: ['Alistar', 'Thresh'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Maokai', 'Poppy', 'Ekko', 'Gangplank', 'Gnar', 'Lissandra'],
        Jungle: ['Kindred', 'Graves', 'Gragas'],
        Mid: ['Azir', 'Lulu', 'Varus', 'Ryze', 'Karma'],
        ADC: ['Lucian', 'Kalista', 'Sivir', 'Ezreal', 'Twitch', 'Jhin'],
        Support: ['Thresh', 'Braum', 'Alistar', 'Trundle', 'Bard'],
      },
      bench: {
        Acorn: ['Maokai', 'Ekko', 'Poppy', 'Nautilus'],
        Xiaoxi: ['Gragas', 'RekSai'],
        Yu: ['Alistar', 'Braum'],
      },
    },
  }),

  S6_LGD_SUMMER: deepFreeze({
    S6_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Rumble', 'Maokai', 'Trundle', 'Shen', 'Ekko'],
        Jungle: ['RekSai', 'Elise', 'Gragas'],
        Mid: ['Syndra', 'Varus', 'Lissandra', 'Viktor', 'Kassadin'],
        ADC: ['Sivir', 'Twitch', 'Jhin', 'Ashe', 'Ezreal', 'KogMaw'],
        Support: ['Braum', 'Karma', 'Thresh', 'Nami', 'Alistar'],
      },
      bench: {
        Jinoo: ['Riven', 'Fiora', 'Ekko', 'Irelia'],
        Intruder: ['RekSai', 'Gragas', 'Elise'],
        Punished: ['Viktor', 'Azir', 'Vladimir'],
        Yu: ['Braum', 'Alistar'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Rumble', 'Gangplank', 'Ekko', 'Shen', 'Lissandra'],
        Jungle: ['RekSai', 'Gragas', 'Hecarim'],
        Mid: ['Syndra', 'Kassadin', 'Lissandra', 'Vladimir', 'Varus'],
        ADC: ['Sivir', 'Twitch', 'KogMaw', 'Ashe', 'Jhin', 'Ezreal'],
        Support: ['Braum', 'Karma', 'TahmKench', 'Thresh', 'Bard'],
      },
      bench: {
        Jinoo: ['Riven', 'Gnar', 'Ekko', 'Fiora'],
        Intruder: ['Gragas', 'RekSai', 'Elise'],
        Punished: ['Vladimir', 'Viktor', 'Leblanc'],
        Yu: ['Braum', 'Alistar'],
      },
    },
  }),

  S6_OMG_SPRING: deepFreeze({
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Nautilus', 'Maokai', 'Trundle'],
        Jungle: ['LeeSin', 'Gragas', 'Graves'],
        Mid: ['Ahri', 'Leblanc', 'Zed', 'Lulu'],
        ADC: ['KogMaw', 'Lucian', 'Kalista', 'Sivir', 'Jhin'],
        Support: ['Thresh', 'Alistar', 'Bard'],
      },
      bench: {
        juejue: ['RekSai', 'Graves', 'Gragas'],
        Cool: ['Viktor', 'Lissandra', 'TwistedFate'],
        Luo: ['Alistar', 'Thresh'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Poppy', 'Maokai', 'Ekko', 'Nautilus'],
        Jungle: ['LeeSin', 'Kindred', 'Gragas'],
        Mid: ['Leblanc', 'Lulu', 'Azir', 'Zed'],
        ADC: ['KogMaw', 'Sivir', 'Lucian', 'Jhin', 'Ezreal'],
        Support: ['Thresh', 'Braum', 'Bard'],
      },
      bench: {
        juejue: ['RekSai', 'Graves', 'Kindred'],
        Cool: ['Lissandra', 'TwistedFate', 'Leblanc'],
        Luo: ['Alistar', 'Braum'],
      },
    },
  }),

  S6_OMG_SUMMER: deepFreeze({
    S6_SUMMER_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Fizz', 'Trundle'],
        Jungle: ['RekSai', 'Gragas', 'Graves'],
        Mid: ['Leblanc', 'Azir', 'Viktor', 'Taliyah', 'Lissandra'],
        ADC: ['KogMaw', 'Sivir', 'Jhin', 'Ashe', 'Lucian'],
        Support: ['Braum', 'Karma', 'Nami', 'Thresh'],
      },
      bench: {
        World6: ['RekSai', 'Gragas', 'Elise'],
        Cool: ['Viktor', 'Leblanc', 'TwistedFate'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Shen', 'Ekko', 'Maokai', 'Gnar'],
        Jungle: ['RekSai', 'Gragas', 'LeeSin'],
        Mid: ['Leblanc', 'Taliyah', 'Viktor', 'Lissandra', 'Kassadin'],
        ADC: ['KogMaw', 'Ashe', 'Jhin', 'Sivir', 'Ezreal'],
        Support: ['Braum', 'Karma', 'TahmKench', 'Thresh'],
      },
      bench: {
        World6: ['Gragas', 'RekSai', 'Elise'],
        Cool: ['Viktor', 'Leblanc', 'Lissandra'],
      },
    },
  }),

  S6_VG_SPRING: deepFreeze({
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Nautilus', 'Trundle', 'Maokai'],
        Jungle: ['Nidalee', 'RekSai', 'Graves', 'Elise', 'LeeSin', 'Gragas'],
        Mid: ['Azir', 'Lulu', 'Viktor', 'Lissandra', 'Ryze'],
        ADC: ['Lucian', 'Ezreal', 'Kalista'],
        Support: ['Alistar', 'Braum', 'Thresh', 'Trundle'],
      },
      bench: {},
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Poppy', 'Ekko', 'Trundle', 'Maokai'],
        Jungle: ['Nidalee', 'Kindred', 'Graves', 'RekSai', 'Gragas', 'Elise'],
        Mid: ['Azir', 'Ryze', 'Lulu', 'Lissandra', 'Karma'],
        ADC: ['Lucian', 'Ezreal', 'Sivir'],
        Support: ['Alistar', 'Braum', 'Trundle', 'Thresh'],
      },
      bench: {},
    },
  }),

  S6_VG_SUMMER: deepFreeze({
    S6_SUMMER_REG: {
      players: {
        Top: ['Trundle', 'Shen', 'Maokai', 'Ekko'],
        Jungle: ['RekSai', 'Nidalee', 'Gragas', 'Elise', 'Hecarim', 'Graves'],
        Mid: ['Azir', 'Viktor', 'Malzahar', 'Karma', 'Taliyah'],
        ADC: ['Sivir', 'Jhin', 'Twitch'],
        Support: ['Braum', 'Karma', 'Bard', 'Alistar'],
      },
      bench: {
        Peng: ['Azir', 'Viktor', 'Leblanc'],
        Endless: ['Sivir', 'Lucian', 'Ezreal'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Trundle', 'Shen', 'Ekko', 'Gnar'],
        Jungle: ['RekSai', 'Gragas', 'Hecarim', 'Elise', 'Nidalee', 'Graves'],
        Mid: ['Azir', 'Taliyah', 'Malzahar', 'Viktor', 'Karma'],
        ADC: ['Jhin', 'Sivir', 'Twitch'],
        Support: ['Braum', 'Karma', 'TahmKench', 'Alistar'],
      },
      bench: {
        Peng: ['Viktor', 'Leblanc', 'Taliyah'],
        Endless: ['Sivir', 'Ezreal', 'Ashe'],
      },
    },
  }),
});
