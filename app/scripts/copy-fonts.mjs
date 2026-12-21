// Copies the self-hosted fonts the video templates use from node_modules into templates/_fonts.
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

const out = join(process.cwd(), "templates", "_fonts");
mkdirSync(out, { recursive: true });
const want = [
  ["noto-sans-devanagari", /-(devanagari|latin)-(400|600|700|800)-normal\.woff2$/],
  ["noto-serif-devanagari", /-(devanagari|latin)-(400|600|700)-normal\.woff2$/],
  ["ibm-plex-sans", /-latin-(400|600)-normal\.woff2$/],
  ["ibm-plex-mono", /-latin-(400|500)-normal\.woff2$/],
  ["anton", /-latin-400-normal\.woff2$/],
  // brand kit fonts (Latin + Devanagari)
  ["poppins", /-(devanagari|latin)-(600|700|800)-normal\.woff2$/],
  ["mukta", /-(devanagari|latin)-(600|700|800)-normal\.woff2$/],
  ["baloo-2", /-(devanagari|latin)-(600|700|800)-normal\.woff2$/],
];
let n = 0;
for (const [pkg, re] of want) {
  const dir = join(process.cwd(), "node_modules", "@fontsource", pkg, "files");
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir)) if (re.test(f)) { cpSync(join(dir, f), join(out, f)); n++; }
}
console.log(`fonts: ${n} files in templates/_fonts`);
