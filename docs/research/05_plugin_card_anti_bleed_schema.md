# 插件 × 酒馆卡职责边界与防串台数据结构蓝图

> **设计宗旨**：解决你提到的核心痛点——**“大模型电竞知识很丰富，但纯酒馆卡极易串台（跨版本选英雄、记错哪年谁在哪个队、忘掉 6Ban/10Ban 顺序），且玩久了剧情高度同质化”**。
> 最优解是采用 **「插件管物理法则与状态锁，酒馆卡管人物灵魂与临场交互」** 的双层架构。

---

## 一、 插件端 vs 酒馆角色卡/世界书 职责切分表

| 模块维度 | **SillyTavern 原生扩展插件 (`SillyTavern-MicCheck`)** *(硬核状态机 · 绝不串台)* | **配套酒馆角色卡 + 世界书 (`Character Card & Lorebook`)** *(鲜活演绎 · 拒绝同质化)* |
| :--- | :--- | :--- |
| **时间与版本锁** | 维护精确当前时间点（如 `S7-Worlds / Patch 7.18`），从 JSON 库过滤出**当前合法英雄列表**，物理屏蔽未上线/默认禁用英雄（如屏蔽奥恩、卡莎），并挂载重做前/后准确技能形态标签。 | 根据插件注入的当前赛季背景，激活对应年份的赛场梗、解说词风（海尔兄弟/米勒娃娃/管泽元毒奶）与电竞贴吧/抗压吧舆论风向。 |
| **实时 BP 模拟器面板** | 渲染可视化赛场 BP 顶栏/侧边面板：自动切换 **S6 六禁选（16步）** 与 **S7–S9 十禁选两阶段（20步）**、30 秒倒计时、英雄头像筛选、亮英雄（Hover）、禁用/锁定按钮、外援与分路合法性校验。 | 在**每一步（或关键节点）选/禁前的倒计时里**，驱动台上五名选手与玩家（主教练）在队内语音中实时互动：抢英雄、分析对面摇摆、质疑或响应教练的跨时代科研选人。 |
| **跨时代降维打击判定** | 对比玩家锁下的非常规英雄/分路是否落在 `Valid_Patch_Window` 内（例如 `6.9+` 女枪辅助打婕拉、`7.2+` 提前裸香炉、`6.8–8.13` 野核漏斗），计算**战术奇效系数**与**全联盟情报暴露度（被研究次数）**。 | 当教练提出超前套路（如在 S7 让宁王拿青钢影打野、在 S6 让辅助拿女枪）时，演绎选手从“教练你认真的？”到听完机制拆解后“卧槽好像真能打！”的真实心理反馈，以及对手教练席与解说席的震惊反应。 |
| **选手数据与阵容合规** | 硬性管理各队大名单、**17 周岁生日锁**（差一天未满 17 岁按钮置灰不可排上首发）、**场上最多 2 名外援硬校验**（含 Doinb/Rookie 在 S6–S9 全程占外援位规则）、选手英雄熟练度（绝活/熟练/生疏/排斥）。 | 世界书按当前登场选手 ID 动态触发其**性格口癖与英雄执念**（如 TheShy 抗拒纯肉、Uzi 要求下路线权、Doinb 刷屏算时间、Mlxg 绝食求开团），让带不同队伍的体验截然不同！ |
| **赛制日历与转会市场** | 维护对应年份真实赛制（S6–S7 AB组及季后赛首轮 `1:0` 领先、S8 东西部、S9 16队单循环、洲际赛接力排阵、世界赛积分与冒泡赛）与俱乐部预算、合同年限、买断费计算。 | 负责**冬季转会期“憋气大会”谈判演出**（与经理/选手面对面喝茶画饼、压价、PDD 卖 YM 小妖谈判）、更衣室复盘、赛后群访与微博/虎扑评分演出。 |

---

## 二、 核心防串台数据结构草案（JSON Schema 预览）

### 1. 英雄时间态结构 (`champions_s6_s9.json`)
```json
{
  "id": "Aatrox",
  "name_cn": "亚托克斯",
  "title_cn": "暗裔剑魔",
  "release_patch": "3.8",
  "eras": [
    {
      "valid_from": "6.1",
      "valid_to": "8.12",
      "form_name": "旧版普攻吸血剑魔",
      "roles": ["Top", "Jungle"],
      "mech_tags": ["auto_attack_drain", "blood_well_revive", "dive_sustain"],
      "pro_presence_base": "niche"
    },
    {
      "valid_from": "8.13",
      "valid_to": "9.13",
      "form_name": "重做三段Q剑魔（大招含复活）",
      "roles": ["Top", "Mid", "Jungle"],
      "mech_tags": ["sweetspot_aoe_cc", "flex_top_mid", "ult_revive_dive", "lane_bully"],
      "pro_presence_base": "tier_0"
    },
    {
      "valid_from": "9.14",
      "valid_to": "9.24",
      "form_name": "重做剑魔（移除大招复活高回血版）",
      "roles": ["Top", "Mid"],
      "mech_tags": ["sweetspot_aoe_cc", "drain_bruiser_teamfight", "safe_blind_pick"],
      "pro_presence_base": "tier_1"
    }
  ]
}
```

### 2. 选手与合规锁结构 (`players_s6_s9.json`)
```json
{
  "player_id": "jackeylove",
  "ign": "JackeyLove",
  "real_name": "喻文波",
  "role": "ADC",
  "birth_date": "2000-11-18",
  "min_debut_date": "2017-11-18",
  "residency": {
    "home_region": "LPL",
    "counts_as_import_in_lpl": false
  },
  "signature_pool": {
    "Draven": { "mastery": 98, "unlock_patch": "6.1", "tag": "文波德莱文·出道即巅峰" },
    "Kaisa":  { "mastery": 97, "unlock_patch": "8.5", "tag": "赌命闪现向前猎手本能" },
    "Xayah":  { "mastery": 95, "unlock_patch": "7.8", "tag": "倒钩反打大心脏" },
    "Ezreal": { "mastery": 90, "unlock_patch": "6.1", "tag": "激进E脸输出" }
  },
  "mic_persona_ref": "lorebook_player_jackeylove"
}
```

### 3. 实时 BP 上下文精准注入模板（插件每步通过 `setExtensionPrompt` 喂给酒馆 AI）
> 插件**绝不把整本 S6–S9 数据库一股脑塞进上下文**，而是只把**当前这一步合法的精准切片**注入给 LLM，既省 Token 又 100% 杜绝串台！

```text
[MICCHECK_LIVE_BP_STATE]
当前赛事：2017 全球总决赛 半决赛 BO5 - 第 5 局 | 比赛版本：Patch 7.18（香炉版本 | 全局禁用：奥恩 | 卡莎/佐伊/塞拉斯等尚未诞生严禁提及！）
BP 赛制：10-Ban 两阶段蛇形 BP | 当前步骤：Step 7/20【蓝方一抢 B1】（倒计时剩余 24s）
我方（红色方 RNG）：Letme(上) / Mlxg(野) / Xiaohu(中) / Uzi(下) / Ming(辅) | 玩家身份：RNG 主教练
敌方（蓝色方 SKT）：Huni(上) / Peanut(野) / Faker(中) / Bang(下) / Wolf(辅) | 敌方教练：kkOma
已禁用英雄：蓝Ban[卡莉丝塔, 霞, 猪妹] | 红Ban[杰斯, 璐璐, 风女] → 注意：加里奥当前未被 Ban！
队内实时语音焦点：SKT 极可能一抢 Faker 四连选的正义巨像·加里奥（7.6重做支援形态），若被锁下，我方 R1+R2 面临拆解皇子加里奥体系或抢小炮/洛/盲僧的抉择，Uzi 与 Mlxg 正在耳机里等待你的指示！
[/MICCHECK_LIVE_BP_STATE]
```
