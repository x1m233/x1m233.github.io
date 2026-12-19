# 停止 moo-vn 服务（按端口）
$ErrorActionPreference = 'SilentlyContinue'
$port = 8787
Get-NetTCPConnection -LocalPort $port -State Listen | ForEach-Object {
  Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
}
Start-Sleep -Milliseconds 500
Write-Host "[moo-vn] stopped (port $port)"
