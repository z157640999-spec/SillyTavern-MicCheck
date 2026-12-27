/**
 * S7（2017）LCK B 组 7 支战队分赛段精修英雄池：
 * S7_AFS / S7_MVP / S7_JAG / S7_ROX / S7_BBQ / S7_KDM / S7_EEW
 *
 * 严格遵循：
 * - OVR → 英雄池上限：95+→7, 90–94→6, 85–89→5, 80–84→4, 75–79→3, 70–74→2, <70→1
 * - 赛段版本可用性：
 *   - 7.4 / 7.7（春季常规 / 季后赛）：无 Xayah/Rakan/Kayn/Ornn/Zoe
 *   - 7.8（MSI）：禁用 Xayah/Rakan，无 Kayn/Ornn/Zoe
 *   - 7.13（夏季常规）：无 Kayn/Ornn/Zoe
 *   - 7.16（夏季季后赛）：无 Ornn/Zoe
 *   - 7.18（世界赛）：禁用 Ornn，无 Zoe
 * - 保留各战队核心选手历史版本演进与绝活特色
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

export const STAGE_POOLS_S07_LCK_B = Object.freeze({
  S7_AFS: {
    S7_SPRING_REG: {
      players: {
        Top: ['Rumble', 'Renekton', 'Maokai', 'Fiora', 'Nautilus'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Rengar'],
        Mid: ['Taliyah', 'Viktor', 'Orianna', 'Syndra', 'Ryze'],
        ADC: ['Varus', 'Ashe', 'Jhin', 'Caitlyn'],
        Support: ['Karma', 'Zyra', 'Malzahar', 'Thresh'],
      },
      bench: {
        Mowgli: ['Elise', 'Graves', 'LeeSin', 'Khazix'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Rumble', 'Kennen', 'Renekton', 'Fiora', 'Kled'],
        Jungle: ['LeeSin', 'Graves', 'Ivern', 'Elise'],
        Mid: ['Taliyah', 'Orianna', 'Syndra', 'Ahri', 'Leblanc'],
        ADC: ['Ashe', 'Caitlyn', 'Varus', 'KogMaw'],
        Support: ['Lulu', 'Karma', 'Thresh', 'TahmKench'],
      },
      bench: {
        Mowgli: ['Elise', 'Graves', 'LeeSin', 'Gragas'],
      },
    },
    S7_MSI: {
      players: {
        Top: ['Rumble', 'Kennen', 'Fiora', 'Kled', 'Gragas'],
        Jungle: ['LeeSin', 'Ivern', 'Graves', 'Elise'],
        Mid: ['Taliyah', 'Orianna', 'Syndra', 'Viktor', 'Leblanc'],
        ADC: ['Ashe', 'Caitlyn', 'Varus', 'Twitch'],
        Support: ['Lulu', 'Karma', 'Thresh', 'TahmKench'],
      },
      bench: {
        Mowgli: ['Elise', 'Graves', 'LeeSin', 'Gragas'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['Rumble', 'Renekton', 'Gnar', 'Kennen', 'JarvanIV'],
        Jungle: ['Gragas', 'LeeSin', 'RekSai', 'Sejuani'],
        Mid: ['Taliyah', 'Galio', 'Kassadin', 'Corki', 'Orianna'],
        ADC: ['Caitlyn', 'Varus', 'Xayah', 'Ashe'],
        Support: ['Rakan', 'Thresh', 'Alistar', 'Braum'],
      },
      bench: {
        Mowgli: ['Gragas', 'Sejuani', 'Elise', 'Zac'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Rumble', 'Maokai', 'Renekton', 'JarvanIV'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'RekSai'],
        Mid: ['Galio', 'Taliyah', 'Orianna', 'Corki', 'Kassadin'],
        ADC: ['Tristana', 'Xayah', 'KogMaw', 'Kalista'],
        Support: ['Rakan', 'Alistar', 'Lulu', 'Janna'],
      },
      bench: {
        Mowgli: ['Gragas', 'Sejuani', 'Zac', 'JarvanIV'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Rumble', 'Maokai', 'Kennen', 'JarvanIV'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'RekSai'],
        Mid: ['Galio', 'Taliyah', 'Orianna', 'Corki', 'Ryze'],
        ADC: ['Tristana', 'Xayah', 'Varus', 'KogMaw'],
        Support: ['Rakan', 'Lulu', 'Janna', 'Alistar'],
      },
      bench: {
        Mowgli: ['Gragas', 'Sejuani', 'JarvanIV', 'Elise'],
      },
    },
  },

  S7_MVP: {
    S7_SPRING_REG: {
      players: {
        Top: ['Sion', 'Maokai', 'Shen', 'Nautilus'],
        Jungle: ['Rengar', 'Khazix', 'LeeSin', 'Graves'],
        Mid: ['Orianna', 'Syndra', 'Ryze', 'Cassiopeia'],
        ADC: ['Ashe', 'Varus', 'Jhin', 'Ezreal'],
        Support: ['Sion', 'Brand', 'Malzahar', 'Zyra'],
      },
      bench: {},
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Sion', 'Shen', 'Gragas', 'Nautilus'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Khazix'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Ahri'],
        ADC: ['Ashe', 'Varus', 'Ezreal', 'Caitlyn'],
        Support: ['Sion', 'Brand', 'Lulu', 'Karma'],
      },
      bench: {},
    },
    S7_MSI: {
      players: {
        Top: ['Sion', 'Shen', 'Gragas', 'Galio'],
        Jungle: ['LeeSin', 'Elise', 'Graves', 'Khazix'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Ahri'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'Ezreal'],
        Support: ['Sion', 'Brand', 'Lulu', 'Thresh'],
      },
      bench: {},
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['Sion', 'Gnar', 'Shen', 'JarvanIV'],
        Jungle: ['Gragas', 'Sejuani', 'LeeSin', 'Zac'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Corki'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'Xayah'],
        Support: ['Blitzcrank', 'Sion', 'Thresh', 'Rakan'],
      },
      bench: {},
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Sion', 'Chogath', 'Maokai', 'Gnar'],
        Jungle: ['Sejuani', 'Gragas', 'Zac', 'JarvanIV'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Galio'],
        ADC: ['Tristana', 'Varus', 'KogMaw', 'Xayah'],
        Support: ['Blitzcrank', 'Rakan', 'Lulu', 'Janna'],
      },
      bench: {},
    },
    S7_WORLDS: {
      players: {
        Top: ['Sion', 'Chogath', 'Maokai', 'Shen'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'LeeSin'],
        Mid: ['Orianna', 'Syndra', 'Galio', 'Ryze'],
        ADC: ['Tristana', 'Varus', 'Xayah', 'KogMaw'],
        Support: ['Blitzcrank', 'Rakan', 'Janna', 'Lulu'],
      },
      bench: {},
    },
  },

  S7_JAG: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Nautilus', 'Rumble'],
        Jungle: ['LeeSin', 'Khazix', 'Graves', 'Elise'],
        Mid: ['Orianna', 'Ryze', 'Syndra', 'Cassiopeia'],
        ADC: ['Varus', 'Caitlyn', 'Sivir', 'KogMaw', 'Ashe'],
        Support: ['Karma', 'Zyra', 'Malzahar', 'Thresh'],
      },
      bench: {
        SoHwan: ['Camille', 'Renekton', 'Fiora'],
        Raise: ['LeeSin', 'Elise', 'Graves'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Gragas', 'Kennen', 'Rumble'],
        Jungle: ['LeeSin', 'Elise', 'Graves', 'Khazix'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Leblanc'],
        ADC: ['Caitlyn', 'Varus', 'KogMaw', 'Ashe', 'Tristana'],
        Support: ['Lulu', 'Karma', 'Thresh', 'TahmKench'],
      },
      bench: {
        SoHwan: ['Camille', 'Renekton', 'Fiora'],
        Raise: ['LeeSin', 'Elise', 'Gragas'],
      },
    },
    S7_MSI: {
      players: {
        Top: ['Shen', 'Gragas', 'Galio', 'Rumble'],
        Jungle: ['LeeSin', 'Elise', 'Graves', 'Olaf'],
        Mid: ['Orianna', 'Syndra', 'Viktor', 'Taliyah'],
        ADC: ['Caitlyn', 'Varus', 'KogMaw', 'Ashe', 'Twitch'],
        Support: ['Lulu', 'Karma', 'Thresh', 'TahmKench'],
      },
      bench: {
        SoHwan: ['Fiora', 'Camille', 'Kled'],
        Raise: ['LeeSin', 'Elise', 'Gragas'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Gragas', 'Shen', 'JarvanIV'],
        Jungle: ['LeeSin', 'Gragas', 'Sejuani', 'RekSai'],
        Mid: ['Orianna', 'Taliyah', 'Syndra', 'Corki'],
        ADC: ['Caitlyn', 'Xayah', 'Tristana', 'Varus', 'KogMaw'],
        Support: ['Thresh', 'Rakan', 'Braum', 'TahmKench'],
      },
      bench: {
        SoHwan: ['Renekton', 'Gnar', 'Fiora'],
        Raise: ['Gragas', 'Sejuani', 'LeeSin'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Maokai', 'Chogath', 'Shen'],
        Jungle: ['Sejuani', 'Gragas', 'Zac', 'JarvanIV'],
        Mid: ['Orianna', 'Syndra', 'Corki', 'Galio'],
        ADC: ['Tristana', 'Xayah', 'KogMaw', 'Sivir', 'Varus'],
        Support: ['Rakan', 'Lulu', 'Janna', 'Thresh'],
      },
      bench: {
        SoHwan: ['Gnar', 'Renekton', 'JarvanIV'],
        Raise: ['Gragas', 'Sejuani', 'JarvanIV'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Maokai', 'Chogath', 'Shen', 'Gnar'],
        Jungle: ['Sejuani', 'JarvanIV', 'Gragas', 'RekSai'],
        Mid: ['Orianna', 'Galio', 'Ryze', 'Corki'],
        ADC: ['Tristana', 'Xayah', 'KogMaw', 'Varus', 'Sivir'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Taric'],
      },
      bench: {
        SoHwan: ['Gnar', 'JarvanIV', 'Jayce'],
        Raise: ['Gragas', 'Sejuani', 'JarvanIV'],
      },
    },
  },

  S7_ROX: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Nautilus', 'Camille'],
        Jungle: ['LeeSin', 'Khazix', 'Graves', 'Elise'],
        Mid: ['Leblanc', 'Syndra', 'Zed', 'Taliyah'],
        ADC: ['Varus', 'Ashe', 'Jhin', 'Ezreal'],
        Support: ['Bard', 'Thresh', 'Karma', 'Zyra'],
      },
      bench: {
        Shy: ['Shen', 'Maokai', 'Nautilus', 'Rumble'],
        Mightybear: ['Graves', 'Khazix', 'LeeSin'],
        Lava: ['Orianna', 'Syndra', 'Corki', 'Cassiopeia'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Kennen', 'Gragas', 'Nautilus'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Rengar'],
        Mid: ['Leblanc', 'Ahri', 'Syndra', 'Fizz'],
        ADC: ['Ashe', 'Varus', 'Lucian', 'Caitlyn'],
        Support: ['Bard', 'Thresh', 'Lulu', 'Karma'],
      },
      bench: {
        Shy: ['Shen', 'Rumble', 'Gragas', 'Nautilus'],
        Mightybear: ['Graves', 'LeeSin', 'Elise'],
        Lava: ['Orianna', 'Taliyah', 'Syndra', 'Karma'],
      },
    },
    S7_MSI: {
      players: {
        Top: ['Shen', 'Gragas', 'Galio', 'Kennen'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Khazix'],
        Mid: ['Leblanc', 'Ahri', 'Syndra', 'Taliyah'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'Lucian'],
        Support: ['Bard', 'Thresh', 'Lulu', 'TahmKench'],
      },
      bench: {
        Shy: ['Shen', 'Rumble', 'Gragas', 'Galio'],
        Mightybear: ['LeeSin', 'Graves', 'Elise'],
        Lava: ['Orianna', 'Taliyah', 'Syndra', 'Cassiopeia'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Renekton', 'JarvanIV', 'Shen'],
        Jungle: ['Gragas', 'Sejuani', 'LeeSin', 'RekSai'],
        Mid: ['Taliyah', 'Leblanc', 'Syndra', 'Corki'],
        ADC: ['Varus', 'Caitlyn', 'Xayah', 'Ashe'],
        Support: ['Bard', 'Thresh', 'Rakan', 'Braum'],
      },
      bench: {
        Shy: ['Shen', 'Gnar', 'Rumble', 'Galio'],
        Mightybear: ['Gragas', 'Sejuani', 'LeeSin'],
        Lava: ['Orianna', 'Taliyah', 'Syndra', 'Corki'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Maokai', 'Chogath', 'JarvanIV'],
        Jungle: ['Sejuani', 'Gragas', 'Zac', 'JarvanIV'],
        Mid: ['Leblanc', 'Taliyah', 'Syndra', 'Kassadin'],
        ADC: ['Tristana', 'Kalista', 'Xayah', 'Varus'],
        Support: ['Bard', 'Thresh', 'Rakan', 'Janna'],
      },
      bench: {
        Shy: ['Shen', 'Maokai', 'Gnar', 'Chogath'],
        Mightybear: ['Gragas', 'Sejuani', 'LeeSin'],
        Lava: ['Orianna', 'Taliyah', 'Corki', 'Galio'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Maokai', 'Chogath', 'Shen'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'Khazix'],
        Mid: ['Leblanc', 'Taliyah', 'Syndra', 'Ryze'],
        ADC: ['Kalista', 'Tristana', 'Xayah', 'Varus'],
        Support: ['Bard', 'Thresh', 'Rakan', 'Janna'],
      },
      bench: {
        Shy: ['Shen', 'Maokai', 'Gnar', 'Chogath'],
        Mightybear: ['Sejuani', 'Gragas', 'JarvanIV'],
        Lava: ['Orianna', 'Galio', 'Corki', 'Ryze'],
      },
    },
  },

  S7_BBQ: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Nautilus', 'Rumble'],
        Jungle: ['Rengar', 'Khazix', 'LeeSin', 'Graves'],
        Mid: ['Orianna', 'Syndra', 'Ryze', 'Leblanc'],
        ADC: ['Ashe', 'Varus', 'Jhin', 'Caitlyn'],
        Support: ['Karma', 'Zyra', 'Malzahar', 'Lulu'],
      },
      bench: {
        Part: ['Maokai', 'Shen', 'Nautilus'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Gragas', 'Nautilus', 'Kennen'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Khazix'],
        Mid: ['Orianna', 'Taliyah', 'Syndra', 'Leblanc'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'Ezreal'],
        Support: ['Lulu', 'Karma', 'TahmKench', 'Zyra'],
      },
      bench: {
        Part: ['Shen', 'Nautilus', 'Gragas'],
      },
    },
    S7_MSI: {
      players: {
        Top: ['Shen', 'Gragas', 'Galio', 'Rumble'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Olaf'],
        Mid: ['Orianna', 'Taliyah', 'Syndra', 'Viktor'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'Twitch'],
        Support: ['Lulu', 'Karma', 'TahmKench', 'Braum'],
      },
      bench: {
        Part: ['Shen', 'Gragas', 'Nautilus'],
      },
    },
    S7_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Renekton', 'JarvanIV', 'Shen'],
        Jungle: ['Gragas', 'Sejuani', 'RekSai', 'Zac'],
        Mid: ['Orianna', 'Taliyah', 'Syndra', 'Corki'],
        ADC: ['Ashe', 'Varus', 'Caitlyn', 'Xayah'],
        Support: ['Lulu', 'Rakan', 'Thresh', 'Braum'],
      },
      bench: {
        Part: ['Gnar', 'Shen', 'Gragas'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Maokai', 'Chogath', 'JarvanIV'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'Zac'],
        Mid: ['Orianna', 'Taliyah', 'Galio', 'Corki'],
        ADC: ['Tristana', 'Varus', 'Xayah', 'Kalista'],
        Support: ['Janna', 'Lulu', 'Rakan', 'TahmKench'],
      },
      bench: {
        Part: ['Gnar', 'Maokai', 'Shen'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Gnar', 'Maokai', 'Chogath', 'Shen'],
        Jungle: ['Sejuani', 'Gragas', 'JarvanIV', 'RekSai'],
        Mid: ['Orianna', 'Galio', 'Ryze', 'Taliyah'],
        ADC: ['Tristana', 'Varus', 'Xayah', 'Kalista'],
        Support: ['Janna', 'Lulu', 'Rakan', 'Taric'],
      },
      bench: {
        Part: ['Maokai', 'Shen', 'Chogath'],
      },
    },
  },

  S7_KDM: {
    S7_SPRING_REG: {
      players: {
        Top: ['Maokai', 'Shen', 'Nautilus', 'Poppy'],
        Jungle: ['LeeSin', 'RekSai', 'Elise', 'Graves'],
        Mid: ['Orianna', 'Syndra', 'Ryze', 'Cassiopeia'],
        ADC: ['Varus', 'Ashe', 'Ezreal', 'Jhin'],
        Support: ['Karma', 'Zyra', 'Malzahar', 'Nami'],
      },
      bench: {
        Secret: ['Thresh', 'Braum', 'TahmKench'],
      },
    },
    S7_SPRING_PO: {
      players: {
        Top: ['Shen', 'Gragas', 'Nautilus', 'Kennen'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Gragas'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Ahri'],
        ADC: ['Varus', 'Ashe', 'Ezreal', 'Caitlyn'],
        Support: ['Karma', 'Lulu', 'Zyra', 'TahmKench'],
      },
      bench: {
        Secret: ['Thresh', 'TahmKench', 'Braum'],
      },
    },
    S7_MSI: {
      players: {
        Top: ['Shen', 'Gragas', 'Galio', 'Rumble'],
        Jungle: ['LeeSin', 'Graves', 'Elise', 'Olaf'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Leblanc'],
        ADC: ['Varus', 'Ashe', 'Caitlyn', 'Ezreal'],
        Support: ['Karma', 'Lulu', 'TahmKench', 'Nami'],
      },
      bench: {
        Secret: ['Thresh', 'TahmKench', 'Braum'],
      },
    },
  },

  S7_EEW: {
    S7_SUMMER_REG: {
      players: {
        Top: ['Gnar', 'Shen', 'Gragas'],
        Jungle: ['LeeSin', 'Elise', 'Gragas', 'Sejuani'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Corki'],
        ADC: ['Caitlyn', 'Xayah', 'Varus'],
        Support: ['Thresh', 'Rakan', 'Lulu'],
      },
      bench: {
        Kiin: ['Fiora', 'Jax', 'Renekton', 'Gnar'],
      },
    },
    S7_SUMMER_PO: {
      players: {
        Top: ['Gnar', 'Maokai', 'Chogath'],
        Jungle: ['Sejuani', 'Gragas', 'Zac', 'JarvanIV'],
        Mid: ['Orianna', 'Syndra', 'Taliyah', 'Galio'],
        ADC: ['Tristana', 'Xayah', 'Varus'],
        Support: ['Janna', 'Lulu', 'Rakan'],
      },
      bench: {
        Kiin: ['Gnar', 'Jax', 'Renekton', 'Shen'],
      },
    },
    S7_WORLDS: {
      players: {
        Top: ['Maokai', 'Chogath', 'Shen'],
        Jungle: ['Sejuani', 'JarvanIV', 'Gragas', 'LeeSin'],
        Mid: ['Orianna', 'Syndra', 'Galio', 'Corki'],
        ADC: ['Tristana', 'Xayah', 'Varus'],
        Support: ['Janna', 'Lulu', 'Rakan'],
      },
      bench: {
        Kiin: ['Gnar', 'Shen', 'Fiora', 'Renekton'],
      },
    },
  },
});

deepFreeze(STAGE_POOLS_S07_LCK_B);
