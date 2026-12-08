# Stops the dashboard that runs in the background.
$conns = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if (-not $conns) { Write-Host "The dashboard is not running."; exit 0 }
foreach ($id in ($conns.OwningProcess | Sort-Object -Unique)) {
  # Stop the server and the npm/cmd windows that started it.
  & taskkill /PID $id /T /F | Out-Null
}
Write-Host "The dashboard is stopped."
