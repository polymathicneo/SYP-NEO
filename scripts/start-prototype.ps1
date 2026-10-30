# Prototype Server Startup (Windows PowerShell)
# Smart Bus Transit System - HIL Prototype

Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host "  SMART TRANSIT SYSTEM: HARDWARE-IN-THE-LOOP PROTOTYPE" -ForegroundColor Green
Write-Host "  Python Zero-Dependency Server" -ForegroundColor Green
Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host ""

# Check Python
$pythonExe = $null
if (Test-Path "$env:LOCALAPPDATA\Python\bin\python.exe") {
    $pythonExe = "$env:LOCALAPPDATA\Python\bin\python.exe"
} elseif (Get-Command python -ErrorAction SilentlyContinue) {
    $pythonExe = "python"
} elseif (Get-Command py -ErrorAction SilentlyContinue) {
    $pythonExe = "py"
} else {
    Write-Host "❌ Python 3 not found. Please install Python 3.8+" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Using Python: $pythonExe" -ForegroundColor Green

Write-Host ""
Write-Host "🚀 Starting prototype server on http://localhost:5000" -ForegroundColor Green
Write-Host "   Press Ctrl+C to stop" -ForegroundColor Gray
Write-Host ""

# Open browser after 2 seconds
Start-Sleep -Seconds 2
Start-Process "http://localhost:5000"

# Start prototype server
& $pythonExe "prototype/prototype_server.py"