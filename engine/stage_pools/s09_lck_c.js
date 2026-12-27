/**
 * S9（2019）LCK C 组（三队）世界书赛段英雄池精修表
 * 覆盖预设：S9_HLE（6 赛段）、S9_KT（6 赛段）、S9_JAG（6 赛段），合计 18 包。
 *
 * 严格遵循：
 * - OVR -> 英雄池数量：ovr >= 95 ? 7 : Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 *   86→5 / 80–84→4 / 75–79→3 / 70–74→2
 * - 严格防穿越与版本节点对齐：
 *   S9_SPRING_REG (9.4)  无 Yuumi/Qiyana/Senna/Aphelios；镀层前期节奏与塞拉斯/丽桑卓/厄加特/杰斯主导
 *   S9_SPRING_PO  (9.6)  无 Yuumi/Qiyana/Senna/Aphelios；9.5 天使重做、妮蔻上单与宝石体系抬头
 *   S9_MSI        (9.8)  无 Yuumi/Qiyana/Senna/Aphelios；塞拉斯/阿卡丽/刀妹/瑞兹高摇摆，剑魔复活绝唱
 *   S9_SUMMER_REG (9.13) 禁用 Qiyana，无 Senna/Aphelios；悠米(9.10)/铁男(9.12)/卡尔玛三摇摆登场
 *   S9_SUMMER_PO  (9.16) 奇亚娜解禁，无 Senna/Aphelios；9.14 剑魔移除复活，9.16 新版潘森上线
 *   S9_WORLDS     (9.19) 无 Senna/Aphelios；霞卡莎二人转，潘森/奇亚娜/鳄鱼/船长/泰坦/洛主导巴黎版本
 * - 每位选手第 1 位为当期头号绝活，严格贴合 S9 LCK 史实与战队/选手个人风格。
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

export const STAGE_POOLS_S09_LCK_C = deepFreeze({
  S9_HLE: {
    S9_SPRING_REG: {
      players: {
        Top: ['Jayce', 'Vladimir', 'Urgot', 'Aatrox'],
        Jungle: ['LeeSin', 'RekSai', 'JarvanIV', 'Gragas'],
        Mid: ['Lissandra', 'Zoe', 'Sylas', 'Galio'],
        ADC: ['Ezreal', 'Lucian', 'Kaisa', 'Sivir'],
        Support: ['TahmKench', 'Galio', 'Braum', 'Alistar'],
      },
      bench: {
        SoHwan: ['Aatrox', 'Jayce', 'Urgot', 'Sion'],
        Moojin: ['LeeSin', 'Olaf', 'Gragas', 'XinZhao'],
        Lava: ['Sylas', 'Lissandra', 'Zoe', 'Corki'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Jayce', 'Vladimir', 'Kennen', 'Kayle'],
        Jungle: ['RekSai', 'JarvanIV', 'LeeSin', 'Gragas'],
        Mid: ['Sylas', 'Zoe', 'Corki', 'Ryze'],
        ADC: ['Lucian', 'Ezreal', 'Kalista', 'Kaisa'],
        Support: ['TahmKench', 'Galio', 'Braum', 'Taric'],
      },
      bench: {
        SoHwan: ['Jayce', 'Kennen', 'Neeko', 'Ryze'],
        Moojin: ['Gragas', 'LeeSin', 'RekSai', 'Olaf'],
        Lava: ['Sylas', 'Ryze', 'Corki', 'Orianna'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Jayce', 'Vladimir', 'Aatrox', 'Kennen'],
        Jungle: ['RekSai', 'JarvanIV', 'LeeSin', 'Elise'],
        Mid: ['Sylas', 'Azir', 'Zoe', 'Corki'],
        ADC: ['Kaisa', 'Lucian', 'Varus', 'Ezreal'],
        Support: ['Galio', 'Braum', 'TahmKench', 'Nautilus'],
      },
      bench: {
        SoHwan: ['Aatrox', 'Jayce', 'Kennen', 'Irelia'],
        Moojin: ['LeeSin', 'Elise', 'Olaf', 'JarvanIV'],
        Lava: ['Sylas', 'Corki', 'Leblanc', 'Ryze'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Karma', 'Kennen', 'Vladimir'],
        Jungle: ['Sejuani', 'JarvanIV', 'Olaf', 'RekSai'],
        Mid: ['Azir', 'Corki', 'Karma', 'Sylas'],
        ADC: ['Sivir', 'Xayah', 'Kaisa', 'Ezreal'],
        Support: ['TahmKench', 'Nautilus', 'Yuumi', 'Lux'],
      },
      bench: {
        SoHwan: ['Aatrox', 'Camille', 'Renekton', 'Mordekaiser'],
        Moojin: ['Sejuani', 'Gragas', 'Elise', 'Olaf'],
        Lava: ['Corki', 'Azir', 'Sylas', 'Yasuo'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Renekton', 'Vladimir'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'Olaf'],
        Mid: ['Corki', 'Azir', 'Akali', 'Qiyana'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Sivir'],
        Support: ['Nautilus', 'TahmKench', 'Yuumi', 'Rakan'],
      },
      bench: {
        SoHwan: ['Aatrox', 'Camille', 'Renekton', 'Gangplank'],
        Moojin: ['Gragas', 'Sejuani', 'LeeSin', 'Elise'],
        Lava: ['Corki', 'Azir', 'Sylas', 'Qiyana'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gangplank', 'Vladimir', 'Ornn'],
        Jungle: ['LeeSin', 'Gragas', 'RekSai', 'Elise'],
        Mid: ['Ryze', 'Syndra', 'Orianna', 'Akali'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Lucian'],
        Support: ['Nautilus', 'Rakan', 'TahmKench', 'Thresh'],
      },
      bench: {
        SoHwan: ['Renekton', 'Camille', 'Gangplank', 'Jayce'],
        Moojin: ['Gragas', 'LeeSin', 'Elise', 'Olaf'],
        Lava: ['Orianna', 'Ryze', 'Syndra', 'Qiyana'],
      },
    },
  },

  S9_KT: {
    S9_SPRING_REG: {
      players: {
        Top: ['Jayce', 'Urgot', 'Aatrox', 'Kennen'],
        Jungle: ['JarvanIV', 'Gragas', 'Sejuani', 'RekSai'],
        Mid: ['Zoe', 'Lissandra', 'Galio', 'Syndra', 'Ryze'],
        ADC: ['Ezreal', 'Lucian', 'Kaisa', 'Sivir'],
        Support: ['TahmKench', 'Galio', 'Braum', 'Alistar'],
      },
      bench: {
        Kingen: ['Aatrox', 'Jayce', 'Sylas', 'Urgot'],
        UmTi: ['LeeSin', 'RekSai', 'Elise', 'Gragas'],
        Gango: ['Ezreal', 'Varus', 'Lucian'],
        PraY: ['Ezreal', 'Lucian', 'Kalista', 'Ashe'],
        Mia: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Kennen', 'Jayce', 'Vladimir', 'Gangplank'],
        Jungle: ['JarvanIV', 'Gragas', 'RekSai', 'Skarner'],
        Mid: ['Zoe', 'Ryze', 'Sylas', 'Orianna', 'Syndra'],
        ADC: ['Ezreal', 'Kalista', 'Kaisa', 'Varus'],
        Support: ['TahmKench', 'Galio', 'Braum', 'Nautilus'],
      },
      bench: {
        Kingen: ['Irelia', 'Sylas', 'Jayce', 'Kennen'],
        UmTi: ['RekSai', 'LeeSin', 'Gragas', 'Elise'],
        Gango: ['Varus', 'Kalista', 'Ezreal'],
        PraY: ['Kalista', 'Varus', 'Ezreal', 'Ashe'],
        Mia: ['TahmKench', 'Braum', 'Alistar'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Aatrox', 'Kennen', 'Jayce', 'Vladimir'],
        Jungle: ['JarvanIV', 'RekSai', 'Gragas', 'Skarner'],
        Mid: ['Azir', 'Zoe', 'Sylas', 'Ryze', 'Corki'],
        ADC: ['Kaisa', 'Ezreal', 'Varus', 'Lucian'],
        Support: ['Nautilus', 'Galio', 'Braum', 'TahmKench'],
      },
      bench: {
        Kingen: ['Akali', 'Irelia', 'Aatrox', 'Sylas'],
        UmTi: ['LeeSin', 'RekSai', 'Elise', 'JarvanIV'],
        Gango: ['Varus', 'Ezreal', 'Kaisa'],
        PraY: ['Varus', 'Kalista', 'Ezreal', 'Kaisa'],
        Mia: ['Rakan', 'Alistar', 'Braum'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Kennen', 'Renekton', 'Karma'],
        Jungle: ['Sejuani', 'JarvanIV', 'Trundle', 'Gragas'],
        Mid: ['Azir', 'Corki', 'Sylas', 'Karma', 'Zoe'],
        ADC: ['Ezreal', 'Kaisa', 'Sivir', 'Xayah'],
        Support: ['Nautilus', 'TahmKench', 'Yuumi', 'Rakan'],
      },
      bench: {
        Kingen: ['Aatrox', 'Camille', 'Renekton', 'Mordekaiser'],
        UmTi: ['Sejuani', 'LeeSin', 'Elise', 'Olaf'],
        Gango: ['Sivir', 'Varus', 'Ezreal'],
        PraY: ['Ezreal', 'Sivir', 'Xayah', 'Kaisa'],
        Mia: ['Rakan', 'TahmKench', 'Yuumi'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Renekton', 'Gangplank', 'Kennen'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'Olaf'],
        Mid: ['Azir', 'Corki', 'Akali', 'Sylas', 'Syndra'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Sivir'],
        Support: ['Nautilus', 'Rakan', 'TahmKench', 'Yuumi'],
      },
      bench: {
        Kingen: ['Aatrox', 'Akali', 'Renekton', 'Camille'],
        UmTi: ['Sejuani', 'Gragas', 'LeeSin', 'Qiyana'],
        Gango: ['Ezreal', 'Sivir', 'Kaisa'],
        PraY: ['Xayah', 'Kaisa', 'Ezreal', 'Sivir'],
        Mia: ['Rakan', 'Nautilus', 'Yuumi'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gangplank', 'Ornn', 'Jayce'],
        Jungle: ['Gragas', 'JarvanIV', 'RekSai', 'Olaf'],
        Mid: ['Syndra', 'Orianna', 'Ryze', 'Azir', 'Akali'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Lucian'],
        Support: ['Rakan', 'Nautilus', 'Thresh', 'TahmKench'],
      },
      bench: {
        Kingen: ['Renekton', 'Akali', 'Camille', 'Gangplank'],
        UmTi: ['LeeSin', 'Elise', 'Gragas', 'RekSai'],
        Gango: ['Ezreal', 'Xayah', 'Kaisa'],
        PraY: ['Kaisa', 'Xayah', 'Ezreal', 'Lucian'],
        Mia: ['Rakan', 'Nautilus', 'Thresh'],
      },
    },
  },

  S9_JAG: {
    S9_SPRING_REG: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Jayce'],
        Jungle: ['LeeSin', 'JarvanIV', 'RekSai', 'Elise'],
        Mid: ['Lissandra', 'Zoe', 'Ryze', 'Corki'],
        ADC: ['Kaisa', 'Ezreal', 'Lucian', 'Sivir'],
        Support: ['Thresh', 'Galio', 'Braum', 'Alistar'],
      },
      bench: {
        TaNa: ['Vladimir', 'Aatrox', 'Kennen'],
        Seize: ['JarvanIV', 'Sejuani', 'Gragas'],
        CheonGo: ['Sylas', 'Corki'],
        Stitch: ['Kaisa', 'Ezreal', 'Varus'],
        Nova: ['TahmKench', 'Braum'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Kennen', 'Jayce', 'Neeko'],
        Jungle: ['RekSai', 'JarvanIV', 'LeeSin', 'Elise'],
        Mid: ['Ryze', 'Corki', 'Lissandra', 'Orianna'],
        ADC: ['Kaisa', 'Ezreal', 'Kalista', 'Lucian'],
        Support: ['Thresh', 'Nautilus', 'Galio', 'TahmKench'],
      },
      bench: {
        TaNa: ['Vladimir', 'Kennen', 'Neeko'],
        Seize: ['JarvanIV', 'Gragas', 'RekSai'],
        CheonGo: ['Sylas', 'Corki'],
        Stitch: ['Varus', 'Kaisa', 'Kalista'],
        Nova: ['TahmKench', 'Braum'],
      },
    },
    S9_MSI: {
      players: {
        Top: ['Aatrox', 'Kennen', 'Jayce'],
        Jungle: ['LeeSin', 'RekSai', 'Elise', 'JarvanIV'],
        Mid: ['Azir', 'Corki', 'Ryze', 'Lissandra'],
        ADC: ['Kaisa', 'Lucian', 'Varus', 'Xayah'],
        Support: ['Nautilus', 'Rakan', 'Galio', 'Braum'],
      },
      bench: {
        TaNa: ['Akali', 'Vladimir', 'Aatrox'],
        Seize: ['JarvanIV', 'RekSai', 'Gragas'],
        CheonGo: ['Sylas', 'Azir'],
        Stitch: ['Varus', 'Kaisa', 'Xayah'],
        Nova: ['Braum', 'TahmKench'],
      },
    },
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Renekton', 'Mordekaiser'],
        Jungle: ['Sejuani', 'JarvanIV', 'Olaf', 'Elise'],
        Mid: ['Azir', 'Corki', 'Karma', 'Sylas'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Ezreal'],
        Support: ['Nautilus', 'Rakan', 'Yuumi', 'Lux'],
      },
      bench: {
        TaNa: ['Aatrox', 'Kennen', 'Mordekaiser'],
        Seize: ['Sejuani', 'Trundle', 'JarvanIV'],
        CheonGo: ['Azir', 'Corki'],
        Stitch: ['Sivir', 'Xayah', 'Kaisa'],
        Nova: ['TahmKench', 'Yuumi'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Renekton', 'Gangplank'],
        Jungle: ['Sejuani', 'Gragas', 'Elise', 'Qiyana'],
        Mid: ['Corki', 'Azir', 'Ryze', 'Zoe'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Lucian'],
        Support: ['Nautilus', 'Rakan', 'Thresh', 'Yuumi'],
      },
      bench: {
        TaNa: ['Aatrox', 'Akali', 'Mordekaiser'],
        Seize: ['Sejuani', 'Gragas', 'JarvanIV'],
        CheonGo: ['Corki', 'Azir'],
        Stitch: ['Xayah', 'Kaisa', 'Ezreal'],
        Nova: ['TahmKench', 'Rakan'],
      },
    },
    S9_WORLDS: {
      players: {
        Top: ['Renekton', 'Gangplank', 'Ornn'],
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'Qiyana'],
        Mid: ['Orianna', 'Ryze', 'Syndra', 'Azir'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Lucian'],
        Support: ['Rakan', 'Nautilus', 'Thresh', 'Leona'],
      },
      bench: {
        TaNa: ['Akali', 'Vladimir', 'Renekton'],
        Seize: ['Gragas', 'JarvanIV', 'Olaf'],
        CheonGo: ['Orianna', 'Ryze'],
        Stitch: ['Kaisa', 'Xayah', 'Ezreal'],
        Nova: ['Rakan', 'TahmKench'],
      },
    },
  },
});
