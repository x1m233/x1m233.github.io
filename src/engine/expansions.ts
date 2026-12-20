/**
 * 番外扩展包 · 牛主任的互联网现场
 *
 * 原有剧本文件不做任何修改：每个插曲声明一个「原剧情句子」作为锚点，
 * 引擎在读完该句、即将继续下一句之前暂停主线，播完插曲再回到同一个 pc。
 */
export interface ExpansionDef {
  id: 'basketball' | 'lyrics' | 'phigros';
  order: number;
  title: string;
  subtitle: string;
  chapter: string;
  /** 原剧情中一句唯一台词/旁白；读完这一句后触发插曲 */
  anchorText: string;
  video: string;
  poster: string;
  /** 原帖文案照录；空字符串表示原帖没有文案 */
  caption: string;
  account: string;
  postMeta: string;
  clipLabel: string;
  aspect: 'portrait' | 'landscape';
  accent: string;
  accentSoft: string;
  /** 扩展包新增的引导旁白，不写入原剧情文件 */
  leadIn: string;
  /** 扩展包新增的吐槽/补充，只属于番外 */
  reaction: string;
  hubBlurb: string;
}

export const EXPANSIONS: ExpansionDef[] = [
  {
    id: 'basketball',
    order: 1,
    title: '热爱可抵岁月漫长',
    subtitle: '篮球场营业实录',
    chapter: '第二章 · 牛牛的自我修养',
    anchorText: '当晚，他发了一条打球视频。',
    video: '/assets/expansions/videos/basketball.mp4',
    poster: '/assets/expansions/posters/basketball.webp',
    caption: '热爱可抵岁月漫长。',
    account: '历历在目',
    postMeta: '牛皓轩的抖音现场 · 本尊原片',
    clipLabel: '篮球原片 · 14″ · 一刀未剪',
    aspect: 'portrait',
    accent: '#ff8aa4',
    accentSoft: 'rgba(255, 138, 164, 0.18)',
    leadIn: '你点开了他刚发的那条视频。',
    reaction: '原剧情评论区：“牛主任，十投零中”“最后那个球差点砸到人家同学”“[捂脸]”。他回复：“你行你上。”',
    hubBlurb: '全片唯一指定篮球营业现场。他说热爱可抵岁月漫长，篮球说先看看今天手感。',
  },
  {
    id: 'lyrics',
    order: 2,
    title: '四周越热闹越孤零零',
    subtitle: '蓝青色深夜原声 ·《顽疾》',
    chapter: '第二章 · 滤镜裂痕',
    anchorText: '他懂什么了？他连烟都不会点。别笑了，呛着了。',
    video: '/assets/expansions/videos/lyrics.mp4',
    poster: '/assets/expansions/posters/lyrics.webp',
    caption: '',
    account: '历历在目',
    postMeta: '原帖没有文案 · 原声标注为「历历在目创作的原声」',
    clipLabel: '副歌节选 · 15″ · 原帖无文案',
    aspect: 'landscape',
    accent: '#6fe3f2',
    accentSoft: 'rgba(111, 227, 242, 0.18)',
    leadIn: '小杨：“别急，他还有更投入的。你听这条，文案一个字都没写。”',
    reaction: '小杨：“文案一个字没写，歌词倒是比他本人诚实。”',
    hubBlurb: '蓝青色的歌词、十五秒的副歌、一个字都没配的文案。越热闹越孤零零，深夜营业痕迹拉满。',
  },
  {
    id: 'phigros',
    order: 3,
    title: '让时间倒流吧',
    subtitle: '《Phigros》高难营业实录',
    chapter: '第三章 · 滤镜裂痕',
    anchorText: '反正也不怎么玩了。',
    video: '/assets/expansions/videos/phigros.mp4',
    poster: '/assets/expansions/posters/phigros.webp',
    caption: '让时间倒流吧#phigros #流量',
    account: '历历在目',
    postMeta: '《Chronomia》IN Lv.15 · 原帖视频节选',
    clipLabel: '音游高难片段 · 12″ · 横屏录屏',
    aspect: 'landscape',
    accent: '#ffd36e',
    accentSoft: 'rgba(255, 211, 110, 0.18)',
    leadIn: '小杨：“他说不怎么玩了？那你解释一下他主页这条《Phigros》是什么。”',
    reaction: '小杨：“手速不错。可惜这份上进心只出现在音游里。”',
    hubBlurb: '嘴上“反正也不怎么玩了”，主页却留着一条高难音游录屏。配文：让时间倒流吧。',
  },
];

export function findExpansion(id: string | null | undefined): ExpansionDef | null {
  if (!id) return null;
  return EXPANSIONS.find((e) => e.id === id) ?? null;
}
