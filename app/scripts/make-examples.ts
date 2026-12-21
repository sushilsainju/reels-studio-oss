// Renders the first-run example scripts into public/examples/ for the landing page, through the real worker code.
// Usage: npm run examples -- <language> <provider> <voiceId> [exampleId:styleId ...]
//   npm run examples -- en kokoro af_heart
//   npm run examples -- ne azure ne-NP-HemkalaNeural      (needs AZURE_SPEECH_KEY)
// Never use the Edge voices here: these videos are marketing, and Edge isn't licensed for commercial use.
import "../src/worker/load-env";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db } from "../src/lib/db";
import { project, render, user } from "../src/lib/db/schema";
import { EXAMPLES, exampleProject, type ExampleLanguage } from "../src/lib/examples";
import { newId, sceneId } from "../src/lib/ids";
import type { VoiceRef } from "../src/lib/script";
import { run } from "../src/lib/media";
import { localStorageFile } from "../src/lib/storage";
import { JobControl } from "../src/worker/queue";
import { renderTemplate } from "../src/worker/render-template";

const [language, provider, voiceId, ...picks] = process.argv.slice(2);
if (!["ne", "en"].includes(language) || !provider || !voiceId) throw new Error("Usage: npm run examples -- <ne|en> <provider> <voiceId> [exampleId:styleId ...]");
if (provider === "edge") throw new Error("Edge voices aren't licensed for commercial use: pick azure, kokoro, openai or gemini.");
const DEFAULT_STYLES: Record<string, string> = { "pressure-cooker": "paper-steps", "save-data": "bold-captions", remember: "diya-glow" };
const jobs = picks.length ? picks.map((p) => p.split(":") as [string, string]) : Object.entries(DEFAULT_STYLES);

const uid = "examples-user";
await db.insert(user).values({ id: uid, name: "Examples", email: "examples@example.com" }).onConflictDoNothing();
const out = path.resolve("public/examples");
await mkdir(out, { recursive: true });

for (const [exampleId, styleId] of jobs) {
  const ex = EXAMPLES.find((e) => e.id === exampleId);
  if (!ex) throw new Error(`No example "${exampleId}"`);
  const { script, settings: base } = exampleProject(ex, language as ExampleLanguage, sceneId);
  const voice: VoiceRef = { provider: provider as VoiceRef["provider"], id: voiceId, rate: 1 };
  const settings = { ...base, styleId, voice };
  const pid = newId(), rid = newId();
  await db.insert(project).values({ id: pid, userId: uid, title: script.title, script, settings });
  await db.insert(render).values({ id: rid, projectId: pid, userId: uid, mode: "template", status: "running", input: { script, settings, voice } });
  const [job] = await db.select().from(render).where(eq(render.id, rid));
  const ctl = new JobControl(rid);
  try { await renderTemplate(job, ctl); } catch (e) { await ctl.fail(e); }
  const [done] = await db.select().from(render).where(eq(render.id, rid));
  if (done.status !== "done" || !done.outputKey) { console.error(`${exampleId}: ${done.error}`); continue; }
  const name = `${exampleId}-${language}`;
  // A light web copy: 720p wide side scaled to fit, moov atom first so it starts playing at once.
  await run("ffmpeg", ["-y", "-v", "error", "-i", localStorageFile(done.outputKey)!, "-vf", "scale=-2:'min(1280,ih)'", "-c:v", "libx264", "-crf", "28", "-preset", "slow", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", path.join(out, `${name}.mp4`)]);
  if (done.posterKey) await run("ffmpeg", ["-y", "-v", "error", "-i", localStorageFile(done.posterKey)!, "-vf", "scale=-2:'min(1280,ih)'", "-q:v", "5", path.join(out, `${name}.jpg`)]);
  console.log(`${name}: ${done.timeline?.duration?.toFixed(1)} s → public/examples/${name}.mp4`);
}
process.exit(0);
