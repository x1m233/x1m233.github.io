import type { EndingDef, GameConfig, ProfileData, VarValue } from '../../shared/types';
import { QUOTE_COLLECTION } from './quotes';

export interface DiagnosisStat {
  key: string;
  label: string;
  value: number;
  max: number;
  display: string;
  accent: string;
  percent: number;
}

export interface Diagnosis {
  playerName: string;
  endingId: string;
  endingTitle: string;
  endingNumber: number;
  endingTotal: number;
  kindLabel: string;
  quote: string;
  badge: string;
  verdict: string;
  phaseName: string;
  stats: DiagnosisStat[];
  endingsUnlocked: number;
  quotesUnlocked: number;
  quotesTotal: number;
}

const REPORT_COPY: Record<string, { badge: string; verdict: string }> = {
  e01: {
    badge: '钓系满级选手',
    verdict: '不主动、不拒绝、不负责。牛主任的进度条永远卡在“她是不是喜欢我”，而你的笑料每日稳定续费。',
  },
  e02: {
    badge: '带糖驯牛师',
    verdict: '糖是真的，刺也是真的。你没有把他洗白，只是把方向盘拧到了自己手里：先吃糖，扎到再说。',
  },
  e03: {
    badge: '心软急救对象',
    verdict: '糖衣吃太多，边界感告急。好在你还有闺蜜，能把你从牛主任的剧本里拽出来。下次别拿原谅当糖吃。',
  },
  e04: {
    badge: '公开处刑执行官',
    verdict: '他负责当众表白，你负责当众拒绝，闺蜜负责上 PDF。分工明确，效果拔群，牛主任当场社死。',
  },
  e05: {
    badge: '静音键持有人',
    verdict: '不吵不闹不搭台，拒绝、拉黑、转身就走。牛主任满肚子戏没处演，只能向空气申请加戏。',
  },
  e06: {
    badge: '顶级捧杀大师',
    verdict: '你负责把期待养到满格，他负责在官宣现场自己摔下来。他以为在养鱼，其实咬钩的一直是他。',
  },
  e07: {
    badge: '翻车幸存者',
    verdict: '鱼塘经营不善，牛主任反手造谣。证据救了你，心累也是真的——下次别陪他打加时赛。',
  },
  e08: {
    badge: '兄弟卡签发官',
    verdict: '他想要甜甜的恋爱，你给了他终身兄弟会员。爱情没谈成，义气先拉满：好兄弟，一辈子。',
  },
  e09: {
    badge: '塌房第一排观众',
    verdict: '你全程没出手，牛主任靠广撒网把自己送走。顶级处刑，是他亲自把刀递到所有人手里。',
  },
  e10: {
    badge: '鉴牛宗师',
    verdict: '五份黑料全部到齐，心动滤镜当场倒放。你把“自封男主角”送回现实：小丑竟是他自己。',
  },
};

const KIND_LABEL: Record<string, string> = {
  good: 'GOOD ENDING',
  normal: 'NORMAL ENDING',
  bad: 'BAD ENDING',
  hidden: 'HIDDEN ENDING',
};

const STAT_STYLE: Record<string, { accent: string; maxFallback: number }> = {
  delusion: { accent: '#ff8da5', maxFallback: 100 },
  clarity: { accent: '#8ed9ff', maxFallback: 100 },
  breakdown: { accent: '#ffc36e', maxFallback: 100 },
  evidence_count: { accent: '#f3d08b', maxFallback: 5 },
};

function phaseNameFor(config: GameConfig, vars: Record<string, VarValue>): string {
  const phases = config.phases;
  if (!phases?.list?.length) return '';
  const value = Number(vars[phases.stat] ?? 0);
  let name = phases.list[0]?.name ?? '';
  for (const p of phases.list) {
    if (value >= p.min) name = p.name;
  }
  return name;
}

export function buildDiagnosis(
  config: GameConfig,
  profile: ProfileData,
  ending: EndingDef,
  vars: Record<string, VarValue>,
  playerName: string,
): Diagnosis {
  const knownEndings = new Set(config.endings.map((e) => e.id));
  const knownQuotes = new Set(QUOTE_COLLECTION.map((q) => q.id));
  const endingIndex = config.endings.findIndex((e) => e.id === ending.id);
  const copy = REPORT_COPY[ending.id] ?? {
    badge: '牛学观察员',
    verdict: ending.desc || '故事停在了这里，但牛主任的传说还会继续。',
  };
  const stats: DiagnosisStat[] = Object.entries(STAT_STYLE).map(([key, style]) => {
    const def = config.vars[key];
    const value = Number(vars[key] ?? 0);
    const max = def?.max ?? style.maxFallback;
    const safeMax = max > 0 ? max : style.maxFallback;
    const clamped = Math.max(0, Math.min(safeMax, value));
    return {
      key,
      label: def?.label || key,
      value: clamped,
      max: safeMax,
      display: key === 'evidence_count' ? `${clamped} / ${safeMax}` : String(clamped),
      accent: style.accent,
      percent: Math.round((clamped / safeMax) * 100),
    };
  });
  return {
    playerName: playerName.trim() || config.player.defaultName || '同学',
    endingId: ending.id,
    endingTitle: ending.title,
    endingNumber: Math.max(0, endingIndex) + 1,
    endingTotal: config.endings.length,
    kindLabel: KIND_LABEL[ending.kind ?? ''] ?? 'ENDING',
    quote: ending.quote || '',
    badge: copy.badge,
    verdict: copy.verdict,
    phaseName: phaseNameFor(config, vars),
    stats,
    endingsUnlocked: new Set(profile.endings.filter((id) => knownEndings.has(id))).size,
    quotesUnlocked: new Set(profile.quotes.filter((id) => knownQuotes.has(id))).size,
    quotesTotal: QUOTE_COLLECTION.length,
  };
}

export function buildShareText(d: Diagnosis): string {
  const statText = d.stats.map((s) => `${s.label} ${s.display}`).join(' / ');
  return [
    '《牛之恋》结局诊断书',
    `玩家：${d.playerName}`,
    `结局：${d.endingTitle}`,
    `本局称号：${d.badge}`,
    `牛皓轩当前状态：${d.phaseName || '状态成谜'}`,
    `诊断：${d.verdict}`,
    `本局数值：${statText}`,
    `收集进度：结局 ${d.endingsUnlocked}/${d.endingTotal} · 牛言牛语 ${d.quotesUnlocked}/${d.quotesTotal}`,
    '—— 他说是心动，你说是不熟。',
  ].join('\n');
}
