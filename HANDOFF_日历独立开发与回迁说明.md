# 📅 日历与抽签独立模块包（供外部 AI 专项完善与无缝回迁）

本包是从《SillyTavern-MicCheck v4.3.0》主项目中单独剥离出的**日历、赛程、积分与季后赛/MSI/世界赛抽签独立开发包**，已剔除无关的线上大模型 BP 对弈与酒馆桥接代码，开箱即可独立运行预览与单元测试。

---

## 一、 快速预览与测试命令

```bash
# 1. 本仓库中启动日历调试页（浏览器打开 http://127.0.0.1:8787/calendar_preview.html）
npm run preview

# 2. 运行日历与抽签专项单元测试
npm test
```

---

## 二、 文件职责划分（哪些可改 / 哪些保持兼容）

### ✅ 核心可修改文件（日历专项完善范围，改完直接拷回主项目同名路径即可合并）
- `ui/tab_calendar_draw.js`：日历主视图组件（月历网格、每日赛程卡片、春夏常规赛与全年积分榜、季后赛阶梯对阵、MSI 挑对手、冒泡赛与世界赛防死锁摇签台）。
- `engine/calendar_master.js`：`YYYY-MM-DD`（`2016-01-01` ~ `2019-12-31`）全局时间主控、赛段映射与战队存续区间校验。
- `engine/tournament_draw_scripts.js`：季后赛、MSI、LPL 世界赛资格积分冒泡赛、全球总决赛入围赛/16强/八强抽签纯函数与赛程级联推导。
- `data/lpl_schedule.json`：S6–S9 赛程与关键比赛日数据。
- `data/tournament_history.json`：S6–S9 历史默认名次与世界赛种子分池基线。
- `data/calendar_config.json`：赛段日期边界配置。
- `style.css`：如需新增或微调日历样式，请限定在 `.mc-` 命名空间（建议追加在文件末尾或对应 `.mc-cal-*` 区块，避免改动 `.mc-client-shell.is-mobile-bp` 等 BP 棋盘样式）。

### 🔒 只读共享依赖文件（仅作本地运行支撑，请勿随意改动导出签名）
- `data/champions.json`、`data/timeline_meta.json`、`data/worldbook_presets.json`
- `engine/bp_board_state.js`、`engine/roster_manager.js`、`engine/series_manager.js`、`engine/timeline_rules.js`、`engine/worldbook_presets.js`、`engine/directive_builder.js`、`engine/stage_team_profile.js`
- `ui/team_logo.js`、`ui/bp_sound.js`、`ui/client_util.js`

---

## 三、 与主项目外层壳 `AppShell` 的接口契约（回迁零冲突红线）

为了让完善后的日历能一键拷回主项目无缝工作，`ui/tab_calendar_draw.js` 必须保持以下公开导出与方法签名不变：

1. **命名导出**：
   - `export class CalendarTab`
   - `export function seriesStartingScore(score, pair)`
   - `export { resolveScheduledMatch }`
2. **`CalendarTab` 实例方法契约**：
   - `constructor({ timelineStages, worldbookPresets, lplSchedule, history })`
   - `hydrateState({ seasonPlaces, bracketWinners, worldsDecisions })` & `exportState() -> { seasonPlaces, bracketWinners }`（世界赛决策通过 `reconcileSchedule(config)` 更新到 `config.calendarWorldsDecisions`）
   - `reconcileSchedule(config)`
   - `render(stage, stagePool, teamOverrides, currentDate, drawOverrides, matchResults, careerMode, dateControlHtml, careerView?)` —— 主壳可传入 `{ date, stage, check }` 启用只读日期预览，`currentDate` 仍是已提交的生涯日期。宿主在浏览回调中只更新临时预览；`data-cal-career-jump` 绑定显式跳转，提交时须再次校验。独立调试台无生涯模式，不传该参数即可保持原有行为。
   - `setWorldsGroups(stageId, draw, config)` —— `draw` 为抽签后的四组数据，传 `null` 恢复历史。赛程缺失或生涯小组赛已结算、经过或锁定时拒绝修改。
   - `bind(rootEl, callbacks)` —— 支持回调：`onStage`, `onDate`, `onGoTeams`, `onLoadMatch`, `onOpenMatch`, `onDrawOverride`, `onResetDrawOverride`, `onSetBracketBoard`, `onSetWorldsGroups`, `onBracketWinner`, `onSkipMatch`, `onResetMatchResult`, `onAnthemNext`, `onAnthemStop`, `onRefresh`。宿主在 `onSetWorldsGroups(stageId, draw)` 中调用校验方法，通过后才提交并重算；组件随后调用 `onRefresh({ persist: false })`，此时只需重绘。
