/**
 * S6（2016）LPL C 组（QG / NB / GT / SAT / EPA / HYG / M3）赛段精修英雄池
 * - 严格对齐各 preset 的 stage_ids（6.4 春常规 / 6.6 春季后 / 6.13 夏常规 / 6.15 夏季后）
 * - 严格执行 OVR → cap：95+→7，90-94→6，85-89→5，80-84→4，75-79→3，70-74→2，<70→1
 * - 第 1 位为选手头号绝活；无跨版本/未解禁英雄
 */
export const STAGE_POOLS_S06_LPL_C = Object.freeze({
  S6_QG: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Nautilus', 'Maokai', 'Ryze'],
        Jungle: ['Graves', 'Nidalee', 'RekSai', 'Elise', 'LeeSin', 'Kindred'],
        Mid: ['Viktor', 'Lulu', 'Leblanc', 'Kassadin', 'Lissandra'],
        ADC: ['Vayne', 'Kalista', 'Lucian', 'Ezreal', 'Sivir', 'Jhin'],
        Support: ['Braum', 'Alistar', 'Thresh', 'Bard'],
      },
      bench: {
        Tom: ['Udyr', 'Gragas', 'RekSai'],
        dade: ['TwistedFate', 'Viktor', 'Zed', 'Yasuo'],
        Mortred: ['Viktor', 'Lissandra'],
        Peco: ['Lucian', 'Kalista', 'Ezreal', 'Sivir'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Poppy', 'Ekko', 'Maokai', 'Ryze'],
        Jungle: ['Nidalee', 'Graves', 'Kindred', 'RekSai', 'Gragas', 'LeeSin'],
        Mid: ['Viktor', 'Lulu', 'Ryze', 'Karma', 'Kassadin'],
        ADC: ['Vayne', 'Lucian', 'Sivir', 'Kalista', 'Ezreal', 'Jhin'],
        Support: ['Braum', 'Alistar', 'Bard', 'Trundle'],
      },
      bench: {
        Tom: ['Gragas', 'RekSai', 'Kindred'],
        dade: ['TwistedFate', 'Azir', 'Ryze', 'Zed'],
        Mortred: ['Azir', 'Lissandra'],
        Peco: ['Lucian', 'Sivir', 'Kalista', 'Jhin'],
      },
    },
  },

  S6_NB: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Trundle', 'Irelia', 'Shen', 'Maokai'],
        Jungle: ['Graves', 'RekSai', 'Elise', 'Nidalee', 'Kindred', 'LeeSin'],
        Mid: ['TwistedFate', 'Viktor', 'Vladimir', 'Azir', 'Malzahar'],
        ADC: ['Sivir', 'Jhin', 'Ezreal', 'Lucian'],
        Support: ['Bard', 'Braum', 'Karma', 'Alistar'],
      },
      bench: {
        Mortred: ['Viktor', 'Azir'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Trundle', 'Shen', 'Gnar', 'Irelia'],
        Jungle: ['Graves', 'Gragas', 'RekSai', 'Elise', 'Nidalee', 'Hecarim'],
        Mid: ['TwistedFate', 'Vladimir', 'Taliyah', 'Viktor', 'Kassadin'],
        ADC: ['Sivir', 'Jhin', 'Ashe', 'Ezreal'],
        Support: ['Bard', 'Braum', 'TahmKench', 'Karma'],
      },
      bench: {
        Mortred: ['Viktor', 'Lissandra'],
      },
    },
  },

  S6_GT: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Ekko', 'Gnar', 'Maokai', 'Fizz'],
        Jungle: ['RekSai', 'Graves', 'Hecarim'],
        Mid: ['Viktor', 'Azir', 'Kassadin', 'Leblanc'],
        ADC: ['Lucian', 'Jhin', 'Sivir'],
        Support: ['Trundle', 'Karma', 'Braum'],
      },
      bench: {
        Crisis: ['Gragas', 'RekSai'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Ekko', 'Gnar', 'Gangplank', 'Shen'],
        Jungle: ['RekSai', 'Gragas', 'Hecarim'],
        Mid: ['Viktor', 'Kassadin', 'Taliyah', 'Leblanc'],
        ADC: ['Jhin', 'Sivir', 'Lucian'],
        Support: ['Trundle', 'Karma', 'TahmKench'],
      },
      bench: {
        Crisis: ['Gragas', 'RekSai'],
      },
    },
  },

  S6_SAT: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Swain', 'Rumble', 'Ekko', 'Irelia'],
        Jungle: ['Gragas', 'RekSai'],
        Mid: ['Malzahar', 'Viktor', 'Taliyah'],
        ADC: ['Jhin', 'Ashe'],
        Support: ['Thresh', 'Braum'],
      },
      bench: {
        gosu: ['Viktor', 'Azir'],
        Styz: ['Lucian', 'Sivir', 'Ezreal'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Rumble', 'Ekko', 'Gnar', 'Shen'],
        Jungle: ['Gragas', 'RekSai'],
        Mid: ['Malzahar', 'Taliyah', 'Viktor'],
        ADC: ['Jhin', 'Ashe'],
        Support: ['Thresh', 'Braum'],
      },
      bench: {
        gosu: ['Viktor', 'Malzahar'],
        Styz: ['Lucian', 'Sivir', 'Jhin'],
      },
    },
  },

  S6_EPA: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Fiora', 'Graves'],
        Jungle: ['Gragas', 'Elise'],
        Mid: ['Corki', 'Azir', 'Leblanc'],
        ADC: ['Lucian', 'Ezreal'],
        Support: ['Alistar', 'Braum', 'Thresh'],
      },
      bench: {
        Rabbit97: ['Gragas', 'Elise'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Poppy', 'Ekko', 'Maokai'],
        Jungle: ['Gragas', 'Kindred'],
        Mid: ['Corki', 'Azir', 'Kassadin'],
        ADC: ['Lucian', 'Kalista'],
        Support: ['Alistar', 'Braum', 'Trundle'],
      },
      bench: {
        Rabbit97: ['Gragas', 'RekSai'],
      },
    },
  },

  S6_HYG: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Nautilus'],
        Jungle: ['Gragas', 'Elise'],
        Mid: ['Corki', 'Lulu'],
        ADC: ['Lucian', 'Ezreal'],
        Support: ['Alistar', 'Nautilus'],
      },
      bench: {
        March: ['Elise', 'Gragas'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Poppy', 'Maokai'],
        Jungle: ['Gragas', 'Kindred'],
        Mid: ['Corki', 'Azir'],
        ADC: ['Lucian', 'Kalista'],
        Support: ['Alistar', 'Trundle'],
      },
      bench: {
        March: ['Elise', 'RekSai'],
      },
    },
  },

  S6_M3: {
    S6_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Poppy'],
        Jungle: ['Gragas', 'Elise'],
        Mid: ['Corki', 'Viktor'],
        ADC: ['Lucian', 'Ezreal', 'Tristana'],
        Support: ['TahmKench', 'Alistar', 'Braum'],
      },
      bench: {
        City: ['Poppy', 'Nautilus'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Maokai', 'Trundle'],
        Jungle: ['Gragas', 'Graves'],
        Mid: ['Corki', 'Lulu'],
        ADC: ['Lucian', 'Sivir', 'Ezreal'],
        Support: ['TahmKench', 'Braum', 'Trundle'],
      },
      bench: {
        City: ['Poppy', 'Maokai'],
      },
    },
  },
});
