@echo off
setlocal enabledelayedexpansion
title Smart Bus Transit System - Node.js Server
cd /d "%~dp0"

echo ====================================================================
echo   SMART BUS TRANSIT SYSTEM: REAL-TIME NODE.JS SERVER
echo   Academic Project (SYP 2026) | London Met / IIC
echo   Live URL: http://localhost:5000
echo ====================================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not found in PATH.
    pause
    exit /b 1
)

REM Launch default web browser after 2 seconds
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:5000"

echo [INFO] Starting Node.js backend server...
node server.js

pause

