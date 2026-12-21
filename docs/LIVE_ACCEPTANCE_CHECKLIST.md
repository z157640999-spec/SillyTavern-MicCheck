# MicCheck 真实 SillyTavern 与真实模型验收清单

本清单用于发版前在 **真实 SillyTavern 环境** 与 **真实第三方/官方 OpenAI 兼容模型** 上做端到端人工验收（补充自动化单测与无头浏览器冒烟）。

---

## 1. 插件安装与 SillyTavern 加载
- [ ] 将仓库放入 SillyTavern 扩展目录（如 `public/scripts/extensions/third-party/SillyTavern-MicCheck`）并重启或刷新页面。
- [ ] 在 SillyTavern 扩展管理中确认 `manifest.json` 正常识别、插件启动入口可见。
- [ ] 打开浏览器 DevTools Console & Network：确认零未捕获异常、零 JS/CSS/图片静态资源 404。
- [ ] 切换聊天或关闭再重开插件弹窗：确认事件监听与定时器无重复绑定、无残留浮层。

## 2. 大厅与四服日历（S6–S9）
- [ ] 切换 S6 / S7 / S8 / S9 赛段与日期：确认比赛服（TR）、韩服（KR）、国服（CN）、美测服（PBE）版本号联动正确。
- [ ] 验证大赛锁版（如全球总决赛/MSI 期间 TR 锁版标识）与休赛期提示显示准确。
- [ ] 切换日历筛选（全部 / 赛事 / 版本 / 英雄上线解禁）并点击重置：列表与日期定位恢复预期。
- [ ] 核对新英雄上线/解禁日期在日历与 BP 英雄池门控完全一致（未上线英雄不可选）。

## 3. 战队配置、红蓝换边与 BP 舞台
- [ ] 在大厅编辑战队阵容/首发后进入 BP，点击红蓝换边：确认蓝红双方队伍、教练、头像、BAN/PICK 归属与选边一致。
- [ ] 完整推进一场 BP 至 `SWAP`（分路交换与整备阶段）：确认分路交换、召唤师技能与当季天赋/符文面板（S6/S7 经典天赋+符文页、S8 符文重铸、S9 重铸+三行碎片）正常联动。
- [ ] 切换为双 AI 观战模式：确认战术板仅做态势分析，不暴露任一方私密符文、不提供修改按钮。

## 4. 大文件夹批处理音频导入与取消
- [ ] 在设置页选择包含大量音频文件的文件夹或 ZIP 包导入 BGM/音效。
- [ ] 确认导入过程分批处理、进度反馈平滑且页面不假死。
- [ ] 在批处理进行中途点击取消：确认立即停止后续读取与写入，无半成品损坏或报错，且可再次重新导入。

## 5. 战术板双模式 & AI 配装结构化输出与兼容回退
- [ ] **双模式切换**：验证「BP 实时模式」与「战术储备模式」独立上下文、会话持久化与快捷提问正常。
- [ ] **常规 BP 提问**：在 BP/整备阶段提问（如“下一手 Ban 什么？”或“中期小龙团怎么打？”），确认回答干净无 `miccheck-loadout` 代码块泄漏。
- [ ] **结构化输出（支持 `json_schema` 的模型）**：在 `SWAP` 整备阶段提问符文调整（如“帮我把当前中单符文改一套更偏团战的方案”），确认战术板展示干净正文与配装差异确认卡片。
- [ ] **旧中转/不支持 `json_schema` 的模型回退**：使用不支持 `response_format: json_schema` 的第三方中转提问符文调整，确认自动无感回退至普通文本 + ```` ```miccheck-loadout ```` 代码块解析，无报错中断。
- [ ] **严格校验与二次核对**：点击应用提案前先切换当前选中的选手或修改符文，再点击旧卡片“应用”，确认被拦截提示目标已变化；对未变化的目标点击应用，确认仅更新符文且召唤师技能未被篡改。

## 6. BP 后两段正文导出
- [ ] BP 完成后点击导出/发送至酒馆：确认生成的两段正文（BP 播报与整备/战术指令）完整、格式清晰。
- [ ] 确认导出正文中不含 `<think>`/`<reasoning>` 思考块残留，也不含 `miccheck-loadout` 内部协议字段。

## 7. 无障碍键盘操作与移动端适配
- [ ] 使用 `Tab` / `Shift+Tab` 在模态弹窗内循环移动焦点，确认焦点被正确限制在弹窗内，按 `Escape` 可关闭弹窗并恢复触发按钮焦点。
- [ ] 在移动端视口（如 `390×844`）或手机真机上打开大厅、BP 舞台与悬浮战术板：确认无横向溢出、核心按钮可点、战术板拖动始终钳制在可视区域内。

## 8. 真实模型命令行一键验收（`verify:live`）
> **安全红线**：`MICCHECK_LIVE_API_KEY` 仅通过当前终端环境变量传入，**绝不**写入代码、测试、配置文件或提交至 Git；脚本输出亦不会打印 API Key。

```bash
MICCHECK_LIVE_BASE_URL="https://api.openai.com/v1" \
MICCHECK_LIVE_API_KEY="<YOUR_API_KEY>" \
MICCHECK_LIVE_MODEL="gpt-4o-mini" \
npm run verify:live
```

- [ ] 用例 1（`regular_bp_question`）：`loadoutProtocolIncluded === false`、`responseFormatMode === "plain"`、`protocolLeakFree === true`。
- [ ] 用例 2（`s9_loadout_adjustment`）：`loadoutProtocolIncluded === true`、`responseFormatMode` 为 `"structured"` 或 `"fallback_text"`、`proposalValid === true`（通过 `validateRuneProposal` 严格校验）。
- [ ] JSON 汇总中 `allPassed === true`，且输出中仅出现 `endpointHost` 与 `model`，零 API Key 泄漏。
