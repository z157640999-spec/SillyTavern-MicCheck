import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { CITY_THEMES, resolveCityThemeForMatch } from '../ui/city_themes.js';
import { createPreviewServer } from '../dev_server.mjs';
import { CalendarTab } from '../ui/tab_calendar_draw.js';

test('resolveCityThemeForMatch maps all 6 S6 host cities and falls back to shanghai', () => {
  assert.equal(resolveCityThemeForMatch('上海旗忠网球中心').id, 'shanghai');
  assert.equal(resolveCityThemeForMatch('广州国际体育演艺中心').id, 'guangzhou');
  assert.equal(resolveCityThemeForMatch('洛杉矶斯台普斯中心').id, 'los_angeles');
  assert.equal(resolveCityThemeForMatch('纽约麦迪逊广场花园').id, 'new_york');
  assert.equal(resolveCityThemeForMatch('芝加哥剧院').id, 'chicago');
  assert.equal(resolveCityThemeForMatch('旧金山比尔·格雷厄姆市政礼堂').id, 'san_francisco');
  assert.equal(resolveCityThemeForMatch('未知场馆', 'S6_SPRING_REG').id, 'shanghai');
});

test('dev_server serves /ui/city_themes.js and all 6 S6 city theme jpgs with 200', async () => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const fetchStatus = (urlPath) => new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: urlPath }, (res) => {
      res.resume();
      res.on('end', () => resolve({ status: res.statusCode, contentType: res.headers['content-type'] }));
    });
    req.on('error', reject);
  });
  try {
    const jsRes = await fetchStatus('/ui/city_themes.js');
    assert.equal(jsRes.status, 200);
    for (const city of Object.values(CITY_THEMES)) {
      const imgRes = await fetchStatus(city.imagePath);
      assert.equal(imgRes.status, 200, `${city.imagePath} should return 200`);
      assert.match(imgRes.contentType || '', /^image\/jpeg/, `${city.imagePath} content-type`);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

function makeTab(selectedDate) {
  const timelineStages = [
    { id: 'S6_SPRING_REG', season: 'S6', stage_name: 'S6 春季常规赛', date_range: '2016-01-14 ~ 2016-04-10', default_date: '2016-01-14', patch: '5.24', patch_covered: true },
  ];
  const lplSchedule = [
    { id: 's6_open_1', date: '2016-01-14', time: '17:00', stageId: 'S6_SPRING_REG', category: 'LPL_REG', round: '春季赛揭幕战', format: 'BO3', group: 'A', blue: 'EDG', red: 'RNG', venue: '上海虹桥演艺中心' },
    { id: 's6_open_2', date: '2016-01-15', time: '19:00', stageId: 'S6_SPRING_REG', category: 'LPL_REG', round: '第一周常规赛', format: 'BO3', group: 'B', blue: 'IG', red: 'WE', venue: '上海虹桥演艺中心' },
  ];
  const tab = new CalendarTab({ timelineStages, worldbookPresets: [], lplSchedule });
  tab.viewYear = 2016;
  tab.viewMonth = 1;
  tab.selectedDate = selectedDate;
  tab.lastStageId = 'S6_SPRING_REG';
  return tab;
}

test('rest day renders city-themed hero preview card, recent focus list, and next-match cell highlight', () => {
  const tab = makeTab('2016-01-10');
  const html = tab.renderSystemCalendar(tab.timelineStages[0], {}, '2016-01-10');
  assert.match(html, /mc-rest-hero-card/);
  assert.match(html, /4 天后/);
  assert.match(html, /shanghai\.jpg/);
  assert.match(html, /mc-recent-focus-section/);
  assert.match(html, /查看揭幕日赛程/);
  assert.match(html, /class="[^"]*is-next-match[^"]*"[^>]*data-cal-day="2016-01-14"/);
});

test('match day hero card renders team logo watermark layer', () => {
  const tab = makeTab('2016-01-14');
  const html = tab.renderSystemCalendar(tab.timelineStages[0], {}, '2016-01-14');
  assert.match(html, /mc-hero-watermark-layer/);
  assert.match(html, /mc-hero-wm is-blue/);
  assert.match(html, /mc-hero-wm is-red/);
});
