@echo off
cd /d "%~dp0"
node fetch.mjs
echo.
echo Registro: %LOCALAPPDATA%\yatsuka-ams\fetch.log
pause
