import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { PATCH_DAYS, clientPatch, getRealmEventsForDate, patchDay } from '../engine/rift_patches.js';
import { MECHANIC_FORM_SHIFT_EVENTS, SYSTEM_PATCH_EVENTS, resolveActiveRiftMechanics as rules } from '../engine/timeline_rules.js';
import { createCalendarMaster, isCalendarDate } from '../engine/calendar_master.js';
import { CalendarTab } from '../ui/tab_calendar_draw.js';
import { LOCAL_MARKS } from '../ui/team_marks.js';
import { createPreviewServer } from '../dev_server.mjs';

const load = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const timelineStages = load('timeline_meta');
const worldbookPresets = load('worldbook_presets');
const master = createCalendarMaster(timelineStages, worldbookPresets, load('calendar_config'), load('champions'));
const tab = new CalendarTab({ timelineStages, worldbookPresets, lplSchedule: load('lpl_schedule'), history: load('tournament_history') });
const show = date => tab.renderSystemCalendar(master.resolve(date).stage, {}, date);

test('四季完整补丁表、b 版及同版本热修逐日可定位，详情不丢同类或同日改动', () => {
  assert.equal(new Set(SYSTEM_PATCH_EVENTS.map(e => e.id)).size, SYSTEM_PATCH_EVENTS.length);
  assert.deepEqual(PATCH_DAYS.flatMap(d => d.events), SYSTEM_PATCH_EVENTS);
  assert.equal(PATCH_DAYS.length, 104);
  for (const major of [6, 7, 8, 9]) {
    const nums = Array.from({length: 24}, (_, i) => `${major}.${i+1}`);
    assert.deepEqual(PATCH_DAYS.filter(d => !d.hotfix && d.patch.startsWith(`${major}.`) && !d.patch.endsWith('b')).map(d => d.patch), nums);
  }
  let previous = '';
  for (const day of PATCH_DAYS) {
    assert.ok(isCalendarDate(day.date) && day.date > previous);
    previous = day.date;
    assert.equal(clientPatch(day.date), day.patch);
    const html = show(day.date);
    const cell = html.split(`data-cal-day="${day.date}"`)[1].split('</button>')[0];
    assert.ok(cell.includes(`data-cal-patch="${day.patch}"`), day.date);
    assert.ok(html.includes(`data-cal-jump-sys-date="${day.date}"`));
    assert.ok(html.includes(`/en-us/V${day.patch}"`));
    const shownIds = [...html.matchAll(/data-cal-change="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(shownIds).size, shownIds.length, `${day.date} 同日机制不应重复渲染`);
    // 详情固定合并当日所有服务器的机制；该日韩服/美服的机制必须全部包含，不能因同日多服更新被挤掉。
    for (const ev of day.events) assert.ok(shownIds.includes(ev.id), `${day.date} 缺少 ${ev.id}`);
    if (!day.events.length && !getRealmEventsForDate(day.date).some(re => re.events.length)) {
      assert.ok(html.includes('未收录中立资源'));
    }
  }
  assert.equal(patchDay('2019-11-20').events.length, 11);
  assert.equal(patchDay('2019-11-25').events.length, 2);
});

test('版本、上线和技能变化共存；赛程仍显示比赛日的队徽', () => {
  const cell = show('2018-03-07').split('data-cal-day="2018-03-07"')[1].split('</button>')[0];
  assert.ok(cell.includes('🆕卡莎') && cell.includes('data-cal-patch="8.5"'));
  for (const ev of MECHANIC_FORM_SHIFT_EVENTS) {
    assert.equal(patchDay(ev.date).patch, ev.patch);
    assert.ok(show(ev.date).split('mc-cal-champ-list')[1].split('mc-cal-sys-card')[0].includes(ev.note));
  }
  assert.match(show('2017-11-04'), /team_marks\/SKT\.webp/);
  assert.match(show('2019-11-03'), /team_marks\/T1\.webp/);
});

test('首塔金、河蟹、漏斗、先锋、塔皮及年末 b 版在临界日切换，指令不提前套用热修', () => {
  assert.equal(rules('2016-01-01').effectivePatch, '5.24');
  // 以下均以比赛服（TR）实际启用日为准；客户端/韩服提前上线不再影响职业比赛机制。
  assert.match(rules('2016-08-01').turret.firstBrickRule, /无一血塔/);
  for (const [date, gold] of [['2016-08-02', 400], ['2017-03-01', 400], ['2017-03-02', 300], ['2018-11-27', 300], ['2018-11-28', 150]]) {
    assert.ok(rules(date).promptDirectiveSummary.includes(`一血塔 +${gold}g`), date);
  }
  assert.match(rules('2016-11-16').neutral.heraldRule, /6:00/);
  assert.match(rules('2016-11-17').neutral.heraldRule, /10:00/);
  assert.match(rules('2016-12-13').jungle.campRespawnRule, /回复 100/);
  assert.match(rules('2016-12-14').jungle.campRespawnRule, /回复 70/);
  assert.match(rules('2018-05-22').jungle.scuttleRule, /2:15 首刷/);
  assert.match(rules('2018-05-23').jungle.scuttleRule, /2:00 首波双蟹/);
  assert.match(rules('2018-05-23').jungle.scuttleRule, /135 秒/);
  assert.match(rules('2018-06-06').jungle.scuttleRule, /135 秒/);
  assert.match(rules('2018-06-07').jungle.scuttleRule, /150 秒/);
  assert.doesNotMatch(rules('2018-08-07').jungle.visionAndItemRule, /补刀全队最高/);
  assert.match(rules('2018-08-08').jungle.visionAndItemRule, /补刀全队最高/);
  assert.doesNotMatch(rules('2018-11-28').jungle.visionAndItemRule, /野怪猎人/);
  assert.match(rules('2019-01-16').jungle.visionAndItemRule, /野怪金币一半/);
  assert.match(rules('2019-11-26').promptDirectiveSummary, /每层 160g/);
  assert.match(rules('2019-11-27').promptDirectiveSummary, /每层 120g/);
  assert.match(rules('2019-12-20').neutral.dragonRule, /180 秒/);
  assert.match(rules('2019-12-21').neutral.dragonRule, /150 秒/);
  assert.equal(rules('2019-12-21').effectivePatch, '9.24b');
});

test('大赛期间保留客户端发布日期但限制比赛服，支持显式版本与只读预览', () => {
  for (const [date, patch] of [['2016-05-04','6.8'],['2016-10-05','6.18'],['2017-05-17','7.8'],['2017-10-25','7.18'],['2018-05-16','8.8'],['2018-10-24','8.19'],['2019-05-14','9.8'],['2019-11-06','9.19']]) {
    const mech = rules(date, master.resolve(date).stage);
    assert.equal(mech.effectivePatch, patch);
    assert.notEqual(mech.publicPatch, patch);
    assert.ok(show(date).includes(`大赛锁定 ${patch}`));
  }
  const date = '2018-05-16';
  const stage = master.resolve(date).stage;
  assert.equal(rules(date, { ...stage, patch_covered: true, patch: '8.10', patch_ordinal: 810 }).effectivePatch, '8.10');
  const view = tab.renderSystemCalendar(master.resolve('2019-10-20').stage, {}, '2019-10-20', {}, {}, {enabled:true}, {stage,date});
  assert.ok(view.includes('大赛锁定 8.8') && !view.includes('data-cal-goto-meta'));
});

test('独立预览只允许清单中的 WebP 和客户端代码，不公开素材说明或其他路径', async t => {
  const server = createPreviewServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const head = path => fetch(`http://127.0.0.1:${server.address().port}/${path}`, { method: 'HEAD' });
  for (const key of LOCAL_MARKS) {
    const res = await head(`ui/team_marks/${key}.webp`);
    assert.equal(res.status, 200, key);
    assert.equal(res.headers.get('content-type'), 'image/webp');
  }
  for (const path of ['engine/rift_patches.js', 'ui/team_marks.js']) assert.equal((await head(path)).status, 200);
  for (const path of ['ui/team_marks/README.md', 'ui/team_marks/UNKNOWN.webp']) assert.equal((await head(path)).status, 404);
});
