/**
 * S6（2016）LPL A 组 8 支战队预设的赛段级精修英雄池。
 * 覆盖预设：S6_EDG / S6_EDG_SPRING / S6_RNG_SPRING / S6_RNG_SUMMER / S6_WE / S6_IM / S6_SS_SPRING / S6_SS_SUMMER
 * 规则：每位选手英雄数量严格匹配 getSignaturePoolCap(ovr)，全部处于当期赛段 AVAILABLE 池，第 1 位为头号招牌。
 */
export const STAGE_POOLS_S06_LPL_A = Object.freeze({
  S6_EDG: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Ekko', 'Maokai', 'Trundle', 'Irelia'],
        Jungle: ['RekSai', 'Evelynn', 'Gragas', 'Elise', 'Hecarim', 'Nidalee'],
        Mid: ['Vladimir', 'Azir', 'Viktor', 'Malzahar', 'Taliyah'],
        ADC: ['Sivir', 'Ashe', 'Jhin', 'Ezreal', 'Caitlyn', 'Lucian', 'Twitch'],
        Support: ['Karma', 'Nami', 'Braum', 'Bard', 'Zyra', 'Alistar'],
      },
      bench: {
        Koro1: ['Maokai', 'Irelia', 'Trundle', 'Gnar', 'Ekko'],
        PawN: ['Vladimir', 'Azir', 'Viktor', 'Malzahar', 'TwistedFate', 'Taliyah'],
        Fireloli: ['Gragas', 'RekSai', 'Elise'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Shen', 'Gnar', 'Ekko', 'Irelia'],
        Jungle: ['Gragas', 'RekSai', 'Evelynn', 'Hecarim', 'Elise', 'Nidalee'],
        Mid: ['Taliyah', 'Vladimir', 'Malzahar', 'Cassiopeia', 'Viktor'],
        ADC: ['Ashe', 'Jhin', 'Sivir', 'Ezreal', 'Caitlyn', 'KogMaw', 'Lucian'],
        Support: ['TahmKench', 'Karma', 'Braum', 'Nami', 'Trundle', 'Bard'],
      },
      bench: {
        Koro1: ['Gnar', 'Shen', 'Irelia', 'Maokai', 'Ekko'],
        PawN: ['Taliyah', 'Vladimir', 'Malzahar', 'Kassadin', 'Viktor', 'TwistedFate'],
        Fireloli: ['Gragas', 'RekSai', 'Hecarim'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Poppy', 'Ekko', 'Irelia', 'Maokai'],
        Jungle: ['Evelynn', 'RekSai', 'Olaf', 'Elise', 'LeeSin', 'Hecarim'],
        Mid: ['Syndra', 'Ryze', 'Cassiopeia', 'Vladimir', 'AurelionSol'],
        ADC: ['Ezreal', 'Jhin', 'Caitlyn', 'Ashe', 'Sivir', 'Lucian', 'Jinx'],
        Support: ['Karma', 'Nami', 'Zyra', 'Alistar', 'Braum', 'TahmKench'],
      },
      bench: {
        Koro1: ['Gnar', 'Poppy', 'Kennen', 'Irelia', 'Maokai'],
        PawN: ['Vladimir', 'Syndra', 'Orianna', 'AurelionSol', 'Viktor', 'TwistedFate'],
        Fireloli: ['Elise', 'RekSai', 'Olaf'],
      },
    },
  },

  S6_EDG_SPRING: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Nautilus', 'Maokai', 'Trundle', 'Gangplank'],
        Jungle: ['Graves', 'Nidalee', 'Elise', 'RekSai', 'Evelynn', 'Gragas'],
        Mid: ['TwistedFate', 'Leblanc', 'Lulu', 'Corki', 'Viktor', 'Zed'],
        ADC: ['Lucian', 'Kalista', 'Ezreal', 'Corki', 'Sivir', 'Caitlyn', 'Jhin'],
        Support: ['Alistar', 'Braum', 'Thresh', 'Trundle', 'Bard', 'Morgana'],
      },
      bench: {
        Fireloli: ['Gragas', 'Elise', 'RekSai'],
        Athena: ['Viktor', 'Corki', 'Azir', 'Leblanc'],
        Scout: ['Leblanc', 'Viktor', 'Lulu', 'Corki', 'Azir'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy', 'Trundle', 'Nautilus'],
        Jungle: ['Kindred', 'Graves', 'Nidalee', 'Gragas', 'Evelynn', 'Elise'],
        Mid: ['Ryze', 'Azir', 'TwistedFate', 'Lulu', 'Leblanc', 'Lissandra'],
        ADC: ['Kalista', 'Lucian', 'Sivir', 'Ezreal', 'Jhin', 'Caitlyn', 'Twitch'],
        Support: ['Alistar', 'Braum', 'Trundle', 'Bard', 'Thresh', 'Karma'],
      },
      bench: {
        Fireloli: ['Gragas', 'RekSai', 'Elise'],
        Athena: ['Azir', 'Viktor', 'Lissandra', 'Leblanc'],
        Scout: ['Azir', 'Ryze', 'Leblanc', 'Lulu', 'Lissandra'],
      },
    },
  },

  S6_RNG_SPRING: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Nautilus', 'Trundle', 'Maokai', 'Gangplank', 'Fiora'],
        Jungle: ['Nidalee', 'Graves', 'Elise', 'Kindred', 'LeeSin'],
        Mid: ['Leblanc', 'Corki', 'Lissandra', 'Lulu', 'Varus'],
        ADC: ['Kalista', 'Lucian', 'Ezreal', 'Corki', 'Tristana'],
        Support: ['Alistar', 'Braum', 'Thresh', 'Trundle', 'Bard', 'Poppy', 'Janna'],
      },
      bench: {
        Letme: ['Maokai', 'Poppy', 'Nautilus'],
        inSec: ['LeeSin', 'Gragas', 'RekSai', 'Elise'],
        Sask: ['Viktor', 'Leblanc', 'Corki'],
        NaMei: ['Lucian', 'Ezreal', 'Kalista', 'Sivir'],
        Ley: ['Alistar', 'Braum', 'Thresh'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Maokai', 'Poppy', 'Trundle', 'Graves', 'Nautilus'],
        Jungle: ['Kindred', 'Nidalee', 'Graves', 'Gragas', 'Elise'],
        Mid: ['Azir', 'Leblanc', 'Ryze', 'Lissandra', 'Lulu'],
        ADC: ['Lucian', 'Kalista', 'Sivir', 'Ezreal', 'Tristana'],
        Support: ['Alistar', 'Braum', 'Trundle', 'Bard', 'Thresh', 'Karma', 'TahmKench'],
      },
      bench: {
        Letme: ['Maokai', 'Ekko', 'Poppy'],
        inSec: ['LeeSin', 'Gragas', 'RekSai', 'Kindred'],
        Sask: ['Azir', 'Viktor', 'Leblanc'],
        NaMei: ['Lucian', 'Sivir', 'Kalista', 'Ezreal'],
        Ley: ['Alistar', 'Braum', 'Trundle'],
      },
    },
    S6_MSI: {
      players: {
        Top: ['Maokai', 'Ekko', 'Poppy', 'Trundle', 'Ryze', 'Fizz'],
        Jungle: ['Nidalee', 'Kindred', 'Graves', 'Elise', 'Gragas'],
        Mid: ['Leblanc', 'Azir', 'Ryze', 'Lissandra', 'Ekko'],
        ADC: ['Lucian', 'Sivir', 'Caitlyn', 'Ezreal', 'Twitch'],
        Support: ['Alistar', 'Braum', 'Bard', 'Karma', 'Soraka', 'Nami', 'Taric'],
      },
      bench: {
        Letme: ['Maokai', 'Poppy', 'Trundle'],
        inSec: ['LeeSin', 'Gragas', 'RekSai', 'Nidalee'],
        Sask: ['Azir', 'Ryze', 'Leblanc'],
        NaMei: ['Lucian', 'Sivir', 'Caitlyn', 'Ezreal'],
        Ley: ['Alistar', 'Braum', 'Bard'],
      },
    },
  },

  S6_RNG_SUMMER: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Trundle', 'Swain', 'Maokai', 'Irelia', 'Rumble', 'Shen'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Nidalee', 'Hecarim', 'Graves'],
        Mid: ['Viktor', 'Azir', 'Vladimir', 'Malzahar', 'Swain', 'Karma'],
        ADC: ['Sivir', 'Ashe', 'Caitlyn', 'Ezreal', 'Jhin', 'Lucian', 'Vayne'],
        Support: ['Karma', 'Braum', 'Alistar', 'Nami', 'Bard', 'Zyra', 'TahmKench'],
      },
      bench: {
        inSec: ['LeeSin', 'RekSai', 'Gragas'],
        Sask: ['Viktor', 'Azir', 'Vladimir'],
        Wuxx: ['Sivir', 'Ashe', 'Jhin', 'Lucian', 'Ezreal'],
        Ley: ['Braum', 'Alistar', 'Karma'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Shen', 'Trundle', 'Rumble', 'Ekko', 'Gangplank'],
        Jungle: ['Gragas', 'RekSai', 'Hecarim', 'Elise', 'Olaf', 'Nidalee'],
        Mid: ['Taliyah', 'Vladimir', 'Malzahar', 'Viktor', 'Cassiopeia', 'Karma'],
        ADC: ['Sivir', 'Ashe', 'Jhin', 'Caitlyn', 'Ezreal', 'Lucian', 'Vayne'],
        Support: ['TahmKench', 'Braum', 'Karma', 'Trundle', 'Bard', 'Alistar', 'Nami'],
      },
      bench: {
        inSec: ['LeeSin', 'Gragas', 'RekSai'],
        Sask: ['Viktor', 'Taliyah', 'Vladimir'],
        Wuxx: ['Sivir', 'Ashe', 'Jhin', 'Caitlyn', 'Ezreal'],
        Ley: ['Braum', 'TahmKench', 'Karma'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Jayce', 'Rumble', 'Kennen', 'Poppy', 'Gnar', 'Trundle'],
        Jungle: ['LeeSin', 'Olaf', 'Nidalee', 'Elise', 'RekSai', 'Hecarim'],
        Mid: ['Syndra', 'Ryze', 'Viktor', 'Cassiopeia', 'AurelionSol', 'Malzahar'],
        ADC: ['Ezreal', 'Caitlyn', 'Jhin', 'Sivir', 'Ashe', 'Lucian', 'Vayne'],
        Support: ['Alistar', 'Karma', 'Zyra', 'Braum', 'TahmKench', 'Nami', 'Thresh'],
      },
      bench: {
        inSec: ['LeeSin', 'Olaf', 'RekSai'],
        Sask: ['Viktor', 'Syndra', 'Ryze'],
        Wuxx: ['Jhin', 'Caitlyn', 'Ezreal', 'Ashe', 'Sivir'],
        Ley: ['Karma', 'Alistar', 'Braum'],
      },
    },
  },

  S6_WE: {
    S6_SPRING_REG: {
      players: {
        Top: ['Lissandra', 'Poppy', 'Maokai', 'Nautilus', 'Gnar'],
        Jungle: ['Kindred', 'Graves', 'RekSai', 'Elise', 'LeeSin'],
        Mid: ['Corki', 'Leblanc', 'TwistedFate', 'Viktor', 'Lulu'],
        ADC: ['Ezreal', 'Kalista', 'Lucian', 'Corki', 'Sivir', 'Caitlyn'],
        Support: ['Braum', 'Alistar', 'Bard', 'Trundle', 'Thresh'],
      },
      bench: {
        Aluka: ['Sion', 'Maokai', 'Poppy'],
        WuShuang: ['RekSai', 'Elise', 'Gragas'],
        Conan: ['Thresh', 'Alistar', 'Braum'],
        Ben: ['Braum', 'Alistar', 'TahmKench'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Maokai', 'Ekko', 'Poppy', 'Trundle', 'Lissandra'],
        Jungle: ['Kindred', 'Graves', 'Nidalee', 'Gragas', 'LeeSin'],
        Mid: ['Azir', 'Leblanc', 'Ryze', 'TwistedFate', 'Lissandra'],
        ADC: ['Kalista', 'Ezreal', 'Lucian', 'Sivir', 'Jhin', 'Caitlyn'],
        Support: ['Braum', 'Alistar', 'Trundle', 'Bard', 'Karma'],
      },
      bench: {
        Aluka: ['Maokai', 'Poppy', 'Ekko'],
        WuShuang: ['Gragas', 'RekSai', 'Kindred'],
        Conan: ['Alistar', 'Braum', 'Thresh'],
        Ben: ['Karma', 'Braum', 'TahmKench'],
      },
    },
    S6_SUMMER_REG: {
      players: {
        Top: ['Maokai', 'Trundle', 'Irelia', 'Shen', 'Gnar'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Hecarim', 'LeeSin'],
        Mid: ['Viktor', 'Vladimir', 'Malzahar', 'Taliyah', 'Azir'],
        ADC: ['Sivir', 'Ashe', 'Jhin', 'Ezreal', 'Caitlyn', 'KogMaw'],
        Support: ['Karma', 'Braum', 'Nami', 'Bard', 'Alistar'],
      },
      bench: {
        Aluka: ['Maokai', 'Shen', 'Trundle'],
        WuShuang: ['RekSai', 'Gragas', 'Elise'],
        Conan: ['Braum', 'Alistar', 'Karma'],
        Ben: ['Karma', 'Braum', 'Nami'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Shen', 'Ekko', 'Gangplank', 'Trundle'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Hecarim', 'LeeSin'],
        Mid: ['Taliyah', 'Malzahar', 'Vladimir', 'Kassadin', 'Cassiopeia'],
        ADC: ['Ashe', 'Jhin', 'Sivir', 'Caitlyn', 'Ezreal', 'KogMaw'],
        Support: ['TahmKench', 'Braum', 'Trundle', 'Karma', 'Bard'],
      },
      bench: {
        Aluka: ['Shen', 'Maokai', 'Gnar'],
        WuShuang: ['Gragas', 'RekSai', 'Elise'],
        Conan: ['Braum', 'TahmKench', 'Karma'],
        Ben: ['TahmKench', 'Karma', 'Braum'],
      },
    },
  },

  S6_IM: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Ekko', 'Shen', 'Trundle', 'Irelia', 'Maokai'],
        Jungle: ['RekSai', 'Gragas', 'Elise', 'Hecarim'],
        Mid: ['Malzahar', 'Viktor', 'Vladimir', 'TwistedFate'],
        ADC: ['Jhin', 'Sivir', 'Ashe', 'Caitlyn', 'Ezreal'],
        Support: ['Bard', 'Braum', 'Karma', 'Alistar', 'Nami'],
      },
      bench: {
        Mitty: ['RekSai', 'Gragas'],
        BaeMe: ['Taliyah', 'Viktor', 'Azir', 'Vladimir'],
        Maestro: ['Braum', 'Alistar', 'Karma'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Ekko', 'Shen', 'Gnar', 'Irelia', 'Trundle'],
        Jungle: ['Gragas', 'RekSai', 'Elise', 'Hecarim'],
        Mid: ['Malzahar', 'Taliyah', 'Vladimir', 'Viktor'],
        ADC: ['Jhin', 'Ashe', 'Sivir', 'Caitlyn', 'Ezreal'],
        Support: ['Bard', 'TahmKench', 'Braum', 'Trundle', 'Karma'],
      },
      bench: {
        Mitty: ['Gragas', 'RekSai'],
        BaeMe: ['Taliyah', 'Vladimir', 'Malzahar', 'Cassiopeia'],
        Maestro: ['TahmKench', 'Braum', 'Karma'],
      },
    },
    S6_WORLDS: {
      players: {
        Top: ['Ekko', 'Poppy', 'Trundle', 'Irelia', 'Gnar'],
        Jungle: ['RekSai', 'Olaf', 'Elise', 'LeeSin'],
        Mid: ['Malzahar', 'Viktor', 'Syndra', 'Orianna'],
        ADC: ['Jhin', 'Caitlyn', 'Ezreal', 'Ashe', 'Sivir'],
        Support: ['Alistar', 'Bard', 'Karma', 'Braum', 'Zyra'],
      },
      bench: {
        Mitty: ['Olaf', 'RekSai'],
        BaeMe: ['Viktor', 'Ryze', 'Syndra', 'AurelionSol'],
        Maestro: ['Karma', 'Braum', 'Nami'],
      },
    },
  },

  S6_SS_SPRING: {
    S6_SPRING_REG: {
      players: {
        Top: ['Poppy', 'Fiora', 'Quinn', 'Gangplank', 'Nautilus'],
        Jungle: ['Elise', 'RekSai', 'Nidalee'],
        Mid: ['Lissandra', 'Corki', 'Viktor', 'Lulu'],
        ADC: ['Lucian', 'Kalista', 'Corki', 'Ezreal', 'Tristana'],
        Support: ['Alistar', 'Braum', 'Trundle', 'Thresh'],
      },
      bench: {
        U: ['Viktor', 'Corki', 'Orianna'],
        Martin: ['Ezreal', 'Jhin', 'Lucian'],
      },
    },
    S6_SPRING_PO: {
      players: {
        Top: ['Ekko', 'Poppy', 'Maokai', 'Gangplank', 'Graves'],
        Jungle: ['Kindred', 'Elise', 'Gragas'],
        Mid: ['Azir', 'Lissandra', 'Ryze', 'Lulu'],
        ADC: ['Kalista', 'Lucian', 'Sivir', 'Ezreal', 'Jhin'],
        Support: ['Alistar', 'Trundle', 'Braum', 'Bard'],
      },
      bench: {
        U: ['Azir', 'Orianna', 'Lulu'],
        Martin: ['Jhin', 'Sivir', 'Ezreal'],
      },
    },
  },

  S6_SS_SUMMER: {
    S6_SUMMER_REG: {
      players: {
        Top: ['Ekko', 'Irelia', 'Maokai', 'Fizz', 'Trundle'],
        Jungle: ['RekSai', 'Graves', 'Gragas', 'Nidalee', 'Kindred'],
        Mid: ['Azir', 'Vladimir', 'Viktor', 'Lissandra'],
        ADC: ['Jhin', 'Sivir', 'Ezreal'],
        Support: ['Braum', 'Karma', 'Alistar', 'Bard'],
      },
      bench: {
        Zzr: ['Elise', 'RekSai', 'Gragas'],
        U: ['Viktor', 'Azir', 'Vladimir'],
        kRYST4L: ['Lucian', 'Sivir', 'Ashe', 'Jhin', 'Draven'],
        Ella: ['Alistar', 'Braum', 'Trundle', 'Karma'],
      },
    },
    S6_SUMMER_PO: {
      players: {
        Top: ['Ekko', 'Gnar', 'Gangplank', 'Irelia', 'Shen'],
        Jungle: ['Graves', 'RekSai', 'Gragas', 'Hecarim', 'Olaf'],
        Mid: ['Taliyah', 'Vladimir', 'Lissandra', 'Malzahar'],
        ADC: ['Ashe', 'Jhin', 'Sivir'],
        Support: ['TahmKench', 'Braum', 'Karma', 'Bard'],
      },
      bench: {
        Zzr: ['Gragas', 'Elise', 'RekSai'],
        U: ['Malzahar', 'Viktor', 'Vladimir'],
        kRYST4L: ['Ashe', 'Jhin', 'Sivir', 'Caitlyn', 'Draven'],
        Ella: ['Trundle', 'Braum', 'TahmKench', 'Alistar'],
      },
    },
  },
});
