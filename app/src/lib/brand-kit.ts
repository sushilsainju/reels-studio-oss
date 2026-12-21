import { z } from "zod";

/** Heading fonts a kit can pick: all OFL, self-hosted in templates/_fonts; "template" keeps each template's own font. */
export const KIT_FONTS = [
  { id: "template", name: "Template's own", family: null },
  { id: "poppins", name: "Poppins", family: "Poppins" },
  { id: "mukta", name: "Mukta", family: "Mukta" },
  { id: "baloo", name: "Baloo 2", family: "Baloo 2" },
  { id: "anton", name: "Anton (Latin) + Noto Sans", family: "Anton" },
  { id: "serif", name: "Noto Serif", family: "Noto Serif Devanagari" },
] as const;
export type KitFontId = (typeof KIT_FONTS)[number]["id"];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #FF4D1A.");

export const KitInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  primary: hex.default("#FF4D1A"),
  secondary: hex.default("#141414"),
  font: z.enum(KIT_FONTS.map((f) => f.id) as [KitFontId, ...KitFontId[]]).default("template"),
  outro: z.object({
    enabled: z.boolean().default(false),
    headline: z.string().trim().max(60).default(""),
    handle: z.string().trim().max(40).default(""),
    website: z.string().trim().max(60).default(""),
  }).default({ enabled: false, headline: "", handle: "", website: "" }),
});
export type KitInput = z.infer<typeof KitInputSchema>;

/** What a template gets as window.REEL.kit: colours, a heading font family, the logo as a data URL, the outro text. */
export type ReelKit = { primary: string; secondary: string; font: string | null; logo: string | null; outro: KitInput["outro"] };

export const LOGO_MAX_BYTES = 2_000_000;
/** PNG, JPEG or WebP by their first bytes; no SVG (it can carry script). */
export function logoType(b: Buffer): "png" | "jpg" | "webp" | null {
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}
