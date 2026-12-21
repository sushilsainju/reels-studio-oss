import os from "node:os";
import path from "node:path";
import { rm } from "node:fs/promises";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handle, HttpError, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/limit";
import { VoiceRefSchema } from "@/lib/script";
import { storage } from "@/lib/storage";
import { recordCost } from "@/lib/costs";
import { voiceLines } from "@/lib/tts";
import { findVoice, SAMPLE_TEXT, ttsEngine } from "@/lib/voices";
import { getT } from "@/lib/i18n/server";

export const maxDuration = 120;

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = z.object({ voice: VoiceRefSchema, language: z.string().max(16).optional() }).parse(await req.json());
  const info = findVoice(body.voice);
  if (!info) throw new HttpError(400, (await getT()).errors.unknownVoice);
  await rateLimit(user.id, "preview", 40, 600);
  const lang = info.language === "multi" ? (body.language ?? "en") : info.language;
  const text = SAMPLE_TEXT[lang] ?? SAMPLE_TEXT.en;
  const dir = path.join(os.tmpdir(), `reels-prev-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  try {
    const out = await voiceLines(body.voice, [{ id: "sample", text }], dir, {
      onSynthesized: (chars) => void recordCost({ userId: user.id, kind: "voice", ttsEngine: ttsEngine(body.voice.provider), ttsChars: chars }),
    });
    return NextResponse.json({ url: await storage.url(out.sample.key), duration: out.sample.duration });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
