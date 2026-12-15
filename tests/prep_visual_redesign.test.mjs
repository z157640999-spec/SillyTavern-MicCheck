import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { createPreviewServer } from '../dev_server.mjs';
import { ROLES } from '../engine/bp_board_state.js';
import { createDefaultSlotLoadout, getLoadoutSchemaForStage, getSummonerSpellsForStage, resolveLoadoutLabels } from '../engine/loadout_rules.js';
import { LOADOUT_ICON_PUBLIC_PATHS, getPrepIconRelPath, prepIcon } from '../ui/prep_icons.js';
import { prepSummary } from '../ui/prep_runes.js';
import { buildStageChampionPool } from '../engine/timeline_rules.js';
import { LoLClientBPApp } from '../ui/bp_client_app.js';

const loadJson = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const champions = loadJson('champions');
const stages = loadJson('timeline_meta');

function makePrepApp(season) {
  const stage = stages.find((entry) => entry.season === season);
  assert.ok(stage, `缺少 ${season} 赛段`);
  const stagePool = buildStageChampionPool(champions, stage);
  const slots = ROLES.map((role, idx) => {
    const slot = { assignedRole: role, ign: `P${idx + 1}`, lockedChampId: '', loadout: null };
    slot.loadout = createDefaultSlotLoadout(slot, stage, null);
    return slot;
  });
  const app = Object.create(LoLClientBPApp.prototype);
  app.board = {
    stagePool,
    phase: 'SWAP',
    userSide: 'BLUE',
    aiBusy: false,
    slots: { BLUE: slots, RED: slots.map((slot) => ({ ...slot })) },
    blueTeam: { team_tag: 'BLUE' },
    redTeam: { team_tag: 'RED' },
  };
  app.prepSide = 'BLUE';
  app.prepSlotIdx = 0;
  app.prepSpellKey = 'F';
  app.aiBusy = false;
  app.exportDirectiveDraft = null;
  app.swapSourceIndex = -1;
  return app;
}

test('各赛段的符文、天赋、碎片、经典符文页和技能均有本地官方 PNG 图标且白名单完整放行', async (t) => {
  const publicSet = new Set(LOADOUT_ICON_PUBLIC_PATHS);
  const checkedPaths = new Set();
  for (const stage of [...stages, { season: 'S9', patch: '9.24', patch_covered: '9.24' }]) {
    const schema = getLoadoutSchemaForStage(stage);
    const groups = [
      schema.trees,
      getSummonerSpellsForStage(stage),
      ...schema.trees.flatMap((tree) => [tree.keystones, ...(tree.minorRows || [])]),
      ...(schema.statShardRows || []).map((row) => row.options),
      ...(schema.runePages?.length ? [schema.runePages] : []),
    ];
    for (const group of groups) {
      const srcs = group.map((item) => {
        const html = prepIcon(item.id, { systemType: schema.systemType });
        assert.ok(html.includes(`data-prep-icon="${item.id}"`), item.id);
        assert.doesNotMatch(html, /\bonerror=/i);
        const rel = getPrepIconRelPath(item.id, { systemType: schema.systemType });
        assert.ok(rel, `缺少官方图标路径: ${item.id}`);
        assert.ok(publicSet.has(`/assets/loadout/${rel}`), `白名单缺少: /assets/loadout/${rel}`);
        if (!checkedPaths.has(rel)) {
          const filePath = fileURLToPath(new URL(`../assets/loadout/${rel}`, import.meta.url));
          assert.ok(existsSync(filePath), `本地图标文件不存在: ${rel}`);
          const buf = readFileSync(filePath);
          assert.ok(buf.length > 100 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47, `非法 PNG 文件: ${rel}`);
          checkedPaths.add(rel);
        }
        return html.match(/src="([^"]+)"/)[1];
      });
      assert.equal(new Set(srcs).size, group.length, group.map((item) => item.id).join(' '));
    }
  }
  // 不灭之握在 S6/S7 旧天赋与 S8/S9 重铸符文中分别使用各自时代官方图标
  assert.equal(getPrepIconRelPath('grasp_of_the_undying', { systemType: 'mastery_s6' }), 'keystones/grasp_of_the_undying.png');
  assert.equal(getPrepIconRelPath('grasp_of_the_undying', { systemType: 'runes_s9' }), 'keystones/grasp_of_the_undying_reforged.png');
  assert.doesNotMatch(prepIcon('" onload="bad'), /onload/);

  // dev_server.mjs 放行 prep_icons / prep_runes / prep_sanctuary.webp 与六类官方 PNG 图标
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const port = server.address().port;
  for (const assetPath of [
    '/ui/prep_icons.js',
    '/ui/prep_runes.js',
    '/ui/prep_sanctuary.webp',
    '/assets/loadout/spells/Flash.png',
    '/assets/loadout/trees/PRECISION.png',
    '/assets/loadout/keystones/strength_of_the_ages.png',
    '/assets/loadout/keystones/courage_of_the_colossus.png',
    '/assets/loadout/keystones/omnistone.png',
    '/assets/loadout/minors/chrysalis.png',
    '/assets/loadout/shards/attack_speed.png',
    '/assets/loadout/runepages/s7_sup_ardent_gp10.png',
  ]) {
    const resp = await fetch(`http://127.0.0.1:${port}${assetPath}`);
    assert.equal(resp.status, 200, `${assetPath} 应返回 HTTP 200`);
  }
});

test('终局整备台禁用所有编辑按钮，仍可切换查看选手', () => {
  const app = makePrepApp('S9');
  app.board.phase = 'COMPLETE';
  const html = app.renderPrepWorkbenchHtml();
  for (const [button] of html.matchAll(/<button\b[^>]*>/g)) {
    if (/data-prep-(slot|side)=/.test(button)) assert.doesNotMatch(button, /disabled/);
    else assert.match(button, /disabled/);
  }
});

function runePane(html) {
  const start = html.indexOf('class="mc-prep-rune-shell');
  const end = html.indexOf('class="mc-prep-spell-dock"', start);
  assert.ok(start !== -1 && end > start, '应渲染符文区域与底部技能栏');
  return html.slice(start, end);
}

test('符文整备台视觉重构：四赛季均使用符文树布局，旧数据属性保留且不展示属性数值', () => {
  for (const season of ['S6', 'S7', 'S8', 'S9']) {
    const app = makePrepApp(season);
    const html = app.renderPrepWorkbenchHtml();
    const labels = resolveLoadoutLabels(app.board.slots.BLUE[0].loadout, app.board.stagePool.stage);
    const titles = [...html.matchAll(/title="([^"]+)"/g)].map(match => match[1]);
    assert.doesNotMatch([prepSummary(labels), ...titles].join(' '), /[+×]\s*\d|\d+\s*(%|秒|层|点)/);
    assert.doesNotMatch(html, /data-prep-icon="generic"/);
    assert.match(html, /data-prep-icon="Flash"/);
    assert.match(html, /data-prep-icon="Teleport"/);
    assert.match(html, /aria-label="互换 D 和 F 技能"/);
    const pane = runePane(html);
    const visibleText = pane.replace(/<[^>]+>/g, ' ');

    assert.match(pane, /mc-prep-rune-shell/);
    assert.match(pane, /mc-prep-rune-focus/);
    assert.match(pane, /mc-prep-tree-switch/);
    assert.match(pane, /mc-prep-keystone-card/);
    assert.match(pane, /mc-prep-ks-orb/);
    assert.match(pane, /data-prep-keystone-note/);
    assert.match(html, /mc-prep-spell-dock/);
    assert.match(html, /data-prep-spells/);
    assert.match(html, /mc-prep-slot-tab/);
    assert.doesNotMatch(visibleText, /×\s*\d|\+\s*\d|\d+\s*点|\d+\s*%/,
      `${season} 符文展示不应出现数量、属性加成或点数`);

    if (season === 'S6' || season === 'S7') {
      assert.match(pane, /data-prep-primary-tree/);
      assert.match(pane, /data-prep-rune-page/);
      assert.doesNotMatch(visibleText, /印记：|符印：|雕纹：|精华：/,
        '旧天赋/经典符文页不再展示具体配比数值');
    } else {
      assert.match(pane, /data-prep-primary-minor/);
      assert.match(pane, /data-prep-secondary-minor/);
      assert.match(pane, /mc-prep-minor-orb/);
      if (season === 'S9') {
        assert.match(pane, /data-prep-stat-shards/);
        assert.match(pane, /mc-prep-shard-gem/);
        assert.doesNotMatch(visibleText, /适应之力\s*\+|攻击速度\s*\+|成长生命值\s*\+/);
      } else {
        assert.match(pane, /data-prep-path-bonus/);
        assert.doesNotMatch(visibleText, /攻击速度\s*\+/);
      }
    }
  }
});
