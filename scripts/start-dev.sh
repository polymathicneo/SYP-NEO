#!/bin/bash
# Development Startup Script (Unix/Linux/macOS)
# Smart Bus Transit System

set -e

echo "=================================================================="
echo "  SMART BUS TRANSIT SYSTEM - DEVELOPMENT MODE"
echo "  Starting Node.js API Server with File Watching"
echo "=================================================================="
echo

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js 18+"
    exit 1
fi

echo "✅ Node.js: $(node --version)"

# Check .env
if [ ! -f .env ]; then
    echo "⚠️  .env not found, copying from .env.example"
    cp .env.example .env
fi

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Start server with file watching
echo
echo "🚀 Starting server on http://localhost:5000"
echo "   Press Ctrl+C to stop"
echo

# Open browser after 2 seconds
(sleep 2 && open "http://localhost:5000" 2>/dev/null || xdg-open "http://localhost:5000" 2>/dev/null || start "http://localhost:5000" 2>/dev/null) &

exec npm run dev