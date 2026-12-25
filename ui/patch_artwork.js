// 官方 Riot 英雄原画与本地装备/符文图标映射 + 补丁数值对比提取（纯函数，无 AI 生图）

const DDRAGON_SPLASH = (champ) => `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${champ}_0.jpg`;
const LOCAL_ITEM = (id) => `/assets/items/6.18/${id}.png`;
const LOCAL_KEYSTONE = (name) => `/assets/loadout/keystones/${name}.png`;

const CATEGORY_FALLBACK = Object.freeze({
  JUNGLE_RESOURCE: { backdrop: 'Ivern', accentClass: 'is-sys-jungle' },
  NEUTRAL_OBJECTIVE: { backdrop: 'Shyvana', accentClass: 'is-sys-neutral' },
  TURRET_MECHANIC: { backdrop: 'Azir', accentClass: 'is-sys-turret' },
  ITEM_RUNE: { backdrop: 'Ornn', accentClass: 'is-sys-item-rune' },
});

const KEYWORD_RULES = [
  {
    re: /兹若特|传送门|虚空之门/,
    resolve: () => ({ backdrop: 'Malzahar', iconUrl: LOCAL_ITEM('3512'), iconAlt: '兹若特传送门' }),
  },
  {
    re: /穿甲|锯齿|幽梦|暮刃|幕刃|夜之锋刃/,
    resolve: (src) => {
      if (/幽梦/.test(src)) return { backdrop: 'Talon', iconUrl: LOCAL_ITEM('3142'), iconAlt: '幽梦之灵' };
      if (/暮刃|幕刃/.test(src)) return { backdrop: 'Talon', iconUrl: LOCAL_ITEM('3147'), iconAlt: '德拉克萨的暮刃' };
      return { backdrop: 'Talon', iconUrl: LOCAL_ITEM('3134'), iconAlt: '锯齿短匕' };
    },
  },
  {
    re: /黑色切割者|黑切/,
    resolve: () => ({ backdrop: 'Darius', iconUrl: LOCAL_ITEM('3071'), iconAlt: '黑色切割者' }),
  },
  {
    re: /破败|嗜血/,
    resolve: () => ({ backdrop: 'Vayne', iconUrl: LOCAL_ITEM('3153'), iconAlt: '破败王者之刃' }),
  },
  {
    re: /炽热香炉|香炉/,
    resolve: () => ({ backdrop: 'Janna', iconUrl: LOCAL_ITEM('3504'), iconAlt: '炽热香炉' }),
  },
  {
    re: /救赎/,
    resolve: () => ({
      backdrop: 'Soraka',
      iconUrl: 'https://ddragon.leagueoflegends.com/cdn/9.24.2/img/item/3107.png',
      iconAlt: '救赎',
    }),
  },
  {
    re: /护手|血手|斯特拉克/,
    resolve: () => ({ backdrop: 'Darius', iconUrl: LOCAL_ITEM('3053'), iconAlt: '斯特拉克的挑战护手' }),
  },
  {
    re: /无尽|暴击|电刀|火炮/,
    resolve: () => ({ backdrop: 'Jhin', iconUrl: LOCAL_ITEM('3031'), iconAlt: '无尽之刃' }),
  },
  {
    re: /羊刀|鬼索/,
    resolve: () => ({ backdrop: 'KogMaw', iconUrl: LOCAL_ITEM('3124'), iconAlt: '鬼索的狂暴之刃' }),
  },
  {
    re: /巨像的勇气|余震/,
    resolve: (src) => (/余震/.test(src)
      ? { backdrop: 'Nautilus', iconUrl: LOCAL_KEYSTONE('aftershock'), iconAlt: '余震' }
      : { backdrop: 'Nautilus', iconUrl: LOCAL_KEYSTONE('courage_of_the_colossus'), iconAlt: '巨像的勇气' }),
  },
  {
    re: /征服者/,
    resolve: () => ({ backdrop: 'Irelia', iconUrl: LOCAL_KEYSTONE('conqueror'), iconAlt: '征服者' }),
  },
  {
    re: /黑暗收割/,
    resolve: () => ({ backdrop: 'Karthus', iconUrl: LOCAL_KEYSTONE('dark_harvest'), iconAlt: '黑暗收割' }),
  },
  {
    re: /行窃预兆|启迪/,
    resolve: () => ({ backdrop: 'Ezreal', iconUrl: LOCAL_KEYSTONE('kleptomancy'), iconAlt: '行窃预兆' }),
  },
  {
    re: /电刑|雷霆/,
    resolve: () => ({ backdrop: 'Zed', iconUrl: LOCAL_KEYSTONE('electrocute'), iconAlt: '电刑' }),
  },
  {
    re: /三相/,
    resolve: () => ({ backdrop: 'Jax', iconUrl: LOCAL_ITEM('3078'), iconAlt: '三相之力' }),
  },
  {
    re: /鸟盾|钢铁烈阳/,
    resolve: () => ({ backdrop: 'Braum', iconUrl: LOCAL_ITEM('3190'), iconAlt: '钢铁烈阳之匣' }),
  },
  {
    re: /沙漏|中娅/,
    resolve: () => ({ backdrop: 'Orianna', iconUrl: LOCAL_ITEM('3157'), iconAlt: '中娅沙漏' }),
  },
  {
    re: /号令之旗/,
    resolve: () => ({ backdrop: 'Heimerdinger', iconUrl: LOCAL_ITEM('3060'), iconAlt: '号令之旗' }),
  },
  {
    re: /镀层|防御塔|一血塔|首塔|高地塔|外塔|内塔|水晶/,
    resolve: (src) => ({ backdrop: /镀层/.test(src) ? 'Ornn' : 'Azir', iconUrl: '', iconAlt: '' }),
  },
  {
    re: /蜜糖果实|果实|占卜花朵|爆裂球果/,
    resolve: () => ({ backdrop: 'Ivern', iconUrl: '', iconAlt: '' }),
  },
  {
    re: /野区|河蟹|魔沼蛙|石甲虫|红蓝|锋喙鸟|暗影狼|首轮|营地|惩戒/,
    resolve: (src) => ({
      backdrop: /魔沼蛙|红蓝|营地|首轮/.test(src) ? 'Maokai' : 'Rengar',
      iconUrl: '',
      iconAlt: '',
    }),
  },
  {
    re: /远古龙|元素龙|小龙|火龙|水龙|风龙|土龙|龙魂/,
    resolve: () => ({ backdrop: 'Shyvana', iconUrl: '', iconAlt: '' }),
  },
  {
    re: /峡谷先锋|先锋/,
    resolve: () => ({ backdrop: 'RekSai', iconUrl: '', iconAlt: '' }),
  },
  {
    re: /大龙|纳什男爵|男爵/,
    resolve: () => ({ backdrop: 'AurelionSol', iconUrl: '', iconAlt: '' }),
  },
];

export function resolvePatchEventArtwork(ev) {
  const category = ev?.category || 'ITEM_RUNE';
  const fallback = CATEGORY_FALLBACK[category] || CATEGORY_FALLBACK.ITEM_RUNE;
  const titleText = `${ev?.title || ''} ${ev?.shortTag || ''}`.trim();
  const fullText = `${titleText} ${ev?.summary || ''}`.trim();

  for (const sourceText of [titleText, fullText]) {
    if (!sourceText) continue;
    for (const rule of KEYWORD_RULES) {
      if (rule.re.test(sourceText)) {
        const hit = rule.resolve(sourceText);
        return {
          backdropUrl: DDRAGON_SPLASH(hit.backdrop),
          iconUrl: hit.iconUrl || '',
          iconAlt: hit.iconAlt || '',
          accentClass: fallback.accentClass,
        };
      }
    }
  }

  return {
    backdropUrl: DDRAGON_SPLASH(fallback.backdrop),
    iconUrl: '',
    iconAlt: '',
    accentClass: fallback.accentClass,
  };
}

const VALUE_TOKEN = '\\d+(?::\\d+)?(?:\\.\\d+)?(?:[–\\-~]\\d+(?::\\d+)?(?:\\.\\d+)?)?(?:%|秒|金|g|层|点|码)?';
const ARROW_DIFF_RE = new RegExp(`(${VALUE_TOKEN})\\s*(?:→|->)\\s*(${VALUE_TOKEN}(?:\\s*(?:%|秒|金|g|层|点|码))?)`);
const CN_CHANGE_DIFF_RE = new RegExp(
  `由\\s*(${VALUE_TOKEN})\\s*(?:大幅|小幅|略微|显著|统一|均)?(?:提升|提高|上调|增强|增加|降低|下降|下调|削弱|减少|延长|缩短|调整|调|改|变)[至到为]\\s*(${VALUE_TOKEN}(?:\\s*(?:%|秒|金|g|层|点|码))?)`,
);

function extractDiffLabel(text, matchIndex) {
  const prefix = text.slice(0, matchIndex);
  const seg = prefix.split(/[；。，,;!！?？]/).pop() || '';
  const cleaned = seg
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/^(?:并|且|其中|以及|同时|另外)/, '')
    .replace(/(?:均由|均从|均|由|从|改至|降至|升至|提升至)\s*$/, '')
    .trim();
  if (!cleaned) return '';
  return cleaned.length > 14 ? cleaned.slice(-14) : cleaned;
}

export function extractPrimaryDiff(summary = '') {
  const text = String(summary || '').trim();
  if (!text) return null;

  const arrowMatch = ARROW_DIFF_RE.exec(text);
  const cnMatch = CN_CHANGE_DIFF_RE.exec(text);

  let chosen = null;
  if (arrowMatch && cnMatch) {
    chosen = cnMatch.index < arrowMatch.index ? cnMatch : arrowMatch;
  } else {
    chosen = arrowMatch || cnMatch;
  }
  if (!chosen) return null;

  const before = chosen[1].trim();
  const after = chosen[2].trim();
  if (!before || !after || before === after) return null;

  return {
    label: extractDiffLabel(text, chosen.index),
    before,
    after,
  };
}
