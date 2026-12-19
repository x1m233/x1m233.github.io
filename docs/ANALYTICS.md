# 访问统计（已并入主线 8787）

> 原 8788 统计实验版已顶替原 8787 原版，统一为单站点、单目录、单端口 8787。8788 端口、目录与对应计划任务均已删除。

## 地址

| 项 | 地址 |
| --- | --- |
| 游戏（带静默访问统计） | http://124.221.0.97:8787/ |
| 公开统计后台 | http://124.221.0.97:8787/__analytics |

## 工作方式

1. 前端入口 `src/main.ts` 在挂载 Vue 后调用 `src/engine/analytics.ts` 的 `installVisitBeacon()`。
2. 页面空闲时通过 `navigator.sendBeacon()` 向同源的 `POST /api/analytics/visit` 发送一条 JSON（失败回退 `fetch(..., { keepalive: true })`）。每次文档加载一条，不随 SPA 切场景重复发送，不等待整页 `load`。
3. 后端 `server/src/analytics.ts` 把服务端可见信息（IP、UA、时间、Host、Accept-Language、Referer）与浏览器公开字段合并写入独立库 `analytics.sqlite`，不读写 `moo.sqlite` 的存档内容。
4. 看板路由 `/__analytics` 读取 `/api/analytics/overview` 与 `/api/analytics/visits`，页面每 15 秒自动刷新。

## 采集字段

- 服务端：IP（`request.ip`）、User-Agent、时间、Host、Accept-Language、Referer。
- 前端：随机访客 ID（`localStorage['moo_analytics_vid_v1']`，仅用于独立设备去重）、路径、来源页、标题、屏幕/可用区域/窗口/视口尺寸、DPR、色深、界面语言、语言列表、时区、时区偏移、`navigator.platform`、CPU 逻辑核数、`deviceMemory`、触点数、在线状态、Cookie 开关、PDF 开关、连接类型（`effectiveType`）。
- UA-CH（若浏览器在安全上下文提供）：品牌、移动标记、平台、平台版本、架构、位数、`model`、完整版本列表。
- 服务端解析 UA 得到系统、浏览器、机型（部分 Android UA 带型号）。
- 粗筛爬虫：UA 命中 `bot|spider|crawl|curl|wget|python|nmap|...` 记为机器人，看板单独计数。

**不采集**：存档、玩家输入的名字、剧情进度、对话记录、IMEI、手机号、微信 ID、通讯录、聊天记录、相册、已安装应用、精确定位；不弹任何权限框，不跳转，不修改游戏状态。

## 保留期

- `visits` 原始明细保留 30 天，启动时与每小时清理一次；超过 30 天的行直接删除。
- `daily_rollup(day, pv, bots)` 永久保留按日聚合的 PV 与机器人计数，所以看板的“总访问量”不会因清理明细而减少；独立设备数只在原始明细保留期内统计。

## 已知限制

- 站点是纯 HTTP。Chromium 的高熵 Client Hints（包括 `model`）只在 HTTPS 或 `localhost` 安全上下文提供，因此公网 HTTP 下通常拿不到高熵 `model`，机型主要靠 UA 解析。
- 微信内置浏览器（XWEB）的 Android UA 常带真实型号（如 `23078RKD5C`），可解析出来；桌面浏览器或精简后的 Chrome UA 只有 `Android 10; K`，此时机型显示“未提供”。iPhone 的 UA 不暴露具体型号，只能知道 iOS 版本。
- 未接入第三方 IP 归属地库；看到的是原始 IP 与运营商 NAT 后的出口地址。
- 爬虫筛选只是 UA 关键词粗筛；微信链接预览、扫描器、代理都可能被记为普通访问或机器人，口径不是绝对精确。

## 公开后台与访问控制

- 看板按用户要求放公网、默认**无鉴权**：任何知道 `/__analytics` 的人都能看到访问明细（含 IP）。
- 如需临时加锁：在 `deploy/start-moo.ps1` 里加 `$env:ANALYTICS_TOKEN = '你的口令'`，重新部署后在 8787 上访问 `http://124.221.0.97:8787/__analytics?key=你的口令`。未带正确 `key` 或 `x-analytics-key` 时看板与统计 API 返回 401。

## 部署与数据位置（单一主线）

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\deploy-windows.ps1
```

- 服务器目录：`C:\wwwroot\moo-vn`（原 8788 目录已改名为该目录并完成重建；原 `moo-vn-analytics` 目录不再存在）。
- 端口：仅 8787（原 8788 已停止并删除）。
- 计划任务：仅 `moo-vn-start`（开机启动）与 `moo-vn-check`（每 5 分钟巡检 8787）；原 `moo-analytics-*` 任务已删除。
- 统计库：`C:\wwwroot\moo-vn\data\analytics.sqlite`（从原 8788 迁移，历史访问数据保留）。
- 游戏存档库：`C:\wwwroot\moo-vn\data\moo.sqlite`（原 8788 实例的独立存档库，全新开始）。
- 原 8787 旧版实例目录与云端存档库已从服务器删除；删除前已在本地备份 `data\moo.sqlite*`（含 3 条旧云端存档）到被 `.gitignore` 排除的 `_backup\moo-vn-legacy-20261219\data\`，需要旧存档只能从该备份恢复。
- 同一浏览器里挂在该域名 `http://124.221.0.97:8787` 下的本地存档/设置仍保留（同源，未被清除）。

## 相关文件

- `src/engine/analytics.ts` 前端探针
- `src/main.ts` 调用探针
- `server/src/analytics.ts` 统计库与 UA 解析
- `server/src/admin-page.ts` 公开看板页面
- `server/src/index.ts` 接入统计端点与看板路由
- `scripts/deploy-windows.ps1` / `deploy/*.ps1` 主线部署与运维脚本
