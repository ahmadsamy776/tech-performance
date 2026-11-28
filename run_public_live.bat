@echo off
chcp 65001 > nul
title tech.performance Public Live Launcher
echo =====================================================================
echo       tech.performance — 1-Click Zero-Card Public Live Launcher
echo =====================================================================
echo.

set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

echo [1/2] Starting backend server on http://127.0.0.1:8000 ...
start "tech.performance Server" cmd /k ".venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000"

timeout /t 3 /nobreak > nul

echo [2/2] Starting Cloudflare Public HTTPS Tunnel...
echo.
echo =====================================================================
echo Copy the HTTPS link below and send it to your friend or open on mobile!
echo =====================================================================
echo.
.\cloudflared.exe tunnel --url http://127.0.0.1:8000
pause
