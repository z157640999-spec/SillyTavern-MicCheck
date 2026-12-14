/**
 * S6–S9 职业选手资料百科、生涯履历追踪与五维能力雷达图渲染引擎
 * 支持：
 * 1. 核心名将真实姓名、称号、17 周岁红线解锁日、代表荣誉与队内语音（Mic Check）性格特征；
 * 2. 自动跨赛季扫描 worldbook_presets 构建 S6–S9 职业生涯效力轨迹；
 * 3. 自动从当前战队教练世界书中提取该选手的专属战术评价；
 * 4. 动态计算五维能力值（对线压制 / 团战发挥 / 游走控图 / 英雄海深度 / 大赛抗压）并生成海克斯五边形雷达 SVG。
 */
import { ROLE_LABELS_CN } from '../engine/bp_board_state.js';
import { ARCHETYPE_LABELS_CN, getChampionClasses } from './champion_pool_picker.js';
import { escapeHtml as esc } from './client_util.js';

// 分路海克斯矢量徽标 (viewBox="0 0 24 24")
export function renderRoleCrestSvg(role, size = 20) {
  const px = Math.max(14, Math.min(48, Number(size) || 20));
  let inner = '';
  switch (role) {
    case 'Top':
      inner = `<path d="M4 4 H20 L16.5 7.5 H7.5 V16.5 L4 20 Z" fill="#f0e6d2"/><path d="M10 10 H19 V19 H10 Z" fill="#c8aa6e" fill-opacity="0.35"/><rect x="10.5" y="10.5" width="5" height="5" fill="#0ac8b9"/>`;
      break;
    case 'Jungle':
      inner = `<path d="M12 3 C9 8 7 12 8 18 L12 21 L16 18 C17 12 15 8 12 3 Z" fill="#22c55e" fill-opacity="0.85"/><path d="M5 9 C8 11 10 14 10 19 L6 17 Z M19 9 C16 11 14 14 14 19 L18 17 Z" fill="#f0e6d2"/>`;
      break;
    case 'Mid':
      inner = `<path d="M4 17 L17 4 H20 V7 L7 20 H4 Z" fill="#f0e6d2"/><path d="M4 4 H12 L8.5 7.5 H7.5 V8.5 L4 12 Z M20 20 H12 L15.5 16.5 H16.5 V15.5 L20 12 Z" fill="#c8aa6e" fill-opacity="0.45"/>`;
      break;
    case 'ADC':
      inner = `<path d="M20 20 H4 L7.5 16.5 H16.5 V7.5 L20 4 Z" fill="#f0e6d2"/><path d="M5 5 H14 V14 H5 Z" fill="#c8aa6e" fill-opacity="0.35"/><polygon points="8,8 14,8 14,14" fill="#ff4655"/>`;
      break;
    case 'Support':
      inner = `<path d="M12 4 L15 9 L21 10 L16.5 14 L17.5 20 L12 17 L6.5 20 L7.5 14 L3 10 L9 9 Z" fill="none" stroke="#f0e6d2" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="#0ac8b9"/>`;
      break;
    default:
      inner = `<circle cx="12" cy="12" r="7" fill="none" stroke="#c8aa6e" stroke-width="2"/>`;
  }
  return `<svg class="mc-role-crest-svg" viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true">${inner}</svg>`;
}

export function getOvrTierMeta(ovr) {
  const n = Number(ovr) || 85;
  if (n >= 95) return { grade: 'SSR', label: '传奇巨星', cls: 'is-tier-ssr' };
  if (n >= 91) return { grade: 'SR', label: '世界顶级', cls: 'is-tier-sr' };
  if (n >= 87) return { grade: 'S', label: '赛区核心', cls: 'is-tier-s' };
  if (n >= 83) return { grade: 'A', label: '稳健主力', cls: 'is-tier-a' };
  return { grade: 'B', label: '战术蓝领', cls: 'is-tier-b' };
}

const IGN_ALIASES = Object.freeze({
  clearlove7: 'clearlove',
  knight9: 'knight',
  megan: 'baolan',
  niels: 'zven',
  amazingj: 'aj',
});

export function canonicalPlayerKey(ign) {
  const raw = String(ign || '').trim().toLowerCase();
  return IGN_ALIASES[raw] || raw;
}

// S6–S9 核心职业选手真实百科词典
export const PRO_PLAYER_DOSSIERS = Object.freeze({
  // === LPL 代表选手 ===
  uzi: {
    realName: '简自豪',
    title: '狂小狗 · 下路绝对统治力',
    honors: '2018 MSI 季中冠军赛冠军&FMVP · 2018 LPL 春夏双冠 · 2018 雅加达亚运会金牌',
    styleTags: ['极致对线压制', '四保一绝对大核', '极限走A团战收割'],
    micCheck: '极度自信且对下路线权有强迫症要求；对线吃亏或辅助选得太软会在语音中直接施压（“给我拿能压人的”）。',
    radarBias: [8, 7, -1, 1, 3],
  },
  clearlove: {
    realName: '明凯',
    title: '厂长 · LPL 001号选手',
    honors: '2015 MSI 冠军&FMVP · S6/S7 LPL 夏季赛冠军（5冠打野）',
    styleTags: ['野区读图大师', '反蹲控图教科书', 'EDG 精神领袖'],
    micCheck: '大局观极强，语音全程规划前15分钟刷野反蹲路线，大赛求稳偏爱寡妇/猪妹/挖掘机/酒桶。',
    radarBias: [0, 2, 8, 2, -1],
  },
  theshy: {
    realName: '姜承録 (Kang Seung-lok)',
    title: '天神下凡 · 上路操作怪',
    honors: 'S8 全球总决赛冠军 · 2019 LPL 春季赛冠军&决赛MVP',
    styleTags: ['极致长手压制', '抗拒笨重肉坦', '团战一打五上限'],
    micCheck: 'BP台最大变数，语气平淡温柔（“我能压”、“喜欢发育”），操作却极度嗜血，敢无视选肉指令强锁输出战士。',
    radarBias: [9, 6, -3, 4, 5],
  },
  rookie: {
    realName: '宋义进 (Song Ui-jin)',
    title: '仁川真主 · 永远可以相信宋义进',
    honors: 'S8 全球总决赛冠军 · 2018 LPL 年度MVP · 2019 LPL 春冠',
    styleTags: ['中路线霸院长', '游走支援发动机', '队内中韩双语粘合剂'],
    micCheck: '对线压制力拉满且兼顾全队情绪安抚与实时韩中翻译，顺逆风皆稳如泰山。',
    radarBias: [7, 5, 5, 5, 5],
  },
  jackeylove: {
    realName: '喻文波',
    title: '阿水 · 赌上职业生涯的闪现',
    birthDate: '2000-11-18',
    debutDate: '2017-11-18',
    honors: 'S8 全球总决赛冠军（17岁出道即巅峰） · 2019 LPL 春季赛冠军',
    styleTags: ['大心脏激进输出', '赌命向前闪现', '抗压自理下路'],
    micCheck: 'S6–S7因未满17岁坐镇饮水机，S8首秀即组成完全体三叉戟；语音轻松乐观，绝境局敢赌命肉身开团。',
    radarBias: [4, 7, 1, 2, 7],
  },
  ning: {
    realName: '高振宁',
    title: '宁王 · 仁川总决赛 FMVP',
    honors: 'S8 全球总决赛冠军 & 首位华人总决赛 FMVP',
    styleTags: ['莽夫入侵节奏', '中上野联动尖刀', '上限极高'],
    micCheck: '极其依赖中上两条线权配合野区强行越塔开团（“把他们全杀了就完事了”）。',
    radarBias: [3, 4, 4, 1, 5],
  },
  baolan: {
    realName: '王柳羿',
    title: '宝蓝 · 冠军洛王',
    honors: 'S8 全球总决赛冠军 · 2019 LPL 春季赛冠军',
    styleTags: ['洛/牛头果断开团', '塔姆保护后排', '视野布控'],
    micCheck: '语气温和细致，团战果断闪现魅惑开团配合三叉戟进场。',
    radarBias: [-1, 3, 4, 1, 2],
  },
  doinb: {
    realName: '金泰相 (Kim Tae-sang)',
    title: 'Super Carry · 自带体系发动机',
    honors: 'S9 全球总决赛冠军 · 2019 LPL 夏季赛冠军 · 两届常规赛MVP（2019-12-11转LPL本土）',
    styleTags: ['游走支援体系核心', '重装/战士中单鬼才', '精确记闪现机器'],
    micCheck: '语音高强度刷屏报对面闪现时间（“0720 mid f”），能把泰坦/兰博/克烈/瑞兹打出辐射三路的恐怖节奏。',
    radarBias: [1, 5, 9, 8, 5],
  },
  tian: {
    realName: '高天亮',
    title: '小天 · 巴黎总决赛 FMVP',
    birthDate: '2000-07-24',
    debutDate: '2017-07-24',
    honors: 'S9 全球总决赛冠军 & FMVP · 2019 LPL 夏季赛冠军',
    styleTags: ['野辅双游猎手', '奇亚娜/盲僧绝活', '冷静毒舌大脑'],
    micCheck: 'YM出身，语音兼具阴阳怪气冷幽默与极致的残局冷静判断，S9世界赛盲僧一脚定乾坤。',
    radarBias: [4, 5, 7, 3, 7],
  },
  crisp: {
    realName: '刘青松',
    title: '撕少 · 冷面顶级开团手',
    honors: 'S9 全球总决赛冠军 · 2019 LPL 夏季赛冠军&决赛MVP',
    styleTags: ['野辅连体游走', '锤石/派克/泰坦钩子神准', '果断先手'],
    micCheck: '话少狠准，与小天、Doinb构成S9令人窒息的四包二越塔铁三角。',
    radarBias: [3, 5, 7, 3, 5],
  },
  lwx: {
    realName: '林炜翔',
    title: '翔掌门 · S9决赛零死神迹',
    honors: 'S9 全球总决赛冠军（决赛0阵亡纪录） · 2019 LPL 夏季赛冠军',
    styleTags: ['下路抗压单人发育', '卡莎/VN飞身收割', '大场面零失误'],
    micCheck: '前期能孤身在下路抗压放辅助游走，后期团战输出稳健敢飞后排。',
    radarBias: [2, 6, 1, 2, 6],
  },
  gimgoon: {
    realName: '金韩泉 (Kim Han-saem)',
    title: '贡子哥 · 吃草挤奶抗压王',
    honors: 'S9 全球总决赛冠军 · 2019 LPL 夏季赛冠军',
    styleTags: ['极致抗压防越塔', '船长/鳄鱼/铁男绝活', '无私蓝领单带'],
    micCheck: '经典敲桌子西八式抗压，吃最少的经济扛最毒的打，团战桶子伤害拉满。',
    radarBias: [2, 4, 3, 1, 5],
  },
  meiko: {
    realName: '田野',
    title: 'EDG 主指挥 · 全能大满贯辅助',
    honors: '2015 MSI 冠军 · S6/S7 LPL 夏季赛冠军 · 2018 亚运会金牌',
    styleTags: ['全场宏观主指挥', '软硬辅全能', '线权与游走兼备'],
    micCheck: '队内绝对指挥大脑，从对线换血、河道视野到打团集火目标全程清晰报点。',
    radarBias: [4, 4, 8, 5, 3],
  },
  scout: {
    realName: '李汭燦 (Lee Ye-chan)',
    title: '小学弟 · EDG 中路定海神针',
    honors: 'S6/S7 LPL 夏季赛冠军 & 2017夏决MVP',
    styleTags: ['对线凶悍扎实', '刺客与传统法师双修', '佐伊/辛德拉/皇子中单'],
    micCheck: 'SKT青训出身，对线细节极其严苛，中后期团战切入果断。',
    radarBias: [6, 5, 3, 5, 3],
  },
  deft: {
    realName: '金赫奎 (Kim Hyuk-kyu)',
    title: '羊驼 · 团战输出机器',
    honors: '2015 MSI 冠军 · S6 LPL 夏季赛全胜夺冠 · S8 LCK 夏季赛冠军',
    styleTags: ['团战极限DPS拉满', '寒冰/EZ/金克丝绝活', '压线压制力强'],
    micCheck: '对线与团战走位细腻如机器，S6在EDG打出无解下路统治力。',
    radarBias: [6, 8, 1, 4, 1],
  },
  pawn: {
    realName: '许元硕 (Heo Won-seok)',
    title: '佛祖 · 将军',
    honors: 'S4 全球总决赛冠军 · 2015 MSI 冠军 · S8 LCK 夏季赛冠军',
    styleTags: ['大场面先生', '卡牌/妖姬/杰斯英雄海', '单杀魔王'],
    micCheck: '冷静沉稳的救世主型中单，关键局敢掏非常规康特英雄一锤定音。',
    radarBias: [5, 5, 4, 6, 5],
  },
  koro1: {
    realName: '童扬',
    title: '童无敌 · 纳尔如来神掌',
    honors: '2015 MSI 冠军 · 2015 LPL 春冠',
    styleTags: ['团战绕后开团顶梁柱', '纳尔/大树/波比', '沉稳抗压'],
    micCheck: '团战切入时机嗅觉极佳，典型重装团战型上单。',
    radarBias: [1, 6, 3, 0, 3],
  },
  mouse: {
    realName: '陈宇浩',
    title: '阿光 · 阳光蓝领上单',
    honors: 'S6/S7 LPL 夏季赛冠军 · 2018 洲际赛克烈奇兵',
    styleTags: ['团队牺牲型抗压', '波比/大树/克烈', '心态阳光'],
    micCheck: '从不抱怨资源倾斜，在RW时期克烈“打他蛋”冲锋打出高光。',
    radarBias: [-3, 3, 2, -1, 1],
  },
  iboy: {
    realName: '胡显昭',
    title: '昭皇 · 天才反应少年',
    birthDate: '2000-07-12',
    debutDate: '2017-07-12',
    honors: 'S7 LPL 夏季赛冠军（满17岁火线提拔让二追三夺冠）',
    styleTags: ['极致神经反应躲技能', '小炮/霞/卡莎', '敢打敢秀'],
    micCheck: '17岁出道即夺夏冠，反应速度惊人但偶尔装杯吃技能。',
    radarBias: [4, 5, -1, 1, 2],
  },
  xiaohu: {
    realName: '李元浩',
    title: '春之虎帝 · 虎九万',
    honors: '2018 MSI 冠军 · S6春/S8春夏 LPL 三冠中单',
    styleTags: ['春季赛战神', '飞机/瑞兹/加里奥/冰女', '团队摇摆万金油'],
    micCheck: '既能飞机轰出九万输出，也常为Uzi下路体系牺牲选加里奥/璐璐/冰女工具人。',
    radarBias: [3, 4, 6, 5, 1],
  },
  mlxg: {
    realName: '刘世宇',
    title: '香锅 · 绝食流莽夫野王',
    honors: '2016/2018 LPL 冠军 · 2018 MSI 冠军 · 2018 亚运会金牌',
    styleTags: ['绝食反野拼惩戒', '皇子/梦魇/蜘蛛强开', '生死局破局者'],
    micCheck: '“二级抓下”、“闪现开不管了，全杀了！”——绝境莽夫破局第一人。',
    radarBias: [3, 5, 5, 2, 6],
  },
  karsa: {
    realName: '洪浩轩',
    title: '狼王 · 雷达控图野王',
    honors: '2018 MSI 冠军 · 2018 LPL 春夏双冠 · 多届 LMS 冠军',
    styleTags: ['人形雷达反蹲', '盲僧/酒桶/蝎子', '前期控图节奏大师'],
    micCheck: '能精准算穿对手打野每一组野怪位置，与香锅形成极致控图vs绝食轮换。',
    radarBias: [3, 3, 8, 4, 2],
  },
  ming: {
    realName: '史森明',
    title: '小明 · 狗妃开团辅王',
    honors: '2018 MSI 冠军 · 2018 LPL 春夏双冠 · 2018 亚运会金牌',
    styleTags: ['对线压制默契拉满', '洛/牛头/莫甘娜/锤石', '电竞交际花'],
    micCheck: 'Uzi最佳拍档，保护与果断闪现强开兼备，队内气氛润滑剂。',
    radarBias: [5, 4, 6, 4, 3],
  },
  letme: {
    realName: '严君泽',
    title: '让帝 · 众生平等羊来',
    honors: '2018 MSI 冠军 · 2018 LPL 春夏双冠 · 2018 亚运会金牌',
    styleTags: ['众生平等抗压天花板', '奥恩远距离羊来', '慎/纳尔/大树'],
    micCheck: '能把任何世界顶级上单拉进五五开抗压泥潭，2018 MSI一手奥恩打服全赛区。',
    radarBias: [1, 6, 5, 0, 4],
  },
  knight: {
    realName: '卓定',
    title: '黄金左手 · 国产中单天才',
    birthDate: '2000-05-22',
    debutDate: '2017-05-22',
    honors: '2019 LPL 夏季赛常规赛MVP · 韩服登顶机器',
    styleTags: ['极致对线操作', '辛德拉/艾克/佐伊/塞拉斯', '杀人书读书人'],
    micCheck: 'YM双子星之一，对线压制力与团战拉扯顶级，语音偏内敛专注操作。',
    radarBias: [8, 6, 3, 5, 2],
  },
  '369': {
    realName: '白家浩',
    title: '骰子哥 · S9 新生代战士上单',
    birthDate: '2001-07-12',
    debutDate: '2018-07-12',
    honors: '2019 LPL 夏季赛季军 & 最佳新秀提名',
    styleTags: ['武器/船长/杰斯单带', '上限9下限3', '操作犀利'],
    micCheck: '年轻气盛敢操作，顺风摇到9天神下凡，逆风需教练BSYY心理按摩。',
    radarBias: [5, 3, -1, 2, 0],
  },
  xiye: {
    realName: '苏汉伟',
    title: '兮夜 · 抗韩奇侠中单卢锡安',
    honors: '2017 LPL 春季赛冠军 · S7 全球总决赛四强 · 2018 亚运会金牌',
    styleTags: ['单杀Faker卢锡安', '卡萨丁/加里奥/妖姬', '大赛敢操作'],
    micCheck: '外战从不手软，MSI两度单杀Faker一战封神，刺客与支援皆精。',
    radarBias: [5, 5, 4, 4, 5],
  },
  mystic: {
    realName: '陈圣俊 (Jin Seong-jun)',
    title: '大舅子 · WE 后期绝对大核',
    honors: '2017 LPL 春季赛冠军 · S7 全球总决赛四强',
    styleTags: ['大嘴/女警/霞后期兜底', '团战走A输出核心', '颜值战神'],
    micCheck: 'WE双C后期定海神针，拿到大嘴加里奥或女警体系团战输出极其恐怖。',
    radarBias: [4, 7, 1, 3, 4],
  },
  '957': {
    realName: '柯昌宇',
    title: '腿哥 · 逃跑吧少年克烈',
    honors: '2017 LPL 春季赛冠军 · S7 全球总决赛四强',
    styleTags: ['极致稳健抗压', '克烈/慎/纳尔/大虫子', 'TP支援精准'],
    micCheck: 'LPL最让人放心的蓝领大哥，残血极限逃生与关键TP保双C教科书。',
    radarBias: [2, 5, 6, 2, 5],
  },
  condi: {
    realName: '向人杰',
    title: '龙之子 · 抢龙奇迹缔造者',
    honors: '2017 LPL 春季赛冠军 · S7 全球总决赛四强',
    styleTags: ['大龙惩戒之神', '盲僧/蜘蛛/皇子', '前期野区节奏'],
    micCheck: 'S6-S7多次绝境抢大龙逆天改命。',
    radarBias: [2, 3, 5, 2, 4],
  },
  flandre: {
    realName: '李炫君',
    title: '圣枪哥 · 杂耍英雄海鼻祖',
    honors: 'LPL 常年全明星上单 · 蛇队/LNG 建队基石',
    styleTags: ['深不见底英雄海', '吸血鬼/克烈/杰斯/凯南', '灵性偷家绕后'],
    micCheck: '心态极好整活不断，什么新奇上单都能第一时间搬上赛场。',
    radarBias: [5, 4, 4, 8, 3],
  },
  sofm: {
    realName: '黎光维 (Lê Quang Duy)',
    title: '越南首富 · 土匪式刷野怪才',
    honors: '2016 LPL 最佳新秀 · 改写 LPL 野区计时体系',
    styleTags: ['神出鬼没反野入侵', '男枪/雷克塞/盲僧/狮子狗', '独特出装科研'],
    micCheck: 'S6夏首秀直接把LPL传统打野刷懵，把对面野区当自己家刷的节奏怪才。',
    radarBias: [4, 2, 7, 6, 1],
  },
  smlz: {
    realName: '韩金',
    title: '司马老贼 · 冷面帝王湮灭大嘴',
    honors: 'S7 洲际赛冠军（RW/OMG核心AD） · S6保级赛至S8夏四强名场面',
    styleTags: ['大嘴一喷五湮灭', '烬/女警/韦鲁斯', '极致冷面专注'],
    micCheck: '全场几乎零表情波动，团战走砍狠辣果决（S7大嘴闪现一喷五湮灭EDG）。',
    radarBias: [4, 8, -1, 3, 4],
  },
  icon: {
    realName: '谢天宇',
    title: '冷少 · OMG 刺客法王',
    honors: 'OMG S6–S9 绝对主力中单',
    styleTags: ['狐狸/妖姬/劫/辛德拉', '对线凶狠嗜血', '单杀集锦常客'],
    micCheck: '偏爱高爆发刺客与法核对线硬碰硬。',
    radarBias: [6, 3, 0, 3, 1],
  },
  zoom: {
    realName: '张星冉',
    title: '公爵 · 上流重装上单',
    honors: '2019 LPL 春季赛亚军（黑八奇迹核心）',
    styleTags: ['船长/天使/奥恩/乌鸦', '对线团战全能重装', '黑八院长'],
    micCheck: 'S9春率JDG一路黑八杀入决赛，单带与团战切入兼备的国产顶尖重装上单。',
    radarBias: [5, 6, 3, 4, 4],
  },
  yagao: {
    realName: '曾奇',
    title: '牙膏 · 萍乡佐伊绝活王',
    honors: '2019 LPL 春季赛亚军',
    styleTags: ['佐伊睡气泡神准', '沙皇/妖姬/加里奥', '老辣团战拉扯'],
    micCheck: '看似睡眼惺忪实则老辣沉稳，一手佐伊令全LPL忌惮。',
    radarBias: [3, 5, 4, 3, 4],
  },
  lvmao: {
    realName: '左名豪',
    title: '绿毛 · 巴德稻草人科研辅王',
    honors: '2019 LPL 春季赛亚军 · JDG队长主指挥',
    styleTags: ['巴德大招定乾坤', '稻草人/锤石', '红米体系主指挥'],
    micCheck: 'JDG团战开团发动机，擅长巴德、稻草人等奇兵辅助。',
    radarBias: [1, 5, 6, 4, 3],
  },
  gala: {
    realName: '陈伟',
    title: 'GALA · 新生代操作大核AD',
    birthDate: '2001-02-14',
    debutDate: '2018-02-14',
    honors: 'S9 随 SDG/DMO 升入 LPL 首季即杀入季后赛六强',
    styleTags: ['卡莎/霞飞身收割', '极致团战输出', '沉稳冷面杀手'],
    micCheck: 'S9在SDG崭露头角，团战收割嗅觉极度敏锐。',
    radarBias: [3, 7, 0, 2, 4],
  },
  jiejie: {
    realName: '赵礼杰',
    title: '杰杰 · EDG 厂长接班人',
    birthDate: '2001-08-27',
    debutDate: '2018-08-27',
    honors: '2019 EDG 青训提拔主力打野',
    styleTags: ['皇子/奥拉夫/酒桶', '果断开团拼惩', '大心脏新秀'],
    micCheck: 'S9接班厂长挑起EDG野区大梁，打法硬朗敢开团。',
    radarBias: [2, 4, 4, 2, 4],
  },
  leyan: {
    realName: '卢崛',
    title: '小乐言 · iG.Y 提拔野核新星',
    birthDate: '2002-07-07',
    debutDate: '2019-07-07',
    honors: '2019 LDL 冠军打野 · S9夏满17岁火线提拔一队打进S9',
    styleTags: ['豹女/蜘蛛/酒桶刷野核', 'Rank高分神童', '大赛初登台'],
    micCheck: '2019年7月刚满17岁即被提拔iG首发，野核刷野极快但初登世界赛略显紧张。',
    radarBias: [2, 1, 2, 1, -3],
  },
  able: {
    realName: '戴志春',
    title: '走A怪 · 韩服香炉怪发明家',
    birthDate: '2000-09-29',
    debutDate: '2017-09-29',
    honors: '2018 LPL 冠军替补AD · 韩服脚本级大嘴老鼠震动Faker',
    styleTags: ['超高频极限走A', '大嘴/老鼠/亚索下路', '科研天才'],
    micCheck: 'S7夏在韩服掀起香炉怪风暴的天才少年。',
    radarBias: [4, 5, -3, 3, -2],
  },

  // === LCK 传奇选手 ===
  faker: {
    realName: '李相赫 (Lee Sang-hyeok)',
    title: '大魔王 · 英雄联盟历史第一人 (GOAT)',
    honors: 'S3/S5/S6 全球总决赛三冠王 · 2016/2017 MSI 双冠 · 多届 LCK 冠军',
    styleTags: ['五把加里奥一神带四眼', '深不可测英雄海', '绝境找机会之神'],
    micCheck: '超高频切屏洞察全图信息，S7半决赛五选加里奥支援全场成为电竞史永恒丰碑。',
    radarBias: [7, 8, 8, 9, 9],
  },
  bang: {
    realName: '裴俊植 (Bae Jun-sik)',
    title: 'SKT 王朝双冠稳健之神',
    honors: 'S5/S6 全球总决赛双冠AD · 2016/2017 MSI 冠军',
    styleTags: ['EZ/烬/滑板鞋/卢锡安', '极致团战存活率', '王朝基石输出'],
    micCheck: 'S6巅峰期零失误团战机器，S7总决赛推推棒失误成为转折意难平。',
    radarBias: [4, 6, 3, 4, 2],
  },
  wolf: {
    realName: '李在宛 (Lee Jae-wan)',
    title: 'SKT 奇迹开团洛王',
    honors: 'S5/S6 全球总决赛双冠辅助 · 2016 MSI FMVP',
    styleTags: ['洛闪现抬四人翻盘EDG', '娜美/婕拉/牛头', '顶级反手与强开'],
    micCheck: 'S7小组赛落后一万经济洛惊天一抬翻盘EDG的缔造者。',
    radarBias: [3, 7, 5, 4, 6],
  },
  bengi: {
    realName: '裴性雄 (Bae Seong-woong)',
    title: 'The Jungle · 神的右手',
    honors: 'S3/S5/S6 全球总决赛三冠王打野',
    styleTags: ['绝境B05第五局救世主', '临时首秀豹女封神', '中路保镖控图'],
    micCheck: 'S6半决赛对ROX临危受命第一次在赛场掏出豹女直接打穿野区，大赛心脏无人能及。',
    radarBias: [0, 4, 8, 1, 9],
  },
  duke: {
    realName: '李浩成 (Lee Ho-seong)',
    title: '锦鲤大满贯 · 单带重装巨兽',
    honors: 'S6 (SKT) & S8 (iG) 双队全球总决赛冠军（历史唯一跨赛区双冠）',
    styleTags: ['波比/纳尔/艾克/巨魔单带', '防Gank意识顶级', '两朝冠军福将'],
    micCheck: 'S6世界第一单带重装上单，S8在iG与TheShy轮换镇场稳住军心。',
    radarBias: [5, 4, 2, 2, 5],
  },
  huni: {
    realName: '许升勋 (Heo Seung-hoon)',
    title: '胡八万 · 进攻型上单狂人',
    honors: '2017 MSI 冠军 · S7 全球总决赛亚军 · EU/LCK 双赛区冠军',
    styleTags: ['兰博/杰斯/卢锡安上单', '单带进攻狂魔', '开心果气氛组'],
    micCheck: '极具压迫力的输出型上单，语音永远充满活力。',
    radarBias: [6, 4, 1, 4, 1],
  },
  peanut: {
    realName: '韩旺乎 (Han Wang-ho)',
    title: '小花生 · 银发食肉野王',
    honors: '2016 LCK 夏冠(ROX) · 2017 MSI 冠军(SKT) · 2018 LCK 春冠(KZ)',
    styleTags: ['盲僧/蜘蛛/豹女/奥拉夫', '极致前期入侵压制', '颜值野王'],
    micCheck: 'S6 ROX浪漫虎牙队野区尖刀，拿到顺手食肉打野15分钟打崩全场。',
    radarBias: [6, 4, 5, 3, 2],
  },
  smeb: {
    realName: '宋景浩 (Song Kyung-ho)',
    title: '天雷凯南 · S6官方第一上单',
    honors: '2016 LCK 夏冠&MVP(ROX) · 2018 LCK 夏冠(KT)',
    styleTags: ['凯南天雷电碎G2', '剑姬/兰博/杰斯全能王', '大龙2血抢龙奇迹'],
    micCheck: 'S6公认世界第一上单，对线单带与毁天灭地团战大招兼备。',
    radarBias: [7, 7, 4, 6, 4],
  },
  pray: {
    realName: '金钟仁 (Kim Jong-in)',
    title: '鼠王 · 跨越半图的神箭艾希',
    honors: '2016 LCK 夏冠 · 2017夏/2018春 LCK 冠军',
    styleTags: ['S6半决赛寒冰神箭断回城', '烬/伊泽瑞尔/大嘴', '功能与大核双修'],
    micCheck: '与GorillA组成传奇玄冥二老下路，S6对SKT那支跨图魔法水晶箭永载史册。',
    radarBias: [5, 6, 6, 5, 4],
  },
  gorilla: {
    realName: '姜范现 (Kang Beom-hyeon)',
    title: '女枪辅助科研鼻祖 · ROX大脑',
    honors: '2016/2017/2018 三夺 LCK 冠军',
    styleTags: ['S6半决赛女枪辅助破婕拉', '锤石/牛头/塔姆', '顶级BP科研指挥'],
    micCheck: 'S6半决赛掏出赏金猎人辅助打懵SKT的传奇科研大脑。',
    radarBias: [4, 5, 8, 7, 4],
  },
  ambition: {
    realName: '姜赞镕 (Kang Chan-yong)',
    title: '安掌门 · RISE 登神弑神者',
    honors: 'S7 全球总决赛冠军（3:0横扫SKT） · S8主题曲《RISE》男主角',
    styleTags: ['皇子/猪妹/扎克团战重坦', '老辣野区视野控图', '中转野传奇队长'],
    micCheck: 'SSG铁血军魂，用最扎实的皇子猪妹野区窒息运营终结SKT王朝。',
    radarBias: [1, 6, 8, 2, 8],
  },
  ruler: {
    realName: '朴载赫 (Park Jae-hyuk)',
    title: '尺帝 · 鸟巢闪现韦鲁斯终结王朝',
    honors: 'S7 全球总决赛冠军 & 总决赛 FMVP',
    styleTags: ['韦鲁斯闪现大招锁Faker', '霞/滑板鞋/EZ', '后期无解团战机器'],
    micCheck: 'S7鸟巢决胜时刻闪现腐败锁链定死Faker夺得FMVP的顶级大核射手。',
    radarBias: [5, 8, 2, 4, 7],
  },
  corejj: {
    realName: '曹容仁 (Jo Yong-in)',
    title: 'AD转辅世界冠军 · 视野之神',
    honors: 'S7 全球总决赛冠军(SSG) · 2019 MSI 亚军 & LCS MVP(TL)',
    styleTags: ['洛/宝石/璐璐/布隆', '全图窒息视野压制', '跨赛区建队大脑'],
    micCheck: 'S6从AD转型辅助即蜕变为世界冠军，S9加盟TL率北美掀翻卫冕冠军iG。',
    radarBias: [4, 6, 8, 5, 6],
  },
  cuvee: {
    realName: '李圣真 (Lee Seong-jin)',
    title: '枯萎 · 冒泡赛与世界赛战神',
    honors: 'S7 全球总决赛冠军 · S6 全球总决赛亚军',
    styleTags: ['凯南/纳尔/慎/青钢影', '世界赛状态自动拉满', '单杀专家'],
    micCheck: '平时吃炸酱面佛系，一到冒泡赛和世界赛瞬间化身上路战神。',
    radarBias: [5, 6, 4, 4, 7],
  },
  crown: {
    realName: '李民皓 (Lee Min-ho)',
    title: '皇冠哥 · 维克托与虚空冥握',
    honors: 'S7 全球总决赛冠军 · S6 全球总决赛亚军',
    styleTags: ['S6本命维克托电光火石', 'S7三把蚂蚱封锁Faker', '极致苦练狂人'],
    micCheck: 'S6以操作华丽的维克托惜败，S7放下身段三选玛尔扎哈按死大魔王圆梦鸟巢。',
    radarBias: [4, 5, 5, 3, 5],
  },
  score: {
    realName: '高东彬 (Go Dong-bin)',
    title: '老队长 · LCK 悲情无冕到夏冠圆梦',
    honors: '2018 LCK 夏季赛冠军（KT银河战舰队长）',
    styleTags: ['酒桶/猪妹/千珏/岩雀', '全能野区节奏老将', 'KT灵魂核心'],
    micCheck: '征战多年终在S8夏捧起LCK奖杯，S8八强与iG打满五局惜败两刀之差。',
    radarBias: [4, 5, 7, 5, 4],
  },
  mata: {
    realName: '赵世亨 (Cho Se-hyeong)',
    title: '辅助之神 · 最强大脑',
    honors: 'S4 全球总决赛冠军&FMVP · S6春 LPL 冠军(RNG) · S8夏/S9 LCK 冠军(KT/SKT)',
    styleTags: ['改变LOL历史的双游视野体系', '锤石/牛头/婕拉', '场上总教练级指挥'],
    micCheck: '所到之处皆为战队注入顶级宏观运营体系，Uzi与Deft共同认证的最强大脑。',
    radarBias: [4, 5, 9, 5, 6],
  },
  khan: {
    realName: '金东河 (Kim Dong-ha)',
    title: '汉子哥 · 龙珠单带暴君',
    honors: '2017夏/2018春/2019春夏 四夺 LCK 冠军',
    styleTags: ['杰斯/剑姬/青钢影单带狂魔', '极致进攻压制', '上路单核体系'],
    micCheck: 'S7夏率龙珠以极致上野单带掀翻SKT，杰斯炮形态压迫感拉满。',
    radarBias: [8, 4, 1, 4, 2],
  },
  chovy: {
    realName: '郑志勋 (Jeong Ji-hoon)',
    title: '抖一中 · 补刀与对线机器',
    birthDate: '2001-03-03',
    debutDate: '2018-03-03',
    honors: '2018夏/2019春夏 LCK 三连亚 · S9 LCK KDA纪录保持者',
    styleTags: ['超神级对线压刀', '刀妹/阿卡丽/塞拉斯/塞恩', '团战极致操作'],
    micCheck: 'S8随GRF横空出世的天才少年，对线细节与补刀基本功怪物级。',
    radarBias: [9, 5, 2, 5, 1],
  },
  tarzan: {
    realName: '李承勇 (Lee Seung-yong)',
    title: '泰山 · 韩服三号登顶野王',
    honors: '2018夏–2019 LCK 常规赛统治级野王',
    styleTags: ['蜘蛛/盲僧/伊芙琳/猪妹', '刷野与Gank完美平衡', 'GRF节奏心脏'],
    micCheck: 'S8-S9韩服Rank统治者，前期野区规划严丝合缝。',
    radarBias: [6, 5, 7, 5, 1],
  },
  viper: {
    realName: '朴到贤 (Park Do-hyeon)',
    title: '毒蛇 · 法核与射手双修天才',
    birthDate: '2000-10-19',
    debutDate: '2017-10-19',
    honors: 'S8–S9 GRF 双C核心 · S9世界赛霞五杀',
    styleTags: ['吸血鬼/刀妹/亚索非传统下路', '霞/卡莎顶级大核', '全能万花筒AD'],
    micCheck: 'S8法核下路版本任何中上英雄拿到下路都能精通的绝世天才。',
    radarBias: [6, 7, 3, 8, 4],
  },
  nuguri: {
    realName: '张夏权 (Jang Ha-gwon)',
    title: '牛宝 · 行窃预兆发育狂魔',
    honors: 'S9 LCK 升班马直接杀入全球总决赛八强',
    styleTags: ['偷钱流吸血鬼/凯南/船长鼻祖', '被抓死依然经济领先', '极致发育打团'],
    micCheck: 'S9把“行窃预兆”偷钱流开发到极致的上路怪才。',
    radarBias: [7, 6, -1, 4, 3],
  },
  canyon: {
    realName: '金建敷 (Kim Geon-bu)',
    title: '北极熊 · DWG 野核新星',
    birthDate: '2001-06-18',
    debutDate: '2018-06-18',
    honors: '2019 LCK 夏季赛常规赛MVP',
    styleTags: ['盲僧/岩雀/豹女/塞拉斯', '上野2v2极强', '冷静沉稳'],
    micCheck: 'S9首登LCK便斩获常规赛MVP的超新星野王。',
    radarBias: [5, 5, 5, 4, 4],
  },
  showmaker: {
    realName: '许秀 (Heo Su)',
    title: '荣光哥 · 卡特琳娜绝活出身天才',
    birthDate: '2000-07-22',
    debutDate: '2017-07-22',
    honors: 'S9 随 DWG 首进全球总决赛八强',
    styleTags: ['阿卡丽/飞机/辛德拉/卡特', '对线游走兼修', '中上野发动机'],
    micCheck: '韩服卡特绝活王转型全能职业中单，与Canyon中野默契极佳。',
    radarBias: [6, 5, 4, 5, 4],
  },

  // === 欧美 / 港澳台 / 越南代表选手 ===
  caps: {
    realName: 'Rasmus Winther',
    title: 'Baby Faker · 欧洲法王 Claps/Craps',
    birthDate: '1999-11-17',
    debutDate: '2016-11-17',
    honors: '2019 MSI 冠军&FMVP · S8(FNC) & S9(G2) 连续两届全球总决赛亚军',
    styleTags: ['天马行空边线游走', '塞拉斯/阿卡丽/派克/亚索', '欧洲最高上限'],
    micCheck: '永远面带笑容快乐整活，顺风Claps神挡杀神，敢在任何绝境掏冷门刺客。',
    radarBias: [6, 6, 7, 8, 5],
  },
  perkz: {
    realName: 'Luka Perković',
    title: '阿P · 欧洲乐观族长&中转下奇才',
    honors: '2019 MSI 冠军 · S8 四强(淘汰RNG) · S9 全球总决赛亚军 · 多届欧洲冠军',
    styleTags: ['S8妖姬一己之力打碎RNG', 'S9中转下霞/卡莎无解王牌', '法核下路第一人'],
    micCheck: 'G2绝对精神领袖与快乐源泉，S8中单封神后S9主动让出中路转型世界顶级AD！',
    radarBias: [5, 7, 6, 9, 8],
  },
  wunder: {
    realName: 'Martin Nordahl Hansen',
    title: '魔兽玩家 · 派克上单艺术大师',
    honors: '2019 MSI 冠军（上单派克打哭SKT） · S9 全球总决赛亚军',
    styleTags: ['派克/安妮/克烈/青钢影', '五路摇摆科研急先锋', '单带对线顶级'],
    micCheck: '不爱打Rank沉迷魔兽怀旧服，但一上赛场掏出上单派克直接统治MSI。',
    radarBias: [5, 5, 4, 8, 5],
  },
  jankos: {
    realName: 'Marcin Jankowski',
    title: '一血王 · 欧洲常青树野王',
    honors: '2019 MSI 冠军 · S6/S8 四强 · S9 亚军 · LEC MVP',
    styleTags: ['前期Gank一血率极高', '蜘蛛/盲僧/奥拉夫/猪妹', '为三路摇摆兜底'],
    micCheck: '语音咆哮整活担当，既能食肉抓人也能甘当猪妹工具人。',
    radarBias: [3, 5, 7, 4, 5],
  },
  rekkles: {
    realName: 'Martin Larsson',
    title: '欧成 · 欧洲传奇射手',
    honors: 'S8 全球总决赛亚军 · 多届 EU LCS MVP',
    styleTags: ['小炮/希维尔/凯南AD/盖伦猫', '极致稳健后期收割', 'FNC队魂'],
    micCheck: '打法极其自律稳健，后期团战不死输出核心，S9也开发出盖伦猫体系。',
    radarBias: [3, 7, 3, 4, 5],
  },
  doublelift: {
    realName: 'Yiliang Peng (彭亦亮)',
    title: '大师兄 · 北美第一幻神',
    honors: '2019 MSI 亚军（3:1掀翻iG） · 7届 LCS 北美冠军',
    styleTags: ['卢锡安/卡莎/女警/寒冰', '北美统治级对线', '垃圾话之王'],
    micCheck: '“在座各位都是垃圾”——北美绝对大核，S9 MSI打出职业生涯外战最高光。',
    radarBias: [5, 6, 1, 3, 2],
  },
  bjergsen: {
    realName: 'Søren Bjerg',
    title: '比尔森 · TSM 一神带四眼院长',
    honors: '多届 NA LCS 冠军 & 常规赛MVP',
    styleTags: ['辛德拉/发条/时光老头/劫', '北美中路永恒标杆', '全能指挥'],
    micCheck: 'TSM战术核心兼主指挥，时光老头与传统大法师绝活。',
    radarBias: [5, 5, 5, 6, 2],
  },
  sneaky: {
    realName: 'Zachary Scuderi',
    title: '北美最后希望 · 世界赛八强钉子户',
    honors: 'S8 全球总决赛四强（3:0横扫AFs） · 连续多届北美唯一出线核心',
    styleTags: ['卢锡安/女警/烬/希维尔', '外战从不拉胯', '女装大佬整活王'],
    micCheck: 'C9乐观团队氛围核心，每当TSM/TL小组出局时总能带C9杀进淘汰赛。',
    radarBias: [2, 6, 3, 3, 6],
  },
  impact: {
    realName: '郑彦永 (Jeong Eon-young)',
    title: '大木老师 · Top Die 抗压单带神',
    honors: 'S3 世界冠军 · 2019 MSI 亚军 · 多届 LCS 冠军（2019转NA本土）',
    styleTags: ['慎/纳尔/船长/阿卡丽', '大赛稳如磐石', 'Top Die'],
    micCheck: '一到国际大赛自动觉醒S赛冠军基因的顶级抗压重装上单。',
    radarBias: [3, 6, 4, 3, 6],
  },
  maple: {
    realName: '黄熠棠',
    title: '枫棠 · 闪电狼抗韩中单',
    honors: '2016–2018 LMS 六连冠 · 多届 MSI 四强（抗韩克星）',
    styleTags: ['龙王/妖姬/岩雀/瑞兹', '与Karsa中野联动无解', 'LMS第一中单'],
    micCheck: '与Karsa、SwordArt组成令SKT都头疼的闪电狼前期快攻铁三角。',
    radarBias: [5, 5, 6, 5, 4],
  },
  swordart: {
    realName: '胡硕杰',
    title: '蛇蛇 · 闪电狼主指挥大脑',
    honors: '2016–2018 LMS 六连冠（S9加盟SN）',
    styleTags: ['牛头/锤石/布隆/慎', '全局运营指挥官', '野辅双游教科书'],
    micCheck: '全程高密度指挥视野与转线节奏的顶级大脑型辅助。',
    radarBias: [2, 4, 8, 4, 4],
  },
  westdoor: {
    realName: '刘书玮',
    title: '西门夜说 · 单杀魔王小鱼人',
    honors: 'ahq 传奇队魂 · S5两度单杀Faker',
    styleTags: ['小鱼人/卡牌/劫绝活', '刺客单点爆破', '游走支援'],
    micCheck: '虽然英雄池偏窄但拿到本命小鱼人/卡牌敢和任何世界冠军刺刀见红。',
    radarBias: [-1, 4, 5, -2, 6],
  },
  levi: {
    realName: 'Đỗ Duy Khánh',
    title: '兵长 · 5分钟6级梦魇震惊世界',
    honors: '2017 MSI & S7世界赛 GAM 狂飙野核 · 多届 VCS 冠军',
    styleTags: ['5分钟速6梦魇黑科技', '盲僧/螳螂/男枪', '极致凶悍野核'],
    micCheck: 'S7用疯狂换线+全队让资源5分钟到6级梦魇关灯飞下路震撼全球解说。',
    radarBias: [5, 5, 6, 4, 5],
  },
});

/**
 * 从当前战队 worldbook_entry 中智能提取针对指定选手的教练战术描述行
 */
export function extractPlayerWorldbookNotes(worldbookEntry, playerIgn, role) {
  const text = String(worldbookEntry || '').trim();
  if (!text) return [];
  const ignLower = String(playerIgn || '').trim().toLowerCase();
  const cKey = canonicalPlayerKey(playerIgn);
  const roleCn = ROLE_LABELS_CN[role] || '';
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const matched = [];
  for (const line of lines) {
    const lower = line.toLowerCase();
    const hitIgn = ignLower && (lower.includes(ignLower) || (cKey && cKey.length >= 3 && lower.includes(cKey)));
    const hitRoleBullet = roleCn && /^[-•*]/.test(line) && line.slice(0, 18).includes(roleCn);
    if (hitIgn || hitRoleBullet) {
      matched.push(line.replace(/^[-•*]\s*/, ''));
    }
  }
  return matched;
}

/**
 * 扫描全库 worldbook_presets，汇总某位选手在 S6–S9 的历年效力轨迹
 */
export function collectPlayerCareerTimeline(playerIgn, allPresets = []) {
  const key = canonicalPlayerKey(playerIgn);
  if (!key || !Array.isArray(allPresets)) return [];
  const stints = [];
  const seen = new Set();

  for (const preset of allPresets) {
    if (!preset) continue;
    let foundRole = null;
    let foundPlayer = null;
    let isBench = false;
    for (const [r, p] of Object.entries(preset.players || {})) {
      if (canonicalPlayerKey(p?.ign) === key) {
        foundRole = r;
        foundPlayer = p;
        break;
      }
    }
    if (!foundPlayer && Array.isArray(preset.bench)) {
      const b = preset.bench.find((p) => canonicalPlayerKey(p?.ign) === key);
      if (b) {
        foundRole = b.role || 'Mid';
        foundPlayer = b;
        isBench = true;
      }
    }
    if (!foundPlayer) continue;
    const dedupeKey = `${preset.season}:${preset.team_tag}:${foundRole}:${foundPlayer.ovr}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    stints.push({
      presetId: preset.preset_id,
      season: preset.season || '',
      teamTag: preset.team_tag || '',
      teamName: preset.team_name || '',
      region: preset.region || 'LPL',
      role: foundRole,
      ovr: Number(foundPlayer.ovr) || 85,
      ign: foundPlayer.ign,
      isBench,
      activeFrom: preset.active_from || '',
      activeTo: preset.active_to || '',
    });
  }

  stints.sort((a, b) => (a.activeFrom || a.season).localeCompare(b.activeFrom || b.season));
  return stints;
}

/**
 * 计算选手五维能力指标（60–99）
 */
export function computePlayerRadarStats(player, role, dossier = null, championsDict = null) {
  const base = Math.min(99, Math.max(60, Number(player?.ovr) || 85));
  const sigs = Array.isArray(player?.signatures) ? player.signatures : [];
  const classCounts = { FIGHTER: 0, TANK: 0, MAGE: 0, ASSASSIN: 0, MARKSMAN: 0, SUPPORT: 0 };
  const uniqueClasses = new Set();

  for (const cid of sigs) {
    const roles = championsDict?.[cid]?.roles || [];
    for (const cls of getChampionClasses(cid, roles)) {
      classCounts[cls] = (classCounts[cls] || 0) + 1;
      uniqueClasses.add(cls);
    }
  }

  let laning = base;
  let teamfight = base;
  let macro = base - 1;
  let pool = Math.min(98, Math.max(68, base - 4 + Math.min(10, sigs.length * 1.6) + uniqueClasses.size * 1.4));
  let clutch = base - 1;

  // 根据分路与英雄池定位微调特征曲线
  if (role === 'Top') {
    laning += (classCounts.FIGHTER + classCounts.ASSASSIN > classCounts.TANK ? 3 : -1);
    teamfight += (classCounts.TANK >= 2 ? 3 : 1);
  } else if (role === 'Jungle') {
    macro += 4;
    laning += (classCounts.ASSASSIN + classCounts.FIGHTER >= 2 ? 2 : -1);
  } else if (role === 'Mid') {
    laning += (classCounts.ASSASSIN >= 1 ? 3 : 1);
    macro += 2;
  } else if (role === 'ADC') {
    teamfight += 4;
    laning += 2;
    macro -= 2;
  } else if (role === 'Support') {
    macro += 5;
    teamfight += 2;
    laning += (classCounts.SUPPORT >= 2 ? 1 : 0);
  }

  if (Array.isArray(dossier?.radarBias) && dossier.radarBias.length === 5) {
    const [bL, bT, bM, bP, bC] = dossier.radarBias;
    laning += bL;
    teamfight += bT;
    macro += bM;
    pool += bP;
    clutch += bC;
  }

  const clamp = (v) => Math.min(99, Math.max(62, Math.round(v)));
  return [
    { key: 'laning', label: '对线压制', value: clamp(laning) },
    { key: 'teamfight', label: '团战发挥', value: clamp(teamfight) },
    { key: 'macro', label: '游走控图', value: clamp(macro) },
    { key: 'pool', label: '英雄海深', value: clamp(pool) },
    { key: 'clutch', label: '大赛抗压', value: clamp(clutch) },
  ];
}

/**
 * 渲染五维能力海克斯五边形雷达图 SVG
 */
export function renderPlayerRadarSvg(stats = [], size = 216) {
  const cx = 132;
  const cy = 104;
  const maxR = 62;
  const angles = [-90, -18, 54, 126, 198].map((deg) => (deg * Math.PI) / 180);

  const pointAt = (idx, ratio) => {
    const r = maxR * ratio;
    const x = cx + r * Math.cos(angles[idx]);
    const y = cy + r * Math.sin(angles[idx]);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  const rings = [0.35, 0.68, 1].map((lv) => {
    const pts = [0, 1, 2, 3, 4].map((i) => pointAt(i, lv)).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="rgba(200,170,110,${lv === 1 ? '0.45' : '0.2'})" stroke-width="1"/>`;
  }).join('');

  const axes = [0, 1, 2, 3, 4].map((i) => {
    const [x, y] = pointAt(i, 1).split(',');
    return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(200,170,110,0.22)" stroke-width="1"/>`;
  }).join('');

  const dataPts = stats.slice(0, 5).map((s, i) => {
    const norm = Math.max(0.18, Math.min(1, ((Number(s.value) || 75) - 55) / 44));
    return pointAt(i, norm);
  });

  const labels = stats.slice(0, 5).map((s, i) => {
    const labelR = i === 0 ? maxR + 18 : maxR + 24;
    const lx = cx + labelR * Math.cos(angles[i]);
    const ly = cy + labelR * Math.sin(angles[i]);
    const anchor = i === 1 ? 'start' : i === 4 ? 'end' : 'middle';
    const nudgeX = i === 1 ? -14 : i === 4 ? 14 : 0;
    return `<text x="${(lx + nudgeX).toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="${anchor}" fill="#e2d6b5" font-size="10.5" font-weight="700">${esc(s.label)} ${Number(s.value)}</text>`;
  }).join('');

  const dots = dataPts.map((pt) => {
    const [x, y] = pt.split(',');
    return `<circle cx="${x}" cy="${y}" r="3.2" fill="#0ac8b9" stroke="#f0e6d2" stroke-width="1.2"/>`;
  }).join('');

  return `<svg class="mc-player-radar-svg" viewBox="-10 0 284 208" width="${size}" height="${Math.round(size * 0.732)}" role="img" aria-label="选手五维能力雷达图" xmlns="http://www.w3.org/2000/svg">
    ${rings}
    ${axes}
    <polygon points="${dataPts.join(' ')}" fill="rgba(10, 200, 185, 0.24)" stroke="#0ac8b9" stroke-width="2"/>
    ${dots}
    ${labels}
  </svg>`;
}

/**
 * 组装某位队员（首发或替补）的完整档案数据视图
 */
export function buildPlayerDossier({
  player,
  role,
  team,
  allPresets = [],
  champions = {},
  stagePool = null,
  isBench = false,
  benchIndex = -1,
} = {}) {
  const key = canonicalPlayerKey(player?.ign);
  const enc = Object.hasOwn(PRO_PLAYER_DOSSIERS, key) ? PRO_PLAYER_DOSSIERS[key] : null;
  const realName = player?.real_name || enc?.realName || (player?.isCustomProtagonist ? '自定义生涯主角' : '');
  const title = player?.title || enc?.title || (player?.isCustomProtagonist ? '青训新星 · 替补奇兵' : `${team?.team_tag || ''} ${ROLE_LABELS_CN[role] || role}选手`);
  const worldbookNotes = extractPlayerWorldbookNotes(team?.worldbook_entry, player?.ign, isBench ? '' : role);
  const careerStints = collectPlayerCareerTimeline(player?.ign, allPresets);
  const radarStats = computePlayerRadarStats(player, role, enc, champions);

  const sigs = Array.isArray(player?.signatures) ? player.signatures : [];
  const archetypeSummary = [...new Set(sigs.flatMap((id) => getChampionClasses(id, champions?.[id]?.roles || [])))].map((k) => ARCHETYPE_LABELS_CN[k] || k);
  const styleTags = enc?.styleTags?.length
    ? enc.styleTags
    : [
        ...(archetypeSummary.length ? [`擅长${archetypeSummary.slice(0, 2).join(' / ')}体系`] : []),
        `${ROLE_LABELS_CN[role] || role}${isBench ? '轮换奇兵' : '主力坐镇'}`,
        Number(player?.ovr) >= 90 ? '明星核心C位' : '团队战术拼图',
      ];

  const primarySigId = sigs.find((id) => champions?.[id]?.splash_url || stagePool?.byId?.[id]?.splash_url) || '';
  const primaryChamp = (primarySigId && (stagePool?.byId?.[primarySigId] || champions?.[primarySigId])) || null;

  return {
    ign: player?.ign || '',
    role,
    ovr: Number(player?.ovr) || 85,
    tierMeta: getOvrTierMeta(player?.ovr),
    realName,
    title,
    birthDate: enc?.birthDate || '',
    debutDate: enc?.debutDate || '',
    honors: enc?.honors || '',
    styleTags,
    micCheck: enc?.micCheck || '',
    customBio: player?.bio || '',
    worldbookNotes,
    careerStints,
    radarStats,
    primaryChamp,
    isBench,
    benchIndex,
  };
}
