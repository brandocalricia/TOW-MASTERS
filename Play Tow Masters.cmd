@echo off
rem Double-click to play Tow Masters on Windows, without the web link.
title Tow Masters
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 for /d %%D in ("%USERPROFILE%\tools\node-v*") do set "PATH=%%D;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is missing. Install it from https://nodejs.org, then double-click this again.
  pause
  exit /b 1
)
node tools\play-windows.ts %*
if errorlevel 1 pause
