/** 「牛言牛语」图鉴：在剧情里真正看到那句话时自动收录。 */
export interface QuoteEntry {
  id: string;
  source: string;
  quote: string;
  /** 剧情或手机结果中出现该片段时解锁 */
  match?: string;
  /** 或抵达指定结局时解锁 */
  ending?: string;
  /** 未解锁时给出的寻找方向 */
  hint: string;
}

export const QUOTE_COLLECTION: QuoteEntry[] = [
  {
    id: 'q01',
    source: '小杨 · 牛主任命名学',
    quote: '“我给他取了个代号，叫牛主任。理由：自我感觉过于良好，擅长开会，尤其擅长一个人开。”',
    match: '我给他取了个代号，叫牛主任',
    hint: '故事刚开场，小杨就为某人完成了学术命名。',
  },
  {
    id: 'q02',
    source: '脑内滤镜 · 捡球篇',
    quote: '“她捡起了我的球。她一定是注意我很久了。……她喜欢我。”',
    match: '她一定是注意我很久了',
    hint: '你只是顺手捡了个球，他的脑内已经响起了钢琴。',
  },
  {
    id: 'q03',
    source: '脑内滤镜 · 起名篇',
    quote: '“下一步就是交换微信、约饭、见家长。等一下，得先想好我们孩子的名字。”',
    match: '得先想好我们孩子的名字',
    hint: '你刚报完名字，他已经开始考虑下一代。',
  },
  {
    id: 'q04',
    source: '脑内滤镜 · 微笑篇',
    quote: '“她在对我笑。她害羞了。她默认了。她心里有我。”',
    match: '她默认了。她心里有我',
    hint: '有时候，一个礼貌的微笑就够了——在他的梦里。',
  },
  {
    id: 'q05',
    source: '小杨 · 深情批发学',
    quote: '“你知道牛主任的深情是批发的吗？”',
    match: '你知道牛主任的深情是批发的吗',
    hint: '当小杨开始研究他的聊天记录，金句就要出现了。',
  },
  {
    id: 'q06',
    source: '脑内滤镜 · 选鞋篇',
    quote: '“她连我妈的鞋都这么上心。这还不算喜欢我？这已经是半个儿媳妇了。”',
    match: '这已经是半个儿媳妇了',
    hint: '深夜，牛主任发来一条选鞋消息。认真回一次试试。',
  },
  {
    id: 'q07',
    source: '小杨 · 固定语录',
    quote: '“在吗”“睡了吗”“你觉得我这个人怎么样”',
    match: '目前排名前三的是',
    hint: '小杨整理了一张手绘表格，上面是他的固定开场白。',
  },
  {
    id: 'q08',
    source: '牛皓轩 · 学业规划',
    quote: '“那更好。我们强强联合，以后孩子学习不用愁。”',
    match: '以后孩子学习不用愁',
    hint: '某些人聊着聊着，连下一代的教育问题都安排上了。',
  },
  {
    id: 'q09',
    source: '牛主任 · 官宣作战计划',
    quote: '“17:30 牛皓轩就位；17:32 音乐起；17:35 你出现；17:36 他念稿；17:38 你感动落泪；17:39 拥抱；17:40 发抖音官宣。”',
    match: '17:35 你出现',
    hint: '翻到那份《5·20 官宣作战计划》，每一分钟都安排得很满。',
  },
  {
    id: 'q10',
    source: '匿名同学C · 预制文学',
    quote: '“官宣预备？预制的吧。”',
    match: '官宣预备？预制的吧',
    hint: '牛主任的“官宣预备”连发三弹后，评论区有人精准总结。',
  },
  {
    id: 'q11',
    source: '恋爱线 · 香皂花',
    quote: '“花是香皂的，记得洗手。”',
    match: '花是香皂的，记得洗手',
    hint: '恋爱线里收到花时，记得看清它到底是什么做的。',
  },
  {
    id: 'q12',
    source: '恋爱线 · 写作业',
    quote: '“她让我写作业，我写了。她心里有我。”',
    match: '她让我写作业，我写了',
    hint: '恋爱线里，连一张数学卷子都能被他读出别样深意。',
  },
  {
    id: 'q13',
    source: '小杨 · 正面质问',
    quote: '“你被拒绝以后骂我那句‘给脸不要脸’，你见过多少女生？给我报个数。”',
    match: '你见过多少女生？给我报个数',
    hint: '恋爱线里，小杨会当面把旧账翻出来问个明白。',
  },
  {
    id: 'q14',
    source: '结局 · 好兄弟一辈子',
    quote: '“啊？我一直把你当兄弟啊！”',
    ending: 'e08',
    hint: '有一条路不谈恋爱，只发卡——还是终身会员制。',
  },
  {
    id: 'q15',
    source: '结局 · 当众处刑',
    quote: '“上 PDF。”',
    ending: 'e04',
    hint: '拒绝线走到最热闹的那一版，闺蜜会掏出她的秘密武器。',
  },
  {
    id: 'q16',
    source: '结局 · 现实之镜',
    quote: '“本故事中所有‘她也好喜欢我’的心动滤镜，均为牛皓轩个人脑补。”',
    ending: 'e10',
    hint: '集齐五份黑料，再送他一面照妖镜。',
  },
];

export function quotesInText(text: string): QuoteEntry[] {
  if (!text) return [];
  return QUOTE_COLLECTION.filter((q) => !!q.match && text.includes(q.match));
}

export function quotesForEnding(id: string): QuoteEntry[] {
  return QUOTE_COLLECTION.filter((q) => q.ending === id);
}
