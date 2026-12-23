@echo off
title CYBERGLASS SOC - AI Cyber Threat Detection Launcher
color 0B

echo ==============================================================================
echo        CYBERGLASS SOC - AI CYBER THREAT DETECTION & LOG ANALYZER
echo                   iOS 26 Liquid Glass Architecture
echo ==============================================================================
echo.

cd /d "%~dp0"

echo [1/3] Checking Python Virtual Environment...
if not exist "backend\venv\Scripts\python.exe" (
    echo [ERROR] Virtual environment not found in backend\venv.
    echo Please run: python -m venv backend\venv
    pause
    exit /b 1
)

echo [2/3] Launching FastAPI Backend on http://127.0.0.1:8000 ...
start "CYBERGLASS - FastAPI Backend (Port 8000)" cmd /k "cd /d "%~dp0" && set PYTHONPATH=. && backend\venv\Scripts\uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload"

echo [3/3] Launching React Vite Frontend on http://127.0.0.1:5173 ...
start "CYBERGLASS - Liquid Glass Frontend (Port 5173)" cmd /k "cd /d "%~dp0frontend" && npm run dev"

timeout /t 3 >nul

echo.
echo ==============================================================================
echo [SUCCESS] CYBERGLASS SOC is now live!
echo - Frontend: http://127.0.0.1:5173/
echo - Backend API: http://127.0.0.1:8000/
echo - API Docs (Swagger): http://127.0.0.1:8000/docs
echo ==============================================================================
echo.
start http://127.0.0.1:5173/
