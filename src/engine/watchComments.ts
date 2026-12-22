/** v1.4 小杨陪看弹幕：只根据当前显示的原文触发新吐槽，不改原剧情、变量或存档。 */
export interface WatchCommentDef {
  match: string;
  speaker: '小杨' | '阿凯' | '前排弹幕';
  text: string;
  tone: 'snark' | 'tea' | 'shout' | 'serious';
}

export const WATCH_COMMENTS: WatchCommentDef[] = [
  { match: '她一定是注意我很久了', speaker: '小杨', text: '开始了开始了，四十集青春偶像剧第一集。', tone: 'tea' },
  { match: '我给他取了个代号，叫牛主任', speaker: '小杨', text: '代号我取的，版权费记得结一下。', tone: 'snark' },
  { match: '得先想好我们孩子的名字', speaker: '小杨', text: '哥，你连人家名字才刚知道！', tone: 'shout' },
  { match: '小卖部是我家开的', speaker: '阿凯', text: '嘴硬界年度金奖，先颁给牛主任。', tone: 'tea' },
  { match: '半个儿媳妇', speaker: '小杨', text: '阿姨：我什么时候多了个儿媳妇？', tone: 'shout' },
  { match: '这是兄弟情吗？不，这是打情骂俏', speaker: '小杨', text: '你叫他牛哥，他当场给自己升辈分。', tone: 'snark' },
  { match: '我整理了一下牛主任的固定语录', speaker: '小杨', text: '表格在手，牛学我有。', tone: 'tea' },
  { match: '你知道牛主任的深情是批发的吗', speaker: '小杨', text: '批发价，包邮，不退不换。', tone: 'snark' },
  { match: '物理意义上的作秀', speaker: '阿凯', text: '扫把：这锅我不背。', tone: 'tea' },
  { match: '成年人的世界，连崩溃都是静音的', speaker: '小杨', text: '静音？你先把那根烟点着再说。', tone: 'snark' },
  { match: '他连烟都不会点', speaker: '小杨', text: '这句吐槽我记下了，下次牛学考试划重点。', tone: 'tea' },
  { match: '她怕我吃不饱', speaker: '小杨', text: '她怕你吃太多吧，牛主任。', tone: 'snark' },
  { match: '她心里有我', speaker: '小杨', text: '又是这句，滤镜厚度突破天际。', tone: 'shout' },
  { match: '以后孩子学习不用愁', speaker: '阿凯', text: '孩子：我还没出生，先别安排我。', tone: 'tea' },
  { match: '我什么时候答应过你', speaker: '小杨', text: '问得好，我也想知道。', tone: 'snark' },
  { match: '兄弟卡终身会员', speaker: '阿凯', text: '绝版卡，不支持升级，不设退款。', tone: 'tea' },
  { match: '我把游戏皮肤卖了', speaker: '小杨', text: '停机保号，为爱变现，泪目。', tone: 'snark' },
  { match: '反正也不怎么玩了', speaker: '小杨', text: '那主页那条 Phigros 是谁发的？', tone: 'shout' },
  { match: '买家还是他自己小号', speaker: '阿凯', text: '左手倒右手，还觉得自己为爱牺牲。', tone: 'tea' },
  { match: '我天天给你发消息', speaker: '阿凯', text: '你那叫消息轰炸，不叫深情。', tone: 'serious' },
  { match: '我每次进球都朝你那边比手势', speaker: '小杨', text: '可你上学期十七投一中啊。', tone: 'snark' },
  { match: '上 PDF', speaker: '小杨', text: '来了来了，高清版，人人有份。', tone: 'shout' },
  { match: '熟透了。不用我们动手', speaker: '小杨', text: '这瓜自己熟的，真不关我们的事。', tone: 'tea' },
  { match: '本故事中所有', speaker: '小杨', text: '滤镜碎了，哐当一声。', tone: 'serious' },
  { match: '你这种女的我见多了', speaker: '小杨', text: '原话存档，一字不改。大家都听见了。', tone: 'serious' },
  { match: '正在考验我', speaker: '小杨', text: '姐妹们，这不叫深情，这叫自我攻略。', tone: 'tea' },
];

export function findWatchComment(text: string): WatchCommentDef | null {
  if (!text) return null;
  return WATCH_COMMENTS.find((c) => text.includes(c.match)) ?? null;
}
