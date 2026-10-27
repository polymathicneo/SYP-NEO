@echo off
setlocal enabledelayedexpansion
title Transit Tracking and Reservation System - HIL Prototype Server
cd /d "%~dp0"

echo ====================================================================
echo   SMART TRANSIT SYSTEM: HARDWARE-IN-THE-LOOP PROTOTYPE
echo   Live Server: http://localhost:5000
echo ====================================================================
echo.

REM Determine the correct Python executable path
set "PYTHON_EXE="
if exist "%LOCALAPPDATA%\Python\bin\python.exe" (
    set "PYTHON_EXE=%LOCALAPPDATA%\Python\bin\python.exe"
) else (
    where python >nul 2>nul
    if !errorlevel! equ 0 (
        set "PYTHON_EXE=python"
    ) else (
        where py >nul 2>nul
        if !errorlevel! equ 0 (
            set "PYTHON_EXE=py"
        )
    )
)

if "%PYTHON_EXE%"=="" (
    echo [ERROR] Python 3 was not detected on this system.
    echo Please ensure Python is installed or located in %LOCALAPPDATA%\Python\bin\python.exe.
    pause
    exit /b 1
)

echo [INFO] Using Python interpreter: %PYTHON_EXE%
echo [INFO] Starting backend prototype server on port 5000...
echo [INFO] Opening user dashboard in your default browser...
echo.

REM Open browser after a brief 1.5 second pause
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:5000"

REM Launch prototype server directly (keeps console window open and displays live HTTP logs)
"%PYTHON_EXE%" "prototype\prototype_server.py"

pause
