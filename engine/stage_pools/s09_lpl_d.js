/**
 * S9（2019）LPL D 组世界书赛段精修英雄池
 * 覆盖预设：S9_DMO, S9_SDG, S9_RW, S9_RW_SPRING, S9_OMG, S9_OMG_SPRING
 * 补丁基准：9.4（S9_SPRING_REG）/ 9.6（S9_SPRING_PO）/ 9.13（S9_SUMMER_REG）/ 9.16（S9_SUMMER_PO）
 * 规则：
 * - 英雄池上限：ovr >= 95 -> 7；其余 Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 * - 第 1 位为选手头号招牌；按 9.4→9.6→9.13→9.16 版本演进（9.4 镀层线权/塞拉斯冰女/卢锡安厄加特、9.6 瑞兹凯南妮蔻/薇恩韦鲁斯卡莉丝塔/塔姆、9.13 悠米拉克丝泰坦/飞机沙皇/铁男卡尔玛且禁用奇亚娜、9.16 奇亚娜解禁/阿卡丽船长鳄鱼/霞卡莎双T0）
 * - 严格防穿越：9.4/9.6 无 Yuumi/Qiyana/Senna/Aphelios；9.13 禁用 Qiyana 且无 Senna/Aphelios；9.16 无 Senna/Aphelios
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

export const STAGE_POOLS_S09_LPL_D = deepFreeze({
  // ── Dominus Esports（夏·原 SDG·Changhong/Xiaopeng/Twila/GALA/Mark）──
  S9_DMO: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Kennen', 'Sion', 'Gangplank', 'Vladimir'],
        Jungle: ['Olaf', 'LeeSin', 'JarvanIV', 'Elise', 'RekSai'],
        Mid: ['Corki', 'Azir', 'Cassiopeia', 'Jayce'],
        ADC: ['Xayah', 'Kaisa', 'Sivir', 'Ezreal', 'Jinx'],
        Support: ['Rakan', 'Yuumi', 'Nautilus', 'Lux'],
      },
      bench: {
        Natural: ['Jax', 'Camille', 'Aatrox'],
        Mitsuki: ['Nautilus', 'Braum'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Kennen', 'Gangplank', 'Aatrox', 'Vladimir'],
        Jungle: ['LeeSin', 'Gragas', 'JarvanIV', 'Elise', 'Olaf'],
        Mid: ['Corki', 'Azir', 'Akali', 'Jayce'],
        ADC: ['Xayah', 'Kaisa', 'Ezreal', 'Varus', 'Vayne'],
        Support: ['Rakan', 'Nautilus', 'Yuumi', 'TahmKench'],
      },
      bench: {
        Natural: ['Jax', 'Camille', 'Aatrox'],
        Mitsuki: ['Nautilus', 'Thresh'],
      },
    },
  },

  // ── SinoDragon Gaming（春·升班·Changhong/Xiaopeng/Twila/GALA/Mark）──
  S9_SDG: {
    S9_SPRING_REG: {
      players: {
        Top: ['Sion', 'Gangplank', 'Akali', 'Sylas'],
        Jungle: ['LeeSin', 'Karthus', 'Elise', 'JarvanIV', 'RekSai'],
        Mid: ['Lissandra', 'Ryze', 'Cassiopeia', 'Corki'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Lucian', 'Ezreal'],
        Support: ['Galio', 'TahmKench', 'Braum', 'Alistar'],
      },
      bench: {
        Memory: ['Sion', 'Urgot'],
        Mitsuki: ['Nautilus', 'Alistar'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Sion', 'Gangplank', 'Kennen', 'Sylas'],
        Jungle: ['LeeSin', 'Karthus', 'Elise', 'Gragas', 'JarvanIV'],
        Mid: ['Lissandra', 'Ryze', 'Corki', 'Sylas'],
        ADC: ['Kaisa', 'Varus', 'Vayne', 'Xayah', 'Ezreal'],
        Support: ['Galio', 'TahmKench', 'Braum', 'Nautilus'],
      },
      bench: {
        Memory: ['Sion', 'Ornn'],
        Mitsuki: ['Nautilus', 'Braum'],
      },
    },
  },

  // ── Rogue Warriors（夏·Holder/Haro/HuaTian/ZWuJi/Huanggai）──
  S9_RW: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Renekton', 'Camille', 'Gangplank'],
        Jungle: ['Gragas', 'Sylas', 'JarvanIV', 'RekSai', 'LeeSin'],
        Mid: ['Corki', 'Neeko', 'Yasuo', 'Irelia'],
        ADC: ['Ezreal', 'Kaisa', 'Xayah', 'Caitlyn'],
        Support: ['Lux', 'Nautilus', 'Braum', 'Karma'],
      },
      bench: {
        Jiangqiao: ['Renekton', 'Aatrox', 'Gnar'],
        WeiYan: ['LeeSin', 'Olaf', 'RekSai'],
        Killua: ['Nautilus', 'Rakan', 'TahmKench', 'Alistar'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Renekton', 'Camille'],
        Jungle: ['Gragas', 'Sylas', 'LeeSin', 'JarvanIV', 'Sejuani'],
        Mid: ['Corki', 'Neeko', 'Yasuo', 'Akali'],
        ADC: ['Ezreal', 'Xayah', 'Kaisa', 'Caitlyn'],
        Support: ['Nautilus', 'Rakan', 'Braum', 'Yuumi'],
      },
      bench: {
        Jiangqiao: ['Aatrox', 'Renekton', 'Gnar'],
        WeiYan: ['LeeSin', 'Olaf', 'Gragas'],
        Killua: ['Nautilus', 'Rakan', 'TahmKench', 'Thresh'],
      },
    },
  },

  // ── Rogue Warriors（春·重组班底·ZhaoYun/XiaoYao/KongMing/ZWuJi/Huanggai）──
  S9_RW_SPRING: {
    S9_SPRING_REG: {
      players: {
        Top: ['Urgot', 'Yorick', 'Kled'],
        Jungle: ['Olaf', 'JarvanIV', 'XinZhao'],
        Mid: ['Lissandra', 'Galio', 'Leblanc'],
        ADC: ['Kaisa', 'Ezreal', 'Lucian', 'Kalista'],
        Support: ['Alistar', 'Morgana', 'Braum'],
      },
      bench: {
        Holder: ['Aatrox', 'Kennen', 'Sylas'],
        Jiangqiao: ['Renekton', 'Aatrox', 'Sion'],
        HuaTian: ['Sylas', 'Leblanc', 'Ryze'],
        Killua: ['Nautilus', 'Alistar', 'TahmKench', 'Thresh'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Urgot', 'Kled', 'Jax'],
        Jungle: ['JarvanIV', 'RekSai', 'Olaf'],
        Mid: ['Lissandra', 'Leblanc', 'Ryze'],
        ADC: ['Kaisa', 'Ezreal', 'Kalista', 'Varus'],
        Support: ['Alistar', 'Morgana', 'TahmKench'],
      },
      bench: {
        Holder: ['Aatrox', 'Sylas', 'Kennen'],
        Jiangqiao: ['Renekton', 'Aatrox', 'Sion'],
        HuaTian: ['Sylas', 'Ryze', 'Akali'],
        Killua: ['Nautilus', 'TahmKench', 'Alistar', 'Thresh'],
      },
    },
  },

  // ── Oh My God（夏·Curse/World6/Icon/Kane/Five）──
  S9_OMG: {
    S9_SUMMER_REG: {
      players: {
        Top: ['Irelia', 'Renekton', 'Camille', 'Sylas'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'LeeSin'],
        Mid: ['Corki', 'Ryze', 'Zoe', 'Camille', 'Sylas'],
        ADC: ['Sivir', 'Kaisa', 'Lucian', 'Ashe'],
        Support: ['Braum', 'Alistar', 'Rakan', 'Pyke'],
      },
      bench: {
        Penguin: ['LeeSin', 'JarvanIV', 'Sejuani'],
        Chelly: ['Kaisa', 'Ezreal', 'Xayah'],
        Hudie: ['Rakan', 'Nautilus', 'TahmKench'],
      },
    },
    S9_SUMMER_PO: {
      players: {
        Top: ['Irelia', 'Renekton', 'Camille', 'Aatrox'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'LeeSin'],
        Mid: ['Corki', 'Ryze', 'Zoe', 'Akali', 'Camille'],
        ADC: ['Sivir', 'Kaisa', 'Xayah', 'Ashe'],
        Support: ['Braum', 'Rakan', 'Nautilus', 'Pyke'],
      },
      bench: {
        Penguin: ['LeeSin', 'Sejuani', 'JarvanIV'],
        Chelly: ['Kaisa', 'Xayah', 'Ezreal'],
        Hudie: ['Rakan', 'Nautilus', 'Pyke'],
      },
    },
  },

  // ── Oh My God（春·Xiyang/Penguin/Icon/Chelly/Five）──
  S9_OMG_SPRING: {
    S9_SPRING_REG: {
      players: {
        Top: ['Yorick', 'Sion', 'Malphite', 'Urgot'],
        Jungle: ['JarvanIV', 'XinZhao', 'Kindred'],
        Mid: ['Zoe', 'Vladimir', 'Leblanc', 'Akali', 'Cassiopeia'],
        ADC: ['Ezreal', 'Lucian', 'Kaisa'],
        Support: ['Braum', 'Galio', 'TahmKench', 'Alistar'],
      },
      bench: {
        Ale: ['Jax', 'Aatrox', 'Camille'],
        World6: ['Gragas', 'LeeSin', 'JarvanIV'],
        Kane: ['Kaisa', 'Ezreal', 'Lucian'],
        Hudie: ['Rakan', 'Alistar', 'TahmKench'],
      },
    },
    S9_SPRING_PO: {
      players: {
        Top: ['Sion', 'Yorick', 'Malphite', 'Gangplank'],
        Jungle: ['JarvanIV', 'Kindred', 'RekSai'],
        Mid: ['Zoe', 'Vladimir', 'Ryze', 'Akali', 'Sylas'],
        ADC: ['Ezreal', 'Kalista', 'Kaisa'],
        Support: ['Braum', 'TahmKench', 'Galio', 'Alistar'],
      },
      bench: {
        Ale: ['Jax', 'Irelia', 'Camille'],
        World6: ['Gragas', 'RekSai', 'JarvanIV'],
        Kane: ['Kaisa', 'Ezreal', 'Xayah'],
        Hudie: ['Rakan', 'TahmKench', 'Nautilus'],
      },
    },
  },
});
