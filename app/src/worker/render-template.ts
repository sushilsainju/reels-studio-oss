import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { RenderRow } from "../lib/db/schema";
import { env } from "../lib/env";
import { decodeMono, run, SR, writeWav } from "../lib/media";
import { frameSize } from "../lib/script";
import { templateStyles } from "../lib/styles";
import { buildTimeline, toSrt } from "../lib/timeline";
import { voiceLines } from "../lib/tts";
import { renderFrames } from "./frames";
import { musicBed } from "./music";
import type { JobControl } from "./queue";
import { BRAND_NAME } from "../lib/brand";
import { reelKit } from "../lib/brand-kits";

const END_CARD_SECONDS = 2;
const OUTRO_SECONDS = 2.5;
/** The app's host for the end card, e.g. "reels.example.com"; nothing for a local install. */
function siteName() {
  try {
    const h = new URL(env.appUrl).hostname;
    return h === "localhost" || h.startsWith("127.") ? "" : h;
  } catch {
    return "";
  }
}

/** Template render: voice → timeline → frames in headless Chrome → music + ducking → -14 LUFS MP4 + SRT. */
export async function renderTemplate(job: RenderRow, ctl: JobControl) {
  const { script, settings, limits } = job.input;
  const style = templateStyles().find((s) => s.id === settings.styleId);
  if (!style) throw new Error(`Unknown template style "${settings.styleId}".`);
  const dir = path.join(env.workDir, job.id);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });

  try {
    // 1. voice every scene that has narration
    await ctl.stage("Voicing the script", 0.02);
    const spoken = script.scenes.filter((s) => s.say.trim());
    const voiced = await voiceLines(settings.voice, spoken.map((s) => ({ id: s.id, text: s.say })), path.join(dir, "voice"), { onSynthesized: (n) => { ctl.ttsChars += n; } });
    ctl.log(`Voiced ${spoken.length} scenes with ${settings.voice.provider}/${settings.voice.id}.`);

    // 2. timeline
    const [width, height] = frameSize(settings.aspect, limits?.height);
    const durations = Object.fromEntries(Object.entries(voiced).map(([id, v]) => [id, v.duration]));
    const timeline = buildTimeline(script.scenes, durations, { fps: env.render.fps, width, height });
    if (limits && timeline.duration > limits.maxSeconds + 0.5) {
      throw new Error(`This reel is ${Math.round(timeline.duration)} seconds long and your plan allows up to ${limits.maxSeconds}. Shorten the script; your credit has been returned.`);
    }
    ctl.log(`Timeline: ${timeline.duration.toFixed(1)} s, ${timeline.scenes.length} scenes, ${width}x${height} at ${timeline.fps} fps.`);

    // 3. picture
    await ctl.stage("Drawing frames", 0.12);
    const video = path.join(dir, "video.mp4");
    const poster = path.join(dir, "poster.jpg");
    const kit = await reelKit(job.input.kit);
    const reel = {
      width, height, fps: timeline.fps, duration: timeline.duration, title: script.title, language: script.language, kit,
      scenes: timeline.scenes.map((t, i) => ({ ...script.scenes[i], ...t })),
    };
    const first = timeline.scenes[0];
    await renderFrames({
      styleId: style.id, reel, out: video, posterOut: poster, posterAt: Math.min(first.voiceEnd, first.start + 2.2),
      onProgress: (p) => ctl.progress(0.12 + 0.68 * p),
      shouldStop: () => ctl.canceled,
    });

    // 3b. cards joined after the reel, drawn by the same pipeline (same encoder settings, so no re-encode):
    // the brand kit's outro, then the Free plan's "Made with Reels Studio" end card
    const cards: { file: string; seconds: number }[] = [];
    if (kit?.outro.enabled) {
      const file = path.join(dir, "outro.mp4");
      await renderFrames({ styleId: "_outro", reel: { width, height, fps: timeline.fps, duration: OUTRO_SECONDS, scenes: [], title: script.title, language: script.language, kit }, out: file });
      cards.push({ file, seconds: OUTRO_SECONDS });
    }
    if (limits?.watermark) {
      const file = path.join(dir, "endcard.mp4");
      await renderFrames({ styleId: "_endcard", reel: { width, height, fps: timeline.fps, duration: END_CARD_SECONDS, scenes: [], brand: BRAND_NAME, site: siteName() }, out: file });
      cards.push({ file, seconds: END_CARD_SECONDS });
    }
    let picture = video;
    if (cards.length) {
      const list = path.join(dir, "parts.txt");
      await writeFile(list, [video, ...cards.map((c) => c.file)].map((f) => `file '${f}'`).join("\n") + "\n");
      picture = path.join(dir, "video-cards.mp4");
      await run(env.ffmpeg, ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", picture]);
    }
    const total = timeline.duration + cards.reduce((a, c) => a + c.seconds, 0);

    // 4. sound: voice track + music bed ducked under the voice (the music runs on under the end card)
    await ctl.stage("Mixing sound", 0.82);
    const n = Math.ceil(total * SR);
    const voice = new Float32Array(n);
    for (const sc of timeline.scenes) {
      const v = voiced[sc.id];
      if (!v) continue;
      const samples = await decodeMono(v.file);
      let peak = 0;
      for (const x of samples) peak = Math.max(peak, Math.abs(x));
      const gain = peak > 0 ? 0.9 / peak : 1;
      const at = Math.floor(sc.voiceStart * SR);
      for (let i = 0; i < samples.length && at + i < n; i++) voice[at + i] += samples[i] * gain;
    }
    const music = musicBed(style.music ?? "plucks", total, timeline.scenes.map((s) => s.start + 0.05));
    const mixL = new Float32Array(n), mixR = new Float32Array(n);
    const block = Math.floor(SR * 0.02);
    const attack = 1 - Math.exp(-block / (SR * 0.05)), release = 1 - Math.exp(-block / (SR * 0.45));
    const level = 0.32 * settings.music;
    let duck = 1;
    for (let b = 0; b < n; b += block) {
      let e = 0;
      for (let i = b; i < Math.min(n, b + block); i++) e += voice[i] * voice[i];
      const rms = Math.sqrt(e / block);
      const target = 1 - 0.72 * Math.min(1, rms / 0.04);
      duck += (target - duck) * (target < duck ? attack : release);
      for (let i = b; i < Math.min(n, b + block); i++) {
        const m = music[i] * level * duck;
        mixL[i] = voice[i] * 0.92 + m * 0.96;
        mixR[i] = voice[i] * 0.92 + m;
      }
    }
    const mix = path.join(dir, "mix.wav");
    await writeWav(mix, [mixL, mixR]);

    // 5. master: mux, loudness to -14 LUFS, subtitles
    await ctl.stage("Finishing", 0.92);
    const out = path.join(dir, "reel.mp4");
    await run(env.ffmpeg, [
      "-y", "-v", "error", "-i", picture, "-i", mix, "-map", "0:v", "-map", "1:a",
      "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000", "-c:a", "aac", "-b:a", "192k",
      "-movflags", "+faststart", "-shortest", out,
    ]);
    const srt = path.join(dir, "captions.srt");
    await writeFile(srt, toSrt(timeline));

    const base = `u/${job.userId}/renders/${job.id}`;
    await ctl.store(`${base}/reel.mp4`, out, "video/mp4");
    await ctl.store(`${base}/poster.jpg`, poster, "image/jpeg");
    await ctl.store(`${base}/captions.srt`, srt, "application/x-subrip");
    await ctl.finish({ outputKey: `${base}/reel.mp4`, posterKey: `${base}/poster.jpg`, srtKey: `${base}/captions.srt`, timeline });
  } finally {
    if (process.env.KEEP_WORK !== "1") await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
