import type { Diagnosis } from './diagnosis';

const W = 1080;
const H = 1440;
const SERIF = '"Songti SC","STSong","Noto Serif SC","SimSun","Microsoft YaHei",serif';
const SANS = '"PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif';
export const CARD_W = W;
export const CARD_H = H;
export const CARD_SERIF = SERIF;
export const CARD_SANS = SANS;

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

const CLOSING_PUNCT = /^[，。！？；：、）》」』】…·,.!?;:)]$/;

/** 把英文单词/数字当整体，避免把 PDF 拆成 P / DF；中文仍按字断行。 */
function tokenize(paragraph: string): string[] {
  const chars = Array.from(paragraph);
  const tokens: string[] = [];
  for (let i = 0; i < chars.length; ) {
    const ch = chars[i]!;
    if (/[A-Za-z0-9]/.test(ch)) {
      let token = ch;
      i++;
      while (i < chars.length && /[A-Za-z0-9./_+-]/.test(chars[i]!)) {
        token += chars[i];
        i++;
      }
      tokens.push(token);
    } else {
      tokens.push(ch);
      i++;
    }
  }
  return tokens;
}

export function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, balance = false): string[] {
  const tokens = tokenize(text.replace(/\n/g, ''));
  const lines: string[] = [];
  let line = '';
  for (const token of tokens) {
    const next = line + token;
    if (line && ctx.measureText(next).width > maxWidth) {
      // 避免标点孤零零出现在下一行行首。
      if (CLOSING_PUNCT.test(token)) {
        lines.push(next.trimEnd());
        line = '';
      } else {
        lines.push(line.trimEnd());
        line = token.trimStart();
      }
    } else {
      line = next;
    }
  }
  if (line.trim()) lines.push(line.trimEnd());

  // 两行标题/结论做一次均衡断行，避免第二行只剩一两个字。
  if (balance && lines.length === 2) {
    let best = lines;
    let bestScore = Math.max(...lines.map((l) => ctx.measureText(l).width));
    for (let k = 1; k < tokens.length - 1; k++) {
      const left = tokens.slice(0, k).join('').trim();
      const right = tokens.slice(k).join('').trim();
      if (!left || !right || CLOSING_PUNCT.test(right[0] || '')) continue;
      const wl = ctx.measureText(left).width;
      const wr = ctx.measureText(right).width;
      if (wl > maxWidth || wr > maxWidth) continue;
      const score = Math.max(wl, wr);
      if (score < bestScore) {
        bestScore = score;
        best = [left, right];
      }
    }
    return best;
  }
  return lines;
}

export function drawLinesCentered(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  centerX: number,
  top: number,
  lineHeight: number,
): number {
  let y = top;
  for (const line of lines) {
    ctx.fillText(line, centerX, y);
    y += lineHeight;
  }
  return y;
}

/** 在浏览器 Canvas 里生成 1080×1440 的结局诊断书，返回 PNG data URL。 */
export function renderDiagnosisCard(d: Diagnosis): string {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持生成分享图片');

  // 酒红舞台底 + 玫瑰与暖金两团柔光。
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#3b0d20');
  bg.addColorStop(0.48, '#1d0711');
  bg.addColorStop(1, '#10050a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const rose = ctx.createRadialGradient(930, 180, 20, 930, 180, 690);
  rose.addColorStop(0, 'rgba(218, 64, 104, 0.34)');
  rose.addColorStop(0.48, 'rgba(160, 37, 72, 0.13)');
  rose.addColorStop(1, 'rgba(160, 37, 72, 0)');
  ctx.fillStyle = rose;
  ctx.fillRect(0, 0, W, H);

  const gold = ctx.createRadialGradient(80, 1320, 10, 80, 1320, 620);
  gold.addColorStop(0, 'rgba(219, 162, 91, 0.17)');
  gold.addColorStop(1, 'rgba(219, 162, 91, 0)');
  ctx.fillStyle = gold;
  ctx.fillRect(0, 0, W, H);

  // 背景装饰：柔和的同心圆与斜向细线。
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 225, 191, 0.055)';
  ctx.lineWidth = 2;
  for (const r of [320, 430, 540]) {
    ctx.beginPath();
    ctx.arc(1030, 40, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 225, 191, 0.04)';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(-80 + i * 54, H + 20);
    ctx.lineTo(160 + i * 54, 860);
    ctx.stroke();
  }
  ctx.restore();

  // 双层金线边框。
  ctx.strokeStyle = 'rgba(243, 207, 143, 0.62)';
  ctx.lineWidth = 3;
  roundRect(ctx, 44, 44, W - 88, H - 88, 48);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(243, 207, 143, 0.18)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 60, 60, W - 120, H - 120, 38);
  ctx.stroke();

  // 四角星芒。
  ctx.fillStyle = 'rgba(255, 220, 165, 0.72)';
  ctx.font = `400 34px ${SANS}`;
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

  // 顶部品牌与玩家。
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#efd09c';
  ctx.font = `700 28px ${SANS}`;
  ctx.fillText('MOO PICTURES  ·  牛之恋', 94, 92);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 238, 224, 0.72)';
  ctx.font = `500 28px ${SANS}`;
  ctx.fillText(`玩家 · ${d.playerName}`, W - 94, 92);

  // 诊断书胶囊标题。
  ctx.textAlign = 'center';
  ctx.font = `700 26px ${SANS}`;
  const pillText = `${d.kindLabel}  ·  结局诊断书`;
  const pillW = Math.max(330, ctx.measureText(pillText).width + 76);
  roundRect(ctx, (W - pillW) / 2, 142, pillW, 54, 27);
  ctx.fillStyle = 'rgba(255, 143, 168, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 164, 184, 0.44)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffb3c2';
  ctx.fillText(pillText, W / 2, 157);

  ctx.fillStyle = '#f3d08b';
  ctx.font = `700 28px ${SANS}`;
  ctx.fillText(
    `ENDING ${String(d.endingNumber).padStart(2, '0')} / ${String(d.endingTotal).padStart(2, '0')}`,
    W / 2,
    226,
  );

  let y = 280;

  // 结局标题。
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#fff1e2';
  ctx.font = `900 68px ${SERIF}`;
  const titleLines = wrapLines(ctx, d.endingTitle, 920, true);
  y = drawLinesCentered(ctx, titleLines, W / 2, y, 86) + 24;

  // 结局原句。
  if (d.quote) {
    ctx.fillStyle = '#ffbdc9';
    ctx.font = `500 40px ${SERIF}`;
    const quoteLines = wrapLines(ctx, d.quote, 880, true);
    y = drawLinesCentered(ctx, quoteLines, W / 2, y, 58) + 28;
  }

  // 分隔线。
  ctx.strokeStyle = 'rgba(243, 208, 139, 0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(246, y);
  ctx.lineTo(W / 2 - 34, y);
  ctx.moveTo(W / 2 + 34, y);
  ctx.lineTo(W - 246, y);
  ctx.stroke();
  ctx.fillStyle = '#f3d08b';
  ctx.font = `400 32px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('♥', W / 2, y);
  y += 54;

  // 本局称号。
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(255, 238, 225, 0.6)';
  ctx.font = `700 28px ${SANS}`;
  ctx.fillText(`本 局 称 号  ·  牛皓轩状态：${d.phaseName || '成谜'}`, W / 2, y);
  y += 48;
  ctx.font = `900 68px ${SERIF}`;
  const badgeGradient = ctx.createLinearGradient(200, y, 880, y + 90);
  badgeGradient.addColorStop(0, '#fff5d8');
  badgeGradient.addColorStop(0.5, '#ffd8a4');
  badgeGradient.addColorStop(1, '#ff91a7');
  ctx.fillStyle = badgeGradient;
  const badgeLines = wrapLines(ctx, `「${d.badge}」`, 900, true);
  y = drawLinesCentered(ctx, badgeLines, W / 2, y, 84) + 30;

  // 诊断结论。
  ctx.fillStyle = '#f4ded9';
  ctx.font = `500 37px ${SANS}`;
  const verdictLines = wrapLines(ctx, d.verdict, 856, true).slice(0, 4);
  y = drawLinesCentered(ctx, verdictLines, W / 2, y, 57) + 26;

  // 四项关键数值。
  const statsTop = Math.max(1050, y);
  const statsH = 152;
  const statsX = 88;
  const statsW = W - 176;
  roundRect(ctx, statsX, statsTop, statsW, statsH, 28);
  ctx.fillStyle = 'rgba(255, 241, 229, 0.055)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(243, 208, 139, 0.2)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const colW = statsW / d.stats.length;
  d.stats.forEach((stat, i) => {
    const cx = statsX + colW * i;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(255, 238, 225, 0.65)';
    ctx.font = `600 27px ${SANS}`;
    ctx.fillText(stat.label, cx + 28, statsTop + 22);
    ctx.fillStyle = stat.accent;
    ctx.font = `800 52px ${SANS}`;
    ctx.fillText(stat.display, cx + 28, statsTop + 60);
    roundRect(ctx, cx + 28, statsTop + 122, colW - 56, 7, 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.fill();
    if (stat.percent > 0) {
      roundRect(ctx, cx + 28, statsTop + 122, Math.max(8, (colW - 56) * (stat.percent / 100)), 7, 4);
      ctx.fillStyle = stat.accent;
      ctx.fill();
    }
  });

  // 底部收集进度与落款。
  const footerY = statsTop + statsH + 26;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3d08b';
  ctx.font = `700 31px ${SANS}`;
  ctx.fillText(
    `结局收集 ${String(d.endingsUnlocked).padStart(2, '0')} / ${String(d.endingTotal).padStart(2, '0')}    ·    牛言牛语 ${String(d.quotesUnlocked).padStart(2, '0')} / ${String(d.quotesTotal).padStart(2, '0')}`,
    W / 2,
    footerY,
  );
  ctx.fillStyle = 'rgba(255, 238, 225, 0.56)';
  ctx.font = `500 28px ${SERIF}`;
  ctx.fillText('—— 他说是心动，你说是不熟。', W / 2, footerY + 49);
  ctx.fillStyle = 'rgba(243, 208, 139, 0.7)';
  ctx.font = `700 22px ${SANS}`;
  ctx.fillText('牛之恋  ·  自封男主角认证档案', W / 2, H - 90);

  return canvas.toDataURL('image/png');
}
