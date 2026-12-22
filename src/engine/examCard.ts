import {
  CARD_H,
  CARD_SANS,
  CARD_SERIF,
  CARD_W,
  drawLinesCentered,
  roundRect,
  wrapLines,
} from './shareCard';
import type { ExamReport } from './niuExam';

export interface ExamCardMeta {
  playerName: string;
  attemptNo: number;
  bestScore: number;
  wrongBookCount: number;
}

const CATEGORY_ACCENTS = ['#ff8da5', '#ffd36e', '#86d9ff', '#c4a7ff', '#7de5c0'];

/** 生成 1080×1440 的「牛学水平测试 · 成绩诊断书」PNG。 */
export function renderExamCard(report: ExamReport, meta: ExamCardMeta): string {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持生成成绩诊断书');

  const W = CARD_W;
  const H = CARD_H;
  const accent = report.grade.accent;

  // 深夜考场：墨紫 → 酒红 → 墨黑，配两团柔光。
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#29122f');
  bg.addColorStop(0.46, '#1b0b1d');
  bg.addColorStop(1, '#0d060b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const topGlow = ctx.createRadialGradient(880, 120, 20, 880, 120, 680);
  topGlow.addColorStop(0, 'rgba(226, 78, 121, 0.3)');
  topGlow.addColorStop(0.48, 'rgba(150, 44, 102, 0.12)');
  topGlow.addColorStop(1, 'rgba(150, 44, 102, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H);

  const lowGlow = ctx.createRadialGradient(80, 1300, 10, 80, 1300, 640);
  lowGlow.addColorStop(0, 'rgba(255, 180, 104, 0.13)');
  lowGlow.addColorStop(1, 'rgba(255, 180, 104, 0)');
  ctx.fillStyle = lowGlow;
  ctx.fillRect(0, 0, W, H);

  // 装饰同心圆与斜线。
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 229, 193, 0.05)';
  ctx.lineWidth = 2;
  for (const r of [270, 380, 500]) {
    ctx.beginPath();
    ctx.arc(1030, 40, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 229, 193, 0.035)';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(-100 + i * 52, H + 30);
    ctx.lineTo(150 + i * 52, 810);
    ctx.stroke();
  }
  ctx.restore();

  // 双层金线边框。
  ctx.strokeStyle = 'rgba(243, 207, 143, 0.62)';
  ctx.lineWidth = 3;
  roundRect(ctx, 44, 44, W - 88, H - 88, 48);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(243, 207, 143, 0.17)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 60, 60, W - 120, H - 120, 38);
  ctx.stroke();

  // 四角星。
  ctx.fillStyle = 'rgba(255, 220, 165, 0.72)';
  ctx.font = `400 34px ${CARD_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [x, y] of [
    [92, 92],
    [W - 92, 92],
    [92, H - 92],
    [W - 92, H - 92],
  ]) {
    ctx.fillText('✦', x, y);
  }

  // 顶部品牌、考生。
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#efd09c';
  ctx.font = `700 28px ${CARD_SANS}`;
  ctx.fillText('MOO PICTURES  ·  牛学水平测试', 94, 92);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 238, 224, 0.72)';
  ctx.font = `500 28px ${CARD_SANS}`;
  ctx.fillText(`考生 · ${meta.playerName || '匿名牛学考生'}`, W - 94, 92);

  // 诊断书胶囊标题。
  ctx.textAlign = 'center';
  ctx.font = `700 26px ${CARD_SANS}`;
  const pillText = 'NIU STUDIES EXAM  ·  成绩诊断书';
  const pillW = Math.max(420, ctx.measureText(pillText).width + 76);
  roundRect(ctx, (W - pillW) / 2, 144, pillW, 54, 27);
  ctx.fillStyle = 'rgba(255, 154, 177, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 175, 193, 0.44)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffbcc8';
  ctx.fillText(pillText, W / 2, 159);

  // 分数光环。
  const cx = W / 2;
  const cy = 382;
  const radius = 125;
  ctx.strokeStyle = 'rgba(255, 241, 222, 0.1)';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  if (report.accuracy > 0) {
    const end = -Math.PI / 2 + Math.PI * 2 * (Math.max(0, Math.min(100, report.accuracy)) / 100);
    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -Math.PI / 2, end);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 242, 225, 0.045)';
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 21, 0, Math.PI * 2);
  ctx.fill();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 236, 218, 0.62)';
  ctx.font = `700 23px ${CARD_SANS}`;
  ctx.fillText('答 对 题 数', cx, cy - 58);

  // 分数：大号答对数 + 小号分母。
  const numText = String(report.correct);
  const denText = ` / ${report.total}`;
  ctx.font = `900 98px ${CARD_SANS}`;
  const nw = ctx.measureText(numText).width;
  ctx.font = `700 46px ${CARD_SANS}`;
  const dw = ctx.measureText(denText).width;
  const sx = cx - (nw + dw) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff4e4';
  ctx.font = `900 98px ${CARD_SANS}`;
  ctx.fillText(numText, sx, cy + 2);
  ctx.fillStyle = accent;
  ctx.font = `700 46px ${CARD_SANS}`;
  ctx.fillText(denText, sx + nw, cy + 16);

  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = `700 25px ${CARD_SANS}`;
  ctx.fillText(`正确率 ${report.accuracy}%`, cx, cy + 72);

  // 牛学等级。
  ctx.textBaseline = 'top';
  ctx.font = `900 82px ${CARD_SERIF}`;
  const gradeGradient = ctx.createLinearGradient(220, 542, 860, 625);
  gradeGradient.addColorStop(0, '#fff4dc');
  gradeGradient.addColorStop(0.52, accent);
  gradeGradient.addColorStop(1, '#ff9faf');
  ctx.fillStyle = gradeGradient;
  ctx.fillText(report.grade.title, cx, 538);

  ctx.fillStyle = 'rgba(255, 236, 214, 0.6)';
  ctx.font = `700 23px ${CARD_SANS}`;
  ctx.fillText(report.grade.en.split('').join(' '), cx, 636);

  // 诊断结论。
  ctx.fillStyle = '#f5dfd7';
  ctx.font = `500 37px ${CARD_SANS}`;
  const verdictLines = wrapLines(ctx, report.grade.verdict, 842, true).slice(0, 3);
  const verdictEnd = drawLinesCentered(ctx, verdictLines, cx, 690, 57);

  // 分隔线。
  const dividerY = Math.min(898, Math.max(868, verdictEnd + 18));
  ctx.strokeStyle = 'rgba(243, 208, 139, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(250, dividerY);
  ctx.lineTo(W / 2 - 34, dividerY);
  ctx.moveTo(W / 2 + 34, dividerY);
  ctx.lineTo(W - 250, dividerY);
  ctx.stroke();
  ctx.fillStyle = '#f3d08b';
  ctx.font = `400 31px ${CARD_SANS}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText('♥', W / 2, dividerY);

  // 分类表现。
  const statsTop = 922;
  const statsX = 90;
  const statsW = W - 180;
  const statsH = 250;
  roundRect(ctx, statsX, statsTop, statsW, statsH, 28);
  ctx.fillStyle = 'rgba(255, 241, 229, 0.055)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(243, 208, 139, 0.2)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 236, 218, 0.62)';
  ctx.font = `700 24px ${CARD_SANS}`;
  ctx.fillText('分 类 表 现', statsX + 28, statsTop + 20);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#f3d08b';
  ctx.fillText(`最高连对 ${report.maxStreak} 题`, statsX + statsW - 28, statsTop + 20);

  report.categories.forEach((c, i) => {
    const rowY = statsTop + 67 + i * 35;
    const color = CATEGORY_ACCENTS[i % CATEGORY_ACCENTS.length]!;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0d5cc';
    ctx.font = `600 25px ${CARD_SANS}`;
    ctx.fillText(c.category, statsX + 30, rowY);

    const barX = statsX + 202;
    const barW = 426;
    roundRect(ctx, barX, rowY + 9, barW, 11, 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.fill();
    const ratio = c.total > 0 ? c.correct / c.total : 0;
    if (ratio > 0) {
      roundRect(ctx, barX, rowY + 9, Math.max(10, barW * ratio), 11, 6);
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = color;
    ctx.font = `800 25px ${CARD_SANS}`;
    ctx.fillText(`${c.correct} / ${c.total}`, statsX + statsW - 28, rowY);
  });

  // 四个小指标。
  const miniTop = 1193;
  const miniH = 84;
  const gap = 14;
  const miniW = (statsW - gap * 3) / 4;
  const mini = [
    { label: '历史最佳', value: `${Math.max(meta.bestScore, report.correct)} / ${report.total}` },
    { label: '本次错题', value: `${report.wrongIds.length} 题` },
    { label: '错题本', value: `${meta.wrongBookCount} 题` },
    { label: '测试次数', value: `第 ${meta.attemptNo} 次` },
  ];
  mini.forEach((item, i) => {
    const x = statsX + i * (miniW + gap);
    roundRect(ctx, x, miniTop, miniW, miniH, 17);
    ctx.fillStyle = 'rgba(255, 241, 229, 0.045)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 214, 174, 0.13)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(255, 236, 218, 0.55)';
    ctx.font = `600 21px ${CARD_SANS}`;
    ctx.fillText(item.label, x + miniW / 2, miniTop + 11);
    ctx.fillStyle = '#ffe1b4';
    ctx.font = `800 30px ${CARD_SANS}`;
    ctx.fillText(item.value, x + miniW / 2, miniTop + 39);
  });

  // 落款。
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(255, 236, 218, 0.66)';
  ctx.font = `500 29px ${CARD_SERIF}`;
  ctx.fillText('—— 他没变，是你越来越懂牛学了。', W / 2, 1303);
  ctx.fillStyle = 'rgba(243, 208, 139, 0.68)';
  ctx.font = `700 21px ${CARD_SANS}`;
  ctx.fillText('牛之恋 v1.3  ·  牛学水平测试认证档案', W / 2, 1352);

  return canvas.toDataURL('image/png');
}
