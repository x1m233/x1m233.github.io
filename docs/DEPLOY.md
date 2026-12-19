# 部署说明（云服务器 · Windows Server）

## GitHub Pages 静态站

| 项 | 值 |
| --- | --- |
| 公开地址 | <https://x1m233.github.io/> |
| 源码仓库 | <https://github.com/x1m233/x1m233.github.io> |
| 自动部署 | `.github/workflows/pages.yml`，每次 `main` 分支推送后构建 `dist/web` 并发布 |
| 构建环境变量 | `VITE_STATIC_PAGES=1` |

GitHub Pages 只运行 Vite 构建出的纯前端：本地存档、自动存档、图鉴、开场动画、音乐与云端服务器版一致；不运行 Fastify / SQLite，因此静态版隐藏「云端存档码」入口并关闭访问分析请求。需要用云端存档码时访问下方 Node 完整版。工作流可在仓库的 **Actions → Deploy GitHub Pages** 手动重跑；首次发布需在仓库 **Settings → Pages → Build and deployment** 确认 Source 为 **GitHub Actions**。

若以后将 Node 后端部署到支持 HTTPS + CORS 的域名，可在工作流构建步骤加 `VITE_API_BASE: https://你的后端域名`，静态版就会重新启用 `/api` 存档与分析；不要填本机 HTTP 地址（HTTPS 页面会拦截混合内容）。

---

## 云服务器信息（Node 完整版）

## 服务器信息

| 项 | 值 |
| --- | --- |
| 公网 IP | `124.221.0.97` |
| 访问地址 | `http://124.221.0.97:8787/` |
| 登录方式 | `ssh Administrator@124.221.0.97`（本机默认密钥已配置可免密） |
| 系统 / Node | Windows Server，hostname `10_0_0_2`，Node `v24.15.0`，`C:\Program Files\nodejs\node.exe` |
| 部署目录 | `C:\wwwroot\moo-vn` |
| 端口 | TCP `8787`（当前未被其他服务占用） |

> 安全组/防火墙：服务器 Windows 防火墙当前是关闭状态；如果本机访问 `http://124.221.0.97:8787/api/health` 超时，请到云服务器控制台安全组放行 **TCP 8787** 入站。微信里直接用 `http://124.221.0.97:8787/` 打开即可（无账号，无需登录）。

## 服务器上的目录

```
C:\wwwroot\moo-vn\
├─ package.json / package-lock.json     仅用于安装生产依赖
├─ node_modules\                        fastify / @fastify/static 等生产依赖
├─ dist\
│  ├─ web\                              前端静态文件（index.html + assets）
│  └─ server\index.js, db.js            后端（tsc 编译产物）
├─ data\moo.sqlite                      SQLite：云端存档码（+ -wal/-shm）
├─ logs\out.log / err.log               服务日志
├─ start-moo.ps1                        启动/重启服务
├─ stop-moo.ps1                         停止服务
├─ check-moo.ps1                        端口巡检（挂了就拉起）
└─ setup-tasks.ps1                      注册计划任务
```

### 计划任务

| 任务名 | 触发 | 作用 |
| --- | --- | --- |
| `moo-vn-start` | 开机启动，SYSTEM 账户 | 运行 `start-moo.ps1` |
| `moo-vn-check` | 每 5 分钟，SYSTEM 账户 | 检查 8787 是否监听，没监听就执行 `start-moo.ps1` |

`start-moo.ps1` 会先杀掉占用 8787 端口的旧进程再启动 Node，因此它会接管这个端口，不要在该端口放其他服务。

## 一键部署（推荐）

在本机项目根目录执行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\deploy-windows.ps1
```

脚本做的事：

1. `npm run build`：编译剧本（`story:build`）→ 类型检查 → Vite 构建 `dist/web` → tsc 编译 `dist/server`
2. 把产物、`package*.json`、运维脚本整理到 `deploy-stage\`
3. SSH 到服务器，建目录，上传 `start/stop/check/setup-tasks` 脚本
4. 停止旧服务
5. 清空并上传 `dist\web`、`dist\server`、`package.json`、`package-lock.json`
6. 在服务器执行 `npm ci --omit=dev` 安装生产依赖
7. 执行 `setup-tasks.ps1` 注册计划任务并启动
8. 本机请求 `http://124.221.0.97:8787/api/health` 和首页做健康检查

> 部署会短暂停服；`data\` 目录不会被清理，云端存档码会保留。

## 手工检查与排障

```powershell
# 健康检查
Invoke-RestMethod http://124.221.0.97:8787/api/health

# 查看服务日志
ssh Administrator@124.221.0.97 "type C:\wwwroot\moo-vn\logs\out.log"
ssh Administrator@124.221.0.97 "type C:\wwwroot\moo-vn\logs\err.log"

# 查看端口监听
ssh Administrator@124.221.0.97 "netstat -ano | findstr :8787 | findstr LISTENING"

# 手工重启
ssh Administrator@124.221.0.97 "powershell -NoProfile -ExecutionPolicy Bypass -File C:\wwwroot\moo-vn\start-moo.ps1"

# 手工停止
ssh Administrator@124.221.0.97 "powershell -NoProfile -ExecutionPolicy Bypass -File C:\wwwroot\moo-vn\stop-moo.ps1"

# 查看计划任务
ssh Administrator@124.221.0.97 "schtasks /query /tn moo-vn-start /fo list & schtasks /query /tn moo-vn-check /fo list"
```

常见问题：

- **访问超时**：云安全组没有放行 TCP 8787 → 在控制台添加入站规则 0.0.0.0/0 → TCP 8787（建议同时限制来源，若只给同学玩可用 IP 段或临时放行）。
- **502 / 连接被拒绝**：服务没起来 → 看 `logs\err.log`，检查 `dist\server\index.js` 是否存在、`node_modules` 是否安装了 `fastify` 与 `@fastify/static`。
- **页面白屏**：多半是上传的 `dist\web` 不完整 → 重新执行部署脚本；确认 `C:\wwwroot\moo-vn\dist\web\index.html` 存在。
- **云端存档码用不了**：检查 `/api/health`；只有 Node 服务在跑时 `/api/saves` 才可用，`/api/saves/CODE` 返回 404 说明码不存在或输入有误（8 位，字母 A-Z + 数字 0-9）。

## 修改端口

如果 8787 被占用或安全组只放行了其他端口，需要把这些文件里的 `8787` 同步改掉：

- `deploy/start-moo.ps1`、`deploy/stop-moo.ps1`、`deploy/check-moo.ps1`、`deploy/setup-tasks.ps1`
- `scripts/deploy-windows.ps1` 里的 `$PORT` 与健康检查 URL
- `docs/DEPLOY.md`、`README.md`

然后重新执行部署脚本，并在云安全组放行新端口。

## 数据与备份

- 云端存档在 `C:\wwwroot\moo-vn\data\moo.sqlite`（SQLite WAL 模式，会有 `moo.sqlite-wal` / `-shm`）。
- 备份：先停止服务，再复制整个 `data` 目录；或使用 SQLite 的 `.backup` 命令在线备份。
- 部署不会删除 `data` 目录。
- 云端存档码相当于「那份存档的钥匙」，没有账号体系；拿到码的人可以读取该存档。前端上传的只是游戏进度 JSON（名字、剧情位置、变量、对话记录），不含任何登录凭据。

## 微信浏览器注意

- 链接就是 `http://124.221.0.97:8787/`，竖屏页面完整适配手机。
- 微信里第一次点击（开始新故事 / 继续）会解锁音频播放；BGM 与音效需要这次点击后才会响。
- 纯 HTTP 下浏览器剪贴板 API 可能不可用，云存档码的「复制」有降级方案（选中文本复制）；也可以让同学直接截图或手抄 8 位码。
- 若微信提示链接风险或打开缓慢，属于域名/端口层面的提示（当前用 IP + 端口）；可以直接用手机浏览器打开，或后续再考虑域名 + HTTPS（不影响现有部署）。
