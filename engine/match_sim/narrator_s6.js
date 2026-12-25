export const NARRATOR_CHANNELS = Object.freeze([
  Object.freeze({ id: 'official', label: '官方运营' }),
  Object.freeze({ id: 'casual', label: '二路轻松' }),
  Object.freeze({ id: 'hype', label: '高能现场' }),
]);

const CHANNEL_IDS = new Set(['official', 'casual', 'hype']);

const ROLE_LABELS = {
  Top: '上单',
  Jungle: '打野',
  Mid: '中单',
  ADC: '下路',
  Support: '辅助',
};

const OBJECTIVE_LABELS = {
  HERALD: '峡谷先锋',
  DRAGON: '小龙',
  BARON: '纳什男爵',
  ELDER: '远古巨龙',
  TOWER: '防御塔',
};

const SPOTLIGHT_LABELS = {
  HIGHLIGHT: '高光发挥',
  TEAM_RECOVERED: '失误但由团队兜底',
  DENIED: '节奏受阻',
  MISTAKE: '出现关键失误',
};

const KIND_TAGS = {
  FARM: '发育运营',
  FIGHT: '正面交锋',
  COUNTER: '反制反打',
  TRADE: '资源置换',
  MISS: '进攻扑空',
  SQUEEZE: '压制逼退',
  RACE: '换线赛跑',
  FINAL: '终局决战',
};

function normalizeChannel(channel) {
  return CHANNEL_IDS.has(channel) ? channel : 'official';
}

function teamLabel(teamNames, side) {
  if (!side) return '双方';
  return teamNames?.[side] ?? (side === 'BLUE' ? '蓝方' : '红方');
}

function otherSide(side) {
  return side === 'BLUE' ? 'RED' : 'BLUE';
}

function formatRole(role) {
  return ROLE_LABELS[role] ?? String(role ?? '未知位置');
}

function formatMinuteRange(event) {
  const start = Number.isFinite(event?.start) ? event.start : 0;
  const end = Number.isFinite(event?.end) ? event.end : start;
  return `${start}-${end} 分钟`;
}

function formatGoldDiff(blueGold, redGold, teamNames) {
  const diff = (Number(blueGold) || 0) - (Number(redGold) || 0);
  if (diff === 0) return '双方经济持平';
  const leader = diff > 0 ? teamLabel(teamNames, 'BLUE') : teamLabel(teamNames, 'RED');
  return `${leader}领先 ${Math.abs(diff)} 金币`;
}

function resolveObjectiveText(event) {
  const kind = event?.objective?.kind;
  if (!kind) return null;
  return OBJECTIVE_LABELS[kind] ?? String(kind);
}

function collectSpotlights(event, teamNames) {
  const notes = [];
  const sides = ['BLUE', 'RED'];
  for (const side of sides) {
    const sp = event?.sides?.[side]?.spotlight ?? event?.spotlights?.[side] ?? null;
    if (!sp || !sp.outcome || !SPOTLIGHT_LABELS[sp.outcome]) continue;
    const roleText = formatRole(sp.role);
    const outcomeText = SPOTLIGHT_LABELS[sp.outcome];
    notes.push(`${teamLabel(teamNames, side)}${roleText}${outcomeText}`);
  }
  return notes;
}

function buildKindCopy(event, channel, teamNames) {
  const kind = event?.kind ?? 'FARM';
  const winner = event?.winner ?? null;
  const attacker = event?.attacker ?? null;
  const wName = teamLabel(teamNames, winner);
  const lName = winner ? teamLabel(teamNames, otherSide(winner)) : '另一方';
  const aName = teamLabel(teamNames, attacker);
  const progress = Number(event?.progress) || 0;
  const objText = resolveObjectiveText(event);

  const objSuffix = objText
    ? channel === 'hype'
      ? `，一举收下${objText}！`
      : channel === 'casual'
        ? `，顺手把${objText}也拿了。`
        : `，并拿下${objText}。`
    : channel === 'hype'
      ? '！'
      : '。';

  const progressSuffix = progress > 0
    ? channel === 'hype'
      ? `推进格数再涨 ${progress} 格！`
      : channel === 'casual'
        ? `这边推进又往前挪了 ${progress} 格。`
        : `推进进度增加 ${progress} 格。`
    : '';

  if (kind === 'FARM') {
    if (channel === 'casual') {
      return {
        headline: '和平发育，各自刷钱',
        body: '这回合两边都没怎么动手，老老实实补刀发育、调整站位，把节奏留给后面的关键点。',
      };
    }
    if (channel === 'hype') {
      return {
        headline: '暗流涌动，双双蓄力',
        body: '双方暂避锋芒，各自稳住发育与视野布控，为接下来的大战积攒每一分战力！',
      };
    }
    return {
      headline: '平稳发育，运营蓄势',
      body: '双方本回合未爆发直接冲突，以资源收集与阵型调整为主。',
    };
  }

  if (kind === 'FIGHT') {
    if (channel === 'casual') {
      return {
        headline: `${wName}打赢了正面碰撞`,
        body: `两边直接撞上了，结果还是${wName}更稳一点，压住了${lName}${objSuffix}${progressSuffix}`,
      };
    }
    if (channel === 'hype') {
      return {
        headline: `${wName}正面碾压拿下交锋！`,
        body: `正面硬碰硬！${wName}强势击退${lName}${objSuffix}${progressSuffix}`,
      };
    }
    return {
      headline: `${wName}赢得正面交锋`,
      body: `双方爆发正面交锋，${wName}击败${lName}取得主动${objSuffix}${progressSuffix}`,
    };
  }

  if (kind === 'COUNTER') {
    if (channel === 'casual') {
      return {
        headline: `${wName}这波防守反击很赚`,
        body: `${aName}本来想先动手的，结果${wName}直接接招反打成功${objSuffix}${progressSuffix}`,
      };
    }
    if (channel === 'hype') {
      return {
        headline: `绝地反打！${wName}化解攻势！`,
        body: `面对${aName}的先手发难，${wName}冷静接战完成反制${objSuffix}${progressSuffix}`,
      };
    }
    return {
      headline: `${wName}完成反制`,
      body: `${aName}发起试探后，${wName}成功反制并掌控本回合结果${objSuffix}${progressSuffix}`,
    };
  }

  if (kind === 'TRADE') {
    if (channel === 'casual') {
      return {
        headline: `${wName}拿核心资源，${lName}止损换点`,
        body: `${wName}如愿拿到推进机会，${lName}也不硬拼，转身去换了点资源止损${objSuffix}${progressSuffix}`,
      };
    }
    if (channel === 'hype') {
      return {
        headline: `果断止损！${wName}与${lName}极速置换！`,
        body: `${wName}强势占下先机，${lName}毫不犹豫选择资源置换稳住局面${objSuffix}${progressSuffix}`,
      };
    }
    return {
      headline: `资源置换，${wName}占优`,
      body: `${wName}取得本回合主导权，${lName}避战并进行资源置换以降低损失${objSuffix}${progressSuffix}`,
    };
  }

  if (kind === 'MISS') {
    if (channel === 'casual') {
      return {
        headline: `${aName}找机会扑了个空`,
        body: `${aName}这边主动找节奏但没抓到关键点，最后只能拿点常规收益${objSuffix}${progressSuffix}`,
      };
    }
    if (channel === 'hype') {
      return {
        headline: `进攻扑空！${aName}错失良机！`,
        body: `${aName}发起进攻却未能命中对手核心防线，仅拿到有限空间${objSuffix}${progressSuffix}`,
      };
    }
    return {
      headline: `${aName}进攻落空`,
      body: `${aName}主动出击但未能形成有效碰撞，仅保留基础优势${objSuffix}${progressSuffix}`,
    };
  }

  if (kind === 'SQUEEZE') {
    if (channel === 'casual') {
      return {
        headline: `${aName}压线逼退，白赚一波`,
        body: `${aName}这回合直接压上去占位置，对手没硬接，节奏就被他们慢慢吞掉了${objSuffix}${progressSuffix}`,
      };
    }
    if (channel === 'hype') {
      return {
        headline: `步步紧逼！${aName}掌控空间！`,
        body: `${aName}强势推进压缩活动空间，逼退对手抢下本回合主动权${objSuffix}${progressSuffix}`,
      };
    }
    return {
      headline: `${aName}施压逼退对手`,
      body: `${aName}通过兵线与阵型压制获取本回合运营优势${objSuffix}${progressSuffix}`,
    };
  }

  if (kind === 'RACE') {
    if (channel === 'casual') {
      return {
        headline: `两边各打各的，${wName}跑赢了`,
        body: `双方同时发动进攻玩起了换线赛跑，算下来还是${wName}这边效率更高${objSuffix}${progressSuffix}`,
      };
    }
    if (channel === 'hype') {
      return {
        headline: `极限赛跑！${wName}快人一步！`,
        body: `双方分头出击展开竞速，${wName}以更快的执行力抢先拿下收益${objSuffix}${progressSuffix}`,
      };
    }
    return {
      headline: `分线竞速，${wName}领先`,
      body: `双方同时在不同区域发起攻势，${wName}在节奏竞速中取得更高收益${objSuffix}${progressSuffix}`,
    };
  }

  // FINAL
  if (channel === 'casual') {
    return {
      headline: `${wName}赢下关键的终局团战`,
      body: `最要命的决战打完了，${wName}笑到最后${objSuffix}${progressSuffix}`,
    };
  }
  if (channel === 'hype') {
    return {
      headline: `终局决战！${wName}锁定胜势！`,
      body: `决定比赛走向的最终对决！${wName}顶住压力击败${lName}${objSuffix}${progressSuffix}`,
    };
  }
  return {
    headline: `${wName}赢下终局决战`,
    body: `在决定胜负的终局回合中，${wName}战胜${lName}${objSuffix}${progressSuffix}`,
  };
}

export function formatTurnCast(
  event,
  snapshot,
  { channel = 'official', teamNames = { BLUE: '蓝方', RED: '红方' } } = {},
) {
  const ch = normalizeChannel(channel);
  const turn = Number(event?.turn) || 0;
  const kind = event?.kind ?? 'FARM';
  const blueGold = event?.sides?.BLUE?.gold ?? snapshot?.teams?.BLUE?.gold ?? 0;
  const redGold = event?.sides?.RED?.gold ?? snapshot?.teams?.RED?.gold ?? 0;
  const goldText = formatGoldDiff(blueGold, redGold, teamNames);
  const timeText = formatMinuteRange(event);

  const { headline, body: coreBody } = buildKindCopy(event, ch, teamNames);
  const spotlightNotes = collectSpotlights(event, teamNames);
  const spotlightText = spotlightNotes.length ? `关键位置：${spotlightNotes.join('；')}。` : '';

  const tags = [KIND_TAGS[kind] ?? kind];
  const objKind = event?.objective?.kind;
  if (objKind) tags.push(OBJECTIVE_LABELS[objKind] ?? objKind);
  if (event?.keyTurn === 'FINAL' || kind === 'FINAL') tags.push('终局回合');

  const body = ch === 'hype'
    ? `[第 ${turn} 回合｜${timeText}] ${coreBody} ${spotlightText}当前局势：${goldText}！`
    : ch === 'casual'
      ? `第 ${turn} 回合（${timeText}）：${coreBody} ${spotlightText}目前${goldText}。`
      : `第 ${turn} 回合（${timeText}）：${coreBody} ${spotlightText}经济差：${goldText}。`;

  return {
    turn,
    channel: ch,
    headline,
    body: body.replace(/\s+/g, ' ').trim(),
    tags,
  };
}

function readLineupNames(board, snapshot, side) {
  const snapPlayers = snapshot?.teams?.[side]?.players;
  if (Array.isArray(snapPlayers) && snapPlayers.length > 0) {
    return snapPlayers.map(p => ({
      role: formatRole(p.role),
      champName: String(p.champName ?? p.champId ?? '未知英雄'),
      ign: p.ign ? String(p.ign) : '',
    }));
  }
  const slots = board?.slots?.[side];
  if (!Array.isArray(slots)) return [];
  return slots.map(s => {
    const champ = board?.stagePool?.byId?.[s?.lockedChampId];
    return {
      role: formatRole(s?.assignedRole),
      champName: String(champ?.name_cn ?? s?.lockedChampId ?? '未知英雄'),
      ign: s?.ign ? String(s.ign) : '',
    };
  });
}

export function buildOpeningBrief(
  board,
  snapshot,
  { channel = 'official', teamNames = { BLUE: '蓝方', RED: '红方' } } = {},
) {
  const ch = normalizeChannel(channel);
  const blueName = teamLabel(teamNames, 'BLUE');
  const redName = teamLabel(teamNames, 'RED');
  const blueLineup = readLineupNames(board, snapshot, 'BLUE');
  const redLineup = readLineupNames(board, snapshot, 'RED');

  const blueDesc = blueLineup.map(p => `${p.role} ${p.champName}`).join(' / ') || '阵容待定';
  const redDesc = redLineup.map(p => `${p.role} ${p.champName}`).join(' / ') || '阵容待定';
  const patchText = snapshot?.patch ? `版本 ${snapshot.patch}` : 'S6 赛场';

  const headline = ch === 'hype'
    ? `${blueName} 对阵 ${redName}！大战一触即发！`
    : ch === 'casual'
      ? `${blueName} 打 ${redName}，两边阵容看点来了`
      : `${blueName} vs ${redName} 开局局势简报`;

  const body = ch === 'hype'
    ? `欢迎来到 ${patchText} 比赛现场！${blueName}与${redName}已完成全部 BP 与分路确认，五路对位正式锁定。`
    : ch === 'casual'
      ? `${patchText} 这把两边阵容已经锁死了，咱们先快速过一遍五路对位，看看谁前中期更好发力。`
      : `${patchText} 对阵双方已完成 BP 与分路确认。以下为本局真实分路与锁定英雄信息。`;

  const bullets = [
    `${blueName}：${blueDesc}`,
    `${redName}：${redDesc}`,
  ];

  return { headline, body, bullets };
}

export function buildHandoffPrompt({
  mode = 'B',
  channel = 'official',
  teamNames = { BLUE: '蓝方', RED: '红方' },
  board = null,
  timeline = [],
  result = null,
  fromTurn = 1,
  toTurn = timeline.length,
} = {}) {
  const ch = normalizeChannel(channel);
  const chLabel = NARRATOR_CHANNELS.find(c => c.id === ch)?.label ?? '官方运营';
  const blueName = teamLabel(teamNames, 'BLUE');
  const redName = teamLabel(teamNames, 'RED');

  const totalTurns = Array.isArray(timeline) ? timeline.length : 0;
  const startTurn = mode === 'A' ? 1 : Math.max(1, Number(fromTurn) || 1);
  const endTurn = mode === 'A' ? totalTurns : Math.min(totalTurns, Math.max(startTurn, Number(toTurn) || totalTurns));
  const slice = Array.isArray(timeline) ? timeline.filter(e => e.turn >= startTurn && e.turn <= endTurn) : [];

  const isFinalSegment = Boolean(result?.winningSide) && (mode === 'A' || endTurn >= totalTurns);
  const firstEvent = slice[0] ?? null;
  const lastEvent = slice[slice.length - 1] ?? null;
  const timeRange = firstEvent && lastEvent ? `${firstEvent.start ?? 0}-${lastEvent.end ?? 0} 分钟` : '暂无回合数据';

  const lines = slice.map(e => {
    const cast = formatTurnCast(e, null, { channel: ch, teamNames });
    return `- ${cast.body}`;
  });

  const lastBlueGold = lastEvent?.sides?.BLUE?.gold ?? result?.teams?.BLUE?.gold ?? 0;
  const lastRedGold = lastEvent?.sides?.RED?.gold ?? result?.teams?.RED?.gold ?? 0;
  const goldSummary = formatGoldDiff(lastBlueGold, lastRedGold, teamNames);

  const blueProgress = result?.teams?.BLUE?.progress ?? null;
  const redProgress = result?.teams?.RED?.progress ?? null;
  const progressSummary = blueProgress != null && redProgress != null
    ? `${blueName} ${blueProgress} 格 / ${redName} ${redProgress} 格`
    : '请以已发生回合的推进增量为准';

  const opening = buildOpeningBrief(board, result, { channel: ch, teamNames });

  const constraints = [
    '仅依据下方已确认的事实与经济/推进差进行叙事，禁止编造具体击杀数或未发生的事件。',
    isFinalSegment
      ? `本段为终局段，允许描写基地被毁，胜方为${teamLabel(teamNames, result.winningSide)}${result?.gameSummary?.mvp ? `，本局 MVP 为 ${result.gameSummary.mvp.ign || result.gameSummary.mvp.champName}（${result.gameSummary.mvp.champName}）` : ''}。`
      : '本段尚未终局，严禁提前宣告胜方、基地被毁或 MVP。',
  ];

  return [
    `【酒馆正文交接事实包｜模式 ${mode === 'A' ? 'A（整局正文）' : 'B（分段正文）'}｜风格：${chLabel}】`,
    `对阵双方：${blueName}（蓝方） vs ${redName}（红方）`,
    `回合范围：第 ${startTurn}-${endTurn} 回合（时间范围：${timeRange}）`,
    `阵容信息：${opening.bullets.join(' | ')}`,
    `末回合经济差：${goldSummary}`,
    `推进进度：${progressSummary}`,
    '',
    '【已确认事件摘要】',
    ...(lines.length ? lines : ['- 暂无已确认事件']),
    '',
    '【写作约束】',
    ...constraints.map((c, idx) => `${idx + 1}. ${c}`),
  ].join('\n');
}
