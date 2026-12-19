# 启动（或重启）moo-vn 服务。可手工执行，也由计划任务 moo-vn-start / moo-vn-check 调用。
# 端口、目录都在这里；改端口时同步改 check-moo.ps1 / stop-moo.ps1 / setup-tasks.ps1 / 部署脚本。
$ErrorActionPreference = 'Continue'

$root = 'C:\wwwroot\moo-vn'
$port = 8787
$node = 'C:\Program Files\nodejs\node.exe'
$logDir = Join-Path $root 'logs'

New-Item -ItemType Directory -Force -Path (Join-Path $root 'data') | Out-Null
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

# 杀掉占用该端口的旧进程（只影响监听这个端口的进程）
Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
  Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
}
Start-Sleep -Milliseconds 700

$env:PORT = "$port"
$env:HOST = '0.0.0.0'
$env:DATA_DIR = (Join-Path $root 'data')
$env:WEB_ROOT = (Join-Path $root 'dist\web')
$env:LOG_LEVEL = 'info'

$outLog = Join-Path $logDir 'out.log'
$errLog = Join-Path $logDir 'err.log'
$proc = Start-Process -FilePath $node `
  -ArgumentList (Join-Path $root 'dist\server\index.js') `
  -WorkingDirectory $root `
  -WindowStyle Hidden `
  -RedirectStandardOutput $outLog `
  -RedirectStandardError $errLog `
  -PassThru

Write-Host ("[moo-vn] started pid " + $proc.Id)
