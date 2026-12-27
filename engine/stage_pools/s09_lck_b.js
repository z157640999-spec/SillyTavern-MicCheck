/**
 * S9（2019）LCK B 组 4 支战队世界书赛段英雄池精修表
 * 覆盖预设：
 * - S9_SB（6 赛段：全 S9）
 * - S9_KZ（6 赛段：全 S9）
 * - S9_AF（6 赛段：全 S9）
 * - S9_GEN（6 赛段：全 S9）
 *
 * 严格遵循：
 * - OVR → 英雄池数量上限：ovr >= 95 ? 7 : Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 *   95+→7 / 90–94→6 / 85–89→5 / 80–84→4 / 75–79→3 / 70–74→2 / <70→1
 * - 全部首发与替补名单、OVR 与 cap 严格以 data/worldbook_presets.json 为准
 *   （注：Deft / Kiin / Ruler 在预设中均为 ovr=89 → cap=5）
 * - 严格防穿越：
 *   - S9_SPRING_REG（9.4）/ S9_SPRING_PO（9.6）/ S9_MSI（9.8）：无 Yuumi / Qiyana / Senna / Aphelios；9.4 不含未重做 Kayle(9.5)
 *   - S9_SUMMER_REG（9.13）：开放 Yuumi / 重做 Mordekaiser(9.12)；Qiyana 官方禁用；无 Senna / Aphelios 与未重做 Pantheon(9.16)
 *   - S9_SUMMER_PO（9.16）/ S9_WORLDS（9.19）：开放 Qiyana / 重做 Pantheon；无 Senna / Aphelios
 * - 每位选手第 1 位为当期头号绝活，贴合 2019 LCK 史实与版本演进。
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

export const STAGE_POOLS_S09_LCK_B = deepFreeze({
  S9_SB: {
    S9_SPRING_REG: {
      players: {
        Top: ['Jayce', 'Aatrox', 'Urgot', 'Kennen', 'Vladimir'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Elise', 'Gragas'],
        Mid: ['Lissandra', 'Leblanc', 'Zoe', 'Sylas'],
        ADC: ['Lucian', 'Kaisa', 'Ezreal', 'Draven'],
        Support: ['TahmKench', 'Alistar', 'Braum', 'Galio'],
      },
      bench: {
        Crush: ['LeeSin', 'JarvanIV', 'Gragas'],
        Hollow: ['Kaisa', 'Ezreal', 'Lucian'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Jayce', 'Sylas', 'Kennen', 'Ryze', 'Vladimir'],
        Jungle: ['RekSai', 'LeeSin', 'JarvanIV', 'Gragas', 'Elise'],
        Mid: ['Leblanc', 'Sylas', 'Lissandra', 'Zoe'],
        ADC: ['Kalista', 'Kaisa', 'Varus', 'Ezreal'],
        Support: ['Galio', 'TahmKench', 'Braum', 'Alistar'],
      },
      bench: {
        Crush: ['RekSai', 'LeeSin', 'Gragas'],
        Hollow: ['Kalista', 'Kaisa', 'Ezreal'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Sylas', 'Jayce', 'Akali', 'Kennen', 'Aatrox'],
        Jungle: ['RekSai', 'JarvanIV', 'LeeSin', 'Elise', 'Gragas'],
        Mid: ['Sylas', 'Leblanc', 'Akali', 'Irelia'],
        ADC: ['Varus', 'Kalista', 'Kaisa', 'Lucian'],
        Support: ['Galio', 'Nautilus', 'TahmKench', 'Braum'],
      },
      bench: {
        Crush: ['JarvanIV', 'RekSai', 'LeeSin'],
        Hollow: ['Kaisa', 'Varus', 'Ezreal'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Neeko', 'Renekton', 'Kennen', 'Camille'],
        Jungle: ['Sejuani', 'Olaf', 'Sylas', 'LeeSin', 'Elise'],
        Mid: ['Sylas', 'Azir', 'Corki', 'Leblanc'],
        ADC: ['Sivir', 'Kaisa', 'Xayah', 'Ezreal'],
        Support: ['Nautilus', 'TahmKench', 'Yuumi', 'Rakan'],
      },
      bench: {
        Crush: ['Sejuani', 'JarvanIV', 'Gragas'],
        Hollow: ['Sivir', 'Kaisa', 'Xayah'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Renekton', 'Gangplank', 'Akali', 'Kennen'],
        Jungle: ['Sejuani', 'Gragas', 'Sylas', 'LeeSin', 'Qiyana'],
        Mid: ['Akali', 'Corki', 'Syndra', 'Qiyana'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Sivir'],
        Support: ['Nautilus', 'Rakan', 'Yuumi', 'Volibear'],
      },
      bench: {
        Crush: ['Sejuani', 'Gragas', 'JarvanIV'],
        Hollow: ['Xayah', 'Kaisa', 'Ezreal'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gangplank', 'Jayce', 'Akali', 'Camille'],
        Jungle: ['LeeSin', 'Gragas', 'Elise', 'Qiyana', 'RekSai'],
        Mid: ['Syndra', 'Leblanc', 'Akali', 'Ryze'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Caitlyn'],
        Support: ['Nautilus', 'Rakan', 'Thresh', 'Leona'],
      },
      bench: {
        Crush: ['LeeSin', 'Gragas', 'JarvanIV'],
        Hollow: ['Kaisa', 'Xayah', 'Ezreal'],
      },
    },
  },

  S9_KZ: {
    S9_SPRING_REG: {
      players: {
        Top: ['Jayce', 'Aatrox', 'Urgot', 'Sion', 'Kennen'],
        Jungle: ['Gragas', 'RekSai', 'LeeSin', 'JarvanIV', 'Karthus'],
        Mid: ['Lissandra', 'Sylas', 'Ryze', 'Corki'],
        ADC: ['Ezreal', 'Lucian', 'Kaisa', 'Kalista', 'Varus'],
        Support: ['Rakan', 'Alistar', 'TahmKench', 'Galio', 'Braum'],
      },
      bench: {
        PawN: ['Lissandra', 'Zoe', 'Ryze', 'Azir', 'Galio'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Jayce', 'Kennen', 'Ryze', 'Vladimir', 'Sylas'],
        Jungle: ['RekSai', 'Gragas', 'JarvanIV', 'LeeSin', 'Karthus'],
        Mid: ['Ryze', 'Sylas', 'Lissandra', 'Corki'],
        ADC: ['Ezreal', 'Kalista', 'Varus', 'Kaisa', 'Vayne'],
        Support: ['Galio', 'TahmKench', 'Alistar', 'Braum', 'Taric'],
      },
      bench: {
        PawN: ['Ryze', 'Zoe', 'Lissandra', 'Azir', 'Morgana'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Jayce', 'Sylas', 'Aatrox', 'Akali', 'Kennen'],
        Jungle: ['RekSai', 'Gragas', 'JarvanIV', 'LeeSin', 'Hecarim'],
        Mid: ['Sylas', 'Ryze', 'Akali', 'Azir'],
        ADC: ['Ezreal', 'Varus', 'Kalista', 'Kaisa', 'Xayah'],
        Support: ['Rakan', 'Nautilus', 'Galio', 'TahmKench', 'Alistar'],
      },
      bench: {
        PawN: ['Azir', 'Ryze', 'Zoe', 'Lissandra', 'Leblanc'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Karma', 'Renekton', 'Jayce', 'Camille'],
        Jungle: ['Gragas', 'Sejuani', 'RekSai', 'Olaf', 'JarvanIV'],
        Mid: ['Sylas', 'Azir', 'Corki', 'Karma'],
        ADC: ['Ezreal', 'Sivir', 'Xayah', 'Kaisa', 'Caitlyn'],
        Support: ['Rakan', 'Nautilus', 'TahmKench', 'Yuumi', 'Lux'],
      },
      bench: {
        PawN: ['Azir', 'Corki', 'Ryze', 'Zoe', 'Sylas'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Renekton', 'Gangplank', 'Kled', 'Karma'],
        Jungle: ['Gragas', 'Sejuani', 'RekSai', 'Olaf', 'JarvanIV'],
        Mid: ['Corki', 'Azir', 'Sylas', 'Akali'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Caitlyn', 'Sivir'],
        Support: ['Rakan', 'Nautilus', 'Yuumi', 'TahmKench', 'Alistar'],
      },
      bench: {
        PawN: ['Azir', 'Corki', 'Ryze', 'Zoe', 'Syndra'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gangplank', 'Jayce', 'Camille', 'Kled'],
        Jungle: ['Gragas', 'LeeSin', 'RekSai', 'Elise', 'Olaf'],
        Mid: ['Ryze', 'Akali', 'Syndra', 'Orianna'],
        ADC: ['Ezreal', 'Xayah', 'Kaisa', 'Caitlyn', 'Lucian'],
        Support: ['Rakan', 'Nautilus', 'Thresh', 'Leona', 'Yuumi'],
      },
      bench: {
        PawN: ['Ryze', 'Azir', 'Orianna', 'Syndra', 'Leblanc'],
      },
    },
  },

  S9_AF: {
    S9_SPRING_REG: {
      players: {
        Top: ['Aatrox', 'Jayce', 'Vladimir', 'Kennen', 'Viktor'],
        Jungle: ['LeeSin', 'Elise', 'RekSai', 'Gragas'],
        Mid: ['Lissandra', 'Leblanc', 'Zoe', 'Sylas', 'Ryze'],
        ADC: ['Kaisa', 'Lucian', 'Ezreal', 'Vayne', 'Varus'],
        Support: ['Galio', 'Braum', 'Thresh', 'Alistar'],
      },
      bench: {
        Spirit: ['Sejuani', 'JarvanIV', 'Gragas', 'Olaf'],
        SSUN: ['Orianna', 'Ryze', 'Zoe'],
        SSol: ['Kalista', 'Kaisa', 'Ezreal', 'Sivir'],
        Jelly: ['TahmKench', 'Braum', 'Alistar', 'Rakan'],
        Proud: ['Alistar', 'TahmKench', 'Braum'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Jayce', 'Ryze', 'Gangplank', 'Kayle', 'Kennen'],
        Jungle: ['RekSai', 'LeeSin', 'Elise', 'Gragas'],
        Mid: ['Ryze', 'Zoe', 'Leblanc', 'Sylas', 'Syndra'],
        ADC: ['Kaisa', 'Kalista', 'Varus', 'Ezreal', 'Xayah'],
        Support: ['TahmKench', 'Nautilus', 'Thresh', 'Rakan'],
      },
      bench: {
        Spirit: ['Gragas', 'JarvanIV', 'Sejuani', 'Hecarim'],
        SSUN: ['Orianna', 'Ryze', 'Azir'],
        SSol: ['Kalista', 'Kaisa', 'Varus', 'Ezreal'],
        Jelly: ['TahmKench', 'Nautilus', 'Rakan', 'Braum'],
        Proud: ['Alistar', 'TahmKench', 'Thresh'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Aatrox', 'Jayce', 'Akali', 'Irelia', 'Ryze'],
        Jungle: ['LeeSin', 'Elise', 'RekSai', 'JarvanIV'],
        Mid: ['Sylas', 'Akali', 'Irelia', 'Leblanc', 'Zoe'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Kalista', 'Lucian'],
        Support: ['Nautilus', 'Rakan', 'Thresh', 'TahmKench'],
      },
      bench: {
        Spirit: ['Gragas', 'JarvanIV', 'Hecarim', 'Olaf'],
        SSUN: ['Azir', 'Ryze', 'Zoe'],
        SSol: ['Kalista', 'Varus', 'Kaisa', 'Xayah'],
        Jelly: ['Nautilus', 'Rakan', 'TahmKench', 'Braum'],
        Proud: ['Alistar', 'Nautilus', 'Thresh'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Mordekaiser', 'Karma', 'Renekton', 'Camille'],
        Jungle: ['LeeSin', 'Elise', 'Olaf', 'Sejuani'],
        Mid: ['Syndra', 'Sylas', 'Akali', 'Irelia', 'Azir'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Sivir', 'Lucian'],
        Support: ['Nautilus', 'Rakan', 'Thresh', 'Yuumi'],
      },
      bench: {
        Spirit: ['Sejuani', 'Gragas', 'Trundle', 'Olaf'],
        SSUN: ['Azir', 'Corki', 'Ryze'],
        SSol: ['Sivir', 'Kaisa', 'Xayah', 'Ezreal'],
        Jelly: ['TahmKench', 'Rakan', 'Nautilus', 'Yuumi'],
        Proud: ['Alistar', 'TahmKench', 'Nautilus'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Renekton', 'Akali', 'Camille'],
        Jungle: ['LeeSin', 'Gragas', 'Elise', 'Sejuani'],
        Mid: ['Akali', 'Syndra', 'Sylas', 'Qiyana', 'Leblanc'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Lucian', 'Caitlyn'],
        Support: ['Nautilus', 'Rakan', 'Thresh', 'Yuumi'],
      },
      bench: {
        Spirit: ['Sejuani', 'Gragas', 'JarvanIV', 'Trundle'],
        SSUN: ['Azir', 'Corki', 'Ryze'],
        SSol: ['Xayah', 'Kaisa', 'Sivir', 'Ezreal'],
        Jelly: ['Rakan', 'Nautilus', 'TahmKench', 'Yuumi'],
        Proud: ['Alistar', 'Nautilus', 'TahmKench'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Gangplank', 'Renekton', 'Kayle', 'Pantheon', 'Akali'],
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'Qiyana'],
        Mid: ['Syndra', 'Leblanc', 'Akali', 'Ryze', 'Qiyana'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Lucian', 'Vayne'],
        Support: ['Nautilus', 'Thresh', 'Rakan', 'Leona'],
      },
      bench: {
        Spirit: ['Gragas', 'JarvanIV', 'Olaf', 'LeeSin'],
        SSUN: ['Orianna', 'Ryze', 'Azir'],
        SSol: ['Kaisa', 'Xayah', 'Sivir', 'Ezreal'],
        Jelly: ['Rakan', 'Nautilus', 'TahmKench', 'Leona'],
        Proud: ['Alistar', 'Thresh', 'Nautilus'],
      },
    },
  },

  S9_GEN: {
    S9_SPRING_REG: {
      players: {
        Top: ['Aatrox', 'Gnar', 'Urgot', 'Sion'],
        Jungle: ['LeeSin', 'Elise', 'JarvanIV', 'Olaf', 'Gragas'],
        Mid: ['AurelionSol', 'Lissandra', 'Orianna', 'Zoe'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Lucian', 'Varus'],
        Support: ['JarvanIV', 'Rakan', 'TahmKench', 'Braum'],
      },
      bench: {
        Roach: ['Sion', 'Urgot', 'Ornn', 'Aatrox'],
        SeongHwan: ['Sejuani', 'JarvanIV', 'Gragas', 'Olaf'],
        Kuzan: ['Azir', 'Corki', 'Orianna', 'Ryze'],
        Rich: ['Aatrox', 'Irelia', 'Akali', 'Sylas'],
        Asper: ['TahmKench', 'Braum', 'Alistar'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Gangplank', 'Kennen', 'Sion', 'Vladimir'],
        Jungle: ['RekSai', 'LeeSin', 'JarvanIV', 'Gragas', 'Elise'],
        Mid: ['Lissandra', 'AurelionSol', 'Orianna', 'Ryze'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Kalista', 'Varus'],
        Support: ['JarvanIV', 'TahmKench', 'Rakan', 'Nautilus'],
      },
      bench: {
        Roach: ['Sion', 'Ornn', 'Poppy', 'Hecarim'],
        SeongHwan: ['Gragas', 'JarvanIV', 'RekSai', 'Sejuani'],
        Kuzan: ['Azir', 'Corki', 'Ryze', 'Orianna'],
        Rich: ['Irelia', 'Akali', 'Sylas', 'Aatrox'],
        Asper: ['TahmKench', 'Braum', 'Rakan'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Kennen', 'Gnar'],
        Jungle: ['LeeSin', 'Elise', 'RekSai', 'JarvanIV', 'Gragas'],
        Mid: ['AurelionSol', 'Lissandra', 'Zoe', 'Ryze'],
        ADC: ['Xayah', 'Kaisa', 'Varus', 'Kalista', 'Ezreal'],
        Support: ['JarvanIV', 'Rakan', 'Nautilus', 'TahmKench'],
      },
      bench: {
        Roach: ['Aatrox', 'Ornn', 'Sion', 'Poppy'],
        SeongHwan: ['JarvanIV', 'RekSai', 'Gragas', 'Olaf'],
        Kuzan: ['Azir', 'Corki', 'Ryze', 'Orianna'],
        Rich: ['Akali', 'Irelia', 'Sylas', 'Aatrox'],
        Asper: ['TahmKench', 'Braum', 'Nautilus'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Renekton', 'Kennen'],
        Jungle: ['Sejuani', 'Olaf', 'JarvanIV', 'Gragas', 'LeeSin'],
        Mid: ['AurelionSol', 'Karma', 'Corki', 'Azir'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Sivir', 'Lucian'],
        Support: ['Rakan', 'JarvanIV', 'Nautilus', 'Yuumi'],
      },
      bench: {
        Roach: ['Aatrox', 'Karma', 'Mordekaiser', 'Ornn'],
        SeongHwan: ['Sejuani', 'Gragas', 'Trundle', 'Olaf'],
        Kuzan: ['Azir', 'Corki', 'Orianna', 'Karma'],
        Rich: ['Aatrox', 'Akali', 'Irelia', 'Sylas'],
        Asper: ['TahmKench', 'Yuumi', 'Nautilus'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Renekton', 'Kled'],
        Jungle: ['Gragas', 'Sejuani', 'LeeSin', 'JarvanIV', 'Elise'],
        Mid: ['Azir', 'Corki', 'AurelionSol', 'Ryze'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Caitlyn', 'Sivir'],
        Support: ['Rakan', 'Nautilus', 'JarvanIV', 'Yuumi'],
      },
      bench: {
        Roach: ['Aatrox', 'Ornn', 'Mordekaiser', 'Renekton'],
        SeongHwan: ['Sejuani', 'Gragas', 'JarvanIV', 'Trundle'],
        Kuzan: ['Azir', 'Corki', 'Orianna', 'Ryze'],
        Rich: ['Akali', 'Qiyana', 'Aatrox', 'Sylas'],
        Asper: ['TahmKench', 'Rakan', 'Yuumi'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Gangplank', 'Renekton', 'Ornn', 'Gnar'],
        Jungle: ['LeeSin', 'Gragas', 'Elise', 'JarvanIV', 'Olaf'],
        Mid: ['Orianna', 'Ryze', 'AurelionSol', 'Syndra'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Caitlyn', 'Lucian'],
        Support: ['Rakan', 'Nautilus', 'Thresh', 'JarvanIV'],
      },
      bench: {
        Roach: ['Ornn', 'Sion', 'Renekton', 'Gangplank'],
        SeongHwan: ['Gragas', 'JarvanIV', 'Olaf', 'Sejuani'],
        Kuzan: ['Azir', 'Orianna', 'Ryze', 'Syndra'],
        Rich: ['Akali', 'Qiyana', 'Irelia', 'Aatrox'],
        Asper: ['TahmKench', 'Nautilus', 'Rakan'],
      },
    },
  },
});
