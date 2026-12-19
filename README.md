# Reels

Automated reels. We are in Phase 0: make one reel by hand with Lemo-Opuscar, to test the look and the Nepali voice before building the pipeline.

Plan: [Reels automation plan](https://claude.ai/artifact/HqCZwQcs91B4tJc9Sk2o9u)

| Path | What it is |
| --- | --- |
| `lemo-opuscar/` | The Lemo-Opuscar style library (MIT), pinned at commit 439b98a from 26 Nov 2026. Only the `hardcore-info` demo source is checked out |
| `CLAUDE.md` | Tells Claude Code how to use the library from this folder, in vertical format and in Nepali |
| `setup-mac.sh`, `setup-mac.command` | One-time install of the tools and packages; the `.command` file runs it with a double-click |
| `phase0/BRIEF.md` | The brief and Nepali narration for the first test reel |
| `films/` | One folder per finished film |

## Reels Studio (web app)

`app/` is the web app built on this setup: write or generate scripts with Claude, OpenAI, Gemini or Ollama, edit scenes, check the timeline, pick a voice and a style, and render. Setup: `sh ~/Documents/Work/Stock/Reels/app/scripts/setup-mac.sh`, then `cd ~/Documents/Work/Stock/Reels/app && npm run dev:all`. Details in `app/README.md`.

## 1. One-time setup (about 10 minutes)

Double-click `setup-mac.command` in Finder (it opens Terminal and runs the setup), or run this in Terminal:

```sh
sh ~/Documents/Work/Stock/Reels/setup-mac.sh
```

It installs Node, ffmpeg and uv with Homebrew if they are missing, then the library's core and voice packages (about 1 GB). The last lines show the status; `core` and `voice` should both show ✓.

## 2. Optional: a Gemini voice to compare

1. Open Google AI Studio and choose Generate speech.
2. Paste the nine narration lines from `phase0/BRIEF.md` and pick a calm voice.
3. Download the WAV and save it as `phase0/inputs/voice.wav`.

If that file exists, the reel uses it. If not, the reel uses Microsoft's Nepali neural voice through edge-tts, which the library already supports.

## 3. Make the first reel

```sh
cd ~/Documents/Work/Stock/Reels
claude
```

Switch the model to Opus 5.5 with `/model` (the library's styles are tuned for it), then send:

```
Make the film in phase0/BRIEF.md with Lemo-Opuscar.
```

Expect 30 to 60 minutes. The result lands in `films/pressure-cooker/`.

## 4. Check it against the Phase 0 gate

- Would you post this reel as it is?
- Is the Nepali voice acceptable? Compare the two voices in `films/pressure-cooker/voice-samples/`.
- What would you change in the look for a series?

Then settle the open decisions in the plan and move to Phase 1.
