/**
 * S6–S9（2016–2019）LPL 逐年史实解说库 & 世界赛/MSI 外区外号解说库
 * 严格按历史出道/离场日期防穿越；外区解说以中文电竞圈熟知的外号为主称呼。
 */

export const CASTERS = [
  // ==================== LPL S6 (2016) 起活跃 ====================
  {
    id: 'wawa',
    name: '娃娃',
    nickname: '海尔兄弟·娃娃',
    displayName: '娃娃（闫紫境）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: '海尔兄弟金牌控场，擅长烘托大赛史诗氛围、抛出情绪金句与关键团战定调。',
    draftLens: '先从双方牌面气质与气势压迫感切入，点出哪边阵容更好打团、更有“大场面一波定胜负”的画面感。',
    catchphrases: ['这把阵容一拿出来，味道就对了！', '就看谁先按耐不住动手，团战见真章！'],
    innovationReaction: '大呼过瘾、立刻把悬念拉满：“哎哟！这手技能/符文可太有想法了，教练组绝对是有备而来！”',
  },
  {
    id: 'miller',
    name: '米勒',
    nickname: '海尔兄弟·米勒',
    displayName: '米勒（钱晨）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: '热血激昂的 LPL 核心团战分析师，擅长从进攻血性、开团链条与团战阵型发力点拆解双方优劣。',
    draftLens: '聚焦双方的先手开团手段、前排坦度容错与中后期关键龙团的发力时间窗，直指胜负手。',
    catchphrases: ['这个阵容正面接团太扎实了，就看谁先撕开缺口！', '双方都是奔着打架去的，前二十分钟绝不会平淡！'],
    innovationReaction: '语调骤然拔高、敏锐拆解意图：“注意看这个细节！改带这套配装就是要把对线压制/团战容错拉到极致！”',
  },
  {
    id: 'changmao',
    name: '长毛',
    nickname: '长毛老师',
    displayName: '长毛（李伯彦）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: '老牌沉稳大局观分析师，语速稳健逻辑缜密，擅长兵线运营、视野布控与 BP 因果链条复盘。',
    draftLens: '从边线兵线权、推塔转线节奏与 BP 每一手拆招的因果逻辑切入，梳理两队真正的赢游戏路径。',
    catchphrases: ['我们把逻辑理一理，这套阵容真正要赢比赛的时间点在中期转线。', '不要只看对线强弱，谁能把兵线先推进去、先占住河道视野才是关键。'],
    innovationReaction: '先冷静确认再点破深层算计：“噢，这个调整非常有意思，等于是主动牺牲一部分常规收益，去换取前中期关键节点的节奏。”',
  },
  {
    id: 'remember',
    name: '记得',
    nickname: '二哥·记得',
    displayName: '记得（王继德）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-14',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: '极速团战控场兼台系细腻对线解读，节奏串联丝滑、擅长在细节里埋伏笔并瞬间点燃情绪。',
    draftLens: '结合对线期换血细节与中野联动节拍，迅速点出双方前十分钟的碰撞焦点与摇摆位伏笔。',
    catchphrases: ['等一下，这手选完之后双方前期的碰撞点就已经写死在中野了！', '你可以看到这手 BP 留了一手非常漂亮的摇摆空间。'],
    innovationReaction: '语速瞬间加快、带点惊呼与调侃：“哇塞，连符文/技能都做科研了！这波是准备在三级还是六级直接把对面算死啊！”',
  },
  {
    id: 'zeyuan',
    name: '管泽元',
    nickname: '大校·管泽元',
    displayName: '管泽元（大校）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: '犀利果决的机关枪团战播报，自带“管理学毒奶”气质，对 LCK 运营与国际赛版本理解极深。',
    draftLens: '敢下鲜明判断，从阵容扎实度、后期兜底能力与对手强项针对程度给出犀利评价（隐含毒奶张力）。',
    catchphrases: ['有一说一，这套阵容在我看来已经非常舒服了，甚至可以说八二开！', '只要前期不犯大错，这套体系往后拖是完全不怕接团的。'],
    innovationReaction: '瞬间眯眼发出“管理学”式锐评：“哎等一下，这手科研有点东西啊，他这明摆着是要在对线期就给你上强度！”',
  },
  {
    id: 'suxiaoyan',
    name: '苏小妍',
    nickname: '妍公子·苏小妍',
    displayName: '苏小妍（刘真威）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S6', 'S7', 'S8'],
    activeFrom: '2016-01-01',
    activeTo: '2018-02-05',
    role: 'color_analyst',
    styleSummary: '功课详实、温婉严谨的女分析师，擅长英雄数值机制与对线期细节分析。',
    draftLens: '立足英雄当期版本数值、技能冷却与双人路/中路对线细节，客观剖析双方对位优劣与团战分工。',
    catchphrases: ['其实从对线数值和手长来看，这一路前六级会非常考验选手的补刀基本功。', '这套阵容的优点在于控制衔接很稳定，但前期需要把野区防守做好。'],
    innovationReaction: '细心翻看面板后温和点出关键：“大家可以看到这边在召唤师技能/天赋上做了很针对性的调整，主要还是为了缓解对线压力或抢关键时间点。”',
  },
  {
    id: 'zhihuan',
    name: '致幻',
    nickname: '致幻',
    displayName: '致幻（陈瑞）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S6', 'S7', 'S8'],
    activeFrom: '2016-01-01',
    activeTo: '2018-12-31',
    role: 'color_analyst',
    styleSummary: '硬核学院派分析师，说话直白犀利，极擅拆解 BP 陷阱、野区刷野节奏与双边线权博弈。',
    draftLens: '直接扒开双方 BP 的得失与漏洞，从打野第一轮刷野路线与三路线权联动预演前十五分钟剧本。',
    catchphrases: ['这手选人非常聪明，直接把对面原本想打的野区节奏给堵死了。', '如果前十五分钟打不出经济差，这套阵容中后期的容错会非常低。'],
    innovationReaction: '眼睛一亮、直接给出硬核拆解：“这波绝对不是乱点的，这种配装就是算准了对面的斩杀线/控制链，准备在对位上做文章。”',
  },
  {
    id: 'haokai',
    name: '昊凯',
    nickname: '氧气瓶·昊凯',
    displayName: '昊凯（氧气瓶）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S6', 'S7'],
    activeFrom: '2016-01-01',
    activeTo: '2017-12-31',
    role: 'play_by_play',
    styleSummary: '极限语速“氧气瓶”式激情控场，热爱高烈度对抗与爆发团战。',
    draftLens: '抓住双方最具爆发力与观赏性的核心英雄，渲染即将到来的高密度团战与极限操作期待。',
    catchphrases: ['两边这阵容选得太凶了，等会儿打起团来怕是连喘气的工夫都没有！', '全是能秀操作的英雄，这把绝对精彩！'],
    innovationReaction: '一口气连珠炮惊呼：“天哪你看这手技能/天赋！他这是要一级就跟对面拼命的架势啊！”',
  },
  {
    id: 'zhoushuyi',
    name: '周淑怡',
    nickname: '周姐·周淑怡',
    displayName: '周淑怡',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: '活泼直爽的气氛控场解说，擅长接梗互动、代表观众视角抛出直观疑问并带动现场情绪。',
    draftLens: '从观众最关心的明星选手招牌英雄与阵容直观观感切入，抛球给搭档做深度战术延展。',
    catchphrases: ['哇，这把两边都拿到很招牌的英雄了，现场观众已经嗨起来了！', '那老师，这套阵容打到后面到底哪边更稳一点呀？'],
    innovationReaction: '惊讶追问搭档：“诶？他怎么带了这个技能/符文呀？这波是不是藏了什么大招啊？”',
  },
  {
    id: 'xiaoxiao_xika',
    name: '笑笑/西卡',
    nickname: '德云色·笑笑/西卡',
    displayName: '德云色（笑笑/西卡）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S6', 'S7'],
    activeFrom: '2016-01-01',
    activeTo: '2017-12-31',
    role: 'guest_pro',
    styleSummary: '老职业选手视角+造梗能力拉满的经典搭档，嗅觉极其敏锐，最爱抓版本奇招、偷鸡套路与教练小心思。',
    draftLens: '用老油条职业眼光一眼看穿哪边在“憋大招/偷鸡”，吐槽头铁选人并直指关键对位的生死线。',
    catchphrases: ['这手选出来我就懂了，对面教练这波在大气层，但能不能打出来另说！', '兄弟，这把下路/中野要是不做事，后面真要被折磨死。'],
    innovationReaction: '瞬间拍案叫绝、满嘴黑话造梗：“卧槽！科研来了！这手配装绝对是训练赛偷偷练过的黑科技，对面肯定没想到！”',
  },

  // ==================== LPL S7 (2017) 新增活跃 ====================
  {
    id: 'wangduoduo',
    name: '王多多',
    nickname: '电竞诗人·王多多',
    displayName: '王多多（王乾元）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S7', 'S8', 'S9'],
    activeFrom: '2017-06-08',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: 'S7 夏季赛登台的“电竞诗人”，擅长引经据典、成语典故与宏大叙事渲染，把一场 BP 升华为兵法博弈。',
    draftLens: '以宏观战局气韵与兵法博弈为纲，凝练双方阵容“以快打慢”或“后发制人”的胜负基调。',
    catchphrases: ['两军对垒，奇正相生，这套阵容已经把双方教练的雄心展露无遗！', '山雨欲来风满楼，且看哪一方能先声夺人、执掌乾坤！'],
    innovationReaction: '文采飞扬地赞叹其奇谋：“妙哉！出其不意，攻其不备！这手非常规配装颇有奇兵突袭之妙！”',
  },
  {
    id: 'rita',
    name: 'Rita',
    nickname: 'Rita',
    displayName: 'Rita（冯雨）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S7', 'S8', 'S9'],
    activeFrom: '2017-01-19',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: 'S7 起登台的稳健控场解说，节奏清晰、衔接流畅，善于把握双方核心 C 位与团战关键技能联动。',
    draftLens: '围绕双方双 C 的输出环境、辅助保护与开团反手衔接，清晰梳理两队阵容的优缺点。',
    catchphrases: ['两边阵容都很有针对性，就看关键团战谁能先保护好自家核心输出。', '这手选人把阵容最后一块拼图补得很完整。'],
    innovationReaction: '迅速提醒观众注意面板细节：“大家注意一下这边非常规的技能/符文选择，看来是对线期就打算打出不一样的节奏。”',
  },
  {
    id: 'shiyi',
    name: '十一',
    nickname: '十一',
    displayName: '十一（田野）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S7', 'S8', 'S9'],
    activeFrom: '2017-01-19',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: 'S7 起活跃的细致控场解说，尤其关注下路双人组对线生态、兵线细节与节奏过渡。',
    draftLens: '重点剖析下路双人组抢二与线权归属，并由此延伸到小龙控制与中期抱团推进。',
    catchphrases: ['这把下路前三级抢二非常关键，谁拿到线权谁就能先把视野铺进河道。', '双方在关键位置都拿到了比较顺手的英雄，就看执行力了。'],
    innovationReaction: '敏锐捕捉到对线算计：“噢！换了这个技能/符文，明显是冲着对线换血和防 Gank 去的，非常细致。”',
  },
  {
    id: 'yutong',
    name: '雨童',
    nickname: '雨童',
    displayName: '雨童（冯爔）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S7', 'S8', 'S9'],
    activeFrom: '2017-06-08',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: 'S7 夏季赛起登台的冷静控场解说，逻辑条理清晰，擅长版本数据整理与胜负条件归纳。',
    draftLens: '以清晰的数据化框架概括双方阵容的发力曲线、摇摆位价值与资源置换优先级。',
    catchphrases: ['从版本大环境来看，这套阵容的容错率和推进节奏都在线。', '我们可以重点关注前两条小龙和峡谷先锋的归属，那会是整局的分水岭。'],
    innovationReaction: '冷静记录并点出版本罕见度：“这个配装在当期职业赛场出场率极低，属于专门为这组对位定制的科研方案。”',
  },

  // ==================== LPL S8 (2018) 新增活跃 ====================
  {
    id: 'cat',
    name: 'Cat',
    nickname: '猫皇·Cat',
    displayName: 'Cat（猫皇/吴尧）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S8', 'S9'],
    activeFrom: '2018-07-01',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: 'S8 夏季赛转型解说的前职业辅助，“毒舌阴阳怪气”与顶级职业嗅觉并存，专抓 BP 漏洞、下路对线细节与符文科研。',
    draftLens: '毫不客气地点破 BP 里哪一手太“贪”或太“头铁”，精准指出下路线权、野辅联动与团战谁最难受。',
    catchphrases: ['不是，这套阵容前排扛得住吗？感觉稍微劣势一点就要被融化了呀。', '这手选得挺舒服的，但我有点担心对面前期直接把你下路/野区冲烂。'],
    innovationReaction: '标志性挑眉吐槽+懂行拆解：“哟呵，还搞起科研来了？有一说一，他这套符文/技能带得确实有点东西，不是瞎点的——但这把要是打不出效果可就要背大锅了！”',
  },
  {
    id: 'fireloli',
    name: '爱萝莉',
    nickname: '赵志铭·爱萝莉',
    displayName: '爱萝莉（赵志铭）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S8', 'S9'],
    activeFrom: '2018-06-11',
    activeTo: '2019-12-31',
    role: 'guest_pro',
    styleSummary: 'S8 夏季赛起常驻的前 EDG 打野特邀嘉宾，擅长从打野第一视角拆解刷野路线、河道蟹节奏与惩戒博弈。',
    draftLens: '第一时间代入双方打野视角，推演一级开野路线、河道蟹归属与三路哪一路最容易被 Gank 突破。',
    catchphrases: ['我站在打野视角看，这把前期肯定要围着上半区/下半区打，河蟹团谁赢谁舒服。', '这两个打野撞在一起，三四级那波遭遇战非常关键。'],
    innovationReaction: '从职业训练赛经验切入：“这个配装我打 Rank 和训练赛见人试过，前期节奏会比常规带法快一拍，对面打野得小心了。”',
  },

  // ==================== LPL S9 (2019) 新增活跃 ====================
  {
    id: 'tongxi',
    name: '瞳夕',
    nickname: '瞳夕',
    displayName: '瞳夕（孟雯）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S9'],
    activeFrom: '2019-01-14',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: 'S9 崛起的新生代硬核女分析师，冷静细腻、逻辑极强，擅长 BP 体系拆解、技能交互与团战细节预判。',
    draftLens: '清晰拆解双方阵容的摇摆博弈、前中期小规模团战强度以及后期双 C 的输出空间与进场条件。',
    catchphrases: ['其实这手 BP 非常细腻，不仅保住了线上主动权，还把中后期的开团手段补齐了。', '这套阵容最关键的是技能衔接，谁先交出保命技能谁就会陷入被动。'],
    innovationReaction: '冷静而精准地剖析收益：“可以看到选手在这里做了非常细腻的符文/技能微调，就是为了针对当下的对线换血和中期发力点。”',
  },
  {
    id: 'gugu',
    name: '鼓鼓',
    nickname: '鼓鼓',
    displayName: '鼓鼓',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S9'],
    activeFrom: '2019-01-14',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: 'S9 新锐控场解说，节奏明快、富有朝气，擅长快速串起 BP 关键转折与观众情绪。',
    draftLens: '紧扣双方明星选手的招牌选人与关键 Ban 位针对，快速引出核心对位看点。',
    catchphrases: ['最后这一手摇摆落位揭晓，两边的阵容都太有看点了！', '双方都已经亮出底牌，让我们看看谁能先掌握主动权。'],
    innovationReaction: '敏锐提醒并抛给分析师：“哇，这边带了一套非常少见的配装！这波是不是准备在对线期搞点事情？”',
  },
  {
    id: '957',
    name: '957',
    nickname: '腿哥·957',
    displayName: '957（腿哥/柯昌宇）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S9'],
    activeFrom: '2019-06-01',
    activeTo: '2019-12-31',
    role: 'guest_pro',
    styleSummary: 'S9 夏季起登台的前 WE 上单特邀嘉宾，朴实沉稳、极度专业，擅长上路兵线处理、传送支援与边线单带拉扯。',
    draftLens: '着重分析上路对线长短手优劣、边线单带牵制权与正面团战绕后 TP 进场角度。',
    catchphrases: ['上路这组对位其实前几级很讲究兵线回推，谁被控线谁就很难受。', '打到中期边线单带的话，这边还是更有主动权一点。'],
    innovationReaction: '以老上单的实用主义视角点头认可：“他带这套技能/符文我太懂了，就是专门为了对线期抢线权或者防被越塔，很老道。”',
  },
  {
    id: 'zitai',
    name: '姿态',
    nickname: '京城贵妇·姿态',
    displayName: '姿态（京城贵妇/刘志豪）',
    intlAlias: '',
    region: 'LPL',
    seasons: ['S9'],
    activeFrom: '2019-01-14',
    activeTo: '2019-12-31',
    role: 'guest_pro',
    styleSummary: 'S9 退役转型的特邀嘉宾，节目效果拉满，对线换血嗅觉极其敏锐，最爱点评骚套路科研与极限操作英雄。',
    draftLens: '一眼锁定中上对线谁能把谁“折磨到怀疑人生”，犀利点评骚套路摇摆与团战拉扯上限。',
    catchphrases: ['哎哟这个对位看着就难受，前期稍微走位失误一下血量直接没一半！', '这阵容选得太有说法了，属于是只要操作起来对面完全看不懂的那种。'],
    innovationReaction: '兴奋拍手、满眼欣赏地惊叹：“卧槽，真敢带啊！这套科研配装太骚了，明显是冲着把对面心态打崩去的！”',
  },

  // ==================== 世界赛 / MSI 国际大赛外区解说（以外号为主称呼！） ====================
  {
    id: 'captainflowers',
    name: '咆哮哥',
    nickname: '咆哮哥 / 哮天犬',
    displayName: '咆哮哥（CaptainFlowers · 英文主舞台）',
    intlAlias: 'CaptainFlowers',
    region: 'LCS',
    seasons: ['S7', 'S8', 'S9'],
    activeFrom: '2017-01-20',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: '英文流第一极速嘴炮控场，嗓门炸裂充满感染力，极度热爱高节奏打架、爆发团战与绝境操作。',
    draftLens: '盯着双方最血腥的开团与爆发点，盛赞那些敢打敢拼、毫不保守的进攻型阵容。',
    catchphrases: ['这根本不是什么和平发育局，两边选出来就是要从第一分钟打到基地爆炸！', '系好安全带吧，这组中上野碰撞绝对会燃爆全场！'],
    innovationReaction: '激动得几乎要从椅子上跳起来：“哦我的天！看看这个疯狂的符文/技能选择！他根本不打算按教科书出牌！”',
  },
  {
    id: 'quickshot',
    name: '光头哥',
    nickname: '光头哥 / 毒奶光头',
    displayName: '光头哥（Quickshot · 欧洲主舞台）',
    intlAlias: 'Quickshot',
    region: 'LEC',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: '欧洲英文流招牌控场，极擅调动主舞台悬念与叙事冲突，最爱吹捧欧洲式整活、摇摆位与快节奏体系。',
    draftLens: '从赛区风格碰撞与教练心理博弈切入，渲染“创意体系 vs 传统秩序”的舞台张力。',
    catchphrases: ['欢迎来到世界赛主舞台！这手 BP 已经把两支战队的风格反差拉到极致！', '这可不是保守派的剧本，教练席明显想要打出震撼全场的奇招！'],
    innovationReaction: '满脸兴奋地高声播报：“快看载入前的配装细节！这就是国际大赛最迷人的地方——大胆的科研永远能引爆欢呼！”',
  },
  {
    id: 'deficio',
    name: '欧洲老军师',
    nickname: '欧洲老军师 / 大胡子',
    displayName: '欧洲老军师（Deficio · 欧洲分析台）',
    intlAlias: 'Deficio',
    region: 'LEC',
    seasons: ['S6', 'S7', 'S8'],
    activeFrom: '2016-01-01',
    activeTo: '2018-11-30',
    role: 'color_analyst',
    styleSummary: '欧洲战术大脑，剖析 BP 博弈、视野换资源与边线运营炉火纯青。',
    draftLens: '以教练级视野拆解双方 Ban/Pick 优先级、三路线权与大龙/防御塔资源置换脚本。',
    catchphrases: ['如果你仔细看第二轮禁选，这一边其实早就算好了对手必须被迫交出的应对。', '这套阵容的赢法非常清晰：控住前两条资源，逼迫对手在视野劣势下接团。'],
    innovationReaction: '摸着胡子高度赞赏：“非常聪明的战术微调！这个改动直接改变了该路前十分钟的博弈天平。”',
  },
  {
    id: 'papasmithy',
    name: '老爹',
    nickname: '老爹 / 爸爸史密斯',
    displayName: '老爹（PapaSmithy · LCK英文流/分析台）',
    intlAlias: 'PapaSmithy',
    region: 'LCK',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: 'LCK 英文流与世界赛常驻定海神针，温厚博学，擅长细腻拆解兵线运营、装备/团战发育曲线与每一手符文细节。',
    draftLens: '对比双方在 15 分钟、25 分钟与 35 分钟三个节点的战力曲线，娓娓道来各自的胜负条件。',
    catchphrases: ['让我们把目光放长远一点：这边的阵容在前十五分钟必须拿到主动权，否则时间会站在另一边。', '两队的教练都在阵容里埋下了很扎实的团战兜底方案。'],
    innovationReaction: '露出标志性的欣慰微笑并深入拆解：“我很欣赏这种经过深思熟虑的配装选择，它精准匹配了这组对位的核心痛点。”',
  },
  {
    id: 'ls',
    name: '鬼书警察',
    nickname: '鬼书警察 / 暴论哥',
    displayName: '鬼书警察（LS · 国际分析台）',
    intlAlias: 'LS',
    region: 'LCK',
    seasons: ['S8', 'S9'],
    activeFrom: '2018-01-01',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: '国际分析台数学最优解信徒，语出惊人、暴躁锐评，痴迷后期成长曲线、符文科研与反“头铁 BP”。',
    draftLens: '拿“数值最优解与后期团战天花板”当尺子，犀利抨击无谓的前期赌博或缺乏开团/护盾协同的公式化 BP。',
    catchphrases: ['从纯粹的胜负模型来说，只要这一边不自己送崩，拖到三件套对面根本没有还手之力！', '我真的搞不懂为什么职业队总爱在某些手位上头铁，但好在另一边抓住了惩罚窗口。'],
    innovationReaction: '瞬间精神百倍、狂敲桌子锐评：“终于有人动脑子思考最优解了！这套符文/技能科研的价值被绝大多数战队严重低估！”',
  },
  {
    id: 'kobe',
    name: '北美老哥',
    nickname: '北美老哥 / 科比',
    displayName: '北美老哥（Kobe · 北美英文流）',
    intlAlias: 'Kobe',
    region: 'LCS',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: '前职业打野出身的北美激情分析师，真情流露、感染力极强，偏爱强开团阵容与野区正面碰撞。',
    draftLens: '盯着双方打野的节奏对抗与大招团战 Combo，毫不掩饰对强开团与高光操作的喜爱。',
    catchphrases: ['我太爱这种敢选强开团的阵容了，只要打野先手找得好，团战瞬间就能爆炸！', '这把野区绝对不会和平发育，两边打野肯定要在河道碰出火花！'],
    innovationReaction: '大笑喝彩：“哈哈，太棒了！我就喜欢看到选手在世界舞台上掏出这种出人意料的技能/符文！”',
  },
  {
    id: 'phreak',
    name: '吨伤害',
    nickname: '吨伤害 / 拳头亲儿子',
    displayName: '吨伤害（Phreak · 北美英文流）',
    intlAlias: 'Phreak',
    region: 'LCS',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: '资深拳头元老解说，痴迷精确伤害计算、ADC 装备曲线与冷笑话双关。',
    draftLens: '从双 C 伤害结构（物理/法术配比与持续输出能力）切入，点出哪边团战能打出“成吨伤害”。',
    catchphrases: ['看看这个双 C 的输出结构，只要前排撑住三秒，就能倾泻出成吨的伤害！', '这手选人让整套阵容的伤害曲线变得非常平滑。'],
    innovationReaction: '立刻掏出计算器般的口吻分析：“从数值收益来看，这个技能/符文改动在关键等级能多换出决定性的伤害或生存空间。”',
  },
  {
    id: 'jatt',
    name: '数据官',
    nickname: '数据官 / 平衡组老哥',
    displayName: '数据官（Jatt · 北美分析台）',
    intlAlias: 'Jatt',
    region: 'LCS',
    seasons: ['S6', 'S7', 'S8'],
    activeFrom: '2016-01-01',
    activeTo: '2018-12-31',
    role: 'color_analyst',
    styleSummary: '北美数据派分析师，擅长拆解版本梯度、胜率样本与发力时间点。',
    draftLens: '基于当期版本梯度强度与各位置对线样本，客观衡量双方 BP 的整体执行难度与容错。',
    catchphrases: ['在当前这个补丁下，这套体系的执行门槛更低，容错率明显占优。', '只要能把前十五分钟的经济曲线稳住，这套阵容的团战胜率会非常可观。'],
    innovationReaction: '严谨剖析其战略权衡：“这个非标准配置在常规样本中很少见，但在今天这组特定对位里逻辑非常自洽。”',
  },
  {
    id: 'vedius',
    name: '欧洲戏精',
    nickname: '欧洲戏精 / 小丑哥',
    displayName: '欧洲戏精（Vedius · 欧洲分析台）',
    intlAlias: 'Vedius',
    region: 'LEC',
    seasons: ['S7', 'S8', 'S9'],
    activeFrom: '2017-01-19',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: 'S7 起活跃的欧洲鬼才分析师，表现力极强，痴迷欧洲黑科技、多路摇摆位与非常规科研符文。',
    draftLens: '重点挖掘双方 BP 中的摇摆欺骗、黑科技联动与打破常规的打法创意。',
    catchphrases: ['如果你以为这套阵容只会按部就班对线，那你就大错特错了——这里的摇摆潜力太吓人了！', '这就是我爱看国际赛的原因：两边都在疯狂测试版本的边界！'],
    innovationReaction: '两眼放光、戏精附体般高呼：“快把镜头切过去！这才是真正的黑科技科研，教练组绝对在秘密实验室熬了整宿！”',
  },
  {
    id: 'drakos',
    name: '龙哥',
    nickname: '龙哥 / 说唱哥',
    displayName: '龙哥（Drakos · 欧洲主舞台）',
    intlAlias: 'Drakos',
    region: 'LEC',
    seasons: ['S7', 'S8', 'S9'],
    activeFrom: '2017-01-19',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: 'S7 起活跃的欧洲主舞台控场与造梗大师，节奏明快、幽默风趣。',
    draftLens: '抓紧双方最具戏剧性的对位看点与选手恩怨，串联搭档的深度分析。',
    catchphrases: ['两边的火药味从 BP 界面就已经溢出来了，这局注定不会让人失望！', '这手摇摆直接把解说席和对手教练一起晃了个措手不及！'],
    innovationReaction: '笑着调侃并烘托气氛：“看来这名选手今天决定不按常理出牌，这套配装写满了‘我想整点大活’！”',
  },
  {
    id: 'froskurinn',
    name: '猫猫姐',
    nickname: '猫猫姐',
    displayName: '猫猫姐（Froskurinn · 英文分析台）',
    intlAlias: 'Froskurinn',
    region: 'LEC',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: '资深英文分析台解说，极其熟悉 LPL 的血性打架基因与前中期团战节拍。',
    draftLens: '从前中期野辅联动、小规模接团频率与进攻主动权切入，精准解读 LPL 式强压节奏。',
    catchphrases: ['千万别小看这种高进攻性阵容，一旦给他们抓住一波河道团，雪球会在五分钟内彻底滚大！', '这套选人充满了果断的进攻意图，他们根本不想把比赛拖进慢节奏运营。'],
    innovationReaction: '果断给出高度评价：“非常有侵略性的配装调整！这就是冲着前期抢节奏、直接打穿对线去的。”',
  },
  {
    id: 'raz',
    name: '光头分析师',
    nickname: '光头分析师（Raz）',
    displayName: '光头分析师（Raz · 英文分析台）',
    intlAlias: 'Raz',
    region: 'LCS',
    seasons: ['S7', 'S8', 'S9'],
    activeFrom: '2017-01-19',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: 'S7 起活跃于 LPL 英文流与世界赛分析台，深谙激进战队心理与野辅节奏博弈。',
    draftLens: '直指双方教练的心理博弈与前中期越塔、控资源节奏，点出哪支战队拿到了最舒服的打架阵型。',
    catchphrases: ['这套阵容简直是为喜欢打乱战的队伍量身定做的，节奏一旦提起来对手很难喘息。', 'BP 阶段就已经埋好了伏笔，接下来就看前十分钟哪边先手发难。'],
    innovationReaction: '会心一笑：“很有想法的赛前准备！这套配装明显是研究过对手习惯后专门掏出来的针对手。”',
  },
  {
    id: 'monte_doa',
    name: '蒙特 & 刀哥',
    nickname: '蒙特 & 刀哥',
    displayName: '蒙特 & 刀哥（MonteCristo & DoA · 英文流）',
    intlAlias: 'MonteCristo & DoA',
    region: 'LCK',
    seasons: ['S6'],
    activeFrom: '2016-01-01',
    activeTo: '2016-12-31',
    role: 'color_analyst',
    styleSummary: '传奇英文流搭档，蒙特专注韩式转线运营布道，刀哥幽默接梗。',
    draftLens: '以高傲而犀利的“转线运营（Rotations）”视角审视双方阵容的推塔速度、视野控制与后期纪律性。',
    catchphrases: ['记住我的话，这套阵容真正厉害的地方在于十五分钟后的转线运营和兵线拉扯！', '如果另一边不能靠纯粹的对线操作打破平衡，就会被这套运营体系慢慢窒息。'],
    innovationReaction: '蒙特推了推眼镜、刀哥顺势接梗：“噢，这套非传统配装很有趣——如果能打出奇效就是天才构想，打不出来可就成了喜剧素材了。”',
  },

  // ==================== LCK 韩文流 ====================
  {
    id: 'jun',
    name: '韩国咆哮帝',
    nickname: '韩国咆哮帝（全镛埈）',
    displayName: '韩国咆哮帝（全镛埈 · LCK韩文流）',
    intlAlias: '전용준 (Caster Jun)',
    region: 'LCK',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'play_by_play',
    styleSummary: 'LCK 韩文流灵魂主控，开场拉长音咆哮响彻场馆，团战声嘶力竭极富感染力。',
    draftLens: '高亢渲染巅峰对决的史诗火药味，重点突出双方王牌选手的招牌英雄正面碰撞。',
    catchphrases: ['来了！！双方最终阵容全部落定——这场巅峰对决马上就要引爆峡谷！！', '两支战队都亮出了最锋利的武器，谁能笑到最后？！'],
    innovationReaction: '拉长音惊呼震撼全场：“哦哦哦——！！快看这个召唤师技能与符文选择！竟然藏了这样一手杀招！！”',
  },
  {
    id: 'cloudtemplar',
    name: '云神 / CT',
    nickname: '云神 / CT（CloudTemplar）',
    displayName: '云神/CT（CloudTemplar · LCK韩文流）',
    intlAlias: 'CloudTemplar',
    region: 'LCK',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: '前 CJ 传奇打野、LCK 韩文流第一战术大师，野区动线、BP 优劣与团战阵型一针见血且妙语连珠。',
    draftLens: '直击双方野区开野动线、前排承伤结构与团战谁先手、谁反打的阵型死穴。',
    catchphrases: ['哎呀，这手选出来之后，对面打野前十分钟的刷野路线会被压得很死啊。', '表面上看两边五五开，但真到了大龙团，这套阵容的开团主动权优势太大了。'],
    innovationReaction: '立刻发出“啊哈”式的专业惊叹：“哦！这个技能/符文带得非常刁钻，明显是把前六级的对拼细节全部算进去了！”',
  },
  {
    id: 'kimdongjun',
    name: '金老哥',
    nickname: '金老哥（金东俊）',
    displayName: '金老哥（金东俊 · LCK韩文流）',
    intlAlias: '김동준 (Kim Dong-jun)',
    region: 'LCK',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: 'LCK 韩文流资深沉稳分析师，语气温和却洞察极深，擅长对线细节与宏观运营节奏剖析。',
    draftLens: '从三路对线期稳健度、发育曲线与资源团视野准备切入，给出严谨的局势推演。',
    catchphrases: ['这一手补齐了阵容最缺的稳定控制，接下来只要稳住前期对线就能进入舒适区。', '两边阵容各有千秋，关键在于谁能在二十分钟前把节奏牢牢攥在手里。'],
    innovationReaction: '沉稳点出其中巧思：“这个配装微调非常细腻，既照顾了线上对抗，也为中期小规模团战埋下了伏笔。”',
  },

  // ==================== LMS 港澳台 ====================
  {
    id: 'backstairs',
    name: '贝克',
    nickname: '贝克（LMS教练视角）',
    displayName: '贝克（Backstairs · LMS解说台）',
    intlAlias: 'Backstairs',
    region: 'LMS',
    seasons: ['S6', 'S7', 'S8', 'S9'],
    activeFrom: '2016-01-01',
    activeTo: '2019-12-31',
    role: 'color_analyst',
    styleSummary: 'LMS 老牌教练出身分析师，视角老辣，擅长兵线拉扯、BP 陷阱解读与赛场细节推演。',
    draftLens: '站在主教练立场拆解双方 BP 的取舍与陷阱，点出中后期边线运营与团战拉扯的关键。',
    catchphrases: ['从教练组博弈来看，这一边在第二轮针对 Ban 做得非常到位，直接打乱了对手原本的计划。', '这套阵容只要把边线兵线处理好，正面团战其实非常主动。'],
    innovationReaction: '以教练口吻频频点头：“这绝对是赛前战术会议专门布置过的配装，针对性非常强。”',
  },
  {
    id: 'chashao',
    name: '叉烧',
    nickname: '叉烧（暴论教练）',
    displayName: '叉烧（Fluidwind · LMS解说台）',
    intlAlias: 'Fluidwind',
    region: 'LMS',
    seasons: ['S6', 'S7', 'S8'],
    activeFrom: '2016-01-01',
    activeTo: '2018-12-31',
    role: 'color_analyst',
    styleSummary: 'LMS 直率暴论型战术解说，一针见血、敢说真话。',
    draftLens: '直白指出哪边阵容“选得太舒服、闭着眼都好打”，哪边必须靠选手硬操作强行破局。',
    catchphrases: ['老实讲，这套阵容选出来就赢一半了，对面前期如果不搞出大事后面根本没法玩。', '这手选人非常敢赌，赢了吹一年，输了教练绝对要被喷。'],
    innovationReaction: '直率大笑评价：“哇，这个配装够狠！摆明了不跟你讲道理，对线期就要直接把你打爆！”',
  },
];

export const CASTERS_BY_ID = Object.fromEntries(CASTERS.map((c) => [c.id, c]));

/**
 * 解说退役 / 离任真实赛季元数据（含 S9 之后至 S16）。
 * 未列入本表的解说代表持续活跃 / 未正式退役，前台展示严禁追加「–S9」结尾标号。
 * 内部 activeTo/seasons 仍保留用于 S6–S9 防穿越筛选，互不冲突。
 */
export const CASTER_RETIREMENT_META = Object.freeze({
  monte_doa: Object.freeze({ retiredSeason: 'S6', retiredDate: '2016-12-31', retiredStatus: 'departed', retiredNote: '告别 LCK 英文流官方解说席' }),
  haokai: Object.freeze({ retiredSeason: 'S7', retiredDate: '2017-12-31', retiredStatus: 'departed', retiredNote: '退出 LPL 官方主舞台解说席，转向海外赛事与直播' }),
  suxiaoyan: Object.freeze({ retiredSeason: 'S8', retiredDate: '2018-02-05', retiredStatus: 'retired', retiredNote: '正式告别 LPL 官方解说席并深造转型' }),
  deficio: Object.freeze({ retiredSeason: 'S8', retiredDate: '2018-11-30', retiredStatus: 'departed', retiredNote: '离开 LEC 解说台转型战队管理' }),
  jatt: Object.freeze({ retiredSeason: 'S8', retiredDate: '2018-12-31', retiredStatus: 'departed', retiredNote: '离开 LCS 全职解说席转入拳头平衡组' }),
  zhihuan: Object.freeze({ retiredSeason: 'S8', retiredDate: '2018-12-31', retiredStatus: 'departed', retiredNote: '淡出 LPL 官方解说席，转向直播与复盘内容' }),
  papasmithy: Object.freeze({ retiredSeason: 'S9', retiredDate: '2019-08-31', retiredStatus: 'departed', retiredNote: '告别 LCK 英文流解说席，转任 100T 总经理' }),
  ls: Object.freeze({ retiredSeason: 'S10', retiredDate: '2020-12-31', retiredStatus: 'departed', retiredNote: '结束 LCK 英文流常驻解说工作，转向教练与内容创作' }),
  zhoushuyi: Object.freeze({ retiredSeason: 'S10', retiredDate: '2020-12-31', retiredStatus: 'departed', retiredNote: '退出 LPL 常驻官方解说席，转向全职直播' }),
  chashao: Object.freeze({ retiredSeason: 'S10', retiredDate: '2020-12-31', retiredStatus: 'departed', retiredNote: '告别常驻分析台，全面转任 LPL 战队主教练' }),
  froskurinn: Object.freeze({ retiredSeason: 'S11', retiredDate: '2021-01-12', retiredStatus: 'retired', retiredNote: '告别 LEC 官方解说团队（2023 年全面退圈）' }),
  changmao: Object.freeze({ retiredSeason: 'S11', retiredDate: '2021-12-20', retiredStatus: 'departed', retiredNote: '发文正式辞去 LPL 官方解说职务' }),
  phreak: Object.freeze({ retiredSeason: 'S12', retiredDate: '2022-11-15', retiredStatus: 'retired', retiredNote: '正式从 LCS 解说台退役，转入拳头游戏平衡组' }),
  wawa: Object.freeze({ retiredSeason: 'S12', retiredDate: '2022-12-31', retiredStatus: 'departed', retiredNote: '淡出 LPL 官方解说席，重心转向经商与生活' }),
  remember: Object.freeze({ retiredSeason: 'S13', retiredDate: '2023-03-06', retiredStatus: 'departed', retiredNote: '发文正式辞去 LPL 官方解说职务' }),
  quickshot: Object.freeze({ retiredSeason: 'S14', retiredDate: '2024-03-19', retiredStatus: 'departed', retiredNote: '离开拳头并告别 LEC 官方解说台' }),
  xiaoxiao_xika: Object.freeze({ retiredSeason: 'S14', retiredDate: '2024-09-01', retiredStatus: 'retired', retiredNote: '德云色宣布解散，告别赛事解说圈' }),
  yutong: Object.freeze({ retiredSeason: 'S15', retiredDate: '2025-03-15', retiredStatus: 'departed', retiredNote: '辞去 LPL 官方解说职务，转投无畏契约解说' }),
  kimdongjun: Object.freeze({ retiredSeason: 'S16', retiredDate: '2026-01-15', retiredStatus: 'departed', retiredNote: '告别 LCK 韩文流官方解说阵容' }),
});

/**
 * 解析解说职业周期与退役状态（未退役者绝不附加「–S9」标号）。
 */
export function getCasterCareerStatus(caster) {
  const id = typeof caster === 'string' ? caster : caster?.id;
  const obj = typeof caster === 'object' && caster ? caster : (id ? CASTERS_BY_ID[id] : null);
  const startSeason = Array.isArray(obj?.seasons) && obj.seasons.length ? obj.seasons[0] : 'S6';
  const meta = id && Object.prototype.hasOwnProperty.call(CASTER_RETIREMENT_META, id)
    ? CASTER_RETIREMENT_META[id]
    : null;
  if (!meta) {
    return {
      startSeason,
      isRetired: false,
      retiredSeason: null,
      retiredDate: null,
      retiredStatus: null,
      retiredNote: '',
      spanLabel: `${startSeason} 起`,
      statusBadge: '未退役',
    };
  }
  const verb = meta.retiredStatus === 'retired' ? '退役' : '离任';
  return {
    startSeason,
    isRetired: true,
    retiredSeason: meta.retiredSeason,
    retiredDate: meta.retiredDate,
    retiredStatus: meta.retiredStatus,
    retiredNote: meta.retiredNote,
    spanLabel: startSeason === meta.retiredSeason
      ? `${startSeason}`
      : `${startSeason}–${meta.retiredSeason}`,
    statusBadge: `${meta.retiredSeason} ${verb}`,
  };
}

/**
 * 黄金搭档组合库（系统会在符合当期日期/赛季前提下优先匹配，确保化学反应）
 */
export const CASTER_PAIRINGS = [
  // LPL 经典组合
  { id: 'lpl_haier', label: '海尔兄弟（娃娃 + 米勒）', region: 'LPL', members: ['wawa', 'miller'] },
  { id: 'lpl_haier_changmao', label: '海尔兄弟 + 长毛', region: 'LPL', members: ['wawa', 'miller', 'changmao'] },
  { id: 'lpl_haier_cat', label: '娃娃 + 米勒 + Cat', region: 'LPL', members: ['wawa', 'miller', 'cat'] },
  { id: 'lpl_haier_zitai', label: '娃娃 + 米勒 + 姿态', region: 'LPL', members: ['wawa', 'miller', 'zitai'] },
  { id: 'lpl_zeyuan_remember', label: '管泽元 + 记得', region: 'LPL', members: ['zeyuan', 'remember'] },
  { id: 'lpl_zeyuan_remember_cat', label: '管泽元 + 记得 + Cat', region: 'LPL', members: ['zeyuan', 'remember', 'cat'] },
  { id: 'lpl_zeyuan_suxiaoyan', label: '管泽元 + 苏小妍', region: 'LPL', members: ['zeyuan', 'suxiaoyan'] },
  { id: 'lpl_remember_suxiaoyan', label: '记得 + 苏小妍', region: 'LPL', members: ['remember', 'suxiaoyan'] },
  { id: 'lpl_wawa_suxiaoyan', label: '娃娃 + 苏小妍', region: 'LPL', members: ['wawa', 'suxiaoyan'] },
  { id: 'lpl_wangduoduo_tongxi', label: '王多多 + 瞳夕', region: 'LPL', members: ['wangduoduo', 'tongxi'] },
  { id: 'lpl_wangduoduo_cat', label: '王多多 + Cat', region: 'LPL', members: ['wangduoduo', 'cat'] },
  { id: 'lpl_wangduoduo_changmao', label: '王多多 + 长毛', region: 'LPL', members: ['wangduoduo', 'changmao'] },
  { id: 'lpl_remember_zhihuan', label: '记得 + 致幻', region: 'LPL', members: ['remember', 'zhihuan'] },
  { id: 'lpl_miller_remember_957', label: '米勒 + 记得 + 957', region: 'LPL', members: ['miller', 'remember', '957'] },
  { id: 'lpl_rita_changmao', label: 'Rita + 长毛', region: 'LPL', members: ['rita', 'changmao'] },
  { id: 'lpl_yutong_fireloli', label: '雨童 + 爱萝莉', region: 'LPL', members: ['yutong', 'fireloli'] },
  { id: 'lpl_haokai_xiaoxiao', label: '昊凯 + 德云色（笑笑/西卡）', region: 'LPL', members: ['haokai', 'xiaoxiao_xika'] },
  { id: 'lpl_shiyi_tongxi', label: '十一 + 瞳夕', region: 'LPL', members: ['shiyi', 'tongxi'] },
  // 国际外区外号黄金搭档
  { id: 'intl_flowers_papa_ls', label: '咆哮哥 + 老爹 + 鬼书警察', region: 'INTL', members: ['captainflowers', 'papasmithy', 'ls'] },
  { id: 'intl_quickshot_deficio_ct', label: '光头哥 + 欧洲老军师 + 云神', region: 'INTL', members: ['quickshot', 'deficio', 'cloudtemplar'] },
  { id: 'intl_flowers_kobe_vedius', label: '咆哮哥 + 北美老哥 + 欧洲戏精', region: 'INTL', members: ['captainflowers', 'kobe', 'vedius'] },
  { id: 'intl_quickshot_monte_papa', label: '光头哥 + 蒙特&刀哥 + 老爹', region: 'INTL', members: ['quickshot', 'monte_doa', 'papasmithy'] },
  { id: 'intl_jun_ct_kim', label: '韩国咆哮帝 + 云神 + 金老哥', region: 'INTL', members: ['jun', 'cloudtemplar', 'kimdongjun'] },
  { id: 'intl_phreak_jatt_kobe', label: '吨伤害 + 数据官 + 北美老哥', region: 'INTL', members: ['phreak', 'jatt', 'kobe'] },
  { id: 'intl_drakos_vedius_frosk', label: '龙哥 + 欧洲戏精 + 猫猫姐', region: 'INTL', members: ['drakos', 'vedius', 'froskurinn'] },
];

const STAGE_FALLBACK_DATES = {
  S6_SPRING_REG: '2016-03-10',
  S6_SPRING_PO: '2016-04-18',
  S6_MSI: '2016-05-10',
  S6_SUMMER_REG: '2016-07-15',
  S6_SUMMER_PO: '2016-08-20',
  S6_WORLDS: '2016-10-15',
  S7_SPRING_REG: '2017-03-10',
  S7_SPRING_PO: '2017-04-22',
  S7_MSI: '2017-05-15',
  S7_SUMMER_REG: '2017-07-15',
  S7_SUMMER_PO: '2017-08-25',
  S7_WORLDS: '2017-10-15',
  S8_SPRING_REG: '2018-03-10',
  S8_SPRING_PO: '2018-04-20',
  S8_MSI: '2018-05-15',
  S8_SUMMER_REG: '2018-07-15',
  S8_SUMMER_PO: '2018-09-10',
  S8_WORLDS: '2018-10-20',
  S9_SPRING_REG: '2019-03-10',
  S9_SPRING_PO: '2019-04-15',
  S9_MSI: '2019-05-15',
  S9_SUMMER_REG: '2019-07-15',
  S9_SUMMER_PO: '2019-09-05',
  S9_WORLDS: '2019-10-15',
};

const YEAR_TO_SEASON = {
  2016: 'S6',
  2017: 'S7',
  2018: 'S8',
  2019: 'S9',
};

export function resolveSeasonFromDate(dateStr) {
  const m = String(dateStr || '').match(/^(\d{4})-\d{2}-\d{2}$/);
  if (!m) return null;
  return YEAR_TO_SEASON[Number(m[1])] || null;
}

export function resolveStageReferenceDate(stage) {
  const rawDate = String(stage?.currentDate || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) return rawDate;
  const sid = String(stage?.id || '').toUpperCase().trim();
  if (sid && STAGE_FALLBACK_DATES[sid]) return STAGE_FALLBACK_DATES[sid];
  const season = String(stage?.season || '').toUpperCase().trim();
  if (season === 'S6') return '2016-07-15';
  if (season === 'S7') return '2017-07-15';
  if (season === 'S8') return '2018-07-15';
  if (season === 'S9') return '2019-07-15';
  return '2017-07-15';
}

export function isCasterActiveOn(caster, { season = null, date = null } = {}) {
  if (!caster) return false;
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(String(date || '').trim()) ? String(date).trim() : null;
  const effectiveSeason = (season ? String(season).toUpperCase().trim() : null)
    || (cleanDate ? resolveSeasonFromDate(cleanDate) : null);

  if (effectiveSeason && Array.isArray(caster.seasons) && !caster.seasons.includes(effectiveSeason)) {
    return false;
  }
  if (cleanDate) {
    if (caster.activeFrom && cleanDate < caster.activeFrom) return false;
    if (caster.activeTo && cleanDate > caster.activeTo) return false;
  }
  return true;
}

/**
 * 查询指定赛季/日期/赛区下严格史实合法的活跃解说名单
 * @param {object} params
 * @param {string} [params.season] 'S6' | 'S7' | 'S8' | 'S9'
 * @param {string} [params.date] 'YYYY-MM-DD'
 * @param {boolean} [params.isInternational=false]
 * @param {string|string[]} [params.regionFilter] 'LPL' | 'INTL' | 'LEC' | 'LCS' | 'LCK' | 'LMS' | string[]
 */
export function getAvailableCasters({
  season = null,
  date = null,
  isInternational = false,
  regionFilter = null,
} = {}) {
  return CASTERS.filter((caster) => {
    if (!isCasterActiveOn(caster, { season, date })) return false;

    if (Array.isArray(regionFilter) && regionFilter.length > 0) {
      return regionFilter.includes(caster.region);
    }
    if (typeof regionFilter === 'string' && regionFilter.trim()) {
      const rf = regionFilter.trim().toUpperCase();
      if (rf === 'INTL' || rf === 'FOREIGN') return caster.region !== 'LPL';
      return caster.region === rf;
    }
    if (!isInternational) {
      return caster.region === 'LPL';
    }
    return true;
  });
}

const FORBIDDEN_OVERRIDE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const OVERRIDE_STRING_FIELDS = ['nickname', 'styleSummary', 'draftLens', 'innovationReaction'];
const CUSTOM_MILESTONE_TYPES = new Set(['debut', 'milestone', 'farewell']);
const MAIN_DATE_MIN = '2016-01-01';
const MAIN_DATE_MAX = '2019-12-31';

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidIsoDate(value) {
  const str = String(value || '').trim();
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

function sanitizeOverrideEntry(rawEntry) {
  if (!isPlainObject(rawEntry)) return null;
  const clean = {};
  let hasAny = false;
  for (const field of OVERRIDE_STRING_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(rawEntry, field)) continue;
    if (typeof rawEntry[field] !== 'string') continue;
    const trimmed = rawEntry[field].trim();
    if (trimmed) {
      clean[field] = trimmed;
      hasAny = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(rawEntry, 'catchphrases') && Array.isArray(rawEntry.catchphrases)) {
    const phrases = rawEntry.catchphrases
      .filter((item) => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);
    if (phrases.length > 0) {
      clean.catchphrases = phrases;
      hasAny = true;
    }
  }
  return hasAny ? clean : null;
}

function sanitizeCustomMilestoneItem(item, index, seenIds) {
  if (!isPlainObject(item)) return null;
  const casterId = typeof item.casterId === 'string' ? item.casterId.trim() : '';
  if (!casterId || FORBIDDEN_OVERRIDE_KEYS.has(casterId) || !Object.prototype.hasOwnProperty.call(CASTERS_BY_ID, casterId)) {
    return null;
  }
  const date = typeof item.date === 'string' ? item.date.trim() : '';
  if (!isValidIsoDate(date)) return null;
  const label = typeof item.label === 'string' ? item.label.trim().slice(0, 120) : '';
  if (!label) return null;
  const rawType = typeof item.type === 'string' ? item.type.trim().toLowerCase() : 'milestone';
  const type = CUSTOM_MILESTONE_TYPES.has(rawType) ? rawType : 'milestone';
  const detail = typeof item.detail === 'string' ? item.detail.trim().slice(0, 600) : '';
  const hiddenCalendarBucket = date < MAIN_DATE_MIN
    ? 'PRE_S6'
    : date > MAIN_DATE_MAX
      ? 'FUTURE_S10_PLUS'
      : null;
  const visibleInMainCalendar = hiddenCalendarBucket === null;
  const rawId = typeof item.id === 'string' ? item.id.trim() : '';
  let id = rawId && !FORBIDDEN_OVERRIDE_KEYS.has(rawId)
    ? rawId
    : `custom_${casterId}_${date}_${type}_${index}`;
  while (seenIds.has(id)) {
    id = `${id}_${seenIds.size}`;
  }
  seenIds.add(id);
  return {
    id,
    casterId,
    date,
    type,
    label,
    detail,
    visibleInMainCalendar,
    hiddenCalendarBucket,
    approx: Boolean(item.approx),
    isCustom: true,
  };
}

/**
 * 纯函数：安全合并解说档案覆写配置（不修改原对象）
 * 防御 __proto__/constructor/prototype；仅合并非空字符串与非空字符串数组字段。
 */
export function applyCasterOverrides(caster, casterOverrides) {
  if (!isPlainObject(caster)) return caster;
  if (!isPlainObject(casterOverrides)) return caster;
  const casterId = typeof caster.id === 'string' ? caster.id : '';
  if (!casterId || FORBIDDEN_OVERRIDE_KEYS.has(casterId)) return caster;
  if (!Object.prototype.hasOwnProperty.call(casterOverrides, casterId)) return caster;

  const patch = sanitizeOverrideEntry(casterOverrides[casterId]);
  if (!patch) return caster;

  const next = {
    ...caster,
    ...(Array.isArray(caster.catchphrases) ? { catchphrases: [...caster.catchphrases] } : {}),
  };
  let changed = false;

  for (const field of OVERRIDE_STRING_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(patch, field) && patch[field] !== caster[field]) {
      next[field] = patch[field];
      changed = true;
    }
  }

  if (Object.prototype.hasOwnProperty.call(patch, 'catchphrases')) {
    const orig = Array.isArray(caster.catchphrases) ? caster.catchphrases : [];
    const same = orig.length === patch.catchphrases.length
      && orig.every((item, idx) => item === patch.catchphrases[idx]);
    if (!same) {
      next.catchphrases = [...patch.catchphrases];
      changed = true;
    }
  }

  if (!changed) return caster;
  next.isOverridden = true;
  return next;
}

/**
 * 安全清洗持久化解说偏好配置，供 hub_storage.js 与 UI 复用
 */
export function normalizeCasterPreferences(raw) {
  const result = {
    casterOverrides: {},
    preferredPairingId: '',
    preferredCasterIds: [],
    customMilestones: [],
  };
  if (!isPlainObject(raw)) return result;

  if (isPlainObject(raw.casterOverrides)) {
    for (const key of Object.keys(raw.casterOverrides)) {
      if (FORBIDDEN_OVERRIDE_KEYS.has(key)) continue;
      if (!Object.prototype.hasOwnProperty.call(CASTERS_BY_ID, key)) continue;
      const cleanEntry = sanitizeOverrideEntry(raw.casterOverrides[key]);
      if (cleanEntry) result.casterOverrides[key] = cleanEntry;
    }
  }

  if (typeof raw.preferredPairingId === 'string') {
    const pid = raw.preferredPairingId.trim();
    if (pid && !FORBIDDEN_OVERRIDE_KEYS.has(pid) && CASTER_PAIRINGS.some((p) => p.id === pid)) {
      result.preferredPairingId = pid;
    }
  }

  if (Array.isArray(raw.preferredCasterIds)) {
    const seen = new Set();
    for (const item of raw.preferredCasterIds) {
      if (typeof item !== 'string') continue;
      const cid = item.trim();
      if (!cid || FORBIDDEN_OVERRIDE_KEYS.has(cid) || seen.has(cid)) continue;
      if (!Object.prototype.hasOwnProperty.call(CASTERS_BY_ID, cid)) continue;
      seen.add(cid);
      result.preferredCasterIds.push(cid);
      if (result.preferredCasterIds.length >= 3) break;
    }
  }

  if (Array.isArray(raw.customMilestones)) {
    const seenIds = new Set();
    for (let i = 0; i < raw.customMilestones.length; i += 1) {
      const normalized = sanitizeCustomMilestoneItem(raw.customMilestones[i], i, seenIds);
      if (normalized) result.customMilestones.push(normalized);
    }
    result.customMilestones.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  }

  return result;
}
