@echo off
cd /d "%~dp0"
node download.mjs
echo.
echo Registro: %LOCALAPPDATA%\yatsuka-parkingweb\download.log
pause
