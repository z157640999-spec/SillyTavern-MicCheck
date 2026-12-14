import { SYSTEM_PATCH_EVENTS, clientPatch, patchDay } from './rift_patches.js';
export { SYSTEM_PATCH_EVENTS };

/**
 * 时间轴总控引擎 (Timeline & Era Meta Engine)
 * 职责：
 * 1. 管理 S6–S9 共 24 个赛事阶段的时间节点切换；
 * 2. 控制赛场英雄出场时间（精确到日历上线日 / 赛场解禁日 / 赛事锁版本窗口：未上线隐藏 / 冷却或官方规则禁用置灰 / 正常可用）与重做当期技能形态；
 * 3. 提供当前阶段的各位置英雄 T 度表（含核弹级高优 T0+）；
 * 4. 输出当前阶段的真实赛场 BP 回合序列（S6 经典 6-Ban 16名额 vs S7–S9 两阶段 10-Ban 20名额）。
 */

export function patchToOrdinal(patchStr) {
  if (typeof patchStr === 'number') return patchStr;
  const [maj, min] = String(patchStr).replace(/b$/, '').split('.').map(Number);
  return maj * 100 + (min || 0) + (String(patchStr).endsWith('b') ? 0.5 : 0);
}

// S6–S9（2016–2019）新英雄上线、赛场解禁、重做与官方赛事禁用时间轴（唯一事实源）
export const CHAMPION_TIMELINE_EVENTS = [
  // ==================== S6 (2016) 新英雄 ====================
  { id: 'Jhin', nameCn: '烬', season: 'S6', patch: '6.2', type: 'NEW_RELEASE', date: '2016-02-01', unlockDate: '2016-02-15', note: '6.2 客户端上线（2016-02-15 随 6.3 补丁周期赛场解禁）' },
  { id: 'Jhin', nameCn: '烬', season: 'S6', patch: '6.3', type: 'PRO_UNLOCK', date: '2016-02-15', note: '戏命师·烬 职业赛场正式解禁（LPL 春季赛可用）' },
  { id: 'AurelionSol', nameCn: '奥瑞利安·索尔', season: 'S6', patch: '6.6', type: 'NEW_RELEASE', date: '2016-03-24', unlockDate: '2016-04-07', note: '6.6 客户端上线（2016-04-07 随 6.7 补丁周期赛场解禁）' },
  { id: 'AurelionSol', nameCn: '奥瑞利安·索尔', season: 'S6', patch: '6.7', type: 'PRO_UNLOCK', date: '2016-04-07', note: '铸星龙王 职业赛场正式解禁（S6 春季季后赛可用）' },
  { id: 'Taliyah', nameCn: '塔莉垭', season: 'S6', patch: '6.10', type: 'NEW_RELEASE', date: '2016-05-18', unlockDate: '2016-06-01', note: '6.10 客户端上线（2016 上海 MSI 6.8 版本尚未发布）' },
  { id: 'Taliyah', nameCn: '塔莉垭', season: 'S6', patch: '6.11', type: 'PRO_UNLOCK', date: '2016-06-01', note: '岩雀 职业赛场正式解禁（LPL 夏季赛可用）' },
  { id: 'Kled', nameCn: '克烈', season: 'S6', patch: '6.16', type: 'NEW_RELEASE', date: '2016-08-10', unlockDate: '2016-08-24', note: '6.16 客户端上线（2016-08-24 随 6.17 补丁周期赛场解禁）' },
  { id: 'Kled', nameCn: '克烈', season: 'S6', patch: '6.17', type: 'PRO_UNLOCK', date: '2016-08-24', note: '暴怒骑士·克烈 职业赛场正式解禁' },
  { id: 'Ivern', nameCn: '艾翁', season: 'S6', patch: '6.20', type: 'NEW_RELEASE', date: '2016-10-05', unlockDate: '2016-10-19', note: '6.20 客户端上线（S6 全球总决赛 6.18 版本尚未上线）' },
  { id: 'Ivern', nameCn: '艾翁', season: 'S6', patch: '6.21', type: 'PRO_UNLOCK', date: '2016-10-19', note: '翠神·艾翁 职业赛场解禁（S6 世界赛期间版本锁定 6.18 不可用）' },
  { id: 'Camille', nameCn: '卡蜜尔', season: 'S6', patch: '6.24', type: 'NEW_RELEASE', date: '2016-12-07', unlockDate: '2016-12-21', note: '6.24 客户端上线（2016-12-21 解禁，S7 春季赛起正式登场）' },
  { id: 'Camille', nameCn: '卡蜜尔', season: 'S6', patch: '6.24', type: 'PRO_UNLOCK', date: '2016-12-21', note: '青钢影·卡蜜尔 职业赛场解禁' },

  // ==================== S7 (2017) 新英雄 ====================
  { id: 'Xayah', nameCn: '霞', season: 'S7', patch: '7.8', type: 'NEW_RELEASE', date: '2017-04-19', unlockDate: '2017-05-22', note: '7.8 与洛同日上线；2017 巴西 MSI 7.8 版本官方全程禁用' },
  { id: 'Rakan', nameCn: '洛', season: 'S7', patch: '7.8', type: 'NEW_RELEASE', date: '2017-04-19', unlockDate: '2017-05-22', note: '7.8 与霞同日上线；2017 巴西 MSI 7.8 版本官方全程禁用' },
  { id: 'Xayah', nameCn: '霞', season: 'S7', patch: '7.10', type: 'PRO_UNLOCK', date: '2017-05-22', note: '逆羽·霞 MSI 结束后正式解禁（LPL 夏季赛起可用）' },
  { id: 'Rakan', nameCn: '洛', season: 'S7', patch: '7.10', type: 'PRO_UNLOCK', date: '2017-05-22', note: '幻翎·洛 MSI 结束后正式解禁（LPL 夏季赛起可用）' },
  { id: 'Kayn', nameCn: '凯隐', season: 'S7', patch: '7.14', type: 'NEW_RELEASE', date: '2017-07-12', unlockDate: '2017-07-26', note: '7.14 客户端上线（2017-07-26 随 7.15 补丁周期赛场解禁）' },
  { id: 'Kayn', nameCn: '凯隐', season: 'S7', patch: '7.15', type: 'PRO_UNLOCK', date: '2017-07-26', note: '影流之镰·凯隐 职业赛场正式解禁' },
  { id: 'Ornn', nameCn: '奥恩', season: 'S7', patch: '7.17', type: 'NEW_RELEASE', date: '2017-08-23', unlockDate: '2017-11-05', note: '7.17 客户端上线；S7 全球总决赛 7.18 版本官方全程禁用' },
  { id: 'Ornn', nameCn: '奥恩', season: 'S7', patch: '7.21', type: 'PRO_UNLOCK', date: '2017-11-05', note: '山隐之焰·奥恩 S7 世界赛落幕后全面解禁' },
  { id: 'Zoe', nameCn: '佐伊', season: 'S7', patch: '7.23', type: 'NEW_RELEASE', date: '2017-11-21', unlockDate: '2017-12-05', note: '7.23 客户端上线（2017-12-05 解禁，S8 春季赛起正式登场）' },
  { id: 'Zoe', nameCn: '佐伊', season: 'S7', patch: '7.23', type: 'PRO_UNLOCK', date: '2017-12-05', note: '暮光星灵·佐伊 职业赛场解禁' },

  // ==================== S8 (2018) 新英雄 ====================
  { id: 'Kaisa', nameCn: '卡莎', season: 'S8', patch: '8.5', type: 'NEW_RELEASE', date: '2018-03-07', unlockDate: '2018-03-21', note: '8.5 客户端上线（2018-03-21 随 8.6 补丁周期赛场解禁）' },
  { id: 'Kaisa', nameCn: '卡莎', season: 'S8', patch: '8.6', type: 'PRO_UNLOCK', date: '2018-03-21', note: '虚空之女·卡莎 职业赛场正式解禁（LPL 春季赛后半段可用）' },
  { id: 'Pyke', nameCn: '派克', season: 'S8', patch: '8.11', type: 'NEW_RELEASE', date: '2018-05-31', unlockDate: '2018-06-14', note: '8.11 客户端上线（2018-06-14 随 8.12 补丁周期赛场解禁）' },
  { id: 'Pyke', nameCn: '派克', season: 'S8', patch: '8.12', type: 'PRO_UNLOCK', date: '2018-06-14', note: '血港鬼影·派克 职业赛场正式解禁（LPL 夏季赛可用）' },
  { id: 'Neeko', nameCn: '妮蔻', season: 'S8', patch: '8.24', type: 'NEW_RELEASE', date: '2018-12-05', unlockDate: '2018-12-19', note: '8.24 客户端上线（2018-12-19 解禁，S9 春季赛起正式登场）' },
  { id: 'Neeko', nameCn: '妮蔻', season: 'S8', patch: '8.24', type: 'PRO_UNLOCK', date: '2018-12-19', note: '万花通灵·妮蔻 职业赛场解禁' },

  // ==================== S9 (2019) 新英雄 ====================
  { id: 'Sylas', nameCn: '塞拉斯', season: 'S9', patch: '9.2', type: 'NEW_RELEASE', date: '2019-01-25', unlockDate: '2019-02-08', note: '9.2 客户端上线（2019-02-08 随 9.3 补丁周期赛场解禁）' },
  { id: 'Sylas', nameCn: '塞拉斯', season: 'S9', patch: '9.3', type: 'PRO_UNLOCK', date: '2019-02-08', note: '解脱者·塞拉斯 职业赛场正式解禁（LPL 春季赛年后可用）' },
  { id: 'Yuumi', nameCn: '悠米', season: 'S9', patch: '9.10', type: 'NEW_RELEASE', date: '2019-05-14', unlockDate: '2019-05-28', note: '9.10 客户端上线（2019 台北 MSI 为 9.8 版本，悠米未上线）' },
  { id: 'Yuumi', nameCn: '悠米', season: 'S9', patch: '9.11', type: 'PRO_UNLOCK', date: '2019-05-28', note: '魔法猫咪·悠米 职业赛场正式解禁（LPL 夏季赛起可用）' },
  { id: 'Qiyana', nameCn: '奇亚娜', season: 'S9', patch: '9.13', type: 'NEW_RELEASE', date: '2019-06-28', unlockDate: '2019-07-12', note: '9.13 客户端上线（2019 首尔洲际赛及 9.13 版本官方禁用）' },
  { id: 'Qiyana', nameCn: '奇亚娜', season: 'S9', patch: '9.14', type: 'PRO_UNLOCK', date: '2019-07-12', note: '元素女皇·奇亚娜 洲际赛结束后随 9.14 正式解禁' },
  { id: 'Senna', nameCn: '赛娜', season: 'S9', patch: '9.22', type: 'NEW_RELEASE', date: '2019-11-10', unlockDate: '2019-11-24', note: '9.22 客户端上线（S9 全球总决赛决赛日发布，9.19 世界赛不可用）' },
  { id: 'Senna', nameCn: '赛娜', season: 'S9', patch: '9.23', type: 'PRO_UNLOCK', date: '2019-11-24', note: '涤魂圣枪·赛娜 职业赛场解禁' },
  { id: 'Aphelios', nameCn: '厄斐琉斯', season: 'S9', patch: '9.24', type: 'NEW_RELEASE', date: '2019-12-11', unlockDate: '2019-12-25', note: '9.24 客户端上线（2019-12-25 解禁，S10 季前/春季赛可用）' },
  { id: 'Aphelios', nameCn: '厄斐琉斯', season: 'S9', patch: '9.24', type: 'PRO_UNLOCK', date: '2019-12-25', note: '残月之肃·厄斐琉斯 职业赛场解禁' },

  // ==================== S6–S9 重做英雄（VGU / 职业体系大改） ====================
  { id: 'Shen', nameCn: '慎', season: 'S6', patch: '6.2', type: 'REWORK', date: '2016-01-28', note: 'VGU 重做上线：魂刃剑阵重做（Q 拖拽强化普攻 + W 剑阵格挡普攻）' },
  { id: 'Taric', nameCn: '塔里克', season: 'S6', patch: '6.8', type: 'REWORK', date: '2016-04-20', note: 'VGU 重做上线：宇宙之辉 2.5 秒延迟群体无敌重做' },
  { id: 'Malzahar', affectedIds: ['Malzahar', 'Vladimir', 'Zyra'], nameCn: '玛尔扎哈 / 吸血鬼 / 婕拉等', season: 'S6', patch: '6.9', type: 'REWORK', date: '2016-05-04', note: '6.9 季中法师大改：玛尔扎哈女妖盾、吸血鬼蓄力E、婕拉被动植物海' },
  { id: 'Ryze', nameCn: '瑞兹', season: 'S6', patch: '6.14', type: 'REWORK', date: '2016-07-13', note: 'VGU 重做上线：曲境折跃群体传送开车形态' },
  { id: 'Yorick', nameCn: '约里克', season: 'S6', patch: '6.18', type: 'REWORK', date: '2016-09-08', note: 'VGU 重做上线：牧魂人迷雾室女（S6 全球总决赛 6.18 官方全程禁用）' },
  { id: 'Leblanc', affectedIds: ['Leblanc', 'Rengar'], nameCn: '乐芙兰 / 狮子狗 / 卡特 / 男刀', season: 'S6', patch: '6.22', type: 'REWORK', date: '2016-11-10', note: '6.22 季前赛刺客大改：延迟印记妖姬、游泳Q免控狮子狗' },
  { id: 'Warwick', nameCn: '沃里克', season: 'S7', patch: '7.2', type: 'REWORK', date: '2017-01-25', note: 'VGU 重做上线：祖安怒兽血迹追踪重做' },
  { id: 'Galio', nameCn: '加里奥', season: 'S7', patch: '7.6', type: 'REWORK', date: '2017-03-22', note: 'VGU 重做上线：正义巨像 W 减伤群嘲 + R 半图英雄登场' },
  { id: 'Maokai', affectedIds: ['Maokai', 'Sejuani', 'Zac'], nameCn: '茂凯 / 猪妹 / 扎克', season: 'S7', patch: '7.9', type: 'REWORK', date: '2017-05-03', note: '7.9 季中坦克大改：大树自然之握、猪妹猪皮永冻、扎克打包抓回大招' },
  { id: 'Urgot', nameCn: '厄加特', season: 'S7', patch: '7.15', type: 'REWORK', date: '2017-07-26', note: 'VGU 重做上线：散弹膝盖重装战士 + 处决斩杀大招' },
  { id: 'Evelynn', nameCn: '伊芙琳', season: 'S7', patch: '7.20', type: 'REWORK', date: '2017-10-11', note: 'VGU 重做上线：6 级伪装魅惑斩杀形态（S7 世界赛 7.18 仍为旧版）' },
  { id: 'Swain', nameCn: '斯维因', season: 'S8', patch: '8.3', type: 'REWORK', date: '2018-02-07', note: 'VGU 重做上线：诺克萨斯统领拉魂乌鸦' },
  { id: 'Irelia', nameCn: '艾瑞莉娅', season: 'S8', patch: '8.7', type: 'REWORK', date: '2018-04-04', note: 'VGU 重做上线：完全体刀妹（含 R 缴械与 W 减魔伤）' },
  { id: 'Leblanc', nameCn: '乐芙兰', season: 'S8', patch: '8.8', type: 'REWORK', date: '2018-04-18', note: '8.8 刺客回调：乐芙兰回归瞬发魔影迷踪秒杀形态' },
  { id: 'Aatrox', nameCn: '亚托克斯', season: 'S8', patch: '8.13', type: 'REWORK', date: '2018-06-27', note: 'VGU 重做上线：天神下凡三段 Q 剑锋击飞 + 开 R 复活' },
  { id: 'Akali', nameCn: '阿卡丽', season: 'S8', patch: '8.15', type: 'REWORK', date: '2018-07-31', note: 'VGU 重做上线：霞阵无视防御塔真隐身刺客' },
  { id: 'Nunu', nameCn: '努努和威朗普', season: 'S8', patch: '8.17', type: 'REWORK', date: '2018-08-28', note: 'VGU 重做上线：推雪球强 Gank 节奏打野' },
  { id: 'Ezreal', nameCn: '伊泽瑞尔', season: 'S8', patch: '8.20', type: 'REWORK', date: '2018-10-09', note: 'VGU 重做上线：W 精华跃动标记引爆重做' },
  { id: 'Kayle', nameCn: '凯尔 / 莫甘娜', season: 'S9', patch: '9.5', type: 'REWORK', date: '2019-03-06', note: 'VGU 重做上线：凯尔登神长阶 6/11/16 级进化机制（莫甘娜同步视觉更新）' },
  { id: 'Mordekaiser', nameCn: '莫德凯撒', season: 'S9', patch: '9.12', type: 'REWORK', date: '2019-06-11', note: 'VGU 重做上线：轮回绝境强制 1v1 单挑死界大招' },
  { id: 'Pantheon', nameCn: '潘森', season: 'S9', patch: '9.16', type: 'REWORK', date: '2019-08-16', note: 'VGU 重做上线：E 举盾正面免伤四路摇摆（S9 世界赛 9.19 已解禁）' },
  { id: 'Diana', nameCn: '黛安娜', season: 'S9', patch: '9.24', type: 'REWORK', date: '2019-12-11', note: '玩法重做上线：E 月神冲刺与 R 新月降临技能互换' },

  // ==================== S6–S9 官方赛事禁用（EVENT_DISABLED） ====================
  { id: 'Yorick', nameCn: '约里克', season: 'S6', stageId: 'S6_WORLDS', patch: '6.18', type: 'EVENT_DISABLED', date: '2016-09-29', endDate: '2016-10-29', note: 'S6 全球总决赛（6.18 版本）官方默认全程禁用（6.18 重做刚上线）' },
  { id: 'Xayah', nameCn: '霞', season: 'S7', stageId: 'S7_MSI', patch: '7.8', type: 'EVENT_DISABLED', date: '2017-05-10', endDate: '2017-05-21', note: '2017 巴西 MSI 季中冠军赛（7.8 版本）官方全程禁用' },
  { id: 'Rakan', nameCn: '洛', season: 'S7', stageId: 'S7_MSI', patch: '7.8', type: 'EVENT_DISABLED', date: '2017-05-10', endDate: '2017-05-21', note: '2017 巴西 MSI 季中冠军赛（7.8 版本）官方全程禁用' },
  { id: 'Ornn', nameCn: '奥恩', season: 'S7', stageId: 'S7_WORLDS', patch: '7.18', type: 'EVENT_DISABLED', date: '2017-10-05', endDate: '2017-11-04', note: 'S7 全球总决赛（7.18 版本）官方默认全程禁用' },
  { id: 'Qiyana', nameCn: '奇亚娜', season: 'S9', stageId: 'S9_SUMMER_REG', patch: '9.13', type: 'EVENT_DISABLED', date: '2019-06-28', endDate: '2019-07-11', note: '2019 首尔洲际赛及 9.13 版本赛场禁用，9.14 起正式解禁' },
];

// S6–S9（2016–2019）峡谷三大底层机制分类元数据
export const SYSTEM_PATCH_CATEGORIES = {
  NEUTRAL_OBJECTIVE: {
    id: 'NEUTRAL_OBJECTIVE',
    icon: '🐉',
    label: '中立资源改动',
    shortLabel: '中立资源',
    cls: 'is-sys-neutral',
  },
  TURRET_MECHANIC: {
    id: 'TURRET_MECHANIC',
    icon: '🗼',
    label: '防御塔机制改动',
    shortLabel: '防御塔机制',
    cls: 'is-sys-turret',
  },
  JUNGLE_RESOURCE: {
    id: 'JUNGLE_RESOURCE',
    icon: '🌲',
    label: '野区资源改动',
    shortLabel: '野区资源',
    cls: 'is-sys-jungle',
  },
};

// 国际大赛正赛锁版本窗口：比赛期间比赛服严格锁定指定补丁，比赛日落幕后才进入休赛期最新客户端进度
const LOCKED_TOURNAMENT_PATCH_WINDOWS = [
  { stageId: 'S6_MSI', from: '2016-05-04', to: '2016-05-15', patchOrd: 608 },
  { stageId: 'S6_WORLDS', from: '2016-09-29', to: '2016-10-29', patchOrd: 618 },
  { stageId: 'S7_MSI', from: '2017-05-10', to: '2017-05-21', patchOrd: 708 },
  { stageId: 'S7_WORLDS', from: '2017-09-23', to: '2017-11-04', patchOrd: 718 },
  { stageId: 'S8_MSI', from: '2018-05-11', to: '2018-05-20', patchOrd: 808 },
  { stageId: 'S8_WORLDS', from: '2018-10-01', to: '2018-11-03', patchOrd: 819 },
  { stageId: 'S9_MSI', from: '2019-05-10', to: '2019-05-19', patchOrd: 908 },
  { stageId: 'S9_WORLDS', from: '2019-10-02', to: '2019-11-10', patchOrd: 919 },
];

// 非 VGU 但影响职业 BP 分路/核心机制的精确补丁分水岭（与 champions.json 的 era_forms 一一对应）
export const MECHANIC_FORM_SHIFT_EVENTS = [
  { id: 'Rengar', patch: '8.4', date: '2018-02-22', nameCn: '雷恩加尔', note: 'Q 从范围挥击回调为强化普攻。' },
  { id: 'Akali', patch: '9.3', date: '2019-02-06', nameCn: '阿卡丽', note: '霞阵不能再让她躲过防御塔。' },
  { id: 'Camille', patch: '9.3', date: '2019-02-06', nameCn: '卡蜜尔', note: 'E 不再眩晕普通野怪。' },
  { id: 'Irelia', patch: '9.3', date: '2019-02-06', nameCn: '艾瑞莉娅', note: 'W 不再减免魔法伤害，进一步限制中路线对抗。' },
  { id: 'Aatrox', patch: '9.9', date: '2019-05-01', nameCn: '亚托克斯', note: '开启 R 不再无条件复活，需参与击杀。' },
  { id: 'Zac', patch: '9.11', date: '2019-05-30', nameCn: '扎克', note: 'R 从蓄力带回敌人改回多次弹跳，保留新版 Q。' },
  { id: 'Pyke', patch: '9.13', date: '2019-06-26', nameCn: '派克', note: 'Q 移除范围清兵，E 不再伤害非英雄单位。' },
  { id: 'Aatrox', patch: '9.14', date: '2019-07-17', nameCn: '亚托克斯', note: '移除 R 的复活效果。' },
].map(ev => ({ ...ev, type: 'FORM_SHIFT', season: `S${ev.patch[0]}` }));

const RELEASE_BY_ID = new Map(
  CHAMPION_TIMELINE_EVENTS.filter((e) => e.type === 'NEW_RELEASE').map((e) => [e.id, e]),
);
const DISABLED_EVENTS_BY_ID = new Map();
const REWORK_EVENTS_BY_ID = new Map();
function registerFormShift(champId, ev) {
  if (!REWORK_EVENTS_BY_ID.has(champId)) REWORK_EVENTS_BY_ID.set(champId, []);
  REWORK_EVENTS_BY_ID.get(champId).push({ ...ev, id: champId, patchOrd: patchToOrdinal(ev.patch) });
}
for (const ev of CHAMPION_TIMELINE_EVENTS) {
  if (ev.type === 'EVENT_DISABLED') {
    if (!DISABLED_EVENTS_BY_ID.has(ev.id)) DISABLED_EVENTS_BY_ID.set(ev.id, []);
    DISABLED_EVENTS_BY_ID.get(ev.id).push(ev);
  } else if (ev.type === 'REWORK') {
    const ids = Array.isArray(ev.affectedIds) && ev.affectedIds.length ? ev.affectedIds : [ev.id];
    for (const cid of ids) registerFormShift(cid, ev);
  }
}
for (const ev of MECHANIC_FORM_SHIFT_EVENTS) {
  registerFormShift(ev.id, ev);
}
for (const list of REWORK_EVENTS_BY_ID.values()) {
  list.sort((a, b) => a.patchOrd - b.patchOrd || a.date.localeCompare(b.date));
}

function isIsoDateString(v) {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

/**
 * 获取指定赛段的真实赛场 BP 回合序列（按实际落子窗口组织，双选合并为同一决策回合）
 * @param {'6ban' | '10ban'} draftRule
 */
export function getDraftTurnSequence(draftRule) {
  if (draftRule === '6ban') {
    // S6 经典 6-Ban 一阶段蛇形（共 12 个决策窗口，16 个名额）
    return [
      { turnIndex: 0, phase: 'BAN_1', side: 'BLUE', type: 'BAN', slots: ['B_BAN_1'], label: '蓝方第 1 禁' },
      { turnIndex: 1, phase: 'BAN_1', side: 'RED',  type: 'BAN', slots: ['R_BAN_1'], label: '红方第 1 禁' },
      { turnIndex: 2, phase: 'BAN_1', side: 'BLUE', type: 'BAN', slots: ['B_BAN_2'], label: '蓝方第 2 禁' },
      { turnIndex: 3, phase: 'BAN_1', side: 'RED',  type: 'BAN', slots: ['R_BAN_2'], label: '红方第 2 禁' },
      { turnIndex: 4, phase: 'BAN_1', side: 'BLUE', type: 'BAN', slots: ['B_BAN_3'], label: '蓝方第 3 禁' },
      { turnIndex: 5, phase: 'BAN_1', side: 'RED',  type: 'BAN', slots: ['R_BAN_3'], label: '红方第 3 禁' },
      { turnIndex: 6, phase: 'PICK_1', side: 'BLUE', type: 'PICK', slots: ['B_PICK_1'], label: '蓝方一抢 (B1)' },
      { turnIndex: 7, phase: 'PICK_1', side: 'RED',  type: 'PICK', slots: ['R_PICK_1', 'R_PICK_2'], label: '红方一二楼连选 (R1+R2)' },
      { turnIndex: 8, phase: 'PICK_1', side: 'BLUE', type: 'PICK', slots: ['B_PICK_2', 'B_PICK_3'], label: '蓝方二三楼连选 (B2+B3)' },
      { turnIndex: 9, phase: 'PICK_1', side: 'RED',  type: 'PICK', slots: ['R_PICK_3', 'R_PICK_4'], label: '红方三四楼连选 (R3+R4)' },
      { turnIndex: 10, phase: 'PICK_1', side: 'BLUE', type: 'PICK', slots: ['B_PICK_4', 'B_PICK_5'], label: '蓝方四五楼连选 (B4+B5)' },
      { turnIndex: 11, phase: 'PICK_1', side: 'RED',  type: 'PICK', slots: ['R_PICK_5'], label: '红方五楼 Counter 位 (R5)' },
    ];
  }

  // S7–S9 两阶段 10-Ban 蛇形（共 17 个决策窗口，20 个名额；注意第二阶段红方先禁先选！）
  return [
    // 第一轮禁用（蓝先红后）
    { turnIndex: 0, phase: 'BAN_1', side: 'BLUE', type: 'BAN', slots: ['B_BAN_1'], label: '第一轮 · 蓝方第 1 禁' },
    { turnIndex: 1, phase: 'BAN_1', side: 'RED',  type: 'BAN', slots: ['R_BAN_1'], label: '第一轮 · 红方第 1 禁' },
    { turnIndex: 2, phase: 'BAN_1', side: 'BLUE', type: 'BAN', slots: ['B_BAN_2'], label: '第一轮 · 蓝方第 2 禁' },
    { turnIndex: 3, phase: 'BAN_1', side: 'RED',  type: 'BAN', slots: ['R_BAN_2'], label: '第一轮 · 红方第 2 禁' },
    { turnIndex: 4, phase: 'BAN_1', side: 'BLUE', type: 'BAN', slots: ['B_BAN_3'], label: '第一轮 · 蓝方第 3 禁' },
    { turnIndex: 5, phase: 'BAN_1', side: 'RED',  type: 'BAN', slots: ['R_BAN_3'], label: '第一轮 · 红方第 3 禁' },
    // 第一轮选用（蓝一抢，红单收 R3）
    { turnIndex: 6, phase: 'PICK_1', side: 'BLUE', type: 'PICK', slots: ['B_PICK_1'], label: '第一轮 · 蓝方一抢 (B1)' },
    { turnIndex: 7, phase: 'PICK_1', side: 'RED',  type: 'PICK', slots: ['R_PICK_1', 'R_PICK_2'], label: '第一轮 · 红方连选 (R1+R2)' },
    { turnIndex: 8, phase: 'PICK_1', side: 'BLUE', type: 'PICK', slots: ['B_PICK_2', 'B_PICK_3'], label: '第一轮 · 蓝方连选 (B2+B3)' },
    { turnIndex: 9, phase: 'PICK_1', side: 'RED',  type: 'PICK', slots: ['R_PICK_3'], label: '第一轮 · 红方三楼 (R3)' },
    // 第二轮禁用（先后手反转：红先蓝后！）
    { turnIndex: 10, phase: 'BAN_2', side: 'RED',  type: 'BAN', slots: ['R_BAN_4'], label: '第二轮 · 红方第 4 禁' },
    { turnIndex: 11, phase: 'BAN_2', side: 'BLUE', type: 'BAN', slots: ['B_BAN_4'], label: '第二轮 · 蓝方第 4 禁' },
    { turnIndex: 12, phase: 'BAN_2', side: 'RED',  type: 'BAN', slots: ['R_BAN_5'], label: '第二轮 · 红方第 5 禁' },
    { turnIndex: 13, phase: 'BAN_2', side: 'BLUE', type: 'BAN', slots: ['B_BAN_5'], label: '第二轮 · 蓝方第 5 禁' },
    // 第二轮选用（红先拿 R4，蓝连拿 B4+B5，红留最终 Counter 位 R5）
    { turnIndex: 14, phase: 'PICK_2', side: 'RED',  type: 'PICK', slots: ['R_PICK_4'], label: '第二轮 · 红方四楼先选 (R4)' },
    { turnIndex: 15, phase: 'PICK_2', side: 'BLUE', type: 'PICK', slots: ['B_PICK_4', 'B_PICK_5'], label: '第二轮 · 蓝方尾轮连选 (B4+B5)' },
    { turnIndex: 16, phase: 'PICK_2', side: 'RED',  type: 'PICK', slots: ['R_PICK_5'], label: '第二轮 · 红方最终 Counter 位 (R5)' },
  ];
}

/**
 * 解析某个英雄在指定补丁序号下的当期真实技能形态
 */
export function resolveChampionEraForm(champion, patchOrdinal) {
  const forms = champion.era_forms || [];
  const matched = forms.find((f) => patchOrdinal >= f.from && patchOrdinal <= f.to);
  if (matched) return matched;
  return forms[forms.length - 1] || { form: champion.name_cn, note: '' };
}

/**
 * 结合精确日历日期（上线日 / 解禁日 / 赛事锁版本窗口 / 重做日）判定单个英雄的出场状态与有效形态补丁序号
 */
export function resolveChampionCalendarState(champion, stageMeta, patchOrd, fallbackDisabledSet) {
  const currentDate = isIsoDateString(stageMeta?.currentDate) ? stageMeta.currentDate : null;
  // 若未提供日历日期，或调用方通过 patchWindows 显式注入了自定义补丁覆盖，沿用补丁序数 + event_disabled 规则
  if (!currentDate || stageMeta?.patch_covered === true) {
    if (champion.release_ordinal > patchOrd) {
      return { status: 'NOT_RELEASED', effectivePatchOrd: patchOrd, releaseDate: null, unlockDate: null, disabledReason: null };
    }
    const isDis = fallbackDisabledSet.has(champion.id);
    return {
      status: isDis ? 'EVENT_DISABLED' : 'AVAILABLE',
      effectivePatchOrd: patchOrd,
      releaseDate: null,
      unlockDate: null,
      disabledReason: isDis ? `${stageMeta?.stage_name || '当前赛事'} 官方规则默认禁用` : null,
    };
  }

  const lockedTournament = LOCKED_TOURNAMENT_PATCH_WINDOWS.find(
    (w) => currentDate >= w.from && currentDate <= w.to && (!stageMeta.id || stageMeta.id === w.stageId),
  );
  const lockedCapOrd = lockedTournament ? lockedTournament.patchOrd : null;

  const relEv = RELEASE_BY_ID.get(champion.id);
  const releaseDate = relEv?.date || null;
  const unlockDate = relEv ? (relEv.unlockDate || relEv.date) : null;

  // 1. 国际大赛锁版本期间（如 S6 世界赛锁 6.18、S9 MSI 锁 9.8、S9 世界赛锁 9.19），晚于赛事补丁的新英雄在比赛服不存在
  if (lockedCapOrd !== null && champion.release_ordinal > lockedCapOrd) {
    return {
      status: 'NOT_RELEASED',
      effectivePatchOrd: lockedCapOrd,
      releaseDate,
      unlockDate,
      disabledReason: null,
    };
  }

  // 2. 有精确上线日记录的 S6–S9 新英雄：严格按上线日隐藏、解禁日前置灰禁用、解禁日后开放
  if (relEv) {
    if (currentDate < releaseDate) {
      return {
        status: 'NOT_RELEASED',
        effectivePatchOrd: patchOrd,
        releaseDate,
        unlockDate,
        disabledReason: null,
      };
    }
  } else if (champion.release_ordinal > patchOrd) {
    return {
      status: 'NOT_RELEASED',
      effectivePatchOrd: patchOrd,
      releaseDate: null,
      unlockDate: null,
      disabledReason: null,
    };
  }

  // 3. 计算重做与新英雄对应的当期有效技能形态补丁号
  let effectivePatchOrd = lockedCapOrd ?? patchOrd;
  if (relEv && currentDate >= releaseDate && effectivePatchOrd < champion.release_ordinal) {
    effectivePatchOrd = champion.release_ordinal;
  }
  const reworks = REWORK_EVENTS_BY_ID.get(champion.id);
  if (reworks && lockedCapOrd === null) {
    for (const rw of reworks) {
      if (currentDate >= rw.date && effectivePatchOrd < rw.patchOrd) {
        effectivePatchOrd = rw.patchOrd;
      } else if (currentDate < rw.date && effectivePatchOrd >= rw.patchOrd) {
        effectivePatchOrd = rw.patchOrd - 1;
      }
    }
  }

  // 4. 官方赛事禁用精确日期区间检查（如 S6 世界赛约里克、S7 MSI 霞洛、S7 世界赛奥恩、S9 洲际赛奇亚娜）
  const activeEventBan = (DISABLED_EVENTS_BY_ID.get(champion.id) || []).find(
    (ev) => currentDate >= ev.date && currentDate <= (ev.endDate || ev.date),
  );
  if (activeEventBan) {
    return {
      status: 'EVENT_DISABLED',
      effectivePatchOrd,
      releaseDate,
      unlockDate,
      disabledReason: activeEventBan.note || `${stageMeta?.stage_name || '当前赛事'} 官方规则禁用`,
    };
  }

  // 5. 已在客户端上线但尚未到达职业赛场解禁日（新英雄赛场冷却期）
  if (relEv && unlockDate && currentDate < unlockDate) {
    return {
      status: 'EVENT_DISABLED',
      effectivePatchOrd,
      releaseDate,
      unlockDate,
      disabledReason: `新英雄赛场冷却禁用（${releaseDate} 上线，${unlockDate} 正式解禁）`,
    };
  }

  // 6. 若该英雄未收录在精确禁用时间表，但外部自定义了 stageMeta.event_disabled（如测试手动传入的非时间轴英雄）
  if (!DISABLED_EVENTS_BY_ID.has(champion.id) && !relEv && fallbackDisabledSet.has(champion.id)) {
    return {
      status: 'EVENT_DISABLED',
      effectivePatchOrd,
      releaseDate,
      unlockDate,
      disabledReason: `${stageMeta?.stage_name || '当前赛事'} 官方规则默认禁用`,
    };
  }

  return {
    status: 'AVAILABLE',
    effectivePatchOrd,
    releaseDate,
    unlockDate,
    disabledReason: null,
  };
}

/**
 * 根据选定的时间轴阶段（及可选的精确日历日期 currentDate），生成全英雄池的出场可用性、重做形态与阶段 T 度视图
 */
export function buildStageChampionPool(championsDict, stageMeta) {
  const patchOrd = stageMeta.patch_ordinal ?? patchToOrdinal(stageMeta.patch);
  const disabledSet = new Set(stageMeta.event_disabled || []);
  const nuclearSet = new Set(stageMeta.observed_nuclear_bans || []);

  // 构建分位置与最高 T 度反向索引
  const roleTierLookup = {};
  const bestTierRank = {};
  const TIER_ORDER = { 'T0+': 0, T0: 1, T1: 2, T2: 3, T3: 4 };

  for (const [role, tiersObj] of Object.entries(stageMeta.tiers || {})) {
    for (const [tierLabel, ids] of Object.entries(tiersObj)) {
      for (const id of ids) {
        if (!roleTierLookup[id]) roleTierLookup[id] = {};
        const effectiveTier = nuclearSet.has(id) && tierLabel === 'T0' ? 'T0+' : tierLabel;
        roleTierLookup[id][role] = effectiveTier;
        if (bestTierRank[id] === undefined || TIER_ORDER[effectiveTier] < TIER_ORDER[bestTierRank[id]]) {
          bestTierRank[id] = effectiveTier;
        }
      }
    }
  }

  const available = [];
  const eventDisabled = [];
  const unreleased = [];
  const byId = {};

  for (const champ of Object.values(championsDict)) {
    const calState = resolveChampionCalendarState(champ, stageMeta, patchOrd, disabledSet);
    if (calState.status === 'NOT_RELEASED') {
      const item = {
        ...champ,
        status: 'NOT_RELEASED',
        release_date: calState.releaseDate,
        unlock_date: calState.unlockDate,
      };
      unreleased.push(item);
      byId[champ.id] = item;
      continue;
    }

    const eraForm = resolveChampionEraForm(champ, calState.effectivePatchOrd);
    const isEventDisabled = calState.status === 'EVENT_DISABLED';
    const topTier = isEventDisabled
      ? 'DISABLED'
      : bestTierRank[champ.id] || (nuclearSet.has(champ.id) ? 'T0+' : 'T3');

    const enriched = {
      ...champ,
      status: isEventDisabled ? 'EVENT_DISABLED' : 'AVAILABLE',
      disabled_reason: calState.disabledReason,
      release_date: calState.releaseDate,
      unlock_date: calState.unlockDate,
      active_form: eraForm.form,
      active_form_note: eraForm.note,
      is_nuclear_threat: nuclearSet.has(champ.id),
      best_tier: topTier,
      role_tiers: roleTierLookup[champ.id] || {},
    };

    byId[champ.id] = enriched;
    if (isEventDisabled) {
      eventDisabled.push(enriched);
    } else {
      available.push(enriched);
    }
  }

  // 按 T 度优先级与英文 ID 稳定排序
  available.sort((a, b) => {
    const ra = TIER_ORDER[a.best_tier] ?? 9;
    const rb = TIER_ORDER[b.best_tier] ?? 9;
    return ra !== rb ? ra - rb : a.id.localeCompare(b.id);
  });

  return {
    stage: stageMeta,
    draftTurns: getDraftTurnSequence(stageMeta.draft_rule),
    availableCount: available.length,
    eventDisabledCount: eventDisabled.length,
    unreleasedCount: unreleased.length,
    available,
    eventDisabled,
    unreleased,
    byId,
  };
}

/**
 * 查询某一天发生的峡谷底层机制版本改动（中立资源 / 防御塔 / 野区）
 */
export function getSystemEventsForDate(date) {
  if (!isIsoDateString(date)) return [];
  return patchDay(date)?.events.slice() ?? [];
}

/**
 * 查询某个赛季（或全周期 'ALL'）的峡谷底层机制版本改动，支持按分类过滤
 */
export function getSystemEventsForSeason(season = 'ALL', category = 'ALL') {
  return SYSTEM_PATCH_EVENTS.filter((ev) => {
    if (season && season !== 'ALL' && ev.season !== season) return false;
    if (category && category !== 'ALL' && ev.category !== category) return false;
    return true;
  });
}

/**
 * 根据精确日历日期（及国际大赛锁版本窗口 / 自定义补丁覆盖）解析当期召唤师峡谷生效的三大底层法则
 */
export function resolveActiveRiftMechanics(currentDate, stageMeta = null) {
  const date = isIsoDateString(currentDate)
    ? currentDate
    : (isIsoDateString(stageMeta?.currentDate) ? stageMeta.currentDate : null);

  const lockedTournament = date && !stageMeta?.patch_covered
    ? LOCKED_TOURNAMENT_PATCH_WINDOWS.find(
        (w) => date >= w.from && date <= w.to && (!stageMeta?.id || stageMeta.id === w.stageId),
      )
    : null;
  // 赛段 patch 仍是英雄梯度快照；底层机制必须独立解析到日，不能把后续热修提前到上线日。
  const publicPatch = date ? clientPatch(date) : null;
  const pinned = !date || stageMeta?.patch_covered;
  const effectivePatch = lockedTournament
    ? `${Math.floor(lockedTournament.patchOrd / 100)}.${lockedTournament.patchOrd % 100}`
    : pinned ? stageMeta?.patch || '7.18' : publicPatch;
  const cap = pinned ? stageMeta?.patch_ordinal ?? patchToOrdinal(effectivePatch) : patchToOrdinal(effectivePatch);
  const applied = SYSTEM_PATCH_EVENTS.filter(ev => {
    const ordinal = patchToOrdinal(ev.patch);
    if (ordinal > cap) return false;
    // 手动覆盖到未来版本时允许预览首发规则；同版后续热修仍按日生效。
    if (date && (!pinned || (ev.hotfix && ordinal === cap))) return ev.date <= date;
    return true;
  });
  const ids = new Set(applied.map(ev => ev.id));
  const has = key => ids.has(`SYS_${key}`);
  const categoryState = category => {
    const appliedEvents = applied.filter(ev => ev.category === category);
    return { category, appliedEvents, activePatch: appliedEvents.at(-1)?.patch || '5.24' };
  };
  const souls = has('9_23_NEUTRAL');
  const yearEnd = has('9_24b_NEUTRAL');
  const elements = has('6_9_NEUTRAL');
  const respawn = has('8_23_NEUTRAL');
  const eye = has('7_9_NEUTRAL');
  const heraldTime = souls ? '8:00' : has('7_22_NEUTRAL') ? '9:50' : has('6_22_NEUTRAL') ? '10:00' : elements ? '6:00' : '4:00';
  const drakes = respawn ? '5:00 首刷，5 分钟重生' : '2:30 首刷，6 分钟重生';
  const elder = respawn ? 6 : has('8_4_NEUTRAL') ? 8 : 10;
  const neutral = {
    ...categoryState('NEUTRAL_OBJECTIVE'), icon: '🐉', title: '中立史诗资源法则',
    headline: `${souls ? '元素峡谷与龙魂' : elements ? '四色元素亚龙' : '五层巨龙'} · ${heraldTime} ${souls ? '双先锋' : eye ? '撞塔先锋' : '单带先锋'}`,
    dragonRule: souls
      ? `${drakes}；第二龙死后按第三种元素改变地形，首支四龙队获永久【龙魂】。火/山/水每层 ${yearEnd ? '4/6' : '5/8'}/${has('9_23_NEUTRAL_1125') ? 3 : 5}%，风龙每层减 10% 大招冷却。6 分钟后远古龙，20% 血斩杀，增益 ${yearEnd ? 150 : 180} 秒`
      : elements
        ? `四色元素亚龙 ${drakes}，无龙魂；35 分钟后转远古龙，${elder} 分钟重生，增益 ${has('6_22_NEUTRAL') ? 150 : 120} 秒${has('8_4_NEUTRAL') ? '，后续远古增益 300 秒' : ''}`
        : `五层《巨龙杀手》：前四层常驻，第五层 180 秒；${drakes}`,
    heraldRule: souls
      ? `8:00 首刷，击杀后 6 分钟重生【双峡谷先锋】，第二只赶不上镀层。20 秒内拾眼，撞塔 ${has('9_24_NEUTRAL') ? '2000–2750' : '至少 1500'}`
      : eye ? `${heraldTime} 刷新，单局一只，拾取【先锋之眼】后 4 分钟内召唤撞塔；${has('8_9_NEUTRAL') ? '伤害为当前生命 40%，至少 1500' : '伤害为 150＋当前生命 25%'}`
        : elements ? `${heraldTime} 单只，单带增益 20 分钟死后不掉，不会撞塔` : '4:00 首刷，5 分钟重生，单人增益，不会撞塔',
    baronRule: `20:00 首刷，${respawn ? 6 : 7} 分钟重生；男爵之手 ${souls || !elements ? 180 : 210} 秒${has('9_2_NEUTRAL') ? '，攻击力 12–48、法强 20–80' : has('8_4_NEUTRAL') ? '，攻击力 24–48、法强 40–80' : ''}`,
  };
  const plates = has('8_23_TURRET');
  const plateGold = has('9_23_TURRET_1125') ? 120 : 160;
  const brick = plates ? 150 : has('7_4_TURRET') ? 300 : has('6_15_TURRET') ? 400 : 0;
  const turret = {
    ...categoryState('TURRET_MECHANIC'), icon: '🗼', title: '防御塔与推进机制',
    headline: `${plates ? '14 分钟前有镀层' : '无外塔镀层'} · ${brick ? `一血塔 +${brick}g` : '无一血塔赏金'}`,
    platingRule: plates ? `外塔【5 层镀层】每层 ${plateGold}g，共 ${5 * plateGold}g，14:00 脱落。掉层增加 ${plateGold === 120 ? 40 : 30} 双抗；20 秒多人壁垒每层最多 ${has('9_23_TURRET') ? 130 : 100} 双抗` : '无外塔镀层',
    firstBrickRule: brick ? `一血塔 +${brick}g（${brick === 400 ? '附近 275，全队每人 25' : '本地分配'}）` : '无一血塔额外金币奖励',
    fortificationRule: brick ? '前 5 分钟仅上中外塔减伤 50%，下路外塔无城防' : has('6_9_TURRET') ? '三路外塔前 7 分钟减伤 35%' : '三路外塔开局格挡英雄普攻伤害，可换线',
    innerInhibRule: [
      has('6_22_TURRET') ? '高地/门牙单发炮弹' : '高地/门牙激光塔',
      has('8_9_TURRET') ? '60% 法强高于额外攻击力时整击转魔法伤害' : '',
      has('8_11_TURRET') ? '高地/门牙分三段回血' : '',
      has('9_2_TURRET') ? '基地塔双抗 70' : '',
      has('8_12_TURRET') ? '号令之旗已移除' : has('8_11_TURRET') ? `号令兵减免英雄伤害 ${has('8_11_TURRET_0601') ? 40 : 70}%` : '',
    ].filter(Boolean).join(' · '),
  };
  const single = has('8_10_JUNGLE');
  const scuttle = has('9_9_JUNGLE') ? '3:15' : single ? '2:00' : has('7_22_JUNGLE') ? '2:15' : '2:25';
  const plants = has('6_22_JUNGLE');
  const green = !has('8_4_JUNGLE');
  const camp = has('9_23_JUNGLE') ? 120 : plants ? 150 : 100;
  const hunter = has('9_1_JUNGLE') ? '兵线金币超过野怪金币一半' : has('8_23_JUNGLE') ? '' : has('8_15_JUNGLE') ? '补刀全队最高' : has('8_14_JUNGLE') ? '总金币全队最高' : '';
  const jungle = {
    ...categoryState('JUNGLE_RESOURCE'), icon: '🌲', title: '野区生态与视野法则',
    headline: `${camp}s 普通营地 · ${scuttle} 河蟹 · ${green ? '绿刀双眼' : '无绿刀'}`,
    scuttleRule: single ? `${scuttle === '3:15' ? '3:15 刷新首波双蟹' : '2:00 首波双蟹'}，两只全死后 ${has('8_11_JUNGLE') ? 150 : 135} 秒随机单河蟹` : `${scuttle} 首刷，上下独立刷新常规双迅捷蟹`,
    campRespawnRule: `普通营地 ${camp} 秒重生；${plants ? `三类植物，惩戒回复 ${has('6_24_JUNGLE_1214') ? 70 : 100}＋10% 最大生命` : '营地专属惩戒增益，无植物'}${has('7_22_JUNGLE') ? '，每组 4 刀' : ''}${camp === 120 ? '，普通营地取消追赶经验，史诗怪保留' : ''}`,
    visionAndItemRule: [green ? '绿色打野刀可用，提供双眼' : '绿色打野刀已删除', hunter ? `野怪猎人：${hunter}时，每个线上小兵少 10 金，附魔后解除` : '无兵线扣金'].join('；'),
  };
  return {
    date, effectivePatch, publicPatch, isTournamentLocked: !!lockedTournament,
    lockedTournamentStageId: lockedTournament?.stageId || null,
    neutral, turret, jungle, appliedEvents: applied,
    promptDirectiveSummary: `峡谷机制 Patch ${effectivePatch}｜中立资源【${neutral.dragonRule}；${neutral.heraldRule}；${neutral.baronRule}】｜防御塔【${turret.platingRule}；${turret.firstBrickRule}；${turret.fortificationRule}；${turret.innerInhibRule}】｜野区【${jungle.scuttleRule}；${jungle.campRespawnRule}；${jungle.visionAndItemRule}】`,
  };
}
