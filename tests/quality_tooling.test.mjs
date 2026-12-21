import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { createPreviewServer } from '../dev_server.mjs';
import * as loadoutData from '../engine/loadout_data.js';
import * as loadoutRules from '../engine/loadout_rules.js';
import * as calendarHelpers from '../ui/calendar_helpers.js';
import * as tabCalendarDraw from '../ui/tab_calendar_draw.js';
import { runLint } from '../scripts/lint.mjs';
import { runTypecheck } from '../scripts/typecheck.mjs';

const rootUrl = new URL('../', import.meta.url);
const resolveRoot = (relPath) => fileURLToPath(new URL(relPath, rootUrl));

test('拆分模块、tsconfig.json 与质量脚本均存在', () => {
  for (const relPath of [
    'engine/loadout_data.js',
    'ui/calendar_helpers.js',
    'tsconfig.json',
    'scripts/lint.mjs',
    'scripts/typecheck.mjs',
  ]) {
    assert.equal(existsSync(resolveRoot(relPath)), true, `${relPath} must exist`);
  }
});

test('engine/loadout_rules.js 完整 re-export engine/loadout_data.js 核心常量', () => {
  assert.strictEqual(loadoutRules.SUMMONER_SPELLS, loadoutData.SUMMONER_SPELLS);
  assert.strictEqual(loadoutRules.SUMMONER_SPELLS_BY_ID, loadoutData.SUMMONER_SPELLS_BY_ID);
  assert.strictEqual(loadoutRules.S9_STAT_SHARD_ROWS, loadoutData.S9_STAT_SHARD_ROWS);
  assert.ok(Array.isArray(loadoutRules.SUMMONER_SPELLS) && loadoutRules.SUMMONER_SPELLS.length >= 9);
  assert.ok(Array.isArray(loadoutRules.S9_STAT_SHARD_ROWS) && loadoutRules.S9_STAT_SHARD_ROWS.length === 3);
});

test('ui/tab_calendar_draw.js 完整 re-export ui/calendar_helpers.js 公共导出符号', () => {
  assert.strictEqual(tabCalendarDraw.DEFAULT_CALENDAR_DISPLAY_FILTERS, calendarHelpers.DEFAULT_CALENDAR_DISPLAY_FILTERS);
  assert.strictEqual(tabCalendarDraw.CALENDAR_DISPLAY_FILTER_ITEMS, calendarHelpers.CALENDAR_DISPLAY_FILTER_ITEMS);
  assert.strictEqual(tabCalendarDraw.normalizeCalendarDisplayFilters, calendarHelpers.normalizeCalendarDisplayFilters);
  assert.strictEqual(tabCalendarDraw.isBracketTarget, calendarHelpers.isBracketTarget);
  assert.strictEqual(tabCalendarDraw.bracketIssue, calendarHelpers.bracketIssue);
  assert.strictEqual(tabCalendarDraw.seriesStartingScore, calendarHelpers.seriesStartingScore);
});

test('package.json 与 ci.yml 包含 lint、typecheck、test:coverage 脚本与步骤', () => {
  const pkg = JSON.parse(readFileSync(resolveRoot('package.json'), 'utf8'));
  assert.equal(pkg.scripts?.lint, 'node scripts/lint.mjs');
  assert.equal(pkg.scripts?.typecheck, 'node scripts/typecheck.mjs');
  assert.equal(pkg.scripts?.['test:coverage'], 'node --test --experimental-test-coverage tests/*.test.mjs');

  const ciYml = readFileSync(resolveRoot('.github/workflows/ci.yml'), 'utf8');
  assert.match(ciYml, /npm run lint/);
  assert.match(ciYml, /npm run typecheck/);
  assert.match(ciYml, /npm run test:coverage/);
});

test('dev_server.mjs 公开白名单放行 /engine/loadout_data.js 与 /ui/calendar_helpers.js (HTTP 200)', async (t) => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  });

  const { port } = server.address();
  for (const assetPath of ['/engine/loadout_data.js', '/ui/calendar_helpers.js']) {
    const resp = await fetch(`http://127.0.0.1:${port}${assetPath}`);
    assert.equal(resp.status, 200, `${assetPath} should return HTTP 200`);
    const body = await resp.text();
    assert.ok(body.length > 100, `${assetPath} should return non-empty JS content`);
  }
});

test('scripts/lint.mjs 与 scripts/typecheck.mjs 零错误通过', () => {
  const lintResult = runLint();
  assert.equal(lintResult.ok, true, `Lint errors: ${JSON.stringify(lintResult.errors)}`);
  assert.ok(lintResult.stats.filesScanned > 50);
  assert.ok(lintResult.stats.browserReachableModules >= 40);

  const typeResult = runTypecheck();
  assert.equal(typeResult.ok, true, `Typecheck errors: ${JSON.stringify(typeResult.errors)}`);
  assert.ok(typeResult.stats.namedSymbolsChecked > 100);
});
