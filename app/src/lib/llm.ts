import { sceneId } from "./ids";
import { z } from "zod";
import { env } from "./env";
import { HttpError } from "./http-error";
import { dictFor, fmt, type Dict } from "./i18n";
import { getT } from "./i18n/server";
import { languageName, type Script, ScriptSchema } from "./script";

export const LLM_PROVIDERS = ["anthropic", "openai", "gemini", "ollama"] as const;
export type LlmProvider = (typeof LLM_PROVIDERS)[number];

export const LLM_LABELS: Record<LlmProvider, string> = {
  anthropic: "Claude (Anthropic)",
  openai: "OpenAI",
  gemini: "Google Gemini",
  ollama: "Ollama (local models)",
};

export function providerConfigured(p: LlmProvider) {
  if (p === "anthropic") return !!env.keys.anthropic;
  if (p === "openai") return !!env.keys.openai;
  if (p === "gemini") return !!env.keys.gemini;
  return !!env.ollamaUrl;
}

async function getJson(url: string, init: RequestInit, what: string) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(120_000) });
  const text = await r.text();
  if (!r.ok) throw new HttpError(502, `${what} returned ${r.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

const gemHeaders = () => ({ "x-goog-api-key": env.keys.gemini, "content-type": "application/json" });
const oaHeaders = () => ({ authorization: `Bearer ${env.keys.openai}`, "content-type": "application/json" });
const anHeaders = () => ({ "x-api-key": env.keys.anthropic, "anthropic-version": "2023-06-01", "content-type": "application/json" });

/** Models each provider offers right now, newest first where the API says. Falls back to the configured default. */
export async function listModels(p: LlmProvider): Promise<{ models: string[]; defaultModel: string }> {
  if (!providerConfigured(p)) throw new HttpError(400, fmt((await getT()).errors.llmNotSetUp, { name: LLM_LABELS[p] }));
  let models: string[] = [];
  if (p === "anthropic") {
    const j = await getJson("https://api.anthropic.com/v1/models?limit=100", { headers: anHeaders() }, "Anthropic");
    models = (j.data ?? []).map((m: { id: string }) => m.id);
  } else if (p === "openai") {
    const j = await getJson("https://api.openai.com/v1/models", { headers: oaHeaders() }, "OpenAI");
    models = (j.data ?? [])
      .map((m: { id: string; created?: number }) => m)
      .filter((m: { id: string }) => /^(gpt-|o\d|chatgpt)/.test(m.id) && !/(audio|realtime|tts|transcribe|image|search|embedding|instruct)/.test(m.id))
      .sort((a: { created?: number }, b: { created?: number }) => (b.created ?? 0) - (a.created ?? 0))
      .map((m: { id: string }) => m.id);
  } else if (p === "gemini") {
    const j = await getJson("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: gemHeaders() }, "Gemini");
    models = (j.models ?? [])
      .filter((m: { supportedGenerationMethods?: string[]; name: string }) => m.supportedGenerationMethods?.includes("generateContent") && !/(tts|image|embedding|aqa|vision|live|audio)/.test(m.name))
      .map((m: { name: string }) => m.name.replace(/^models\//, ""));
  } else {
    const j = await getJson(`${env.ollamaUrl.replace(/\/$/, "")}/api/tags`, {}, "Ollama");
    models = (j.models ?? []).map((m: { name: string }) => m.name);
  }
  const configured = env.models[p];
  const defaultModel = configured && models.includes(configured) ? configured : configured || models[0] || "";
  if (configured && !models.includes(configured)) models.unshift(configured);
  return { models, defaultModel };
}

export type LlmUsage = { provider: LlmProvider; model: string; inputTokens: number; outputTokens: number };
type Completion = { text: string; inputTokens: number; outputTokens: number };
const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

async function complete(p: LlmProvider, model: string, system: string, user: string): Promise<Completion> {
  if (p === "anthropic") {
    const j = await getJson("https://api.anthropic.com/v1/messages", { method: "POST", headers: anHeaders(), body: JSON.stringify({ model, max_tokens: 8000, system, messages: [{ role: "user", content: user }] }) }, "Anthropic");
    const text = (j.content ?? []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("");
    return { text, inputTokens: n(j.usage?.input_tokens), outputTokens: n(j.usage?.output_tokens) };
  }
  if (p === "openai") {
    const j = await getJson("https://api.openai.com/v1/chat/completions", { method: "POST", headers: oaHeaders(), body: JSON.stringify({ model, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: user }] }) }, "OpenAI");
    return { text: j.choices?.[0]?.message?.content ?? "", inputTokens: n(j.usage?.prompt_tokens), outputTokens: n(j.usage?.completion_tokens) };
  }
  if (p === "gemini") {
    const j = await getJson(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: gemHeaders(),
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: user }] }], generationConfig: { responseMimeType: "application/json" } }),
    }, "Gemini");
    const text = (j.candidates?.[0]?.content?.parts ?? []).map((x: { text?: string }) => x.text ?? "").join("");
    return { text, inputTokens: n(j.usageMetadata?.promptTokenCount), outputTokens: n(j.usageMetadata?.candidatesTokenCount) + n(j.usageMetadata?.thoughtsTokenCount) };
  }
  const j = await getJson(`${env.ollamaUrl.replace(/\/$/, "")}/api/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model, stream: false, format: "json", messages: [{ role: "system", content: system }, { role: "user", content: user }] }) }, "Ollama");
  return { text: j.message?.content ?? "", inputTokens: n(j.prompt_eval_count), outputTokens: n(j.eval_count) };
}

export const GenerateSchema = z.object({
  provider: z.enum(LLM_PROVIDERS),
  model: z.string().min(1).max(120),
  brief: z.string().min(3).max(4000),
  language: z.string().min(2).max(16),
  seconds: z.number().min(10).max(180).default(45),
  tone: z.string().max(200).optional(),
  styleHint: z.string().max(600).optional(),
});

const SYSTEM = `You write scripts for short vertical videos (reels, shorts) that a narrator reads over animated on-screen text.
Reply with one JSON object and nothing else, in this shape:
{"title": string, "scenes": [{"say": string, "caption": string, "heading": string, "labels": string[], "accent": string}]}
Rules:
- "say" is exactly what the narrator speaks. Write numbers, symbols and abbreviations out as words in the script's language.
- "caption" is the subtitle for that scene: the same words, but numbers may be digits. Omit it when it would equal "say".
- "heading" is the big on-screen title for the scene: 2 to 6 words, never a full sentence.
- "labels" are 0 to 3 very short keywords that appear as callouts (each at most 3 words).
- "accent" is one word copied from the heading that the design highlights.
- Scene 1 is a hook that makes people stay. The last scene gives the takeaway or a call to action.
- About 2.5 spoken words per second; one or two sentences per scene; 4 to 10 scenes.
- Be accurate. If the brief asks for facts you are not sure of, keep the claim general rather than inventing numbers.`;

export async function generateScript(input: z.infer<typeof GenerateSchema>): Promise<{ script: Script; usage: LlmUsage }> {
  const t = (await getT()).errors;
  if (!providerConfigured(input.provider)) throw new HttpError(400, fmt(t.llmNotSetUp, { name: LLM_LABELS[input.provider] }));
  const lang = languageName(input.language);
  const user = [
    `Language for every field: ${lang} (${input.language}). Use the native script (Devanagari for Nepali and Hindi).`,
    `Target length: about ${Math.round(input.seconds)} seconds of narration (about ${Math.round(input.seconds * 2.5)} words in total).`,
    input.tone ? `Tone: ${input.tone}` : "",
    input.styleHint ? `Visual style the reel will use: ${input.styleHint}` : "",
    `Brief:\n${input.brief}`,
  ].filter(Boolean).join("\n");
  const c = await complete(input.provider, input.model, SYSTEM, user);
  return { script: parseScript(c.text, input.language, t), usage: { provider: input.provider, model: input.model, inputTokens: c.inputTokens, outputTokens: c.outputTokens } };
}

export function parseScript(raw: string, language: string, t: Dict["errors"] = dictFor("en").errors): Script {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new HttpError(502, t.noScript);
  let data: { title?: unknown; scenes?: unknown };
  try {
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    throw new HttpError(502, t.badJson);
  }
  const scenes = Array.isArray(data.scenes) ? data.scenes : [];
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
  const script = {
    title: str(data.title, 160) || "Untitled reel",
    language,
    scenes: scenes.slice(0, 40).map((s: Record<string, unknown>) => {
      const say = str(s.say, 800) ?? "";
      const caption = str(s.caption, 800);
      return {
        id: sceneId(),
        say,
        caption: caption && caption !== say ? caption : undefined,
        heading: str(s.heading, 140),
        labels: Array.isArray(s.labels) ? s.labels.map((l) => str(l, 48)).filter((l): l is string => !!l).slice(0, 4) : undefined,
        accent: str(s.accent, 48),
      };
    }).filter((s) => s.say.length > 0),
  };
  if (script.scenes.length === 0) throw new HttpError(502, t.noScenes);
  return ScriptSchema.parse(script);
}
