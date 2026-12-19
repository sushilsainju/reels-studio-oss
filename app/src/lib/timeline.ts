import type { Scene, Timeline } from "./script";

export const LEAD = 0.5;
export const GAP = 0.5;
export const TAIL = 1.6;

/** Spreads a scene's words over its voice span, weighted by word length. */
export function spreadWords(text: string, t0: number, t1: number) {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const weights = words.map((w) => 1 + w.length);
  const total = weights.reduce((a, b) => a + b, 0);
  const span = Math.max(0.2, t1 - t0);
  let t = t0;
  return words.map((w, i) => {
    const d = (span * weights[i]) / total;
    const r = { w, t0: round(t), t1: round(t + d) };
    t += d;
    return r;
  });
}

const round = (x: number) => Math.round(x * 1000) / 1000;

/** Places every scene on the clock from its voice length. A scene without narration holds for 2.5 s. */
export function buildTimeline(scenes: Scene[], durations: Record<string, number>, size: { fps: number; width: number; height: number }): Timeline {
  let cursor = LEAD;
  const placed = scenes.map((s) => {
    const d = durations[s.id] ?? 2.5;
    const v = { id: s.id, voiceStart: cursor, voiceEnd: cursor + d };
    cursor += d + GAP;
    return v;
  });
  const duration = round(placed[placed.length - 1].voiceEnd + TAIL);
  return {
    ...size,
    duration,
    scenes: placed.map((p, i) => {
      const s = scenes[i];
      const start = i === 0 ? 0 : (placed[i - 1].voiceEnd + p.voiceStart) / 2;
      const end = i === placed.length - 1 ? duration : (p.voiceEnd + placed[i + 1].voiceStart) / 2;
      return { id: p.id, start: round(start), end: round(end), voiceStart: round(p.voiceStart), voiceEnd: round(p.voiceEnd), words: spreadWords(s.caption || s.say, p.voiceStart, p.voiceEnd) };
    }),
  };
}

const stamp = (t: number) => {
  const ms = Math.max(0, Math.round(t * 1000));
  const h = Math.floor(ms / 3_600_000), m = Math.floor(ms / 60_000) % 60, s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
};

type Word = { w: string; t0: number; t1: number };

// Caption breaking. Mirrored in templates/_shared/reel.js (chunkWords); `npm run check:captions` keeps the two in step.
const END = /[\u0964\u0965?!.]["'\u201D\u2019\u00BB)\]]*$/;
const COMMA = /[,\u060C]["'\u201D\u2019\u00BB)\]]*$/;
const textOf = (ws: Word[]) => ws.map((w) => w.w).join(" ");
const isShort = (w: Word) => w.w.replace(/[^\p{L}\p{M}\p{N}]/gu, "").length <= 3;

/** Splits one sentence into the fewest, most even pieces of at most maxChars, preferring breaks after commas and never leaving one short word alone. */
function splitSentence(ws: Word[], max: number): Word[][] {
  const n = ws.length, best = [0], cut = [0];
  for (let i = 1; i <= n; i++) {
    best[i] = Infinity;
    for (let j = i - 1; j >= 0; j--) {
      const len = textOf(ws.slice(j, i)).length;
      if (len > max && i - j > 1) break;
      let c = best[j] + Math.max(0, max - len) ** 2;
      if (i < n && COMMA.test(ws[i - 1].w)) c -= 0.15 * max * max;
      if (i - j === 1 && n > 1 && isShort(ws[j])) c += max * max;
      if (c < best[i]) { best[i] = c; cut[i] = j; }
    }
  }
  const out: Word[][] = [];
  for (let i = n; i > 0; i = cut[i]) out.unshift(ws.slice(cut[i], i));
  return out;
}

/** Caption chunks: a sentence end always ends a chunk; longer sentences split by splitSentence; a lone short word joins a neighbour. */
export function chunkWords(words: Word[], max: number): Word[][] {
  const out: Word[][] = [];
  let sentence: Word[] = [];
  for (const w of words) {
    sentence.push(w);
    if (END.test(w.w)) { out.push(...splitSentence(sentence, max)); sentence = []; }
  }
  if (sentence.length) out.push(...splitSentence(sentence, max));
  for (let i = 0; i < out.length; i++) {
    if (out.length < 2 || out[i].length !== 1 || !isShort(out[i][0])) continue;
    if (i + 1 < out.length && textOf([...out[i], ...out[i + 1]]).length <= max) { out[i + 1] = [...out[i], ...out[i + 1]]; out.splice(i--, 1); }
    else if (i > 0 && textOf([...out[i - 1], ...out[i]]).length <= max) { out[i - 1] = [...out[i - 1], ...out[i]]; out.splice(i--, 1); }
  }
  return out;
}

/** Subtitles: each scene's caption cut into cues of at most ~42 characters at sentence ends, timed from the word spread. */
export function toSrt(timeline: Timeline, maxChars = 42) {
  const cues: string[] = [];
  for (const sc of timeline.scenes) {
    for (const ws of chunkWords(sc.words, maxChars)) {
      const t0 = ws[0].t0, t1 = ws[ws.length - 1].t1;
      cues.push(`${cues.length + 1}\n${stamp(t0)} --> ${stamp(Math.max(t1, t0 + 1))}\n${textOf(ws)}\n`);
    }
  }
  return cues.join("\n");
}
