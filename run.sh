#!/usr/bin/env bash
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
OLLAMA_MODEL="${OLLAMA_MODEL:-llama3.1:8b}"

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║      CP Analyzer — Setup & Launch        ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── Dependency checks ──────────────────────────────────────────────────────────
check() { command -v "$1" &>/dev/null || { echo "❌ $1 not found. Install: $2"; exit 1; }; }
check g++   "sudo apt install g++"
check gdb   "sudo apt install gdb"
check cmake "sudo apt install cmake"
check node  "https://nodejs.org"
check curl  "sudo apt install curl"

echo "✅ Dependencies OK"

# ── Download single-header libraries ──────────────────────────────────────────
mkdir -p "$ROOT/backend/third_party"

if [ ! -f "$ROOT/backend/third_party/httplib.h" ]; then
  echo "⬇  Downloading cpp-httplib…"
  curl -fsSL -o "$ROOT/backend/third_party/httplib.h" \
    "https://raw.githubusercontent.com/yhirose/cpp-httplib/master/httplib.h"
  echo "   ✓ httplib.h"
fi

if [ ! -f "$ROOT/backend/third_party/json.hpp" ]; then
  echo "⬇  Downloading nlohmann/json…"
  curl -fsSL -o "$ROOT/backend/third_party/json.hpp" \
    "https://github.com/nlohmann/json/releases/download/v3.11.3/json.hpp"
  echo "   ✓ json.hpp"
fi

# ── Build backend ──────────────────────────────────────────────────────────────
echo ""
echo "🔨 Building C++ backend…"
cd "$ROOT/backend"
cmake -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_CXX_STANDARD=17 > /dev/null
cmake --build build -j"$(nproc)" 2>&1
echo "✅ Backend built → backend/build/analyzer"

# ── Install frontend deps ──────────────────────────────────────────────────────
echo ""
echo "📦 Installing frontend dependencies…"
cd "$ROOT/frontend"
npm install --silent
echo "✅ Frontend dependencies installed"

# ── Start Ollama if available ──────────────────────────────────────────────────
echo ""
if command -v ollama &>/dev/null; then
  if ! pgrep -x ollama > /dev/null 2>&1; then
    echo "🤖 Starting Ollama…"
    ollama serve &>/dev/null &
    sleep 2
  else
    echo "🤖 Ollama already running"
  fi
  # Pull configured model if not present
  if ! ollama list 2>/dev/null | grep -q "$OLLAMA_MODEL"; then
    echo "⬇  Pulling $OLLAMA_MODEL model (this may take a while)…"
    ollama pull "$OLLAMA_MODEL"
  fi
else
  echo "⚠️  Ollama not found — AI features will be disabled."
fi

# ── Start backend ──────────────────────────────────────────────────────────────
echo ""
echo "🚀 Starting backend on http://localhost:8080"
OLLAMA_MODEL="$OLLAMA_MODEL" "$ROOT/backend/build/analyzer" &
BACKEND_PID=$!
echo "   Backend PID: $BACKEND_PID"
sleep 1

# Health check
if curl -sf http://localhost:8080/health > /dev/null; then
  echo "   ✅ Backend health OK"
else
  echo "   ⚠️  Backend may still be starting…"
fi

# ── Start frontend ─────────────────────────────────────────────────────────────
echo ""
echo "🌐 Starting frontend on http://localhost:1234"
echo ""
echo "════════════════════════════════════════════"
echo " Open: http://localhost:1234"
echo "════════════════════════════════════════════"
echo " Press Ctrl+C to stop all services"
echo ""

trap "kill $BACKEND_PID 2>/dev/null; exit" INT TERM
cd "$ROOT/frontend"
npm run dev
