import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createPreviewServer } from '../dev_server.mjs';

const ENTRY = fileURLToPath(import.meta.url);
const OPTIONAL_AUDIO_RE = /\.(?:mp3|flac|ogg|wav)(?:$|[?#])/i;

export function isOptionalAudioUrl(url) {
  return OPTIONAL_AUDIO_RE.test(String(url || ''));
}

export function isBenignAudioConsoleError(text, url = '') {
  if (isOptionalAudioUrl(url)) return true;
  const msg = String(text || '');
  return /Failed to load resource/i.test(msg) && OPTIONAL_AUDIO_RE.test(msg);
}

function findExecutableOnPath(names) {
  const cmd = process.platform === 'win32' ? 'where' : 'which';
  for (const name of names) {
    try {
      const res = spawnSync(cmd, [name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      if (res.status === 0 && res.stdout) {
        const first = res.stdout.split(/\r?\n/).map((line) => line.trim()).find(Boolean);
        if (first && fs.existsSync(first)) return first;
      }
    } catch {
      // ignore lookup errors
    }
  }
  return null;
}

export function resolveChromeBinary() {
  const envBin = process.env.CHROME_BIN?.trim();
  if (envBin) {
    if (fs.existsSync(envBin)) return envBin;
    throw new Error(`CHROME_BIN points to a missing executable: ${envBin}`);
  }

  const candidates = process.platform === 'win32'
    ? [
        path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google\\Chrome\\Application\\chrome.exe'),
        path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google\\Chrome\\Application\\chrome.exe'),
        path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
        path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Microsoft\\Edge\\Application\\msedge.exe'),
        path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Microsoft\\Edge\\Application\\msedge.exe'),
      ]
    : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Chromium.app/Contents/MacOS/Chromium',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        ]
      : [
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
          '/usr/bin/google-chrome',
          '/usr/bin/google-chrome-stable',
          '/usr/bin/microsoft-edge',
          '/snap/bin/chromium',
        ];

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }

  return findExecutableOnPath(
    process.platform === 'win32'
      ? ['chrome.exe', 'msedge.exe', 'chromium.exe']
      : ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable', 'microsoft-edge']
  );
}

async function tryLoadPlaywright() {
  const customPath = process.env.MICCHECK_PLAYWRIGHT_PATH?.trim();
  const specifier = customPath
    ? (path.isAbsolute(customPath) ? pathToFileURL(customPath).href : customPath)
    : 'playwright';
  try {
    const mod = await import(specifier);
    const chromium = mod?.chromium ?? mod?.default?.chromium;
    if (chromium && typeof chromium.launch === 'function') {
      return chromium;
    }
  } catch {
    // fall back to system Chromium + CDP
  }
  return null;
}

async function waitForCondition(fn, { timeoutMs = 15_000, intervalMs = 80, label = 'condition' } = {}) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (err) {
      lastError = err;
    }
    await delay(intervalMs);
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${lastError.message}` : ''}`);
}

class CdpClient {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (!entry) return;
        this.pending.delete(msg.id);
        if (msg.error) entry.reject(new Error(`CDP ${entry.method}: ${msg.error.message}`));
        else entry.resolve(msg.result);
      } else if (msg.method) {
        const handlers = this.listeners.get(msg.method);
        if (handlers) {
          for (const handler of handlers) handler(msg.params);
        }
      }
    });
    ws.addEventListener('close', () => {
      for (const [, entry] of this.pending) {
        entry.reject(new Error(`CDP connection closed while waiting for ${entry.method}`));
      }
      this.pending.clear();
    });
  }

  on(method, handler) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(handler);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(fnOrExpr, arg) {
    const expression = typeof fnOrExpr === 'function'
      ? `(${fnOrExpr.toString()})(${arg === undefined ? '' : JSON.stringify(arg)})`
      : String(fnOrExpr);
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const text = res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Evaluation failed';
      throw new Error(text);
    }
    return res.result?.value;
  }

  close() {
    try { this.ws.close(); } catch { /* ignore */ }
  }
}

async function launchCdpSession(chromeBin, { consoleErrors, pageErrors, badResponses }) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'miccheck-smoke-'));
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1440,960',
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ];

  const child = spawn(chromeBin, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderrBuf = '';
  let debugPort = null;

  const portPromise = new Promise((resolve, reject) => {
    const onExit = (code, signal) => {
      reject(new Error(`Chromium exited prematurely (code=${code}, signal=${signal}): ${stderrBuf.slice(-400)}`));
    };
    child.once('error', reject);
    child.once('exit', onExit);
    child.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf8');
      const match = stderrBuf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (match) {
        debugPort = Number(match[1]);
        child.off('exit', onExit);
        resolve(debugPort);
      }
    });
  });

  const cleanup = async () => {
    if (!child.killed && child.exitCode === null) {
      child.kill('SIGTERM');
      await Promise.race([
        new Promise((resolve) => child.once('exit', resolve)),
        delay(2_000).then(() => {
          if (child.exitCode === null) child.kill('SIGKILL');
        }),
      ]);
    }
    fs.rmSync(userDataDir, { recursive: true, force: true });
  };

  try {
    await Promise.race([
      portPromise,
      delay(15_000).then(() => { throw new Error('Timed out waiting for Chromium DevTools endpoint'); }),
    ]);

    const targets = await waitForCondition(async () => {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      if (!res.ok) return null;
      const list = await res.json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      return page || null;
    }, { timeoutMs: 10_000, label: 'CDP page target' });

    if (typeof WebSocket !== 'function') {
      throw new Error('Global WebSocket is unavailable; Node.js >= 22 is required for CDP smoke tests.');
    }

    const ws = new WebSocket(targets.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', (err) => reject(new Error(`CDP WebSocket error: ${err?.message || 'failed'}`)), { once: true });
    });

    const cdp = new CdpClient(ws);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Log.enable');

    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type !== 'error') return;
      const text = (params.args || []).map((a) => a.value ?? a.description ?? a.type).join(' ');
      const url = params.stackTrace?.callFrames?.[0]?.url || '';
      if (!isBenignAudioConsoleError(text, url)) {
        consoleErrors.push(text);
      }
    });

    cdp.on('Runtime.exceptionThrown', (params) => {
      const detail = params.exceptionDetails;
      const text = detail?.exception?.description || detail?.text || 'Uncaught exception';
      pageErrors.push(text);
    });

    cdp.on('Log.entryAdded', (params) => {
      const entry = params.entry;
      if (!entry || entry.level !== 'error') return;
      if (isBenignAudioConsoleError(entry.text, entry.url)) return;
      consoleErrors.push(entry.url ? `${entry.text} (${entry.url})` : entry.text);
    });

    cdp.on('Network.responseReceived', (params) => {
      const status = params.response?.status;
      const url = params.response?.url || '';
      if (status >= 400 && !isOptionalAudioUrl(url)) {
        badResponses.push({ status, url });
      }
    });

    return {
      browserLabel: `cdp:${path.basename(chromeBin)}`,
      goto: async (url) => {
        await cdp.send('Page.navigate', { url });
        await waitForCondition(
          () => cdp.evaluate(() => document.readyState === 'interactive' || document.readyState === 'complete'),
          { timeoutMs: 15_000, label: 'document ready' }
        );
      },
      evaluate: (fn, arg) => cdp.evaluate(fn, arg),
      close: async () => {
        cdp.close();
        await cleanup();
      },
    };
  } catch (err) {
    await cleanup();
    throw err;
  }
}

async function launchPlaywrightSession(chromium, { consoleErrors, pageErrors, badResponses }) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const locUrl = msg.location()?.url || '';
    if (!isBenignAudioConsoleError(msg.text(), locUrl)) {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err?.message || String(err));
  });
  page.on('response', (res) => {
    const status = res.status();
    const url = res.url();
    if (status >= 400 && !isOptionalAudioUrl(url)) {
      badResponses.push({ status, url });
    }
  });

  return {
    browserLabel: 'playwright:chromium',
    goto: async (url) => {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20_000 });
    },
    evaluate: (fn, arg) => page.evaluate(fn, arg),
    close: async () => {
      await context.close().catch(() => {});
      await browser.close().catch(() => {});
    },
  };
}

export async function runSmokeTest() {
  const consoleErrors = [];
  const pageErrors = [];
  const badResponses = [];
  const checks = [];
  let server = null;
  let session = null;
  let port = null;
  let browserLabel = 'unavailable';

  try {
    const playwrightChromium = await tryLoadPlaywright();
    if (playwrightChromium) {
      session = await launchPlaywrightSession(playwrightChromium, { consoleErrors, pageErrors, badResponses });
    } else {
      const chromeBin = resolveChromeBinary();
      if (!chromeBin) {
        throw new Error(
          'No headless Chromium/Chrome/Edge binary or Playwright installation found. ' +
          'Install Chromium/Chrome or set CHROME_BIN=/path/to/chromium.'
        );
      }
      session = await launchCdpSession(chromeBin, { consoleErrors, pageErrors, badResponses });
    }
    browserLabel = session.browserLabel;

    server = createPreviewServer();
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    port = server.address().port;

    const url = `http://127.0.0.1:${port}/preview.html`;
    await session.goto(url);

    // 1. Wait for initial boot (either hub expanded or launcher icon mounted)
    await waitForCondition(
      () => session.evaluate(() => Boolean(document.querySelector('.mc-hub-shell') || document.querySelector('[data-mc-launcher], #mc-launcher-fab'))),
      { timeoutMs: 15_000, label: 'preview initial DOM ready' }
    );
    checks.push({ name: 'preview_boot', ok: true });

    // 2. Ensure hub is open (click launcher if collapsed) and verify the 3 main nav tabs
    const hubOpenInitially = await session.evaluate(() => {
      const shell = document.querySelector('.mc-hub-shell');
      return Boolean(shell && !shell.closest('.mc-hidden'));
    });
    if (!hubOpenInitially) {
      const clickedLauncher = await session.evaluate(() => {
        const launcher = document.querySelector('[data-mc-launcher], #mc-launcher-fab');
        if (!launcher) return false;
        launcher.click();
        return true;
      });
      assert.equal(clickedLauncher, true, 'Launcher icon must be present when hub is not open');
      await waitForCondition(
        () => session.evaluate(() => {
          const shell = document.querySelector('.mc-hub-shell');
          return Boolean(shell && !shell.closest('.mc-hidden'));
        }),
        { timeoutMs: 5_000, label: 'hub shell open after clicking launcher' }
      );
    }

    const navTabs = await session.evaluate(() => {
      const buttons = [...document.querySelectorAll('.mc-hub-shell [data-hub-tab]')];
      return buttons.map((btn) => ({ id: btn.dataset.hubTab, text: btn.textContent.trim() }));
    });
    const navTexts = navTabs.map((t) => t.text).join(' | ');
    assert.ok(navTabs.some((t) => t.id === 'calendar' && t.text.includes('赛事中心')), `Missing calendar tab: ${navTexts}`);
    assert.ok(navTabs.some((t) => t.id === 'teams' && t.text.includes('相关人员')), `Missing teams tab: ${navTexts}`);
    assert.ok(navTabs.some((t) => t.id === 'settings' && t.text.includes('对局设置')), `Missing settings tab: ${navTexts}`);
    checks.push({ name: 'hub_and_nav_tabs', ok: true, tabs: navTabs.map((t) => t.id) });

    // 3. Switch to Settings & Launch tab and verify [data-swap-seats] swaps blue/red team tags
    await session.evaluate(() => {
      const btn = document.querySelector('[data-hub-tab="settings"]');
      if (!btn) throw new Error('Settings tab button not found');
      btn.click();
    });
    await waitForCondition(
      () => session.evaluate(() => Boolean(document.querySelector('[data-swap-seats]'))),
      { timeoutMs: 5_000, label: 'settings tab [data-swap-seats]' }
    );

    const seatsBefore = await session.evaluate(() => ({
      blue: document.querySelector('[data-seat-card="BLUE"] .mc-seat-card-title strong')?.textContent?.trim() || '',
      red: document.querySelector('[data-seat-card="RED"] .mc-seat-card-title strong')?.textContent?.trim() || '',
    }));
    assert.ok(seatsBefore.blue && seatsBefore.red, `Expected both blue and red team tags before swap, got ${JSON.stringify(seatsBefore)}`);
    assert.notEqual(seatsBefore.blue, seatsBefore.red, `Expected distinct blue/red teams before swap, got ${JSON.stringify(seatsBefore)}`);

    await session.evaluate(() => {
      document.querySelector('[data-swap-seats]')?.click();
    });

    const seatsAfter = await waitForCondition(async () => {
      const current = await session.evaluate(() => ({
        blue: document.querySelector('[data-seat-card="BLUE"] .mc-seat-card-title strong')?.textContent?.trim() || '',
        red: document.querySelector('[data-seat-card="RED"] .mc-seat-card-title strong')?.textContent?.trim() || '',
      }));
      return current.blue === seatsBefore.red && current.red === seatsBefore.blue ? current : null;
    }, { timeoutMs: 5_000, label: 'blue/red team tags swap' });
    checks.push({ name: 'swap_seats', ok: true, before: seatsBefore, after: seatsAfter });

    // 4. Launch BP stage and verify .mc-client-shell (or coin toss / side select modal)
    const launchClicked = await session.evaluate(() => {
      const btn = document.querySelector('[data-hub-launch]:not([disabled])')
        || document.querySelector('[data-hub-quick-start]:not([disabled])');
      if (!btn) return false;
      btn.click();
      return true;
    });
    assert.equal(launchClicked, true, 'Launch BP button not found or disabled');

    await waitForCondition(
      () => session.evaluate(() => {
        const bpShell = [...document.querySelectorAll('.mc-client-shell')]
          .find((el) => !el.classList.contains('mc-hub-shell') && !el.closest('.mc-hidden'));
        return Boolean(bpShell);
      }),
      { timeoutMs: 8_000, label: 'BP stage .mc-client-shell' }
    );
    checks.push({ name: 'launch_bp_stage', ok: true });

    // 5. If series starts in COIN_TOSS -> SIDE_SELECT, click through to the draft board
    const seriesFlow = [];
    const hasCoinToss = await session.evaluate(() => Boolean(document.querySelector('#mc-series-toss-btn')));
    if (hasCoinToss) {
      seriesFlow.push('COIN_TOSS');
      await session.evaluate(() => document.querySelector('#mc-series-toss-btn')?.click());
      await waitForCondition(
        () => session.evaluate(() => Boolean(document.querySelector('#mc-series-pick-blue, #mc-series-pick-red'))),
        { timeoutMs: 5_000, label: 'SIDE_SELECT buttons after coin toss' }
      );
    }

    const hasSideSelect = await session.evaluate(() => Boolean(document.querySelector('#mc-series-pick-blue, #mc-series-pick-red')));
    if (hasSideSelect) {
      seriesFlow.push('SIDE_SELECT');
      await session.evaluate(() => (document.querySelector('#mc-series-pick-blue') || document.querySelector('#mc-series-pick-red'))?.click());
      await waitForCondition(
        () => session.evaluate(() => !document.querySelector('[data-series-modal]') && Boolean(document.querySelector('.mc-board-body'))),
        { timeoutMs: 5_000, label: 'draft board after side select' }
      );
    }

    const boardReady = await session.evaluate(() => Boolean(
      document.querySelector('.mc-top-bar') &&
      document.querySelector('.mc-board-body') &&
      !document.querySelector('[data-series-modal]')
    ));
    assert.equal(boardReady, true, 'Expected active BP draft board (.mc-top-bar + .mc-board-body)');
    checks.push({ name: 'series_to_draft_board', ok: true, seriesFlow });

    // Exercise the actual panel, not just the simulation API: seed 3 offers a support spotlight.
    await session.goto(`http://127.0.0.1:${port}/match_preview.html`);
    await waitForCondition(() => session.evaluate(() => !!document.querySelector('[data-sim-turn-key]')),
      { label: 'S6 decision table' });
    const sim = await session.evaluate(() => {
      const get = selector => document.querySelector(selector);
      const click = selector => {
        const button = get(selector);
        if (!button || button.disabled) throw new Error(`Missing or disabled simulator action: ${selector}`);
        button.click();
      };
      get('#mc-sim-seed').value = '3';
      click('#mc-sim-start');
      click('[data-sim-roster-side="RED"]');
      const enemyShop = !!get('[data-sim-open-shop]');
      click('[data-sim-roster-side="BLUE"]');
      click('[data-sim-shop-role="ADC"]');
      click('[data-shop-mode="ALL"]');
      click('[data-shop-select="2003"]');
      click('[data-shop-buy="2003"]');
      click('[data-shop-consume]');
      const balance = get('[data-sim-roster-row="BLUE:ADC"] em').textContent;
      click('[data-shop-undo]');
      click('[data-shop-undo]');
      click('[data-shop-select="1055"]');
      click('[data-sim-add-prebuy]');
      click('[data-sim-close-shop]');
      click('[data-sim-pick-spotlight="H_Support_AL"]');
      const first = get('.mc-sim-clock').textContent;
      const item = get('[data-sim-roster-row="BLUE:ADC"] .mc-sim-mini-slot').title;
      click('[data-sim-shop-role="ADC"]');
      const locked = get('[data-shop-undo]').disabled;
      click('[data-sim-close-shop]');
      click('[data-sim-pick-tactic]');
      const second = get('.mc-sim-clock').textContent;
      click('[data-sim-auto-end]');
      click('[data-sim-confirm]');
      return { enemyShop, balance, first, item, locked, second, status: get('.mc-sim-panel').dataset.simStatus };
    });
    assert.deepEqual(sim, { enemyShop: false, balance: '450G', first: '03:00', item: '多兰之刃',
      locked: true, second: '08:00', status: 'CONFIRMED' });
    checks.push({ name: 's6_shop_spotlight_and_commit', ok: true });

    // Give any late async resource fetches a brief moment to settle
    await delay(250);

    assert.equal(pageErrors.length, 0, `Uncaught page errors: ${pageErrors.join('; ')}`);
    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`);
    assert.equal(badResponses.length, 0, `Bad HTTP responses: ${JSON.stringify(badResponses)}`);
    checks.push({ name: 'zero_errors_and_bad_responses', ok: true });

    return {
      ok: true,
      browser: browserLabel,
      port,
      consoleErrors,
      pageErrors,
      badResponses,
      checks,
    };
  } catch (err) {
    return {
      ok: false,
      browser: browserLabel,
      port,
      error: err?.message || String(err),
      consoleErrors,
      pageErrors,
      badResponses,
      checks,
    };
  } finally {
    await session?.close().catch(() => {});
    if (server) {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(() => resolve()));
    }
  }
}

const isDirectRun = Boolean(
  process.argv[1] &&
  path.relative(ENTRY, path.resolve(process.argv[1])) === ''
);

if (isDirectRun) {
  const report = await runSmokeTest();
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}
