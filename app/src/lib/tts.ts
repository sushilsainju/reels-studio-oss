import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { env } from "./env";
import { HttpError } from "./http-error";
import { normalizeSpeech, probeDuration, run } from "./media";
import type { VoiceRef } from "./script";
import { storage } from "./storage";
import { findVoice, providerAvailable, ttsEngine } from "./voices";
import { fmt } from "./i18n";
import { getT } from "./i18n/server";

export type Line = { id: string; text: string };
export type VoicedLine = { file: string; duration: number; key: string };

const hashOf = (v: VoiceRef, text: string) =>
  createHash("sha1").update(JSON.stringify([v.provider, v.id, Number(v.rate.toFixed(2)), text.trim()])).digest("hex").slice(0, 24);
// Keyed by engine, not provider: Azure and Edge speak the same voice ids slightly differently.
export const cacheKey = (v: VoiceRef, text: string) => `cache/tts/${ttsEngine(v.provider)}/${hashOf(v, text)}.wav`;

/**
 * Voices each line once and caches the result in storage, so editing one scene only re-voices that scene.
 * Writes <outDir>/<line.id>.wav (24 kHz mono, silence trimmed) and returns its duration.
 */
export async function voiceLines(voice: VoiceRef, lines: Line[], outDir: string, opts: { cacheOnly?: boolean; onSynthesized?: (chars: number) => void } = {}): Promise<Record<string, VoicedLine>> {
  if (!findVoice(voice)) throw new HttpError(400, fmt((await getT()).errors.unknownVoiceId, { voice: `${voice.provider}/${voice.id}` }));
  const avail = providerAvailable(voice.provider);
  if (!avail.ok) throw new HttpError(400, fmt((await getT()).errors.voiceNotOnServer, { reason: avail.reason ?? "" }));
  await mkdir(outDir, { recursive: true });

  const result: Record<string, VoicedLine> = {};
  const missing: { line: Line; hash: string; key: string }[] = [];
  for (const line of lines) {
    const key = cacheKey(voice, line.text);
    const file = path.join(outDir, `${line.id}.wav`);
    if (await storage.exists(key)) {
      await storage.getToFile(key, file);
      result[line.id] = { file, duration: await probeDuration(file), key };
    } else {
      missing.push({ line, hash: hashOf(voice, line.text), key });
    }
  }
  if (missing.length === 0 || opts.cacheOnly) return result;

  const tmp = await mkdtemp(path.join(os.tmpdir(), "reels-tts-"));
  try {
    await synthesize(voice, missing.map((m) => ({ id: m.hash, text: m.line.text })), tmp);
    opts.onSynthesized?.(missing.reduce((n, m) => n + m.line.text.length, 0));
    for (const m of missing) {
      const made = path.join(tmp, `${m.hash}.wav`);
      await storage.putFile(m.key, made, "audio/wav");
      const file = path.join(outDir, `${m.line.id}.wav`);
      await copyFile(made, file);
      result[m.line.id] = { file, duration: await probeDuration(file), key: m.key };
    }
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
  return result;
}

async function synthesize(voice: VoiceRef, lines: Line[], dir: string) {
  const engine = ttsEngine(voice.provider);
  if (engine === "edge" || engine === "kokoro") return synthLemo(voice, lines, dir);
  for (const line of lines) {
    const raw = path.join(dir, `${line.id}.raw`);
    const fmt = engine === "azure" ? await azureTts(voice, line.text, raw) : engine === "gemini" ? await geminiTts(voice, line.text, raw) : await openaiTts(voice, line.text, raw);
    const decoded = path.join(dir, `${line.id}.dec.wav`);
    const args = fmt.pcmRate ? ["-f", "s16le", "-ar", String(fmt.pcmRate), "-ac", "1", "-i", raw] : ["-i", raw];
    // Azure sets the speed in SSML; the others are sped up afterwards.
    const tempo = engine !== "azure" && Math.abs(voice.rate - 1) > 0.01 ? ["-af", `atempo=${voice.rate.toFixed(2)}`] : [];
    await run(env.ffmpeg, ["-y", "-v", "error", ...args, ...tempo, decoded]);
    await normalizeSpeech(decoded, path.join(dir, `${line.id}.wav`));
  }
}

/** Microsoft neural voices (edge-tts) and Kokoro, through Lemo-Opuscar's own voice scripts. */
async function synthLemo(voice: VoiceRef, lines: Line[], dir: string) {
  const json = path.join(dir, "lines.json");
  const pct = Math.round((voice.rate - 1) * 100);
  const items = lines.map((l) =>
    voice.provider === "edge"
      ? { id: l.id, text: l.text, voice: voice.id, rate: `${pct >= 0 ? "+" : ""}${pct}%` }
      : { id: l.id, text: l.text, voice: voice.id, speed: Number((0.95 * voice.rate).toFixed(2)), lang: voice.id.startsWith("b") ? "en-gb" : "en-us" },
  );
  await writeFile(json, JSON.stringify(items, null, 1));
  const script = path.join("core", "tts", voice.provider === "edge" ? "tts_zh.py" : "tts.py");
  const out = path.join(dir, "out");
  try {
    await run(env.pythonBin, [script, json, out], { cwd: env.lemoHome, timeoutMs: 10 * 60_000 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/could not reach|network/i.test(msg)) throw new HttpError(502, (await getT()).errors.speechUnreachable);
    throw new HttpError(500, fmt((await getT()).errors.voiceFailed, { msg: msg.slice(-400) }));
  }
  for (const l of lines) await copyFile(path.join(out, `${l.id}.wav`), path.join(dir, `${l.id}.wav`));
}

const xml = (t: string) => t.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

/** SSML for one line; the voice id (e.g. ne-NP-SagarNeural) carries its language. */
export function azureSsml(voice: VoiceRef, text: string) {
  const lang = voice.id.split("-").slice(0, 2).join("-");
  const pct = Math.round((voice.rate - 1) * 100);
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${xml(lang)}"><voice name="${xml(voice.id)}"><prosody rate="${pct >= 0 ? "+" : ""}${pct}%">${xml(text.trim())}</prosody></voice></speak>`;
}

/** Azure AI Speech REST: the licensed engine for the Microsoft neural voices. */
async function azureTts(voice: VoiceRef, text: string, rawFile: string): Promise<{ pcmRate?: number }> {
  const r = await fetch(`https://${encodeURIComponent(env.azure.region)}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": env.azure.key,
      "content-type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm",
      "user-agent": "reels-studio",
    },
    body: azureSsml(voice, text),
    signal: AbortSignal.timeout(60_000),
  });
  if (r.status === 401 || r.status === 403) throw new HttpError(502, "Azure Speech rejected the key. Check AZURE_SPEECH_KEY and AZURE_SPEECH_REGION.");
  if (r.status === 429) throw new HttpError(429, (await getT()).errors.speechBusy);
  if (!r.ok) throw new HttpError(502, `Azure Speech returned ${r.status}: ${(await r.text()).slice(0, 300)}`);
  await writeFile(rawFile, Buffer.from(await r.arrayBuffer()));
  return {};
}

async function geminiTts(voice: VoiceRef, text: string, rawFile: string): Promise<{ pcmRate?: number }> {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.models.geminiTts)}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": env.keys.gemini, "content-type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice.id } } } },
    }),
    signal: AbortSignal.timeout(120_000),
  });
  const body = await r.text();
  if (r.status === 429) throw new HttpError(429, (await getT()).errors.geminiQuota);
  if (!r.ok) throw new HttpError(502, `Gemini TTS returned ${r.status}: ${body.slice(0, 300)}`);
  const j = JSON.parse(body);
  const part = (j.candidates?.[0]?.content?.parts ?? []).find((p: { inlineData?: unknown }) => p.inlineData);
  if (!part) throw new HttpError(502, "Gemini TTS returned no audio.");
  const bytes = Buffer.from(part.inlineData.data, "base64");
  await writeFile(rawFile, bytes);
  const mime: string = part.inlineData.mimeType ?? "";
  if (bytes.subarray(0, 4).toString() === "RIFF" || /wav/i.test(mime)) return {};
  return { pcmRate: Number(/rate=(\d+)/.exec(mime)?.[1] ?? 24000) };
}

async function openaiTts(voice: VoiceRef, text: string, rawFile: string): Promise<{ pcmRate?: number }> {
  const r = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { authorization: `Bearer ${env.keys.openai}`, "content-type": "application/json" },
    body: JSON.stringify({ model: env.models.openaiTts, voice: voice.id, input: text, response_format: "wav" }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!r.ok) throw new HttpError(502, `OpenAI TTS returned ${r.status}: ${(await r.text()).slice(0, 300)}`);
  await writeFile(rawFile, Buffer.from(await r.arrayBuffer()));
  return {};
}
