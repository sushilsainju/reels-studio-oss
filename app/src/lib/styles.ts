import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { env } from "./env";

export type StyleInfo = {
  id: string;
  kind: "template" | "director";
  name: string;
  description: string;
  category: string;
  preview?: string;
  music?: "plucks" | "pulse" | "drone";
  scriptHint?: string;
  renderTime: string;
  needsImageGeneration?: boolean;
  available: boolean;
  reason?: string;
};

type TemplateJson = { id: string; name: string; description: string; category?: string; music: StyleInfo["music"]; scriptHint?: string };
type LemoJson = { slug: string; en: string; category_en: string; line?: string; uses?: string[]; needs?: string[] };

let templateCache: StyleInfo[] | null = null;
export function templateStyles(): StyleInfo[] {
  if (templateCache && process.env.NODE_ENV === "production") return templateCache;
  const dirs = existsSync(env.templatesDir) ? readdirSync(env.templatesDir).filter((d) => !d.startsWith("_")) : [];
  templateCache = dirs.flatMap((d) => {
    const f = path.join(env.templatesDir, d, "style.json");
    if (!existsSync(f)) return [];
    const j = JSON.parse(readFileSync(f, "utf8")) as TemplateJson;
    return [{
      id: j.id, kind: "template" as const, name: j.name, description: j.description, category: j.category ?? "Templates",
      preview: `/styles/${j.id}.jpg`, music: j.music, scriptHint: j.scriptHint, renderTime: "1–3 min", available: true,
    }];
  });
  return templateCache;
}

let lemoCache: StyleInfo[] | null = null;
/** Every Lemo-Opuscar style, for Director mode: Claude Code directs a custom film in that style. */
export function directorStyles(): StyleInfo[] {
  if (!lemoCache) {
    const dir = path.join(env.lemoHome, "styles");
    const slugs = existsSync(dir) ? readdirSync(dir).filter((d) => existsSync(path.join(dir, d, "style.json"))) : [];
    lemoCache = slugs.map((slug) => {
      const j = JSON.parse(readFileSync(path.join(dir, slug, "style.json"), "utf8")) as LemoJson;
      const needsImg = (j.needs ?? []).includes("image-generation");
      return {
        id: `lemo:${slug}`, kind: "director" as const, name: j.en, category: j.category_en,
        description: j.uses?.length ? `Good for: ${j.uses.join(", ")}` : (j.line ?? ""),
        preview: `https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/${slug}/poster.jpg`,
        renderTime: "30–60 min", needsImageGeneration: needsImg, available: true,
      };
    }).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  }
  return lemoCache.map((s) => {
    if (!env.director.enabled) return { ...s, available: false, reason: "Director mode is off on this server" };
    if (s.needsImageGeneration && !env.director.imageGeneration) return { ...s, available: false, reason: "Needs an image generator" };
    return s;
  });
}

export function allStyles(directorAllowed: boolean): StyleInfo[] {
  return [
    ...templateStyles(),
    ...directorStyles().map((s) => (directorAllowed || !s.available ? s : { ...s, available: false, reason: "Director mode is not enabled for your account" })),
  ];
}

export function findStyle(id: string, directorAllowed: boolean) {
  return allStyles(directorAllowed).find((s) => s.id === id);
}
