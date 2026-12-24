import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { CITY_THEMES, resolveCityThemeForMatch } from '../ui/city_themes.js';
import { createPreviewServer } from '../dev_server.mjs';
import { CalendarTab } from '../ui/tab_calendar_draw.js';

test('resolveCityThemeForMatch maps S8 host city incheon and S8_WORLDS fallback while keeping shanghai and beijing', () => {
  assert.equal(resolveCityThemeForMatch('韩国仁川文鹤竞技场').id, 'incheon');
  assert.equal(resolveCityThemeForMatch('釜山 BEXCO 礼堂', 'S8_WORLDS').id, 'busan');
  assert.equal(resolveCityThemeForMatch('韩国釜山 BEXCO 会展中心').id, 'busan');
  assert.equal(resolveCityThemeForMatch('光州女子大学体育馆').id, 'gwangju');
  assert.equal(resolveCityThemeForMatch('未收录城市体育馆', 'S8_WORLDS').id, 'incheon');
  assert.equal(resolveCityThemeForMatch('上海东方体育中心').id, 'shanghai');
  assert.equal(resolveCityThemeForMatch('北京国家体育场（鸟巢）').id, 'beijing');
});

test('dev_server serves /assets/city_themes/incheon.jpg with 200 image/jpeg', async () => {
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
    for (const id of ['incheon', 'busan', 'gwangju']) {
      const imgPath = CITY_THEMES[id].imagePath;
      const imgRes = await fetchStatus(imgPath);
      assert.equal(imgRes.status, 200, `${imgPath} should return 200`);
      assert.match(imgRes.contentType || '', /^image\/jpeg/, `${imgPath} content-type`);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

function makeS8Tab(selectedDate) {
  const timelineStages = [
    { id: 'S8_WORLDS', season: 'S8', stage_name: 'S8 全球总决赛决赛', date_range: '2018-11-03 ~ 2018-11-03', default_date: '2018-11-03', patch: '8.19', patch_covered: true },
  ];
  const lplSchedule = [
    { id: 's8_final', date: '2018-11-03', time: '15:30', stageId: 'S8_WORLDS', category: 'WORLDS', round: 'S8 全球总决赛决赛', format: 'BO5', blue: 'iG', red: 'FNC', venue: '韩国仁川文鹤竞技场' },
  ];
  const tab = new CalendarTab({ timelineStages, worldbookPresets: [], lplSchedule });
  tab.viewYear = 2018;
  tab.viewMonth = 11;
  tab.selectedDate = selectedDate;
  tab.lastStageId = 'S8_WORLDS';
  return tab;
}

test('S8 rest day 2018-11-01 renders incheon theme, 2 days countdown, teams, venue, and next-match highlight', () => {
  const tab = makeS8Tab('2018-11-01');
  const html = tab.renderSystemCalendar(tab.timelineStages[0], {}, '2018-11-01');
  assert.match(html, /mc-rest-hero-card/);
  assert.match(html, /2 天后/);
  assert.match(html, /incheon\.jpg/);
  assert.match(html, /iG/);
  assert.match(html, /FNC/);
  assert.match(html, /韩国仁川文鹤竞技场/);
  assert.match(html, /class="[^"]*is-next-match[^"]*"[^>]*data-cal-day="2018-11-03"/);
});

test('S8 match day 2018-11-03 hero card renders watermark layer for iG and FNC', () => {
  const tab = makeS8Tab('2018-11-03');
  const html = tab.renderSystemCalendar(tab.timelineStages[0], {}, '2018-11-03');
  assert.match(html, /mc-hero-watermark-layer/);
  assert.match(html, /mc-hero-wm is-blue/);
  assert.match(html, /mc-hero-wm is-red/);
  assert.match(html, /iG/);
  assert.match(html, /FNC/);
});
