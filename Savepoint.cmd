@echo off
setlocal
cd /d "%~dp0"
set ELECTRON_RUN_AS_NODE=
if not exist generated\tracker.cjs call npm.cmd run build
if errorlevel 1 exit /b 1
if not exist generated\movement.js call npm.cmd run movement
if errorlevel 1 exit /b 1
call node_modules\.bin\electron.cmd . %*
