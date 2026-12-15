/**
 * 酒馆角色卡「赛场 BP 画面正文描写指令」编译器 (Decoupled SillyTavern Narrative Directive Builder)
 * 职责：在可视化下棋 BP 全部落位完成后，输出一段零串台、细节饱满的正文导演指令，
 * 交由酒馆角色卡在主对话中生动描写本局赛场 BP 画面、败局防头铁变阵博弈、生死局新战术巧思、队内交流与解说惊呼。
 */

import { ROLES, ROLE_LABELS_CN, resolveSeriesTacticalBrief, sameTeamTag } from './bp_board_state.js';
import { formatSlotLoadoutDirective } from './loadout_rules.js';
import { getStageSignatures } from './stage_team_profile.js';
import { resolveActiveRiftMechanics } from './timeline_rules.js';

function buildPostLossAndDoOrDieSection(state, formatChampShort) {
  const sc = state.seriesContext;
  if (!sc) return '';

  const blueBrief = resolveSeriesTacticalBrief(state, 'BLUE');
  const redBrief = resolveSeriesTacticalBrief(state, 'RED');
  const blocks = [];

  const loserSide = blueBrief.isComingOffLoss ? 'BLUE' : redBrief.isComingOffLoss ? 'RED' : null;
  if (loserSide) {
    const loserBrief = loserSide === 'BLUE' ? blueBrief : redBrief;
    const winnerSide = loserSide === 'BLUE' ? 'RED' : 'BLUE';
    const sameTag = sameTeamTag(state.blueTeam.team_tag, state.redTeam.team_tag);
    const sideLabel = (side) => {
      const tag = side === 'BLUE' ? state.blueTeam.team_tag : state.redTeam.team_tag;
      return sameTag ? `本局${side === 'BLUE' ? '蓝' : '红'}方 ${tag}` : tag;
    };
    const loserTag = sideLabel(loserSide);
    const winnerTag = sideLabel(winnerSide);

    const fmtLineup = (lineup) => (lineup || [])
      .map((item) => `${item.roleLabel || ROLE_LABELS_CN[item.role] || item.role}${item.ign ? ` ${item.ign}` : ''}（${item.champName || formatChampShort(item.champId)}）`)
      .join(' / ');

    const mvp = loserBrief.lastGameMvp;
    const mvpText = mvp
      ? `**[${sameTag ? winnerTag : mvp.teamTag || winnerTag}] ${mvp.ign ? `${mvp.ign} · ` : ''}${mvp.champName || formatChampShort(mvp.champId)}**`
      : '无明确标注';
    const standouts = loserBrief.enemyStandoutHeroes || [];
    const standoutText = standouts.length
      ? standouts.map((h) => `**${h.ign ? `${h.ign}·` : ''}${h.champName || formatChampShort(h.champId)}**`).join('、')
      : mvpText;

    // 自动核验本局真实棋盘对上局 MVP/亮眼英雄与失利阵容的实际处置（零幻觉对账）
    const loserBanSet = new Set((state.bans?.[loserSide] || []).filter(Boolean));
    const winnerBanSet = new Set((state.bans?.[winnerSide] || []).filter(Boolean));
    const loserPickSet = new Set((state.slots?.[loserSide] || []).map((s) => s.lockedChampId).filter(Boolean));
    const winnerPickSet = new Set((state.slots?.[winnerSide] || []).map((s) => s.lockedChampId).filter(Boolean));

    const targetAuditNotes = [];
    const keyThreats = [];
    if (mvp?.champId) keyThreats.push({ ...mvp, isMvp: true });
    for (const st of standouts) {
      if (st.champId && !keyThreats.some((k) => k.champId === st.champId)) {
        keyThreats.push({ ...st, isMvp: false });
      }
    }
    for (const threat of keyThreats) {
      const label = `${threat.isMvp ? '上局 MVP ' : '上局亮眼英雄 '}【${threat.champName || formatChampShort(threat.champId)}】`;
      if (loserBanSet.has(threat.champId)) {
        targetAuditNotes.push(`${loserTag} 拒绝头铁，在 Ban 位精准按死了 ${label}`);
      } else if (loserPickSet.has(threat.champId)) {
        targetAuditNotes.push(`${loserTag} 果断「以抢代 Ban」将 ${label} 抢入己方阵中`);
      } else if (winnerPickSet.has(threat.champId)) {
        targetAuditNotes.push(`${winnerTag} 本局再次锁下 ${label}，${loserTag} 选择放给对手并用新阵容正面拆解反制`);
      } else if (winnerBanSet.has(threat.champId)) {
        targetAuditNotes.push(`${winnerTag} 主动自 Ban 了 ${label} 防止被反抢针对`);
      }
    }

    const prevLoserIds = new Set((loserBrief.ownLastLineup || []).map((x) => x.champId).filter(Boolean));
    const newPicks = [...loserPickSet].filter((id) => !prevLoserIds.has(id)).map(formatChampShort);
    const adaptationLine = prevLoserIds.size
      ? (newPicks.length
          ? `${loserTag} 本局相比上局主动更换了 **${newPicks.length}** 手英雄（新换入：${newPicks.join('、')}），彻底摒弃头铁照抄败阵`
          : `${loserTag} 保留上局阵容骨架调整分路与细节博弈`)
      : '';

    blocks.push(`### 三（附）、 上局赛果复盘与本局「败局变阵 · 防头铁」博弈锚点
- **当前系列赛局势**：${sc.format}${sc.roundLabel ? ` · ${sc.roundLabel}` : ''} 第 ${sc.currentGame} 局｜大比分：**蓝方 ${state.blueTeam.team_tag} ${sc.scoreBySide?.BLUE ?? 0} : ${sc.scoreBySide?.RED ?? 0} ${state.redTeam.team_tag} 红方**
- **上局（第 ${loserBrief.lastGame?.gameNumber || sc.currentGame - 1} 局）MVP**：${mvpText}
- **上局对方（${winnerTag}）完整获胜阵容**：${fmtLineup(loserBrief.enemyLastLineup) || '见前序记录'}
- **上局败方（${loserTag}）完整失利阵容**：${fmtLineup(loserBrief.ownLastLineup) || '见前序记录'}
- **上局发挥亮眼英雄**：${standoutText}${loserBrief.reviewNote ? `\n- **上局复盘关键点**：${loserBrief.reviewNote}` : ''}
- **本局真实防头铁与变阵对账**（正文解说与队内语音必须据此展开，严禁张冠李戴）：
  ${[...targetAuditNotes, adaptationLine].filter(Boolean).map((line) => `· ${line}；`).join('\n  ') || `· ${loserTag} 围绕上局失利教训重新部署本局禁选重心；`}`);
  } else if (sc.maxGames > 1) {
    blocks.push(`### 三（附）、 系列赛实时比分背景
- **当前场次**：${sc.format}${sc.roundLabel ? ` · ${sc.roundLabel}` : ''} 第 ${sc.currentGame} 局｜当前大比分：**蓝方 ${state.blueTeam.team_tag} ${sc.scoreBySide?.BLUE ?? 0} : ${sc.scoreBySide?.RED ?? 0} ${state.redTeam.team_tag} 红方**`);
  }

  if (blueBrief.isDoOrDie || redBrief.isDoOrDie) {
    const isDecider = blueBrief.isDeciderGame || redBrief.isDeciderGame;
    const doOrDieSides = ['BLUE', 'RED'].filter((s) => (s === 'BLUE' ? blueBrief.isDoOrDie : redBrief.isDoOrDie));
    const creativeHighlights = doOrDieSides.flatMap((side) => {
      const team = side === 'BLUE' ? state.blueTeam : state.redTeam;
      return (state.slots?.[side] || []).map((slot) => {
        const cid = slot.lockedChampId;
        const c = cid ? state.stagePool.byId[cid] : null;
        if (!c) return null;
        const isSig = Array.isArray(slot.signatures) && slot.signatures.includes(cid);
        const isPocket = isSig && !['T0+', 'T0'].includes(c.best_tier);
        const isOffPrimary = c.roles?.[0] && c.roles[0] !== slot.assignedRole;
        if (isPocket) return `[${team.team_tag}] ${slot.ign} 掏出压箱底本命绝活 **${c.name_cn}**（${c.best_tier} 奇兵亮剑）`;
        if (isOffPrimary) return `[${team.team_tag}] 将 **${c.name_cn}** 摇摆落位至 **${ROLE_LABELS_CN[slot.assignedRole]}**（${slot.ign} 操刀）打出非常规巧思`;
        if (isSig) return `[${team.team_tag}] ${slot.ign} 在生死局锁下招牌自信之选 **${c.name_cn}**`;
        return null;
      }).filter(Boolean);
    });

    const doOrDieHeadline = isDecider
      ? `决胜局战歌响起（${sc.format} 战至 ${sc.scoreBySide?.BLUE ?? 0}:${sc.scoreBySide?.RED ?? 0} 终极一战，一局定乾坤）`
      : `绝境赛点生死局（${doOrDieSides.map((s) => (s === 'BLUE' ? state.blueTeam.team_tag : state.redTeam.team_tag)).join(' / ')} 退无可退背水一战）`;

    blocks.push(`### 三（特）、 🔥 生死局「搏至无憾」叙事张力与新战术巧思指引
- **生死战局定调**：${doOrDieHeadline}！
- **本局亮剑巧思与绝活锚点**：${creativeHighlights.length ? creativeHighlights.join('；') : '果断摒弃保守公式化拖后期阵容，围绕主动节奏与选手自信池破釜沉舟设局'}。
- **生死局文学渲染要求**：请着重刻画场馆内令人窒息的决胜氛围${isDecider && sc.format === 'BO5' ? '（如 BO5 决胜局战歌余韵与山呼海啸的呐喊）' : ''}、教练与选手在耳麦中“不留遗憾、敢掏新东西拼到底”的决绝沟通，以及解说席看到新战术/新巧思或压箱底绝活亮起时“生死局搏至无憾！”的震撼点评。`);
  }

  return blocks.length ? `\n${blocks.join('\n\n')}\n` : '';
}

export function buildTavernBPDirective(state, options = {}) {
  const {
    endingMode = 'STOP_AT_HANDSHAKE', // 'STOP_AT_HANDSHAKE' | 'TRANSITION_TO_GAME_START'
    extraContextNote = '',
    viewMode = 'MATCH', // MATCH | AUDIENCE | COMMENTARY
  } = options;

  const stage = state.stagePool.stage;
  const riftMechanics = resolveActiveRiftMechanics(stage.currentDate, stage);
  const pov = state.povConfig ?? { enabled: true, side: state.userSide, role: state.povRole };
  const focused = viewMode === 'MATCH' && pov.enabled;
  const userTeam = pov.side === 'BLUE' ? state.blueTeam : state.redTeam;
  const aiTeam = pov.side === 'BLUE' ? state.redTeam : state.blueTeam;
  const povSlot = state.slots[pov.side]?.find((s) => s.assignedRole === pov.role);
  const povPlayerIgn = povSlot?.ign || '主角';
  const perspective = focused
    ? `**第一人称/主视角锚点**：【${pov.side === 'BLUE' ? '蓝色方' : '红色方'} · ${userTeam.team_name}】${ROLE_LABELS_CN[pov.role]}选手 **${povPlayerIgn}**`
    : viewMode === 'AUDIENCE' ? '**观众席视角**：从台下观摩双方交手，观众只知道公开信息；教练暗线由场景切换呈现。' : '**赛事解说全知视角**：平等呈现蓝红两队；解说只评论当时的公开信息，双方教练暗线以后台或场景切换呈现。';
  const swapSummary = ['BLUE', 'RED'].map((side) => state.swapNotes?.[side] ? `${side === 'BLUE' ? '蓝方' : '红方'}：${state.swapNotes[side]}` : '').filter(Boolean).join('；') || state.opponentSwapNote;

  const formatChamp = (cid) => {
    const c = state.stagePool.byId[cid];
    if (!c) return cid;
    return `${c.name_cn}（${c.active_form}）`;
  };

  const formatChampShort = (cid) => state.stagePool.byId[cid]?.name_cn || cid;

  // 逐步棋谱与教练暗线博弈复盘
  const stepLines = state.history.map((h, idx) => {
    const sideTeam = h.side === 'BLUE' ? state.blueTeam.team_tag : state.redTeam.team_tag;
    const champNames = h.championIds.map(formatChampShort).join(' + ');
    const actionWord = h.type === 'BAN' ? '禁用' : '锁定';
    const notePart = h.publicNote
      ? ` —— 【我方战术意图：${h.publicNote}】`
      : h.hiddenCoachReasoning
      ? ` —— 【${sideTeam}教练博弈算计：${h.hiddenCoachReasoning}】`
      : '';
    return `${idx + 1}. [${h.label}] ${sideTeam} ${actionWord}：**${champNames}**${notePart}`;
  });

  // 最终五路对位表
  const matchupLines = ROLES.map((role, idx) => {
    const bSlot = state.slots.BLUE[idx];
    const rSlot = state.slots.RED[idx];
    const isPovBlue = focused && pov.side === 'BLUE' && role === pov.role;
    const isPovRed = focused && pov.side === 'RED' && role === pov.role;
    const bTag = isPovBlue ? `⭐${bSlot.ign}(主角视角)` : bSlot.ign;
    const rTag = isPovRed ? `⭐${rSlot.ign}(主角视角)` : rSlot.ign;
    const bLoadoutText = bSlot.loadout ? ` ${formatSlotLoadoutDirective(bSlot.loadout, stage)}` : '';
    const rLoadoutText = rSlot.loadout ? ` ${formatSlotLoadoutDirective(rSlot.loadout, stage)}` : '';
    return `- **${ROLE_LABELS_CN[role]}**：[蓝方 ${state.blueTeam.team_tag}] ${bTag} 操刀 **${formatChamp(bSlot.lockedChampId)}**${bLoadoutText}  VS  [红方 ${state.redTeam.team_tag}] ${rTag} 操刀 **${formatChamp(rSlot.lockedChampId)}**${rLoadoutText}`;
  });

  const tacticalSection = buildPostLossAndDoOrDieSection(state, formatChampShort);

  const endingInstruction =
    endingMode === 'TRANSITION_TO_GAME_START'
      ? '描写完完整的赛场 BP 博弈、最后 20 秒分路交换揭晓、双方主教练握手离场与现场解说阵容点评后，顺势切入召唤师峡谷载入完成、十人买装出泉水的一级团前夕氛围。'
      : '请将整段剧情聚焦于这场跌宕起伏的【赛场舞台 BP 全过程】，一直描写到最后 20 秒双方完成英雄分路互换揭晓最终对位、双方主教练在舞台中央握手退场、解说席高声总结双方阵容胜负手为止（暂不推进局内比赛胜负，留待下一轮展开）。';

  return `[系统导演指令：赛场真实 BP 棋谱已落定 —— 请角色卡严格按以下事实渲染正文 BP 画面]

### 一、 赛事时间线与版本防串台硬约束
- **当前赛段**：${stage.currentDate ? `${stage.currentDate} · ` : ''}${stage.stage_name}（梯度快照：Patch ${stage.patch}，峡谷机制：Patch ${riftMechanics.effectivePatch} | 赛制规则：${stage.draft_rule === '6ban' ? 'S6 经典 6-Ban 一阶段蛇形选人' : '两阶段 10-Ban 蛇形选人（二轮红方先禁先选）'}）
- **当期召唤师峡谷机制法则**：${riftMechanics.promptDirectiveSummary}
- **版本上下文**：只依据当前补丁、下列禁选记录和英雄当期形态；不沿用实际历史赛事结果。
- **防串台死命令**：严禁在解说词、队内语音或观众讨论中提及任何晚于 ${stage.currentDate ? `${stage.currentDate}（机制 Patch ${riftMechanics.effectivePatch}）` : `Patch ${stage.patch}`} 才诞生的新英雄或未实装机制！请准确按照下方标注的【英雄当期形态】描写技能与体系认知。

### 二、 对阵双方席位与叙事视角
- ${perspective}
- **蓝色方（${state.blueTeam.team_name}）**：主教练 **${state.blueTeam.coach_name}** | 最终 Ban 位：[${state.bans.BLUE.map(formatChampShort).join('、')}]
- **红色方（${state.redTeam.team_name}）**：主教练 **${state.redTeam.coach_name}** | 最终 Ban 位：[${state.bans.RED.map(formatChampShort).join('、')}]

### 三、 真实对弈逐步 BP 过程（请严格按此先后顺序展开戏剧张力！）
${stepLines.join('\n')}
${swapSummary ? `- **最后 20 秒分路落位揭秘**：${swapSummary}` : ''}
${extraContextNote.trim() ? `- **本局额外剧情备注**：${extraContextNote.trim()}` : ''}
${tacticalSection}
### 四、 最终锁定五人对位总表
${matchupLines.join('\n')}

### 五、 正文文学描写要求
1. 请结合当前酒馆角色卡的人物性格、台词口癖与赛场氛围，**完整、具象地还原上述每一轮关键禁选的舞台画面**：包括大屏幕英雄原画亮起与锁定的音效光影、${focused ? `主角 **${povPlayerIgn}**、教练 ${userTeam.coach_name} 与队友在耳机里的战术沟通，对手席教练 ${aiTeam.coach_name} 的反应` : '蓝红双方各自的队内沟通与互不知情的教练算计'}，以及官方解说对摇摆位、针对 Ban 和尾楼 Counter 的拆解。
2. **禁止擅自篡改任何已禁用或已选用的英雄与分路归属**。
3. ${endingInstruction}`;
}

/**
 * 酒馆角色卡「赛前开场 → 双方首发名单 → BP 开始前」正文生成标准指令编译器
 */
export function buildPreMatchDirective({
  match,
  stagePool,
  blueTeam,
  redTeam,
  povConfig = null,
  viewMode = 'MATCH',
  extraContextNote = '',
}) {
  const stage = stagePool.stage;
  const pov = povConfig ?? { enabled: false, side: 'BLUE', role: 'Mid' };
  const focused = viewMode === 'MATCH' && pov.enabled;
  const povTeam = pov.side === 'BLUE' ? blueTeam : redTeam;
  const povPlayerIgn = povTeam?.players?.[pov.role]?.ign || '主角';
  const perspective = focused
    ? `**第一人称/主视角锚点**：【${pov.side === 'BLUE' ? '蓝色方' : '红色方'} · ${povTeam.team_name}】${ROLE_LABELS_CN[pov.role]}选手 **${povPlayerIgn}**`
    : viewMode === 'AUDIENCE'
      ? '**现场观众视角**：从场馆观众席感受开场灯光、战鼓应援、选手登场与大屏首发亮相。'
      : '**官方解说与导播镜头视角**：平等刻画蓝红两队入场气场、教练神情、选手状态与赛前历史恩怨看点。';

  const formatRoster = (sideLabel, team, sideKey) => {
    const lines = ROLES.map((role) => {
      const p = team.players?.[role] || {};
      const sigs = getStageSignatures(stagePool, p.signatures)
        .map((id) => stagePool.byId[id]?.name_cn || id)
        .join(' / ');
      const isPov = focused && pov.side === sideKey && pov.role === role;
      const ignLabel = isPov ? `⭐${p.ign || role}(主角视角)` : (p.ign || role);
      return `  - ${ROLE_LABELS_CN[role]}：**${ignLabel}**（OVR ${p.ovr ?? 85}${sigs ? `｜当期招牌：${sigs}` : ''}）`;
    });
    return `- **${sideLabel}：${team.team_name}（${team.team_tag}）**｜主教练：**${team.coach_name}**\n${lines.join('\n')}`;
  };

  const riftMechanics = resolveActiveRiftMechanics(match.date, stage);
  const matchMeta = [
    `${match.date}${match.time ? ` ${match.time}` : ''}`,
    match.round || stage.stage_name,
    match.format || 'BO3',
    match.venue || '',
  ].filter(Boolean).join(' · ');

  return `[系统导演指令：LPL 赛前开场与首发名单播报 —— 请角色卡严格按以下事实与边界渲染赛前正文]

### 一、 赛事时间线、场次信息与防串台硬约束
- **真实赛程场次**：${matchMeta}
- **所属赛段与版本**：${stage.stage_name}（梯度快照：Patch ${stage.patch}，峡谷机制：Patch ${riftMechanics.effectivePatch}｜赛制规则：${stage.draft_rule === '6ban' ? 'S6 经典 6-Ban' : '两阶段 10-Ban'}）
- **版本上下文**：以当前赛事和补丁为准；尚未开始的比赛不引用历史结果。${riftMechanics.promptDirectiveSummary}
- **本场对阵**：${blueTeam.team_name} 对阵 ${redTeam.team_name}（只使用赛前已知信息）
- **防串台死命令**：严禁在解说词、选手对话或弹幕观众讨论中提及任何晚于 ${match.date}（机制 Patch ${riftMechanics.effectivePatch}）才上线的新英雄、未来转会事件或未发生的赛果！

### 二、 双方官方首发名单与教练席（请完整、准确播报）
- ${perspective}
${formatRoster('蓝色方', blueTeam, 'BLUE')}
${formatRoster('红色方', redTeam, 'RED')}
${extraContextNote.trim() ? `- **本场额外剧情情境备注**：${extraContextNote.trim()}` : ''}

### 三、 正文文学描写要求与【严格截止红线】
1. **必须涵盖的赛前流程**：
   - 场馆开场倒计时、灯光舞美、现场粉丝应援与官方解说席开场预热；
   - 双方主教练与十名首发选手从选手通道登场、鞠躬致意并坐上对战席；
   - 导播大屏幕依次切出**蓝色方与红色方完整五人首发名单**及关键对位看点，选手调试键鼠耳机、主教练戴上语音耳麦准备就绪；
   - 裁判确认设备无误，场馆灯光骤暗，大屏幕正式切入 BP 选禁界面、倒计时即将跳动的前一秒。
2. **【严格禁止越界 — 仅写到 BP 开始前为止】**：
   - **本轮正文必须在第一手禁用（B1 Ban）开始前严格收尾！**
   - **严禁擅自编写任何 Ban/Pick 英雄选择、严禁提前剧透双方阵容、严禁推进到召唤师峡谷对局或比赛胜负！**
   - 后续 BP 棋谱以使用者完成对弈后手动粘贴的指令为准。本段不自行补写 BP。`;
}
