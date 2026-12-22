#!/bin/sh
# One-time setup of Reels Studio on a Mac. Run from anywhere, e.g. from the repository folder: sh app/scripts/setup-mac.sh
# Needs Homebrew. Uses the Lemo-Opuscar library next to this app (../lemo-opuscar) for the free voices.
set -e
APP=$(cd "$(dirname "$0")/.." && pwd)
cd "$APP"
step() { printf '\n== %s\n' "$1"; }
[ -x /opt/homebrew/bin/brew ] && eval "$(/opt/homebrew/bin/brew shellenv)"
command -v brew >/dev/null 2>&1 || { echo "Homebrew is needed: https://brew.sh"; exit 1; }

step "PostgreSQL"
PGBIN=/opt/homebrew/opt/postgresql@16/bin
[ -d "$PGBIN" ] && export PATH="$PGBIN:$PATH"
if ! command -v pg_isready >/dev/null 2>&1 || ! pg_isready -q 2>/dev/null; then
  brew list postgresql@16 >/dev/null 2>&1 || brew install postgresql@16
  export PATH="$PGBIN:$PATH"
  brew services start postgresql@16
  i=0; until pg_isready -q 2>/dev/null; do i=$((i+1)); [ $i -gt 30 ] && { echo "PostgreSQL did not start"; exit 1; }; sleep 1; done
fi
echo "ok: $(pg_isready)"
createdb reels 2>/dev/null && echo "created database 'reels'" || echo "database 'reels' already exists"

step "Settings (.env.local)"
if [ -f .env.local ]; then echo "keeping existing .env.local"; else
  sed -e "s|^BETTER_AUTH_SECRET=.*|BETTER_AUTH_SECRET=$(openssl rand -hex 32)|" .env.example > .env.local
  echo "wrote .env.local: add your API keys there (ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY, OLLAMA_BASE_URL)"
fi

step "npm packages"
npm install --no-audit --no-fund

step "Headless browser for rendering"
npx playwright-core install chromium-headless-shell

step "Database tables"
npx drizzle-kit push --force

step "Voices"
LEMO=$(cd "$APP/.." && pwd)/lemo-opuscar
if [ -x "$LEMO/.venv/bin/python" ] && "$LEMO/.venv/bin/python" -c "import edge_tts, kokoro_onnx" 2>/dev/null; then
  echo "ok: edge-tts and Kokoro found in $LEMO/.venv"
else
  echo "! the free voices need the Lemo-Opuscar voice tier: run ../setup-mac.sh (in the Reels folder) first"
fi
if command -v ollama >/dev/null 2>&1; then echo "Ollama is installed: set OLLAMA_BASE_URL=http://localhost:11434 in .env.local to offer local models"; fi

printf '\nDone. Start the app and the render worker with:\n  cd "%s" && npm run dev:all\nthen open http://localhost:3000 and create an account.\n' "$APP"
