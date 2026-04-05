#!/bin/bash

# ================================
# Start-All Script for Betting Engine
# ================================

# 1️⃣ Start API Server
echo "Starting API server..."
gnome-terminal -- bash -c "node server.js; exec bash" 2>/dev/null || \
open -a Terminal "$(pwd)/server.js" # fallback for Mac

# 2️⃣ Start Multi-Match Simulation
echo "Starting multi-match simulation..."
gnome-terminal -- bash -c "node simulate_multi_matches.js; exec bash" 2>/dev/null || \
open -a Terminal "$(pwd)/simulate_multi_matches.js" # fallback for Mac

# 3️⃣ Open live frontend in browser (optional)
echo "Opening live_view.html in default browser..."
open live_view.html 2>/dev/null || xdg-open live_view.html

echo "✅ All processes started. Check terminals and browser."