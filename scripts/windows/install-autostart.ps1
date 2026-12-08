# Makes the dashboard start by itself when you log in to Windows.
# It puts a shortcut in your Startup folder (no administrator rights needed).
# To undo: run remove-autostart.ps1, or delete "Personal dashboard" from shell:startup.
$startScript = Join-Path $PSScriptRoot "start-dashboard.ps1"
$startup = [Environment]::GetFolderPath("Startup")
$link = Join-Path $startup "Personal dashboard.lnk"

$shell = New-Object -ComObject WScript.Shell
$sc = $shell.CreateShortcut($link)
$sc.TargetPath = "powershell.exe"
$sc.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$startScript`""
$sc.WorkingDirectory = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$sc.WindowStyle = 7
$sc.Description = "Starts the personal dashboard at http://localhost:3000"
$sc.Save()
Write-Host "Done. The dashboard now starts by itself when you log in to Windows."
