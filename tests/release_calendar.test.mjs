import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AppShell } from '../ui/app_shell.js';
import { CalendarTab } from '../ui/tab_calendar_draw.js';
import { buildLplSeasonPointsStandings, classifyLPLPlayoffBracket } from '../engine/tournament_draw_scripts.js';
import { createSeriesState } from '../engine/series_manager.js';
import { lockHistoricalBeforeCareerStart, validateCareerDateAdvance } from '../engine/roster_manager.js';

const load = (file) => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url)));
const timelineStages = load('timeline_meta');
const worldbookPresets = load('worldbook_presets');
const tournamentHistory = load('tournament_history');
const lplSchedule = load('lpl_schedule');
const options = { timelineStages, worldbookPresets, tournamentHistory, lplSchedule,
  championsDict: load('champions'), calendarData: load('calendar_config'), mountRoot: {} };
const raw = (id) => lplSchedule.find((m) => m.id === id);
const start = () => new AppShell(options);
const pair = (m) => [m.blue, m.red];
const result = (m, winner) => ({ blue: m.blue, red: m.red, winner, loser: m.blue === winner ? m.red : m.blue });

test('2017 MSI: a saved result belongs to both teams; a side swap preserves it, redraw and restore do not revive it', () => {
  const shell = start();
  const sf = raw('MSI_2017_SF2');
  const final = raw('MSI_2017_FINAL');
  assert.ok(shell.skipMatch(sf, { winner: 'WE', score: '3:2' }));
  assert.deepEqual(pair(shell.calendarMatch(final.id)), ['SKT', 'WE']);
  assert.ok(shell.skipMatch(shell.calendarMatch(final.id), { winner: 'SKT', score: '3:1' }));

  assert.ok(shell.changeCalendarPairs('S7_MSI', { MSI_SF2: { blue: 'G2', red: 'WE' } }));
  assert.equal(shell.config.matchResults[sf.id].winner, 'WE');
  assert.equal(shell.config.matchResults[final.id].winner, 'SKT');
  assert.ok(shell.changeCalendarPairs('S7_MSI', { MSI_SF2: { blue: 'SKT', red: 'G2' } }));
  assert.equal(shell.config.matchResults[sf.id], undefined);
  assert.equal(shell.config.matchResults[final.id], undefined);
  assert.equal(shell.tabs.calendar.getDraft({ id: 'S7_MSI' }).winners.MSI_SF2, undefined);
  assert.equal(shell.calendarMatch(final.id).pending, true);
  assert.equal(shell.recordMatchResult(sf, { winner: 'WE', source: 'PLAYED' }), null, 'a late BP completion cannot settle a changed slot');

  const tab = new CalendarTab({ ...options, history: tournamentHistory });
  const stage = timelineStages.find((s) => s.id === 'S7_MSI');
  const html = tab.render(stage, {}, {}, sf.date, shell.config.calendarDrawOverrides, { [sf.id]: result(sf, 'WE') });
  assert.doesNotMatch(html, /已结算：<b>WE/);
  assert.match(html, /跳过（手动选胜负）/);

  assert.ok(shell.skipMatch(shell.calendarMatch(sf.id), { winner: 'G2' }));
  assert.deepEqual(pair(shell.calendarMatch(final.id)), ['SKT', 'G2']);
  assert.ok(shell.restoreCalendarPair('S7_MSI:MSI_SF2'));
  assert.deepEqual(pair(shell.calendarMatch(sf.id)), ['WE', 'G2']);
  assert.equal(shell.config.matchResults[sf.id], undefined);
  assert.equal(shell.config.matchResults[final.id], undefined);
});

test('2017 spring final: skip, manual, played, bracket entry and reset update the same MSI, ranking and qualification projection', () => {
  const shell = start();
  const final = raw('LPL_2017_SP_FINAL');
  const msi = raw('MSI_2017_SF2');
  const summer = raw('LPL_2017_SU_FINAL');
  const tab = shell.tabs.calendar;
  const expectSpring = (winner, runnerUp) => {
    assert.equal(tab.getSpringChampion('S7'), winner);
    assert.match(tab.getDefaultMsiStandingsText('S7'), new RegExp(`LPL:${winner}`));
    assert.deepEqual(pair(shell.calendarMatch(msi.id)), [winner, 'G2']);
    const { spring, summer } = tab.getSeasonPlaces('S7');
    assert.equal(spring[runnerUp], 2);
    const board = buildLplSeasonPointsStandings('S7', spring, summer, { currentDate: '2017-05-01' });
    assert.equal(board.rows.find((x) => x.teamId === winner).springPoints, 90);
    assert.equal(board.rows.find((x) => x.teamId === runnerUp).springPoints, 70);
  };
  assert.equal(shell.skipMatch(final).source, 'HISTORICAL_SKIP');
  expectSpring('WE', 'RNG');
  shell.skipMatch(final, { winner: 'RNG', score: '3:2' });
  expectSpring('RNG', 'WE');
  assert.equal(tab.getDraft({ id: 'S7_SUMMER_PO' }).qualification.fullPointStandings.find((x) => x.teamId === 'WE').springPoints, 70);
  shell.resetMatchResult(final.id);
  expectSpring('WE', 'RNG');
  shell.pure.onSeriesComplete({ matchId: final.id, teams: { A: { team_tag: 'RNG' }, B: { team_tag: 'WE' } }, winnerTag: 'RNG', loserTag: 'WE', finalScore: '3:1' });
  assert.equal(shell.config.matchResults[final.id].source, 'PLAYED');
  expectSpring('RNG', 'WE');
  shell.selectCalendarBracketWinner('S7_SPRING_PO', 'PO_FINAL', final, 'WE');
  assert.equal(shell.config.matchResults[final.id].source, 'MANUAL_BRACKET');
  expectSpring('WE', 'RNG');
  shell.skipMatch(summer, { winner: 'RNG', score: '3:2' });
  const qualification = tab.getDraft({ id: 'S7_SUMMER_PO' }).qualification;
  assert.equal(qualification.seed1.teamId, 'RNG');
  assert.equal(qualification.seed2.teamId, 'EDG');
  assert.deepEqual(shell.config.calendarDrawOverrides['S7_SUMMER_PO:REG_R1'],
    { blue: qualification.gauntletBracket.round1.highSeed, red: qualification.gauntletBracket.round1.lowSeed });
  shell.resetMatchResult(summer.id);
  assert.equal(tab.getDraft({ id: 'S7_SUMMER_PO' }).qualification.seed1.teamId, 'EDG');
  assert.deepEqual(pair(shell.calendarMatch('LPL_2017_REG_R1')), pair(raw('LPL_2017_REG_R1')));
});

test('career verifies the effective pair, not the slot ID; pre-career history stays locked even with legacy overrides', () => {
  const sf = raw('MSI_2017_SF2');
  const validate = (override, score) => validateCareerDateAdvance({
    careerMode: { enabled: true, startedAtDate: sf.date }, currentDate: sf.date, targetDate: '2017-05-21', schedule: [sf],
    drawOverrides: { 'S7_MSI:MSI_SF2': override }, matchResults: { [sf.id]: score },
  });
  assert.equal(validate({ blue: 'SKT', red: 'G2' }, result(sf, 'G2')).reason, 'BLOCKED_KEY_MATCH');
  assert.equal(validate({ blue: 'g2', red: 'we' }, result(sf, 'G2')).ok, true);
  assert.equal(validate({ blue: 'WE', red: 'G2' }, { ...result(sf, 'WE'), loser: 'SKT' }).reason, 'BLOCKED_KEY_MATCH');
  const shell = start();
  shell.changeCalendarPairs('S7_MSI', { MSI_SF2: { blue: 'SKT', red: 'G2' } });
  shell.config.careerMode = { enabled: true, startedAtDate: '2017-05-21', lockedHistoricalSplits: { S7: { spring: true } } };
  lockHistoricalBeforeCareerStart(shell.config, '2017-05-21', lplSchedule);
  shell.persist();
  assert.deepEqual(pair(shell.calendarMatch(sf.id)), pair(sf));
  assert.equal(shell.config.matchResults[sf.id].locked, true);
  shell.resetMatchResult(sf.id);
  assert.equal(shell.config.matchResults[sf.id].winner, 'G2');
  assert.equal(shell.changeCalendarPairs('S7_MSI', { MSI_SF2: { blue: 'SKT', red: 'G2' } }), false);
});

test('S6–S8 playoff load buttons pass real BO5 head starts; generic practice and calendar launch keep their own settings', () => {
  for (const [season, year] of [['S6', 2016], ['S7', 2017], ['S8', 2018]]) {
    const shell = start();
    const stage = timelineStages.find((s) => s.id === `${season}_SPRING_PO`);
    const final = raw(`LPL_${year}_SP_FINAL`);
    shell.setDate(final.date);
    shell.open = () => {};
    shell.close = () => {};
    let started;
    shell.pure.start = (config, _stage, opts) => { started = createSeriesState({ ...opts, teamA: config.blueTeam, teamB: config.redTeam }); };
    shell.config.seriesFormat = 'BO3';
    const tree = classifyLPLPlayoffBracket(season, tournamentHistory.lpl[`${season}_SPRING_REG`]);
    const first = tree.upperHalf.round1;
    const tab = shell.tabs.calendar;
    const html = tab.render(stage, {}, {}, final.date);
    const buttonTag = html.match(new RegExp(`<button[^>]*data-cal-blue="${first.highSeed}"[^>]*data-cal-red="${first.lowSeed}"[^>]*>`))?.[0];
    assert.ok(buttonTag, season);
    const rawOptions = buttonTag.match(/data-cal-series="([^"]+)"/)[1].replaceAll('&quot;', '"');
    let loadMatch;
    const button = { dataset: { calBlue: first.highSeed, calRed: first.lowSeed, calSeries: rawOptions }, addEventListener(_name, cb) { loadMatch = cb; } };
    tab.bind({ querySelector() { return null; }, querySelectorAll(sel) { return sel === '[data-cal-blue]' ? [button] : []; } },
      { onLoadMatch: (...args) => shell.loadMatch(...args), onRefresh() {} });
    loadMatch();
    shell.launch();
    assert.equal(started.format, 'BO5', season);
    assert.deepEqual(started.score, { A: 1, B: 0 }, season);
    assert.equal(started.matchId, null, 'practice does not settle the calendar');
    shell.loadMatch(first.highSeed, first.lowSeed);
    shell.launch();
    assert.equal(started.format, 'BO3');
    assert.deepEqual(started.score, { A: 0, B: 0 });

    // Verify calendar series honors the same team-tag metadata even with the sides reversed.
    shell.changeCalendarPairs(stage.id, { PO_FINAL: { blue: final.red, red: final.blue, startingScore: { [final.blue]: 1, [final.red]: 0 } } });
    shell.openPreMatch(shell.calendarMatch(final.id));
    shell.startPreMatchBP();
    assert.equal(started.matchId, final.id);
    assert.equal(started.format, 'BO5');
    assert.deepEqual(started.score, { A: 0, B: 1 });
  }
});
