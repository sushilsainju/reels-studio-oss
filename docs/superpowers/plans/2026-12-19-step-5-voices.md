# Step 5: Licensed voices and cost recording

> Status: DONE (20 Dec). Branch: `step/5-voices`, stacked on `step/4-billing`.

**Spec:** the SaaS plan (not in this repository). **Depends on:** step 3 (credits), step 4 (plans in use).

**Goal:** All hosted voices are commercially licensed, premium voices are a paid extra, and every job records what it cost.

## Decisions (20 Dec)

- **Azure, config-driven.** No Azure resource yet: the engine is built against the documented REST API (`https://<region>.tts.speech.microsoft.com/cognitiveservices/v1`, SSML, `riff-24khz-16bit-mono-pcm`) and tested against a faked Azure. One real check once `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` are set.
- **One provider id, two engines.** Saved projects say `edge` (a Microsoft neural voice). The engine is chosen at run time: Azure when its key is set, otherwise Edge only when `ALLOW_EDGE_VOICES=true` (self-hosting). So existing projects keep working when hosting moves to Azure, and a hosted server without the switch never calls Edge. The TTS cache is keyed by engine.
- **No word-boundary timings:** the REST API doesn't return them (only the SDK does); captions keep the current word spread.
- **Premium voices = OpenAI and Gemini.** +1 credit a render and a paid plan. Free users may play the short sample; voicing the script, the timeline and rendering with one need Creator or Pro. ElevenLabs waits for a key.
- **Costs are estimates** from a price table in `src/lib/costs.ts` (per 1M characters or tokens, compute per hour, storage per GB-month), recorded per job in `job_cost`. Rows keep no link to a deleted user (`user_id` set to null), so the averages survive account deletion without personal data.
- Director mode's Claude Code usage is not measured (its tokens aren't reported back); its render seconds and TTS are.

## Tasks

- [x] **1. Azure engine and the Edge switch:** `env.azure`, `env.allowEdge`; `ttsEngine()` in `voices.ts`; `azureTts()` in `tts.ts`; cache keyed by engine; tests against a faked Azure.
- [x] **2. Premium voices:** `PREMIUM_PROVIDERS` and `renderCost()` in `plans.ts`; render route charges +1 and refuses Free; voice-lines refuses Free; the voice panel and render button show it.
- [x] **3. Cost recording:** `job_cost` table; `costs.ts` (prices, `estimateUsd`, `recordCost`); LLM token usage from every provider; worker records each render (done or failed) with TTS characters actually synthesized, render seconds and stored bytes; voice previews and lines record what they synthesized.
- [x] **4. Cost report on `/admin`:** last 30 days by kind, plan and engine: jobs, average and total USD, average characters, tokens and seconds.
- [x] **5. Docs and checks:** `.env.example`, README, CLAUDE.md, HANDOFF (Azure setup); typecheck, build, tests; a real render with Edge (local) and one with the faked Azure path.

**Done when:** a hosted render never calls the Edge service, a premium voice is refused on Free, and the admin page shows the average cost per template reel.
