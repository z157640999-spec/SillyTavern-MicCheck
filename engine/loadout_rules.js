/**
 * 召唤师技能 & 赛季天赋/符文整备规则引擎 (Season-Dispatched Loadout Rules Engine)
 * 阶段一：通用赛季分发架构 + 完整 S6 赛季（18/12/0 旧版三系基石天赋 + 经典符文页配比）
 * 阶段二：完整 S7（2017）赛季（巨像的勇气 / 7.5 石裔契约 / 充能嗜血 / 7.14–7.18 香炉体系）
 * 阶段三：完整 S8（2018）赛季「符文重铸」五系主副符文系统（按补丁门控征服者/丛刃 + 树系绑定属性）
 * 阶段四：完整 S9（2019）赛季「符文重铸 + 独立三行属性碎片」（9.4 征服者重做、护盾猛击替代蛹化、黑暗收割重做、行窃预兆绝唱）
 */

import { getActiveRealmPatches } from './rift_patches.js';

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

const S6_TREES = [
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

const S6_RUNE_PAGES = [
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

const S7_PRO_RUNE_PAGES = [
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

const S7_RUNE_PAGES = [...S7_PRO_RUNE_PAGES, ...S6_RUNE_PAGES];

/**
 * 解析赛段补丁主/次版本号（如 "7.5" -> { major: 7, minor: 5 }）
 */
export function parsePatchVersion(stage) {
  const raw = String(stage?.patch || '').trim();
  const match = raw.match(/^(\d+)\.(\d+)/);
  if (match) {
    return { major: Number(match[1]), minor: Number(match[2]) };
  }
  const ordinal = Number(stage?.patch_ordinal);
  if (Number.isFinite(ordinal) && ordinal >= 100) {
    return { major: Math.floor(ordinal / 100), minor: ordinal % 100 };
  }
  return null;
}

function isPatchAtLeast(stage, targetMajor, targetMinor, defaultWhenUnknown = true) {
  const parsed = parsePatchVersion(stage);
  if (!parsed) return defaultWhenUnknown;
  if (parsed.major !== targetMajor) return parsed.major > targetMajor;
  return parsed.minor >= targetMinor;
}

function resolveRulesStage(stage) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(stage?.currentDate || '')) ? stage.currentDate : null;
  if (!date) return stage;
  const patch = getActiveRealmPatches(date, stage).TR?.patch;
  if (!patch) return stage;
  const parsed = parsePatchVersion({ patch });
  return {
    ...stage,
    patch,
    patch_ordinal: parsed ? parsed.major * 100 + parsed.minor : stage.patch_ordinal,
  };
}

function buildS7Trees(stage) {
  const isPost75 = isPatchAtLeast(stage, 7, 5, true);
  const isArdentPatch = isPatchAtLeast(stage, 7, 14, false);

  return [
    {
      id: 'FEROCITY',
      nameCn: '凶猛',
      color: '#e1534a',
      accentBg: 'rgba(225, 83, 74, 0.16)',
      desc: isPost75
        ? '充能嗜血拉扯、战争热诚叠攻击力（AD）与技能持续灼烧'
        : '残血嗜血续航、战争热诚叠攻击力（AD）与技能持续灼烧',
      keystones: [
        {
          id: 'warlords_bloodlust',
          nameCn: '战争领主的嗜血',
          shortDesc: isPost75
            ? 'S7 7.5 充能盈能版：移动与攻击叠至 100 层盈能，触发爆发移速与受暴击加成的回复，S7 射手与亚索核心。'
            : 'S7 7.5 前残血生命偷取版：随已损失生命值最高获 20% 生命偷取，适合暴击射手与对线抗压英雄。',
        },
        {
          id: 'fervor_of_battle',
          nameCn: '战争热诚',
          shortDesc: 'S7 叠层攻击力版：普攻与技能叠加至多 8 层热诚，提供高额攻击力（AD）而非附伤，暴击与技能收益显著增强。',
        },
        {
          id: 'deathfire_touch',
          nameCn: '冥火之触',
          shortDesc: '技能持续灼烧：伤害型技能触发持续魔法灼烧（高额 AD/AP 加成），S7 烬、兰博、玛尔扎哈等消耗英雄核心。',
        },
      ],
    },
    {
      id: 'CUNNING',
      nameCn: '诡诈',
      color: '#6366f1',
      accentBg: 'rgba(99, 102, 241, 0.16)',
      desc: isArdentPatch
        ? '香炉体系风语者核心、三环雷霆爆发与高速拉扯'
        : '三环雷霆爆发、高速拉扯与护盾治疗双抗增益',
      keystones: [
        {
          id: 'stormraiders_surge',
          nameCn: '风暴骑手的狂涌',
          shortDesc: '爆发加速拉扯：2.5 秒内打掉目标 30% 最大生命值，获 40% 移速与 75% 减速抗性（瑞兹/吸血鬼/蛇女招牌）。',
        },
        {
          id: 'thunderlords_decree',
          nameCn: '雷霆领主的法令',
          shortDesc: '三环落雷爆发：第 3 次普攻或技能命中召唤范围落雷，S7 中单刺客与爆发法师通用基石。',
        },
        {
          id: 'windspeakers_blessing',
          nameCn: '风语者的祝福',
          shortDesc: 'S7 香炉版本绝对核心：治疗与护盾效果 +10% 并为受保护队友附带双抗，7.14–7.18 搭配炽热香炉统治鸟巢总决赛。',
        },
      ],
    },
    {
      id: 'RESOLVE',
      nameCn: '坚决',
      color: '#10b981',
      accentBg: 'rgba(16, 185, 129, 0.16)',
      desc: isPost75
        ? '不灭对线换血、巨像硬控开团护盾与 7.5 石裔契约标记回血'
        : '不灭对线换血、巨像硬控开团护盾与顽石契约减伤分担',
      keystones: [
        {
          id: 'grasp_of_the_undying',
          nameCn: '不灭之握',
          shortDesc: '对线偷血换血：进入战斗每 4 秒强化普攻，造成自身 3% 最大生命魔法伤害并回血，S7 坦克上单对线常选。',
        },
        {
          id: 'courage_of_the_colossus',
          nameCn: '巨像的勇气',
          shortDesc: 'S7 取代时光之力：硬控命中敌方英雄获得基于最大生命值与周围敌人数加成的巨额护盾，坦克开团上单/打野/硬辅核心。',
        },
        isPost75
          ? {
              id: 'stoneborn_pact',
              nameCn: '石裔契约',
              shortDesc: 'S7 7.5 补丁重做：+5% 最大生命值，减速或硬控标记敌方英雄，友军普攻回血并可触发炽热香炉。',
            }
          : {
              id: 'bond_of_stone',
              nameCn: '顽石契约',
              shortDesc: 'S7 7.5 前硬辅减伤分担：获得 4% 固定伤害减免，并替附近友方英雄分担 6% 所受伤害（7.5 补丁演化为石裔契约）。',
            },
      ],
    },
  ];
}

function buildS7Schema(stage) {
  const trees = buildS7Trees(stage);
  return {
    season: 'S7',
    systemType: 'mastery_s7',
    systemLabel: 'S7 三系基石天赋（巨像/石裔/香炉版本）+ 经典符文页',
    splitLabel: '18 / 12 / 0',
    patch: stage?.patch || '',
    isPost75: isPatchAtLeast(stage, 7, 5, true),
    isArdentPatch: isPatchAtLeast(stage, 7, 14, false),
    isFallback: false,
    trees,
    secondaryTrees: trees.map((t) => ({
      id: t.id,
      nameCn: t.nameCn,
      color: t.color,
      label: `${t.nameCn} (12点)`,
    })),
    runePages: S7_RUNE_PAGES,
  };
}

function buildS6Trees(stage) {
  const isPost64 = isPatchAtLeast(stage, 6, 4, true);
  const isPost622 = isPatchAtLeast(stage, 6, 22, false);
  return S6_TREES.map((tree) => {
    if (tree.id === 'FEROCITY') {
      return {
        ...tree,
        desc: isPost622
          ? '残血嗜血续航、6.22 叠层攻击力热诚与技能持续灼烧'
          : isPost64
            ? '持续普攻输出、6.4 残血生命偷取与技能持续灼烧'
            : '持续普攻输出、暴击回血嗜血与技能持续灼烧',
        keystones: tree.keystones.map((keystone) => {
          if (keystone.id === 'warlords_bloodlust') {
            return {
              ...keystone,
              shortDesc: isPost64
                ? 'S6 6.4 重做残血生命偷取：随已损失生命值最高获 20% 吸血，适合暴击 ADC 与对线抗压普攻战士。'
                : 'S6 6.4 前暴击回血版：对敌方英雄暴击时回复伤害值生命并获得攻速加成，适合高暴击射手与亚索。',
            };
          }
          if (keystone.id === 'fervor_of_battle' && isPost622) {
            return {
              ...keystone,
              shortDesc: 'S6 6.22 叠层攻击力版：普攻与技能叠加至多 10 层热诚，提供高额攻击力（AD）而非附伤，暴击与技能收益显著增强。',
            };
          }
          return keystone;
        }),
      };
    }
    if (tree.id === 'RESOLVE' && isPost622) {
      return {
        ...tree,
        desc: '不灭对线换血、巨像硬控开团护盾与顽石契约减伤分担',
        keystones: tree.keystones.map((keystone) => (keystone.id === 'strength_of_the_ages'
          ? {
              id: 'courage_of_the_colossus',
              nameCn: '巨像的勇气',
              shortDesc: 'S6 6.22 取代时光之力：硬控命中敌方英雄获得基于最大生命值与周围敌人数加成的护盾，坦克打野/硬辅开团核心。',
            }
          : keystone)),
      };
    }
    return tree;
  });
}

function buildS6Schema(seasonOverride = 'S6', isFallback = false, stage = null) {
  const trees = buildS6Trees(stage);
  const isPost64 = isPatchAtLeast(stage, 6, 4, true);
  const isPost622 = trees.some((tree) => tree.keystones.some((keystone) => keystone.id === 'courage_of_the_colossus'));
  return {
    season: seasonOverride,
    systemType: 'mastery_s6',
    systemLabel: isFallback
      ? `${seasonOverride} 赛前整备（基础兼容模式 · 沿用三系基石结构）`
      : isPost622
        ? 'S6 6.22 期间三系基石（巨像/顽石版本）+ 经典符文页'
        : 'S6 旧版三系基石天赋 + 经典符文页',
    splitLabel: '18 / 12 / 0',
    patch: stage?.patch || '',
    isFallback,
    isPost64,
    isPost622,
    trees,
    secondaryTrees: trees.map((t) => ({
      id: t.id,
      nameCn: t.nameCn,
      color: t.color,
      label: `${t.nameCn} (12点)`,
    })),
    runePages: S6_RUNE_PAGES,
  };
}

/**
 * 从 stage 元数据中解析当前赛季（S6 / S7 / S8 / S9）
 */
export function resolveLoadoutSeason(stage) {
  const rawSeason = String(stage?.season || '').toUpperCase().trim();
  if (/^S[6-9]$/.test(rawSeason)) return rawSeason;
  const rawId = String(stage?.id || '').toUpperCase();
  const idMatch = rawId.match(/^(S[6-9])\b|^(S[6-9])_/);
  if (idMatch) return idMatch[1] || idMatch[2];
  const patch = String(stage?.patch || '').trim();
  if (patch.startsWith('6.')) return 'S6';
  if (patch.startsWith('7.')) return 'S7';
  if (patch.startsWith('8.')) return 'S8';
  if (patch.startsWith('9.')) return 'S9';
  const date = String(stage?.currentDate || '');
  if (date.startsWith('2016')) return 'S6';
  if (date.startsWith('2017')) return 'S7';
  if (date.startsWith('2018')) return 'S8';
  if (date.startsWith('2019')) return 'S9';
  return 'S6';
}

/**
 * 获取当前赛段/赛季对应的召唤师技能列表（附带当季版本说明 activeNote）
 */
export function getSummonerSpellsForStage(stage) {
  const season = resolveLoadoutSeason(resolveRulesStage(stage));
  return SUMMONER_SPELLS.map((spell) => ({
    ...spell,
    activeNote: spell.seasonNotes?.[season] || spell.seasonNotes?.S6 || '',
  }));
}

const S8_PATH_BONUSES = {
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
 * S8 树系绑定属性计算：根据主系 + 副系组合返回史实 S8 树系属性加成说明（尚未拆分三行属性碎片）
 */
export function resolveS8PathBonus(primaryTreeId, secondaryTreeId) {
  const primary = String(primaryTreeId || '').toUpperCase();
  const secondary = String(secondaryTreeId || '').toUpperCase();
  if (S8_PATH_BONUSES[primary]?.[secondary]) {
    return S8_PATH_BONUSES[primary][secondary];
  }
  const fallbackMap = S8_PATH_BONUSES[primary];
  if (fallbackMap) {
    const firstValid = Object.values(fallbackMap)[0];
    if (firstValid) return firstValid;
  }
  return '攻击速度 + 适应之力（S8 主副系绑定属性）';
}

function buildS8Trees(stage) {
  const isPost84 = isPatchAtLeast(stage, 8, 4, true);
  const isPost86 = isPatchAtLeast(stage, 8, 6, true);
  const isPost87 = isPatchAtLeast(stage, 8, 7, true);
  const isPost89 = isPatchAtLeast(stage, 8, 9, true);
  const isPost811 = isPatchAtLeast(stage, 8, 11, true);

  const precisionKeystones = [
    {
      id: 'press_the_attack',
      nameCn: '强攻',
      shortDesc: '连续 3 次普攻命中触发额外自适应伤害并使目标陷入易损（全源增伤），前中期对拼与压制首选。',
    },
    {
      id: 'lethal_tempo',
      nameCn: '致命节奏',
      shortDesc: '伤害敌方英雄 1.5 秒后获得巨额攻速爆发并可突破 2.5 攻速上限，后期站桩大核射手标配。',
    },
    {
      id: 'fleet_footwork',
      nameCn: '迅捷步法',
      shortDesc: '移动与普攻充能至 100 层，下次普攻提供生命回复与爆发移速，对线续航与拉扯核心。',
    },
  ];
  if (isPost86) {
    precisionKeystones.push({
      id: 'conqueror',
      nameCn: '征服者',
      shortDesc: 'S8 8.6 补丁上线：进入战斗 4 秒后下次普攻触发额外攻击力，并将 20% 伤害转化为真实伤害，重装/近战战士破坦神基石。',
    });
  }

  const dominationKeystones = [
    {
      id: 'electrocute',
      nameCn: '电刑',
      shortDesc: '3 秒内用 3 次独立攻击或技能命中敌方英雄召唤落雷造成高额爆发伤害，刺客与爆发中单首选。',
    },
    {
      id: 'predator',
      nameCn: '掠食者',
      shortDesc: '为鞋子附魔主动加速效果：引导后大幅提升移速并使下次攻击或技能附带额外自适应伤害，强开节奏打野利器。',
    },
    {
      id: 'dark_harvest',
      nameCn: '黑暗收割',
      shortDesc: 'S8 拾取灵魂叠加版：大型野怪、炮车与英雄阵亡掉落灵魂精华，拾取后永久强化下次普攻爆发伤害。',
    },
  ];
  if (isPost811) {
    dominationKeystones.push({
      id: 'hail_of_blades',
      nameCn: '丛刃',
      shortDesc: 'S8 8.11 补丁上线：对敌方英雄的前 3 次普攻获得极高攻速加成并可突破攻速上限，短换血爆发战士/射手可选。',
    });
  }

  const dominationRow3 = [
    { id: 'ravenous_hunter', nameCn: '贪欲猎手' },
    { id: 'ingenious_hunter', nameCn: '灵性猎手' },
    { id: 'relentless_hunter', nameCn: '无情猎手' },
  ];
  if (isPost811) {
    dominationRow3.push({ id: 'ultimate_hunter', nameCn: '终极猎手' });
  }

  return [
    {
      id: 'PRECISION',
      nameCn: '精密',
      color: '#eab308',
      accentBg: 'rgba(234, 179, 8, 0.16)',
      desc: isPost86
        ? '强化普攻、持续输出与 8.6 征服者 20% 真伤转化'
        : '强化普攻、攻速爆发与对线盈能续航',
      keystones: precisionKeystones,
      minorRows: [
        [
          { id: 'overheal', nameCn: '过量治疗' },
          { id: 'triumph', nameCn: '凯旋' },
          { id: 'presence_of_mind', nameCn: '气定神闲' },
        ],
        [
          { id: 'legend_alacrity', nameCn: '传说：欢欣' },
          { id: 'legend_tenacity', nameCn: '传说：韧性' },
          { id: 'legend_bloodline', nameCn: '传说：血统' },
        ],
        [
          { id: 'coup_de_grace', nameCn: '致命一击' },
          { id: 'cut_down', nameCn: '砍倒' },
          { id: 'last_stand', nameCn: '坚毅不倒' },
        ],
      ],
    },
    {
      id: 'DOMINATION',
      nameCn: '主宰',
      color: '#ef4444',
      accentBg: 'rgba(239, 68, 68, 0.16)',
      desc: isPost811
        ? '极致爆发猎杀、视野控制与 8.11 丛刃速攻'
        : '极致爆发猎杀、游走加速与视野压制',
      keystones: dominationKeystones,
      minorRows: [
        [
          { id: 'cheap_shot', nameCn: '恶意中伤' },
          { id: 'taste_of_blood', nameCn: '血之滋味' },
          { id: 'sudden_impact', nameCn: '猛然冲击' },
        ],
        [
          { id: 'zombie_ward', nameCn: '僵尸守卫' },
          { id: 'ghost_poro', nameCn: '幽灵魄罗' },
          { id: 'eyeball_collection', nameCn: '眼球收集器' },
        ],
        dominationRow3,
      ],
    },
    {
      id: 'SORCERY',
      nameCn: '巫术',
      color: '#8b5cf6',
      accentBg: 'rgba(139, 92, 246, 0.16)',
      desc: '技能强化、法力续航、团战移速与后期成长法强',
      keystones: [
        {
          id: 'summon_aery',
          nameCn: '召唤：艾黎',
          shortDesc: '普攻或技能派出艾黎造成额外伤害，或为友军提供护盾，高频消耗法师与软辅首选。',
        },
        {
          id: 'arcane_comet',
          nameCn: '奥术彗星',
          shortDesc: '技能命中敌方英雄召唤彗星砸向目标位置，配合减速/控制技能线上消耗极强。',
        },
        {
          id: 'phase_rush',
          nameCn: '相位猛冲',
          shortDesc: '3 秒内 3 次独立攻击或技能命中提供高额移速与 75% 减速抗性，瑞兹/吸血鬼/蛇女团战拉扯核心。',
        },
      ],
      minorRows: [
        [
          { id: 'nullifying_orb', nameCn: '无效化之法球' },
          { id: 'manaflow_band', nameCn: '法力流系带' },
          isPost811
            ? { id: 'nimbus_cloak', nameCn: '灵光披风' }
            : { id: 'the_ultimate_hat', nameCn: '终极技能帽' },
        ],
        [
          { id: 'transcendence', nameCn: '超然' },
          { id: 'celerity', nameCn: '迅捷' },
          { id: 'absolute_focus', nameCn: '绝对专注' },
        ],
        [
          { id: 'scorch', nameCn: '焦灼' },
          { id: 'waterwalking', nameCn: '水上行走' },
          { id: 'gathering_storm', nameCn: '风暴聚集' },
        ],
      ],
    },
    {
      id: 'RESOLVE',
      nameCn: '坚决',
      color: '#10b981',
      accentBg: 'rgba(16, 185, 129, 0.16)',
      desc: '双抗坦度、开团余震抗伤、对线镀层换血与护盾保护',
      keystones: [
        {
          id: 'grasp_of_the_undying',
          nameCn: '不灭之握',
          shortDesc: '战斗中每 4 秒强化普攻造成最大生命魔法伤害、回复自身生命并永久提升最大生命值。',
        },
        {
          id: 'aftershock',
          nameCn: '余震',
          shortDesc: '定身敌方英雄后瞬间获得巨额双抗加成，2.5 秒后引爆周围造成范围魔法伤害，坦克开团与硬辅核心。',
        },
        {
          id: 'guardian',
          nameCn: '守护者',
          shortDesc: '守护附近友军：双方任一受伤害时共同获得护盾与爆发移速，保护型辅助对抗强开首选。',
        },
      ],
      minorRows: isPost87
        ? [
            [
              { id: 'demolish', nameCn: '爆破' },
              { id: 'font_of_life', nameCn: '生命源泉' },
              { id: 'bone_plating', nameCn: '骸骨镀层' },
            ],
            [
              { id: 'conditioning', nameCn: '调节' },
              { id: 'second_wind', nameCn: '复苏之风' },
              { id: 'chrysalis', nameCn: '蛹化' },
            ],
            [
              { id: 'overgrowth', nameCn: '过度生长' },
              { id: 'revitalize', nameCn: '复苏' },
              { id: 'unflinching', nameCn: '坚定' },
            ],
          ]
        : isPost84
          ? [
              [
                { id: 'demolish', nameCn: '爆破' },
                { id: 'font_of_life', nameCn: '生命源泉' },
                { id: 'bone_plating', nameCn: '骸骨镀层' },
              ],
              [
                { id: 'iron_skin', nameCn: '钢铁皮肤' },
                { id: 'mirror_shell', nameCn: '镜之壳' },
                { id: 'conditioning', nameCn: '调节' },
              ],
              [
                { id: 'overgrowth', nameCn: '过度生长' },
                { id: 'revitalize', nameCn: '复苏' },
                { id: 'second_wind', nameCn: '复苏之风' },
                { id: 'unflinching', nameCn: '坚定' },
              ],
            ]
          : [
              [
                { id: 'unflinching', nameCn: '坚定' },
                { id: 'demolish', nameCn: '爆破' },
                { id: 'font_of_life', nameCn: '生命源泉' },
              ],
              [
                { id: 'iron_skin', nameCn: '钢铁皮肤' },
                { id: 'mirror_shell', nameCn: '镜之壳' },
                { id: 'conditioning', nameCn: '调节' },
              ],
              [
                { id: 'overgrowth', nameCn: '过度生长' },
                { id: 'revitalize', nameCn: '复苏' },
                { id: 'second_wind', nameCn: '复苏之风' },
              ],
            ],
    },
    {
      id: 'INSPIRATION',
      nameCn: '启迪',
      color: '#38bdf8',
      accentBg: 'rgba(56, 189, 248, 0.16)',
      desc: '改写规则、偷钱经济滚雪球、免费秒表/鞋子与秘籍换技能',
      keystones: [
        {
          id: 'glacial_augment',
          nameCn: '冰川增幅',
          shortDesc: '普攻减速敌方英雄，且主动减速装备可射出冰冻射线制造范围减速场，功能型法辅/中单奇招。',
        },
        {
          id: 'kleptomancy',
          nameCn: '行窃预兆',
          shortDesc: 'S8 标志性偷钱基石：施放技能后的下次普攻命中英雄获得额外金币并几率偷取消耗品，伊泽瑞尔/船长/上单维克托招牌。',
        },
        {
          id: 'unsealed_spellbook',
          nameCn: '启封的秘籍',
          shortDesc: isPost89
            ? 'S8 8.9 重做版（单次切换技能）：6 分钟起脱战可临时切换为另一召唤师技能使用一次，不缩减常规技能 CD，大局观控图神器。'
            : 'S8 8.1–8.8 降 CD 版：召唤师技能冷却缩减 25%（8.3 后 15%），并可在泉水消耗碎片永久更换召唤师技能。',
        },
      ],
      minorRows: [
        [
          { id: 'hextech_flashtraption', nameCn: '海克斯科技闪现罗网' },
          { id: 'magical_footwear', nameCn: '神奇之鞋' },
          { id: 'perfect_timing', nameCn: '完美时机' },
        ],
        [
          { id: 'futures_market', nameCn: '未来市场' },
          { id: 'minion_dematerializer', nameCn: '小兵去质器' },
          { id: 'biscuit_delivery', nameCn: '饼干配送' },
        ],
        [
          { id: 'cosmic_insight', nameCn: '星界洞悉' },
          { id: 'approach_velocity', nameCn: '行近速率' },
          isPost84
            ? { id: 'time_warp_tonic', nameCn: '时间扭曲补药' }
            : { id: 'celestial_body', nameCn: '星界躯体' },
        ],
      ],
    },
  ];
}

function buildS8Schema(stage) {
  const trees = buildS8Trees(stage);
  return {
    season: 'S8',
    systemType: 'runes_s8',
    systemLabel: String(stage?.patch || '').startsWith('7.')
      ? '7.22 季前赛符文重铸 · 五系主副符文（初始版）'
      : 'S8 符文重铸 · 五系主副符文（树系绑定属性）',
    splitLabel: '主系 1+3 / 副系 2',
    hasStatShards: false,
    patch: stage?.patch || '',
    isPost84: isPatchAtLeast(stage, 8, 4, true),
    isPost86: isPatchAtLeast(stage, 8, 6, true),
    isPost87: isPatchAtLeast(stage, 8, 7, true),
    isPost89: isPatchAtLeast(stage, 8, 9, true),
    isPost811: isPatchAtLeast(stage, 8, 11, true),
    isFallback: false,
    trees,
    secondaryTrees: trees.map((t) => ({
      id: t.id,
      nameCn: t.nameCn,
      color: t.color,
      label: t.nameCn,
    })),
    runePages: [],
  };
}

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

function buildS9Trees(stage) {
  const isPost94 = isPatchAtLeast(stage, 9, 4, true);
  const isPost99 = isPatchAtLeast(stage, 9, 9, false);
  const isPost923 = isPatchAtLeast(stage, 9, 23, false);

  return [
    {
      id: 'PRECISION',
      nameCn: '精密',
      color: '#eab308',
      accentBg: 'rgba(234, 179, 8, 0.16)',
      desc: isPost923
        ? '强化普攻、持续输出与 9.23 十层满层回血征服者（已无真实伤害）'
        : isPost94
          ? '强化普攻、持续输出与 9.4 重做 5 层叠满真伤回血征服者'
          : '强化普攻、持续输出与战斗 4 秒 20% 真伤转化征服者',
      keystones: [
        {
          id: 'press_the_attack',
          nameCn: '强攻',
          shortDesc: '连续 3 次普攻命中触发额外自适应伤害并使目标陷入易损（全源增伤），前中期对拼与压制首选。',
        },
        {
          id: 'lethal_tempo',
          nameCn: '致命节奏',
          shortDesc: '伤害敌方英雄 1.5 秒后获得巨额攻速爆发并可突破 2.5 攻速上限，后期站桩大核射手标配。',
        },
        {
          id: 'fleet_footwork',
          nameCn: '迅捷步法',
          shortDesc: '移动与普攻充能至 100 层，下次普攻提供生命回复与爆发移速，对线续航与拉扯核心。',
        },
        {
          id: 'conqueror',
          nameCn: '征服者',
          shortDesc: isPost923
            ? 'S9 9.23 改版（9.23 起，含季前赛）：攻击与技能叠加至 10 层满层，获得自适应之力与对英雄伤害的治疗回复；已移除真实伤害转化。'
            : isPost94
              ? 'S9 9.4 重做叠层版（9.4–9.22，含 MSI 9.8 与巴黎世界赛 9.19）：攻击与技能叠加至 5 层满层，获得自适应之力、真实伤害转化与 8–10% 伤害等额治疗回血，S9 战士/阿卡丽/塞拉斯/瑞兹核心。'
              : 'S9 9.1–9.3 延续版（9.4 前）：进入战斗 4 秒后下次普攻触发额外攻击力，并将 20% 伤害转化为真实伤害。',
        },
      ],
      minorRows: [
        [
          { id: 'overheal', nameCn: '过量治疗' },
          { id: 'triumph', nameCn: '凯旋' },
          { id: 'presence_of_mind', nameCn: '气定神闲' },
        ],
        [
          { id: 'legend_alacrity', nameCn: '传说：欢欣' },
          { id: 'legend_tenacity', nameCn: '传说：韧性' },
          { id: 'legend_bloodline', nameCn: '传说：血统' },
        ],
        [
          { id: 'coup_de_grace', nameCn: '致命一击' },
          { id: 'cut_down', nameCn: '砍倒' },
          { id: 'last_stand', nameCn: '坚毅不倒' },
        ],
      ],
    },
    {
      id: 'DOMINATION',
      nameCn: '主宰',
      color: '#ef4444',
      accentBg: 'rgba(239, 68, 68, 0.16)',
      desc: '极致爆发猎杀、8.23 重做黑暗收割斩杀与丛刃速攻',
      keystones: [
        {
          id: 'electrocute',
          nameCn: '电刑',
          shortDesc: '3 秒内用 3 次独立攻击或技能命中敌方英雄召唤落雷造成高额爆发伤害，刺客与爆发中单首选。',
        },
        {
          id: 'predator',
          nameCn: '掠食者',
          shortDesc: '为鞋子附魔主动加速效果：引导后大幅提升移速并使下次攻击或技能附带额外自适应伤害，强开节奏打野利器。',
        },
        {
          id: 'dark_harvest',
          nameCn: '黑暗收割',
          shortDesc: 'S9 8.23 重做版：对低生命值敌方英雄造成伤害时收割灵魂，触发额外自适应伤害并永久提升后续收割伤害（参与击杀刷新冷却）。',
        },
        {
          id: 'hail_of_blades',
          nameCn: '丛刃',
          shortDesc: '对敌方英雄的前 3 次普攻获得极高攻速加成并可突破攻速上限，短换血爆发战士/射手/辅助可选。',
        },
      ],
      minorRows: [
        [
          { id: 'cheap_shot', nameCn: '恶意中伤' },
          { id: 'taste_of_blood', nameCn: '血之滋味' },
          { id: 'sudden_impact', nameCn: '猛然冲击' },
        ],
        [
          { id: 'zombie_ward', nameCn: '僵尸守卫' },
          { id: 'ghost_poro', nameCn: '幽灵魄罗' },
          { id: 'eyeball_collection', nameCn: '眼球收集器' },
        ],
        [
          { id: 'ravenous_hunter', nameCn: '贪欲猎手' },
          { id: 'ingenious_hunter', nameCn: '灵性猎手' },
          { id: 'relentless_hunter', nameCn: '无情猎手' },
          { id: 'ultimate_hunter', nameCn: '终极猎手' },
        ],
      ],
    },
    {
      id: 'SORCERY',
      nameCn: '巫术',
      color: '#8b5cf6',
      accentBg: 'rgba(139, 92, 246, 0.16)',
      desc: '技能强化、灵光披风加速、法力续航与后期成长法强',
      keystones: [
        {
          id: 'summon_aery',
          nameCn: '召唤：艾黎',
          shortDesc: '普攻或技能派出艾黎造成额外伤害，或为友军提供护盾，高频消耗法师与软辅首选。',
        },
        {
          id: 'arcane_comet',
          nameCn: '奥术彗星',
          shortDesc: '技能命中敌方英雄召唤彗星砸向目标位置，配合减速/控制技能线上消耗极强。',
        },
        {
          id: 'phase_rush',
          nameCn: '相位猛冲',
          shortDesc: '3 秒内 3 次独立攻击或技能命中提供高额移速与 75% 减速抗性，瑞兹/吸血鬼/蛇女团战拉扯核心。',
        },
      ],
      minorRows: [
        [
          { id: 'nullifying_orb', nameCn: '无效化之法球' },
          { id: 'manaflow_band', nameCn: '法力流系带' },
          { id: 'nimbus_cloak', nameCn: '灵光披风' },
        ],
        [
          { id: 'transcendence', nameCn: '超然' },
          { id: 'celerity', nameCn: '迅捷' },
          { id: 'absolute_focus', nameCn: '绝对专注' },
        ],
        [
          { id: 'scorch', nameCn: '焦灼' },
          { id: 'waterwalking', nameCn: '水上行走' },
          { id: 'gathering_storm', nameCn: '风暴聚集' },
        ],
      ],
    },
    {
      id: 'RESOLVE',
      nameCn: '坚决',
      color: '#10b981',
      accentBg: 'rgba(16, 185, 129, 0.16)',
      desc: '双抗坦度、8.23 护盾猛击、开团余震抗伤与行 2 骸骨镀层',
      keystones: [
        {
          id: 'grasp_of_the_undying',
          nameCn: '不灭之握',
          shortDesc: '战斗中每 4 秒强化普攻造成最大生命魔法伤害、回复自身生命并永久提升最大生命值。',
        },
        {
          id: 'aftershock',
          nameCn: '余震',
          shortDesc: isPost923
            ? 'S9 9.23 改版：定身敌方英雄后获得 35＋80% 额外双抗加成（冷却缩至 20 秒），2.5 秒后引爆周围造成范围魔法伤害，坦克开团与硬辅核心。'
            : isPost99
              ? 'S9 9.9 重做版（9.9–9.22，含巴黎世界赛 9.19）：双抗公式由全等级固定高双抗重做为 70＋50% 额外双抗（上限封顶），回归坦克开团与硬辅专属。'
              : 'S9 9.9 前固定高双抗版（含 2019 MSI 9.8）：定身敌方英雄后获得全等级固定高额双抗，丽桑卓/瑞兹/塞拉斯等中单法师亦可携余震换血。',
        },
        {
          id: 'guardian',
          nameCn: '守护者',
          shortDesc: '守护附近友军：双方任一受伤害时共同获得护盾与爆发移速，保护型辅助对抗强开首选。',
        },
      ],
      minorRows: [
        [
          { id: 'demolish', nameCn: '爆破' },
          { id: 'font_of_life', nameCn: '生命源泉' },
          { id: 'shield_bash', nameCn: '护盾猛击' },
        ],
        [
          { id: 'conditioning', nameCn: '调节' },
          { id: 'second_wind', nameCn: '复苏之风' },
          { id: 'bone_plating', nameCn: '骸骨镀层' },
        ],
        [
          { id: 'overgrowth', nameCn: '过度生长' },
          { id: 'revitalize', nameCn: '复苏' },
          { id: 'unflinching', nameCn: '坚定' },
        ],
      ],
    },
    {
      id: 'INSPIRATION',
      nameCn: '启迪',
      color: '#38bdf8',
      accentBg: 'rgba(56, 189, 248, 0.16)',
      desc: isPost923
        ? '9.23 季前赛加入全能石替代行窃预兆，保留免费秒表/鞋子与启封的秘籍控图'
        : '行窃预兆最后绝唱、免费秒表/鞋子与启封的秘籍控图',
      keystones: [
        {
          id: 'glacial_augment',
          nameCn: '冰川增幅',
          shortDesc: '普攻减速敌方英雄，且主动减速装备可射出冰冻射线制造范围减速场，功能型法辅/中单奇招。',
        },
        ...(isPost923
          ? [{
              id: 'omnistone',
              nameCn: '原型：全能石',
              shortDesc: '9.23 季前赛加入的启迪基石：根据英雄与战场情况周期性地提供一个临时基石符文，替代已移除的行窃预兆。',
            }]
          : [{
              id: 'kleptomancy',
              nameCn: '行窃预兆',
              shortDesc: 'S9 赛季最后绝唱（9.23 移除）：施放技能后普攻英雄偷取金币与消耗品，巴黎世界赛偷钱凯尔/弗拉基米尔/伊泽瑞尔/凯南经典基石。',
            }]),
        {
          id: 'unsealed_spellbook',
          nameCn: '启封的秘籍',
          shortDesc: '单次换技能版：6 分钟起脱战可临时切换为另一召唤师技能使用一次，中辅控图与资源团节奏神器。',
        },
      ],
      minorRows: [
        [
          { id: 'hextech_flashtraption', nameCn: '海克斯科技闪现罗网' },
          { id: 'magical_footwear', nameCn: '神奇之鞋' },
          { id: 'perfect_timing', nameCn: '完美时机' },
        ],
        [
          { id: 'futures_market', nameCn: '未来市场' },
          { id: 'minion_dematerializer', nameCn: '小兵去质器' },
          { id: 'biscuit_delivery', nameCn: '饼干配送' },
        ],
        [
          { id: 'cosmic_insight', nameCn: '星界洞悉' },
          { id: 'approach_velocity', nameCn: '行近速率' },
          { id: 'time_warp_tonic', nameCn: '时间扭曲补药' },
        ],
      ],
    },
  ];
}

function buildS9Schema(stage) {
  const trees = buildS9Trees(stage);
  return {
    season: 'S9',
    systemType: 'runes_s9',
    systemLabel: String(stage?.patch || '').startsWith('8.')
      ? '8.23 季前赛符文重铸 · 独立三行属性碎片'
      : 'S9 符文重铸 · 五系主副符文 + 独立三行属性碎片',
    splitLabel: '主系 1+3 / 副系 2 / 碎片 3',
    hasStatShards: true,
    statShardRows: S9_STAT_SHARD_ROWS,
    patch: stage?.patch || '',
    isPost923: isPatchAtLeast(stage, 9, 23, false),
    isPost99: isPatchAtLeast(stage, 9, 9, false),
    isPost94: isPatchAtLeast(stage, 9, 4, true),
    isFallback: false,
    trees,
    secondaryTrees: trees.map((t) => ({
      id: t.id,
      nameCn: t.nameCn,
      color: t.color,
      label: t.nameCn,
    })),
    runePages: [],
  };
}

/**
 * 按赛季分发获取天赋/符文整备 Schema
 * 完整覆盖 S6 / S7 / S8 / S9 全四季天赋与符文重铸规则。
 */
export function getLoadoutSchemaForStage(stage) {
  const rulesStage = resolveRulesStage(stage);
  const season = resolveLoadoutSeason(rulesStage);
  const parsed = parsePatchVersion(rulesStage);
  // 符文重铸/季前赛跨赛季时按实际补丁切换体系，而不是等全年打完才换：
  // 7.22 起符文重铸，8.23 起独立属性碎片，9.23 起移除行窃预兆并加入全能石。
  const isRunesS9 = Boolean(parsed && (parsed.major >= 9 || (parsed.major === 8 && parsed.minor >= 23)));
  const isRunesS8 = Boolean(parsed && (parsed.major >= 8 || (parsed.major === 7 && parsed.minor >= 22)));
  if (season === 'S6') return buildS6Schema('S6', false, rulesStage);
  if (isRunesS9) return buildS9Schema(rulesStage);
  if (isRunesS8) return buildS8Schema(rulesStage);
  if (season === 'S7') return buildS7Schema(rulesStage);
  if (season === 'S8') return buildS8Schema(rulesStage);
  if (season === 'S9') return buildS9Schema(rulesStage);
  return buildS6Schema(season, true, rulesStage);
}

// ==================== 英雄类型启发式推断集合（S6 职业赛场常见池） ====================
const AP_JUNGLERS = new Set([
  'Elise', 'Nidalee', 'Gragas', 'Evelynn', 'Fiddlesticks', 'Rumble',
  'Taliyah', 'Ekko', 'Zac', 'Amumu', 'Diana', 'Sejuani', 'Ivern',
]);
const ASSASSIN_JUNGLERS = new Set(['Khazix', 'Rengar', 'Shaco', 'Evelynn']);
const TANK_TOPS = new Set([
  'Maokai', 'Poppy', 'Nautilus', 'Shen', 'Malphite', 'Trundle', 'Ekko',
  'Gragas', 'Sion', 'TahmKench', 'DrMundo', 'Chogath', 'Rammus', 'Gnar',
]);
const DOT_CHAMPS = new Set(['Jhin', 'Rumble', 'Malzahar', 'Brand', 'Swain', 'Varus', 'Cassiopeia']);
const STORMRAIDER_MAGES = new Set(['Ryze', 'Vladimir', 'AurelionSol', 'Cassiopeia']);
const ROAM_MS_MAGES = new Set(['Ryze', 'Vladimir', 'TwistedFate', 'AurelionSol', 'Viktor', 'Cassiopeia']);
const GHOST_MIDS = new Set(['Ryze', 'Vladimir', 'Viktor', 'Cassiopeia', 'Syndra', 'Orianna']);
const IGNITE_MIDS = new Set(['Leblanc', 'Zed', 'Fizz', 'Ahri', 'Talon', 'Katarina', 'Akali', 'Syndra']);
const AD_MIDS = new Set(['Zed', 'Talon', 'Jayce', 'Yasuo', 'Varus', 'Corki']);
const AD_PEN_BRUISERS = new Set(['Gangplank', 'Jayce', 'Quinn', 'Pantheon', 'Riven', 'Graves', 'Jhin']);
const WARLORD_ADCS = new Set(['Caitlyn', 'Sivir', 'Tristana', 'Vayne', 'Jinx', 'Twitch', 'Draven']);
const ENCHANTER_SUPPORTS = new Set(['Janna', 'Karma', 'Nami', 'Soraka', 'Lulu', 'Sona', 'Zilean']);
const MAGE_SUPPORTS = new Set(['Zyra', 'Brand', 'Bard', 'Morgana', 'Velkoz', 'Annie', 'Malzahar']);
const IGNITE_SUPPORTS = new Set(['Zyra', 'Brand', 'Blitzcrank', 'Leona', 'Annie', 'Bard']);

// ==================== S7 职业赛场专属启发式集合 ====================
const S7_TANK_ENGAGE_JUNGLERS = new Set([
  'Sejuani', 'Gragas', 'Zac', 'JarvanIV', 'Maokai', 'Nautilus', 'Amumu', 'Rammus', 'Skarner', 'Chogath',
]);
const S7_FERVOR_JUNGLERS = new Set(['Graves', 'Kindred', 'Olaf', 'RekSai', 'Kayn', 'XinZhao']);
const S7_COLOSSUS_TOPS = new Set([
  'Maokai', 'Nautilus', 'Poppy', 'Galio', 'Gragas', 'Sion', 'Shen', 'Malphite', 'Chogath', 'Ornn',
]);
const S7_STONEBORN_SUPPORTS = new Set(['Braum', 'TahmKench', 'Trundle']);
const S7_FERVOR_ADCS = new Set(['Kalista', 'Lucian', 'Ezreal']);

function createS7DefaultSlotLoadout(slot, stage, champ, schema) {
  const role = slot?.assignedRole || 'Mid';
  const cid = champ?.id || slot?.lockedChampId || '';
  const tacticalClass = String(champ?.tactical_class || '').toLowerCase();
  const activeForm = String(champ?.active_form || '');
  const isPost75 = Boolean(schema.isPost75);
  const isArdentPatch = Boolean(schema.isArdentPatch);

  let spells = ['Flash', 'Teleport'];
  let primaryTreeId = 'CUNNING';
  let keystoneId = 'thunderlords_decree';
  let secondaryTreeId = 'FEROCITY';
  let runePageId = 'ap_mpen_cdr';

  if (role === 'Jungle') {
    spells = ['Flash', 'Smite'];
    if (cid === 'Ivern') {
      primaryTreeId = 'CUNNING';
      keystoneId = 'windspeakers_blessing';
      secondaryTreeId = 'RESOLVE';
      runePageId = 'jg_ap_clear';
    } else if (S7_TANK_ENGAGE_JUNGLERS.has(cid) || tacticalClass.includes('tank') || activeForm.includes('坦克')) {
      primaryTreeId = 'RESOLVE';
      keystoneId = 'courage_of_the_colossus';
      secondaryTreeId = 'CUNNING';
      runePageId = 's7_tank_colossus';
    } else if (ASSASSIN_JUNGLERS.has(cid) || cid === 'Elise' || cid === 'LeeSin' || cid === 'Nidalee' || tacticalClass.includes('assassin')) {
      primaryTreeId = 'CUNNING';
      keystoneId = 'thunderlords_decree';
      secondaryTreeId = 'FEROCITY';
      runePageId = AP_JUNGLERS.has(cid) ? 'jg_ap_clear' : 'jg_as_armor';
    } else if (S7_FERVOR_JUNGLERS.has(cid)) {
      primaryTreeId = 'FEROCITY';
      keystoneId = cid === 'Graves' ? 'warlords_bloodlust' : 'fervor_of_battle';
      secondaryTreeId = 'CUNNING';
      runePageId = 'jg_as_armor';
    } else {
      primaryTreeId = 'RESOLVE';
      keystoneId = 'courage_of_the_colossus';
      secondaryTreeId = 'CUNNING';
      runePageId = 's7_tank_colossus';
    }
  } else if (role === 'ADC') {
    spells = isArdentPatch ? ['Flash', 'Barrier'] : ['Flash', 'Heal'];
    if (cid === 'Jhin') {
      primaryTreeId = 'FEROCITY';
      keystoneId = 'deathfire_touch';
      secondaryTreeId = 'CUNNING';
      runePageId = 'ad_pen_bruiser';
    } else if (S7_FERVOR_ADCS.has(cid)) {
      primaryTreeId = 'FEROCITY';
      keystoneId = 'fervor_of_battle';
      secondaryTreeId = 'CUNNING';
      runePageId = 's7_adc_warlord_as';
    } else {
      primaryTreeId = 'FEROCITY';
      keystoneId = 'warlords_bloodlust';
      secondaryTreeId = 'CUNNING';
      runePageId = 's7_adc_warlord_as';
    }
  } else if (role === 'Top') {
    spells = ['Flash', 'Teleport'];
    if (S7_COLOSSUS_TOPS.has(cid)) {
      primaryTreeId = 'RESOLVE';
      keystoneId = 'courage_of_the_colossus';
      secondaryTreeId = 'CUNNING';
      runePageId = 's7_tank_colossus';
    } else if (TANK_TOPS.has(cid) || tacticalClass.includes('tank') || activeForm.includes('坦克')) {
      primaryTreeId = 'RESOLVE';
      keystoneId = 'grasp_of_the_undying';
      secondaryTreeId = 'CUNNING';
      runePageId = 's7_tank_colossus';
    } else if (STORMRAIDER_MAGES.has(cid)) {
      primaryTreeId = 'CUNNING';
      keystoneId = 'stormraiders_surge';
      secondaryTreeId = 'RESOLVE';
      runePageId = 'ap_ms_roam';
    } else if (DOT_CHAMPS.has(cid)) {
      primaryTreeId = 'FEROCITY';
      keystoneId = 'deathfire_touch';
      secondaryTreeId = 'CUNNING';
      runePageId = 'ap_mpen_cdr';
    } else if (AD_PEN_BRUISERS.has(cid)) {
      primaryTreeId = 'CUNNING';
      keystoneId = 'thunderlords_decree';
      secondaryTreeId = 'FEROCITY';
      runePageId = 'ad_pen_bruiser';
    } else if (cid === 'Kennen' || cid === 'Lissandra' || cid === 'Lulu' || tacticalClass.includes('mage')) {
      primaryTreeId = 'CUNNING';
      keystoneId = 'thunderlords_decree';
      secondaryTreeId = 'FEROCITY';
      runePageId = 'ap_mpen_cdr';
    } else {
      primaryTreeId = 'FEROCITY';
      keystoneId = 'fervor_of_battle';
      secondaryTreeId = 'RESOLVE';
      runePageId = 'ad_as_standard';
    }
  } else if (role === 'Mid') {
    if (cid === 'Galio') {
      spells = ['Flash', 'Teleport'];
      primaryTreeId = 'RESOLVE';
      keystoneId = 'courage_of_the_colossus';
      secondaryTreeId = 'CUNNING';
      runePageId = 's7_tank_colossus';
    } else {
      if (GHOST_MIDS.has(cid)) {
        spells = ['Flash', 'Ghost'];
      } else if (IGNITE_MIDS.has(cid)) {
        spells = ['Flash', 'Ignite'];
      } else {
        spells = ['Flash', 'Teleport'];
      }

      if (STORMRAIDER_MAGES.has(cid)) {
        primaryTreeId = 'CUNNING';
        keystoneId = 'stormraiders_surge';
        secondaryTreeId = 'FEROCITY';
        runePageId = 'ap_ms_roam';
      } else if (DOT_CHAMPS.has(cid)) {
        primaryTreeId = 'FEROCITY';
        keystoneId = 'deathfire_touch';
        secondaryTreeId = 'CUNNING';
        runePageId = cid === 'Varus' ? 'ad_pen_bruiser' : 'ap_mpen_cdr';
      } else if (AD_MIDS.has(cid)) {
        primaryTreeId = cid === 'Yasuo' ? 'FEROCITY' : 'CUNNING';
        keystoneId = cid === 'Yasuo' ? (isPost75 ? 'warlords_bloodlust' : 'fervor_of_battle') : 'thunderlords_decree';
        secondaryTreeId = cid === 'Yasuo' ? 'RESOLVE' : 'FEROCITY';
        runePageId = cid === 'Yasuo' || cid === 'Corki' ? 's7_adc_warlord_as' : 'ad_pen_bruiser';
      } else {
        primaryTreeId = 'CUNNING';
        keystoneId = 'thunderlords_decree';
        secondaryTreeId = 'FEROCITY';
        runePageId = ROAM_MS_MAGES.has(cid) ? 'ap_ms_roam' : 'ap_mpen_cdr';
      }
    }
  } else if (role === 'Support') {
    if (ENCHANTER_SUPPORTS.has(cid)) {
      spells = isArdentPatch ? ['Flash', 'Heal'] : ['Flash', 'Exhaust'];
      primaryTreeId = 'CUNNING';
      keystoneId = 'windspeakers_blessing';
      secondaryTreeId = 'RESOLVE';
      runePageId = isArdentPatch ? 's7_sup_ardent_gp10' : 'sup_utility_gp';
    } else if (MAGE_SUPPORTS.has(cid)) {
      spells = IGNITE_SUPPORTS.has(cid) ? ['Flash', 'Ignite'] : ['Flash', 'Exhaust'];
      primaryTreeId = 'CUNNING';
      keystoneId = 'thunderlords_decree';
      secondaryTreeId = 'FEROCITY';
      runePageId = 'sup_utility_gp';
    } else {
      spells = IGNITE_SUPPORTS.has(cid) ? ['Flash', 'Ignite'] : ['Flash', 'Exhaust'];
      primaryTreeId = 'RESOLVE';
      keystoneId = S7_STONEBORN_SUPPORTS.has(cid)
        ? (isPost75 ? 'stoneborn_pact' : 'bond_of_stone')
        : 'courage_of_the_colossus';
      secondaryTreeId = 'CUNNING';
      runePageId = 's7_tank_colossus';
    }
  }

  return {
    season: schema.season,
    systemType: schema.systemType,
    spells,
    primaryTreeId,
    keystoneId,
    secondaryTreeId,
    runePageId,
    customized: false,
  };
}

// ==================== S8 符文重铸规范化与智能推荐 ====================
function isReforgedSchema(schema) {
  return schema?.systemType === 'runes_s8' || schema?.systemType === 'runes_s9';
}

function findMinorRowInTree(tree, runeId, preferredRow = null) {
  const rows = tree?.minorRows || [];
  if (
    Number.isInteger(preferredRow) &&
    preferredRow >= 0 &&
    preferredRow < rows.length &&
    rows[preferredRow].some((r) => r.id === runeId)
  ) {
    return preferredRow;
  }
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].some((r) => r.id === runeId)) return i;
  }
  return -1;
}

function normalizePrimaryMinors(tree, rawMinors = []) {
  const rows = tree?.minorRows || [];
  return rows.map((row, idx) => {
    const candidate = Array.isArray(rawMinors) ? rawMinors[idx] : null;
    if (candidate && row.some((r) => r.id === candidate)) return candidate;
    return row[0]?.id || '';
  });
}

function normalizeSecondaryMinors(tree, rawMinors = [], rowHints = null) {
  const rows = tree?.minorRows || [];
  const picked = [];
  const usedRows = new Set();

  if (Array.isArray(rawMinors)) {
    for (let i = 0; i < rawMinors.length; i++) {
      const runeId = rawMinors[i];
      if (!runeId) continue;
      const hint = Array.isArray(rowHints) ? rowHints[i] : null;
      let rowIdx = findMinorRowInTree(tree, runeId, hint);
      if (rowIdx !== -1 && usedRows.has(rowIdx)) {
        // 若存在同名跨行符文（如 8.4 前坚决系坚定），尝试寻找另一未占用行
        rowIdx = rows.findIndex((r, idx) => !usedRows.has(idx) && r.some((item) => item.id === runeId));
      }
      if (rowIdx !== -1 && !usedRows.has(rowIdx)) {
        picked.push({ row: rowIdx, id: runeId });
        usedRows.add(rowIdx);
      }
    }
  }

  // 仅保留最近 2 个不同行符文
  const trimmed = picked.length > 2 ? picked.slice(picked.length - 2) : picked;
  const finalUsed = new Set(trimmed.map((item) => item.row));

  for (let r = 0; r < rows.length && trimmed.length < 2; r++) {
    if (!finalUsed.has(r) && rows[r]?.[0]) {
      trimmed.push({ row: r, id: rows[r][0].id });
      finalUsed.add(r);
    }
  }

  return trimmed.map((item) => item.id);
}

function normalizeStatShards(rawShards = []) {
  return S9_STAT_SHARD_ROWS.map((row, idx) => {
    const candidate = Array.isArray(rawShards) ? rawShards[idx] : null;
    if (candidate && row.options.some((opt) => opt.id === candidate)) {
      return candidate;
    }
    return row.options[0].id;
  });
}

function syncReforgedRunesField(loadout, hasStatShards = false) {
  const includeShards = Boolean(hasStatShards || loadout.systemType === 'runes_s9');
  loadout.runes = {
    primaryTree: loadout.primaryTreeId,
    keystone: loadout.keystoneId,
    primaryMinors: Array.isArray(loadout.primaryMinors) ? [...loadout.primaryMinors] : [],
    secondaryTree: loadout.secondaryTreeId,
    secondaryMinors: Array.isArray(loadout.secondaryMinors) ? [...loadout.secondaryMinors] : [],
  };
  if (includeShards) {
    loadout.statShards = normalizeStatShards(loadout.statShards);
    loadout.runes.statShards = [...loadout.statShards];
  }
  return loadout;
}

const S8_CONQUEROR_BRUISERS = new Set([
  'Irelia', 'Camille', 'Jax', 'Aatrox', 'Darius', 'Fiora', 'Riven', 'Renekton',
  'Urgot', 'Kled', 'Tryndamere', 'Yasuo', 'Olaf', 'Yorick', 'Hecarim', 'Wukong',
]);
const S8_KLEPTO_TOPS = new Set(['Gangplank', 'Illaoi', 'Viktor']);
const S8_PREDATOR_JUNGLERS = new Set(['Gragas', 'Skarner', 'Olaf', 'Hecarim']);
const S8_AFTERSHOCK_JUNGLERS = new Set(['Sejuani', 'Zac', 'JarvanIV', 'Rammus', 'Amumu', 'Maokai', 'Nautilus']);
const S8_PTA_JUNGLERS = new Set(['Kindred', 'XinZhao', 'Camille', 'Jax', 'Trundle']);
const S8_PHASE_RUSH_MAGES = new Set(['Ryze', 'Cassiopeia', 'AurelionSol', 'Vladimir']);
const S8_SPELLBOOK_MIDS = new Set(['Malzahar', 'TwistedFate', 'Zoe', 'Lissandra']);
const S8_LETHAL_TEMPO_ADCS = new Set(['KogMaw', 'Varus', 'Xayah', 'Ashe', 'Sivir', 'Twitch']);
const S8_PTA_ADCS = new Set(['Kaisa', 'Lucian', 'Tristana', 'Kalista']);
const S8_GUARDIAN_SUPPORTS = new Set(['Braum', 'TahmKench', 'Taric', 'Rakan']);

function createS8DefaultSlotLoadout(slot, stage, champ, schema) {
  const role = slot?.assignedRole || 'Mid';
  const cid = champ?.id || slot?.lockedChampId || '';
  const tacticalClass = String(champ?.tactical_class || '').toLowerCase();
  const activeForm = String(champ?.active_form || '');
  const isPost84 = Boolean(schema.isPost84);
  const isPost86 = Boolean(schema.isPost86);
  const isPost87 = Boolean(schema.isPost87);

  let spells = ['Flash', 'Teleport'];
  let primaryTreeId = 'SORCERY';
  let keystoneId = 'arcane_comet';
  let primaryMinors = ['manaflow_band', 'transcendence', 'scorch'];
  let secondaryTreeId = 'INSPIRATION';
  let secondaryMinors = ['perfect_timing', 'cosmic_insight'];

  if (role === 'Jungle') {
    spells = ['Flash', 'Smite'];
    if (S8_PREDATOR_JUNGLERS.has(cid)) {
      primaryTreeId = 'DOMINATION';
      keystoneId = 'predator';
      primaryMinors = ['cheap_shot', 'zombie_ward', 'relentless_hunter'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['celerity', 'waterwalking'];
    } else if (S8_AFTERSHOCK_JUNGLERS.has(cid) || tacticalClass.includes('tank') || activeForm.includes('坦克')) {
      primaryTreeId = 'RESOLVE';
      keystoneId = 'aftershock';
      primaryMinors = ['font_of_life', 'conditioning', 'overgrowth'];
      secondaryTreeId = 'PRECISION';
      secondaryMinors = ['triumph', 'legend_alacrity'];
    } else if (S8_PTA_JUNGLERS.has(cid)) {
      primaryTreeId = 'PRECISION';
      keystoneId = 'press_the_attack';
      primaryMinors = ['triumph', 'legend_alacrity', 'coup_de_grace'];
      secondaryTreeId = 'DOMINATION';
      secondaryMinors = ['sudden_impact', 'relentless_hunter'];
    } else {
      primaryTreeId = 'DOMINATION';
      keystoneId = 'electrocute';
      primaryMinors = ['sudden_impact', 'eyeball_collection', 'ravenous_hunter'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['celerity', 'waterwalking'];
    }
  } else if (role === 'ADC') {
    spells = ['Flash', 'Heal'];
    if (cid === 'Ezreal') {
      primaryTreeId = 'INSPIRATION';
      keystoneId = 'kleptomancy';
      primaryMinors = ['magical_footwear', 'biscuit_delivery', 'cosmic_insight'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['manaflow_band', 'transcendence'];
    } else if (S8_LETHAL_TEMPO_ADCS.has(cid)) {
      primaryTreeId = 'PRECISION';
      keystoneId = 'lethal_tempo';
      primaryMinors = ['overheal', 'legend_alacrity', 'coup_de_grace'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['celerity', 'gathering_storm'];
    } else if (S8_PTA_ADCS.has(cid)) {
      primaryTreeId = 'PRECISION';
      keystoneId = 'press_the_attack';
      primaryMinors = ['triumph', 'legend_alacrity', 'coup_de_grace'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['celerity', 'gathering_storm'];
    } else {
      primaryTreeId = 'PRECISION';
      keystoneId = 'fleet_footwork';
      primaryMinors = ['overheal', 'legend_bloodline', 'coup_de_grace'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['celerity', 'gathering_storm'];
    }
  } else if (role === 'Top') {
    spells = ['Flash', 'Teleport'];
    if (S8_KLEPTO_TOPS.has(cid)) {
      primaryTreeId = 'INSPIRATION';
      keystoneId = 'kleptomancy';
      primaryMinors = ['magical_footwear', 'biscuit_delivery', isPost84 ? 'time_warp_tonic' : 'cosmic_insight'];
      secondaryTreeId = 'RESOLVE';
      secondaryMinors = [isPost84 ? 'bone_plating' : 'demolish', isPost87 ? 'chrysalis' : 'conditioning'];
    } else if (
      S8_CONQUEROR_BRUISERS.has(cid) ||
      tacticalClass.includes('fighter') ||
      tacticalClass.includes('bruiser') ||
      activeForm.includes('战士')
    ) {
      primaryTreeId = 'PRECISION';
      keystoneId = isPost86 ? 'conqueror' : 'press_the_attack';
      primaryMinors = ['triumph', 'legend_alacrity', 'coup_de_grace'];
      secondaryTreeId = 'RESOLVE';
      secondaryMinors = [isPost84 ? 'bone_plating' : 'demolish', isPost87 ? 'chrysalis' : 'conditioning'];
    } else if (TANK_TOPS.has(cid) || cid === 'Ornn' || tacticalClass.includes('tank') || activeForm.includes('坦克')) {
      primaryTreeId = 'RESOLVE';
      keystoneId = 'grasp_of_the_undying';
      primaryMinors = ['demolish', 'conditioning', 'overgrowth'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['magical_footwear', isPost84 ? 'time_warp_tonic' : 'cosmic_insight'];
    } else if (S8_PHASE_RUSH_MAGES.has(cid)) {
      primaryTreeId = 'SORCERY';
      keystoneId = 'phase_rush';
      primaryMinors = ['manaflow_band', 'celerity', 'gathering_storm'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['magical_footwear', 'cosmic_insight'];
    } else if (tacticalClass.includes('mage') || cid === 'Rumble' || cid === 'Kennen' || cid === 'Swain') {
      primaryTreeId = 'SORCERY';
      keystoneId = 'summon_aery';
      primaryMinors = ['manaflow_band', 'transcendence', 'scorch'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['perfect_timing', 'cosmic_insight'];
    } else {
      primaryTreeId = 'PRECISION';
      keystoneId = isPost86 ? 'conqueror' : 'press_the_attack';
      primaryMinors = ['triumph', 'legend_alacrity', 'coup_de_grace'];
      secondaryTreeId = 'RESOLVE';
      secondaryMinors = [isPost84 ? 'bone_plating' : 'demolish', isPost87 ? 'chrysalis' : 'conditioning'];
    }
  } else if (role === 'Mid') {
    if (IGNITE_MIDS.has(cid) || cid === 'Irelia' || cid === 'Ekko' || tacticalClass.includes('assassin')) {
      spells = ['Flash', 'Ignite'];
      if (cid === 'Irelia' && isPost86) {
        primaryTreeId = 'PRECISION';
        keystoneId = 'conqueror';
        primaryMinors = ['triumph', 'legend_alacrity', 'coup_de_grace'];
        secondaryTreeId = 'RESOLVE';
        secondaryMinors = [isPost84 ? 'bone_plating' : 'demolish', isPost87 ? 'chrysalis' : 'conditioning'];
      } else {
        primaryTreeId = 'DOMINATION';
        keystoneId = 'electrocute';
        primaryMinors = ['sudden_impact', 'eyeball_collection', 'ravenous_hunter'];
        secondaryTreeId = 'SORCERY';
        secondaryMinors = ['manaflow_band', 'scorch'];
      }
    } else if (S8_PHASE_RUSH_MAGES.has(cid)) {
      spells = ['Flash', 'Teleport'];
      primaryTreeId = 'SORCERY';
      keystoneId = 'phase_rush';
      primaryMinors = ['manaflow_band', 'celerity', 'gathering_storm'];
      secondaryTreeId = 'DOMINATION';
      secondaryMinors = ['taste_of_blood', 'ravenous_hunter'];
    } else if (S8_SPELLBOOK_MIDS.has(cid)) {
      spells = ['Flash', 'Teleport'];
      primaryTreeId = 'INSPIRATION';
      keystoneId = 'unsealed_spellbook';
      primaryMinors = ['magical_footwear', 'minion_dematerializer', 'cosmic_insight'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['manaflow_band', 'transcendence'];
    } else if (cid === 'Galio') {
      spells = ['Flash', 'Teleport'];
      primaryTreeId = 'RESOLVE';
      keystoneId = 'aftershock';
      primaryMinors = [isPost84 ? 'bone_plating' : 'demolish', 'conditioning', 'overgrowth'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['manaflow_band', 'transcendence'];
    } else {
      spells = ['Flash', 'Teleport'];
      primaryTreeId = 'SORCERY';
      keystoneId = cid === 'Orianna' || cid === 'Karma' ? 'summon_aery' : 'arcane_comet';
      primaryMinors = ['manaflow_band', 'transcendence', 'scorch'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['perfect_timing', 'cosmic_insight'];
    }
  } else if (role === 'Support') {
    if (ENCHANTER_SUPPORTS.has(cid) || cid === 'Morgana') {
      spells = ['Flash', 'Ignite'];
      primaryTreeId = 'SORCERY';
      keystoneId = 'summon_aery';
      primaryMinors = ['manaflow_band', 'transcendence', 'scorch'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['biscuit_delivery', 'cosmic_insight'];
    } else if (S8_GUARDIAN_SUPPORTS.has(cid)) {
      spells = ['Flash', 'Exhaust'];
      primaryTreeId = 'RESOLVE';
      keystoneId = 'guardian';
      primaryMinors = ['font_of_life', isPost87 ? 'second_wind' : 'conditioning', 'revitalize'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['biscuit_delivery', 'cosmic_insight'];
    } else {
      spells = ['Flash', 'Ignite'];
      primaryTreeId = 'RESOLVE';
      keystoneId = 'aftershock';
      primaryMinors = [isPost84 ? 'bone_plating' : 'font_of_life', isPost87 ? 'second_wind' : 'conditioning', isPost84 ? 'unflinching' : 'second_wind'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['hextech_flashtraption', 'cosmic_insight'];
    }
  }

  const treeById = Object.fromEntries(schema.trees.map((t) => [t.id, t]));
  const pTree = treeById[primaryTreeId] || schema.trees[0];
  const validKeystone = pTree.keystones.some((k) => k.id === keystoneId)
    ? keystoneId
    : pTree.keystones[0]?.id;
  const sTree = (secondaryTreeId !== pTree.id && treeById[secondaryTreeId])
    || schema.trees.find((t) => t.id !== pTree.id);

  const normalizedPrimaryMinors = normalizePrimaryMinors(pTree, primaryMinors);
  const normalizedSecondaryMinors = normalizeSecondaryMinors(sTree, secondaryMinors);

  return syncReforgedRunesField({
    season: schema.season,
    systemType: schema.systemType,
    spells,
    primaryTreeId: pTree.id,
    keystoneId: validKeystone,
    primaryMinors: normalizedPrimaryMinors,
    secondaryTreeId: sTree.id,
    secondaryMinors: normalizedSecondaryMinors,
    runePageId: null,
    customized: false,
  });
}

const S9_KLEPTO_TOPS = new Set(['Kayle', 'Vladimir', 'Gangplank', 'Kennen', 'Karma', 'Viktor', 'Illaoi']);
const S9_CONQUEROR_MIDS = new Set(['Akali', 'Sylas', 'Irelia', 'Ryze', 'Cassiopeia', 'Yasuo']);
const S9_CONQUEROR_JUNGLERS = new Set(['LeeSin', 'RekSai', 'Olaf', 'Hecarim', 'JarvanIV', 'Kayn']);
const S9_CDR_MAGES = new Set(['Vladimir', 'Ryze', 'Orianna', 'Syndra', 'Azir', 'Karma', 'Lissandra', 'Cassiopeia']);

function createS9DefaultSlotLoadout(slot, stage, champ, schema) {
  const role = slot?.assignedRole || 'Mid';
  const cid = champ?.id || slot?.lockedChampId || '';
  const tacticalClass = String(champ?.tactical_class || '').toLowerCase();
  const activeForm = String(champ?.active_form || '');
  const isPost94 = Boolean(schema.isPost94);
  const isPost923 = Boolean(schema.isPost923);

  let spells = ['Flash', 'Teleport'];
  let primaryTreeId = 'SORCERY';
  let keystoneId = 'arcane_comet';
  let primaryMinors = ['manaflow_band', 'transcendence', 'scorch'];
  let secondaryTreeId = 'INSPIRATION';
  let secondaryMinors = ['perfect_timing', 'cosmic_insight'];
  let statShards = ['adaptive_off', 'adaptive_flex', 'mr_def'];

  if (role === 'Jungle') {
    spells = ['Flash', 'Smite'];
    if (cid === 'Karthus') {
      primaryTreeId = 'DOMINATION';
      keystoneId = 'dark_harvest';
      primaryMinors = ['cheap_shot', 'eyeball_collection', 'ravenous_hunter'];
      secondaryTreeId = 'PRECISION';
      secondaryMinors = ['presence_of_mind', 'coup_de_grace'];
      statShards = ['adaptive_off', 'adaptive_flex', 'armor_def'];
    } else if (S8_PREDATOR_JUNGLERS.has(cid)) {
      primaryTreeId = 'DOMINATION';
      keystoneId = 'predator';
      primaryMinors = ['cheap_shot', 'zombie_ward', 'relentless_hunter'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['celerity', 'waterwalking'];
      statShards = ['attack_speed', 'adaptive_flex', 'armor_def'];
    } else if (S9_CONQUEROR_JUNGLERS.has(cid)) {
      primaryTreeId = 'PRECISION';
      keystoneId = 'conqueror';
      primaryMinors = ['triumph', 'legend_alacrity', 'coup_de_grace'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['magical_footwear', 'cosmic_insight'];
      statShards = ['attack_speed', 'adaptive_flex', 'armor_def'];
    } else if (S8_AFTERSHOCK_JUNGLERS.has(cid) || tacticalClass.includes('tank') || activeForm.includes('坦克')) {
      primaryTreeId = 'RESOLVE';
      keystoneId = 'aftershock';
      primaryMinors = ['font_of_life', 'conditioning', 'overgrowth'];
      secondaryTreeId = 'PRECISION';
      secondaryMinors = ['triumph', 'legend_alacrity'];
      statShards = ['attack_speed', 'armor_flex', 'scaling_hp'];
    } else if (S8_PTA_JUNGLERS.has(cid)) {
      primaryTreeId = 'PRECISION';
      keystoneId = 'press_the_attack';
      primaryMinors = ['triumph', 'legend_alacrity', 'coup_de_grace'];
      secondaryTreeId = 'DOMINATION';
      secondaryMinors = ['sudden_impact', 'relentless_hunter'];
      statShards = ['attack_speed', 'adaptive_flex', 'armor_def'];
    } else {
      primaryTreeId = 'DOMINATION';
      keystoneId = 'electrocute';
      primaryMinors = ['sudden_impact', 'eyeball_collection', 'ravenous_hunter'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['celerity', 'waterwalking'];
      statShards = ['attack_speed', 'adaptive_flex', 'armor_def'];
    }
  } else if (role === 'ADC') {
    spells = ['Flash', 'Heal'];
    statShards = ['attack_speed', 'adaptive_flex', 'armor_def'];
    if (cid === 'Ezreal' && !isPost923) {
      primaryTreeId = 'INSPIRATION';
      keystoneId = 'kleptomancy';
      primaryMinors = ['magical_footwear', 'biscuit_delivery', 'cosmic_insight'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['manaflow_band', 'transcendence'];
    } else if (S8_LETHAL_TEMPO_ADCS.has(cid)) {
      primaryTreeId = 'PRECISION';
      keystoneId = 'lethal_tempo';
      primaryMinors = ['overheal', 'legend_bloodline', 'coup_de_grace'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['magical_footwear', 'biscuit_delivery'];
    } else if (S8_PTA_ADCS.has(cid)) {
      primaryTreeId = 'PRECISION';
      keystoneId = 'press_the_attack';
      primaryMinors = ['triumph', 'legend_bloodline', 'coup_de_grace'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['magical_footwear', 'biscuit_delivery'];
    } else {
      primaryTreeId = 'PRECISION';
      keystoneId = 'fleet_footwork';
      primaryMinors = ['overheal', 'legend_bloodline', 'coup_de_grace'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['absolute_focus', 'gathering_storm'];
    }
  } else if (role === 'Top') {
    spells = ['Flash', 'Teleport'];
    if (S9_KLEPTO_TOPS.has(cid) && !isPost923) {
      primaryTreeId = 'INSPIRATION';
      keystoneId = 'kleptomancy';
      primaryMinors = ['magical_footwear', 'biscuit_delivery', 'time_warp_tonic'];
      secondaryTreeId = 'RESOLVE';
      secondaryMinors = ['bone_plating', 'overgrowth'];
      statShards = cid === 'Vladimir'
        ? ['scaling_cdr', 'adaptive_flex', 'armor_def']
        : ['attack_speed', 'adaptive_flex', 'armor_def'];
    } else if (
      S8_CONQUEROR_BRUISERS.has(cid) ||
      cid === 'Akali' ||
      cid === 'Sylas' ||
      cid === 'Mordekaiser' ||
      tacticalClass.includes('fighter') ||
      tacticalClass.includes('bruiser') ||
      activeForm.includes('战士')
    ) {
      primaryTreeId = 'PRECISION';
      keystoneId = 'conqueror';
      primaryMinors = ['triumph', 'legend_tenacity', 'last_stand'];
      secondaryTreeId = 'RESOLVE';
      secondaryMinors = ['bone_plating', 'overgrowth'];
      statShards = ['attack_speed', 'adaptive_flex', 'armor_def'];
    } else if (TANK_TOPS.has(cid) || cid === 'Ornn' || tacticalClass.includes('tank') || activeForm.includes('坦克')) {
      primaryTreeId = 'RESOLVE';
      keystoneId = 'grasp_of_the_undying';
      primaryMinors = ['demolish', 'bone_plating', 'overgrowth'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['magical_footwear', 'biscuit_delivery'];
      statShards = ['attack_speed', 'armor_flex', 'scaling_hp'];
    } else if (S8_PHASE_RUSH_MAGES.has(cid)) {
      primaryTreeId = 'SORCERY';
      keystoneId = 'phase_rush';
      primaryMinors = ['manaflow_band', 'transcendence', 'gathering_storm'];
      secondaryTreeId = 'DOMINATION';
      secondaryMinors = ['taste_of_blood', 'ravenous_hunter'];
      statShards = ['scaling_cdr', 'adaptive_flex', 'armor_def'];
    } else if (tacticalClass.includes('mage') || cid === 'Rumble' || cid === 'Swain') {
      primaryTreeId = 'SORCERY';
      keystoneId = 'arcane_comet';
      primaryMinors = ['nimbus_cloak', 'transcendence', 'scorch'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['perfect_timing', 'cosmic_insight'];
      statShards = ['adaptive_off', 'adaptive_flex', 'armor_def'];
    } else {
      primaryTreeId = 'PRECISION';
      keystoneId = 'conqueror';
      primaryMinors = ['triumph', 'legend_alacrity', 'coup_de_grace'];
      secondaryTreeId = 'RESOLVE';
      secondaryMinors = ['bone_plating', 'overgrowth'];
      statShards = ['attack_speed', 'adaptive_flex', 'armor_def'];
    }
  } else if (role === 'Mid') {
    if (S9_CONQUEROR_MIDS.has(cid) && isPost94) {
      spells = cid === 'Ryze' || cid === 'Cassiopeia' ? ['Flash', 'Teleport'] : ['Flash', 'Ignite'];
      primaryTreeId = 'PRECISION';
      keystoneId = 'conqueror';
      primaryMinors = ['presence_of_mind', 'legend_tenacity', 'coup_de_grace'];
      secondaryTreeId = 'DOMINATION';
      secondaryMinors = ['taste_of_blood', 'ravenous_hunter'];
      statShards = cid === 'Irelia' || cid === 'Yasuo'
        ? ['attack_speed', 'adaptive_flex', 'mr_def']
        : ['adaptive_off', 'adaptive_flex', 'mr_def'];
    } else if (IGNITE_MIDS.has(cid) || cid === 'Qiyana' || cid === 'Ekko' || tacticalClass.includes('assassin')) {
      spells = ['Flash', 'Ignite'];
      primaryTreeId = 'DOMINATION';
      keystoneId = 'electrocute';
      primaryMinors = ['sudden_impact', 'eyeball_collection', 'ravenous_hunter'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['manaflow_band', 'scorch'];
      statShards = AD_MIDS.has(cid) || cid === 'Qiyana'
        ? ['adaptive_off', 'adaptive_flex', 'armor_def']
        : ['adaptive_off', 'adaptive_flex', 'mr_def'];
    } else if (S8_PHASE_RUSH_MAGES.has(cid)) {
      spells = ['Flash', 'Teleport'];
      primaryTreeId = 'SORCERY';
      keystoneId = 'phase_rush';
      primaryMinors = ['manaflow_band', 'transcendence', 'gathering_storm'];
      secondaryTreeId = 'DOMINATION';
      secondaryMinors = ['taste_of_blood', 'ravenous_hunter'];
      statShards = ['scaling_cdr', 'adaptive_flex', 'mr_def'];
    } else if (S8_SPELLBOOK_MIDS.has(cid)) {
      spells = ['Flash', 'Teleport'];
      primaryTreeId = 'INSPIRATION';
      keystoneId = 'unsealed_spellbook';
      primaryMinors = ['magical_footwear', 'minion_dematerializer', 'cosmic_insight'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['manaflow_band', 'transcendence'];
      statShards = ['adaptive_off', 'adaptive_flex', 'mr_def'];
    } else if (cid === 'Galio') {
      spells = ['Flash', 'Teleport'];
      primaryTreeId = 'RESOLVE';
      keystoneId = 'aftershock';
      primaryMinors = ['shield_bash', 'bone_plating', 'overgrowth'];
      secondaryTreeId = 'SORCERY';
      secondaryMinors = ['nimbus_cloak', 'transcendence'];
      statShards = ['scaling_cdr', 'adaptive_flex', 'mr_def'];
    } else {
      spells = ['Flash', 'Teleport'];
      primaryTreeId = 'SORCERY';
      keystoneId = cid === 'Orianna' || cid === 'Karma' ? 'summon_aery' : 'arcane_comet';
      primaryMinors = ['manaflow_band', 'transcendence', 'scorch'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['biscuit_delivery', 'cosmic_insight'];
      statShards = S9_CDR_MAGES.has(cid)
        ? ['scaling_cdr', 'adaptive_flex', 'mr_def']
        : ['adaptive_off', 'adaptive_flex', 'mr_def'];
    }
  } else if (role === 'Support') {
    if (ENCHANTER_SUPPORTS.has(cid) || cid === 'Morgana' || cid === 'Yuumi') {
      spells = ['Flash', 'Ignite'];
      primaryTreeId = 'SORCERY';
      keystoneId = 'summon_aery';
      primaryMinors = ['manaflow_band', 'transcendence', 'scorch'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['biscuit_delivery', 'cosmic_insight'];
      statShards = ['adaptive_off', 'adaptive_flex', 'armor_def'];
    } else if (S8_GUARDIAN_SUPPORTS.has(cid)) {
      spells = ['Flash', 'Exhaust'];
      primaryTreeId = 'RESOLVE';
      keystoneId = 'guardian';
      primaryMinors = ['font_of_life', 'bone_plating', 'revitalize'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['biscuit_delivery', 'cosmic_insight'];
      statShards = ['scaling_cdr', 'armor_flex', 'scaling_hp'];
    } else {
      spells = ['Flash', 'Ignite'];
      primaryTreeId = 'RESOLVE';
      keystoneId = 'aftershock';
      primaryMinors = ['shield_bash', 'bone_plating', 'unflinching'];
      secondaryTreeId = 'INSPIRATION';
      secondaryMinors = ['hextech_flashtraption', 'cosmic_insight'];
      statShards = ['scaling_cdr', 'armor_flex', 'scaling_hp'];
    }
  }

  const treeById = Object.fromEntries(schema.trees.map((t) => [t.id, t]));
  const pTree = treeById[primaryTreeId] || schema.trees[0];
  const validKeystone = pTree.keystones.some((k) => k.id === keystoneId)
    ? keystoneId
    : pTree.keystones[0]?.id;
  const sTree = (secondaryTreeId !== pTree.id && treeById[secondaryTreeId])
    || schema.trees.find((t) => t.id !== pTree.id);

  const normalizedPrimaryMinors = normalizePrimaryMinors(pTree, primaryMinors);
  const normalizedSecondaryMinors = normalizeSecondaryMinors(sTree, secondaryMinors);
  const normalizedShards = normalizeStatShards(statShards);

  return syncReforgedRunesField({
    season: schema.season,
    systemType: schema.systemType,
    spells,
    primaryTreeId: pTree.id,
    keystoneId: validKeystone,
    primaryMinors: normalizedPrimaryMinors,
    secondaryTreeId: sTree.id,
    secondaryMinors: normalizedSecondaryMinors,
    statShards: normalizedShards,
    runePageId: null,
    customized: false,
  }, true);
}

/**
 * 根据分路、英雄属性与当前赛季智能生成默认整备配置
 */
export function createDefaultSlotLoadout(slot, stage, champ = null) {
  const schema = getLoadoutSchemaForStage(stage);
  if (schema.season === 'S7') {
    return createS7DefaultSlotLoadout(slot, stage, champ, schema);
  }
  if (schema.season === 'S8') {
    return createS8DefaultSlotLoadout(slot, stage, champ, schema);
  }
  if (schema.season === 'S9') {
    return createS9DefaultSlotLoadout(slot, stage, champ, schema);
  }
  const role = slot?.assignedRole || 'Mid';
  const cid = champ?.id || slot?.lockedChampId || '';
  const tacticalClass = String(champ?.tactical_class || '').toLowerCase();
  const activeForm = String(champ?.active_form || '');

  let spells = ['Flash', 'Teleport'];
  let primaryTreeId = 'CUNNING';
  let keystoneId = 'thunderlords_decree';
  let secondaryTreeId = 'FEROCITY';
  let runePageId = 'ap_mpen_cdr';

  if (role === 'Jungle') {
    spells = ['Flash', 'Smite'];
    const jungleKeystone = schema.isPost622 ? 'courage_of_the_colossus' : 'strength_of_the_ages';
    if (ASSASSIN_JUNGLERS.has(cid) || tacticalClass.includes('assassin')) {
      primaryTreeId = 'CUNNING';
      keystoneId = 'thunderlords_decree';
      secondaryTreeId = 'FEROCITY';
      runePageId = AP_JUNGLERS.has(cid) ? 'jg_ap_clear' : 'jg_as_armor';
    } else if (AP_JUNGLERS.has(cid) || tacticalClass.includes('mage')) {
      primaryTreeId = 'RESOLVE';
      keystoneId = jungleKeystone;
      secondaryTreeId = 'CUNNING';
      runePageId = 'jg_ap_clear';
    } else {
      primaryTreeId = 'RESOLVE';
      keystoneId = jungleKeystone;
      secondaryTreeId = 'FEROCITY';
      runePageId = 'jg_as_armor';
    }
  } else if (role === 'ADC') {
    spells = ['Flash', 'Heal'];
    if (cid === 'Jhin') {
      primaryTreeId = 'FEROCITY';
      keystoneId = 'deathfire_touch';
      secondaryTreeId = 'CUNNING';
      runePageId = 'ad_pen_bruiser';
    } else if (WARLORD_ADCS.has(cid)) {
      primaryTreeId = 'FEROCITY';
      keystoneId = 'warlords_bloodlust';
      secondaryTreeId = 'CUNNING';
      runePageId = 'ad_as_standard';
    } else {
      primaryTreeId = 'FEROCITY';
      keystoneId = 'fervor_of_battle';
      secondaryTreeId = 'CUNNING';
      runePageId = 'ad_as_standard';
    }
  } else if (role === 'Top') {
    spells = ['Flash', 'Teleport'];
    if (TANK_TOPS.has(cid) || tacticalClass.includes('tank') || activeForm.includes('坦克')) {
      primaryTreeId = 'RESOLVE';
      keystoneId = 'grasp_of_the_undying';
      secondaryTreeId = 'CUNNING';
      runePageId = 'tank_armor_hp';
    } else if (STORMRAIDER_MAGES.has(cid)) {
      primaryTreeId = 'CUNNING';
      keystoneId = 'stormraiders_surge';
      secondaryTreeId = 'RESOLVE';
      runePageId = 'ap_ms_roam';
    } else if (DOT_CHAMPS.has(cid)) {
      primaryTreeId = 'FEROCITY';
      keystoneId = 'deathfire_touch';
      secondaryTreeId = 'CUNNING';
      runePageId = 'ap_mpen_cdr';
    } else if (AD_PEN_BRUISERS.has(cid)) {
      primaryTreeId = 'CUNNING';
      keystoneId = 'thunderlords_decree';
      secondaryTreeId = 'FEROCITY';
      runePageId = 'ad_pen_bruiser';
    } else if (cid === 'Kennen' || cid === 'Lissandra' || cid === 'Lulu' || tacticalClass.includes('mage')) {
      primaryTreeId = 'CUNNING';
      keystoneId = 'thunderlords_decree';
      secondaryTreeId = 'FEROCITY';
      runePageId = 'ap_mpen_cdr';
    } else {
      primaryTreeId = 'FEROCITY';
      keystoneId = 'fervor_of_battle';
      secondaryTreeId = 'RESOLVE';
      runePageId = 'ad_as_standard';
    }
  } else if (role === 'Mid') {
    if (GHOST_MIDS.has(cid)) {
      spells = ['Flash', 'Ghost'];
    } else if (IGNITE_MIDS.has(cid)) {
      spells = ['Flash', 'Ignite'];
    } else {
      spells = ['Flash', 'Teleport'];
    }

    if (STORMRAIDER_MAGES.has(cid)) {
      primaryTreeId = 'CUNNING';
      keystoneId = 'stormraiders_surge';
      secondaryTreeId = 'FEROCITY';
      runePageId = 'ap_ms_roam';
    } else if (DOT_CHAMPS.has(cid)) {
      primaryTreeId = 'FEROCITY';
      keystoneId = 'deathfire_touch';
      secondaryTreeId = 'CUNNING';
      runePageId = cid === 'Varus' ? 'ad_pen_bruiser' : 'ap_mpen_cdr';
    } else if (AD_MIDS.has(cid)) {
      primaryTreeId = cid === 'Yasuo' ? 'FEROCITY' : 'CUNNING';
      keystoneId = cid === 'Yasuo' ? 'fervor_of_battle' : 'thunderlords_decree';
      secondaryTreeId = cid === 'Yasuo' ? 'RESOLVE' : 'FEROCITY';
      runePageId = cid === 'Yasuo' || cid === 'Corki' ? 'ad_as_standard' : 'ad_pen_bruiser';
    } else {
      primaryTreeId = 'CUNNING';
      keystoneId = 'thunderlords_decree';
      secondaryTreeId = 'FEROCITY';
      runePageId = ROAM_MS_MAGES.has(cid) ? 'ap_ms_roam' : 'ap_mpen_cdr';
    }
  } else if (role === 'Support') {
    spells = IGNITE_SUPPORTS.has(cid) ? ['Flash', 'Ignite'] : ['Flash', 'Exhaust'];
    if (ENCHANTER_SUPPORTS.has(cid)) {
      primaryTreeId = 'CUNNING';
      keystoneId = 'windspeakers_blessing';
      secondaryTreeId = 'RESOLVE';
      runePageId = 'sup_utility_gp';
    } else if (MAGE_SUPPORTS.has(cid)) {
      primaryTreeId = 'CUNNING';
      keystoneId = 'thunderlords_decree';
      secondaryTreeId = 'FEROCITY';
      runePageId = 'sup_utility_gp';
    } else {
      primaryTreeId = 'RESOLVE';
      keystoneId = 'bond_of_stone';
      secondaryTreeId = 'CUNNING';
      runePageId = 'sup_utility_gp';
    }
  }

  return {
    season: schema.season,
    systemType: schema.systemType,
    spells,
    primaryTreeId,
    keystoneId,
    secondaryTreeId,
    runePageId,
    customized: false,
  };
}

function getSlotOrNull(board, side, slotIdx) {
  if (!board?.slots?.[side]) return null;
  const idx = Number(slotIdx);
  if (!Number.isInteger(idx) || idx < 0 || idx >= board.slots[side].length) return null;
  return board.slots[side][idx];
}

/**
 * 当棋盘进入 SWAP 或 COMPLETE 时，为尚未初始化 loadout 的 10 个槽位补齐默认配置
 * 绝不覆盖玩家已手动调整的槽位。
 */
export function ensureBoardLoadouts(board) {
  if (!board?.slots) return board;
  if (board.phase !== 'SWAP' && board.phase !== 'COMPLETE') return board;
  const stage = board.stagePool?.stage;
  const byId = board.stagePool?.byId || {};
  for (const side of ['BLUE', 'RED']) {
    const list = board.slots[side];
    if (!Array.isArray(list)) continue;
    for (const slot of list) {
      if (!slot.loadout) {
        const champ = slot.lockedChampId ? byId[slot.lockedChampId] : null;
        slot.loadout = createDefaultSlotLoadout(slot, stage, champ);
      }
    }
  }
  return board;
}

/**
 * 设置 D / F 召唤师技能；若目标技能已在另一键位，自动互换确保 D ≠ F
 */
export function setSlotSummonerSpell(board, side, slotIdx, slotKey, spellId) {
  const slot = getSlotOrNull(board, side, slotIdx);
  if (!slot || !Object.hasOwn(SUMMONER_SPELLS_BY_ID, spellId)) return null;
  const key = String(slotKey || 'D').toUpperCase();
  if (key !== 'D' && key !== 'F') return null;

  if (!slot.loadout) {
    const champ = slot.lockedChampId ? board.stagePool?.byId?.[slot.lockedChampId] : null;
    slot.loadout = createDefaultSlotLoadout(slot, board.stagePool?.stage, champ);
  }

  const targetIdx = key === 'F' ? 1 : 0;
  const otherIdx = targetIdx === 0 ? 1 : 0;
  const current = Array.isArray(slot.loadout.spells) && slot.loadout.spells.length === 2
    ? [...slot.loadout.spells]
    : ['Flash', 'Teleport'];

  if (current[targetIdx] !== spellId) {
    if (current[otherIdx] === spellId) {
      current[otherIdx] = current[targetIdx];
      current[targetIdx] = spellId;
    } else {
      current[targetIdx] = spellId;
    }
  }

  slot.loadout.spells = current;
  slot.loadout.customized = true;
  return slot.loadout;
}

/**
 * 一键互换 D / F 召唤师技能
 */
export function swapSlotSummonerSpells(board, side, slotIdx) {
  const slot = getSlotOrNull(board, side, slotIdx);
  if (!slot) return null;
  if (!slot.loadout) {
    const champ = slot.lockedChampId ? board.stagePool?.byId?.[slot.lockedChampId] : null;
    slot.loadout = createDefaultSlotLoadout(slot, board.stagePool?.stage, champ);
  }
  const [d, f] = slot.loadout.spells || ['Flash', 'Teleport'];
  slot.loadout.spells = [f, d];
  slot.loadout.customized = true;
  return slot.loadout;
}

/**
 * 安全更新主系、基石、副系、大小符文与经典符文页（保证主副系不冲突、基石归属当前主系、副系 2 枚必属不同行）
 */
export function updateSlotRuneConfig(board, side, slotIdx, patch = {}) {
  const slot = getSlotOrNull(board, side, slotIdx);
  if (!slot || !patch || typeof patch !== 'object') return null;
  const stage = board.stagePool?.stage;
  if (!slot.loadout) {
    const champ = slot.lockedChampId ? board.stagePool?.byId?.[slot.lockedChampId] : null;
    slot.loadout = createDefaultSlotLoadout(slot, stage, champ);
  }

  const schema = getLoadoutSchemaForStage(stage);
  const trees = schema.trees || [];
  const treeById = Object.fromEntries(trees.map((t) => [t.id, t]));
  const loadout = slot.loadout;
  const reforged = isReforgedSchema(schema);

  const nextPrimaryTreeId = patch.primaryTreeId || patch.primaryTree;
  const nextKeystoneId = patch.keystoneId || patch.keystone;
  const nextSecondaryTreeId = patch.secondaryTreeId || patch.secondaryTree;

  if (nextPrimaryTreeId && Object.hasOwn(treeById, nextPrimaryTreeId)) {
    const changedPrimary = loadout.primaryTreeId !== nextPrimaryTreeId;
    loadout.primaryTreeId = nextPrimaryTreeId;
    const primaryTree = treeById[loadout.primaryTreeId];
    const hasKeystone = primaryTree.keystones.some((k) => k.id === loadout.keystoneId);
    if (!hasKeystone) {
      loadout.keystoneId = primaryTree.keystones[0]?.id || loadout.keystoneId;
    }
    if (reforged && changedPrimary) {
      loadout.primaryMinors = normalizePrimaryMinors(primaryTree, []);
    }
    if (loadout.secondaryTreeId === loadout.primaryTreeId) {
      const alt = trees.find((t) => t.id !== loadout.primaryTreeId);
      if (alt) {
        loadout.secondaryTreeId = alt.id;
        if (reforged) {
          loadout.secondaryMinors = normalizeSecondaryMinors(alt, []);
        }
      }
    }
  }

  if (nextKeystoneId) {
    const ownerTree = trees.find((t) => t.keystones.some((k) => k.id === nextKeystoneId));
    if (ownerTree) {
      const changedPrimary = loadout.primaryTreeId !== ownerTree.id;
      loadout.keystoneId = nextKeystoneId;
      loadout.primaryTreeId = ownerTree.id;
      if (reforged && changedPrimary) {
        loadout.primaryMinors = normalizePrimaryMinors(ownerTree, []);
      }
      if (loadout.secondaryTreeId === ownerTree.id) {
        const alt = trees.find((t) => t.id !== ownerTree.id);
        if (alt) {
          loadout.secondaryTreeId = alt.id;
          if (reforged) {
            loadout.secondaryMinors = normalizeSecondaryMinors(alt, []);
          }
        }
      }
    }
  }

  if (
    nextSecondaryTreeId &&
    Object.hasOwn(treeById, nextSecondaryTreeId) &&
    nextSecondaryTreeId !== loadout.primaryTreeId
  ) {
    const changedSecondary = loadout.secondaryTreeId !== nextSecondaryTreeId;
    loadout.secondaryTreeId = nextSecondaryTreeId;
    if (reforged && changedSecondary) {
      loadout.secondaryMinors = normalizeSecondaryMinors(treeById[nextSecondaryTreeId], []);
    }
  }

  if (reforged) {
    const primaryTree = treeById[loadout.primaryTreeId] || trees[0];
    const secondaryTree = treeById[loadout.secondaryTreeId] || trees.find((t) => t.id !== primaryTree?.id);

    if (Array.isArray(patch.primaryMinors)) {
      loadout.primaryMinors = normalizePrimaryMinors(primaryTree, patch.primaryMinors);
    } else {
      loadout.primaryMinors = normalizePrimaryMinors(primaryTree, loadout.primaryMinors);
    }

    if (patch.primaryMinor && typeof patch.primaryMinor === 'object') {
      const rowIdx = Number(patch.primaryMinor.row);
      const runeId = patch.primaryMinor.runeId;
      const targetRow = primaryTree?.minorRows?.[rowIdx];
      if (targetRow && targetRow.some((r) => r.id === runeId)) {
        const updated = [...loadout.primaryMinors];
        updated[rowIdx] = runeId;
        loadout.primaryMinors = updated;
      }
    }

    if (Array.isArray(patch.secondaryMinors)) {
      loadout.secondaryMinors = normalizeSecondaryMinors(secondaryTree, patch.secondaryMinors);
    } else {
      loadout.secondaryMinors = normalizeSecondaryMinors(secondaryTree, loadout.secondaryMinors);
    }

    if (patch.secondaryMinor && typeof patch.secondaryMinor === 'object') {
      const rowIdx = Number(patch.secondaryMinor.row);
      const runeId = patch.secondaryMinor.runeId;
      const targetRow = secondaryTree?.minorRows?.[rowIdx];
      if (targetRow && targetRow.some((r) => r.id === runeId)) {
        const currentEntries = [];
        const usedRows = new Set();
        for (const existingId of loadout.secondaryMinors || []) {
          let r = findMinorRowInTree(secondaryTree, existingId);
          if (r !== -1 && usedRows.has(r)) {
            r = secondaryTree.minorRows.findIndex((row, idx) => !usedRows.has(idx) && row.some((item) => item.id === existingId));
          }
          if (r !== -1 && !usedRows.has(r)) {
            currentEntries.push({ row: r, id: existingId });
            usedRows.add(r);
          }
        }
        const sameRowIdx = currentEntries.findIndex((entry) => entry.row === rowIdx);
        if (sameRowIdx !== -1) {
          currentEntries[sameRowIdx] = { row: rowIdx, id: runeId };
        } else if (currentEntries.length >= 2) {
          currentEntries.shift();
          currentEntries.push({ row: rowIdx, id: runeId });
        } else {
          currentEntries.push({ row: rowIdx, id: runeId });
        }
        loadout.secondaryMinors = normalizeSecondaryMinors(
          secondaryTree,
          currentEntries.map((e) => e.id),
          currentEntries.map((e) => e.row),
        );
      }
    }

    if (schema.hasStatShards) {
      let nextShards = normalizeStatShards(loadout.statShards || loadout.runes?.statShards);
      if (Array.isArray(patch.statShards)) {
        nextShards = S9_STAT_SHARD_ROWS.map((row, idx) => {
          const candidate = patch.statShards[idx];
          return candidate && row.options.some((opt) => opt.id === candidate)
            ? candidate
            : nextShards[idx];
        });
      }
      const singleRow = patch.statShardRow !== undefined
        ? Number(patch.statShardRow)
        : (patch.statShard && typeof patch.statShard === 'object' ? Number(patch.statShard.row) : NaN);
      const singleShardId = patch.statShardId !== undefined
        ? patch.statShardId
        : (patch.statShard && typeof patch.statShard === 'object' ? patch.statShard.shardId : undefined);
      if (Number.isInteger(singleRow) && singleRow >= 0 && singleRow < S9_STAT_SHARD_ROWS.length && singleShardId) {
        const rowDef = S9_STAT_SHARD_ROWS[singleRow];
        if (rowDef.options.some((opt) => opt.id === singleShardId)) {
          nextShards = [...nextShards];
          nextShards[singleRow] = singleShardId;
        }
      }
      loadout.statShards = nextShards;
    }

    loadout.runePageId = null;
    syncReforgedRunesField(loadout, schema.hasStatShards);
  } else if (patch.runePageId && schema.runePages.some((p) => p.id === patch.runePageId)) {
    loadout.runePageId = patch.runePageId;
  }

  loadout.customized = true;
  return loadout;
}

/**
 * 将单个槽位重置为当前分路/英雄的智能推荐配置
 */
export function resetSlotLoadout(board, side, slotIdx) {
  const slot = getSlotOrNull(board, side, slotIdx);
  if (!slot) return null;
  const champ = slot.lockedChampId ? board.stagePool?.byId?.[slot.lockedChampId] : null;
  slot.loadout = createDefaultSlotLoadout(slot, board.stagePool?.stage, champ);
  return slot.loadout;
}

/**
 * 解析 loadout 对应的中文标签细节（内部复用）
 */
export function resolveLoadoutLabels(loadout, stage) {
  if (!loadout) return null;
  const schema = getLoadoutSchemaForStage(stage);
  const spellD = SUMMONER_SPELLS_BY_ID[loadout.spells?.[0]] || SUMMONER_SPELLS_BY_ID.Flash;
  const spellF = SUMMONER_SPELLS_BY_ID[loadout.spells?.[1]] || SUMMONER_SPELLS_BY_ID.Teleport;
  const primaryTree = schema.trees.find((t) => t.id === (loadout.primaryTreeId || loadout.runes?.primaryTree)) || schema.trees[0];
  const keystone = primaryTree?.keystones.find((k) => k.id === (loadout.keystoneId || loadout.runes?.keystone)) || primaryTree?.keystones[0];
  const secondaryTree = schema.trees.find((t) => t.id === (loadout.secondaryTreeId || loadout.runes?.secondaryTree))
    || schema.trees.find((t) => t.id !== primaryTree?.id);
  const runePage = schema.runePages.find((p) => p.id === loadout.runePageId) || schema.runePages[0] || null;

  let primaryMinors = [];
  let secondaryMinors = [];
  let statShards = [];
  let pathBonus = '';

  if (isReforgedSchema(schema)) {
    const rawPrimary = loadout.primaryMinors || loadout.runes?.primaryMinors || [];
    const normPrimaryIds = normalizePrimaryMinors(primaryTree, rawPrimary);
    primaryMinors = normPrimaryIds.map((id, rowIdx) => {
      const found = primaryTree?.minorRows?.[rowIdx]?.find((r) => r.id === id);
      return found ? { ...found, row: rowIdx } : { id, nameCn: id, row: rowIdx };
    });

    const rawSecondary = loadout.secondaryMinors || loadout.runes?.secondaryMinors || [];
    const normSecondaryIds = normalizeSecondaryMinors(secondaryTree, rawSecondary);
    const usedSecRows = new Set();
    secondaryMinors = normSecondaryIds.map((id) => {
      let rowIdx = findMinorRowInTree(secondaryTree, id);
      if (rowIdx !== -1 && usedSecRows.has(rowIdx)) {
        rowIdx = secondaryTree.minorRows.findIndex((row, idx) => !usedSecRows.has(idx) && row.some((item) => item.id === id));
      }
      if (rowIdx !== -1) usedSecRows.add(rowIdx);
      const found = rowIdx !== -1 ? secondaryTree.minorRows[rowIdx].find((r) => r.id === id) : null;
      return found ? { ...found, row: rowIdx } : { id, nameCn: id, row: rowIdx };
    });

    if (schema.hasStatShards) {
      const normShardIds = normalizeStatShards(loadout.statShards || loadout.runes?.statShards);
      statShards = normShardIds.map((id, rowIdx) => {
        const rowDef = S9_STAT_SHARD_ROWS[rowIdx];
        const found = rowDef?.options.find((opt) => opt.id === id) || rowDef?.options[0];
        return {
          row: rowIdx,
          rowId: rowDef?.id || '',
          rowLabelCn: rowDef?.labelCn || '',
          id: found?.id || id,
          nameCn: found?.nameCn || id,
          shortCn: found?.shortCn || found?.nameCn || id,
        };
      });
    } else if (schema.systemType === 'runes_s8') {
      pathBonus = resolveS8PathBonus(primaryTree?.id, secondaryTree?.id);
    }
  }

  return {
    schema,
    spellD,
    spellF,
    primaryTree,
    keystone,
    primaryMinors,
    secondaryTree,
    secondaryMinors,
    statShards,
    pathBonus,
    runePage,
  };
}

/**
 * 输出简洁人类可读摘要
 * - S6/S7：闪现+惩戒 · 坚决(时光之力)/诡诈 · 打野刷野攻速页
 * - S8：闪现+引燃 · 主宰(电刑:猛然冲击/眼球收集器/贪欲猎手) / 巫术(法力流系带/焦灼)
 * - S9：闪现+治疗 · 精密(强攻:凯旋/传说：血统/致命一击) / 启迪(神奇之鞋/饼干配送) · 碎片: +10%攻速/+9适应之力/+6护甲
 */
export function formatSlotLoadoutSummary(loadout, stage) {
  const labels = resolveLoadoutLabels(loadout, stage);
  if (!labels) return '';
  const spellPart = `${labels.spellD.nameCn}+${labels.spellF.nameCn}`;
  if (isReforgedSchema(labels.schema)) {
    const pMinors = labels.primaryMinors.map((r) => r.nameCn).filter(Boolean).join('/');
    const sMinors = labels.secondaryMinors.map((r) => r.nameCn).filter(Boolean).join('/');
    const primaryPart = `${labels.primaryTree?.nameCn || ''}(${labels.keystone?.nameCn || ''}${pMinors ? `:${pMinors}` : ''})`;
    const secondaryPart = `${labels.secondaryTree?.nameCn || ''}(${sMinors})`;
    if (labels.schema.hasStatShards && labels.statShards?.length === 3) {
      const shardPart = `碎片: ${labels.statShards.map((s) => s.shortCn || s.nameCn).join('/')}`;
      return `${spellPart} · ${primaryPart} / ${secondaryPart} · ${shardPart}`;
    }
    return `${spellPart} · ${primaryPart} / ${secondaryPart}`;
  }
  const treePart = `${labels.primaryTree?.nameCn || ''}(${labels.keystone?.nameCn || ''})/${labels.secondaryTree?.nameCn || ''}`;
  const runePart = labels.runePage?.nameCn || '';
  return [spellPart, treePart, runePart].filter(Boolean).join(' · ');
}

/**
 * 输出酒馆指令内嵌格式
 * - S6/S7：[技能: 闪现+惩戒｜天赋符文: 坚决·时光之力 / 诡诈 · 打野刷野攻速页]
 * - S8：[技能: 闪现+引燃｜天赋符文: 主宰(电刑:猛然冲击/眼球收集器/贪欲猎手) / 巫术(法力流系带/焦灼)]
 * - S9：[技能: 闪现+治疗｜天赋符文: 精密(强攻:凯旋/传说：血统/致命一击) / 启迪(神奇之鞋/饼干配送)｜碎片: +10%攻速/+9适应之力/+6护甲]
 */
export function formatSlotLoadoutDirective(loadout, stage) {
  const labels = resolveLoadoutLabels(loadout, stage);
  if (!labels) return '';
  const spellPart = `${labels.spellD.nameCn}+${labels.spellF.nameCn}`;
  if (isReforgedSchema(labels.schema)) {
    const pMinors = labels.primaryMinors.map((r) => r.nameCn).filter(Boolean).join('/');
    const sMinors = labels.secondaryMinors.map((r) => r.nameCn).filter(Boolean).join('/');
    const primaryPart = `${labels.primaryTree?.nameCn || ''}(${labels.keystone?.nameCn || ''}${pMinors ? `:${pMinors}` : ''})`;
    const secondaryPart = `${labels.secondaryTree?.nameCn || ''}(${sMinors})`;
    if (labels.schema.hasStatShards && labels.statShards?.length === 3) {
      const shardPart = `碎片: ${labels.statShards.map((s) => s.shortCn || s.nameCn).join('/')}`;
      return `[技能: ${spellPart}｜天赋符文: ${primaryPart} / ${secondaryPart}｜${shardPart}]`;
    }
    return `[技能: ${spellPart}｜天赋符文: ${primaryPart} / ${secondaryPart}]`;
  }
  const masteryPart = `${labels.primaryTree?.nameCn || ''}·${labels.keystone?.nameCn || ''} / ${labels.secondaryTree?.nameCn || ''}`;
  const runePart = labels.runePage?.nameCn ? ` · ${labels.runePage.nameCn}` : '';
  return `[技能: ${spellPart}｜天赋符文: ${masteryPart}${runePart}]`;
}

/**
 * AI 配装协议只允许修改符文/天赋，不包含召唤师技能或其他棋盘状态。
 */
export function getRuneProposalRequirements(stage) {
  const schema = getLoadoutSchemaForStage(stage);
  const reforged = isReforgedSchema(schema);
  const fields = ['primaryTreeId', 'keystoneId', 'secondaryTreeId'];
  if (reforged) fields.push('primaryMinors', 'secondaryMinors');
  else fields.push('runePageId');
  if (schema.hasStatShards) fields.push('statShards');
  return { schema, reforged, fields };
}

function pickRuneProposalFields(loadout, requirements) {
  const { reforged, schema } = requirements;
  const result = {
    primaryTreeId: loadout?.primaryTreeId || loadout?.runes?.primaryTree || '',
    keystoneId: loadout?.keystoneId || loadout?.runes?.keystone || '',
    secondaryTreeId: loadout?.secondaryTreeId || loadout?.runes?.secondaryTree || '',
  };
  if (reforged) {
    result.primaryMinors = [...(loadout?.primaryMinors || loadout?.runes?.primaryMinors || [])];
    result.secondaryMinors = [...(loadout?.secondaryMinors || loadout?.runes?.secondaryMinors || [])];
    if (schema.hasStatShards) result.statShards = [...(loadout?.statShards || loadout?.runes?.statShards || [])];
  } else {
    result.runePageId = loadout?.runePageId || '';
  }
  return result;
}

function proposalIsStringArray(value, length) {
  return Array.isArray(value)
    && value.length === length
    && value.every((item) => typeof item === 'string' && item.length > 0 && item.length <= 64);
}

/**
 * 严格校验并应用 AI 的符文/天赋建议。
 * 调用者负责确认目标只能是当前选中的己方选手；本函数再次校验完整字段、当期合法性与实际生效结果。
 */
export function applyTacticalRuneProposal(board, side, slotIdx, patch) {
  const slot = getSlotOrNull(board, side, slotIdx);
  if (!slot) return { ok: false, error: '找不到当前选手。' };
  if (!slot.lockedChampId) return { ok: false, error: '当前选手尚未锁定英雄，不能应用配装。' };
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    return { ok: false, error: 'AI 配装建议格式无效。' };
  }
  const stage = board.stagePool?.stage;
  const requirements = getRuneProposalRequirements(stage);
  const { schema, reforged, fields } = requirements;
  const unknownFields = Object.keys(patch).filter((key) => !fields.includes(key));
  if (unknownFields.length) {
    return {
      ok: false,
      error: `AI 建议包含无权调整的字段：${unknownFields.join('、')}。只能调整当前选手的符文/天赋。`,
    };
  }
  const missingFields = fields.filter((key) => !Object.hasOwn(patch, key));
  if (missingFields.length) {
    return { ok: false, error: `AI 建议字段不完整，缺少：${missingFields.join('、')}。` };
  }
  for (const key of ['primaryTreeId', 'keystoneId', 'secondaryTreeId']) {
    if (typeof patch[key] !== 'string' || !patch[key] || patch[key].length > 64) {
      return { ok: false, error: `AI 建议中的 ${key} 无效。` };
    }
  }
  const trees = schema.trees || [];
  const primaryTree = trees.find((tree) => tree.id === patch.primaryTreeId);
  const secondaryTree = trees.find((tree) => tree.id === patch.secondaryTreeId);
  if (!primaryTree || !secondaryTree) return { ok: false, error: 'AI 建议使用了当前赛季不存在的符文系。' };
  if (primaryTree.id === secondaryTree.id) return { ok: false, error: '主系和副系不能相同。' };
  if (!primaryTree.keystones.some((keystone) => keystone.id === patch.keystoneId)) {
    return { ok: false, error: 'AI 建议的基石不属于所选主系。' };
  }

  if (reforged) {
    const primaryRows = primaryTree.minorRows || [];
    if (!proposalIsStringArray(patch.primaryMinors, primaryRows.length)) {
      return { ok: false, error: 'AI 建议的主系小符文数量或格式无效。' };
    }
    for (let rowIdx = 0; rowIdx < primaryRows.length; rowIdx += 1) {
      if (!primaryRows[rowIdx].some((rune) => rune.id === patch.primaryMinors[rowIdx])) {
        return { ok: false, error: `AI 建议的主系第 ${rowIdx + 1} 行小符文不合法。` };
      }
    }
    if (!proposalIsStringArray(patch.secondaryMinors, 2) || new Set(patch.secondaryMinors).size !== 2) {
      return { ok: false, error: 'AI 建议的副系必须选择两枚不同的小符文。' };
    }
    const secondaryRows = secondaryTree.minorRows || [];
    const selectedRows = patch.secondaryMinors.map((id) => secondaryRows.findIndex((row) => row.some((rune) => rune.id === id)));
    if (selectedRows.includes(-1) || new Set(selectedRows).size !== 2) {
      return { ok: false, error: 'AI 建议的副系小符文必须来自不同的合法行。' };
    }
    if (schema.hasStatShards) {
      if (!proposalIsStringArray(patch.statShards, 3)) {
        return { ok: false, error: 'AI 建议的属性碎片数量或格式无效。' };
      }
      for (let rowIdx = 0; rowIdx < 3; rowIdx += 1) {
        if (!S9_STAT_SHARD_ROWS[rowIdx].options.some((option) => option.id === patch.statShards[rowIdx])) {
          return { ok: false, error: `AI 建议的第 ${rowIdx + 1} 行属性碎片不合法。` };
        }
      }
    }
  } else if (!schema.runePages.some((page) => page.id === patch.runePageId)) {
    return { ok: false, error: 'AI 建议的经典符文页不存在于当前赛季。' };
  }

  const champ = slot.lockedChampId ? board.stagePool?.byId?.[slot.lockedChampId] : null;
  const before = structuredClone(slot.loadout || createDefaultSlotLoadout(slot, stage, champ));
  const draftBoard = {
    stagePool: board.stagePool,
    slots: {
      ...board.slots,
      [side]: board.slots[side].map((item, idx) => (idx === slotIdx ? { ...slot, loadout: structuredClone(before) } : item)),
    },
  };
  const applied = updateSlotRuneConfig(draftBoard, side, slotIdx, patch);
  if (!applied) return { ok: false, error: 'AI 建议无法应用到当前选手。' };
  const actual = pickRuneProposalFields(applied, requirements);
  const desired = Object.fromEntries(fields.map((key) => [key, patch[key]]));
  if (JSON.stringify(actual) !== JSON.stringify(desired)) {
    return { ok: false, error: 'AI 建议不符合当前赛季的符文规则，未修改当前选手。' };
  }
  if (JSON.stringify(applied.spells) !== JSON.stringify(before.spells)) {
    return { ok: false, error: 'AI 建议不得修改召唤师技能。' };
  }
  if (JSON.stringify(pickRuneProposalFields(before, requirements)) === JSON.stringify(actual)) {
    return { ok: false, error: 'AI 建议与当前选手的符文配置相同，无需应用。' };
  }

  slot.loadout = applied;
  const fullSummary = formatSlotLoadoutSummary(applied, stage);
  const runeSummary = fullSummary.split(' · ').slice(1).join(' · ');
  return { ok: true, before, after: applied, summary: fullSummary, runeSummary };
}
