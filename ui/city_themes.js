// 举办城市主题背景映射（收录 14 个城市：S6–S9 主城 + 南京/里约/釜山/光州，其余 9 城因生图后端 503 容量限制暂待补齐）

const makeCityTheme = (id, name) => Object.freeze({
  id,
  name,
  imagePath: `/assets/city_themes/${id}.jpg`,
  imageUrl: new URL(`../assets/city_themes/${id}.jpg`, import.meta.url).href,
});

export const CITY_THEMES = Object.freeze({
  shanghai: makeCityTheme('shanghai', '上海'),
  guangzhou: makeCityTheme('guangzhou', '广州'),
  wuhan: makeCityTheme('wuhan', '武汉'),
  beijing: makeCityTheme('beijing', '北京'),
  los_angeles: makeCityTheme('los_angeles', '洛杉矶'),
  new_york: makeCityTheme('new_york', '纽约'),
  chicago: makeCityTheme('chicago', '芝加哥'),
  san_francisco: makeCityTheme('san_francisco', '旧金山'),
  incheon: makeCityTheme('incheon', '仁川'),
  paris: makeCityTheme('paris', '巴黎'),
  nanjing: makeCityTheme('nanjing', '南京'),
  rio: makeCityTheme('rio', '里约热内卢'),
  busan: makeCityTheme('busan', '釜山'),
  gwangju: makeCityTheme('gwangju', '光州'),
});

export const CITY_THEME_PUBLIC_PATHS = Object.freeze(
  Object.values(CITY_THEMES).map((c) => c.imagePath),
);

const VENUE_RULES = [
  [/洛杉矶|斯台普斯/i, 'los_angeles'],
  [/纽约|麦迪逊/i, 'new_york'],
  [/芝加哥/i, 'chicago'],
  [/旧金山|格雷厄姆/i, 'san_francisco'],
  [/广州/i, 'guangzhou'],
  [/武汉|黄鹤楼/i, 'wuhan'],
  [/北京|鸟巢|五棵松/i, 'beijing'],
  [/仁川|文鹤/i, 'incheon'],
  [/巴黎|雅高|天顶/i, 'paris'],
  [/南京|青奥体育/i, 'nanjing'],
  [/里约|热内斯/i, 'rio'],
  [/釜山|BEXCO/i, 'busan'],
  [/光州/i, 'gwangju'],
  [/上海/i, 'shanghai'],
];

export function resolveCityThemeForMatch(venue = '', stageId = '') {
  const v = String(venue || '');
  for (const [re, id] of VENUE_RULES) {
    if (re.test(v)) return CITY_THEMES[id];
  }
  if (stageId === 'S8_WORLDS') return CITY_THEMES.incheon;
  if (stageId === 'S9_WORLDS') return CITY_THEMES.paris;
  return CITY_THEMES.shanghai;
}
