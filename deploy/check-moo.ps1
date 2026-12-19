# 巡检：端口没监听就重新拉起。计划任务每 5 分钟执行一次。
$ErrorActionPreference = 'SilentlyContinue'
$port = 8787
$root = 'C:\wwwroot\moo-vn'

$conn = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if (-not $conn) {
  & (Join-Path $root 'start-moo.ps1')
}
