/**
 * SillyTavern 原生第三方扩展主入口 (index.js)
 * 安装目录：SillyTavern/public/scripts/extensions/third-party/SillyTavern-MicCheck/
 */

import { AppShell } from './ui/app_shell.js';

let appInstance = null;

async function loadJsonAsset(relPath) {
  const assetUrl = new URL(relPath, import.meta.url);
  const resp = await fetch(assetUrl);
  if (!resp.ok) {
    throw new Error(`[MicCheck] 加载数据资源失败: ${relPath} (HTTP ${resp.status})`);
  }
  return await resp.json();
}

export async function bootMicCheckExtension({ autoOpen = false, sessionOpponentAvailable = false, startSessionOpponent = false } = {}) {
  if (appInstance) {
    if (autoOpen) appInstance.open();
    return appInstance;
  }

  const [championsDict, timelineStages, worldbookPresets, calendarData, lplSchedule, tournamentHistory] = await Promise.all([
    loadJsonAsset('./data/champions.json'),
    loadJsonAsset('./data/timeline_meta.json'),
    loadJsonAsset('./data/worldbook_presets.json'),
    loadJsonAsset('./data/calendar_config.json'),
    loadJsonAsset('./data/lpl_schedule.json').catch(() => null),
    loadJsonAsset('./data/tournament_history.json').catch(() => null),
  ]);

  appInstance = new AppShell({
    championsDict,
    timelineStages,
    worldbookPresets,
    calendarData,
    lplSchedule,
    tournamentHistory,
    sessionOpponentAvailable,
    startSessionOpponent,
    mountRoot: document.body,
  });

  appInstance.mountLauncherButton();

  // 若在 SillyTavern 环境内，同步挂载扩展菜单入口与 /bp 斜杠快捷命令
  const extMenu = document.querySelector('#extensionsMenu');
  if (extMenu && !document.querySelector('#mc-ext-menu-item')) {
    const item = document.createElement('div');
    item.id = 'mc-ext-menu-item';
    item.className = 'list-group-item flex-container flexGap5 interactable';
    item.innerHTML = `<i class="fa-solid fa-chess-board"></i><span>赛场可视化 BP 棋盘 (S6–S9)</span>`;
    item.addEventListener('click', () => appInstance.open());
    extMenu.appendChild(item);
  }

  const stCtx = window.SillyTavern?.getContext?.();
  if (stCtx?.SlashCommandParser && stCtx?.SlashCommand) {
    try {
      stCtx.SlashCommandParser.addCommandObject(
        stCtx.SlashCommand.fromProps({
          name: 'bp',
          callback: () => {
            appInstance.open();
            return '';
          },
          helpString: '打开《传奇永不灭》1:1 英雄联盟客户端可视化 BP 棋盘',
        })
      );
    } catch (_) {
      // 兼容旧版酒馆斜杠命令接口
    }
  }

  if (autoOpen) {
    appInstance.open();
  }
  return appInstance;
}

// 当作为 SillyTavern 扩展加载时自动初始化（独立预览页可通过 window.__MICCHECK_SKIP_AUTOBOOT 控制）
if (typeof window !== 'undefined' && !window.__MICCHECK_SKIP_AUTOBOOT) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => bootMicCheckExtension().catch(console.error));
  } else {
    bootMicCheckExtension().catch(console.error);
  }
}
