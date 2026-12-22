# Reels Studio

A web app for making short narrated videos (reels, shorts) in Nepali, Hindi or English. Write or generate a script, check it on a timeline, pick a voice and a style, and get a finished vertical video with music and captions, ready to post.

- **Script:** type it scene by scene, or generate it with Claude, OpenAI, Gemini or a local Ollama model. Every scene has narration, an on-screen heading, a highlight word, up to 4 labels and optional subtitle text.
- **Timeline:** see each scene on the clock, voice scenes one by one or all at once, and play the whole voice-over.
- **Voices:** Microsoft neural voices (Nepali Sagar and Hemkala, Hindi, English) through Azure AI Speech, Kokoro (English, offline), and premium Gemini TTS and OpenAI TTS. Every voice has a sample button.
- **Styles:** ten canvas templates that render in 1–3 minutes, and Director mode, where Claude Code directs a custom film in any of the 100 Lemo-Opuscar styles (30–60 minutes).
- **Output:** 9:16, 1:1 or 16:9 MP4 at 30 fps with an original music bed, loudness set to −14 LUFS, burned-in captions, an `.srt` file and a poster image.
- **Brand kits:** your logo, colours, heading font and an outro card, applied to every template.
- **Posting:** publish or schedule finished reels to Facebook Pages, Instagram and YouTube.
- **Sharing:** a public page per reel with a "make one like this" button.
- **Ready to run as a service:** accounts with email verification, Free / Creator / Pro plans with a credit ledger, Stripe billing with regional prices, an invite-only beta mode and an admin panel.
- **Bilingual interface:** the whole app switches between Nepali and English.

## Quick start (macOS)

```sh
git clone --recurse-submodules https://github.com/sushilsainju/reels-studio-oss.git
cd reels-studio-oss
sh setup-mac.sh              # once: Node, ffmpeg, uv and the Lemo-Opuscar voice tools (about 1 GB)
sh app/scripts/setup-mac.sh  # once: Postgres, packages, headless browser, database tables
cd app && npm run dev:all    # web app + render worker
```

Open http://localhost:3000, create an account and press **New reel**. To turn on AI script writing, put one or more keys in `app/.env.local` (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, or `OLLAMA_BASE_URL=http://localhost:11434`) and restart. `app/.env.example` lists every setting.

To host it for other people (Docker Compose, S3 storage, more workers, Stripe, analytics), see [Hosting it for other people](app/README.md#hosting-it-for-other-people).

## How it works

```
browser ── Next.js (pages + API routes) ── Postgres (users, projects, renders = the job queue)
                                    │
                                    └── storage (local disk or S3): videos, posters, subtitles, cached voice takes
render worker ── claims queued renders
   template mode: voice each scene → timeline → headless Chrome draws the template frame by frame
                  → ffmpeg → music ducked under the voice → MP4 + SRT + poster
   director mode: voice each scene → a brief → Claude Code with Lemo-Opuscar → the film
```

Stack: Next.js 16, React 19, TypeScript, Tailwind v4, Postgres with Drizzle, Better Auth, Stripe, headless Chrome and ffmpeg. The full guide (plans and credits, billing, posting, languages, adding templates, hosting) is in [app/README.md](app/README.md).

## What's in this repository

| Path | What it is |
| --- | --- |
| `app/` | Reels Studio: the web app and the render worker |
| `lemo-opuscar/` | The Lemo-Opuscar style library (MIT), a submodule pinned at commit 439b98a. The app uses it for the free voices and Director mode |
| `films/` | Films made by hand with Lemo-Opuscar, one folder each |
| `phase0/` | The brief for the first test film, which started the project |
| `deploy/` | Keeps a self-hosted server on the latest Docker image |
| `setup-mac.sh`, `setup-mac.command` | One-time install of system tools and library packages; the `.command` file runs it with a double-click |
| `CLAUDE.md` | Tells Claude Code how to work in this repository |

## Making a film by hand

Before the app existed, the first reel was made directly with Lemo-Opuscar and Claude Code, and you can still work that way. After `setup-mac.sh`, run `claude` in this folder, switch to Opus with `/model`, and send:

```
Make the film in phase0/BRIEF.md with Lemo-Opuscar.
```

It takes 30–60 minutes and writes the film to `films/<name>/`. The Nepali narration goes through edge-tts, which is fine for your own experiments but not licensed for commercial use. To try a Gemini voice instead, generate the narration in Google AI Studio and save it as `phase0/inputs/voice.wav`; the film uses it when it exists.

## License

MIT, see [LICENSE](LICENSE). Bundled third-party parts keep their own licences: the Lemo-Opuscar submodule (MIT), the fonts (SIL Open Font License), and the music samples credited in each film's `CREDITS`.
