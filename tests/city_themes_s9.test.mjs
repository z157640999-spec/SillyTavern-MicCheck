import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { CITY_THEMES, resolveCityThemeForMatch } from '../ui/city_themes.js';
import { createPreviewServer } from '../dev_server.mjs';
import { CalendarTab } from '../ui/tab_calendar_draw.js';

test('resolveCityThemeForMatch maps S9 host city paris and S9_WORLDS fallback while keeping other cities', () => {
  assert.equal(resolveCityThemeForMatch('巴黎雅高酒店竞技场').id, 'paris');
  assert.equal(resolveCityThemeForMatch('法国巴黎天顶体育馆').id, 'paris');
  assert.equal(resolveCityThemeForMatch('马德里维斯塔阿莱格里宫', 'S9_WORLDS').id, 'paris');
  assert.equal(resolveCityThemeForMatch('上海东方体育中心').id, 'shanghai');
  assert.equal(resolveCityThemeForMatch('北京国家体育场（鸟巢）').id, 'beijing');
  assert.equal(resolveCityThemeForMatch('韩国仁川文鹤竞技场').id, 'incheon');
  assert.equal(resolveCityThemeForMatch('武汉体育中心').id, 'wuhan');
});

test('dev_server serves /assets/city_themes/paris.jpg and all 14 CITY_THEMES with 200 image/jpeg', async () => {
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
    const themes = Object.values(CITY_THEMES);
    assert.equal(themes.length, 14, 'CITY_THEMES should have 14 entries');
    for (const theme of themes) {
      const imgRes = await fetchStatus(theme.imagePath);
      assert.equal(imgRes.status, 200, `${theme.imagePath} should return 200`);
      assert.match(imgRes.contentType || '', /^image\/jpeg/, `${theme.imagePath} content-type`);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

function makeS9Tab(selectedDate) {
  const timelineStages = [
    { id: 'S9_WORLDS', season: 'S9', stage_name: 'S9 全球总决赛决赛', date_range: '2019-11-10 ~ 2019-11-10', default_date: '2019-11-10', patch: '9.19', patch_covered: true },
  ];
  const lplSchedule = [
    { id: 's9_final', date: '2019-11-10', time: '20:00', stageId: 'S9_WORLDS', category: 'WORLDS', round: 'S9 全球总决赛决赛', format: 'BO5', blue: 'FPX', red: 'G2', venue: '巴黎雅高酒店竞技场' },
  ];
  const tab = new CalendarTab({ timelineStages, worldbookPresets: [], lplSchedule });
  tab.viewYear = 2019;
  tab.viewMonth = 11;
  tab.selectedDate = selectedDate;
  tab.lastStageId = 'S9_WORLDS';
  return tab;
}

test('S9 rest day 2019-11-08 renders paris theme, 2 days countdown, teams, venue, and next-match highlight', () => {
  const tab = makeS9Tab('2019-11-08');
  const html = tab.renderSystemCalendar(tab.timelineStages[0], {}, '2019-11-08');
  assert.match(html, /mc-rest-hero-card/);
  assert.match(html, /2 天后/);
  assert.match(html, /paris\.jpg/);
  assert.match(html, /FPX/);
  assert.match(html, /G2/);
  assert.match(html, /巴黎雅高酒店竞技场/);
  assert.match(html, /class="[^"]*is-next-match[^"]*"[^>]*data-cal-day="2019-11-10"/);
});

test('S9 match day 2019-11-10 hero card renders watermark layer for FPX and G2', () => {
  const tab = makeS9Tab('2019-11-10');
  const html = tab.renderSystemCalendar(tab.timelineStages[0], {}, '2019-11-10');
  assert.match(html, /mc-hero-watermark-layer/);
  assert.match(html, /mc-hero-wm is-blue/);
  assert.match(html, /mc-hero-wm is-red/);
  assert.match(html, /FPX/);
  assert.match(html, /G2/);
});
