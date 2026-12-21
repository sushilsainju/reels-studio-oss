import { existsSync } from "node:fs";
import path from "node:path";
import { env } from "./env";
import type { VoiceRef } from "./script";

export type VoiceInfo = {
  provider: VoiceRef["provider"];
  id: string;
  name: string;
  language: string; // BCP-47 base: ne, hi, en, or "multi"
  accent?: string;
  gender: "female" | "male";
  note?: string;
  /** OpenAI and Gemini: +1 credit a render, paid plans only. */
  premium?: boolean;
};

/** What actually speaks a voice: Microsoft voices go through Azure (licensed) or, self-hosted only, Edge. */
export type TtsEngine = "azure" | "edge" | "kokoro" | "gemini" | "openai";

export const PROVIDER_LABELS: Record<VoiceRef["provider"], string> = {
  edge: "Microsoft neural",
  kokoro: "Kokoro (free, offline, English)",
  gemini: "Gemini TTS (premium)",
  openai: "OpenAI TTS (premium)",
};

const edge = (id: string, name: string, language: string, gender: "female" | "male", accent?: string): VoiceInfo => ({ provider: "edge", id, name, language, gender, accent });
const kokoro = (id: string, name: string, gender: "female" | "male", accent: string): VoiceInfo => ({ provider: "kokoro", id, name, language: "en", gender, accent });

export const VOICES: VoiceInfo[] = [
  edge("ne-NP-SagarNeural", "Sagar", "ne", "male"),
  edge("ne-NP-HemkalaNeural", "Hemkala", "ne", "female"),
  edge("hi-IN-MadhurNeural", "Madhur", "hi", "male"),
  edge("hi-IN-SwaraNeural", "Swara", "hi", "female"),
  edge("en-US-AndrewNeural", "Andrew", "en", "male", "US"),
  edge("en-US-AvaNeural", "Ava", "en", "female", "US"),
  edge("en-US-BrianNeural", "Brian", "en", "male", "US"),
  edge("en-US-EmmaNeural", "Emma", "en", "female", "US"),
  edge("en-IN-PrabhatNeural", "Prabhat", "en", "male", "India"),
  edge("en-IN-NeerjaNeural", "Neerja", "en", "female", "India"),
  edge("en-GB-RyanNeural", "Ryan", "en", "male", "UK"),
  edge("en-GB-SoniaNeural", "Sonia", "en", "female", "UK"),
  kokoro("af_heart", "Heart", "female", "US"),
  kokoro("af_bella", "Bella", "female", "US"),
  kokoro("am_michael", "Michael", "male", "US"),
  kokoro("am_adam", "Adam", "male", "US"),
  kokoro("bf_emma", "Emma", "female", "UK"),
  kokoro("bm_george", "George", "male", "UK"),
  ...(["Kore", "Aoede", "Leda", "Zephyr"] as const).map((id) => ({ provider: "gemini" as const, id, name: id, language: "multi", gender: "female" as const, premium: true })),
  ...(["Charon", "Puck", "Orus", "Fenrir"] as const).map((id) => ({ provider: "gemini" as const, id, name: id, language: "multi", gender: "male" as const, premium: true })),
  ...(["coral", "nova", "shimmer", "sage"] as const).map((id) => ({ provider: "openai" as const, id, name: id[0].toUpperCase() + id.slice(1), language: "multi", gender: "female" as const, premium: true })),
  ...(["ash", "onyx", "echo", "alloy"] as const).map((id) => ({ provider: "openai" as const, id, name: id[0].toUpperCase() + id.slice(1), language: "multi", gender: "male" as const, premium: true })),
];

export function findVoice(v: Pick<VoiceRef, "provider" | "id">) {
  return VOICES.find((x) => x.provider === v.provider && x.id === v.id);
}

export function ttsEngine(p: VoiceRef["provider"]): TtsEngine {
  if (p !== "edge") return p;
  return env.azure.key || !env.allowEdge ? "azure" : "edge";
}

export function providerAvailable(p: VoiceRef["provider"]): { ok: boolean; reason?: string } {
  if (p === "edge") {
    if (ttsEngine(p) === "azure") return env.azure.key && env.azure.region ? { ok: true } : { ok: false, reason: "AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are not set (ALLOW_EDGE_VOICES=true uses the free Edge service, for self-hosting only)" };
    return existsSync(env.pythonBin) ? { ok: true } : { ok: false, reason: `Python with edge-tts not found at ${env.pythonBin}` };
  }
  if (p === "kokoro") {
    if (!existsSync(env.pythonBin)) return { ok: false, reason: "Python for Kokoro not found" };
    return existsSync(path.join(env.lemoHome, "core", "tts", "kokoro-v1.0.onnx")) ? { ok: true } : { ok: false, reason: "Kokoro model not installed (Lemo-Opuscar voice tier)" };
  }
  if (p === "gemini") return env.keys.gemini ? { ok: true } : { ok: false, reason: "GEMINI_API_KEY not set" };
  return env.keys.openai ? { ok: true } : { ok: false, reason: "OPENAI_API_KEY not set" };
}

export const SAMPLE_TEXT: Record<string, string> = {
  ne: "नमस्ते! यो आवाज तपाईंको रिलको कथा सुनाउन तयार छ।",
  hi: "नमस्ते! यह आवाज़ आपकी रील की कहानी सुनाने के लिए तैयार है।",
  en: "Hi! This is the voice that will narrate your reel.",
};
