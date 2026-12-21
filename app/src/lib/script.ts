import { z } from "zod";

export const SceneSchema = z.object({
  id: z.string().min(1).max(40),
  say: z.string().max(800),
  caption: z.string().max(800).optional(),
  heading: z.string().max(140).optional(),
  labels: z.array(z.string().max(48)).max(4).optional(),
  accent: z.string().max(48).optional(),
});

export const ScriptSchema = z.object({
  title: z.string().max(160),
  language: z.string().min(2).max(16),
  scenes: z.array(SceneSchema).min(1).max(40),
});

export const VOICE_PROVIDERS = ["edge", "kokoro", "gemini", "openai"] as const;
export const VoiceRefSchema = z.object({
  provider: z.enum(VOICE_PROVIDERS),
  id: z.string().min(1).max(80),
  rate: z.number().min(0.7).max(1.3).default(1),
});

export const ASPECTS = ["9:16", "16:9", "1:1"] as const;
export const SettingsSchema = z.object({
  aspect: z.enum(ASPECTS).default("9:16"),
  styleId: z.string().min(1).max(80).default("paper-steps"),
  voice: VoiceRefSchema,
  music: z.number().min(0).max(1).default(0.5),
  /** The brand kit to apply, if any (paid plans). */
  brandKitId: z.string().max(40).nullable().optional(),
});

export type Scene = z.infer<typeof SceneSchema>;
export type Script = z.infer<typeof ScriptSchema>;
export type VoiceRef = z.infer<typeof VoiceRefSchema>;
export type ProjectSettings = z.infer<typeof SettingsSchema>;

export const SIZES: Record<(typeof ASPECTS)[number], [number, number]> = {
  "9:16": [1080, 1920],
  "16:9": [1920, 1080],
  "1:1": [1080, 1080],
};

/** Frame size for an aspect, scaled down so the short side is at most shortSide (a plan's resolution). Even numbers for H.264. */
export function frameSize(aspect: (typeof ASPECTS)[number], shortSide?: number): [number, number] {
  const [w, h] = SIZES[aspect];
  const k = shortSide ? Math.min(1, shortSide / Math.min(w, h)) : 1;
  return [Math.round((w * k) / 2) * 2, Math.round((h * k) / 2) * 2];
}

export const LANGUAGES = [
  { code: "ne", name: "Nepali" },
  { code: "hi", name: "Hindi" },
  { code: "en", name: "English" },
] as const;

export function languageName(code: string) {
  return LANGUAGES.find((l) => l.code === code)?.name ?? code;
}

export function defaultSettings(): ProjectSettings {
  return { aspect: "9:16", styleId: "paper-steps", voice: { provider: "edge", id: "ne-NP-SagarNeural", rate: 1 }, music: 0.5 };
}

export function emptyScript(id: string): Script {
  return { title: "Untitled reel", language: "ne", scenes: [{ id, say: "", heading: "" }] };
}

/** Rough speaking time before a scene is voiced: about 13 characters a second, plus a short pause. */
export function estimateSeconds(text: string) {
  const chars = text.replace(/\s+/g, " ").trim().length;
  return chars === 0 ? 0 : Math.max(1.2, chars / 13);
}

/** Timing of a voiced reel, written by the worker and read by the templates and the editor. */
export type TimelineScene = {
  id: string;
  start: number;
  end: number;
  voiceStart: number;
  voiceEnd: number;
  words: { w: string; t0: number; t1: number }[];
};
export type Timeline = { duration: number; fps: number; width: number; height: number; scenes: TimelineScene[] };
