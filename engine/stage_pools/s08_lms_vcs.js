/**
 * S8 (2018) LMS + VCS 战队分赛段精修英雄池（6 支战队，18 个赛段包）
 * 覆盖：S8_FW, S8_MAD, S8_GRX, S8_EVOS, S8_PVB, S8_YG
 *
 * 规则约束：
 * - OVR → 池容量：95+→7, 90–94→6, 85–89→5, 80–84→4, 75–79→3, 70–74→2, <70→1
 * - 版本防穿越：
 *   - S8_SPRING_REG (8.4)：无 Kaisa / Pyke / Neeko 及 S9+ 英雄（刀妹、剑魔、阿卡丽未重做）
 *   - S8_SPRING_PO (8.6)：卡莎上线；无 Pyke / Neeko 及 S9+ 英雄
 *   - S8_MSI (8.8)：8.7 重做刀妹与 8.8 回调妖姬登场；无 Pyke / Neeko 及 S9+ 英雄
 *   - S8_SUMMER_REG (8.13)：派克与重做剑魔登场，下路法核/野核漏斗横行；无 Neeko 及 S9+ 英雄
 *   - S8_SUMMER_PO (8.16)：8.15 重做阿卡丽登场，暴击装回调；无 Neeko 及 S9+ 英雄
 *   - S8_WORLDS (8.19)：剑魔/厄加特/刀妹/阿卡丽/妖姬主宰版本；无 Neeko 及 S9+ 英雄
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

export const STAGE_POOLS_S08_LMS_VCS = deepFreeze({
  // ==================== S8 LMS: Flash Wolves (all 6 stages) ====================
  S8_FW: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gangplank', 'Ornn', 'Gnar', 'Camille', 'Sion'],
        Jungle: ['Sejuani', 'Zac', 'JarvanIV', 'Skarner', 'Olaf', 'LeeSin'],
        Mid: ['Ryze', 'Zoe', 'Azir', 'Galio', 'Taliyah', 'Orianna'],
        ADC: ['Ezreal', 'Varus', 'Xayah', 'Kalista', 'Caitlyn', 'Tristana'],
        Support: ['TahmKench', 'Braum', 'Alistar', 'Rakan', 'Thresh', 'Taric'],
      },
      bench: {
        MMD: ['Ornn', 'Sion', 'Gnar', 'Maokai'],
        Morning: ['Ryze', 'Galio', 'Orianna'],
        ShiauC: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Gangplank', 'Sion', 'Swain', 'Gnar'],
        Jungle: ['Olaf', 'Trundle', 'Sejuani', 'Skarner', 'Zac', 'LeeSin'],
        Mid: ['Ryze', 'Zoe', 'Swain', 'Azir', 'Galio', 'Taliyah'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Ezreal', 'Caitlyn', 'KogMaw'],
        Support: ['TahmKench', 'Braum', 'Alistar', 'Rakan', 'Morgana', 'Thresh'],
      },
      bench: {
        MMD: ['Ornn', 'Sion', 'Shen', 'Chogath'],
        Morning: ['Ryze', 'Galio', 'Orianna'],
        ShiauC: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Ornn', 'Gangplank', 'Camille', 'Sion', 'Chogath'],
        Jungle: ['Trundle', 'Graves', 'Olaf', 'Skarner', 'Sejuani', 'LeeSin'],
        Mid: ['Zoe', 'Taliyah', 'Ryze', 'Leblanc', 'Irelia', 'Galio'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'KogMaw', 'Varus', 'Caitlyn'],
        Support: ['Rakan', 'TahmKench', 'Braum', 'Alistar', 'Morgana', 'Thresh'],
      },
      bench: {
        MMD: ['Ornn', 'Sion', 'Shen', 'Chogath'],
        Morning: ['Galio', 'Ryze', 'Karma'],
        ShiauC: ['Rakan', 'Braum', 'TahmKench'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Ornn', 'Camille', 'Gnar'],
        Jungle: ['Taliyah', 'Trundle', 'Graves', 'Camille', 'Kindred', 'Nocturne'],
        Mid: ['Zoe', 'Leblanc', 'Irelia', 'Galio', 'Ryze', 'Taliyah'],
        ADC: ['Kaisa', 'Ezreal', 'Lucian', 'Xayah', 'Varus', 'Swain'],
        Support: ['Alistar', 'Rakan', 'TahmKench', 'Braum', 'Pyke', 'Morgana'],
      },
      bench: {
        MMD: ['Ornn', 'Gnar', 'Shen', 'DrMundo'],
        Morning: ['Galio', 'Orianna', 'Taliyah'],
        ShiauC: ['Alistar', 'Rakan', 'Pyke'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Ornn', 'Gangplank', 'Camille'],
        Jungle: ['Trundle', 'Gragas', 'Olaf', 'Camille', 'Kindred', 'LeeSin'],
        Mid: ['Akali', 'Irelia', 'Ryze', 'Zoe', 'Leblanc', 'Galio'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Ezreal', 'Ashe', 'Tristana'],
        Support: ['Alistar', 'Rakan', 'Braum', 'TahmKench', 'Thresh', 'Pyke'],
      },
      bench: {
        MMD: ['Ornn', 'Sion', 'Chogath', 'Shen'],
        Morning: ['Ryze', 'Galio', 'Lissandra'],
        ShiauC: ['Alistar', 'Braum', 'Thresh'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Ornn', 'Sion', 'Camille'],
        Jungle: ['Taliyah', 'Gragas', 'Camille', 'Olaf', 'XinZhao', 'LeeSin'],
        Mid: ['Leblanc', 'Ryze', 'Galio', 'Lissandra', 'Zoe', 'Irelia'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Sivir', 'Ezreal', 'Lucian'],
        Support: ['Alistar', 'Rakan', 'Braum', 'TahmKench', 'Thresh', 'Pyke'],
      },
      bench: {
        MMD: ['Ornn', 'Sion', 'Shen', 'Maokai'],
        Morning: ['Galio', 'Ryze', 'Lissandra'],
        ShiauC: ['Alistar', 'Thresh', 'Leona'],
      },
    },
  },

  // ==================== S8 LMS: MAD Team (all 6 stages) ====================
  S8_MAD: {
    S8_SPRING_REG: {
      players: {
        Top: ['Ornn', 'Sion', 'Gnar', 'Gangplank'],
        Jungle: ['Sejuani', 'JarvanIV', 'Zac', 'Skarner', 'LeeSin'],
        Mid: ['Ryze', 'Azir', 'Galio', 'Zoe', 'Taliyah'],
        ADC: ['Xayah', 'Varus', 'Ezreal', 'Kalista'],
        Support: ['Rakan', 'Alistar', 'TahmKench', 'Braum', 'Thresh'],
      },
      bench: {
        Benny: ['Ornn', 'Sion', 'Maokai'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Chogath', 'Swain'],
        Jungle: ['Trundle', 'Olaf', 'Sejuani', 'Gragas', 'LeeSin'],
        Mid: ['Ryze', 'Swain', 'Galio', 'Azir', 'Zoe'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Caitlyn'],
        Support: ['Rakan', 'Alistar', 'TahmKench', 'Braum', 'Morgana'],
      },
      bench: {
        Benny: ['Ornn', 'Sion', 'Chogath'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Ornn', 'Sion', 'Chogath', 'Gangplank'],
        Jungle: ['Trundle', 'Olaf', 'Graves', 'Sejuani', 'LeeSin'],
        Mid: ['Ryze', 'Irelia', 'Galio', 'Zoe', 'Leblanc'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Varus'],
        Support: ['Rakan', 'TahmKench', 'Braum', 'Alistar', 'Morgana'],
      },
      bench: {
        Benny: ['Ornn', 'Sion', 'Shen'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Ornn', 'DrMundo', 'Gnar'],
        Jungle: ['Taliyah', 'XinZhao', 'Trundle', 'Camille', 'Graves'],
        Mid: ['Irelia', 'Zoe', 'Galio', 'Leblanc', 'Orianna'],
        ADC: ['Kaisa', 'Xayah', 'Ezreal', 'Swain'],
        Support: ['Rakan', 'Alistar', 'Shen', 'TahmKench', 'Pyke'],
      },
      bench: {
        Benny: ['Ornn', 'Gnar', 'DrMundo'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Ornn', 'Sion'],
        Jungle: ['Gragas', 'Olaf', 'XinZhao', 'Trundle', 'LeeSin'],
        Mid: ['Ryze', 'Irelia', 'Galio', 'Leblanc', 'Akali'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Sivir'],
        Support: ['Alistar', 'Rakan', 'Braum', 'TahmKench', 'Leona'],
      },
      bench: {
        Benny: ['Ornn', 'Sion', 'Chogath'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Ornn', 'Sion'],
        Jungle: ['XinZhao', 'Gragas', 'Taliyah', 'LeeSin', 'Camille'],
        Mid: ['Irelia', 'Ryze', 'Galio', 'Leblanc', 'Lissandra'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Varus'],
        Support: ['Alistar', 'Rakan', 'Braum', 'TahmKench', 'Leona'],
      },
      bench: {
        Benny: ['Ornn', 'Sion', 'Shen'],
      },
    },
  },

  // ==================== S8 LMS: G-Rex (1 stage: Worlds 8.19) ====================
  S8_GRX: {
    S8_WORLDS: {
      players: {
        Top: ['Urgot', 'Ornn', 'Sion', 'Aatrox'],
        Jungle: ['Gragas', 'Kindred', 'Taliyah', 'XinZhao'],
        Mid: ['Irelia', 'Ryze', 'Swain', 'Lissandra'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Sivir'],
        Support: ['Alistar', 'TahmKench', 'Braum', 'Rakan'],
      },
      bench: {
        Raise: ['Olaf', 'Trundle', 'Gragas', 'Sejuani'],
        Empt2y: ['Gragas', 'Taliyah', 'Olaf', 'Sejuani'],
        WuJi: ['Ryze', 'Galio', 'Syndra'],
      },
    },
  },

  // ==================== S8 VCS: EVOS Esports (1 stage: MSI 8.8) ====================
  S8_EVOS: {
    S8_MSI: {
      players: {
        Top: ['Camille', 'Ornn', 'Sion', 'Gangplank'],
        Jungle: ['Graves', 'Olaf', 'Trundle', 'Skarner'],
        Mid: ['Karma', 'Taliyah', 'Vladimir', 'Swain'],
        ADC: ['Ezreal', 'Varus', 'Kaisa', 'Xayah'],
        Support: ['Braum', 'TahmKench', 'Morgana', 'Rakan'],
      },
      bench: {
        Beyond: ['Ryze', 'Taliyah', 'Azir'],
      },
    },
  },

  // ==================== S8 VCS: Phong Vũ Buffalo (1 stage: Worlds 8.19) ====================
  S8_PVB: {
    S8_WORLDS: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Camille', 'Jayce'],
        Jungle: ['Gragas', 'Taliyah', 'XinZhao', 'LeeSin'],
        Mid: ['Irelia', 'Ryze', 'Leblanc', 'Lissandra'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Sivir'],
        Support: ['Alistar', 'Rakan', 'Braum', 'Thresh'],
      },
      bench: {
        XuHao: ['Gragas', 'LeeSin', 'Trundle'],
      },
    },
  },

  // ==================== S8 VCS: Young Generation (3 stages: Spring + MSI) ====================
  S8_YG: {
    S8_SPRING_REG: {
      players: {
        Top: ['Ornn', 'Sion', 'Gnar'],
        Jungle: ['Sejuani', 'JarvanIV', 'Zac', 'Gragas'],
        Mid: ['Ryze', 'Azir', 'Taliyah', 'Zoe'],
        ADC: ['Ezreal', 'Varus', 'Xayah', 'Kalista'],
        Support: ['Braum', 'TahmKench', 'Alistar', 'Rakan'],
      },
      bench: {
        Ren: ['Ornn', 'Sion', 'Gnar'],
        yT: ['Gnar', 'Sion', 'Ornn'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Sion', 'Gnar'],
        Jungle: ['Sejuani', 'Gragas', 'Trundle', 'Olaf'],
        Mid: ['Ryze', 'Azir', 'Swain', 'Taliyah'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Ezreal'],
        Support: ['Braum', 'TahmKench', 'Alistar', 'Rakan'],
      },
      bench: {
        Ren: ['Ornn', 'Sion', 'Chogath'],
        yT: ['Ornn', 'Sion', 'Gnar'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Ornn', 'Sion', 'Gnar'],
        Jungle: ['Gragas', 'Trundle', 'Olaf', 'Sejuani'],
        Mid: ['Taliyah', 'Ryze', 'Zoe', 'Irelia'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'Varus'],
        Support: ['Rakan', 'TahmKench', 'Braum', 'Alistar'],
      },
      bench: {
        Ren: ['Ornn', 'Sion', 'Chogath'],
        yT: ['Gnar', 'Ornn', 'Sion'],
      },
    },
  },
});
