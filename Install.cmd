@echo off
rem Double-click this file to install the personal dashboard on this PC (or to repair it).
rem It never deletes your data. Details: scripts\windows\install.ps1 and the README.
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\windows\install.ps1" %*
echo.
pause
