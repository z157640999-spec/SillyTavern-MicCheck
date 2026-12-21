import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const rootUrl = new URL('../', import.meta.url);
const readText = (relPath) => readFileSync(new URL(relPath, rootUrl), 'utf8');

test('LICENSE exists and contains standard MIT License text', () => {
  const licensePath = fileURLToPath(new URL('LICENSE', rootUrl));
  assert.equal(existsSync(licensePath), true, 'Root LICENSE file must exist');
  const text = readText('LICENSE');
  assert.match(text, /MIT License/);
  assert.match(text, /Copyright \(c\) 2026 SillyTavern-MicCheck Contributors/);
  assert.match(text, /Permission is hereby granted, free of charge/);
  assert.match(text, /THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND/);
});

test('package.json declares MIT license and smoke/ci scripts', () => {
  const pkg = JSON.parse(readText('package.json'));
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.scripts?.['test:smoke'], 'node scripts/smoke_browser.mjs');
  assert.equal(pkg.scripts?.ci, 'npm test && npm run test:smoke');
  assert.ok(pkg.scripts?.test, 'Existing test script must remain');
});

test('README.md includes a link to LICENSE', () => {
  const readme = readText('README.md');
  assert.match(readme, /\[LICENSE\]\(\.\/LICENSE\)/);
});

test('.github/workflows/ci.yml defines unit-tests and browser-smoke jobs', () => {
  const ciPath = fileURLToPath(new URL('.github/workflows/ci.yml', rootUrl));
  assert.equal(existsSync(ciPath), true, '.github/workflows/ci.yml must exist');
  const yml = readText('.github/workflows/ci.yml');
  assert.match(yml, /permissions:/);
  assert.match(yml, /unit-tests:/);
  assert.match(yml, /browser-smoke:/);
  assert.match(yml, /npm test/);
  assert.match(yml, /npm run test:smoke/);
  assert.match(yml, /\b22\b/);
});

test('scripts/smoke_browser.mjs passes syntax check and imports cleanly without auto-running', async () => {
  const smokePath = fileURLToPath(new URL('scripts/smoke_browser.mjs', rootUrl));
  assert.equal(existsSync(smokePath), true, 'scripts/smoke_browser.mjs must exist');

  // Verify ESM import does not auto-execute smoke test and exposes helpers
  const mod = await import(new URL('scripts/smoke_browser.mjs', rootUrl).href);
  assert.equal(typeof mod.runSmokeTest, 'function');
  assert.equal(typeof mod.isOptionalAudioUrl, 'function');
  assert.equal(mod.isOptionalAudioUrl('/audio/anthems/s7_legends_never_die.flac'), true);
  assert.equal(mod.isOptionalAudioUrl('/preview.html'), false);

  // Also run node --check when child process spawning is allowed in the environment
  try {
    execFileSync(process.execPath, ['--check', smokePath], { stdio: 'pipe' });
  } catch (err) {
    if (err?.code !== 'EPERM' && err?.code !== 'EACCES') throw err;
  }
});
