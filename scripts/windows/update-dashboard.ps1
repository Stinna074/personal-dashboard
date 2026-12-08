# Gets the newest version from GitHub, rebuilds it and starts it again.
$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
Set-Location $root
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { $env:PATH = "$env:USERPROFILE\nodejs;$env:PATH" }

& (Join-Path $PSScriptRoot "stop-dashboard.ps1")
git pull
npm install
npm run setup
npm run build
& (Join-Path $PSScriptRoot "start-dashboard.ps1")
