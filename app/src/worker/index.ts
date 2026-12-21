import "./load-env";
import { env } from "../lib/env";
import { pool } from "../lib/db";
import { captureError, track } from "../lib/analytics";
import { recordCost } from "../lib/costs";
import { refundRenders } from "../lib/credits";
import { ttsEngine } from "../lib/voices";
import { claim, failStale, JobControl } from "./queue";
import { renderDirector } from "./render-director";
import { renderTemplate } from "./render-template";

let stopping = false;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function loop(mode: "template" | "director", n: number) {
  while (!stopping) {
    let job;
    try {
      job = await claim(mode);
    } catch (e) {
      console.error(`[${mode}#${n}] queue error`, e);
      await sleep(5000);
      continue;
    }
    if (!job) { await sleep(2000); continue; }
    const ctl = new JobControl(job.id);
    const t0 = Date.now();
    let status = "done";
    console.log(`[${mode}#${n}] render ${job.id} started`);
    try {
      if (mode === "template") await renderTemplate(job, ctl);
      else await renderDirector(job, ctl);
      console.log(`[${mode}#${n}] render ${job.id} done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    } catch (e) {
      console.error(`[${mode}#${n}] render ${job.id} failed:`, e instanceof Error ? e.message : e);
      status = "failed";
      if (!ctl.canceled) captureError(e, { render_id: job.id, mode }, job.userId);
      await ctl.fail(e).catch((x) => console.error(x));
      await refundRenders(job.id).catch((x) => console.error(x));
    }
    const seconds = (Date.now() - t0) / 1000;
    track(job.userId, status === "done" ? "render_done" : "render_failed", { render_id: job.id, mode, seconds: Math.round(seconds), canceled: ctl.canceled, voice_provider: job.input.voice.provider });
    // Failed and canceled renders cost us too.
    await recordCost({
      userId: job.userId, renderId: job.id, kind: mode, status: ctl.canceled ? "canceled" : status,
      ttsEngine: ttsEngine(job.input.voice.provider), ttsChars: ctl.ttsChars,
      renderSeconds: seconds, storageBytes: ctl.storageBytes,
    });
  }
}

async function main() {
  const sweep = async () => { await failStale(15); await refundRenders(); };
  await sweep();
  setInterval(() => sweep().catch((e) => console.error("sweep failed", e)), 60_000).unref();
  const loops: Promise<void>[] = [];
  for (let i = 0; i < Math.max(1, env.render.concurrency); i++) loops.push(loop("template", i + 1));
  if (env.director.enabled) for (let i = 0; i < Math.max(1, env.director.concurrency); i++) loops.push(loop("director", i + 1));
  console.log(`Reels worker ready: ${env.render.concurrency} template slot(s)${env.director.enabled ? `, ${env.director.concurrency} director slot(s)` : ", Director mode off"}.`);
  await Promise.all(loops);
  await pool.end();
}

for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => { console.log("stopping after the current render…"); stopping = true; setTimeout(() => process.exit(0), 5000).unref(); });

main().catch((e) => { console.error(e); process.exit(1); });
