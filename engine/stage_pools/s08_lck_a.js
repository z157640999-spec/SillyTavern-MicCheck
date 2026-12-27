/**
 * S8（2018）LCK A 组（六大核心战队）世界书赛段英雄池精修表
 * 覆盖预设：S8_KT（6 赛段）、S8_AFS（5 赛段）、S8_KZ（5 赛段）、S8_GEN（3 赛段）、S8_GRF（2 赛段）、S8_KSV（2 赛段）
 *
 * 严格遵循：
 * - OVR -> 英雄池数量：ovr >= 95 ? 7 : Math.max(1, 7 - Math.ceil((95 - ovr) / 5))
 *   95+→7 / 90–94→6 / 85–89→5 / 80–84→4 / 75–79→3 / 70–74→2 / <70→1
 * - 严格防穿越与重做节点对齐：
 *   S8_SPRING_REG (8.4)  无 Kaisa/Pyke/Neeko（及 S9+）；斯维因 8.3 已重做，刀妹/妖姬/剑魔/阿卡丽未重做
 *   S8_SPRING_PO  (8.6)  Kaisa 解禁，无 Pyke/Neeko；刀妹/妖姬/剑魔/阿卡丽未重做
 *   S8_MSI        (8.8)  无 Pyke/Neeko；刀妹 8.7 已重做，妖姬 8.8 回调，剑魔/阿卡丽未重做
 *   S8_SUMMER_REG (8.13) Pyke(8.12) 与重做剑魔(8.13) 已上线，无 Neeko；阿卡丽尚未重做，下路进入 8.11 非射手生态
 *   S8_SUMMER_PO  (8.16) 重做阿卡丽(8.15) 已上线，无 Neeko；暴击回暖、厄加特与瑞兹强势回归
 *   S8_WORLDS     (8.19) 无 Neeko（及 S9+）；偷钱维克托、剑魔、厄加特、阿卡丽、刀妹、赵信、青钢影主导版本
 * - 每位选手第 1 位为当期头号绝活，严格贴合 S8 LCK 史实与战队体系特色。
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

export const STAGE_POOLS_S08_LCK_A = deepFreeze({
  S8_KT: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gangplank', 'Camille', 'Ornn', 'Jayce', 'Gnar', 'Rumble'],
        Jungle: ['Sejuani', 'Trundle', 'Gragas', 'Camille', 'RekSai', 'JarvanIV', 'Zac'],
        Mid: ['Swain', 'Zoe', 'Galio', 'Azir', 'Taliyah', 'Lissandra'],
        ADC: ['Varus', 'Xayah', 'Ezreal', 'Kalista', 'Ashe', 'Sivir', 'Caitlyn'],
        Support: ['Alistar', 'Rakan', 'TahmKench', 'Braum', 'Thresh', 'Shen'],
      },
      bench: {
        Kingen: ['Ornn', 'Camille', 'Gnar'],
        Rush: ['Sejuani', 'LeeSin', 'JarvanIV', 'Zac'],
        PawN: ['Azir', 'Ryze', 'Galio', 'Taliyah', 'Orianna'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Gangplank', 'Camille', 'Jayce', 'Urgot', 'Rumble'],
        Jungle: ['Sejuani', 'Trundle', 'Gragas', 'Camille', 'RekSai', 'Olaf', 'Skarner'],
        Mid: ['Swain', 'Galio', 'Zoe', 'Azir', 'Taliyah', 'Lissandra'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Ezreal', 'Ashe', 'Sivir', 'Caitlyn'],
        Support: ['TahmKench', 'Alistar', 'Rakan', 'Braum', 'Thresh', 'Shen'],
      },
      bench: {
        Kingen: ['Ornn', 'Camille', 'Gnar'],
        Rush: ['Sejuani', 'LeeSin', 'Trundle', 'Gragas'],
        PawN: ['Azir', 'Ryze', 'Galio', 'Taliyah', 'Orianna'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Camille', 'Irelia', 'Ornn', 'Gangplank', 'Jayce', 'Rumble'],
        Jungle: ['Trundle', 'Gragas', 'Sejuani', 'Camille', 'RekSai', 'Olaf', 'Graves'],
        Mid: ['Irelia', 'Swain', 'Zoe', 'Galio', 'Taliyah', 'Lissandra'],
        ADC: ['Kaisa', 'Ezreal', 'Xayah', 'Varus', 'Ashe', 'Sivir', 'Caitlyn'],
        Support: ['Rakan', 'TahmKench', 'Braum', 'Alistar', 'Thresh', 'Shen'],
      },
      bench: {
        Kingen: ['Camille', 'Ornn', 'Gnar'],
        Rush: ['Trundle', 'LeeSin', 'Gragas', 'Sejuani'],
        PawN: ['Taliyah', 'Ryze', 'Galio', 'Corki', 'Orianna'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Irelia', 'Gangplank', 'Jayce', 'Ornn', 'Rumble'],
        Jungle: ['Taliyah', 'Camille', 'Trundle', 'XinZhao', 'Gragas', 'Sejuani', 'RekSai'],
        Mid: ['Zoe', 'Irelia', 'Swain', 'Galio', 'Lissandra', 'Yasuo'],
        ADC: ['Kaisa', 'Lucian', 'Ezreal', 'Xayah', 'Varus', 'Ashe', 'Sivir'],
        Support: ['Alistar', 'Rakan', 'Shen', 'Pyke', 'TahmKench', 'Braum'],
      },
      bench: {
        Kingen: ['Aatrox', 'Camille', 'Ornn'],
        Rush: ['Trundle', 'LeeSin', 'Gragas', 'Sejuani'],
        PawN: ['Galio', 'Orianna', 'Taliyah', 'Zoe', 'Corki'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Urgot', 'Aatrox', 'Irelia', 'Ornn', 'Gangplank', 'Jayce'],
        Jungle: ['Gragas', 'Taliyah', 'Trundle', 'Camille', 'XinZhao', 'Sejuani', 'Kindred'],
        Mid: ['Irelia', 'Akali', 'Swain', 'Zoe', 'Galio', 'Lissandra'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Ezreal', 'Ashe', 'Sivir', 'Lucian'],
        Support: ['Alistar', 'Rakan', 'TahmKench', 'Braum', 'Shen', 'Pyke'],
      },
      bench: {
        Kingen: ['Aatrox', 'Ornn', 'Urgot'],
        Rush: ['Gragas', 'LeeSin', 'Trundle', 'Sejuani'],
        PawN: ['Ryze', 'Galio', 'Orianna', 'Malzahar', 'Corki'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Aatrox', 'Urgot', 'Irelia', 'Jayce', 'Ornn', 'Rumble'],
        Jungle: ['XinZhao', 'Camille', 'Taliyah', 'Gragas', 'Sejuani', 'Trundle', 'RekSai'],
        Mid: ['Irelia', 'Akali', 'Galio', 'Lissandra', 'Swain', 'Zoe'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Lucian', 'Varus', 'Ezreal', 'Ashe'],
        Support: ['Alistar', 'Rakan', 'Braum', 'Thresh', 'TahmKench', 'Pyke'],
      },
      bench: {
        Kingen: ['Aatrox', 'Urgot', 'Ornn'],
        Rush: ['LeeSin', 'Gragas', 'Trundle', 'Sejuani'],
        PawN: ['Ryze', 'Galio', 'Azir', 'Orianna', 'Lissandra'],
      },
    },
  },

  S8_AFS: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gangplank', 'Camille', 'Ornn', 'Jayce', 'Gnar', 'Ryze', 'Sion'],
        Jungle: ['Sejuani', 'Zac', 'JarvanIV', 'Khazix', 'Olaf', 'Gragas'],
        Mid: ['Galio', 'Zoe', 'Ryze', 'Orianna', 'Malzahar', 'Taliyah'],
        ADC: ['Varus', 'Xayah', 'Ezreal', 'Kalista', 'Caitlyn'],
        Support: ['Rakan', 'Alistar', 'TahmKench', 'Braum', 'Shen', 'Thresh'],
      },
      bench: {
        Summit: ['Gnar', 'Camille', 'Gangplank'],
        Mowgli: ['Sejuani', 'JarvanIV', 'Zac', 'Gragas', 'Olaf'],
        Aiming: ['Varus', 'Ezreal', 'Xayah', 'Tristana'],
        Jelly: ['Braum', 'Alistar', 'TahmKench'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Ornn', 'Camille', 'Gangplank', 'Sion', 'Swain', 'Ryze', 'Jayce'],
        Jungle: ['Olaf', 'Trundle', 'Sejuani', 'Gragas', 'Khazix', 'Zac'],
        Mid: ['Swain', 'Galio', 'Ryze', 'Zoe', 'Orianna', 'Malzahar'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Caitlyn', 'Ezreal'],
        Support: ['Rakan', 'Alistar', 'TahmKench', 'Braum', 'Shen', 'Morgana'],
      },
      bench: {
        Summit: ['Camille', 'Ornn', 'Gangplank'],
        Mowgli: ['Sejuani', 'Trundle', 'Gragas', 'Olaf', 'JarvanIV'],
        Aiming: ['Kaisa', 'Xayah', 'Varus', 'Ezreal'],
        Jelly: ['TahmKench', 'Braum', 'Rakan'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Aatrox', 'Camille', 'Ornn', 'Gangplank', 'Jayce', 'Ryze', 'Kennen'],
        Jungle: ['Trundle', 'Kindred', 'Gragas', 'Graves', 'Taliyah', 'Olaf'],
        Mid: ['Galio', 'Zoe', 'Orianna', 'Lissandra', 'Malzahar', 'Viktor'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Ezreal', 'Sivir'],
        Support: ['Rakan', 'Alistar', 'Shen', 'TahmKench', 'Morgana', 'Pyke'],
      },
      bench: {
        Summit: ['Aatrox', 'Camille', 'Gangplank'],
        Mowgli: ['Trundle', 'Sejuani', 'Gragas', 'XinZhao', 'Camille'],
        Aiming: ['Kaisa', 'Ezreal', 'Xayah', 'Lucian'],
        Jelly: ['Rakan', 'Alistar', 'TahmKench'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Urgot', 'Ryze', 'Camille', 'Ornn', 'Jayce', 'Gangplank'],
        Jungle: ['Gragas', 'Olaf', 'Kindred', 'Trundle', 'Sejuani', 'Camille'],
        Mid: ['Zoe', 'Galio', 'Lissandra', 'Malzahar', 'Orianna', 'Ryze'],
        ADC: ['Kaisa', 'Xayah', 'Varus', 'Sivir', 'Ashe'],
        Support: ['Alistar', 'Rakan', 'Shen', 'TahmKench', 'Braum', 'Leona'],
      },
      bench: {
        Summit: ['Aatrox', 'Camille', 'Ornn'],
        Mowgli: ['Gragas', 'Sejuani', 'Trundle', 'Olaf', 'XinZhao'],
        Aiming: ['Kaisa', 'Varus', 'Xayah', 'Ashe'],
        Jelly: ['Alistar', 'Braum', 'TahmKench'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Viktor', 'Aatrox', 'Urgot', 'Ryze', 'Camille', 'Jayce', 'Ornn'],
        Jungle: ['Gragas', 'Kindred', 'Olaf', 'Taliyah', 'Camille', 'XinZhao'],
        Mid: ['Lissandra', 'Galio', 'Zoe', 'Malzahar', 'Orianna', 'Viktor'],
        ADC: ['Kaisa', 'Xayah', 'Sivir', 'Varus', 'Lucian'],
        Support: ['Alistar', 'Rakan', 'Braum', 'TahmKench', 'Shen', 'Leona'],
      },
      bench: {
        Summit: ['Aatrox', 'Urgot', 'Camille'],
        Mowgli: ['Gragas', 'XinZhao', 'Sejuani', 'JarvanIV', 'Olaf'],
        Aiming: ['Kaisa', 'Xayah', 'Ezreal', 'Varus'],
        Jelly: ['Alistar', 'Braum', 'Rakan'],
      },
    },
  },

  S8_KZ: {
    S8_SPRING_REG: {
      players: {
        Top: ['Jayce', 'Camille', 'Gangplank', 'Fiora', 'Gnar', 'Ornn', 'Jax'],
        Jungle: ['Sejuani', 'JarvanIV', 'Skarner', 'Olaf', 'Khazix', 'LeeSin'],
        Mid: ['Taliyah', 'Zoe', 'Azir', 'Ryze', 'Galio', 'Sion', 'Orianna'],
        ADC: ['Ezreal', 'Varus', 'Ashe', 'Kalista', 'Xayah', 'Caitlyn'],
        Support: ['TahmKench', 'Braum', 'Alistar', 'Rakan', 'Thresh', 'Morgana'],
      },
      bench: {
        Rascal: ['Gnar', 'Camille', 'Ornn', 'Renekton'],
        Cuzz: ['Sejuani', 'JarvanIV', 'Zac', 'Olaf', 'Khazix'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Jayce', 'Gangplank', 'Camille', 'Ornn', 'Chogath', 'Fiora', 'Gnar'],
        Jungle: ['Olaf', 'Trundle', 'Skarner', 'Sejuani', 'Khazix', 'Gragas'],
        Mid: ['Taliyah', 'Azir', 'Ryze', 'Galio', 'Zoe', 'Swain', 'Sion'],
        ADC: ['Kaisa', 'Ezreal', 'Varus', 'Ashe', 'Xayah', 'Caitlyn'],
        Support: ['TahmKench', 'Braum', 'Morgana', 'Rakan', 'Alistar', 'Janna'],
      },
      bench: {
        Rascal: ['Ornn', 'Camille', 'Gnar', 'Renekton'],
        Cuzz: ['Sejuani', 'Trundle', 'Olaf', 'Gragas', 'Zac'],
      },
    },
    S8_MSI: {
      players: {
        Top: ['Jayce', 'Camille', 'Gangplank', 'Fiora', 'Ornn', 'Chogath', 'Gnar'],
        Jungle: ['Graves', 'Trundle', 'Olaf', 'Skarner', 'Sejuani', 'Khazix'],
        Mid: ['Taliyah', 'Zoe', 'Irelia', 'Sion', 'Galio', 'Ryze', 'Leblanc'],
        ADC: ['Ezreal', 'Kaisa', 'KogMaw', 'Xayah', 'Varus', 'Ashe'],
        Support: ['TahmKench', 'Rakan', 'Morgana', 'Braum', 'Janna', 'Alistar'],
      },
      bench: {
        Rascal: ['Ornn', 'Camille', 'Gnar', 'Sion'],
        Cuzz: ['Trundle', 'Graves', 'Olaf', 'Sejuani', 'Zac'],
      },
    },
    S8_SUMMER_REG: {
      players: {
        Top: ['Jayce', 'Aatrox', 'Camille', 'Gangplank', 'Ornn', 'Jax', 'Fiora'],
        Jungle: ['Trundle', 'Graves', 'Taliyah', 'Kindred', 'Camille', 'Sejuani'],
        Mid: ['Zoe', 'Irelia', 'Taliyah', 'Galio', 'Yasuo', 'Leblanc', 'Ryze'],
        ADC: ['Ezreal', 'Kaisa', 'Varus', 'Ashe', 'Xayah', 'Lucian'],
        Support: ['TahmKench', 'Rakan', 'Morgana', 'Alistar', 'Shen', 'Pyke'],
      },
      bench: {
        Rascal: ['Aatrox', 'Camille', 'Ornn', 'Gnar'],
        Cuzz: ['Trundle', 'Gragas', 'Kindred', 'Sejuani', 'Camille'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Jayce', 'Aatrox', 'Camille', 'Urgot', 'Gangplank', 'Ornn', 'Chogath'],
        Jungle: ['Gragas', 'Olaf', 'Trundle', 'Kindred', 'Camille', 'Sejuani'],
        Mid: ['Zoe', 'Irelia', 'Akali', 'Ryze', 'Galio', 'Leblanc', 'Syndra'],
        ADC: ['Kaisa', 'Ezreal', 'Varus', 'Ashe', 'Xayah', 'Jhin'],
        Support: ['TahmKench', 'Alistar', 'Braum', 'Rakan', 'Morgana', 'Shen'],
      },
      bench: {
        Rascal: ['Aatrox', 'Urgot', 'Ornn', 'Camille'],
        Cuzz: ['Gragas', 'Sejuani', 'Trundle', 'Olaf', 'Kindred'],
      },
    },
  },

  S8_GEN: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Gangplank', 'Aatrox', 'Camille', 'Gnar', 'Ornn', 'Kennen'],
        Jungle: ['Sejuani', 'Trundle', 'Gragas', 'Kindred', 'Nocturne'],
        Mid: ['Lissandra', 'Malzahar', 'Zoe', 'Galio', 'Taliyah'],
        ADC: ['Varus', 'Kaisa', 'Xayah', 'Ezreal', 'Lucian', 'Ashe'],
        Support: ['Rakan', 'TahmKench', 'Alistar', 'Braum', 'Shen', 'Morgana'],
      },
      bench: {
        Mong: ['Gnar', 'Gangplank', 'Ornn'],
        Haru: ['Camille', 'Taliyah', 'Kindred', 'Gragas', 'Nocturne'],
        Fly: ['AurelionSol', 'Zoe', 'Galio', 'Taliyah', 'Orianna'],
        Life: ['Rakan', 'Alistar', 'TahmKench'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Aatrox', 'Gangplank', 'Camille', 'Urgot', 'Ornn', 'Gnar'],
        Jungle: ['Sejuani', 'Trundle', 'Gragas', 'Kindred', 'Olaf'],
        Mid: ['Lissandra', 'Malzahar', 'Zoe', 'Galio', 'Ryze'],
        ADC: ['Xayah', 'Kaisa', 'Varus', 'Sivir', 'Ashe', 'Ezreal'],
        Support: ['Rakan', 'TahmKench', 'Braum', 'Alistar', 'Shen', 'Leona'],
      },
      bench: {
        Mong: ['Ornn', 'Gnar', 'Camille'],
        Haru: ['Camille', 'Kindred', 'Gragas', 'XinZhao', 'Taliyah'],
        Fly: ['AurelionSol', 'Zoe', 'Galio', 'Ryze', 'Lissandra'],
        Life: ['Alistar', 'Rakan', 'Braum'],
      },
    },
    S8_WORLDS: {
      players: {
        Top: ['Aatrox', 'Urgot', 'Ornn', 'Sion', 'Gangplank', 'Camille'],
        Jungle: ['Sejuani', 'Gragas', 'Trundle', 'Kindred', 'Nocturne'],
        Mid: ['Lissandra', 'Malzahar', 'Galio', 'Zoe', 'Syndra'],
        ADC: ['Xayah', 'Kaisa', 'Varus', 'Sivir', 'Lucian', 'Tristana'],
        Support: ['Rakan', 'TahmKench', 'Braum', 'Alistar', 'Thresh', 'Leona'],
      },
      bench: {
        Mong: ['Ornn', 'Aatrox', 'Gnar'],
        Haru: ['Camille', 'Taliyah', 'XinZhao', 'Gragas', 'LeeSin'],
        Fly: ['AurelionSol', 'Galio', 'Lissandra', 'Zoe', 'Ryze'],
        Life: ['Alistar', 'Rakan', 'TahmKench'],
      },
    },
  },

  S8_GRF: {
    S8_SUMMER_REG: {
      players: {
        Top: ['Ornn', 'Aatrox', 'Gnar', 'Gangplank', 'Chogath'],
        Jungle: ['Taliyah', 'Trundle', 'Camille', 'Nocturne', 'Kindred', 'Sejuani', 'Gragas'],
        Mid: ['Zoe', 'Irelia', 'Galio', 'Swain', 'Taliyah', 'Ahri'],
        ADC: ['Vladimir', 'Swain', 'Yasuo', 'Kaisa', 'Xayah', 'Lucian'],
        Support: ['Shen', 'Rakan', 'Pyke', 'Alistar', 'Singed', 'TahmKench'],
      },
      bench: {
        Rather: ['Orianna', 'Galio', 'Taliyah', 'Swain'],
      },
    },
    S8_SUMMER_PO: {
      players: {
        Top: ['Urgot', 'Ornn', 'Aatrox', 'Sion', 'Chogath'],
        Jungle: ['Trundle', 'Sejuani', 'Gragas', 'Kindred', 'Camille', 'Nocturne', 'Taliyah'],
        Mid: ['Irelia', 'Akali', 'Zoe', 'Galio', 'Swain', 'Ahri'],
        ADC: ['Kaisa', 'Xayah', 'Vladimir', 'Swain', 'Yasuo', 'Varus'],
        Support: ['Shen', 'Rakan', 'Alistar', 'TahmKench', 'Pyke', 'Singed'],
      },
      bench: {
        Rather: ['Orianna', 'Galio', 'Ryze', 'Swain'],
      },
    },
  },

  S8_KSV: {
    S8_SPRING_REG: {
      players: {
        Top: ['Gnar', 'Gangplank', 'Camille', 'Ornn', 'Sion'],
        Jungle: ['Sejuani', 'JarvanIV', 'Khazix', 'Zac', 'Skarner'],
        Mid: ['Malzahar', 'Taliyah', 'Azir', 'Ryze', 'Galio'],
        ADC: ['Varus', 'Xayah', 'Ezreal', 'Kalista', 'Ashe'],
        Support: ['TahmKench', 'Braum', 'Alistar', 'Rakan', 'Taric'],
      },
      bench: {
        Haru: ['Khazix', 'Sejuani', 'LeeSin', 'Zac', 'Elise'],
      },
    },
    S8_SPRING_PO: {
      players: {
        Top: ['Gnar', 'Ornn', 'Gangplank', 'Camille', 'Swain'],
        Jungle: ['Sejuani', 'Trundle', 'Skarner', 'Gragas', 'Khazix'],
        Mid: ['Malzahar', 'Swain', 'Taliyah', 'Azir', 'Galio'],
        ADC: ['Varus', 'Xayah', 'Kaisa', 'Ezreal', 'Caitlyn'],
        Support: ['TahmKench', 'Braum', 'Rakan', 'Alistar', 'Morgana'],
      },
      bench: {
        Haru: ['Khazix', 'Sejuani', 'Gragas', 'Camille', 'LeeSin'],
      },
    },
  },
});
