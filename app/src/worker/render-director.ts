import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import type { RenderRow } from "../lib/db/schema";
import { env } from "../lib/env";
import { run } from "../lib/media";
import { languageName, SIZES } from "../lib/script";
import { voiceLines } from "../lib/tts";
import { findVoice } from "../lib/voices";

const pick = (src: NodeJS.ProcessEnv, keys: string[]) => Object.fromEntries(keys.filter((k) => src[k] !== undefined).map((k) => [k, src[k]])) as NodeJS.ProcessEnv;
import type { JobControl } from "./queue";

/**
 * Director render: Claude Code directs a custom film with Lemo-Opuscar, in the chosen library style.
 * The narration is voiced by us first (the user's chosen voice), so the agent only makes picture, music and mix.
 * Runs `claude -p` headless with every tool allowed: run the worker in an isolated container when hosted.
 */
export async function renderDirector(job: RenderRow, ctl: JobControl) {
  const { script, settings } = job.input;
  const slug = settings.styleId.replace(/^lemo:/, "");
  if (!existsSync(path.join(env.lemoHome, "styles", slug, "STYLE.md"))) throw new Error(`Unknown Lemo-Opuscar style "${slug}".`);
  const dir = path.join(env.workDir, job.id);
  await rm(dir, { recursive: true, force: true });
  await mkdir(path.join(dir, "inputs", "voice"), { recursive: true });

  try {
    await ctl.stage("Voicing the script", 0.02);
    const spoken = script.scenes.filter((s) => s.say.trim());
    const lines = spoken.map((s, i) => ({ id: `${String(i + 1).padStart(2, "0")}`, text: s.say }));
    const voiced = await voiceLines(settings.voice, lines, path.join(dir, "inputs", "voice"), { onSynthesized: (n) => { ctl.ttsChars += n; } });
    const [w, h] = SIZES[settings.aspect];
    const voice = findVoice(settings.voice);

    await writeFile(path.join(dir, "CLAUDE.md"), claudeMd());
    await writeFile(path.join(dir, "BRIEF.md"), brief({ slug, w, h, lang: script.language, title: script.title, scenes: spoken, durations: lines.map((l) => voiced[l.id]?.duration ?? 0), voiceName: voice ? `${voice.name} (${settings.voice.provider})` : settings.voice.id }));

    await ctl.stage("Claude is directing the film", 0.05);
    const prompt = "Make the film described in BRIEF.md with Lemo-Opuscar, following CLAUDE.md. Do not ask questions: decide anything the brief leaves open. Finish with the final MP4 at film/film.mp4.";
    const args = ["-p", prompt, "--output-format", "stream-json", "--verbose", "--model", env.director.model, "--max-turns", String(env.director.maxTurns),
      "--permission-mode", "acceptEdits", "--allowedTools", "Bash,Read,Write,Edit,MultiEdit,Glob,Grep,TodoWrite"];
    const child = spawn(env.director.claudeBin, args, {
      cwd: dir,
      // Only what Claude Code and the library need: the script text reaches this shell, so never hand it our secrets.
      env: { ...pick(process.env, ["PATH", "HOME", "LANG", "TMPDIR", "PYTHON_BIN", "CLAUDE_CONFIG_DIR"]), LEMO_OPUSCAR_HOME: env.lemoHome, ANTHROPIC_API_KEY: env.keys.anthropic, DISABLE_AUTOUPDATER: "1", CI: "1" },
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    });
    const started = Date.now();
    let result: { is_error?: boolean; total_cost_usd?: number; result?: string } | null = null;
    let stderr = "";
    child.stderr.on("data", (d) => (stderr = (stderr + d.toString()).slice(-4000)));
    createInterface({ input: child.stdout }).on("line", (line) => {
      try {
        const msg = JSON.parse(line);
        if (msg.type === "assistant") {
          for (const part of msg.message?.content ?? []) {
            if (part.type === "text" && part.text?.trim()) ctl.log(part.text.trim().slice(0, 600));
            if (part.type === "tool_use") ctl.log(`→ ${part.name}${part.input?.command ? `: ${String(part.input.command).slice(0, 160)}` : part.input?.file_path ? `: ${part.input.file_path}` : ""}`);
          }
        } else if (msg.type === "result") result = msg;
      } catch { /* not JSON */ }
    });
    const exited = new Promise<number>((resolve) => child.on("close", (c) => resolve(c ?? -1)));
    const kill = () => { try { process.kill(-child.pid!, "SIGKILL"); } catch { child.kill("SIGKILL"); } };
    const ticker = setInterval(async () => {
      const mins = (Date.now() - started) / 60_000;
      if (mins > env.director.timeoutMinutes) { ctl.log(`Stopped after ${env.director.timeoutMinutes} minutes.`); kill(); return; }
      try { await ctl.stage(`Claude is directing the film (${Math.floor(mins)} min)`, Math.min(0.9, 0.05 + 0.85 * (mins / 45))); }
      catch { kill(); }
    }, 15_000);
    const code = await exited;
    clearInterval(ticker);
    if (ctl.canceled) throw new Error("canceled");
    const res = result as { is_error?: boolean; total_cost_usd?: number; result?: string } | null;
    if (res?.total_cost_usd) ctl.log(`Claude cost: $${res.total_cost_usd.toFixed(2)}`);
    if (code !== 0 || res?.is_error) throw new Error(`Claude Code stopped (exit ${code}). ${(res?.result ?? stderr).slice(-600)}`);

    await ctl.stage("Uploading", 0.95);
    const mp4 = await findOutput(dir);
    if (!mp4) throw new Error("The film finished but no MP4 was found in the project folder.");
    const base = `u/${job.userId}/renders/${job.id}`;
    const poster = path.join(dir, "poster-out.jpg");
    await run(env.ffmpeg, ["-y", "-v", "error", "-ss", "3", "-i", mp4, "-frames:v", "1", "-q:v", "3", poster]);
    await ctl.store(`${base}/reel.mp4`, mp4, "video/mp4");
    await ctl.store(`${base}/poster.jpg`, poster, "image/jpeg");
    const srt = (await walk(path.join(dir, "film"))).find((f) => f.endsWith(".srt"));
    if (srt) await ctl.store(`${base}/captions.srt`, srt, "application/x-subrip");
    await ctl.finish({ outputKey: `${base}/reel.mp4`, posterKey: `${base}/poster.jpg`, srtKey: srt ? `${base}/captions.srt` : null });
  } finally {
    if (process.env.KEEP_WORK !== "1") await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

async function walk(d: string, depth = 0): Promise<string[]> {
  if (depth > 3 || !existsSync(d)) return [];
  const out: string[] = [];
  for (const e of await readdir(d, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === "out" || e.name.startsWith(".")) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) out.push(...(await walk(p, depth + 1)));
    else out.push(p);
  }
  return out;
}

async function findOutput(dir: string) {
  const preferred = path.join(dir, "film", "film.mp4");
  if (existsSync(preferred)) return preferred;
  const mp4s = (await walk(dir)).filter((f) => f.endsWith(".mp4"));
  const sized = await Promise.all(mp4s.map(async (f) => ({ f, s: (await stat(f)).size })));
  return sized.sort((a, b) => b.s - a.s)[0]?.f ?? null;
}

function claudeMd() {
  return `# Film job

- LIB is ${env.lemoHome} (the Lemo-Opuscar library). Read $LIB/AGENTS.md and follow it and the guides it links, in skill mode.
- The project folder is ./film (absolute: this folder + /film). Wherever the guides say films/<name>/, use it.
- Run library tools from LIB with the project's absolute path. In pages use absolute URLs (/core/lib.js); the project is served at /@film/.
- In build.sh put LIB=<absolute path> at the top. Always run setup.sh with LEMO_OPUSCAR_HOME=LIB.
- Never edit LIB, never install system software, never ask questions: this run is unattended.
- The narration is already voiced: inputs/voice/01.wav, 02.wav, ... one file per scene, in order. Use them as the voice (do not run TTS). Use their lengths for timing.
- Final deliverable: film/film.mp4 (and film/film.srt).
`;
}

function brief(o: { slug: string; w: number; h: number; lang: string; title: string; scenes: { say: string; caption?: string; heading?: string; labels?: string[] }[]; durations: number[]; voiceName: string }) {
  const portrait = o.h > o.w;
  return `# Brief

| | |
| --- | --- |
| Style | ${o.slug} (read $LIB/styles/${o.slug}/STYLE.md) |
| Title | ${o.title} |
| Language | ${languageName(o.lang)} (${o.lang}) for subtitles and on-screen text${o.lang === "ne" || o.lang === "hi" ? "; Devanagari font Noto Sans Devanagari (OFL), self-hosted in film/fonts/" : ""} |
| Format | ${o.w}x${o.h}${portrait ? " vertical" : ""}: pass --size ${o.w}x${o.h} to every render tool; 24 or 30 fps |
| Length | follow the narration (${o.durations.reduce((a, b) => a + b, 0).toFixed(1)} s of speech) plus short pauses; never over 90 s |
| Voice | already recorded (${o.voiceName}): inputs/voice/NN.wav, one per scene |
| Subtitles | one line per cue in the film's language, burned in, plus film/film.srt |
| Storyboard review | no |
| Credits | the user's film: no LemoLab credit or watermark |
${portrait ? "| Safe zones | keep subtitles and key labels out of the bottom 400 px and the right 140 px |\n" : ""}
## Scenes

${o.scenes.map((s, i) => `${i + 1}. (${(o.durations[i] ?? 0).toFixed(1)} s) ${s.say}${s.heading ? `\n   - On-screen heading: ${s.heading}` : ""}${s.labels?.length ? `\n   - Labels: ${s.labels.join(", ")}` : ""}${s.caption ? `\n   - Subtitle text: ${s.caption}` : ""}`).join("\n")}
`;
}
