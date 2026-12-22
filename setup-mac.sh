#!/bin/sh
# One-time setup for the Reels folder on macOS (Apple silicon).
# Installs what the Lemo-Opuscar library needs (Node 20+, ffmpeg 7+, uv for Python 3.12),
# then the library's core and voice packages (about 1 GB, a few minutes the first time).
#
#   sh setup-mac.sh        (from the repository folder; it works from anywhere)
#
# Safe to run again: it skips what is already installed.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
LIB="$HERE/lemo-opuscar"
export LEMO_OPUSCAR_HOME="$LIB"   # use the pinned copy in this folder, never ~/lemo-opuscar

step() { printf '\n== %s\n' "$1"; }

[ -f "$LIB/AGENTS.md" ] || { echo "Lemo-Opuscar is missing from $LIB"; exit 1; }

step "Homebrew"
if ! command -v brew >/dev/null 2>&1 && [ -x /opt/homebrew/bin/brew ]; then
  eval "$(/opt/homebrew/bin/brew shellenv)"
fi
command -v brew >/dev/null 2>&1 || { echo "Homebrew is not installed. Install it from https://brew.sh, then run this script again."; exit 1; }
echo "ok: $(brew --version | head -1)"

step "Node 20+"
nv=0
command -v node >/dev/null 2>&1 && nv=$(node -p 'process.versions.node.split(".")[0]')
if [ "$nv" -lt 20 ]; then
  echo "installing node (found: ${nv:-none})"
  brew install node
  hash -r
  echo "note: if you use nvm, run 'nvm install 22 && nvm alias default 22' so new shells pick Node 22"
else
  echo "ok: node $(node -v)"
fi

step "ffmpeg 7+"
if command -v ffmpeg >/dev/null 2>&1; then
  fv=$(ffmpeg -version 2>/dev/null | sed -n '1s/^ffmpeg version n\{0,1\}\([0-9][0-9]*\)\..*/\1/p')
  if [ -n "$fv" ] && [ "$fv" -lt 7 ]; then
    echo "ffmpeg $fv.x is too old; installing the Homebrew build"
    brew install ffmpeg || brew upgrade ffmpeg
    hash -r
  else
    echo "ok: $(ffmpeg -version | head -1 | cut -d' ' -f1-3)"
  fi
else
  echo "installing ffmpeg"
  brew install ffmpeg
  hash -r
fi

step "uv (fetches Python 3.12 for the library)"
if command -v uv >/dev/null 2>&1; then echo "ok: $(uv --version)"; else brew install uv; hash -r; fi

step "Lemo-Opuscar packages: core + voice"
sh "$LIB/plugin/skills/lemo-opuscar/scripts/setup.sh" deps voice

step "Status"
sh "$LIB/plugin/skills/lemo-opuscar/scripts/setup.sh"
if command -v claude >/dev/null 2>&1; then
  echo "ok: Claude Code $(claude --version 2>/dev/null | head -1)"
else
  echo "Claude Code is not installed. Install it (https://docs.claude.com/en/docs/claude-code/overview) to make the first reel."
fi
mkdir -p "$HERE/films" "$HERE/phase0/inputs"

printf '\nDone. Next: README.md, step 3 "Make the first reel".\n'
