# Reels

This folder is the reels automation project. Plan: https://claude.ai/artifact/HqCZwQcs91B4tJc9Sk2o9u

## Layout

- `lemo-opuscar/`: the Lemo-Opuscar style library, pinned at commit 439b98a (2026-11-26). Treat it as read-only: never edit `core/` or `styles/`, and never `git pull` or update it unless I ask.
- `app/`: Reels Studio, the Next.js web app (see app/README.md). It uses `lemo-opuscar/` for the free voices and Director mode.
- `films/<name>/`: one folder per film or reel (lowercase letters, digits, hyphens).
- `phase0/`: the brief and inputs for the first test reel.
- `setup-mac.sh`: one-time install of system tools and library packages.

## Making a film with Lemo-Opuscar

Read `lemo-opuscar/AGENTS.md` first and follow it and the guides it links (DIRECTOR.md, TECHNIQUE.md, core/README.md), in skill mode:

- `LIB` is the absolute path of `lemo-opuscar/` in this folder. Run library tools from `LIB` with the project's absolute path, e.g. `cd "$LIB" && node core/render/still.mjs "<project>" 1.5 3`.
- The project folder is `films/<name>/` in this folder. Wherever the guides say `films/<name>/`, use that.
- In pages, reach library files with absolute URLs (`/core/lib.js`, `/node_modules/three/...`); the project is served at `/@film/`.
- In scripts and `build.sh`, set `LIB` at the top to an absolute path worked out from the script's own location, e.g. `LIB=$(cd "$(dirname "$0")/../../lemo-opuscar" && pwd)`. Never hardcode a machine path (`/Users/...`) and never pass a relative `../..` path to library tools.
- The `hardcore-info` demo source is already checked out. Read it only after `TREATMENT.md` exists. Other demos: `sh "$LIB/plugin/skills/lemo-opuscar/scripts/setup.sh" demo <slug>` with `LEMO_OPUSCAR_HOME="$LIB"`.
- Always run `setup.sh` with `LEMO_OPUSCAR_HOME="$LIB"` so it uses this pinned copy, not `~/lemo-opuscar`.
- Don't install system software. If Node, ffmpeg or Python is missing, say so and point me to `setup-mac.sh`.

## Reels format

- Vertical 1080x1920: pass `--size 1080x1920` to every render tool and lay pages out from `innerWidth` x `innerHeight`.
- 30 to 60 seconds; never over 90 seconds (Facebook Page Reels limit).
- Keep subtitles and key labels out of the bottom 400 px and the right 140 px, where the platforms draw their buttons and caption.

## Nepali films

- Narration, subtitles and labels in Nepali (Devanagari). Font: Noto Sans Devanagari (OFL), self-hosted in the project's `fonts/`, paired with the style's Latin fonts.
- Voice: `core/tts/tts_zh.py` (edge-tts) reads Nepali with Microsoft's neural voices `ne-NP-SagarNeural` (male) and `ne-NP-HemkalaNeural` (female). It needs the internet. Spell numbers out in each line's `say` field.
- Voice check: `asr_check.py` must get `--lang ne --model small` (auto-detect would pick English). Nepali recognition is weak: treat mismatches as warnings, regenerate a line at most twice, and list lines that still fail in the delivery note so I can listen.
