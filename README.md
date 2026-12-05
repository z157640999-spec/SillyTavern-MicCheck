# ⚔️ 传奇永不灭 · SillyTavern-MicCheck v4.3.0

S6–S9（2016–2019）《英雄联盟》职业赛场 BP 模拟器。可在 SillyTavern（酒馆）中运行，也可独立预览。**赛前及终局指令只复制，由你手动粘贴；插件不读取、不写入、不发送酒馆聊天草稿。**

## 安装与预览方式

### 安装到 SillyTavern

需要 **SillyTavern 1.13.2 或更新版本**。两种方式任选其一，不要重复安装：

- **GitHub 安装**：等仓库发布后，在酒馆「扩展 → 安装扩展」里粘贴 GitHub 仓库链接。仓库根目录必须直接有 [manifest.json](<manifest.json>)。
- **源码 ZIP 手动安装**：解压后将包含清单的 `SillyTavern-MicCheck` 文件夹放进酒馆的 `data/<用户目录>/extensions/`。若要让所有用户可用，可放进 `public/scripts/extensions/third-party/`。升级前先备份旧扩展。

刷新网页，从右下角悬浮球、扩展菜单或 `/bp` 打开。酒馆内使用不需要额外的 Node 服务，也不需要 npm 安装依赖。

### 独立预览

在项目根目录用 Node.js 22+ 运行 `node dev_server.mjs`，打开 `http://127.0.0.1:8787/preview.html`。没有 Key 也可以试玩，选本地模拟棋手即可。

## 使用

1. **单局试用**：在「设置与启动」选择队伍、BO1、本地模拟棋手；或点日历某个比赛日，直接用该场阵容开局。
2. **复制指令**：赛前或终局打开指令面板，可先编辑，再点「复制指令」，手动粘贴到酒馆或剧情插件。若浏览器不允许自动复制，面板会选中文本供手动复制。
3. **对战和系列赛**：支持同屏双人手动、双 AI、本地模拟和 BO1／BO3／BO5。BO3／BO5 复制后关闭导出面板，登记本局胜负，再选边、开下一局。对局能在同一页面里收起后恢复；未完成的 BP 棋局不会跨刷新保留。
4. **日历与生涯**：覆盖 72 场焦点赛程、227 份阵容档案、147 位英雄和 24 个版本节点。跨时代选项仅用于自由摆盘，真实赛程仍按对应日期选阵容。生涯主角在首发时，叙事视角随队伍换边；主角不在首发时使用解说视角。

## 模型、音频与数据说明

- 本地棋手不调用模型 API，但头像和队标可能请求 Riot Data Dragon 与 Fandom；队标加载失败会用内置图标替代。
- 线上教练可复用「酒馆当前连接」，也可单独配置 OpenAI 兼容端点。模型请求独立于聊天发送，可能计费，并会向选定端点发送双方阵容、教练词条与对弈信息。独立端点须支持浏览器跨域请求；仅使用可信 HTTPS 地址，不要把私密剧情写到线上教练词条里。Key 不保存到扩展存档。
- 本版沿用原音频实现，**不附带原曲、不新增音频文件**。找不到音频时维持原有的合成回退；若收起棋盘仍有音乐，可在「画面与音效」关闭 BGM。
- 阵容是有据可查的代表预设，不是逐场名单。未录入的逐日补丁、参赛资格和队伍生命周期按赛段基线运行。可查看 [历史录入配置](<data/calendar_config.json>) 和 [历史考据](<docs/research/>)。

### 可选：独立预览的本机回合桥

普通预览和酒馆扩展不启用回合桥。需要本机另一方接手回合时，在终端设置 `$env:MICCHECK_BRIDGE_TOKEN_FILE = "$env:TEMP\miccheck-agent.token"`，只在令牌文件不存在时运行 `node bridge_cli.mjs init`，然后运行 `node dev_server.mjs`，打开 `http://127.0.0.1:8787/preview.html?opponent=dafeilong`。接手方共享同一令牌文件，使用 `node bridge_cli.mjs pull 25`、`node bridge_cli.mjs reply <回合ID> JarvanIV '说明'`；双选用逗号分隔，落位按上／野／中／下／辅排序。令牌不放进项目或共享给无关应用。

## 测试与发布

```powershell
npm test
```

若 PowerShell 拒绝运行 `npm.ps1`，可用 `npm.cmd test`。在限制 Node 子进程的工具沙箱中，用 Node.js 24 运行 `node --test --test-isolation=none tests/*.test.mjs`。验收流程及发布注意事项见 [GitHub 发布交接](<RELEASE-HANDOFF.md>)。
