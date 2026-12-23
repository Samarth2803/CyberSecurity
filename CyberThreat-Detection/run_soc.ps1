# CYBERGLASS SOC - PowerShell Launcher
Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "       CYBERGLASS SOC - AI CYBER THREAT DETECTION & LOG ANALYZER" -ForegroundColor White
Write-Host "                  iOS 26 Liquid Glass Architecture" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host ""

$RootPath = Split-Path -Parent $MyInvocation.MyCommand.Path

# 1. Start Backend
Write-Host "[1/3] Starting FastAPI Backend on http://127.0.0.1:8000 ..." -ForegroundColor Yellow
$BackendJob = Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:PYTHONPATH='.'; Set-Location '$RootPath'; .\backend\venv\Scripts\uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload" -PassThru

# 2. Start Frontend
Write-Host "[2/3] Starting React Vite Frontend on http://127.0.0.1:5173 ..." -ForegroundColor Yellow
$FrontendJob = Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$RootPath\frontend'; npm run dev" -PassThru

Start-Sleep -Seconds 3

# 3. Open Browser
Write-Host "[3/3] Opening browser at http://127.0.0.1:5173/ ..." -ForegroundColor Green
Start-Process "http://127.0.0.1:5173/"

Write-Host ""
Write-Host "==============================================================================" -ForegroundColor Green
Write-Host " [SUCCESS] CYBERGLASS SOC is running live!" -ForegroundColor Green
Write-Host " - Frontend:    http://127.0.0.1:5173/" -ForegroundColor White
Write-Host " - Backend API: http://127.0.0.1:8000/" -ForegroundColor White
Write-Host " - API Swagger: http://127.0.0.1:8000/docs" -ForegroundColor White
Write-Host "==============================================================================" -ForegroundColor Green
