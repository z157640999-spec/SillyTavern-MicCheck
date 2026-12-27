import { LOCAL_MARKS } from './ui/team_marks.js';
import { LOADOUT_ICON_PUBLIC_PATHS } from './ui/prep_icons.js';
import { CITY_THEME_PUBLIC_PATHS } from './ui/city_themes.js';
import { S6_ITEM_ICON_PUBLIC_PATHS } from './ui/item_shop_icons.js';
import { S6_MATCH_ASSET_PUBLIC_PATHS } from './ui/match_sim_assets.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { BRIDGE_PREFIX, createSessionBridge, readBridgeCredentials, sendJson, singleHeader } from './session_bridge.mjs';

const ENTRY = fileURLToPath(import.meta.url);
const ROOT = path.dirname(ENTRY);
const MAX_ASSET_BYTES = 15 * 1024 * 1024;
const MIME = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

// Only these app resources are public. Project source, tests, dotfiles and credentials are not.
const PUBLIC_ASSETS = new Set([
  '/assets/lol_launcher_icon.png',
  '/assets/event_banners/worlds_trophy.jpg',
  '/assets/event_banners/msi_trophy.jpg',
  '/assets/event_banners/lpl_regional.jpg',
  '/assets/event_banners/lpl_playoffs.jpg',
  '/assets/event_banners/champion_timeline.jpg',
  '/assets/event_banners/void_staff.jpg',
  '/assets/event_banners/rabadon_hat.jpg',
  '/engine/rift_patches.js', '/ui/team_marks.js', '/ui/prep_icons.js', '/ui/prep_runes.js', '/ui/prep_sanctuary.webp', '/ui/city_themes.js',
  ...LOCAL_MARKS.map(tag => '/ui/team_marks/' + tag + '.webp'),
  ...LOADOUT_ICON_PUBLIC_PATHS,
  ...CITY_THEME_PUBLIC_PATHS,
  ...S6_ITEM_ICON_PUBLIC_PATHS,
  ...S6_MATCH_ASSET_PUBLIC_PATHS,
  '/preview.html', '/calendar_preview.html', '/shop_preview.html', '/match_preview.html', '/index.js', '/style.css', '/manifest.json',
  '/ui/item_shop.js', '/ui/item_shop_icons.js',
  '/ui/match_sim_assets.js', '/ui/match_sim_minimap.js', '/ui/match_sim_panel.js',
  '/engine/match_sim/item_shop.js', '/engine/match_sim/economy.js', '/engine/match_sim/power_model.js', '/engine/match_sim/stack_power.js', '/engine/match_sim/s6_environment.js',
  '/engine/match_sim/index.js', '/engine/match_sim/tactics.js', '/engine/match_sim/objectives.js', '/engine/match_sim/resolve.js', '/engine/match_sim/map_coords.js', '/engine/match_sim/narrator_s6.js', '/engine/match_sim/director.js',
  '/data/items_s6_6_18.json', '/data/s6_worlds_benchmark.json', '/data/s6_power_profiles.json',
  '/ui/bp_client_app.js', '/engine/bp_board_state.js', '/engine/caster_data.js', '/engine/caster_calendar.js', '/engine/caster_seasons/s06.js', '/engine/caster_seasons/s07.js', '/engine/caster_seasons/s08.js', '/engine/caster_seasons/s09.js', '/engine/caster_commentary.js', '/engine/champion_classes.js', '/engine/directive_builder.js', '/engine/loadout_data.js', '/engine/loadout_rules.js',
  '/engine/opponent_ai_client.js', '/engine/session_opponent.js', '/engine/timeline_rules.js', '/engine/tournament_draw_scripts.js',
  '/engine/worldbook_presets.js', '/engine/stage_team_profile.js', '/engine/draft_director.js', '/engine/ai_coach_client.js', '/engine/tactical_board_client.js',
  '/engine/future_calendar_data.js', '/engine/future_calendar.js', '/engine/tactical_library.js', '/engine/tactics/s06.js', '/engine/tactics/s07.js', '/engine/tactics/s08.js', '/engine/tactics/s09.js', '/engine/tactics/s10.js', '/engine/tactics/s11.js', '/engine/tactics/s12.js', '/engine/tactics/s13.js', '/engine/tactics/s14.js', '/engine/tactics/s15.js', '/engine/tactics/s16.js',
  '/engine/talent_pool/index.js', '/engine/talent_pool/s06_lpl.js', '/engine/talent_pool/s06_lck.js', '/engine/talent_pool/s06_eu.js', '/engine/talent_pool/s06_na.js', '/engine/talent_pool/s06_wildcard.js',
  '/engine/talent_pool/s07_lpl.js', '/engine/talent_pool/s07_lck.js', '/engine/talent_pool/s07_eu.js', '/engine/talent_pool/s07_na.js', '/engine/talent_pool/s07_wildcard.js',
  '/engine/talent_pool/s08_lpl_a.js', '/engine/talent_pool/s08_lpl_b.js',
  '/engine/talent_pool/s08_lck_a.js', '/engine/talent_pool/s08_lck_b.js',
  '/engine/talent_pool/s08_eu_a.js', '/engine/talent_pool/s08_eu_b.js',
  '/engine/talent_pool/s08_na_a.js', '/engine/talent_pool/s08_na_b.js',
  '/engine/talent_pool/s08_wildcard_a.js', '/engine/talent_pool/s08_wildcard_b.js',
  '/engine/talent_pool/s09_lpl_a.js', '/engine/talent_pool/s09_lpl_b.js',
  '/engine/talent_pool/s09_lck_a.js', '/engine/talent_pool/s09_lck_b.js',
  '/engine/talent_pool/s09_eu_a.js', '/engine/talent_pool/s09_eu_b.js',
  '/engine/talent_pool/s09_na_a.js', '/engine/talent_pool/s09_na_b.js',
  '/engine/talent_pool/s09_wildcard_a.js', '/engine/talent_pool/s09_wildcard_b.js',
  '/ui/client_util.js', '/ui/hub_storage.js', '/ui/audio_zip_import.js', '/ui/bp_sound.js', '/ui/team_logo_vectors.js', '/ui/team_logo.js', '/ui/champion_pool_picker.js', '/ui/player_profiles_db.js', '/ui/legacy_setup.js', '/ui/app_shell.js', '/ui/pure_bp_stage.js', '/ui/calendar_helpers.js', '/ui/patch_artwork.js', '/ui/tab_calendar_draw.js', '/ui/tab_casters.js', '/ui/tab_talent_market.js', '/ui/tab_lpl_teams.js', '/ui/tab_settings_launch.js', '/ui/tactical_board.js', '/ui/tactical_board_store.js',
  '/engine/calendar_master.js', '/engine/roster_manager.js', '/engine/series_manager.js', '/data/calendar_config.json', '/data/lpl_schedule.json',
  '/data/champions.json', '/data/timeline_meta.json', '/data/future_timeline_meta.json', '/data/worldbook_presets.json', '/data/tournament_history.json',
  '/audio/way_too_long.mp3',
  '/audio/bp/01_way_too_long.mp3', '/audio/bp/02_blg_vs_gen_s16_g2.mp3', '/audio/bp/03_face_off.mp3',
  '/audio/bp/04_going_4_gold.mp3', '/audio/bp/05_let_em_know.mp3', '/audio/bp/06_prevail.mp3',
  '/audio/bp/07_re_up.mp3', '/audio/bp/08_runaway.mp3', '/audio/bp/09_whole_lot_of_money.mp3',
  '/audio/bp/10_worlds_2023.mp3',
  '/audio/anthems/s2_silver_scrapes.flac', '/audio/anthems/s4_warriors.flac', '/audio/anthems/s5_worlds_collide.flac',
  '/audio/anthems/s6_ignite.flac', '/audio/anthems/s7_legends_never_die.flac', '/audio/anthems/s8_rise.flac',
  '/audio/anthems/s9_phoenix.flac', '/audio/anthems/s10_take_over.flac', '/audio/anthems/s11_burn_it_all_down.flac',
  '/audio/anthems/s12_star_walkin.flac', '/audio/anthems/s13_gods.flac', '/audio/anthems/s14_heavy_is_the_crown.flac',
  '/audio/anthems/s15_sacrifice.flac', '/audio/anthems/s16_know_my_name.flac',
  '/audio/anthems/numb.flac', '/audio/anthems/hybrid_worlds.mp3',
]);

const samePath = (a, b) => path.relative(a, b) === '';

function requestOrigin(req, server) {
  const host = singleHeader(req, 'host');
  const port = server.address()?.port;
  if (!port || (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`)) return null;
  return `http://${host}`;
}

async function serveAsset(req, res, urlPath, root, credentials) {
  const publicPath = urlPath === '/' ? '/preview.html' : urlPath;
  if (!PUBLIC_ASSETS.has(publicPath)) {
    sendJson(res, 404, { error: 'Not found' }, true);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendJson(res, 405, { error: 'Method not allowed' }, true);
    return;
  }
  const asset = path.join(root, publicPath.slice(1));
  let handle;
  try {
    const canonical = await fs.promises.realpath(asset);
    if (!samePath(asset, canonical) || credentials.paths.some((secretPath) => samePath(canonical, secretPath))) {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }
    handle = await fs.promises.open(canonical, 'r');
    const stat = await handle.stat({ bigint: true });
    const secret = credentials.file;
    const aliasesSecret = secret && stat.ino !== 0n && stat.ino === secret.ino && stat.dev === secret.dev;
    if (!stat.isFile() || stat.size > BigInt(MAX_ASSET_BYTES) || aliasesSecret) {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }
    if (res.destroyed) return;
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(asset)],
      'Content-Length': Number(stat.size),
      'Cross-Origin-Resource-Policy': 'same-origin',
    });
    if (req.method === 'HEAD' || !stat.size) res.end();
    else await pipeline(fs.createReadStream(canonical, { fd: handle.fd, autoClose: false, end: Number(stat.size) - 1 }), res);
  } catch {
    if (!res.headersSent) sendJson(res, 404, { error: 'Not found' });
    else if (!res.writableEnded && !res.destroyed) res.destroy();
  } finally {
    await handle?.close();
  }
}

export function createPreviewServer({ root = ROOT, tokenFile = process.env.MICCHECK_BRIDGE_TOKEN_FILE, bridgeOptions = {} } = {}) {
  const canonicalRoot = fs.realpathSync(root);
  const credentials = readBridgeCredentials(tokenFile);
  const bridge = createSessionBridge({ ...bridgeOptions, token: credentials.token });

  const server = http.createServer({
    maxHeaderSize: 8 * 1024,
    requestTimeout: 10_000,
    headersTimeout: 5_000,
    keepAliveTimeout: 2_000,
    connectionsCheckingInterval: 2_000,
  }, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const origin = requestOrigin(req, server);
    if (!origin) {
      sendJson(res, 403, { error: 'Expected the bound loopback Host' }, true);
      return;
    }
    // Split the raw origin-form target. Do not decode or normalize arbitrary filenames.
    const raw = req.url || '';
    const separator = raw.indexOf('?');
    const urlPath = separator === -1 ? raw : raw.slice(0, separator);
    const query = separator === -1 ? '' : raw.slice(separator + 1);
    const response = urlPath === BRIDGE_PREFIX || urlPath.startsWith(`${BRIDGE_PREFIX}/`)
      ? bridge(req, res, urlPath, query, origin)
      : serveAsset(req, res, urlPath, canonicalRoot, credentials);
    response.catch(() => {
      if (!res.headersSent) sendJson(res, 500, { error: 'Preview request failed' }, true);
      else if (!res.writableEnded && !res.destroyed) res.destroy();
    });
  });
  server.maxConnections = 64;
  server.maxRequestsPerSocket = 100;
  return server;
}

if (process.argv[1] && samePath(ENTRY, path.resolve(process.argv[1]))) {
  const configuredPort = process.env.PORT || '8787';
  const port = Number(configuredPort);
  if (!/^\d{1,5}$/.test(configuredPort) || !Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error('PORT must be an integer from 0 to 65535');
  }
  const server = createPreviewServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`MicCheck Preview Server running at http://127.0.0.1:${server.address().port}/preview.html`);
  });
}
