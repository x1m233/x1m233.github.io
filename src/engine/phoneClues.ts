/** v1.4 牛主任的手机考古：8 个 App、20 条可发现线索。 */
export type ClueBlock =
  | { type: 'text'; label?: string; text: string }
  | { type: 'bubble'; from: string; text: string; mine?: boolean }
  | { type: 'query'; text: string; time?: string }
  | { type: 'stat'; label: string; value: string }
  | { type: 'image'; src: string; caption?: string };

export interface PhoneClue {
  id: string;
  title: string;
  subtitle: string;
  blocks: ClueBlock[];
  reaction: string;
}

export interface PhoneAppDef {
  id: string;
  name: string;
  icon: string;
  accent: string;
  accent2: string;
  subtitle: string;
  items: PhoneClue[];
}

export const PHONE_APPS: PhoneAppDef[] = [
  {
    id: 'notes',
    name: '备忘录',
    icon: '记',
    accent: '#ffd36e',
    accent2: '#ffaa72',
    subtitle: '他觉得自己很会规划',
    items: [
      {
        id: 'notes-plan',
        title: '官宣作战计划 v17',
        subtitle: '最后修改：今天 02:13',
        blocks: [
          { type: 'text', label: '版本记录', text: 'v1 → v17：删掉“她说好”，改成“预祝成功”；新增“如果她临时拒绝，一定是害羞”。' },
          { type: 'text', label: '最终流程', text: '17:30 牛皓轩就位\n17:35 她感动落泪\n17:40 发抖音：成功了' },
          { type: 'text', label: '待办', text: '练习单膝下跪（注意裤子）；准备纸巾（给她擦眼泪）；确认她当天有没有空。' },
        ],
        reaction: '小杨：改到第十七版，唯一没写的预案是——她真的拒绝怎么办。',
      },
      {
        id: 'notes-apology',
        title: '道歉草稿（未发送）',
        subtitle: '共 14 版 · 已发送 0 次',
        blocks: [
          { type: 'text', text: '第 1 版：对不起，我不该那么说。' },
          { type: 'text', text: '第 3 版：其实你也有问题。' },
          { type: 'text', text: '第 7 版：行吧，是我语气重了，但你……' },
          { type: 'text', text: '第 14 版：算了，写了你也不会懂。' },
          { type: 'text', label: '最后保存于', text: '02:41。光标在最后一行闪了很久，后面什么都没有。' },
        ],
        reaction: '小杨：删掉“其实你也有问题”就算成功一半了。可惜他连第一步都舍不得。',
      },
      {
        id: 'notes-cool',
        title: '高冷男神语录（备用）',
        subtitle: '已收藏 59 条',
        blocks: [
          { type: 'text', text: '“嗯。”“哦。”“随你。”“别多想。”\n使用说明：每条不超过两个字，显得深沉。' },
          { type: 'text', label: '特别备注', text: '对她不能用，她会当真。' },
        ],
        reaction: '小杨：原来他自己知道啊。',
      },
    ],
  },
  {
    id: 'alt',
    name: '小号草稿箱',
    icon: '草',
    accent: '#ff8fa9',
    accent2: '#ff5d88',
    subtitle: '轩少不emo 的深夜文件',
    items: [
      {
        id: 'alt-preview',
        title: '官宣预备·第 18 弹',
        subtitle: '仅自己可见 · 未发送',
        blocks: [
          { type: 'text', text: '今天她路过我身边，脚步比昨天慢了 0.5 秒。她一定是在等我开口。' },
          { type: 'text', label: '配图已选', text: '侧脸、窗边、手插兜。' },
          { type: 'text', label: '文案暂定', text: '“有些等待，不必说出口。”' },
        ],
        reaction: '阿凯：兄弟，0.5 秒是怎么量出来的？你拿秒表蹲走廊了？',
      },
      {
        id: 'alt-reject',
        title: '《如果她拒绝我》100 种可能',
        subtitle: '已写 37 条 · 还在增加',
        blocks: [
          { type: 'text', text: '01 她在欲擒故纵\n02 她在考验我的真心\n03 她怕自己太喜欢我\n……\n37 她今天心情不好，不是拒绝。' },
          { type: 'text', label: '总结', text: '总之，没有一种可能是真的不喜欢我。' },
        ],
        reaction: '小杨：这不是可能性清单，这是自我安慰的一百种写法。',
      },
      {
        id: 'alt-reborn',
        title: '轩少转生计划',
        subtitle: '小号改名记录',
        blocks: [
          { type: 'text', label: '第一世', text: '轩少不emo —— 签名：懂我的人，自然会懂。' },
          { type: 'text', label: '第二世', text: '轩少要静一静 —— 签名：清者自清。' },
          { type: 'text', label: '第三世', text: '轩少重新出发 —— 签名：时间会证明。' },
          { type: 'text', label: '第四世', text: '普通高中生小牛（审核中）' },
        ],
        reaction: '小杨：转生速度比游戏角色复活还快。',
      },
    ],
  },
  {
    id: 'broGroup',
    name: '兄弟群',
    icon: '群',
    accent: '#7fe0b0',
    accent2: '#3da98b',
    subtitle: '牛哥脱单作战群（8）',
    items: [
      {
        id: 'group-strategy',
        title: '群聊：牛哥的军师团',
        subtitle: '99+ 条新消息',
        blocks: [
          { type: 'bubble', from: '兄弟A', text: '牛哥，她今天看你了吗' },
          { type: 'bubble', from: '牛皓轩', text: '看了，三次。', mine: true },
          { type: 'bubble', from: '阿凯', text: '两次是在看公告栏吧……' },
          { type: 'bubble', from: '牛皓轩', text: '你不懂，那叫余光。', mine: true },
          { type: 'bubble', from: '兄弟B', text: '牛哥下颚线今天绷得不错' },
          { type: 'bubble', from: '牛皓轩', text: '基操。', mine: true },
        ],
        reaction: '阿凯：我作证，公告栏那天贴的是月考光荣榜。',
      },
      {
        id: 'group-secret',
        title: '反牛学研讨小组（4）',
        subtitle: '没有牛主任 · 4 人在线',
        blocks: [
          { type: 'bubble', from: '小杨', text: 'PDF 备份了吗' },
          { type: 'bubble', from: '阿凯', text: '三份，网盘一份，U 盘一份。' },
          { type: 'bubble', from: '匿名同学', text: '他刚又在群里说“她心里有我”。' },
          { type: 'bubble', from: '小杨', text: '存档，编号 +1。' },
        ],
        reaction: '小杨：这个群名他要是看见，能当场写八千字小作文。',
      },
    ],
  },
  {
    id: 'search',
    name: '搜索记录',
    icon: '搜',
    accent: '#79d8ff',
    accent2: '#5e8ff0',
    subtitle: '浏览器不会说谎',
    items: [
      {
        id: 'search-midnight',
        title: '凌晨两点的搜索记录',
        subtitle: '02:07 — 02:46',
        blocks: [
          { type: 'query', text: '女生回嗯是什么意思', time: '02:07' },
          { type: 'query', text: '她说随便吃什么到底是吃什么', time: '02:13' },
          { type: 'query', text: '如何不经意地出现在她面前', time: '02:21' },
          { type: 'query', text: '偶遇多少次算缘分', time: '02:28' },
          { type: 'query', text: '校服怎么穿显肩宽', time: '02:35' },
          { type: 'query', text: '被已读不回多久可以再发一条', time: '02:46' },
        ],
        reaction: '小杨：两点四十六还在查“被已读不回”，看把孩子急的。',
      },
      {
        id: 'search-after',
        title: '被拒后的搜索记录',
        subtitle: '最近删除 · 已恢复',
        blocks: [
          { type: 'query', text: '被拒绝后还能做朋友吗' },
          { type: 'query', text: '怎么让她后悔拒绝我' },
          { type: 'query', text: '前脚拒绝后脚发朋友圈什么意思' },
          { type: 'query', text: '如何假装不在乎其实很在乎' },
          { type: 'query', text: '小作文多少字对方会看完' },
        ],
        reaction: '阿凯：建议搜索引擎直接给他推《尊重他人意愿入门》。',
      },
    ],
  },
  {
    id: 'gallery',
    name: '相册回收站',
    icon: '图',
    accent: '#c9a6ff',
    accent2: '#9a7bf0',
    subtitle: '已删除 37 项 · 可恢复',
    items: [
      {
        id: 'gallery-burst',
        title: '对镜比耶 37 连拍',
        subtitle: '保留最后一张 · 其余已删',
        blocks: [
          { type: 'image', src: '/assets/images/title/e_polaroid.webp', caption: '第 37 张 · 最终入选' },
          { type: 'text', text: '精选理由：这张下颌线最清楚，发丝弧度也刚好。实际拍了四十分钟，从 37 张里挑出 1 张。' },
        ],
        reaction: '小杨：剩下 36 张呢？他说全进回收站了，一张都舍不得永久删除。',
      },
      {
        id: 'gallery-official',
        title: '未发出的官宣照片',
        subtitle: '草稿 · 仅自己可见',
        blocks: [
          { type: 'image', src: '/assets/images/title/e_hero.webp', caption: '修图时长：30 分钟' },
          { type: 'text', text: '原定文案：“从今天起，请多指教。”\n主要修了头顶那撮没压下去的头发。后来发现根本没人问，就没发。' },
        ],
        reaction: '阿凯：他连官宣照都拍好了，只是女主角还没收到通知。',
      },
      {
        id: 'gallery-reply',
        title: '截图：“嗯”',
        subtitle: '收藏夹置顶',
        blocks: [
          { type: 'bubble', from: '你', text: '嗯' },
          { type: 'text', label: '截图备注', text: '“她回了！虽然只有一个字，但句号都没有，说明还在回味。”' },
        ],
        reaction: '小杨：姐妹，你只是礼貌回了一个“嗯”。',
      },
    ],
  },
  {
    id: 'calendar',
    name: '日历提醒',
    icon: '历',
    accent: '#ffb46f',
    accent2: '#ff7f78',
    subtitle: '他的纪念日比校历还满',
    items: [
      {
        id: 'calendar-520',
        title: '5·20 倒数提醒',
        subtitle: '提前 110 天开始准备',
        blocks: [
          { type: 'stat', label: '距离官宣', value: '还有 110 天' },
          { type: 'text', label: '今日任务', text: '练下颚线 / 背表白稿 / 看她三眼（不能太明显）' },
          { type: 'text', label: '阶段计划', text: '倒计时 60 天：练开场白。\n倒计时 30 天：买香皂花。\n倒计时 1 天：再次确认她那天有没有空。' },
        ],
        reaction: '小杨：排得比期末复习还细，就是没排“如果她说不”。',
      },
      {
        id: 'calendar-anniv',
        title: '他的秘密纪念日',
        subtitle: '全年无休 · 仅自己可见',
        blocks: [
          { type: 'text', text: '9 月 3 日：第一次对视纪念日（她在看公告栏）' },
          { type: 'text', text: '9 月 4 日：第一次说“借过”纪念日' },
          { type: 'text', text: '9 月 6 日：她对我笑纪念日（实际：礼貌微笑）' },
          { type: 'text', text: '9 月 8 日：她连续第 5 天出现在我生命里纪念日（因为同一所学校）' },
        ],
        reaction: '阿凯：照这个算法，全年级每天都在跟他约会。',
      },
    ],
  },
  {
    id: 'douyin',
    name: '抖音创作者后台',
    icon: '抖',
    accent: '#ff8fa4',
    accent2: '#65dbe8',
    subtitle: '数据不会陪他演戏',
    items: [
      {
        id: 'douyin-basket',
        title: '作品数据：篮球原片',
        subtitle: '近 7 天 · 原帖文案照录',
        blocks: [
          { type: 'stat', label: '播放', value: '1.2 万' },
          { type: 'stat', label: '点赞', value: '328' },
          { type: 'stat', label: '评论', value: '96' },
          { type: 'stat', label: '收藏', value: '41' },
          { type: 'text', label: '原帖文案', text: '热爱可抵岁月漫长。' },
          { type: 'text', label: '热评第一', text: '牛主任，十投零中。作者回复：你行你上。' },
        ],
        reaction: '小杨：播放量最高的不是进球，是没进的那一球。',
      },
      {
        id: 'douyin-drafts',
        title: '草稿箱：深情视频',
        subtitle: '18 个版本 · 均未发布',
        blocks: [
          { type: 'text', text: '对着镜头练习《我不在乎了》第 1 版到第 18 版。' },
          { type: 'text', label: '第 18 版文案', text: '“真的不在乎了。”' },
          { type: 'text', label: '重录原因', text: '眼神太在乎。' },
        ],
        reaction: '小杨：不在乎了还录十八遍，嘴比下颚线还硬。',
      },
      {
        id: 'douyin-fans',
        title: '粉丝画像',
        subtitle: '后台数据 · 牛家军',
        blocks: [
          { type: 'stat', label: '粉丝总数', value: '4 人' },
          { type: 'stat', label: '榜一大哥', value: '阿凯 · 累计 1 元' },
          { type: 'text', text: '核心成员：阿凯（小号）、卖减肥药的、他自己、表弟（小学）。' },
          { type: 'text', label: '近 30 天最常访问', text: '阿凯的小号（98%）—— 他说是在做反诈观察。' },
        ],
        reaction: '阿凯：我那是怕他哪天又发癫，提前留证据。',
      },
    ],
  },
  {
    id: 'shop',
    name: '购物车',
    icon: '买',
    accent: '#7de5c0',
    accent2: '#3dbd9f',
    subtitle: '为爱消费（自认为）',
    items: [
      {
        id: 'shop-cart',
        title: '备战 5·20 购物车',
        subtitle: '已收藏 23 件 · 待付款',
        blocks: [
          { type: 'text', label: '已选清单', text: '香皂玫瑰花束 ×1（香气持久，可洗手）\n手持扩音器 ×1（粉白配色，音量待调低）\n“嫂子好”灯牌定制 ×20\n荧光棒 ×50\n速效救心丸 ×1（备用）' },
        ],
        reaction: '小杨：灯牌 20 个？他到底想感动谁，还是想给自己开演唱会？',
      },
      {
        id: 'shop-bills',
        title: '为爱消费账单',
        subtitle: '本月支出 · 已自动分类',
        blocks: [
          { type: 'stat', label: '豆浆', value: '两杯（一杯拍照用）' },
          { type: 'stat', label: '奶茶', value: '第二杯半价，她没喝' },
          { type: 'stat', label: '暖手宝', value: '三档调温，花掉卖号 120 元' },
          { type: 'stat', label: '香皂花', value: '19.9 元' },
          { type: 'text', label: '备注', text: '游戏账号估值 2000 元，实际成交 120 元，买家：他自己的小号。' },
        ],
        reaction: '阿凯：这张资产负债表看得我心疼，主要是心疼那 120。',
      },
    ],
  },
];

export const PHONE_CLUE_COUNT = PHONE_APPS.reduce((n, app) => n + app.items.length, 0);

export function findPhoneApp(id: string | null | undefined): PhoneAppDef | null {
  if (!id) return null;
  return PHONE_APPS.find((a) => a.id === id) ?? null;
}

export function isPhoneClue(id: string): boolean {
  return PHONE_APPS.some((app) => app.items.some((item) => item.id === id));
}
