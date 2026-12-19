# 一键部署到云服务器（Windows Server）：124.221.0.97:8787
# 用法（在项目根目录执行）:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\deploy-windows.ps1
#
# 流程：构建 → 暂存 → 上传运维脚本 → 停旧服务 → 清理并上传 dist / package → npm ci --omit=dev
#       → 注册计划任务（开机启动 + 5 分钟巡检）→ 启动 → 本机探测健康检查与首页
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$RH = 'Administrator@124.221.0.97'
$RDP = 'C:/wwwroot/moo-vn'
$PORT = 8787
$ssh = 'C:\Windows\System32\OpenSSH\ssh.exe'
$scp = 'C:\Windows\System32\OpenSSH\scp.exe'
$sshOpts = @('-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ConnectTimeout=15')
$stage = Join-Path $root 'deploy-stage'

function Run([string]$exe, [string[]]$arguments) {
  Write-Host ("> " + $exe + " " + ($arguments -join ' '))
  & $exe @arguments
  if ($LASTEXITCODE -ne 0) {
    throw ("命令失败 ($LASTEXITCODE): $exe")
  }
}

Write-Host '[1/6] 构建...'
Push-Location $root
try {
  Run 'npm' @('run', 'build')
} finally {
  Pop-Location
}

Write-Host '[2/6] 准备发布文件...'
if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
New-Item -ItemType Directory -Path (Join-Path $stage 'dist') -Force | Out-Null
Copy-Item -Recurse -Force (Join-Path $root 'dist\web') (Join-Path $stage 'dist\web')
Copy-Item -Recurse -Force (Join-Path $root 'dist\server') (Join-Path $stage 'dist\server')
Copy-Item -Force (Join-Path $root 'package.json') $stage
Copy-Item -Force (Join-Path $root 'package-lock.json') $stage
foreach ($f in 'start-moo.ps1', 'stop-moo.ps1', 'check-moo.ps1', 'setup-tasks.ps1') {
  Copy-Item -Force (Join-Path $root "deploy\$f") $stage
}

Write-Host '[3/6] 准备服务器目录并上传运维脚本...'
Run $ssh ($sshOpts + @($RH, 'if not exist C:\wwwroot\moo-vn mkdir C:\wwwroot\moo-vn & if not exist C:\wwwroot\moo-vn\data mkdir C:\wwwroot\moo-vn\data & if not exist C:\wwwroot\moo-vn\logs mkdir C:\wwwroot\moo-vn\logs'))
Run $scp ($sshOpts + @(
  (Join-Path $stage 'start-moo.ps1'),
  (Join-Path $stage 'stop-moo.ps1'),
  (Join-Path $stage 'check-moo.ps1'),
  (Join-Path $stage 'setup-tasks.ps1'),
  "${RH}:${RDP}/"
))
Run $ssh ($sshOpts + @($RH, 'powershell -NoProfile -ExecutionPolicy Bypass -File C:\wwwroot\moo-vn\stop-moo.ps1'))

Write-Host '[4/6] 上传前端与后端...'
Run $ssh ($sshOpts + @($RH, 'rmdir /s /q C:\wwwroot\moo-vn\dist 2>nul & mkdir C:\wwwroot\moo-vn\dist'))
Run $scp ($sshOpts + @(
  '-r',
  (Join-Path $stage 'dist\web'),
  (Join-Path $stage 'dist\server'),
  "${RH}:${RDP}/dist/"
))
Run $scp ($sshOpts + @(
  (Join-Path $stage 'package.json'),
  (Join-Path $stage 'package-lock.json'),
  "${RH}:${RDP}/"
))

Write-Host '[5/6] 安装生产依赖（npm ci --omit=dev）...'
Run $ssh ($sshOpts + @($RH, 'cd /d C:\wwwroot\moo-vn && npm ci --omit=dev --no-audit --no-fund'))

Write-Host '[6/6] 注册计划任务并启动...'
Run $ssh ($sshOpts + @($RH, 'powershell -NoProfile -ExecutionPolicy Bypass -File C:\wwwroot\moo-vn\setup-tasks.ps1'))

Start-Sleep -Seconds 2
try {
  $h = Invoke-RestMethod -Uri "http://124.221.0.97:$PORT/api/health" -TimeoutSec 12
  Write-Host ('[OK] health: ' + ($h | ConvertTo-Json -Compress))
  $page = Invoke-WebRequest -Uri "http://124.221.0.97:$PORT/" -UseBasicParsing -TimeoutSec 12
  Write-Host ("[OK] index: HTTP " + $page.StatusCode)
  Write-Host ''
  Write-Host "部署完成：http://124.221.0.97:$PORT/"
} catch {
  Write-Host ''
  Write-Host '[WARN] 本机访问服务器端口失败——多半是云安全组未放行 TCP 8787。'
  Write-Host ('原因：' + $_.Exception.Message)
  exit 1
}
