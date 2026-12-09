# Installs the personal dashboard on this Windows PC. Start it by double-clicking Install.cmd.
#
# What it does: checks Node.js, makes your settings file with a password you choose,
# installs the parts the app needs, makes the database, builds the app, lets it start
# with Windows (if you want) and opens it in your browser.
#
# Running it again is safe: it never deletes your data or overwrites your settings file,
# and it makes a copy of your database first.
param(
  [switch]$NoAutostart, # don't ask about starting with Windows
  [switch]$NoBrowser    # don't open the browser at the end
)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $root

function Say($text) { Write-Host ""; Write-Host $text -ForegroundColor Cyan }
function Fail($text) { Write-Host ""; Write-Host $text -ForegroundColor Red; exit 1 }
function Ask-YesNo($question) {
  $answer = Read-Host "$question [Y/n]"
  return [string]::IsNullOrWhiteSpace($answer) -or $answer.Trim().ToLower().StartsWith("y")
}
function Update-PathFromWindows {
  $machine = [Environment]::GetEnvironmentVariable("Path", "Machine")
  $user = [Environment]::GetEnvironmentVariable("Path", "User")
  $env:Path = "$machine;$user;$env:USERPROFILE\nodejs;$env:Path"
}
function Get-NodeVersion {
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { return $null }
  $v = & node -v
  if ($v -match '^v(\d+)\.(\d+)') { return [version]"$($Matches[1]).$($Matches[2])" }
  return $null
}
function Test-NodeOk($v) {
  # Prisma needs 20.19+, 22.12+ or 24+.
  if (-not $v) { return $false }
  return ($v.Major -eq 20 -and $v.Minor -ge 19) -or ($v.Major -eq 22 -and $v.Minor -ge 12) -or $v.Major -ge 24
}
function Get-TimeZoneName {
  # Windows knows the time zone name the app needs (like Europe/Amsterdam) through its calendar API.
  try {
    $type = [Type]::GetType("Windows.Globalization.Calendar, Windows.Globalization, ContentType=WindowsRuntime")
    if ($type) {
      $zone = [Activator]::CreateInstance($type).GetTimeZone()
      if ($zone -match '^[A-Za-z]+(/[A-Za-z0-9_+\-]+)+$') { return $zone }
    }
  } catch { }
  $map = @{
    "W. Europe Standard Time" = "Europe/Amsterdam"; "Romance Standard Time" = "Europe/Paris"; "GMT Standard Time" = "Europe/London"
    "Central Europe Standard Time" = "Europe/Budapest"; "Central European Standard Time" = "Europe/Warsaw"; "GTB Standard Time" = "Europe/Bucharest"
    "FLE Standard Time" = "Europe/Helsinki"; "Turkey Standard Time" = "Europe/Istanbul"; "Russian Standard Time" = "Europe/Moscow"
    "Eastern Standard Time" = "America/New_York"; "Central Standard Time" = "America/Chicago"; "Mountain Standard Time" = "America/Denver"
    "Pacific Standard Time" = "America/Los_Angeles"; "E. South America Standard Time" = "America/Sao_Paulo"; "India Standard Time" = "Asia/Kolkata"
    "China Standard Time" = "Asia/Shanghai"; "Tokyo Standard Time" = "Asia/Tokyo"; "Singapore Standard Time" = "Asia/Singapore"
    "Arabian Standard Time" = "Asia/Dubai"; "AUS Eastern Standard Time" = "Australia/Sydney"; "New Zealand Standard Time" = "Pacific/Auckland"
    "South Africa Standard Time" = "Africa/Johannesburg"; "UTC" = "Etc/UTC"
  }
  $id = [TimeZoneInfo]::Local.Id
  if ($map.ContainsKey($id)) { return $map[$id] }
  return "Europe/Amsterdam"
}
function Read-Password {
  while ($true) {
    $first = Read-Host "Choose a password for the dashboard (at least 8 characters)" -AsSecureString
    $second = Read-Host "Type it again" -AsSecureString
    $a = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($first))
    $b = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($second))
    if ($a -ne $b) { Write-Host "The two passwords are not the same. Try again." -ForegroundColor Yellow; continue }
    if ($a.Length -lt 8) { Write-Host "That is shorter than 8 characters. Try again." -ForegroundColor Yellow; continue }
    if ($a -match '[$"''`\\#]') { Write-Host "Please leave out these characters: `$ `" ' `` \ #" -ForegroundColor Yellow; continue }
    return $a
  }
}

Write-Host "Personal dashboard installer" -ForegroundColor Cyan
Write-Host "Folder: $root"

# 1. Node.js
Say "1/6  Checking Node.js..."
Update-PathFromWindows
if (-not (Test-NodeOk (Get-NodeVersion))) {
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget -and (Ask-YesNo "Node.js (the engine the dashboard runs on) is missing or too old. Install it now?")) {
    & winget install --exact --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
    Update-PathFromWindows
  }
  if (-not (Test-NodeOk (Get-NodeVersion))) {
    Start-Process "https://nodejs.org/en/download"
    Fail "Install Node.js (the LTS version) from nodejs.org, which just opened in your browser. Then double-click Install.cmd again."
  }
}
Write-Host "Node.js $(& node -v) is ready."

# Stop a running dashboard first, so files can be replaced.
if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) {
  & (Join-Path $PSScriptRoot "stop-dashboard.ps1")
}

# 2. Settings file
Say "2/6  Your settings file (.env.local)..."
$envFile = Join-Path $root ".env.local"
if (Test-Path $envFile) {
  Write-Host "Found your existing .env.local. It stays as it is."
} else {
  $password = Read-Password
  $bytes = New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $secret = -join ($bytes | ForEach-Object { $_.ToString("x2") })
  $zone = Get-TimeZoneName
  $text = Get-Content (Join-Path $root ".env.example") -Raw
  $text = $text.Replace('APP_PASSWORD="choose-a-strong-password"', 'APP_PASSWORD="' + $password + '"')
  $text = $text.Replace('SESSION_SECRET="replace-with-a-long-random-text-of-at-least-32-characters"', 'SESSION_SECRET="' + $secret + '"')
  $text = $text.Replace('NEXT_PUBLIC_TIME_ZONE="Europe/Amsterdam"', 'NEXT_PUBLIC_TIME_ZONE="' + $zone + '"')
  [IO.File]::WriteAllText($envFile, $text, (New-Object Text.UTF8Encoding $false))
  Write-Host "Saved. Time zone: $zone (change NEXT_PUBLIC_TIME_ZONE in .env.local if that is wrong)."
}

# Safety copy of the database, if there is one already.
$db = Join-Path $root "prisma\dev.db"
if (Test-Path $db) {
  $dir = Join-Path $root "backups"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $copy = Join-Path $dir ("before-install-" + (Get-Date -Format "yyyy-MM-dd-HHmm") + ".db")
  Copy-Item $db $copy
  Write-Host "Made a safety copy of your data: $copy"
}

# 3. Packages
Say "3/6  Downloading the parts the app needs (a few minutes the first time)..."
& npm install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { Fail "Downloading failed. Check your internet connection and double-click Install.cmd again." }

# 4. Database
Say "4/6  Making the database (with example data you can remove later)..."
& npm run setup
if ($LASTEXITCODE -ne 0) { Fail "Making the database failed. See the messages above." }

# 5. Build
Say "5/6  Building the app (about a minute)..."
& npm run build
if ($LASTEXITCODE -ne 0) { Fail "Building failed. See the messages above." }

# 6. Start
Say "6/6  Starting the dashboard..."
if (-not $NoAutostart -and (Ask-YesNo "Start the dashboard by itself when you log in to Windows?")) {
  & (Join-Path $PSScriptRoot "install-autostart.ps1")
}
& (Join-Path $PSScriptRoot "start-dashboard.ps1")
$up = $false
for ($i = 0; $i -lt 90 -and -not $up; $i++) {
  try { Invoke-WebRequest -UseBasicParsing -Uri "http://localhost:3000/login" -TimeoutSec 2 | Out-Null; $up = $true } catch { Start-Sleep -Seconds 1 }
}

Write-Host ""
if ($up) {
  Write-Host "Done! Your dashboard runs at http://localhost:3000" -ForegroundColor Green
  if (-not $NoBrowser) { Start-Process "http://localhost:3000" }
} else {
  Write-Host "The dashboard is still starting. Open http://localhost:3000 in a minute. If it doesn't open, look in logs\dashboard.log." -ForegroundColor Yellow
}
Write-Host "Log in with the password you chose. If Windows asks whether Node.js may use the network, choose Private networks."
Write-Host "Stop it: scripts\windows\stop-dashboard.ps1   Start it: scripts\windows\start-dashboard.ps1"
