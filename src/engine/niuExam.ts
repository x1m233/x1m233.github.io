/** v1.3 牛学水平测试：纯数据与评分逻辑，不依赖 Vue/DOM。 */

export const EXAM_CATEGORIES = ['脑内滤镜', '名场面', '手机考古', '结局鉴定', '互联网现场'] as const;
export type ExamCategory = (typeof EXAM_CATEGORIES)[number];
export type ExamDifficulty = '入门' | '进阶' | '终极';

export interface ExamQuestion {
  id: string;
  category: ExamCategory;
  difficulty: ExamDifficulty;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
  quote?: string;
}

export interface ExamAnswer {
  questionId: string;
  selected: number;
}

export interface ExamCategoryResult {
  category: ExamCategory;
  correct: number;
  total: number;
}

export interface ExamGrade {
  title: string;
  en: string;
  verdict: string;
  accent: string;
}

export interface ExamReport {
  total: number;
  correct: number;
  accuracy: number;
  maxStreak: number;
  wrongIds: string[];
  categories: ExamCategoryResult[];
  grade: ExamGrade;
}

export const EXAM_SIZE = 12;

export const EXAM_QUESTIONS: ExamQuestion[] = [
  /* ------------------------------ 脑内滤镜 ------------------------------ */
  {
    id: 'brain-ball',
    category: '脑内滤镜',
    difficulty: '入门',
    prompt: '你顺手帮他捡起篮球，还礼貌地点了下头。牛主任的脑内滤镜立刻给出的结论是？',
    options: ['她只是乐于助人，千万别多想', '她一定是注意我很久了，她喜欢我；兄弟，我是不是被盯上了？', '她在向我宣战', '她一定是想要我的签名'],
    answer: 1,
    explanation: '前后不超过五秒，他已经脑补完四十集青春偶像剧。你只是捡了个球，他连被谁“盯上”都安排好了。',
    quote: '她捡起了我的球。她一定是注意我很久了。她刚刚还点了一下头。她喜欢我。',
  },
  {
    id: 'brain-name',
    category: '脑内滤镜',
    difficulty: '入门',
    prompt: '你刚把自己的名字告诉牛皓轩。他下一秒的脑内进度已经快进到了哪一步？',
    options: ['先交换微信，暂时不敢想太远', '约你去图书馆，顺便借本英语笔记', '交换微信、约饭、见家长，得先想好孩子的名字', '转身就忘了你叫什么'],
    answer: 2,
    explanation: '你只是报了个名字，他已经把见家长和下一代起名排上日程。四舍五入，连孩子的英文名都该准备了。',
    quote: '她告诉我名字了。她没拒绝我。下一步就是交换微信、约饭、见家长。等一下，得先想好我们孩子的名字。',
  },
  {
    id: 'brain-smile',
    category: '脑内滤镜',
    difficulty: '进阶',
    prompt: '你只是礼貌地笑了一下。以下哪一条是牛主任脑内滤镜的真实推理顺序？',
    options: ['她嘲讽我 → 她讨厌我 → 她一定会拉黑我', '她害羞了 → 她装的 → 她一定有病', '她在对我笑 → 她害羞了 → 她默认了 → 她心里有我', '她困了 → 她想睡 → 我先别打扰'],
    answer: 2,
    explanation: '正常人的微笑是礼貌，牛主任的词典里只有“她心里有我”。这四步脑内三段论，是他自我攻略的核心算法。',
    quote: '她在对我笑。她害羞了。她默认了。她心里有我。',
  },
  {
    id: 'brain-store',
    category: '脑内滤镜',
    difficulty: '进阶',
    prompt: '你拆穿他：“你每天这个点都在小卖部？”牛主任嘴上是怎么硬撑的？',
    options: ['“小卖部是我家开的，不行？”', '“我在做市场调研。”', '“我在等你偶遇我。”', '“学校食堂太难吃了。”'],
    answer: 0,
    explanation: '他嘴硬说小卖部是自家开的，脑内却把拆穿翻译成关心：“她连我几点去小卖部都记住了。”',
    quote: '小卖部是我家开的，不行？',
  },
  {
    id: 'brain-shoe',
    category: '脑内滤镜',
    difficulty: '入门',
    prompt: '深夜牛主任发来选鞋视频，你认真推荐了米白色那双。他立刻把你升级成了什么身份？',
    options: ['专业导购', '半个儿媳妇', '未来嫂子', '陌生网友'],
    answer: 1,
    explanation: '你只是就事论事挑了双舒服的鞋，他脑内已经快进到婆媳关系。注意：他妈当时在客厅看电视，并不知道有你这个人。',
    quote: '她连我妈的鞋都这么上心。这还不算喜欢我？这已经是半个儿媳妇了。',
  },
  {
    id: 'brain-children-study',
    category: '脑内滤镜',
    difficulty: '进阶',
    prompt: '牛皓轩提出“以后孩子学习不用愁”。他的理由是什么？',
    options: ['他数学年级第一，孩子随他', '他说“你教我英语，我教你数学”，你回英语也不差，他顺势宣布强强联合', '小杨建议他先辅导你作业', '他准备给孩子报最贵的补习班'],
    answer: 1,
    explanation: '从互相补课到孩子教育，只需要牛主任脑内一次无缝跳转。你只是说英语不差，他连下一代成绩都稳了。',
    quote: '那更好。我们强强联合，以后孩子学习不用愁。',
  },

  /* ------------------------------ 名场面 ------------------------------ */
  {
    id: 'scene-documentary',
    category: '名场面',
    difficulty: '入门',
    prompt: '小杨说等五份黑料攒齐，就给牛主任做个合集。这个合集叫什么名字？',
    options: ['《牛主任观察日记》', '《牛主任变形记》', '《轩少不emo全集》', '《牛哥脱单作战手册》'],
    answer: 1,
    explanation: '《牛主任观察日记》是小杨最早的记录文档；攒够五份黑料的合集，她起名叫《牛主任变形记》。',
    quote: '以后要是攒够五份，就给他做个合集，名字叫《牛主任变形记》。',
  },
  {
    id: 'scene-cleaning',
    category: '名场面',
    difficulty: '入门',
    prompt: '牛主任抢着帮你大扫除，扫飞粉笔盒、教案，还落在阿凯鞋面上。小杨录下的视频标题是？',
    options: ['《牛主任大扫除：行为艺术》', '《牛主任的一天》', '《牛主任大扫除：物理意义上的作秀》', '《扫把的复仇》'],
    answer: 2,
    explanation: '心是好的，能力是另一回事。小杨的视频标题精准概括了物理意义上的作秀。',
    quote: '《牛主任大扫除：物理意义上的作秀》',
  },
  {
    id: 'scene-top-three',
    category: '名场面',
    difficulty: '入门',
    prompt: '小杨手绘表格，整理出牛主任固定语录前三名。是哪三句？',
    options: ['“在吗”“吃了吗”“你真好看”', '“在吗”“睡了吗”“你觉得我这个人怎么样”', '“早”“晚安”“多喝热水”', '“想你了”“在干嘛”“出来玩”'],
    answer: 1,
    explanation: '这三句是牛主任广撒网的深情批发三件套。尤其是“你觉得我这个人怎么样”，群发时连标点都不改。',
    quote: '目前排名前三的是：“在吗”“睡了吗”“你觉得我这个人怎么样”。',
  },
  {
    id: 'scene-basket-comment',
    category: '名场面',
    difficulty: '入门',
    prompt: '原剧情里，牛主任那条打球视频的评论区第一条吐槽是什么？',
    options: ['“牛主任，十投零中”', '“牛主任，十七投一中”', '“太帅了，哥哥”', '“这球最后进了吗”'],
    answer: 0,
    explanation: '视频文案写着“热爱可抵岁月漫长”，评论区第一条是“牛主任，十投零中”。他本人回了什么？——“你行你上。”',
    quote: '“牛主任，十投零中”“最后那个球差点砸到人家同学”“[捂脸]”。他回复：“你行你上。”',
  },
  {
    id: 'scene-game-account',
    category: '名场面',
    difficulty: '进阶',
    prompt: '牛皓轩说游戏号值两千，为了买暖手宝把号卖了。阿凯查到的成交真相是？',
    options: ['卖了两千，买家是职业战队', '一百二成交，买家是他自己的小号', '卖了三百，买家是阿凯', '根本没卖，只是借给表弟玩'],
    answer: 1,
    explanation: '号称值两千的号，挂了两天，最后一百二成交，买家还是他自己的小号。这笔“为爱变现”，全程只有他自己在抬价。',
    quote: '挂了两天，最后一百二成交。买家还是他自己小号。',
  },
  {
    id: 'scene-xiaohao-alt',
    category: '名场面',
    difficulty: '入门',
    prompt: '小杨为了套话，新建了一个小号去私信“轩少不emo”。她的头像和昵称分别是？',
    options: ['头像一杯奶茶，昵称“路过的高二学生”', '头像一颗篮球，昵称“路人甲”', '头像自拍，昵称“轩少的小号”', '头像一只猫，昵称“牛家军军长”'],
    answer: 0,
    explanation: '奶茶头像加“路过的高二学生”，就这配置，牛主任还回了八百字，并邀请她加入粉丝群“牛家军”。',
    quote: '头像是一杯奶茶，昵称叫“路过的高二学生”。',
  },

  /* ------------------------------ 手机考古 ------------------------------ */
  {
    id: 'phone-alt-name',
    category: '手机考古',
    difficulty: '入门',
    prompt: '牛皓轩的大号叫“历历在目”，小杨挖出来的小号叫什么？',
    options: ['轩少不emo', '历历在目', '深情且专一', '牛牛已被收编'],
    answer: 0,
    explanation: '小号「轩少不emo」：头像黑白对镜自拍，签名“懂我的人自然会懂”，还置顶“没人懂我，没关系”——自己给自己回“兄弟，懂你”。',
    quote: '轩少不emo。不是他我把手机吃了。',
  },
  {
    id: 'phone-alt-following',
    category: '手机考古',
    difficulty: '进阶',
    prompt: '小杨顺藤摸瓜，统计出「轩少不emo」一共关注了三个号。是哪三个？',
    options: ['他自己、小杨、卖减肥药的', '他自己、卖减肥药的、他自己', '小杨、阿凯、他表弟', '篮球头像、奶茶头像、他表弟'],
    answer: 1,
    explanation: '一个是他自己，一个是卖减肥药的，还有一个是他自己。小杨：他连关注列表都能演一出独角戏。',
    quote: '一个是他自己，一个是卖减肥药的，还有一个，是他自己。',
  },
  {
    id: 'phone-diary-seconds',
    category: '手机考古',
    difficulty: '入门',
    prompt: '「轩少不emo」的 Day 37 日记里，你经过他身边时看了一眼。他精确地数出了几秒？',
    options: ['一秒', '两秒', '三秒', '五分钟'],
    answer: 2,
    explanation: '“三秒。我数了。”他连你看过去的时长都能写成连续剧，下一句就是：她肯定是在等我主动。',
    quote: '她今天经过我身边，看了我一眼。三秒。我数了。',
  },
  {
    id: 'phone-plan-time',
    category: '手机考古',
    difficulty: '进阶',
    prompt: '《5·20 官宣作战计划》排得比月考还细。计划里几点“发抖音官宣”？',
    options: ['17:30', '17:35', '17:40', '17:45'],
    answer: 2,
    explanation: '17:30 就位，17:35 你出现，17:38 你感动落泪，17:39 拥抱，17:40 发抖音官宣。每一个时间点后面还用括号写着“预祝成功”。',
    quote: '17:40 发抖音官宣。每一个时间点后面都用括号写着“预祝成功”。',
  },
  {
    id: 'phone-bio-cringe',
    category: '手机考古',
    difficulty: '入门',
    prompt: '开学第一天，小杨念出牛皓轩的抖音简介，发出灵魂提问：“谁给他的勇气？”那句简介是？',
    options: ['“深情且专一，等一个懂我的人”', '“很风骚的174男性”', '“懂我的人，自然会懂”', '“已退网，勿念”'],
    answer: 1,
    explanation: '“很风骚的174男性”——小杨：梁静茹吗？后来他的简介还在“已退网”“暂别沉淀”“清者自清”之间反复横跳。',
    quote: '很风骚的174男性。',
  },
  {
    id: 'phone-posts-count',
    category: '手机考古',
    difficulty: '进阶',
    prompt: '小杨翻了牛皓轩的主页：一共十二条，其中三条是对镜自拍。她还点名有两条什么？',
    options: ['伤感歌词', '篮球教学', '学习笔记', '美食探店'],
    answer: 0,
    explanation: '三条对镜自拍、两条伤感歌词，还有一条“有没有人懂我”。小杨的评价：哥，你才开学第一天。',
    quote: '他主页一共十二条，三条是对镜自拍，两条是伤感歌词，还有一条是“有没有人懂我”。',
  },

  /* ------------------------------ 结局鉴定 ------------------------------ */
  {
    id: 'ending-pdf',
    category: '结局鉴定',
    difficulty: '入门',
    prompt: 'E04《当众处刑》名台词“上 PDF”。这招是谁放的终极大招？',
    options: ['牛主任的官宣稿', '阿凯的数学卷', '闺蜜小杨的 PDF 证据合集', '你的拉黑名单'],
    answer: 2,
    explanation: '他当众表白，你当众拒绝，小杨当众掏出 PDF。牛主任三个字，从此成了整个年级最大的笑话。',
    quote: '「上 PDF。」',
  },
  {
    id: 'ending-hidden-unlock',
    category: '结局鉴定',
    difficulty: '进阶',
    prompt: '隐藏结局 E10《现实之镜 · 小丑竟是我自己》的解锁条件是？',
    options: ['把全部 10 个结局都打一遍', '牛学测试拿到满分', '集齐五份黑料，并在终局选择“照镜子”', '终局给牛主任发一张兄弟卡'],
    answer: 2,
    explanation: '黑料①–⑤全收集后，终局才会出现“照镜子”选项。所有“她也喜欢我”的心动滤镜，当场倒放。',
    quote: '本故事中所有“她也好喜欢我”的心动滤镜，均为牛皓轩个人脑补。',
  },
  {
    id: 'ending-brother-card',
    category: '结局鉴定',
    difficulty: '入门',
    prompt: 'E08《好兄弟一辈子》里，你给牛主任发了什么卡？',
    options: ['饭卡', '好人卡', '道歉卡', '兄弟卡终身会员'],
    answer: 3,
    explanation: '他想要甜甜的恋爱，你给了他一张兄弟卡终身会员。朋友区，住得比爱情还久。',
    quote: '「啊？我一直把你当兄弟啊！」',
  },
  {
    id: 'ending-silence-method',
    category: '结局鉴定',
    difficulty: '入门',
    prompt: 'E05《静音》的“静音”具体指什么操作？',
    options: ['只拒绝、不公开，当面拉黑转身就走', '当众念出他的情书', '把他的黑料挂上匿名墙', '请小杨在广场上放 PDF'],
    answer: 0,
    explanation: '不给小丑搭舞台，是顶级体面。你只拒绝、不公开，当面拉黑转身就走；他满肚子戏没处演，只能对着空气发癫。',
    quote: '「不给小丑搭舞台，是成年人的顶级体面。」',
  },
  {
    id: 'ending-praise-kill',
    category: '结局鉴定',
    difficulty: '进阶',
    prompt: 'E06《捧杀》的核心操作是哪一种？',
    options: ['比牛主任还上头，陪他一起官宣', '全程吃瓜，等他被匿名投稿锤爆', '把他的脑补浓度养满再收网，他当众官宣时你当众拆穿', '给他一张兄弟卡，让他死心'],
    answer: 2,
    explanation: '你把他的期待养到最满，让他在官宣现场自己摔下来。他以为在养鱼，其实咬钩的是自己。',
    quote: '「我什么时候答应过你？」',
  },
  {
    id: 'ending-self-meltdown',
    category: '结局鉴定',
    difficulty: '进阶',
    prompt: 'E09《吃瓜吃到他自己塌房》里，最后是谁出手把牛主任锤爆的？',
    options: ['你和小杨熬夜整理了 PDF', '阿凯开直播逐条爆料', '匿名投稿曝光了他广撒网的记录——你全程没出手', '牛主任的表弟大义灭亲'],
    answer: 2,
    explanation: '你全程不接招，是他自己广撒网被匿名投稿锤爆。最顶级的处刑，是他自己把刀递到所有人手里。',
    quote: '「熟透了。不用我们动手。」',
  },

  /* ------------------------------ 互联网现场 ------------------------------ */
  {
    id: 'net-basket-caption',
    category: '互联网现场',
    difficulty: '入门',
    prompt: 'v1.2 番外扩展包第一弹：篮球原片界面上原样展示的文案是？',
    options: ['热爱可抵岁月漫长。', '让时间倒流吧', '青春没有售价', '她心里有我'],
    answer: 0,
    explanation: '篮球原片全片 14 秒，原帖文案“热爱可抵岁月漫长。”被原样照录；原剧情评论区的“十投零中”“你行你上”则保留为剧情吐槽。',
    quote: '热爱可抵岁月漫长。',
  },
  {
    id: 'net-phigros-caption',
    category: '互联网现场',
    difficulty: '进阶',
    prompt: 'v1.2 扩展包里那段《Phigros》高难录屏，原帖文案是什么？',
    options: ['热爱可抵岁月漫长。', '让时间倒流吧#phigros #流量', '清者自清', '我没惹你们任何人'],
    answer: 1,
    explanation: '原帖文案逐字照录为“让时间倒流吧#phigros #流量”。嘴上说“反正也不怎么玩了”，主页却留着一条《Chronomia》IN Lv.15 录屏。',
    quote: '让时间倒流吧#phigros #流量',
  },
  {
    id: 'net-lyrics-caption',
    category: '互联网现场',
    difficulty: '进阶',
    prompt: '蓝青色《顽疾》原声视频在扩展包里怎样处理“原文案”？',
    options: ['配上“成年人的世界，连崩溃都是静音的”', '照抄“热爱可抵岁月漫长”', '原帖没有文案，游戏内保持为空，只注明“原帖未配文案”', '小杨临时替它写了一句“深夜emo”'],
    answer: 2,
    explanation: '这条视频的原帖文案字段本来就是空的。扩展包不编、不借、不凑，界面只说明“原帖未配文案，只有这一版原声”。',
  },
  {
    id: 'net-basket-anchor',
    category: '互联网现场',
    difficulty: '进阶',
    prompt: '篮球原片插回主线时，接在哪一句原剧情之后？',
    options: ['“他懂什么了？他连烟都不会点。”', '“当晚，他发了一条打球视频。”', '“反正也不怎么玩了。”', '“我把游戏皮肤卖了。”'],
    answer: 1,
    explanation: '读完“当晚，他发了一条打球视频”后进入篮球插曲，收起手机后从“晚上十点半，牛皓轩发来一条 60 秒语音”继续，原变量和结局判定不动。',
  },
  {
    id: 'net-phigros-anchor',
    category: '互联网现场',
    difficulty: '进阶',
    prompt: '《Phigros》录屏插曲接在牛皓轩哪句话之后？',
    options: ['“当晚，他发了一条打球视频。”', '“我什么时候答应过你？”', '“反正也不怎么玩了。”', '“上 PDF。”'],
    answer: 2,
    explanation: '他说完“反正也不怎么玩了”，画面就切到他主页的《Phigros》高难录屏，随后小杨揭穿游戏号最后一百二卖给他自己的小号。',
  },
  {
    id: 'net-which-is-real',
    category: '互联网现场',
    difficulty: '入门',
    prompt: '扩展包三段影像里，哪一段是牛皓轩本人在球场拍摄的竖屏原片，并完整保留了 14 秒？',
    options: ['蓝青色深夜原声', '《Phigros》高难营业实录', '篮球场营业实录', '鞋店随手拍'],
    answer: 2,
    explanation: '篮球场营业实录来自你提供的篮球原片，720×1280 竖屏、14.28 秒全片保留，只做浏览器兼容转码。鞋店视频是更早的手机聊天事件，不算扩展包三段之一。',
  },
];

const QUESTION_MAP = new Map(EXAM_QUESTIONS.map((q) => [q.id, q]));

export function findExamQuestion(id: string): ExamQuestion | null {
  return QUESTION_MAP.get(id) ?? null;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

/** 每次测试：五个分类各抽 2 题，再从余下题里抽 2 题，共 12 题后打乱顺序。 */
export function buildExamPaper(random: () => number = Math.random): ExamQuestion[] {
  const picked: ExamQuestion[] = [];
  for (const category of EXAM_CATEGORIES) {
    const pool = shuffle(
      EXAM_QUESTIONS.filter((q) => q.category === category),
      random,
    );
    picked.push(...pool.slice(0, 2));
  }
  const rest = shuffle(
    EXAM_QUESTIONS.filter((q) => !picked.includes(q)),
    random,
  );
  for (const q of rest) {
    if (picked.length >= EXAM_SIZE) break;
    picked.push(q);
  }
  return shuffle(picked, random).slice(0, EXAM_SIZE);
}

export function getExamGrade(correct: number, total = EXAM_SIZE): ExamGrade {
  const ratio = total > 0 ? correct / total : 0;
  if (correct >= total && total > 0) {
    return {
      title: '牛学博士后',
      en: 'PROFESSOR OF NIU-OLOGY',
      verdict: '你不是懂牛主任，你简直是他脑内滤镜的源代码。建议小杨把《牛主任观察日记》主编位置让给你。',
      accent: '#ffd36e',
    };
  }
  if (ratio >= 5 / 6) {
    return {
      title: '牛学教授',
      en: 'NIU-OLOGY PROFESSOR',
      verdict: '他的每一层脑补你都能精准预判。小杨看了都要把笔记本递过来：下一任主编，就你了。',
      accent: '#ff91a7',
    };
  }
  if (ratio >= 2 / 3) {
    return {
      title: '护短科主任',
      en: 'DIRECTOR OF EXCUSES',
      verdict: '大部分时候你已经看透了他的自我攻略。偶尔失手，只是因为你还不习惯用牛主任的语法审题。',
      accent: '#7cd7ff',
    };
  }
  if (ratio >= 0.5) {
    return {
      title: '牛学在读研究生',
      en: 'NIU-OLOGY RESEARCHER',
      verdict: '基础扎实，但面对高阶脑补还要继续研读《牛主任观察日记》。至少现在，你不会再把正常对话当成心动信号。',
      accent: '#b6a2ff',
    };
  }
  if (ratio >= 1 / 3) {
    return {
      title: '正常人类观察员',
      en: 'CERTIFIED NORMAL HUMAN',
      verdict: '你开始摸到他的脑回路，只是偶尔还会用正常人的逻辑答题。别灰心，正常不是你的错。',
      accent: '#8be0c1',
    };
  }
  return {
    title: '反滤镜特级教师',
    en: 'ANTI-FILTER SPECIALIST',
    verdict: '恭喜，你的大脑没有被牛主任同化。答不对不是你不懂，是你太正常了——这种清醒，建议全班推广。',
    accent: '#ffd08a',
  };
}

export function evaluateExam(answers: ExamAnswer[]): ExamReport {
  let correct = 0;
  let streak = 0;
  let maxStreak = 0;
  const wrongIds: string[] = [];
  const catMap = new Map<ExamCategory, { correct: number; total: number }>();
  for (const ans of answers) {
    const q = QUESTION_MAP.get(ans.questionId);
    if (!q) continue;
    const bucket = catMap.get(q.category) ?? { correct: 0, total: 0 };
    bucket.total++;
    if (ans.selected === q.answer) {
      correct++;
      streak++;
      maxStreak = Math.max(maxStreak, streak);
      bucket.correct++;
    } else {
      streak = 0;
      wrongIds.push(q.id);
    }
    catMap.set(q.category, bucket);
  }
  const total = answers.length;
  return {
    total,
    correct,
    accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
    maxStreak,
    wrongIds,
    categories: EXAM_CATEGORIES.filter((c) => catMap.has(c)).map((category) => ({
      category,
      correct: catMap.get(category)!.correct,
      total: catMap.get(category)!.total,
    })),
    grade: getExamGrade(correct, total || EXAM_SIZE),
  };
}

export function answerLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

export function buildExamShareText(
  report: ExamReport,
  playerName: string,
  meta: { attemptNo: number; bestScore: number },
): string {
  const cats = report.categories.map((c) => `${c.category} ${c.correct}/${c.total}`).join(' · ');
  return [
    '《牛之恋》牛学水平测试 · 成绩诊断书',
    `考生：${playerName || '匿名牛学考生'}`,
    `成绩：${report.correct} / ${report.total}（正确率 ${report.accuracy}%）`,
    `牛学等级：${report.grade.title}`,
    `诊断：${report.grade.verdict}`,
    `最高连对：${report.maxStreak} 题｜本次错题：${report.wrongIds.length} 题｜历史最佳：${meta.bestScore}/${report.total}｜第 ${meta.attemptNo} 次测试`,
    `分类表现：${cats}`,
    '—— 他没变，是你越来越懂牛学了。',
  ].join('\n');
}
