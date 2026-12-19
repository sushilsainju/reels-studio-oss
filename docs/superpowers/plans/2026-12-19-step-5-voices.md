# Step 5: Licensed voices and cost recording

> Outline. Status: NOT STARTED. Branch: `step/5-voices`. Expand into a full task-by-task plan (superpowers:writing-plans) when the step starts.

**Spec:** `docs/saas-plan.md`. **Depends on:** step 3 (for premium voice credits)

**Goal:** All hosted voices are commercially licensed, premium voices are a paid extra, and every job records what it cost.

## Tasks

1. **Azure AI Speech engine** in `src/lib/tts.ts`: same voice ids where possible (`ne-NP-SagarNeural`, `ne-NP-HemkalaNeural`, plus Hindi and English voices), SSML with rate control, word-boundary timings if available (helps captions).
2. **Edge voices off in the hosted product:** keep them behind an env switch for self-hosting only.
3. **Premium voices** (OpenAI, Gemini, ElevenLabs) marked premium in `src/lib/voices.ts`; using one costs +1 credit and needs a paid plan.
4. **Cost recording:** a `job_cost` table (job id, user, kind, TTS characters and engine, LLM tokens and model, render CPU seconds, storage bytes, estimated USD) written by the worker and the script generator.
5. **Cost report** on the admin page: cost per reel by plan and engine, used to set credit prices and the free sign-up cap.

**Done when:** a hosted render never calls the Edge service, a premium voice is refused on Free, and the admin page shows the average cost per template reel.
