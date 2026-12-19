// 生成横屏（16:9，1600×900）占位素材：标题、4 张背景、1 张 CG。
// 立体占位素材（竖屏）由 gen-placeholders.mjs 生成；正式素材同名覆盖即可。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const img = path.join(root, 'public', 'assets', 'images');
for (const d of ['bg', 'cg']) fs.mkdirSync(path.join(img, d), { recursive: true });

const open = (vb = '0 0 1600 900') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="xMidYMid slice">`;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const cloud = (x, y, s, opacity = 0.9) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="${opacity}"><ellipse cx="0" cy="0" rx="62" ry="26"/><ellipse cx="-38" cy="-8" rx="34" ry="24"/><ellipse cx="30" cy="-14" rx="40" ry="26"/><ellipse cx="72" cy="2" rx="30" ry="18"/></g>`;

const tree = (x, y, s, flip = false) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">
  <path d="M 20 0 C 50 -150 42 -280 18 -390 L 48 -390 C 74 -280 86 -150 78 0 Z" fill="#7a5138"/>
  <circle cx="40" cy="-460" r="95" fill="#5aa85f"/>
  <circle cx="-10" cy="-410" r="72" fill="#6bbd6f"/>
  <circle cx="105" cy="-400" r="70" fill="#7bc97c"/>
  <circle cx="42" cy="-500" r="60" fill="#86d287"/>
  <circle cx="30" cy="-430" r="40" fill="#95dc95" opacity=".7"/>
</g>`;

const blossoms = (pts) =>
  pts
    .map(
      ([x, y, r]) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="${r > 13 ? '#ffc1d2' : '#ffd7e2'}" opacity=".95"/><circle cx="${x - r * 0.25}" cy="${y - r * 0.2}" r="${r * 0.25}" fill="#fff4f7"/>`,
    )
    .join('');

/* ============================== 标题（横屏） ============================== */
function titleWide() {
  const rnd = rng(51);
  let petals = '';
  for (let i = 0; i < 30; i++) {
    const x = rnd() * 1600;
    const y = 40 + rnd() * 700;
    const r = 3 + rnd() * 4;
    petals += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(r * 1.8).toFixed(1)}" ry="${r.toFixed(1)}" fill="#ffc3d3" opacity="${(0.4 + rnd() * 0.4).toFixed(2)}" transform="rotate(${(rnd() * 120 - 60).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"/>`;
  }
  return `${open()}
<defs>
  <linearGradient id="tsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd8ff"/><stop offset=".42" stop-color="#d7edff"/><stop offset=".7" stop-color="#ffe4ec"/><stop offset="1" stop-color="#fff2d8"/></linearGradient>
  <radialGradient id="tsun" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#fffce6"/><stop offset="1" stop-color="#ffd585"/></radialGradient>
  <linearGradient id="tlawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9bd68f"/><stop offset="1" stop-color="#6bbd76"/></linearGradient>
  <linearGradient id="tveil" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fffaf2" stop-opacity=".55"/><stop offset=".55" stop-color="#fffaf2" stop-opacity="0"/></linearGradient>
  <radialGradient id="tvig" cx=".5" cy=".5" r=".72"><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#8a6a8a" stop-opacity=".16"/></radialGradient>
</defs>
<rect width="1600" height="900" fill="url(#tsky)"/>
<circle cx="1290" cy="185" r="135" fill="#fff5cf" opacity=".3"/>
<circle cx="1290" cy="185" r="88" fill="url(#tsun)"/>
${cloud(250, 150, 1.25, 0.85)}${cloud(760, 100, 0.8, 0.8)}${cloud(1170, 300, 0.65, 0.6)}
<g fill="none" stroke="#5f7fa8" stroke-width="3" stroke-linecap="round" opacity=".55">
  <path d="M 930 230 q 12 -12 24 0 q 12 -12 24 0"/><path d="M 1000 190 q 10 -10 20 0 q 10 -10 20 0"/>
</g>
<!-- 远处校园 -->
<g>
  <rect x="530" y="565" width="200" height="230" fill="#f8d7d5"/>
  <rect x="870" y="565" width="200" height="230" fill="#f8d7d5"/>
  <polygon points="510,568 560,505 700,505 732,568" fill="#d9a09a"/>
  <polygon points="868,568 900,505 1040,505 1090,568" fill="#d9a09a"/>
  <rect x="720" y="490" width="160" height="305" fill="#fbe3df"/>
  <polygon points="704,498 800,416 896,498" fill="#d9a09a"/>
  <circle cx="800" cy="545" r="25" fill="#fffdf4" stroke="#c98d86" stroke-width="5"/>
  <path d="M 800 545 L 800 530 M 800 545 L 812 552" stroke="#5a4a42" stroke-width="4" stroke-linecap="round" fill="none"/>
  <rect x="780" y="620" width="40" height="90" rx="20" fill="#a9c9e6"/>
  <g fill="#a9c9e6" opacity=".9">
    <rect x="560" y="610" width="44" height="52" rx="4"/><rect x="636" y="610" width="44" height="52" rx="4"/>
    <rect x="920" y="610" width="44" height="52" rx="4"/><rect x="996" y="610" width="44" height="52" rx="4"/>
  </g>
</g>
<!-- 草坪 -->
<path d="M 0 700 C 300 660 520 700 800 690 C 1080 700 1320 660 1600 700 L 1600 900 L 0 900 Z" fill="url(#tlawn)"/>
<path d="M 0 700 C 300 660 520 700 800 690 C 1080 700 1320 660 1600 700" fill="none" stroke="#fff3d8" stroke-width="5" opacity=".5"/>
<g fill="#57a862">
  <ellipse cx="130" cy="760" rx="190" ry="80"/><ellipse cx="1480" cy="750" rx="180" ry="86"/>
  <ellipse cx="1360" cy="840" rx="240" ry="100" fill="#62b46d"/><ellipse cx="200" cy="850" rx="260" ry="110" fill="#62b46d"/>
</g>
<g fill="#8fd68f" opacity=".8">
  <circle cx="80" cy="700" r="86"/><circle cx="280" cy="740" r="64"/><circle cx="1500" cy="690" r="84"/><circle cx="1300" cy="730" r="68"/>
</g>
<!-- 樱花枝 -->
<g stroke="#6b4a45" stroke-linecap="round" fill="none">
  <path d="M -20 60 C 120 110 220 160 360 140" stroke-width="10"/>
  <path d="M 130 108 C 170 70 220 56 270 46" stroke-width="6"/>
  <path d="M 240 142 C 280 190 330 210 380 214" stroke-width="5"/>
</g>
${blossoms([[40, 78, 18], [90, 100, 22], [150, 128, 18], [210, 150, 23], [265, 148, 18], [312, 142, 22], [172, 78, 16], [226, 60, 20], [272, 48, 14], [380, 214, 17], [336, 200, 15], [468, 158, 15], [420, 138, 13]])}
<g transform="translate(1600 0) scale(-1 1)" stroke="#6b4a45" stroke-linecap="round" fill="none">
  <path d="M -20 60 C 120 110 220 160 360 140" stroke-width="10"/>
  <path d="M 130 108 C 170 70 220 56 270 46" stroke-width="6"/>
  <path d="M 240 142 C 280 190 330 210 380 214" stroke-width="5"/>
</g>
${blossoms([[40, 78, 18], [90, 100, 22], [150, 128, 18], [210, 150, 23], [265, 148, 18], [312, 142, 22], [172, 78, 16], [226, 60, 20], [272, 48, 14], [380, 214, 17], [336, 200, 15], [468, 158, 15], [420, 138, 13]].map(([x, y, r]) => [1600 - x, y, r]))}
${petals}
<rect width="1600" height="900" fill="url(#tveil)"/>
<rect width="1600" height="900" fill="url(#tvig)"/>
</svg>`;
}

/* ============================== 校门口（横屏） ============================== */
function campusGateWide() {
  const rnd = rng(102);
  let flowers = '';
  for (let i = 0; i < 46; i++) {
    const x = 30 + rnd() * 1540;
    const y = 670 + rnd() * 220;
    flowers += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(2 + rnd() * 3).toFixed(1)}" fill="${['#fff3b0', '#ffd6e0', '#ffffff'][i % 3]}" opacity=".8"/>`;
  }
  let petals = '';
  for (let i = 0; i < 26; i++) {
    const x = 60 + rnd() * 1480;
    const y = 40 + rnd() * 480;
    const r = 3 + rnd() * 3;
    petals += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(r * 1.7).toFixed(1)}" ry="${r.toFixed(1)}" fill="#ffc6d4" opacity=".75" transform="rotate(${(rnd() * 80 - 40).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"/>`;
  }
  let windows = '';
  for (const wx of [460, 548, 636, 920, 1008, 1096]) {
    for (const wy of [392, 492]) {
      windows += `<rect x="${wx}" y="${wy}" width="56" height="68" rx="5" fill="#a6d9f4" stroke="#fffaf0" stroke-width="5"/>`;
      windows += `<path d="M ${wx + 28} ${wy} L ${wx + 28} ${wy + 68}" stroke="#fffaf0" stroke-width="3" opacity=".8"/>`;
    }
  }
  const bars = Array.from({ length: 16 }, (_, k) => `<rect x="${688 + k * 15}" y="640" width="6" height="160" fill="#3d5a80" opacity=".9"/>`).join('');
  return `${open()}
<defs>
  <linearGradient id="gsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86ccf7"/><stop offset=".55" stop-color="#d3efff"/><stop offset="1" stop-color="#fff2d9"/></linearGradient>
  <radialGradient id="gsun" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#fffbe0"/><stop offset="1" stop-color="#ffcf5a"/></radialGradient>
  <linearGradient id="ggrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8cd381"/><stop offset="1" stop-color="#57a85d"/></linearGradient>
  <linearGradient id="gpath" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2e1c4"/><stop offset="1" stop-color="#e8cfa8"/></linearGradient>
  <linearGradient id="gwall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#ffe8c9"/></linearGradient>
</defs>
<rect width="1600" height="900" fill="url(#gsky)"/>
<circle cx="1370" cy="120" r="92" fill="#fff3c4" opacity=".28"/>
<circle cx="1370" cy="120" r="52" fill="url(#gsun)"/>
${cloud(230, 125, 1.2)}${cloud(760, 90, 0.8)}${cloud(1180, 270, 0.6, 0.75)}
<g opacity=".55" fill="#c9dff0"><rect x="0" y="520" width="160" height="130"/><rect x="1480" y="500" width="120" height="150"/><rect x="120" y="560" width="80" height="90"/></g>
<g>
  <rect x="430" y="330" width="290" height="310" fill="url(#gwall)"/>
  <rect x="880" y="330" width="290" height="310" fill="url(#gwall)"/>
  <polygon points="410,334 460,278 700,278 734,334" fill="#e2a97f"/>
  <polygon points="866,334 900,278 1140,278 1190,334" fill="#e2a97f"/>
  <rect x="720" y="240" width="160" height="400" fill="#fff3df"/>
  <polygon points="700,250 800,150 900,250" fill="#d58f65"/>
  <rect x="796" y="104" width="6" height="52" fill="#b87b55"/>
  <path d="M 802 108 L 852 120 L 802 134 Z" fill="#ff8d9b"/>
  <circle cx="800" cy="336" r="34" fill="#fffdf4" stroke="#b87b55" stroke-width="7"/>
  <path d="M 800 336 L 800 314 M 800 336 L 817 344" stroke="#5a4a42" stroke-width="5" stroke-linecap="round" fill="none"/>
  ${windows}
  <rect x="776" y="436" width="48" height="72" rx="24" fill="#7fb7d9" stroke="#fffaf0" stroke-width="5"/>
  <rect x="764" y="530" width="72" height="110" fill="#e7c7a3" stroke="#fffaf0" stroke-width="5"/>
</g>
<rect x="0" y="640" width="1600" height="260" fill="url(#ggrass)"/>
<path d="M 640 640 L 960 640 L 1280 900 L 320 900 Z" fill="url(#gpath)"/>
<path d="M 720 650 L 760 650 L 900 900 L 700 900 Z" fill="#fff3de" opacity=".45"/>
${flowers}
${tree(140, 830, 1.25)}
${tree(1460, 830, 1.25, true)}
<g>
  <rect x="600" y="600" width="78" height="230" rx="6" fill="#fff3df"/>
  <rect x="592" y="584" width="94" height="26" rx="7" fill="#e3aa7f"/>
  <rect x="922" y="600" width="78" height="230" rx="6" fill="#fff3df"/>
  <rect x="914" y="584" width="94" height="26" rx="7" fill="#e3aa7f"/>
  <rect x="678" y="628" width="244" height="12" fill="#3d5a80"/>
  <rect x="678" y="700" width="244" height="9" fill="#3d5a80" opacity=".9"/>
  ${bars}
  <rect x="690" y="546" width="220" height="66" rx="12" fill="#fff9ec" stroke="#d9a06f" stroke-width="6"/>
  <text x="800" y="590" text-anchor="middle" font-family="system-ui, 'Microsoft YaHei', 'PingFang SC', sans-serif" font-size="32" font-weight="800" fill="#3a4f73" letter-spacing="4">致远中学</text>
</g>
${petals}
</svg>`;
}

/* ============================== 教室（横屏） ============================== */
function classroomDayWide() {
  const notes = [
    [1260, 590, -3, '#ffd9a0'],
    [1330, 578, 2, '#ffc2cc'],
    [1400, 592, -2, '#bfe3d7'],
    [1336, 640, 3, '#fff3b0'],
    [1410, 648, 4, '#c7d8ff'],
  ]
    .map(
      ([x, y, r, c]) =>
        `<g transform="rotate(${r} ${x + 30} ${y + 18})"><rect x="${x}" y="${y}" width="64" height="46" rx="4" fill="${c}" stroke="#b99a78" stroke-width="2"/><circle cx="${x + 32}" cy="${y + 7}" r="3" fill="#d9534f"/></g>`,
    )
    .join('');
  const desk = (x, y, w) => `<g>
    <rect x="${x + 12}" y="${y - 40}" width="${w - 24}" height="30" rx="6" fill="#b98555" stroke="#8f623e" stroke-width="3"/>
    <polygon points="${x},${y} ${x + w},${y} ${x + w + 30},${y + 40} ${x - 30},${y + 40}" fill="#d9a262" stroke="#a4754a" stroke-width="4"/>
    <rect x="${x + 16}" y="${y + 40}" width="16" height="150" fill="#8a6548"/>
    <rect x="${x + w - 34}" y="${y + 40}" width="16" height="150" fill="#8a6548"/>
  </g>`;
  return `${open()}
<defs>
  <linearGradient id="csky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ecdf4"/><stop offset=".7" stop-color="#d9f1ff"/><stop offset="1" stop-color="#f3fbff"/></linearGradient>
  <linearGradient id="cwall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf5e6"/><stop offset="1" stop-color="#f3e3c8"/></linearGradient>
  <linearGradient id="cfloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0b784"/><stop offset="1" stop-color="#c79660"/></linearGradient>
  <linearGradient id="board" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#356a56"/><stop offset="1" stop-color="#254a3c"/></linearGradient>
  <linearGradient id="beam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4" stop-opacity=".5"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient>
  <clipPath id="winclip"><rect x="80" y="118" width="480" height="420"/></clipPath>
</defs>
<rect width="1600" height="900" fill="url(#cwall)"/>
<rect x="0" y="650" width="1600" height="250" fill="url(#cfloor)"/>
<path d="M 0 652 L 1600 652" stroke="#bd8d5b" stroke-width="6" opacity=".6"/>
<g opacity=".3" stroke="#b98a58" stroke-width="2">
  <path d="M 0 740 L 1600 740"/><path d="M 0 820 L 1600 820"/>
  <path d="M 400 652 L 320 900"/><path d="M 760 652 L 810 900"/><path d="M 1120 652 L 1230 900"/>
</g>
<!-- 窗户 -->
<rect x="66" y="104" width="508" height="448" rx="10" fill="#fff9ec" stroke="#d8c3a0" stroke-width="12"/>
<g clip-path="url(#winclip)">
  <rect x="80" y="118" width="480" height="420" fill="url(#csky)"/>
  ${cloud(180, 200, 0.7, 0.85)}${cloud(400, 290, 0.5, 0.7)}
  <circle cx="470" cy="190" r="42" fill="#fff2b8"/>
  <g fill="#7cc47b"><circle cx="120" cy="520" r="90"/><circle cx="270" cy="545" r="100"/><circle cx="430" cy="530" r="86"/></g>
  <rect x="80" y="530" width="480" height="40" fill="#72b473"/>
</g>
<path d="M 240 118 L 240 538" stroke="#f8f1e2" stroke-width="12"/>
<path d="M 400 118 L 400 538" stroke="#f8f1e2" stroke-width="12"/>
<path d="M 80 328 L 560 328" stroke="#f8f1e2" stroke-width="12"/>
<rect x="66" y="552" width="508" height="14" rx="7" fill="#d8c3a0"/>
<!-- 窗帘 -->
<g>
  <rect x="56" y="96" width="62" height="476" rx="20" fill="#ffc9cf"/>
  <path d="M 76 128 L 72 540 M 98 128 L 96 540" stroke="#f3aeb8" stroke-width="4" opacity=".7"/>
  <rect x="60" y="330" width="54" height="18" rx="8" fill="#ff9fb0"/>
  <rect x="522" y="96" width="62" height="476" rx="20" fill="#ffc9cf"/>
  <path d="M 542 128 L 546 540 M 564 128 L 566 540" stroke="#f3aeb8" stroke-width="4" opacity=".7"/>
  <rect x="526" y="330" width="54" height="18" rx="8" fill="#ff9fb0"/>
</g>
<polygon points="80,118 560,118 1040,900 460,900" fill="url(#beam)" opacity=".65"/>
<!-- 黑板 -->
<g>
  <rect x="900" y="118" width="620" height="410" rx="12" fill="#b17448" stroke="#8f5935" stroke-width="6"/>
  <rect x="916" y="134" width="588" height="378" rx="4" fill="url(#board)"/>
  <rect x="932" y="516" width="520" height="12" rx="4" fill="#c99263"/>
  <text x="946" y="204" font-family="system-ui, 'Microsoft YaHei', 'PingFang SC', sans-serif" font-size="34" fill="#f3f1e2" opacity=".9">值日：牛皓轩</text>
  <g stroke="#f3f1e2" stroke-width="3" opacity=".55" fill="none">
    <path d="M 946 240 L 1440 240"/><path d="M 946 274 L 1330 274"/><path d="M 946 308 L 1400 308"/><path d="M 946 342 L 1240 342"/>
  </g>
  <path d="M 1310 430 C 1292 398 1256 416 1274 446 C 1294 476 1340 462 1332 430 C 1328 410 1310 402 1300 418" fill="none" stroke="#ffc7d2" stroke-width="4" stroke-linecap="round" opacity=".9"/>
  <text x="970" y="450" font-family="system-ui, 'Microsoft YaHei', 'PingFang SC', sans-serif" font-size="26" fill="#ffd9a0" opacity=".85">别迟到。</text>
</g>
<!-- 公布栏 -->
<g>
  <rect x="1244" y="566" width="286" height="140" rx="8" fill="#e9d3b0" stroke="#c49b6c" stroke-width="6"/>
  ${notes}
</g>
<!-- 墙钟 -->
<circle cx="800" cy="74" r="34" fill="#fffdf4" stroke="#c8935f" stroke-width="7"/>
<path d="M 800 74 L 800 54 M 800 74 L 815 82" stroke="#5a4a42" stroke-width="5" stroke-linecap="round" fill="none"/>
<!-- 课桌 -->
${desk(170, 720, 320)}
${desk(640, 748, 320)}
${desk(1110, 720, 320)}
<rect width="1600" height="900" fill="#ffd9a0" opacity=".06"/>
</svg>`;
}

/* ============================== 夕阳走廊（横屏） ============================== */
function corridorSunsetWide() {
  const lerp = (a, b, t) => a + (b - a) * t;
  const edge = (t, side) => ({
    x: side === 'right' ? 1600 - 520 * t : 520 * t,
    yTop: 190 * t,
    yBot: 900 - 280 * t,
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
    [0.03, 0.2],
    [0.27, 0.41],
    [0.48, 0.6],
    [0.66, 0.76],
    [0.81, 0.9],
  ];
  let windows = '';
  let beams = '';
  const rnd = rng(303);
  let dust = '';
  for (const [t0, t1] of winRanges) {
    windows += `<polygon points="${quad(t0, t1, 0.15, 0.63, 'right')}" fill="url(#ssky)" stroke="#7d4e37" stroke-width="8" stroke-linejoin="round"/>`;
    const tm = (t0 + t1) / 2;
    const mt = point(tm, 0.15, 'right');
    const mb = point(tm, 0.63, 'right');
    windows += `<line x1="${mt[0].toFixed(1)}" y1="${mt[1].toFixed(1)}" x2="${mb[0].toFixed(1)}" y2="${mb[1].toFixed(1)}" stroke="#7d4e37" stroke-width="5"/>`;
    const lm = point(t0, 0.39, 'right');
    const rm = point(t1, 0.39, 'right');
    windows += `<line x1="${lm[0].toFixed(1)}" y1="${lm[1].toFixed(1)}" x2="${rm[0].toFixed(1)}" y2="${rm[1].toFixed(1)}" stroke="#7d4e37" stroke-width="5"/>`;
    const fa = point(t0, 0.63, 'right');
    const fb = point(t1, 0.63, 'right');
    beams += `<polygon points="${fa[0].toFixed(0)},${fa[1].toFixed(0)} ${fb[0].toFixed(0)},${fb[1].toFixed(0)} ${(fb[0] - 160).toFixed(0)},${Math.min(900, fb[1] + 250).toFixed(0)} ${(fa[0] - 300).toFixed(0)},${Math.min(900, fa[1] + 300).toFixed(0)}" fill="#ffe6ac" opacity=".15"/>`;
  }
  for (let i = 0; i < 34; i++) {
    dust += `<circle cx="${(rnd() * 1600).toFixed(0)}" cy="${(160 + rnd() * 620).toFixed(0)}" r="${(1 + rnd() * 2).toFixed(1)}" fill="#fff0c4" opacity="${(0.2 + rnd() * 0.4).toFixed(2)}"/>`;
  }
  let lockers = `<polygon points="${quad(0.03, 0.32, 0.32, 0.84, 'left')}" fill="#8fa6bd" stroke="#5c7288" stroke-width="5"/>`;
  for (let k = 1; k < 6; k++) {
    const t = lerp(0.03, 0.32, k / 6);
    const a = point(t, 0.32, 'left');
    const b = point(t, 0.84, 'left');
    lockers += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#5c7288" stroke-width="3"/>`;
  }
  const ha = point(0.03, 0.58, 'left');
  const hb = point(0.32, 0.58, 'left');
  lockers += `<line x1="${ha[0].toFixed(1)}" y1="${ha[1].toFixed(1)}" x2="${hb[0].toFixed(1)}" y2="${hb[1].toFixed(1)}" stroke="#5c7288" stroke-width="3"/>`;
  const door = `<polygon points="${quad(0.42, 0.65, 0.32, 0.85, 'left')}" fill="#cf9663" stroke="#8a5a36" stroke-width="5"/>`;
  let floorTiles = '';
  for (let k = -5; k <= 21; k++) {
    floorTiles += `<line x1="${800 + (k - 8) * 18}" y1="560" x2="${800 + (k - 8) * 120}" y2="900" stroke="#7a4634" stroke-width="2" opacity=".2"/>`;
  }
  for (const y of [600, 650, 712, 790, 870]) {
    floorTiles += `<line x1="0" y1="${y}" x2="1600" y2="${y}" stroke="#7a4634" stroke-width="2" opacity=".14"/>`;
  }
  return `${open()}
<defs>
  <linearGradient id="ssky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f58b8"/><stop offset=".45" stop-color="#ff8c78"/><stop offset="1" stop-color="#ffd58a"/></linearGradient>
  <linearGradient id="sfloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2a572"/><stop offset="1" stop-color="#7c4437"/></linearGradient>
  <linearGradient id="swall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe3ba"/><stop offset="1" stop-color="#e9bb84"/></linearGradient>
  <radialGradient id="sglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9b0" stop-opacity=".85"/><stop offset="1" stop-color="#ffc97a" stop-opacity="0"/></radialGradient>
  <linearGradient id="send" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb37a"/><stop offset="1" stop-color="#ff7f79"/></linearGradient>
</defs>
<polygon points="0,0 1600,0 1280,140 320,140" fill="#fbe6c6"/>
<polygon points="0,0 320,140 320,560 0,900" fill="url(#swall)"/>
<polygon points="1600,0 1280,140 1280,560 1600,900" fill="url(#swall)"/>
<polygon points="320,140 1280,140 1280,560 320,560" fill="url(#send)"/>
<polygon points="320,560 1280,560 1600,900 0,900" fill="url(#sfloor)"/>
<!-- 顶灯 -->
<g fill="#fff5d6" opacity=".85">
  <polygon points="420,50 600,44 596,66 430,72"/>
  <polygon points="700,42 880,48 872,70 706,64"/>
  <polygon points="980,50 1160,44 1160,66 992,72"/>
</g>
<!-- 尽头大窗 -->
<rect x="560" y="200" width="480" height="300" rx="8" fill="url(#ssky)" stroke="#7d4e37" stroke-width="9"/>
<path d="M 720 200 L 720 500 M 880 200 L 880 500 M 560 350 L 1040 350" stroke="#7d4e37" stroke-width="7"/>
<circle cx="800" cy="360" r="220" fill="url(#sglow)"/>
<rect x="704" y="560" width="192" height="140" rx="6" fill="#93583f" stroke="#6e3f2d" stroke-width="6"/>
<!-- 右侧窗 -->
${windows}
${lockers}
${door}
${floorTiles}
${beams}
${dust}
<circle cx="1460" cy="260" r="110" fill="url(#sglow)"/>
<rect width="1600" height="900" fill="#ff9f5a" opacity=".07"/>
</svg>`;
}

/* ============================== 夜晚天台（横屏，可带人物） ============================== */
function rooftopWide(withFigures) {
  const rnd = rng(404);
  let stars = '';
  for (let i = 0; i < 150; i++) {
    const x = rnd() * 1600;
    const y = rnd() * 560;
    const r = 0.5 + rnd() * 1.5;
    stars += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#fff8dc" opacity="${(0.25 + rnd() * 0.6).toFixed(2)}"/>`;
  }
  let city = '';
  let bx = -20;
  while (bx < 1600) {
    const w = 60 + rnd() * 90;
    const h = 90 + rnd() * 140;
    const y = 760 - h;
    const fill = ['#131b3f', '#18234b', '#1d2a55'][Math.floor(rnd() * 3)];
    let win = '';
    const cols = Math.floor((w - 16) / 18);
    const rows = Math.floor((h - 18) / 24);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (rnd() < 0.38) {
          win += `<rect x="${(bx + 12 + c * 18).toFixed(0)}" y="${(y + 14 + r * 24).toFixed(0)}" width="7" height="10" fill="#ffd98a" opacity="${(0.3 + rnd() * 0.55).toFixed(2)}"/>`;
        }
      }
    }
    city += `<g><rect x="${bx.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="${fill}"/>${win}</g>`;
    bx += w + 4 + rnd() * 10;
  }
  const p0 = [-30, 300];
  const p1 = [800, 470];
  const p2 = [1630, 320];
  const pts = [];
  for (let k = 0; k <= 30; k++) {
    const t = k / 30;
    pts.push([
      (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
      (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
    ]);
  }
  const wire = pts.map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  let bulbs = '';
  for (let k = 2; k < 30; k += 2) {
    const [x, y] = pts[k];
    bulbs += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + 8).toFixed(1)}" stroke="#4a4360" stroke-width="2"/><circle cx="${x.toFixed(1)}" cy="${(y + 13).toFixed(1)}" r="17" fill="#ffd98a" opacity=".16"/><circle cx="${x.toFixed(1)}" cy="${(y + 13).toFixed(1)}" r="6" fill="#ffe2a0"/><circle cx="${x.toFixed(1)}" cy="${(y + 13).toFixed(1)}" r="2.6" fill="#fff8e0"/>`;
  }
  const railing = `
<g>
  <rect x="0" y="780" width="1600" height="120" fill="url(#rfloor)"/>
  <g stroke="#050a1c" stroke-width="2" opacity=".35">
    <path d="M 0 830 L 1600 830"/><path d="M 0 875 L 1600 875"/>
    <path d="M 380 780 L 320 900"/><path d="M 800 780 L 800 900"/><path d="M 1220 780 L 1280 900"/>
  </g>
  ${Array.from({ length: 23 }, (_, k) => `<rect x="${20 + k * 70}" y="672" width="8" height="120" fill="#1c254a"/>`).join('')}
  <rect x="0" y="664" width="1600" height="11" fill="#222c55"/>
  <rect x="0" y="718" width="1600" height="4" fill="#222c55" opacity=".85"/>
  <rect x="0" y="780" width="1600" height="12" fill="#26315c"/>
</g>`;
  const figures = withFigures
    ? `
<g>
  <!-- 她 -->
  <path d="M 640 900 C 632 790 640 690 664 630 C 648 594 656 544 690 522 C 720 504 760 518 776 552 C 790 584 784 616 762 642 C 796 690 822 790 842 900 Z" fill="#121831"/>
  <circle cx="716" cy="546" r="34" fill="#f7cdb4"/>
  <path d="M 682 548 C 670 498 694 464 728 464 C 764 464 786 498 778 548 C 776 600 788 664 780 706 C 758 688 738 660 722 670 C 706 642 700 608 696 586 C 688 570 684 558 682 548 Z" fill="#0d142c"/>
  <path d="M 774 584 C 784 650 798 720 806 780" stroke="#ffb38a" stroke-width="5" fill="none" opacity=".6" stroke-linecap="round"/>
  <path d="M 760 532 C 774 552 780 586 770 616" stroke="#ffb38a" stroke-width="4" fill="none" opacity=".7" stroke-linecap="round"/>
  <!-- 他 -->
  <path d="M 770 900 C 778 790 794 692 820 636 C 804 600 808 548 832 518 C 856 490 904 496 922 530 C 940 562 934 604 914 634 C 956 684 984 792 1000 900 Z" fill="#0f1734"/>
  <circle cx="878" cy="532" r="38" fill="#f7cdb4"/>
  <path d="M 842 544 C 830 498 856 462 888 462 C 926 462 950 496 942 546 C 936 590 946 618 936 644 C 914 618 890 594 868 604 C 856 586 846 564 842 544 Z" fill="#0b1229"/>
  <path d="M 836 630 C 824 720 812 810 806 870" stroke="#ffb38a" stroke-width="5" fill="none" opacity=".55" stroke-linecap="round"/>
  <path d="M 852 548 C 840 574 838 606 848 632" stroke="#ffb38a" stroke-width="4" fill="none" opacity=".65" stroke-linecap="round"/>
  <path d="M 800 800 C 816 814 836 818 858 812" stroke="#0f1734" stroke-width="18" stroke-linecap="round" fill="none"/>
  <path d="M 812 808 C 826 820 842 820 856 812" stroke="#ffb38a" stroke-width="5" stroke-linecap="round" fill="none" opacity=".65"/>
</g>`
    : '';
  return `${open()}
<defs>
  <linearGradient id="nsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070d29"/><stop offset=".45" stop-color="#141c4d"/><stop offset=".78" stop-color="#3c2f6f"/><stop offset="1" stop-color="#8a4d76"/></linearGradient>
  <linearGradient id="rfloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26305a"/><stop offset="1" stop-color="#141b3c"/></linearGradient>
  <radialGradient id="moon" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#fffce8"/><stop offset="1" stop-color="#ffe9a8"/></radialGradient>
  <radialGradient id="mvig" cx=".5" cy=".45" r=".78"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
  <radialGradient id="horizon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb37a" stop-opacity=".32"/><stop offset="1" stop-color="#ffb37a" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1600" height="900" fill="url(#nsky)"/>
${stars}
<circle cx="1320" cy="150" r="120" fill="#ffe9a8" opacity=".1"/>
<circle cx="1320" cy="150" r="80" fill="#ffe9a8" opacity=".12"/>
<circle cx="1320" cy="150" r="58" fill="url(#moon)"/>
<g fill="#1b1f4a" opacity=".45">
  <ellipse cx="360" cy="230" rx="190" ry="20"/><ellipse cx="1040" cy="270" rx="170" ry="16"/><ellipse cx="700" cy="380" rx="220" ry="18"/>
</g>
<ellipse cx="800" cy="740" rx="700" ry="170" fill="url(#horizon)"/>
${city}
<path d="${wire}" stroke="#3a3350" stroke-width="3" fill="none"/>
${bulbs}
${railing}
${figures}
<rect width="1600" height="900" fill="url(#mvig)"/>
</svg>`;
}

/* ============================== 输出 ============================== */
const files = [
  [path.join(img, 'title_wide.svg'), titleWide()],
  [path.join(img, 'bg', 'campus_gate_wide.svg'), campusGateWide()],
  [path.join(img, 'bg', 'classroom_day_wide.svg'), classroomDayWide()],
  [path.join(img, 'bg', 'corridor_sunset_wide.svg'), corridorSunsetWide()],
  [path.join(img, 'bg', 'rooftop_night_wide.svg'), rooftopWide(false)],
  [path.join(img, 'cg', 'cg_rooftop_wide.svg'), rooftopWide(true)],
];
for (const [file, content] of files) fs.writeFileSync(file, content, 'utf8');
console.log(`✓ 横屏占位图像已生成：${files.length} 个 SVG → public/assets/images/`);
