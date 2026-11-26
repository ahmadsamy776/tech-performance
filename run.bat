@echo off
chcp 65001 > nul
title tech.performance Backend Server
echo =====================================================================
echo          tech.performance — Enterprise Backend Engine
echo =====================================================================
echo.

set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

if not exist ".venv\Scripts\python.exe" (
    echo [ERROR] Virtual environment not found in .venv!
    echo Please ensure Python virtual environment is set up.
    pause
    exit /b 1
)

if not exist ".env" (
    echo [INFO] .env file not found. Copying from .env.example...
    copy .env.example .env
)

echo [1/2] Activating Python Virtual Environment...
call .venv\Scripts\activate.bat

echo [2/2] Launching tech.performance FastAPI Server on http://127.0.0.1:8000 ...
echo [DOCS] Interactive Swagger API Docs available at http://127.0.0.1:8000/docs
echo.
.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
pause
