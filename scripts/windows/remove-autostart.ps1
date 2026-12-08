# Stops the dashboard from starting by itself when you log in to Windows.
$link = Join-Path ([Environment]::GetFolderPath("Startup")) "Personal dashboard.lnk"
if (Test-Path $link) { Remove-Item $link; Write-Host "Autostart is off." } else { Write-Host "Autostart was already off." }
