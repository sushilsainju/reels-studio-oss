import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { env } from "./env";

export type RunResult = { code: number; stdout: Buffer; stderr: string };

/** Runs a program without a shell. Rejects on a non-zero exit with the tail of stderr. */
export function run(cmd: string, args: string[], opts: { cwd?: string; input?: Buffer; env?: NodeJS.ProcessEnv; timeoutMs?: number; allowFail?: boolean } = {}): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd: opts.cwd, env: opts.env ?? process.env, stdio: ["pipe", "pipe", "pipe"] });
    const out: Buffer[] = [];
    let err = "";
    const timer = opts.timeoutMs ? setTimeout(() => p.kill("SIGKILL"), opts.timeoutMs) : null;
    p.stdout.on("data", (d) => out.push(d));
    p.stderr.on("data", (d) => { err += d.toString(); if (err.length > 200_000) err = err.slice(-100_000); });
    p.on("error", (e) => { if (timer) clearTimeout(timer); reject(new Error(`${cmd}: ${e.message}`)); });
    p.on("close", (code) => {
      if (timer) clearTimeout(timer);
      const r = { code: code ?? -1, stdout: Buffer.concat(out), stderr: err };
      if (r.code !== 0 && !opts.allowFail) reject(new Error(`${cmd} exited ${r.code}: ${err.trim().split("\n").slice(-6).join("\n")}`));
      else resolve(r);
    });
    if (opts.input) p.stdin.end(opts.input);
    else p.stdin.end();
  });
}

export async function probeDuration(file: string) {
  const r = await run(env.ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file]);
  return Number(r.stdout.toString().trim()) || 0;
}

export const SR = 48000;

/** Decodes any audio file to mono float samples at 48 kHz. */
export async function decodeMono(file: string): Promise<Float32Array> {
  const r = await run(env.ffmpeg, ["-v", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", String(SR), "-"]);
  const b = r.stdout;
  return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.byteLength / 4)).slice();
}

/** Writes interleaved stereo (or mono) float samples as a 16-bit WAV. */
export async function writeWav(file: string, channels: Float32Array[], sr = SR) {
  const n = channels[0].length;
  const ch = channels.length;
  const buf = Buffer.alloc(44 + n * ch * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * ch * 2, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(ch, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * ch * 2, 28); buf.writeUInt16LE(ch * 2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * ch * 2, 40);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
    const v = Math.max(-1, Math.min(1, channels[c][i]));
    buf.writeInt16LE(Math.round(v * 32767), o); o += 2;
  }
  await writeFile(file, buf);
}

/** Converts any audio to 24 kHz mono WAV and trims silence at both ends. */
export async function normalizeSpeech(input: string, output: string) {
  const trim = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse";
  await run(env.ffmpeg, ["-y", "-v", "error", "-i", input, "-af", trim, "-ar", "24000", "-ac", "1", output]);
}
