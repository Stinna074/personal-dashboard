# Gets the newest version from GitHub, rebuilds it and starts it again.
# Your data stays: a copy of the database is made first, and updates never delete what you entered.
$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
Set-Location $root
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { $env:PATH = "$env:USERPROFILE\nodejs;$env:PATH" }

if (-not (Test-Path (Join-Path $root ".git"))) {
  Write-Host "This folder was not downloaded with git, so it can't update itself."
  Write-Host "Download the newest version, copy prisma\dev.db, prisma\settings.key, the uploads folder and .env.local into it, and double-click Install.cmd there."
  exit 1
}

& (Join-Path $PSScriptRoot "stop-dashboard.ps1")

# Safety copy of the database (the newest 5 are kept).
$db = Join-Path $root "prisma\dev.db"
if (Test-Path $db) {
  $dir = Join-Path $root "backups"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  Copy-Item $db (Join-Path $dir ("before-update-" + (Get-Date -Format "yyyy-MM-dd-HHmm") + ".db"))
  Get-ChildItem $dir -Filter "before-update-*.db" | Sort-Object Name -Descending | Select-Object -Skip 5 | Remove-Item
}

git pull
if ($LASTEXITCODE -ne 0) { Write-Host "git pull failed. Nothing was changed."; & (Join-Path $PSScriptRoot "start-dashboard.ps1"); exit 1 }
npm install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { Write-Host "npm install failed. See the messages above."; exit 1 }
npm run setup
if ($LASTEXITCODE -ne 0) { Write-Host "Updating the database failed. Your safety copy is in the backups folder."; exit 1 }
npm run build
if ($LASTEXITCODE -ne 0) { Write-Host "Building failed. See the messages above."; exit 1 }
& (Join-Path $PSScriptRoot "start-dashboard.ps1")
