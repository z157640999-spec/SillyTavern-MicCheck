import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { CITY_THEMES, resolveCityThemeForMatch } from '../ui/city_themes.js';
import { createPreviewServer } from '../dev_server.mjs';
import { CalendarTab } from '../ui/tab_calendar_draw.js';

test('resolveCityThemeForMatch maps S7 host cities wuhan and beijing alongside shanghai and guangzhou', () => {
  assert.equal(resolveCityThemeForMatch('武汉体育中心体育馆').id, 'wuhan');
  assert.equal(resolveCityThemeForMatch('北京国家体育场（鸟巢）').id, 'beijing');
  assert.equal(resolveCityThemeForMatch('北京五棵松体育馆').id, 'beijing');
  assert.equal(resolveCityThemeForMatch('上海东方体育中心').id, 'shanghai');
  assert.equal(resolveCityThemeForMatch('广州体育馆').id, 'guangzhou');
  assert.equal(resolveCityThemeForMatch('南京奥体中心体育馆').id, 'nanjing');
  assert.equal(resolveCityThemeForMatch('南京青奥体育公园体育馆').id, 'nanjing');
  assert.equal(resolveCityThemeForMatch('巴西里约热内卢热内斯竞技场').id, 'rio');
});

test('dev_server serves /assets/city_themes/wuhan.jpg and beijing.jpg with 200 image/jpeg', async () => {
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
    for (const id of ['wuhan', 'beijing', 'nanjing', 'rio']) {
      const imgPath = CITY_THEMES[id].imagePath;
      const imgRes = await fetchStatus(imgPath);
      assert.equal(imgRes.status, 200, `${imgPath} should return 200`);
      assert.match(imgRes.contentType || '', /^image\/jpeg/, `${imgPath} content-type`);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

function makeS7Tab(selectedDate) {
  const timelineStages = [
    { id: 'S7_WORLDS_GRP', season: 'S7', stage_name: 'S7 全球总决赛小组赛', date_range: '2017-10-05 ~ 2017-10-15', default_date: '2017-10-05', patch: '7.18', patch_covered: true },
  ];
  const lplSchedule = [
    { id: 's7_grp_1', date: '2017-10-05', time: '15:00', stageId: 'S7_WORLDS_GRP', category: 'WORLDS', round: '小组赛揭幕战', format: 'BO1', group: 'C', blue: 'RNG', red: 'FB', venue: '武汉体育中心体育馆' },
    { id: 's7_grp_2', date: '2017-10-05', time: '17:00', stageId: 'S7_WORLDS_GRP', category: 'WORLDS', round: '小组赛第一轮', format: 'BO1', group: 'A', blue: 'SKT', red: 'C9', venue: '武汉体育中心体育馆' },
  ];
  const tab = new CalendarTab({ timelineStages, worldbookPresets: [], lplSchedule });
  tab.viewYear = 2017;
  tab.viewMonth = 10;
  tab.selectedDate = selectedDate;
  tab.lastStageId = 'S7_WORLDS_GRP';
  return tab;
}

test('S7 rest day renders wuhan theme, diamond VS emblem, recent focus list, and next-match highlight', () => {
  const tab = makeS7Tab('2017-10-01');
  const html = tab.renderSystemCalendar(tab.timelineStages[0], {}, '2017-10-01');
  assert.match(html, /mc-rest-hero-card/);
  assert.match(html, /4 天后/);
  assert.match(html, /wuhan\.jpg/);
  assert.match(html, /RNG/);
  assert.match(html, /FB/);
  assert.match(html, /mc-recent-focus-section/);
  assert.match(html, /mc-hero-vs-emblem/);
  assert.match(html, /class="[^"]*is-next-match[^"]*"[^>]*data-cal-day="2017-10-05"/);
});

test('S7 match day hero card renders watermark layer for RNG and FB', () => {
  const tab = makeS7Tab('2017-10-05');
  const html = tab.renderSystemCalendar(tab.timelineStages[0], {}, '2017-10-05');
  assert.match(html, /mc-hero-watermark-layer/);
  assert.match(html, /mc-hero-wm is-blue/);
  assert.match(html, /mc-hero-wm is-red/);
  assert.match(html, /RNG/);
  assert.match(html, /FB/);
});
