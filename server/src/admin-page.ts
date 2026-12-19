/** 公开访问统计看板（自包含 HTML/CSS/JS，无任何外部资源）。 */
export function adminPageHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>哞 · 访问统计</title>
<style>
  :root {
    --paper: #f7f2e8;
    --card: #fffdf8;
    --ink: #22304d;
    --muted: #7c8296;
    --line: #e8dfcf;
    --pink: #e05a7a;
    --pink-soft: #fbe4ea;
    --navy: #22304d;
    --green: #2f9e6b;
    --amber: #c98a1c;
    --shadow: 0 10px 30px rgba(34, 48, 77, 0.07);
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    background:
      radial-gradient(900px 420px at 88% -8%, #fde3ea 0%, rgba(253, 227, 234, 0) 60%),
      radial-gradient(700px 380px at -8% 12%, #e3e9fb 0%, rgba(227, 233, 251, 0) 55%),
      var(--paper);
    color: var(--ink);
    font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, -apple-system, "Segoe UI", sans-serif;
    min-height: 100vh;
    padding: 28px 20px 56px;
  }
  .wrap { max-width: 1320px; margin: 0 auto; }
  header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 22px; }
  .brand { display: flex; align-items: center; gap: 14px; }
  .logo {
    width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center;
    background: linear-gradient(145deg, #2b3a5e, #1a2540); color: #ffd9e3; font-size: 26px;
    box-shadow: 0 8px 18px rgba(34, 48, 77, .25);
  }
  h1 { font-size: 24px; margin: 0; letter-spacing: .5px; }
  .sub { color: var(--muted); font-size: 13px; margin-top: 4px; }
  .status {
    display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted);
    background: rgba(255, 253, 248, .8); border: 1px solid var(--line); padding: 8px 14px; border-radius: 999px;
  }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--green); box-shadow: 0 0 0 4px rgba(47, 158, 107, .15); }
  .dot.err { background: #d04545; box-shadow: 0 0 0 4px rgba(208, 69, 69, .15); }
  .cards { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 14px; margin-bottom: 18px; }
  .card {
    background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 16px 18px 15px;
    box-shadow: var(--shadow); position: relative; overflow: hidden; min-height: 112px;
  }
  .card::after { content: ""; position: absolute; right: -18px; top: -18px; width: 62px; height: 62px; border-radius: 50%; background: var(--pink-soft); opacity: .7; }
  .card .label { color: var(--muted); font-size: 13px; margin-bottom: 8px; position: relative; z-index: 1; }
  .card .value { font-size: 30px; font-weight: 700; letter-spacing: -.5px; line-height: 1.1; position: relative; z-index: 1; font-variant-numeric: tabular-nums; }
  .card .foot { color: var(--muted); font-size: 12px; margin-top: 7px; position: relative; z-index: 1; }
  .card.accent .value { color: var(--pink); }
  .panel { background: var(--card); border: 1px solid var(--line); border-radius: 20px; box-shadow: var(--shadow); padding: 20px 22px; margin-bottom: 18px; }
  .panel h2 { font-size: 16px; margin: 0 0 14px; display: flex; flex-wrap: wrap; align-items: baseline; gap: 10px; }
  .hint { color: var(--muted); font-size: 12px; font-weight: 400; }
  .chart { height: 196px; display: flex; align-items: stretch; gap: 6px; padding: 6px 2px 0; overflow-x: auto; }
  .bar-col { flex: 1 1 0; min-width: 34px; display: flex; flex-direction: column; align-items: center; gap: 5px; }
  .bar-val { font-size: 11px; color: var(--muted); height: 14px; line-height: 14px; font-variant-numeric: tabular-nums; }
  .bar-track { flex: 1; width: 100%; max-width: 46px; display: flex; align-items: flex-end; background: linear-gradient(180deg, rgba(232, 223, 207, .25), rgba(232, 223, 207, .55)); border-radius: 9px; overflow: hidden; }
  .bar-fill { width: 100%; min-height: 2px; border-radius: 9px 9px 0 0; background: linear-gradient(180deg, #f07d98, #d94d70); transition: height .35s ease; }
  .bar-col.today .bar-fill { background: linear-gradient(180deg, #4a5f92, #22304d); }
  .bar-label { font-size: 11px; color: var(--muted); white-space: nowrap; }
  .bar-col.today .bar-label { color: var(--ink); font-weight: 600; }
  .empty { color: var(--muted); font-size: 13px; padding: 40px 10px; text-align: center; width: 100%; }
  .tablewrap { overflow-x: auto; margin: 0 -6px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; min-width: 1080px; }
  th { text-align: left; font-weight: 600; color: var(--muted); font-size: 12px; padding: 9px 10px; border-bottom: 1px solid var(--line); white-space: nowrap; position: sticky; top: 0; background: var(--card); }
  td { padding: 10px; border-bottom: 1px solid #f0e9dc; vertical-align: top; }
  tr:last-child td { border-bottom: none; }
  tbody tr:hover { background: #fdf9f0; }
  .mono { font-family: "JetBrains Mono", Consolas, "SFMono-Regular", monospace; font-size: 12px; }
  .ip { font-weight: 600; color: #1e3a5f; white-space: nowrap; }
  .model { font-weight: 600; }
  .small { font-size: 12px; color: var(--muted); }
  .tag { display: inline-block; font-size: 11px; padding: 3px 8px; border-radius: 999px; white-space: nowrap; }
  .tag.ok { background: #e2f5ea; color: #1f7a4f; }
  .tag.bot { background: #fdebcf; color: #91600f; }
  .nowrap { white-space: nowrap; }
  .ellipsis { max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block; }
  .footnote { color: var(--muted); font-size: 12px; margin-top: 12px; line-height: 1.7; }
  @media (max-width: 1080px) { .cards { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  @media (max-width: 640px) {
    body { padding: 18px 12px 40px; }
    .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .card { padding: 13px 14px; min-height: 98px; }
    .card .value { font-size: 25px; }
    .panel { padding: 16px 14px; border-radius: 16px; }
    h1 { font-size: 20px; }
  }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="brand">
      <div class="logo">🐂</div>
      <div>
        <h1>哞 · 访问统计</h1>
        <div class="sub">moo-vn 独立统计后台 · 不读取游戏存档内容</div>
      </div>
    </div>
    <div class="status"><span class="dot" id="dot"></span><span id="status">正在连接…</span></div>
  </header>

  <section class="cards">
    <div class="card accent"><div class="label">总访问量 PV</div><div class="value" id="c-pv">—</div><div class="foot">全历史 · 含机器人</div></div>
    <div class="card"><div class="label">独立设备</div><div class="value" id="c-dev">—</div><div class="foot">原始明细保留期内</div></div>
    <div class="card"><div class="label">今日访问</div><div class="value" id="c-today">—</div><div class="foot" id="c-today-date">—</div></div>
    <div class="card"><div class="label">今日独立设备</div><div class="value" id="c-today-uv">—</div><div class="foot">按北京时间归日</div></div>
    <div class="card"><div class="label">近 24 小时</div><div class="value" id="c-24h">—</div><div class="foot">不含疑似机器人</div></div>
    <div class="card"><div class="label">疑似爬虫 / 扫描</div><div class="value" id="c-bots">—</div><div class="foot">按 UA 关键词粗筛</div></div>
  </section>

  <section class="panel">
    <h2>近 14 天访问趋势 <span class="hint">PV · 粉栏为历史，深蓝为今天；悬停看当日详情</span></h2>
    <div class="chart" id="chart"><div class="empty">加载中…</div></div>
  </section>

  <section class="panel">
    <h2>访问明细 <span class="hint">最新 200 条 · 每 15 秒自动刷新 · 原始 IP 仅保留 30 天</span></h2>
    <div class="tablewrap">
      <table>
        <thead>
          <tr>
            <th>时间</th><th>IP 地址</th><th>机型</th><th>系统 / 浏览器</th>
            <th>屏幕 · 视口 · DPR</th><th>语言 · 时区</th><th>页面</th><th>来源</th><th>标记</th>
          </tr>
        </thead>
        <tbody id="rows"><tr><td colspan="9" class="small">加载中…</td></tr></tbody>
      </table>
    </div>
    <div class="footnote">
      说明：机型优先取浏览器 Client Hints（需要 HTTPS 才可能提供），否则从 User-Agent 里解析；<br>
      Chrome 的 UA 精简后常只剩“Android 10; K”，此时机型显示“未提供”属于正常现象。点击机型单元格可看完整 UA。
    </div>
  </section>
</div>

<script>
(function () {
  var KEY = new URLSearchParams(location.search).get('key') || '';
  var statusEl = document.getElementById('status');
  var dotEl = document.getElementById('dot');

  function api(path, params) {
    var u = new URL(path, location.origin);
    if (KEY) u.searchParams.set('key', KEY);
    if (params) Object.keys(params).forEach(function (k) { u.searchParams.set(k, params[k]); });
    return fetch(u.toString(), { cache: 'no-store' });
  }
  function $(id) { return document.getElementById(id); }
  function setText(id, v) { $(id).textContent = v === null || v === undefined || v === '' ? '—' : String(v); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtTime(ts) {
    var d = new Date(ts + 8 * 3600 * 1000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds());
  }
  function td(text, cls, title) {
    var c = document.createElement('td');
    if (cls) c.className = cls;
    if (text === null || text === undefined || text === '') c.textContent = '—'; else c.textContent = String(text);
    if (title) c.title = title;
    return c;
  }

  function renderOverview(o) {
    setText('c-pv', o.totals && o.totals.pv);
    setText('c-dev', o.uniqueDevices);
    setText('c-today', o.today && o.today.pv);
    setText('c-today-date', o.today && o.today.day ? o.today.day : '');
    setText('c-today-uv', o.today && o.today.devices);
    setText('c-24h', o.last24h);
    setText('c-bots', o.totals && o.totals.bots);

    var chart = $('chart');
    chart.textContent = '';
    var daily = Array.isArray(o.daily) ? o.daily : [];
    var max = 0;
    daily.forEach(function (d) { if (d.pv > max) max = d.pv; });
    if (!daily.length || max === 0) {
      var empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = '还没有访问记录——用手机或电脑打开游戏页面即可看到第一条。';
      chart.appendChild(empty);
      return;
    }
    daily.forEach(function (d) {
      var col = document.createElement('div');
      col.className = 'bar-col' + (d.day === o.today ? ' today' : '');
      col.title = d.day + '：PV ' + d.pv + '，独立设备 ' + (d.devices === null || d.devices === undefined ? '—' : d.devices) + '，疑似机器人 ' + d.bots;
      var val = document.createElement('div');
      val.className = 'bar-val';
      val.textContent = d.pv > 0 ? String(d.pv) : '';
      var track = document.createElement('div');
      track.className = 'bar-track';
      var fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.height = (d.pv > 0 ? Math.max(4, Math.round(d.pv / max * 100)) : 0) + '%';
      track.appendChild(fill);
      var label = document.createElement('div');
      label.className = 'bar-label';
      label.textContent = d.day.slice(5);
      col.appendChild(val);
      col.appendChild(track);
      col.appendChild(label);
      chart.appendChild(col);
    });
  }

  function renderVisits(rows) {
    var body = $('rows');
    body.textContent = '';
    if (!rows || !rows.length) {
      var tr = document.createElement('tr');
      var c = td('还没有访问明细', 'small');
      c.colSpan = 9;
      tr.appendChild(c);
      body.appendChild(tr);
      return;
    }
    rows.forEach(function (r) {
      var tr = document.createElement('tr');
      var d = r.details || {};
      tr.appendChild(td(fmtTime(r.ts), 'mono nowrap'));
      tr.appendChild(td(r.ip || '—', 'mono ip'));
      tr.appendChild(td(r.model || '未提供', 'model', r.ua || ''));

      var env = document.createElement('td');
      var osLine = document.createElement('div');
      osLine.textContent = r.os || '未知系统';
      var brLine = document.createElement('div');
      brLine.className = 'small';
      brLine.textContent = r.browser || '未知浏览器';
      env.appendChild(osLine);
      env.appendChild(brLine);
      tr.appendChild(env);

      var screenTxt = (r.screen_w && r.screen_h ? r.screen_w + '×' + r.screen_h : '—');
      if (r.viewport_w && r.viewport_h) screenTxt += ' · 视口 ' + r.viewport_w + '×' + r.viewport_h;
      if (r.dpr) screenTxt += ' · DPR ' + r.dpr;
      tr.appendChild(td(screenTxt, 'small nowrap'));

      var langTxt = r.language || d.lang || '—';
      if (r.timezone) langTxt += ' · ' + r.timezone;
      tr.appendChild(td(langTxt, 'small'));

      tr.appendChild(td(r.path || '/', 'mono'));
      var src = r.referer || d.referrer || '';
      if (!src) { tr.appendChild(td('直接打开 / 书签', 'small')); }
      else {
        var shortSrc = src;
        try { var u = new URL(src); shortSrc = u.host + (u.pathname === '/' ? '' : u.pathname); } catch (e) {}
        tr.appendChild(td(shortSrc, 'small ellipsis', src));
      }

      var tagCell = document.createElement('td');
      var tag = document.createElement('span');
      tag.className = 'tag ' + (r.bot ? 'bot' : 'ok');
      tag.textContent = r.bot ? '疑似爬虫/脚本' : '正常访问';
      tagCell.appendChild(tag);
      tr.appendChild(tagCell);

      body.appendChild(tr);
    });
  }

  async function refresh() {
    try {
      var res = await Promise.all([api('/api/analytics/overview'), api('/api/analytics/visits', { limit: 200 })]);
      if (!res[0].ok || !res[1].ok) throw new Error('HTTP ' + res[0].status);
      var overview = await res[0].json();
      var visits = await res[1].json();
      renderOverview(overview);
      renderVisits(visits.visits || []);
      dotEl.className = 'dot';
      statusEl.textContent = '已更新 ' + fmtTime(Date.now()).slice(11);
    } catch (e) {
      dotEl.className = 'dot err';
      statusEl.textContent = '连接失败，稍后重试';
    }
  }
  refresh();
  setInterval(refresh, 15000);
})();
</script>
</body>
</html>`;
}
