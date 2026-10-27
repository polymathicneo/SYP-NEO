# One-click PowerShell launcher for the prototype
Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host "Starting Smart Transit System Prototype Server..." -ForegroundColor Green
Write-Host "URL: http://localhost:5000" -ForegroundColor Yellow
Write-Host "====================================================================" -ForegroundColor Cyan

Start-Process "http://localhost:5000"

$pythonExe = "$env:LOCALAPPDATA\Python\bin\python.exe"
if (Test-Path $pythonExe) {
    & $pythonExe "prototype\prototype_server.py"
} else {
    python "prototype\prototype_server.py"
}
