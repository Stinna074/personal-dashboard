# Starts the dashboard in the background (production build) and writes its output to logs\dashboard.log.
# Used by the Windows startup shortcut. You can also run it by hand.
$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
Set-Location $root

# Node may be installed in your user folder instead of on the PATH.
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  $env:PATH = "$env:USERPROFILE\nodejs;$env:PATH"
}

# Already running? Then there is nothing to do.
if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) {
  Write-Host "The dashboard is already running at http://localhost:3000"
  exit 0
}

New-Item -ItemType Directory -Force -Path (Join-Path $root "logs") | Out-Null
$log = Join-Path $root "logs\dashboard.log"

# First time (or after an update): make the production build.
if (-not (Test-Path (Join-Path $root ".next\BUILD_ID"))) {
  "$(Get-Date -Format 'dd-MM-yyyy HH:mm') Building..." | Add-Content -Encoding UTF8 -Path $log
  & cmd.exe /c "npm run build >> `"$log`" 2>&1"
}

"$(Get-Date -Format 'dd-MM-yyyy HH:mm') Starting dashboard" | Add-Content -Encoding UTF8 -Path $log
Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "npm start >> `"$log`" 2>&1" -WorkingDirectory $root -WindowStyle Hidden
Write-Host "The dashboard is starting at http://localhost:3000"
