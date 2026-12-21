import os from "node:os";
import path from "node:path";
import { rm } from "node:fs/promises";
import { NextResponse } from "next/server";
import { z } from "zod";
import { withUser } from "@/lib/credits";
import { handle, HttpError, requireUser } from "@/lib/http";
import { isPremium } from "@/lib/plans";
import { rateLimit } from "@/lib/limit";
import { VoiceRefSchema } from "@/lib/script";
import { storage } from "@/lib/storage";
import { recordCost } from "@/lib/costs";
import { voiceLines } from "@/lib/tts";
import { ttsEngine } from "@/lib/voices";
import { getT } from "@/lib/i18n/server";

export const maxDuration = 300;

/** Voices the editor's scenes (or, with cacheOnly, only returns takes already made) (cached per voice and text) so the timeline shows real lengths and each scene can be played. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = z.object({
    voice: VoiceRefSchema,
    lines: z.array(z.object({ id: z.string().min(1).max(40), text: z.string().min(1).max(800) })).min(1).max(40),
    cacheOnly: z.boolean().optional(),
  }).parse(await req.json());
  if (!body.cacheOnly) await rateLimit(user.id, "voice-lines", 30, 600);
  // Free plans may play a premium voice's sample (/api/voices/preview), not voice a whole script with it.
  if (!body.cacheOnly && isPremium(body.voice.provider) && (await withUser(user.id, async (_tx, _sub, plan) => plan.id)) === "free") throw new HttpError(402, (await getT()).errors.premiumNeedsPaid);
  const dir = path.join(os.tmpdir(), `reels-lines-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  try {
    const out = await voiceLines(body.voice, body.lines, dir, {
      cacheOnly: body.cacheOnly,
      onSynthesized: (chars) => void recordCost({ userId: user.id, kind: "voice", ttsEngine: ttsEngine(body.voice.provider), ttsChars: chars }),
    });
    const lines: Record<string, { duration: number; url: string }> = {};
    for (const [id, v] of Object.entries(out)) lines[id] = { duration: v.duration, url: await storage.url(v.key) };
    return NextResponse.json({ lines });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
