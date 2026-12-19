// 生成占位 SVG 素材（标题背景、场景背景、CG、男主表情差分、女主立绘）。
// 正式素材做好后，直接用同名文件覆盖 public/assets/images 下的文件即可。
// 用法: node scripts/gen-placeholders.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const img = path.join(root, 'public', 'assets', 'images');
for (const d of ['bg', 'chars/niu', 'chars/you', 'cg']) fs.mkdirSync(path.join(img, d), { recursive: true });

const svgOpen = (vb = '0 0 720 1280', par = 'xMidYMid slice') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="${par}">`;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const cloud = (x, y, s, opacity = 0.9) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="${opacity}"><ellipse cx="0" cy="0" rx="62" ry="26"/><ellipse cx="-38" cy="-8" rx="34" ry="24"/><ellipse cx="30" cy="-14" rx="40" ry="26"/><ellipse cx="72" cy="2" rx="30" ry="18"/></g>`;

/* ============================== 背景：校门口 ============================== */
function campusGate() {
  const rnd = rng(11);
  let flowers = '';
  for (let i = 0; i < 30; i++) {
    const x = 20 + rnd() * 680;
    const y = 900 + rnd() * 360;
    flowers += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(2 + rnd() * 2.5).toFixed(1)}" fill="${['#fff3b0', '#ffd6e0', '#ffffff'][i % 3]}" opacity=".8"/>`;
  }
  let petals = '';
  for (let i = 0; i < 18; i++) {
    const x = 40 + rnd() * 640;
    const y = 60 + rnd() * 700;
    const r = 3 + rnd() * 3;
    petals += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(r * 1.7).toFixed(1)}" ry="${r.toFixed(1)}" fill="#ffc6d4" opacity=".75" transform="rotate(${(rnd() * 80 - 40).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"/>`;
  }
  const tree = (flip) => `<g ${flip ? 'transform="translate(720 0) scale(-1 1)"' : ''}>
    <path d="M 20 1110 C 50 960 42 830 18 720 L 48 720 C 74 830 86 960 78 1110 Z" fill="#7a5138"/>
    <circle cx="40" cy="650" r="95" fill="#5aa85f"/>
    <circle cx="-10" cy="700" r="72" fill="#6bbd6f"/>
    <circle cx="105" cy="710" r="70" fill="#7bc97c"/>
    <circle cx="42" cy="610" r="60" fill="#86d287"/>
    <circle cx="30" cy="680" r="40" fill="#95dc95" opacity=".7"/>
  </g>`;
  let windows = '';
  for (const wx of [162, 248, 430, 512]) {
    for (const wy of [604, 700]) {
      windows += `<rect x="${wx}" y="${wy}" width="46" height="58" rx="5" fill="#a6d9f4" stroke="#fffaf0" stroke-width="5"/>`;
      windows += `<path d="M ${wx + 23} ${wy} L ${wx + 23} ${wy + 58}" stroke="#fffaf0" stroke-width="3" opacity=".8"/>`;
    }
  }
  const bars = Array.from({ length: 14 }, (_, k) => `<rect x="${196 + k * 25}" y="804" width="8" height="282" fill="#3d5a80" opacity=".9"/>`).join('');
  return `${svgOpen()}
<defs>
  <linearGradient id="gsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86ccf7"/><stop offset=".55" stop-color="#d3efff"/><stop offset="1" stop-color="#fff2d9"/></linearGradient>
  <radialGradient id="gsun" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#fffbe0"/><stop offset="1" stop-color="#ffcf5a"/></radialGradient>
  <linearGradient id="ggrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8cd381"/><stop offset="1" stop-color="#57a85d"/></linearGradient>
  <linearGradient id="gpath" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2e1c4"/><stop offset="1" stop-color="#e8cfa8"/></linearGradient>
  <linearGradient id="gwall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#ffe8c9"/></linearGradient>
</defs>
<rect width="720" height="1280" fill="url(#gsky)"/>
<circle cx="575" cy="165" r="105" fill="#fff3c4" opacity=".28"/>
<circle cx="575" cy="165" r="58" fill="url(#gsun)"/>
${cloud(140, 170, 1)}${cloud(520, 110, 0.8)}${cloud(640, 330, 0.6, 0.75)}
<g opacity=".55" fill="#c9dff0"><rect x="0" y="640" width="90" height="140"/><rect x="640" y="610" width="80" height="170"/><rect x="70" y="680" width="60" height="100"/><rect x="600" y="660" width="42" height="120"/></g>
<g>
  <rect x="150" y="560" width="160" height="260" fill="url(#gwall)"/>
  <rect x="410" y="560" width="160" height="260" fill="url(#gwall)"/>
  <polygon points="136,562 176,512 304,512 326,562" fill="#e2a97f"/>
  <polygon points="394,562 416,512 544,512 584,562" fill="#e2a97f"/>
  <rect x="310" y="468" width="100" height="352" fill="#fff3df"/>
  <polygon points="298,478 360,402 422,478" fill="#d58f65"/>
  <rect x="346" y="402" width="28" height="40" fill="#e2a97f"/>
  <circle cx="360" cy="522" r="27" fill="#fffdf4" stroke="#b87b55" stroke-width="6"/>
  <path d="M 360 522 L 360 505 M 360 522 L 373 528" stroke="#5a4a42" stroke-width="4" stroke-linecap="round" fill="none"/>
  ${windows}
  <rect x="336" y="590" width="48" height="90" rx="24" fill="#7fb7d9" stroke="#fffaf0" stroke-width="5"/>
  <rect x="336" y="710" width="48" height="80" fill="#e7c7a3" stroke="#fffaf0" stroke-width="4"/>
</g>
<rect x="0" y="810" width="720" height="470" fill="url(#ggrass)"/>
<path d="M 280 850 L 440 850 L 640 1280 L 80 1280 Z" fill="url(#gpath)"/>
<path d="M 340 880 L 380 880 L 470 1280 L 250 1280 Z" fill="#fff3de" opacity=".45"/>
${flowers}
${tree(false)}${tree(true)}
<g>
  <rect x="112" y="760" width="74" height="300" rx="6" fill="#fff3df"/>
  <rect x="104" y="742" width="90" height="30" rx="8" fill="#e3aa7f"/>
  <rect x="118" y="1030" width="62" height="30" rx="5" fill="#e8c49b"/>
  <rect x="534" y="760" width="74" height="300" rx="6" fill="#fff3df"/>
  <rect x="526" y="742" width="90" height="30" rx="8" fill="#e3aa7f"/>
  <rect x="540" y="1030" width="62" height="30" rx="5" fill="#e8c49b"/>
  <rect x="186" y="804" width="348" height="18" fill="#3d5a80"/>
  <rect x="186" y="884" width="348" height="14" fill="#3d5a80" opacity=".9"/>
  ${bars}
  <rect x="246" y="716" width="228" height="74" rx="14" fill="#fff9ec" stroke="#d9a06f" stroke-width="6"/>
  <text x="360" y="765" text-anchor="middle" font-family="system-ui, 'Microsoft YaHei', 'PingFang SC', sans-serif" font-size="34" font-weight="800" fill="#3a4f73" letter-spacing="4">致远中学</text>
</g>
${petals}
</svg>`;
}

/* ============================== 背景：教室 ============================== */
function classroomDay() {
  const paneLines = [120, 276].map((x) => `<path d="M ${x} 150 L ${x} 650" stroke="#f8f1e2" stroke-width="12"/>`).join('');
  const notes = [
    [404, 654, -4, '#ffd9a0'],
    [472, 644, 3, '#ffc2cc'],
    [546, 664, -2, '#bfe3d7'],
    [476, 710, 2, '#fff3b0'],
    [562, 712, 4, '#c7d8ff'],
    [404, 726, 3, '#ffd0b5'],
  ]
    .map(
      ([x, y, r, c]) =>
        `<g transform="rotate(${r} ${x + 30} ${y + 20})"><rect x="${x}" y="${y}" width="64" height="52" rx="4" fill="${c}" stroke="#b99a78" stroke-width="2"/><circle cx="${x + 32}" cy="${y + 7}" r="3.5" fill="#d9534f"/></g>`,
    )
    .join('');
  const desk = (x, y, w) => `<g>
    <rect x="${x + 12}" y="${y - 46}" width="${w - 24}" height="34" rx="6" fill="#b98555" stroke="#8f623e" stroke-width="3"/>
    <polygon points="${x},${y} ${x + w},${y} ${x + w + 26},${y + 38} ${x - 26},${y + 38}" fill="#d9a262" stroke="#a4754a" stroke-width="4"/>
    <rect x="${x + 14}" y="${y + 38}" width="16" height="${150}" fill="#8a6548"/>
    <rect x="${x + w - 34}" y="${y + 38}" width="16" height="${150}" fill="#8a6548"/>
    <rect x="${x + 40}" y="${y + 36}" width="${w - 80}" height="16" rx="5" fill="#c08a58"/>
  </g>`;
  return `${svgOpen()}
<defs>
  <linearGradient id="csky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ecdf4"/><stop offset=".7" stop-color="#d9f1ff"/><stop offset="1" stop-color="#f3fbff"/></linearGradient>
  <linearGradient id="cwall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf5e6"/><stop offset="1" stop-color="#f3e3c8"/></linearGradient>
  <linearGradient id="cfloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0b784"/><stop offset="1" stop-color="#c79660"/></linearGradient>
  <linearGradient id="board" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#356a56"/><stop offset="1" stop-color="#254a3c"/></linearGradient>
  <linearGradient id="beam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4" stop-opacity=".55"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient>
  <clipPath id="winclip"><rect x="36" y="150" width="300" height="500"/></clipPath>
</defs>
<rect width="720" height="1280" fill="url(#cwall)"/>
<rect x="0" y="980" width="720" height="300" fill="url(#cfloor)"/>
<path d="M 0 982 L 720 982" stroke="#bd8d5b" stroke-width="6" opacity=".6"/>
<g opacity=".35" stroke="#b98a58" stroke-width="2">
  <path d="M 0 1080 L 720 1080"/><path d="M 0 1200 L 720 1200"/>
  <path d="M 180 982 L 90 1280"/><path d="M 420 982 L 470 1280"/><path d="M 560 982 L 660 1280"/>
</g>
<!-- 窗户 -->
<rect x="28" y="140" width="316" height="520" rx="8" fill="#fff9ec" stroke="#d8c3a0" stroke-width="10"/>
<g clip-path="url(#winclip)">
  <rect x="36" y="150" width="300" height="500" fill="url(#csky)"/>
  ${cloud(110, 240, 0.55, 0.85)}${cloud(250, 320, 0.4, 0.7)}
  <circle cx="285" cy="205" r="34" fill="#fff2b8"/>
  <circle cx="70" cy="610" r="80" fill="#7cc47b"/>
  <circle cx="180" cy="640" r="90" fill="#69b56b"/>
  <circle cx="280" cy="620" r="70" fill="#8ad38b"/>
  <rect x="36" y="626" width="300" height="40" fill="#72b473"/>
</g>
<g clip-path="url(#winclip)">
  <path d="M 36 150 L 336 150 L 336 420 L 36 610 Z" fill="#fff6d6" opacity=".18"/>
</g>
<path d="M 186 150 L 186 650" stroke="#f8f1e2" stroke-width="12"/>
<path d="M 36 400 L 336 400" stroke="#f8f1e2" stroke-width="12"/>
<path d="M 28 660 L 344 660" stroke="#d8c3a0" stroke-width="14" stroke-linecap="round"/>
<!-- 窗帘 -->
<g>
  <rect x="22" y="132" width="56" height="540" rx="18" fill="#ffc9cf"/>
  <path d="M 40 160 L 36 640 M 58 160 L 56 640" stroke="#f3aeb8" stroke-width="4" opacity=".7"/>
  <rect x="26" y="390" width="48" height="18" rx="8" fill="#ff9fb0"/>
  <rect x="292" y="132" width="56" height="540" rx="18" fill="#ffc9cf"/>
  <path d="M 310 160 L 314 640 M 328 160 L 330 640" stroke="#f3aeb8" stroke-width="4" opacity=".7"/>
  <rect x="296" y="390" width="48" height="18" rx="8" fill="#ff9fb0"/>
</g>
<!-- 光影 -->
<polygon points="36,150 336,150 600,1030 250,1030" fill="url(#beam)" opacity=".75"/>
<!-- 黑板 -->
<g>
  <rect x="378" y="158" width="316" height="408" rx="12" fill="#b17448" stroke="#8f5935" stroke-width="6"/>
  <rect x="392" y="172" width="288" height="380" rx="4" fill="url(#board)"/>
  <rect x="404" y="548" width="250" height="12" rx="4" fill="#c99263"/>
  <text x="420" y="230" font-family="system-ui, 'Microsoft YaHei', 'PingFang SC', sans-serif" font-size="30" fill="#f3f1e2" opacity=".9">值日：牛皓轩</text>
  <g stroke="#f3f1e2" stroke-width="3" opacity=".55" fill="none">
    <path d="M 420 262 L 636 262"/><path d="M 420 292 L 590 292"/><path d="M 420 322 L 620 322"/><path d="M 420 352 L 540 352"/>
  </g>
  <path d="M 596 470 C 580 440 548 456 566 482 C 584 508 620 498 616 470 C 614 452 598 444 590 458" fill="none" stroke="#ffc7d2" stroke-width="4" stroke-linecap="round" opacity=".9"/>
  <text x="430" y="470" font-family="system-ui, 'Microsoft YaHei', 'PingFang SC', sans-serif" font-size="24" fill="#ffd9a0" opacity=".85">别迟到。</text>
</g>
<!-- 公布栏 -->
<g>
  <rect x="386" y="606" width="302" height="164" rx="8" fill="#e9d3b0" stroke="#c49b6c" stroke-width="6"/>
  ${notes}
</g>
<!-- 课桌 -->
${desk(64, 900, 250)}
${desk(440, 1000, 250)}
<rect width="720" height="1280" fill="#ffd9a0" opacity=".06"/>
</svg>`;
}

/* ============================== 背景：夕阳走廊 ============================== */
function corridorSunset() {
  const lerp = (a, b, t) => a + (b - a) * t;
  const edge = (t, side) => ({
    x: side === 'right' ? 720 - 180 * t : 180 * t,
    yTop: 180 * t,
    yBot: 1280 - 520 * t,
  });
  const point = (t, f, side) => {
    const e = edge(t, side);
    return [e.x, lerp(e.yTop, e.yBot, f)];
  };
  const quad = (t0, t1, f0, f1, side) => {
    const a = point(t0, f0, side);
    const b = point(t1, f0, side);
    const c = point(t1, f1, side);
    const d = point(t0, f1, side);
    return `${a[0].toFixed(1)},${a[1].toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)} ${d[0].toFixed(1)},${d[1].toFixed(1)}`;
  };
  const winRanges = [
    [0.02, 0.2],
    [0.27, 0.43],
    [0.5, 0.63],
    [0.69, 0.8],
    [0.84, 0.92],
  ];
  let windows = '';
  let beams = '';
  let dust = '';
  const rnd = rng(31);
  for (const [t0, t1] of winRanges) {
    windows += `<polygon points="${quad(t0, t1, 0.16, 0.64, 'right')}" fill="url(#ssky)" stroke="#7d4e37" stroke-width="7" stroke-linejoin="round"/>`;
    const tm = (t0 + t1) / 2;
    const midTop = point(tm, 0.16, 'right');
    const midBot = point(tm, 0.64, 'right');
    windows += `<line x1="${midTop[0].toFixed(1)}" y1="${midTop[1].toFixed(1)}" x2="${midBot[0].toFixed(1)}" y2="${midBot[1].toFixed(1)}" stroke="#7d4e37" stroke-width="5"/>`;
    const lmid = point(t0, 0.4, 'right');
    const rmid = point(t1, 0.4, 'right');
    windows += `<line x1="${lmid[0].toFixed(1)}" y1="${lmid[1].toFixed(1)}" x2="${rmid[0].toFixed(1)}" y2="${rmid[1].toFixed(1)}" stroke="#7d4e37" stroke-width="5"/>`;
    const floorA = point(t0, 0.64, 'right');
    const floorB = point(t1, 0.64, 'right');
    beams += `<polygon points="${floorA[0].toFixed(0)},${floorA[1].toFixed(0)} ${floorB[0].toFixed(0)},${floorB[1].toFixed(0)} ${(floorB[0] - 120).toFixed(0)},${Math.min(1280, floorB[1] + 400).toFixed(0)} ${(floorA[0] - 210).toFixed(0)},${Math.min(1280, floorA[1] + 430).toFixed(0)}" fill="#ffe6ac" opacity=".16"/>`;
  }
  for (let i = 0; i < 26; i++) {
    dust += `<circle cx="${(rnd() * 720).toFixed(0)}" cy="${(250 + rnd() * 700).toFixed(0)}" r="${(1 + rnd() * 2).toFixed(1)}" fill="#fff0c4" opacity="${(0.2 + rnd() * 0.4).toFixed(2)}"/>`;
  }
  const lockers = (() => {
    let out = `<polygon points="${quad(0.04, 0.36, 0.3, 0.82, 'left')}" fill="#8fa6bd" stroke="#5c7288" stroke-width="5"/>`;
    const n = 6;
    for (let k = 1; k < n; k++) {
      const t = lerp(0.04, 0.36, k / n);
      const a = point(t, 0.3, 'left');
      const b = point(t, 0.82, 'left');
      out += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#5c7288" stroke-width="3"/>`;
    }
    const ha = point(0.04, 0.56, 'left');
    const hb = point(0.36, 0.56, 'left');
    out += `<line x1="${ha[0].toFixed(1)}" y1="${ha[1].toFixed(1)}" x2="${hb[0].toFixed(1)}" y2="${hb[1].toFixed(1)}" stroke="#5c7288" stroke-width="3"/>`;
    return out;
  })();
  const door = `<polygon points="${quad(0.46, 0.68, 0.34, 0.84, 'left')}" fill="#cf9663" stroke="#8a5a36" stroke-width="5"/><circle cx="${point(0.64, 0.6, 'left')[0].toFixed(1)}" cy="${point(0.64, 0.6, 'left')[1].toFixed(1)}" r="5" fill="#ffe2a8"/>`;
  let floorTiles = '';
  for (let k = -4; k <= 16; k++) {
    const x0 = 360 + (k - 6) * 13;
    const x1 = 360 + (k - 6) * 90;
    floorTiles += `<line x1="${x0}" y1="760" x2="${x1}" y2="1280" stroke="#7a4634" stroke-width="2" opacity=".22"/>`;
  }
  for (let y = 800; y < 1280; y += 64) {
    floorTiles += `<line x1="0" y1="${y}" x2="720" y2="${y}" stroke="#7a4634" stroke-width="2" opacity=".16"/>`;
  }
  return `${svgOpen()}
<defs>
  <linearGradient id="ssky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f58b8"/><stop offset=".45" stop-color="#ff8c78"/><stop offset="1" stop-color="#ffd58a"/></linearGradient>
  <linearGradient id="sfloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2a572"/><stop offset="1" stop-color="#7c4437"/></linearGradient>
  <linearGradient id="swall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe3ba"/><stop offset="1" stop-color="#e9bb84"/></linearGradient>
  <radialGradient id="sglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9b0" stop-opacity=".85"/><stop offset="1" stop-color="#ffc97a" stop-opacity="0"/></radialGradient>
  <linearGradient id="send" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb37a"/><stop offset="1" stop-color="#ff7f79"/></linearGradient>
</defs>
<polygon points="0,0 720,0 540,180 180,180" fill="#fbe6c6"/>
<polygon points="0,0 180,180 180,760 0,1280" fill="url(#swall)"/>
<polygon points="720,0 540,180 540,760 720,1280" fill="url(#swall)"/>
<polygon points="180,180 540,180 540,760 180,760" fill="url(#send)"/>
<polygon points="0,1280 720,1280 540,760 180,760" fill="url(#sfloor)"/>
<!-- 走廊顶灯 -->
<g fill="#fff5d6" opacity=".85">
  <polygon points="230,60 320,54 318,72 238,78"/>
  <polygon points="370,52 460,60 452,78 372,70"/>
</g>
<!-- 尽头窗 -->
<rect x="278" y="252" width="164" height="288" rx="6" fill="url(#ssky)" stroke="#7d4e37" stroke-width="8"/>
<path d="M 360 252 L 360 540 M 278 396 L 442 396" stroke="#7d4e37" stroke-width="6"/>
<circle cx="360" cy="410" r="150" fill="url(#sglow)"/>
<rect x="300" y="600" width="120" height="160" rx="6" fill="#93583f" stroke="#6e3f2d" stroke-width="6"/>
<!-- 右墙窗户 -->
${windows}
<!-- 左墙储物柜与教室门 -->
${lockers}
${door}
${floorTiles}
${beams}
${dust}
<circle cx="640" cy="330" r="88" fill="url(#sglow)"/>
<rect width="720" height="1280" fill="#ff9f5a" opacity=".07"/>
</svg>`;
}

/* ============================== 背景：夜晚天台 ============================== */
function figuresSvg() {
  return `
<g>
  <!-- 她 -->
  <path d="M 300 1280 C 292 1170 294 1070 304 1000 C 288 970 286 918 296 880 C 306 842 338 822 364 842 C 386 858 392 898 382 936 C 398 972 412 1040 420 1120 L 424 1280 Z" fill="#121831"/>
  <circle cx="338" cy="846" r="32" fill="#f7cdb4"/>
  <path d="M 304 850 C 292 800 314 764 346 764 C 380 764 400 800 394 846 C 390 900 398 960 390 1000 C 370 984 350 956 332 966 C 320 938 316 902 312 880 C 304 866 302 856 304 850 Z" fill="#0d142c"/>
  <path d="M 386 880 C 392 950 402 1010 408 1060" stroke="#ffb38a" stroke-width="5" fill="none" opacity=".6" stroke-linecap="round"/>
  <path d="M 372 842 C 384 862 388 892 380 926" stroke="#ffb38a" stroke-width="4" fill="none" opacity=".7" stroke-linecap="round"/>
  <!-- 他 -->
  <path d="M 392 1280 C 396 1140 404 1030 420 978 C 408 946 410 892 430 864 C 452 834 500 836 520 868 C 540 902 534 950 518 978 C 552 1024 576 1130 588 1280 Z" fill="#0f1734"/>
  <circle cx="462" cy="830" r="35" fill="#f7cdb4"/>
  <path d="M 424 846 C 412 800 436 764 468 764 C 504 764 528 798 520 846 C 514 890 520 920 516 946 C 494 922 470 900 448 910 C 438 890 428 868 424 846 Z" fill="#0b1229"/>
  <path d="M 428 920 C 420 1000 412 1110 408 1200" stroke="#ffb38a" stroke-width="5" fill="none" opacity=".55" stroke-linecap="round"/>
  <path d="M 442 836 C 430 860 428 892 436 918" stroke="#ffb38a" stroke-width="4" fill="none" opacity=".65" stroke-linecap="round"/>
  <!-- 相牵的手 -->
  <path d="M 408 1120 C 424 1130 438 1132 456 1126" stroke="#0f1734" stroke-width="18" stroke-linecap="round" fill="none"/>
  <path d="M 422 1128 C 434 1138 446 1138 456 1130" stroke="#ffb38a" stroke-width="5" stroke-linecap="round" fill="none" opacity=".65"/>
</g>`;
}

function rooftopScene(withFigures) {
  const rnd = rng(23);
  let stars = '';
  for (let i = 0; i < 120; i++) {
    const x = rnd() * 720;
    const y = rnd() * 620;
    const r = 0.5 + rnd() * 1.5;
    stars += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#fff8dc" opacity="${(0.25 + rnd() * 0.6).toFixed(2)}"/>`;
  }
  let city = '';
  let bx = -10;
  while (bx < 720) {
    const w = 44 + rnd() * 56;
    const h = 100 + rnd() * 160;
    const y = 960 - h;
    const fill = ['#131b3f', '#18234b', '#1d2a55'][Math.floor(rnd() * 3)];
    let win = '';
    const cols = Math.floor((w - 14) / 15);
    const rows = Math.floor((h - 20) / 22);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (rnd() < 0.4) {
          win += `<rect x="${(bx + 10 + c * 15).toFixed(0)}" y="${(y + 16 + r * 22).toFixed(0)}" width="6" height="9" fill="#ffd98a" opacity="${(0.3 + rnd() * 0.55).toFixed(2)}"/>`;
        }
      }
    }
    city += `<g><rect x="${bx.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="${fill}"/>${win}</g>`;
    bx += w + 4 + rnd() * 8;
  }
  const p0 = [-16, 398];
  const p1 = [360, 562];
  const p2 = [736, 410];
  let bulbs = '';
  let wire = '';
  const pts = [];
  for (let k = 0; k <= 24; k++) {
    const t = k / 24;
    const x = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0];
    const y = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1];
    pts.push([x, y]);
  }
  wire = pts.map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  for (let k = 2; k < 24; k += 2) {
    const [x, y] = pts[k];
    bulbs += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + 8).toFixed(1)}" stroke="#4a4360" stroke-width="2"/><circle cx="${x.toFixed(1)}" cy="${(y + 12).toFixed(1)}" r="16" fill="#ffd98a" opacity=".16"/><circle cx="${x.toFixed(1)}" cy="${(y + 12).toFixed(1)}" r="5.5" fill="#ffe2a0"/><circle cx="${x.toFixed(1)}" cy="${(y + 12).toFixed(1)}" r="2.5" fill="#fff8e0"/>`;
  }
  const railing = `
<g>
  <rect x="0" y="1010" width="720" height="270" fill="url(#rfloor)"/>
  <g stroke="#050a1c" stroke-width="2" opacity=".35">
    <path d="M 0 1120 L 720 1120"/><path d="M 0 1200 L 720 1200"/>
    <path d="M 240 1010 L 180 1280"/><path d="M 420 1010 L 470 1280"/><path d="M 600 1010 L 700 1280"/>
  </g>
  <rect x="0" y="1000" width="720" height="16" fill="#1c254a"/>
  ${Array.from({ length: 13 }, (_, k) => `<rect x="${18 + k * 60}" y="900" width="7" height="112" fill="#1c254a"/>`).join('')}
  <rect x="0" y="892" width="720" height="10" fill="#222c55"/>
  <rect x="0" y="942" width="720" height="4" fill="#222c55" opacity=".85"/>
  <rect x="0" y="1000" width="720" height="12" fill="#26315c"/>
</g>`;
  const figureBlock = withFigures ? figuresSvg() : '';
  return `${svgOpen()}
<defs>
  <linearGradient id="nsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070d29"/><stop offset=".45" stop-color="#141c4d"/><stop offset=".78" stop-color="#3c2f6f"/><stop offset="1" stop-color="#8a4d76"/></linearGradient>
  <linearGradient id="rfloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26305a"/><stop offset="1" stop-color="#141b3c"/></linearGradient>
  <radialGradient id="moon" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#fffce8"/><stop offset="1" stop-color="#ffe9a8"/></radialGradient>
  <radialGradient id="mvig" cx=".5" cy=".42" r=".78"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
  <radialGradient id="horizon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb37a" stop-opacity=".35"/><stop offset="1" stop-color="#ffb37a" stop-opacity="0"/></radialGradient>
</defs>
<rect width="720" height="1280" fill="url(#nsky)"/>
${stars}
<circle cx="560" cy="180" r="96" fill="#ffe9a8" opacity=".1"/>
<circle cx="560" cy="180" r="62" fill="#ffe9a8" opacity=".12"/>
<circle cx="560" cy="180" r="46" fill="url(#moon)"/>
<g fill="#1b1f4a" opacity=".5">
  <ellipse cx="160" cy="300" rx="130" ry="18"/><ellipse cx="560" cy="360" rx="110" ry="14"/>
  <ellipse cx="300" cy="470" rx="170" ry="20"/>
</g>
<ellipse cx="360" cy="940" rx="420" ry="150" fill="url(#horizon)"/>
${city}
<path d="${wire}" stroke="#3a3350" stroke-width="3" fill="none"/>
${bulbs}
${railing}
${figureBlock}
<rect width="720" height="1280" fill="url(#mvig)"/>
</svg>`;
}

function rooftopNight() {
  return rooftopScene(false);
}

function cgRooftop() {
  return rooftopScene(true);
}

/* ============================== 标题背景 ============================== */
function titleScene() {
  const rnd = rng(5);
  let petals = '';
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 720;
    const y = 60 + rnd() * 1000;
    const r = 3 + rnd() * 4;
    petals += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(r * 1.8).toFixed(1)}" ry="${r.toFixed(1)}" fill="#ffc3d3" opacity="${(0.45 + rnd() * 0.4).toFixed(2)}" transform="rotate(${(rnd() * 120 - 60).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"/>`;
  }
  const blossoms = (pts) =>
    pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${r > 13 ? '#ffc1d2' : '#ffd7e2'}" opacity=".95"/><circle cx="${x - r * 0.25}" cy="${y - r * 0.2}" r="${r * 0.25}" fill="#fff4f7"/>`).join('');
  const branch = `
<g stroke="#6b4a45" stroke-linecap="round" fill="none">
  <path d="M -10 70 C 90 120 150 170 250 160" stroke-width="9"/>
  <path d="M 90 118 C 130 90 170 80 215 70" stroke-width="5"/>
  <path d="M 160 148 C 190 190 230 210 270 220" stroke-width="4"/>
</g>
${blossoms([[30, 86, 16], [72, 108, 20], [118, 140, 15], [160, 170, 20], [208, 172, 16], [246, 160, 19], [124, 92, 14], [170, 78, 17], [208, 70, 12], [274, 222, 15], [240, 208, 13]])}
<g transform="translate(720 0) scale(-1 1)" stroke="#6b4a45" stroke-linecap="round" fill="none">
  <path d="M -10 40 C 70 80 110 130 190 126" stroke-width="7"/>
  <path d="M 78 92 C 110 70 140 62 170 56" stroke-width="4"/>
</g>
${blossoms([[660, 62, 16], [626, 96, 20], [588, 120, 15], [552, 134, 19], [522, 132, 15], [624, 62, 13], [584, 80, 17], [660, 52, 11]])}`;
  return `${svgOpen()}
<defs>
  <linearGradient id="tsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd8ff"/><stop offset=".42" stop-color="#d7edff"/><stop offset=".7" stop-color="#ffe4ec"/><stop offset="1" stop-color="#fff2d8"/></linearGradient>
  <radialGradient id="tsun" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#fffce6"/><stop offset="1" stop-color="#ffd585"/></radialGradient>
  <linearGradient id="tlawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9bd68f"/><stop offset="1" stop-color="#6bbd76"/></linearGradient>
  <radialGradient id="tvig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#8a6a8a" stop-opacity=".18"/></radialGradient>
</defs>
<rect width="720" height="1280" fill="url(#tsky)"/>
<circle cx="560" cy="255" r="150" fill="#fff5cf" opacity=".3"/>
<circle cx="560" cy="255" r="92" fill="url(#tsun)"/>
${cloud(130, 230, 1.1, 0.85)}${cloud(480, 150, 0.8, 0.8)}${cloud(640, 430, 0.65, 0.6)}
<g fill="none" stroke="#5f7fa8" stroke-width="3" stroke-linecap="round" opacity=".55">
  <path d="M 120 420 q 12 -12 24 0 q 12 -12 24 0"/>
  <path d="M 180 380 q 10 -10 20 0 q 10 -10 20 0"/>
</g>
<!-- 远处校园剪影 -->
<g opacity=".9">
  <polygon points="70,880 70,760 250,760 250,880 320,880 320,740 360,690 400,740 400,880 470,880 470,760 650,760 650,880" fill="#f8d7d5"/>
  <polygon points="70,760 160,720 250,760" fill="#d9a09a"/>
  <polygon points="470,760 560,720 650,760" fill="#d9a09a"/>
  <polygon points="320,740 360,690 400,740" fill="#d9a09a"/>
  <rect x="344" y="748" width="32" height="40" rx="16" fill="#a9c9e6"/>
  <g fill="#a9c9e6" opacity=".85">
    <rect x="96" y="796" width="34" height="42" rx="4"/><rect x="166" y="796" width="34" height="42" rx="4"/>
    <rect x="496" y="796" width="34" height="42" rx="4"/><rect x="566" y="796" width="34" height="42" rx="4"/>
  </g>
</g>
<!-- 草坪 -->
<path d="M 0 950 C 180 900 280 930 360 930 C 450 930 540 900 720 950 L 720 1280 L 0 1280 Z" fill="url(#tlawn)"/>
<path d="M 0 950 C 180 900 280 930 360 930 C 450 930 540 900 720 950" fill="none" stroke="#fff3d8" stroke-width="6" opacity=".5"/>
<g fill="#57a862">
  <ellipse cx="70" cy="1010" rx="120" ry="72"/>
  <ellipse cx="650" cy="990" rx="120" ry="80"/>
  <ellipse cx="600" cy="1080" rx="150" ry="90" fill="#62b46d"/>
  <ellipse cx="90" cy="1120" rx="160" ry="100" fill="#62b46d"/>
</g>
<g fill="#8fd68f" opacity=".8">
  <circle cx="38" cy="960" r="66"/><circle cx="150" cy="1000" r="54"/><circle cx="652" cy="930" r="66"/><circle cx="570" cy="990" r="58"/>
</g>
${branch}
${petals}
<rect width="720" height="1280" fill="url(#tvig)"/>
</svg>`;
}

/* ============================== 男主立绘（表情差分） ============================== */
const NIUFACES = {
  default: {
    browL: `<path d="M 298 364 Q 322 356 346 362" stroke="#18203d" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    browR: `<path d="M 418 362 Q 442 356 466 364" stroke="#18203d" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    eyeRy: 15,
    iris: 11,
    mouth: `<path d="M 354 486 Q 384 502 414 480" fill="none" stroke="#b25d5d" stroke-width="6" stroke-linecap="round"/>`,
    blush: 0,
  },
  smile: {
    browL: `<path d="M 298 360 Q 322 350 346 358" stroke="#18203d" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    browR: `<path d="M 418 358 Q 442 350 466 360" stroke="#18203d" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    eyes: 'happy',
    mouth: `<path d="M 344 478 Q 382 516 422 478" fill="none" stroke="#b25d5d" stroke-width="6.5" stroke-linecap="round"/>`,
    blush: 0.18,
  },
  serious: {
    browL: `<path d="M 296 358 L 348 376" stroke="#18203d" stroke-width="9" fill="none" stroke-linecap="round"/>`,
    browR: `<path d="M 418 376 L 470 358" stroke="#18203d" stroke-width="9" fill="none" stroke-linecap="round"/>`,
    eyeRy: 11,
    iris: 10,
    mouth: `<path d="M 354 490 Q 382 484 408 490" fill="none" stroke="#a85757" stroke-width="6" stroke-linecap="round"/>`,
    blush: 0,
    extra: `<path d="M 376 352 L 378 368" stroke="#18203d" stroke-width="4" opacity=".5" stroke-linecap="round"/>`,
  },
  soft: {
    browL: `<path d="M 298 362 Q 322 352 346 360" stroke="#18203d" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    browR: `<path d="M 418 360 Q 442 352 466 362" stroke="#18203d" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    eyeRy: 16,
    iris: 11,
    mouth: `<path d="M 356 486 Q 382 501 408 486" fill="none" stroke="#b25d5d" stroke-width="6" stroke-linecap="round"/>`,
    blush: 0.2,
  },
  intense: {
    browL: `<path d="M 294 370 L 348 366" stroke="#18203d" stroke-width="9" fill="none" stroke-linecap="round"/>`,
    browR: `<path d="M 416 366 L 470 370" stroke="#18203d" stroke-width="9" fill="none" stroke-linecap="round"/>`,
    eyeRy: 9,
    iris: 9,
    mouth: `<path d="M 348 486 Q 384 508 420 476" fill="none" stroke="#a54e50" stroke-width="6.5" stroke-linecap="round"/>`,
    blush: 0.12,
    extra: `<ellipse cx="326" cy="416" rx="26" ry="5" fill="#7a4b5e" opacity=".18"/><ellipse cx="438" cy="416" rx="26" ry="5" fill="#7a4b5e" opacity=".18"/>`,
  },
  annoyed: {
    browL: `<path d="M 298 352 Q 324 356 346 370" stroke="#18203d" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    browR: `<path d="M 418 360 Q 444 352 466 356" stroke="#18203d" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    eyeRy: 13,
    iris: 10,
    mouth: `<path d="M 354 490 Q 382 476 408 490" fill="none" stroke="#b25d5d" stroke-width="6" stroke-linecap="round"/>`,
    blush: 0,
  },
};

function niuSprite(expr) {
  const f = NIUFACES[expr] ?? NIUFACES.default;
  const eyes =
    f.eyes === 'happy'
      ? `<path d="M 296 402 Q 325 376 354 402" fill="none" stroke="#18203d" stroke-width="7.5" stroke-linecap="round"/>
         <path d="M 410 402 Q 439 376 466 402" fill="none" stroke="#18203d" stroke-width="7.5" stroke-linecap="round"/>`
      : `<g>
          <ellipse cx="326" cy="404" rx="26" ry="${f.eyeRy}" fill="#fdfdfb"/>
          <ellipse cx="438" cy="404" rx="26" ry="${f.eyeRy}" fill="#fdfdfb"/>
          <ellipse cx="329" cy="405" rx="${f.iris}" ry="${f.iris + 1}" fill="#26345f"/>
          <ellipse cx="435" cy="405" rx="${f.iris}" ry="${f.iris + 1}" fill="#26345f"/>
          <circle cx="333" cy="399" r="${(f.iris * 0.36).toFixed(1)}" fill="#fff"/>
          <circle cx="439" cy="399" r="${(f.iris * 0.36).toFixed(1)}" fill="#fff"/>
          <circle cx="323" cy="411" r="2.4" fill="#fff" opacity=".75"/>
          <circle cx="429" cy="411" r="2.4" fill="#fff" opacity=".75"/>
          <path d="M 298 397 Q 326 382 354 397" fill="none" stroke="#18203d" stroke-width="6" stroke-linecap="round"/>
          <path d="M 410 397 Q 438 382 466 397" fill="none" stroke="#18203d" stroke-width="6" stroke-linecap="round"/>
        </g>`;
  const blush =
    f.blush > 0
      ? `<ellipse cx="296" cy="462" rx="27" ry="12" fill="#ff94a6" opacity="${f.blush}"/><ellipse cx="466" cy="462" rx="27" ry="12" fill="#ff94a6" opacity="${f.blush}"/>`
      : '';
  return `${svgOpen('0 0 760 1200', 'xMidYMid meet')}
<defs>
  <linearGradient id="nsk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9c4"/><stop offset="1" stop-color="#f9c7ad"/></linearGradient>
  <linearGradient id="nblz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#344270"/><stop offset="1" stop-color="#222e57"/></linearGradient>
  <linearGradient id="nhair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a355f"/><stop offset="1" stop-color="#161d3a"/></linearGradient>
</defs>
<!-- 后发 -->
<path d="M 246 406 C 226 264 296 158 382 158 C 474 158 538 270 514 408 L 498 438 L 266 438 Z" fill="url(#nhair)"/>
<!-- 校服 -->
<path d="M 196 1200 L 212 842 C 222 752 286 692 336 664 L 424 664 C 474 692 538 752 548 842 L 564 1200 Z" fill="url(#nblz)"/>
<path d="M 212 842 C 224 902 220 1040 214 1200 L 270 1200 C 268 1058 272 916 284 806 Z" fill="#1d284c" opacity=".65"/>
<path d="M 548 842 C 536 902 540 1040 546 1200 L 490 1200 C 492 1058 488 916 476 806 Z" fill="#1d284c" opacity=".65"/>
<path d="M 318 666 L 380 736 L 442 666 L 468 800 L 420 980 L 380 1040 L 340 980 L 292 800 Z" fill="#fbfaf5" stroke="#e2d9c9" stroke-width="2.5"/>
<path d="M 366 738 L 394 738 L 389 766 L 371 766 Z" fill="#b0454f"/>
<path d="M 371 766 L 389 766 L 408 936 L 380 974 L 352 936 Z" fill="#b0454f"/>
<path d="M 378 800 L 398 880" stroke="#8d3540" stroke-width="5" opacity=".5"/>
<path d="M 332 648 L 380 736 L 328 716 Z" fill="#ffffff" stroke="#d8cfc0" stroke-width="3" stroke-linejoin="round"/>
<path d="M 428 648 L 380 736 L 432 716 Z" fill="#ffffff" stroke="#d8cfc0" stroke-width="3" stroke-linejoin="round"/>
<path d="M 326 662 L 380 762 L 346 816 L 282 728 Z" fill="#33406f" stroke="#1c2544" stroke-width="3" stroke-linejoin="round"/>
<path d="M 434 662 L 380 762 L 414 816 L 478 728 Z" fill="#33406f" stroke="#1c2544" stroke-width="3" stroke-linejoin="round"/>
<circle cx="382" cy="1010" r="7" fill="#d8b37a"/>
<circle cx="382" cy="1090" r="7" fill="#d8b37a"/>
<path d="M 214 848 C 260 760 320 700 356 672" fill="none" stroke="#4d5c92" stroke-width="4" opacity=".55" stroke-linecap="round"/>
<path d="M 546 848 C 500 760 440 700 404 672" fill="none" stroke="#4d5c92" stroke-width="4" opacity=".55" stroke-linecap="round"/>
<!-- 脖子 -->
<path d="M 336 512 L 424 512 L 432 612 L 380 668 L 328 612 Z" fill="#f2c4a8"/>
<path d="M 336 512 L 424 512 L 426 556 C 400 584 360 584 334 556 Z" fill="#dfae93" opacity=".75"/>
<!-- 耳朵与脸 -->
<ellipse cx="254" cy="404" rx="17" ry="28" fill="#f9cfb6"/>
<ellipse cx="506" cy="404" rx="17" ry="28" fill="#f9cfb6"/>
<path d="M 258 398 C 258 408 264 414 270 416" fill="none" stroke="#dcab92" stroke-width="4" stroke-linecap="round"/>
<path d="M 502 398 C 502 408 496 414 490 416" fill="none" stroke="#dcab92" stroke-width="4" stroke-linecap="round"/>
<path d="M 380 252 C 302 252 258 312 258 390 C 258 464 296 534 380 562 C 464 534 502 464 502 390 C 502 312 458 252 380 252 Z" fill="url(#nsk)"/>
<path d="M 300 500 C 332 540 428 540 460 500 C 440 536 410 556 380 562 C 350 556 320 536 300 500 Z" fill="#eab99e" opacity=".45"/>
<!-- 前发 -->
<path d="M 250 402 C 240 268 304 168 380 168 C 464 168 522 256 512 404 C 494 354 474 330 452 312 C 438 342 418 366 382 374 C 352 364 330 342 316 314 C 298 352 276 374 250 402 Z" fill="url(#nhair)"/>
<path d="M 300 238 C 336 200 388 190 432 208" stroke="#4d5c92" stroke-width="6" fill="none" opacity=".55" stroke-linecap="round"/>
<path d="M 448 230 C 476 262 494 306 498 352" stroke="#4d5c92" stroke-width="5" fill="none" opacity=".4" stroke-linecap="round"/>
<path d="M 262 366 C 262 414 270 444 284 466 C 282 424 288 392 300 370 Z" fill="#1a2140"/>
<path d="M 498 366 C 498 414 490 444 476 466 C 478 424 472 392 460 370 Z" fill="#1a2140"/>
<!-- 五官 -->
${f.browL}${f.browR}
${eyes}
<path d="M 382 420 C 378 432 382 438 390 436" fill="none" stroke="#d39c82" stroke-width="4.5" stroke-linecap="round"/>
${blush}
${f.mouth}
${f.extra ?? ''}
</svg>`;
}

/* ============================== 女主占位立绘 ============================== */
function youSprite() {
  return `${svgOpen('0 0 760 1200', 'xMidYMid meet')}
<defs>
  <linearGradient id="ysk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0cd"/><stop offset="1" stop-color="#f9c9b2"/></linearGradient>
  <linearGradient id="yhair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d4757"/><stop offset="1" stop-color="#4a2d3d"/></linearGradient>
  <linearGradient id="ycoat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf1e2"/><stop offset="1" stop-color="#eadbc4"/></linearGradient>
</defs>
<!-- 长发后层 -->
<path d="M 244 400 C 226 250 300 154 380 154 C 468 154 540 252 518 412 C 522 520 540 620 560 720 C 500 700 464 600 470 500 L 290 500 C 296 600 260 700 200 720 C 220 620 238 520 244 400 Z" fill="url(#yhair)"/>
<!-- 制服外套 -->
<path d="M 200 1200 L 216 846 C 228 756 288 696 338 668 L 422 668 C 472 696 532 756 544 846 L 560 1200 Z" fill="url(#ycoat)"/>
<path d="M 322 670 L 380 742 L 438 670 L 456 800 L 380 920 L 304 800 Z" fill="#ffffff"/>
<path d="M 334 650 L 380 742 L 292 742 L 312 704 Z" fill="#33427a"/>
<path d="M 426 650 L 380 742 L 468 742 L 448 704 Z" fill="#33427a"/>
<path d="M 380 742 L 360 790 L 380 812 L 400 790 Z" fill="#d94f62"/>
<path d="M 380 800 L 356 900 L 380 960 L 404 900 Z" fill="#d94f62"/>
<circle cx="382" cy="1040" r="9" fill="#c9a678"/>
<path d="M 222 850 C 264 762 318 704 352 678" fill="none" stroke="#cdbba0" stroke-width="4" opacity=".7" stroke-linecap="round"/>
<!-- 脖子 -->
<path d="M 340 512 L 420 512 L 428 612 L 380 670 L 332 612 Z" fill="#f2c4a8"/>
<!-- 耳朵与脸 -->
<ellipse cx="256" cy="404" rx="16" ry="26" fill="#f9cfb6"/>
<ellipse cx="504" cy="404" rx="16" ry="26" fill="#f9cfb6"/>
<path d="M 380 250 C 306 250 260 310 260 388 C 260 462 298 532 380 560 C 462 532 500 462 500 388 C 500 310 454 250 380 250 Z" fill="url(#ysk)"/>
<!-- 前发 -->
<path d="M 248 402 C 238 264 304 164 382 164 C 466 164 524 256 512 406 C 494 352 474 326 452 306 C 436 340 414 360 382 366 C 352 356 330 336 316 306 C 296 346 274 372 248 402 Z" fill="url(#yhair)"/>
<path d="M 262 370 C 260 432 268 470 284 500 C 284 448 290 410 302 380 Z" fill="#573448"/>
<path d="M 498 370 C 500 432 492 470 476 500 C 476 448 470 410 458 380 Z" fill="#573448"/>
<path d="M 306 238 C 342 202 392 194 434 212" stroke="#9a6b7f" stroke-width="6" fill="none" opacity=".6" stroke-linecap="round"/>
<!-- 眼睛（更大更圆） -->
<g>
  <path d="M 296 362 Q 320 356 344 364" stroke="#3a2634" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M 418 364 Q 442 356 466 362" stroke="#3a2634" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M 294 396 Q 322 372 352 396" fill="none" stroke="#3a2634" stroke-width="6" stroke-linecap="round"/>
  <path d="M 410 396 Q 440 372 468 396" fill="none" stroke="#3a2634" stroke-width="6" stroke-linecap="round"/>
  <ellipse cx="326" cy="406" rx="25" ry="18" fill="#fdfdfb"/>
  <ellipse cx="438" cy="406" rx="25" ry="18" fill="#fdfdfb"/>
  <ellipse cx="329" cy="406" rx="12" ry="14" fill="#5a3a2e"/>
  <ellipse cx="435" cy="406" rx="12" ry="14" fill="#5a3a2e"/>
  <circle cx="334" cy="399" r="4.5" fill="#fff"/>
  <circle cx="440" cy="399" r="4.5" fill="#fff"/>
  <circle cx="323" cy="413" r="2.4" fill="#fff" opacity=".8"/>
  <circle cx="429" cy="413" r="2.4" fill="#fff" opacity=".8"/>
  <path d="M 298 393 Q 322 382 346 391" fill="none" stroke="#3a2634" stroke-width="6" stroke-linecap="round"/>
  <path d="M 414 391 Q 438 382 462 393" fill="none" stroke="#3a2634" stroke-width="6" stroke-linecap="round"/>
</g>
<path d="M 382 424 C 378 434 382 438 389 437" fill="none" stroke="#d39c82" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="298" cy="462" rx="26" ry="12" fill="#ff94a6" opacity=".22"/>
<ellipse cx="462" cy="462" rx="26" ry="12" fill="#ff94a6" opacity=".22"/>
<path d="M 350 484 Q 382 510 414 482" fill="none" stroke="#b25d5d" stroke-width="6" stroke-linecap="round"/>
</svg>`;
}

/* ============================== 写入文件 ============================== */
const files = [
  [path.join(img, 'title.svg'), titleScene()],
  [path.join(img, 'bg', 'campus_gate.svg'), campusGate()],
  [path.join(img, 'bg', 'classroom_day.svg'), classroomDay()],
  [path.join(img, 'bg', 'corridor_sunset.svg'), corridorSunset()],
  [path.join(img, 'bg', 'rooftop_night.svg'), rooftopNight()],
  [path.join(img, 'cg', 'cg_rooftop.svg'), cgRooftop()],
  [path.join(img, 'chars', 'you', 'default.svg'), youSprite()],
];
for (const expr of Object.keys(NIUFACES)) {
  files.push([path.join(img, 'chars', 'niu', `${expr}.svg`), niuSprite(expr)]);
}
for (const [file, content] of files) fs.writeFileSync(file, content, 'utf8');
console.log(`✓ 占位图像已生成：${files.length} 个 SVG → public/assets/images/`);
