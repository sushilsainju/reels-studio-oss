import { SR } from "../lib/media";

/**
 * Original background music synthesized from code, one bed per template mood. Deterministic and licence-free.
 * Returns mono samples at 48 kHz; the mixer ducks it under the voice.
 */
export function musicBed(kind: "plucks" | "pulse" | "drone", seconds: number, cues: number[]): Float32Array {
  const n = Math.ceil(seconds * SR);
  const out = new Float32Array(n);
  if (kind === "plucks") plucks(out);
  else if (kind === "pulse") pulse(out);
  else drone(out, cues);
  // fade in and out
  const fi = Math.min(n, SR * 1.2), fo = Math.min(n, SR * 2);
  for (let i = 0; i < fi; i++) out[i] *= i / fi;
  for (let i = 0; i < fo; i++) out[n - 1 - i] *= i / fo;
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0) for (let i = 0; i < n; i++) out[i] *= 0.5 / peak;
  return out;
}

const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function addNote(out: Float32Array, start: number, freq: number, dur: number, amp: number, partials: [number, number, number][]) {
  const s0 = Math.floor(start * SR), len = Math.floor(dur * SR);
  for (let i = 0; i < len && s0 + i < out.length; i++) {
    const t = i / SR;
    const att = Math.min(1, t / 0.004);
    let v = 0;
    for (const [mul, a, decay] of partials) v += a * Math.sin(2 * Math.PI * freq * mul * t) * Math.exp(-t / decay);
    out[s0 + i] += amp * att * v;
  }
}

/** Soft mallet arpeggios over I–V–vi–IV with a quiet pad: for explainers. */
function plucks(out: Float32Array) {
  const seconds = out.length / SR, bpm = 96, beat = 60 / bpm;
  const chords = [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]];
  const order = [0, 2, 1, 3, 2, 1, 3, 2];
  const mallet: [number, number, number][] = [[1, 1, 0.45], [4, 0.18, 0.08], [10, 0.05, 0.03]];
  for (let k = 0, t = 0; t < seconds; k++, t = k * beat / 2) {
    const chord = chords[Math.floor(k / 8) % chords.length];
    const note = chord[order[k % order.length]];
    addNote(out, t, midi(note), 1.4, k % 2 === 0 ? 0.16 : 0.1, mallet);
    if (k % 8 === 0) for (const m of chord.slice(0, 3)) addNote(out, t, midi(m - 12), beat * 4.2, 0.05, [[1, 1, 3], [2, 0.3, 2]]);
  }
}

/** A steady pulse: soft kick, off-beat ticks and a breathing pad: for punchy talking points. */
function pulse(out: Float32Array) {
  const seconds = out.length / SR, bpm = 100, beat = 60 / bpm;
  let seed = 12345;
  const noise = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  for (let b = 0; b * beat < seconds; b++) {
    const t0 = b * beat, s0 = Math.floor(t0 * SR);
    for (let i = 0; i < SR * 0.3 && s0 + i < out.length; i++) {
      const t = i / SR;
      const f = 48 + 70 * Math.exp(-t / 0.04);
      out[s0 + i] += 0.5 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.12);
    }
    const h0 = Math.floor((t0 + beat / 2) * SR);
    let lp = 0;
    for (let i = 0; i < SR * 0.04 && h0 + i < out.length; i++) {
      const x = noise(); const hp = x - lp; lp = x;
      out[h0 + i] += 0.08 * hp * Math.exp(-(i / SR) / 0.012);
    }
  }
  const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const chord = chords[Math.floor(t / (beat * 8)) % chords.length];
    const lfo = 0.5 + 0.5 * Math.sin(2 * Math.PI * t / (beat * 2));
    let v = 0;
    for (const m of chord) v += Math.sin(2 * Math.PI * midi(m) * t) + 0.3 * Math.sin(2 * Math.PI * midi(m) * 2.003 * t);
    out[i] += 0.035 * lfo * v;
  }
}

/** A tanpura-like drone (Sa–Pa–Sa) with a soft bell at each scene: for devotional pieces. */
function drone(out: Float32Array, cues: number[]) {
  const seconds = out.length / SR;
  const sa = midi(49); // C#3
  const strings = [sa * 1.5, sa * 2, sa * 2, sa];
  const rich: [number, number, number][] = Array.from({ length: 10 }, (_, k) => [k + 1, 1 / (k + 1), 2.6 / (1 + k * 0.25)] as [number, number, number]);
  for (let k = 0, t = 0; t < seconds; k++, t = k * 0.85) addNote(out, t, strings[k % 4] * (1 + 0.0015 * (k % 3)), 3.4, 0.07, rich);
  const bell: [number, number, number][] = [[1, 1, 2.2], [2.76, 0.45, 1.2], [5.4, 0.22, 0.6], [8.93, 0.1, 0.3]];
  for (const c of cues) addNote(out, c, sa * 4, 3, 0.12, bell);
}
