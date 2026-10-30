#!/bin/bash
# Prototype Server Startup (Unix/Linux/macOS)
# Smart Bus Transit System - HIL Prototype

set -e

echo "=================================================================="
echo "  SMART TRANSIT SYSTEM: HARDWARE-IN-THE-LOOP PROTOTYPE"
echo "  Python Zero-Dependency Server"
echo "=================================================================="
echo

# Check Python
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 not found. Please install Python 3.8+"
    exit 1
fi

echo "✅ Python: $(python3 --version)"

# Start prototype server
echo
echo "🚀 Starting prototype server on http://localhost:5000"
echo "   Press Ctrl+C to stop"
echo

# Open browser after 2 seconds
(sleep 2 && open "http://localhost:5000" 2>/dev/null || xdg-open "http://localhost:5000" 2>/dev/null) &

exec python3 prototype/prototype_server.py