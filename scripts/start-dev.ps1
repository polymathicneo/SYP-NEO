# Development Startup Script (Windows PowerShell)
# Smart Bus Transit System

Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host "  SMART BUS TRANSIT SYSTEM - DEVELOPMENT MODE" -ForegroundColor Green
Write-Host "  Starting Node.js API Server with File Watching" -ForegroundColor Green
Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host ""

# Check Node.js
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Node.js not found. Please install Node.js 18+" -ForegroundColor Red
    exit 1
}
Write-Host "✅ Node.js: $(node --version)" -ForegroundColor Green

# Check .env
if (-not (Test-Path ".env")) {
    Write-Host "⚠️  .env not found, copying from .env.example" -ForegroundColor Yellow
    Copy-Item ".env.example" ".env"
}

# Install dependencies if needed
if (-not (Test-Path "node_modules")) {
    Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
    npm install
}

Write-Host ""
Write-Host "🚀 Starting server on http://localhost:5000" -ForegroundColor Green
Write-Host "   Press Ctrl+C to stop" -ForegroundColor Gray
Write-Host ""

# Open browser after 2 seconds
Start-Sleep -Seconds 2
Start-Process "http://localhost:5000"

# Start server with file watching
npm run dev