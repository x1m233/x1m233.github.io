# 在服务器上注册自启动与巡检计划任务，并立即启动一次。
# 任务：moo-vn-start（开机启动，SYSTEM）；moo-vn-check（每 5 分钟检查端口，挂了就拉起）。
$ErrorActionPreference = 'Continue'
$root = 'C:\wwwroot\moo-vn'
$start = Join-Path $root 'start-moo.ps1'
$check = Join-Path $root 'check-moo.ps1'

$startTr = "powershell -NoProfile -ExecutionPolicy Bypass -File $start"
$checkTr = "powershell -NoProfile -ExecutionPolicy Bypass -File $check"

schtasks /create /tn moo-vn-start /tr $startTr /sc onstart /ru SYSTEM /f | Out-Null
schtasks /create /tn moo-vn-check /tr $checkTr /sc minute /mo 5 /ru SYSTEM /f | Out-Null
schtasks /run /tn moo-vn-start | Out-Null

# 计划任务启动有一定延迟，最多等 20 秒
$conn = $null
for ($i = 0; $i -lt 20; $i++) {
  Start-Sleep -Seconds 1
  $conn = Get-NetTCPConnection -LocalPort 8787 -State Listen -ErrorAction SilentlyContinue
  if ($conn) { break }
}
if ($conn) {
  Write-Host '[moo-vn] LISTENING 8787'
  $conn | Format-Table -AutoSize | Out-String | Write-Host
} else {
  Write-Host '[moo-vn] NOT LISTENING - err.log tail:'
  if (Test-Path (Join-Path $root 'logs\err.log')) {
    Get-Content (Join-Path $root 'logs\err.log') -Tail 30
  }
  if (Test-Path (Join-Path $root 'logs\out.log')) {
    Write-Host '[moo-vn] out.log tail:'
    Get-Content (Join-Path $root 'logs\out.log') -Tail 15
  }
  exit 1
}
