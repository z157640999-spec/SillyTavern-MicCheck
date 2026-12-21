/**
 * 召唤师技能 & 赛季天赋/符文静态数据表 (Loadout Static Data)
 * 从 engine/loadout_rules.js 拆分，零行为改变。
 */

export const SUMMONER_SPELLS = [
  {
    id: 'Flash',
    nameCn: '闪现',
    icon: '⚡',
    color: '#facc15',
    seasonNotes: {
      S6: 'S6 全位置核心位移技能（300 秒冷却），开团、躲关键控制与保命标配。',
      S7: 'S7 全位置核心位移技能（300 秒冷却），开团与生存标配。',
      S8: 'S8 全位置核心位移技能（可搭配启迪系星界洞悉缩短冷却）。',
      S9: 'S9 全位置核心位移技能（300 秒冷却），赛场十人几乎必带。',
    },
  },
  {
    id: 'Teleport',
    nameCn: '传送',
    icon: '🌀',
    color: '#a855f7',
    seasonNotes: {
      S6: 'S6 上中核心支援技能（6.13 版本改版：引导时间由 3.5 秒延长至 4.5 秒，落地方向固定面向敌方水晶，支持主动取消退还冷却）。',
      S7: 'S7 4.5 秒引导传送，上单与部分中单控边线与绕后开团标配。',
      S8: 'S8 8.11/8.14 多次延长冷却并取消落地退还冷却，更考验传送时机。',
      S9: 'S9 8.23 改版为 4 秒引导且不可主动取消，单带牵制与小龙团支援博弈关键变化。',
    },
  },
  {
    id: 'Smite',
    nameCn: '惩戒',
    icon: '🗡️',
    color: '#f97316',
    seasonNotes: {
      S6: 'S6 打野位必带核心技能（可惩戒野怪获取专属增益：锋喙鸟排眼真视、石甲虫普攻眩晕、魔沼蛙反伤毒甲）。',
      S7: 'S7 打野位必带核心技能（移除野怪惩戒特效，改为惩戒任意大型野怪回复生命值）。',
      S8: 'S8 打野位必带核心技能（配合河道蟹争夺与中路“打野刀养猪流”变阵）。',
      S9: 'S9 打野位必带核心技能（控先锋、元素龙与大龙终结标配）。',
    },
  },
  {
    id: 'Ignite',
    nameCn: '引燃',
    icon: '🔥',
    color: '#ef4444',
    seasonNotes: {
      S6: 'S6 单杀压制与重伤减疗技能（5 秒真实伤害并附带重伤，适合刺客中单与强开辅助）。',
      S7: 'S7 线上压制与重伤技能，克制香炉体系回血与单线爆发击杀。',
      S8: 'S8 8.6 版本伤害大幅加强，中单与辅助携带率显著攀升。',
      S9: 'S9 9.2 版本回调冷却与伤害，仍是强攻中辅对线滚雪球首选。',
    },
  },
  {
    id: 'Heal',
    nameCn: '治疗',
    icon: '💚',
    color: '#22c55e',
    seasonNotes: {
      S6: 'S6 下路 ADC 标配技能（为自身与一名友军回复生命并提供 1 秒 30% 爆发移速，对线换血与拉扯核心）。',
      S7: 'S7 7.14–7.18 香炉版本职业赛场常由软辅携带（搭配 ADC 带屏障保命），吃满风语者祝福与炽热香炉双重增益。',
      S8: 'S8 8.6 版本冷却延长至 270 秒，下路非射手体系有时会换为传送或净化。',
      S9: 'S9 下路 ADC 常规保命与双人路对拼标配技能。',
    },
  },
  {
    id: 'Exhaust',
    nameCn: '虚弱',
    icon: '⛓️',
    color: '#eab308',
    seasonNotes: {
      S6: 'S6 极强反制技能（2.5 秒内降低目标 30% 移速与 30% 攻速、削减 40% 输出伤害，并降低 10 点护甲与魔抗，辅助与部分中单高频携带）。',
      S7: 'S7 7.5 版本移除减攻速与减双抗效果，仅保留减速与 40% 减伤。',
      S8: 'S8 针对高爆发刺客与进场战士的功能型辅助选择。',
      S9: 'S9 针对单核爆发或强突进阵容的防御型辅助选项。',
    },
  },
  {
    id: 'Barrier',
    nameCn: '屏障',
    icon: '🛡️',
    color: '#fbbf24',
    seasonNotes: {
      S6: 'S6 短冷却自保护盾（180 秒 CD，2 秒高额护盾），适合无位移传统法师应对高爆发刺客。',
      S7: 'S7 7.14–7.18 香炉版本职业赛场标志性配对：ADC 带屏障（180 秒短 CD）保命防秒杀，配合软辅带治疗吃风语者与炽热香炉。',
      S8: 'S8 中路对线高爆发刺客时的稳健保命选择。',
      S9: 'S9 应对强斩杀中单与下路双爆发组合的自保选项。',
    },
  },
  {
    id: 'Cleanse',
    nameCn: '净化',
    icon: '✨',
    color: '#38bdf8',
    seasonNotes: {
      S6: 'S6 解除控制与引燃/虚弱负面效果的针对性技能（应对卡牌、丽桑卓、寒冰等强点控阵容，注意无法解除压制）。',
      S7: 'S7 应对猪妹、艾希、韦鲁斯等开团强控的 C 位关键解控技能。',
      S8: 'S8 对阵佐伊催眠气泡与强开体系时中下 C 位高频携带。',
      S9: 'S9 对阵泰坦、蕾欧娜、辛德拉等强控制链阵容的 C 位解控标配。',
    },
  },
  {
    id: 'Ghost',
    nameCn: '疾跑',
    icon: '💨',
    color: '#60a5fa',
    seasonNotes: {
      S6: 'S6 6.10 版本重磅增强（移速随等级成长至 28%~45%，冷却降至 180 秒），成为瑞兹、维克托、吸血鬼、奥拉夫等中上野赛场热门。',
      S7: 'S7 7.2 版本改为前 2 秒渐进加速，仍为奥拉夫、吸血鬼、卡西奥佩娅等团战拉扯利器。',
      S8: 'S8 持续移速拉扯技能，适合奥拉夫、诺手、吸血鬼等重装/法坦英雄。',
      S9: 'S9 无视单位碰撞的团战拉扯技能，适合奥拉夫、吸血鬼、瑞兹等持续追击英雄。',
    },
  },
];

export const SUMMONER_SPELLS_BY_ID = Object.fromEntries(
  SUMMONER_SPELLS.map((spell) => [spell.id, spell]),
);

export const S6_TREES = [
  {
    id: 'FEROCITY',
    nameCn: '凶猛',
    color: '#e1534a',
    accentBg: 'rgba(225, 83, 74, 0.16)',
    desc: '持续普攻输出、生命偷取与技能持续灼烧',
    keystones: [
      {
        id: 'warlords_bloodlust',
        nameCn: '战争领主的嗜血',
        shortDesc: 'S6 残血生命偷取：随已损失生命值最高获 20% 吸血，适合暴击 ADC 与对线抗压普攻战士。',
      },
      {
        id: 'fervor_of_battle',
        nameCn: '战争热诚',
        shortDesc: '叠层普攻附伤：普攻与技能叠加至多 8 层热诚，每次普攻附带高额额外物理伤害，攻速 ADC 与战士核心。',
      },
      {
        id: 'deathfire_touch',
        nameCn: '冥火之触',
        shortDesc: '技能持续灼烧：伤害型技能触发持续魔法灼烧（吃高额 AD/AP 加成），适合烬、兰博、玛尔扎哈等消耗英雄。',
      },
    ],
  },
  {
    id: 'CUNNING',
    nameCn: '诡诈',
    color: '#6366f1',
    accentBg: 'rgba(99, 102, 241, 0.16)',
    desc: '三环雷霆爆发、高速拉扯与护盾治疗增益',
    keystones: [
      {
        id: 'stormraiders_surge',
        nameCn: '风暴骑手的狂涌',
        shortDesc: '爆发加速拉扯：2.5 秒内打掉目标 30% 最大生命值，获 40% 移速与 75% 减速抗性（瑞兹/吸血鬼/蛇女招牌）。',
      },
      {
        id: 'thunderlords_decree',
        nameCn: '雷霆领主的法令',
        shortDesc: '三环落雷爆发：第 3 次普攻或技能命中召唤范围落雷，S6 中单、刺客与节奏型英雄最通用基石。',
      },
      {
        id: 'windspeakers_blessing',
        nameCn: '风语者的祝福',
        shortDesc: '盾奶双抗增幅：治疗与护盾效果 +10%，并为受治疗/护盾队友提供额外护甲与魔抗，软辅核心基石。',
      },
    ],
  },
  {
    id: 'RESOLVE',
    nameCn: '坚决',
    color: '#10b981',
    accentBg: 'rgba(16, 185, 129, 0.16)',
    desc: '前排坦克换血、野区发育生命值与队友减伤分担',
    keystones: [
      {
        id: 'grasp_of_the_undying',
        nameCn: '不灭之握',
        shortDesc: '对线偷血换血：进入战斗每 4 秒强化普攻，造成自身 3% 最大生命魔法伤害并回血，S6 上单坦克标配。',
      },
      {
        id: 'strength_of_the_ages',
        nameCn: '时光之力',
        shortDesc: 'S6 专属打野神天赋（S7 已移除）：击杀大型野怪或炮车永久叠生命，叠满 +300 最大生命并获回复。',
      },
      {
        id: 'bond_of_stone',
        nameCn: '顽石契约',
        shortDesc: '硬辅减伤分担：获得 4% 固定伤害减免，并替附近友方英雄分担 6% 所受伤害，牛头/布隆/塔姆核心。',
      },
    ],
  },
];

export const S6_RUNE_PAGES = [
  {
    id: 'ad_as_standard',
    nameCn: '攻速攻击标准页',
    shortTag: 'ADC / 普攻战士',
    summary: '攻击力印记 + 护甲符印 + 魔抗雕纹 + 攻速精华',
    details: {
      marks: '高级攻击力印记 ×9 (+8.5 AD)',
      seals: '高级固定护甲符印 ×9 (+9 护甲)',
      glyphs: '高级固定魔抗雕纹 ×9 (+12 魔抗)',
      quints: '高级攻速精华 ×3 (+13.5% 攻速)',
    },
  },
  {
    id: 'ad_pen_bruiser',
    nameCn: '双穿/物穿战士页',
    shortTag: '物穿刺客 / 技能战士',
    summary: '护甲穿透印记 + 护甲/成长生命符印 + 魔抗/成长冷却雕纹 + 攻击力精华',
    details: {
      marks: '高级护甲穿透印记 ×9 (+11.5 物穿)',
      seals: '高级固定护甲/成长生命符印 ×9',
      glyphs: '高级固定魔抗×3 + 成长冷却×6 (-10% CDR)',
      quints: '高级固定攻击力精华 ×3 (+6.8 AD)',
    },
  },
  {
    id: 'ap_mpen_cdr',
    nameCn: '法穿冷却中单页',
    shortTag: '常规法师 / 爆发中单',
    summary: '法术穿透印记 + 成长生命符印 + 成长冷却/魔抗雕纹 + 法强精华',
    details: {
      marks: '高级法术穿透印记 ×9 (+7.8 法穿)',
      seals: '高级成长生命值符印 ×9 (18级 +216 HP)',
      glyphs: '高级成长冷却×6 (-10% CDR) + 固定魔抗×3',
      quints: '高级固定法强精华 ×3 (+14.9 AP)',
    },
  },
  {
    id: 'ap_ms_roam',
    nameCn: '移速支援法师页',
    shortTag: '瑞兹 / 卡牌 / 吸血鬼',
    summary: '法术穿透印记 + 成长生命符印 + 成长冷却雕纹 + 移速精华',
    details: {
      marks: '高级法术穿透印记 ×9 (+7.8 法穿)',
      seals: '高级成长生命值符印 ×9 (18级 +216 HP)',
      glyphs: '高级成长冷却雕纹 ×9 (18级 -15% CDR)',
      quints: '高级移动速度精华 ×3 (+4.5% 移速)',
    },
  },
  {
    id: 'jg_as_armor',
    nameCn: '打野刷野攻速页',
    shortTag: '物理节奏打野',
    summary: '攻速印记 + 护甲符印 + 成长冷却/魔抗雕纹 + 攻速/攻击力精华',
    details: {
      marks: '高级攻击速度印记 ×9 (+15% 攻速)',
      seals: '高级固定护甲符印 ×9 (+9 护甲)',
      glyphs: '高级成长冷却×6 (-10% CDR) + 固定魔抗×3',
      quints: '高级攻击力/攻速精华 ×3',
    },
  },
  {
    id: 'jg_ap_clear',
    nameCn: '法系打野页',
    shortTag: '蜘蛛 / 豹女 / 酒桶',
    summary: '攻速印记 + 护甲符印 + 法强/冷却雕纹 + 法强精华',
    details: {
      marks: '高级攻击速度印记 ×9 (+15% 攻速)',
      seals: '高级固定护甲符印 ×9 (+9 护甲)',
      glyphs: '高级固定法强/成长冷却雕纹 ×9',
      quints: '高级固定法强精华 ×3 (+14.9 AP)',
    },
  },
  {
    id: 'tank_armor_hp',
    nameCn: '前排双抗坦度页',
    shortTag: '坦克上单 / 前排开团',
    summary: '攻击力/法穿印记 + 成长生命/护甲符印 + 魔抗雕纹 + 护甲精华',
    details: {
      marks: '高级攻速/法术穿透印记 ×9',
      seals: '高级成长生命/固定护甲符印 ×9',
      glyphs: '高级固定/成长魔抗雕纹 ×9',
      quints: '高级固定护甲精华 ×3 (+12.8 护甲)',
    },
  },
  {
    id: 'sup_utility_gp',
    nameCn: '辅助对线坦度/法强页',
    shortTag: '硬辅开团 / 软辅消耗',
    summary: '护甲/法穿印记 + 生命值符印 + 魔抗/回蓝雕纹 + 护甲/法强精华',
    details: {
      marks: '高级固定护甲/法穿印记 ×9',
      seals: '高级固定生命值符印 ×9 (+72 HP)',
      glyphs: '高级固定魔抗/法力回复雕纹 ×9',
      quints: '高级固定护甲/法强精华 ×3',
    },
  },
];

export const S7_PRO_RUNE_PAGES = [
  {
    id: 's7_sup_ardent_gp10',
    nameCn: 'S7 香炉极限跳钱页',
    shortTag: '风女 / 璐璐 / 软辅速出香炉',
    summary: '护甲/法穿印记 + 护甲/成长生命符印 + 魔抗/法强雕纹 + 跳钱精华 ×3',
    details: {
      marks: '高级固定护甲/法穿印记 ×9',
      seals: '高级固定护甲/成长生命符印 ×9',
      glyphs: '高级固定魔抗/法强雕纹 ×9',
      quints: '高级跳钱（贪婪）精华 ×3 (+3 金币/10秒，速出炽热香炉)',
    },
  },
  {
    id: 's7_adc_warlord_as',
    nameCn: 'S7 充能嗜血攻速暴击页',
    shortTag: '充能嗜血 ADC / 圣物之盾双人路',
    summary: '攻击力印记 + 护甲符印 + 魔抗/攻速雕纹 + 攻速精华',
    details: {
      marks: '高级攻击力印记 ×9 (+8.5 AD)',
      seals: '高级固定护甲符印 ×9 (+9 护甲)',
      glyphs: '高级固定魔抗×5 + 高级攻速雕纹×4',
      quints: '高级攻速精华 ×3 (+13.5% 攻速，适配充能嗜血与圣物之盾发育)',
    },
  },
  {
    id: 's7_tank_colossus',
    nameCn: 'S7 巨像开团坦度页',
    shortTag: '猪妹 / 大树 / 酒桶 / 皇子',
    summary: '攻速/法穿印记 + 成长生命符印 + 成长魔抗/冷却雕纹 + 护甲/移速精华',
    details: {
      marks: '高级攻击速度/法术穿透印记 ×9',
      seals: '高级成长生命值符印 ×9 (18级 +216 HP，放大巨像护盾)',
      glyphs: '高级成长魔抗/成长冷却雕纹 ×9',
      quints: '高级固定护甲/移动速度精华 ×3',
    },
  },
];

export const S7_RUNE_PAGES = [...S7_PRO_RUNE_PAGES, ...S6_RUNE_PAGES];

export const S8_PATH_BONUSES = {
  PRECISION: {
    DOMINATION: '攻击速度 + 适应之力（S8 拆分属性：+9% 攻击速度 + 5.4 AD / 9 AP）',
    SORCERY: '攻击速度 + 适应之力（S8 拆分属性：+9% 攻击速度 + 6 AD / 10 AP）',
    RESOLVE: '攻击速度 + 额外生命值（S8 拆分属性：+9% 攻击速度 + 15~135 生命值）',
    INSPIRATION: '高额攻击速度加成（+18% 攻击速度）',
  },
  DOMINATION: {
    PRECISION: '适应之力 + 攻击速度（S8 拆分属性：+5.4 AD / 9 AP + 9% 攻击速度）',
    SORCERY: '纯粹适应之力加成（+11 AD / 18 AP 适应之力）',
    RESOLVE: '适应之力 + 额外生命值（S8 拆分属性：+5.4 AD / 9 AP + 15~135 生命值）',
    INSPIRATION: '纯粹适应之力加成（+11 AD / 18 AP 适应之力）',
  },
  SORCERY: {
    PRECISION: '适应之力 + 攻击速度（S8 拆分属性：+6 AD / 10 AP + 9% 攻击速度）',
    DOMINATION: '纯粹适应之力加成（+12 AD / 20 AP 适应之力）',
    RESOLVE: '适应之力 + 额外生命值（S8 拆分属性：+6 AD / 10 AP + 15~135 生命值）',
    INSPIRATION: '适应之力 + 20% 药水与合剂时长（+12 AD / 20 AP + 20% 药水时长）',
  },
  RESOLVE: {
    PRECISION: '额外生命值 + 攻击速度（S8 拆分属性：+15~135 生命值 + 9% 攻击速度）',
    DOMINATION: '额外生命值 + 适应之力（S8 拆分属性：+15~135 生命值 + 5.4 AD / 9 AP）',
    SORCERY: '额外生命值 + 适应之力（S8 拆分属性：+15~135 生命值 + 6 AD / 10 AP）',
    INSPIRATION: '额外生命值 + 20% 药水与合剂时长（+65 生命值 + 20% 药水时长）',
  },
  INSPIRATION: {
    PRECISION: '攻击速度 + 20% 药水与合剂时长（+20% 攻击速度 + 20% 药水与合剂时长）',
    DOMINATION: '适应之力 + 20% 药水与合剂时长（+16 AD / 27 AP + 20% 药水与合剂时长）',
    SORCERY: '适应之力 + 20% 药水与合剂时长（+16 AD / 27 AP + 20% 药水与合剂时长）',
    RESOLVE: '额外生命值 + 20% 药水与合剂时长（+145 生命值 + 20% 药水与合剂时长）',
  },
};

/**
 * S9 独立三行属性碎片（8.23 季前赛起彻底解绑主副系树系属性）
 */
export const S9_STAT_SHARD_ROWS = [
  {
    id: 'offense',
    labelCn: '进攻',
    options: [
      { id: 'adaptive_off', nameCn: '+9 适应之力', shortCn: '+9适应之力' },
      { id: 'attack_speed', nameCn: '+10% 攻击速度', shortCn: '+10%攻速' },
      { id: 'scaling_cdr', nameCn: '+1–10% 成长冷却缩减', shortCn: '+1-10%成长冷却' },
    ],
  },
  {
    id: 'flex',
    labelCn: '灵活',
    options: [
      { id: 'adaptive_flex', nameCn: '+9 适应之力', shortCn: '+9适应之力' },
      { id: 'armor_flex', nameCn: '+6 护甲', shortCn: '+6护甲' },
      { id: 'mr_flex', nameCn: '+8 魔法抗性', shortCn: '+8魔抗' },
    ],
  },
  {
    id: 'defense',
    labelCn: '防御',
    options: [
      { id: 'scaling_hp', nameCn: '+15–90 成长生命值', shortCn: '+15-90成长生命' },
      { id: 'armor_def', nameCn: '+6 护甲', shortCn: '+6护甲' },
      { id: 'mr_def', nameCn: '+8 魔法抗性', shortCn: '+8魔抗' },
    ],
  },
];
