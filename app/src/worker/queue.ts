import { stat } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { db, pool } from "../lib/db";
import { render, type RenderRow } from "../lib/db/schema";
import { storage } from "../lib/storage";

export class Canceled extends Error {
  constructor() {
    super("canceled");
  }
}

/** Takes the oldest queued render of this mode, or null. Safe with several workers (SKIP LOCKED). */
export async function claim(mode: "template" | "director"): Promise<RenderRow | null> {
  const r = await pool.query(
    `UPDATE render SET status = 'running', started_at = now(), heartbeat_at = now(), stage = 'Starting', progress = 0
     WHERE id = (SELECT id FROM render WHERE status = 'queued' AND mode = $1 ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1)
     RETURNING id`,
    [mode],
  );
  if (!r.rows.length) return null;
  const [row] = await db.select().from(render).where(eq(render.id, r.rows[0].id));
  return row ?? null;
}

/** Marks renders whose worker stopped sending heartbeats as failed. */
export async function failStale(minutes = 15) {
  await pool.query(
    `UPDATE render SET status = CASE WHEN status = 'canceling' THEN 'canceled' ELSE 'failed' END,
       error = COALESCE(error, 'The render worker stopped while this render was running. Start it again.'), finished_at = now()
     WHERE status IN ('running', 'canceling') AND heartbeat_at < now() - ($1 || ' minutes')::interval`,
    [String(minutes)],
  );
}

/** Progress reporting for one render; throws Canceled when the user cancels. */
export class JobControl {
  private lastWrite = 0;
  private logBuf: string[] = [];
  canceled = false;
  /** For the cost record: characters sent to a TTS engine (cache misses) and bytes stored. */
  ttsChars = 0;
  storageBytes = 0;
  constructor(public id: string) {}

  /** Uploads one output file and counts its size. */
  async store(key: string, file: string, type: string) {
    await storage.putFile(key, file, type);
    this.storageBytes += (await stat(file)).size;
  }

  async stage(stage: string, progress: number) {
    await this.write({ stage, progress }, true);
  }

  async progress(progress: number) {
    await this.write({ progress }, false);
  }

  log(line: string) {
    const clean = line.replace(/\s+$/g, "");
    if (!clean) return;
    this.logBuf.push(`[${new Date().toISOString().slice(11, 19)}] ${clean.slice(0, 2000)}`);
  }

  async flush() {
    await this.write({}, true);
  }

  private async write(fields: { stage?: string; progress?: number }, force: boolean) {
    const now = Date.now();
    if (!force && now - this.lastWrite < 1500) return;
    this.lastWrite = now;
    const logAdd = this.logBuf.length ? this.logBuf.join("\n") + "\n" : "";
    this.logBuf = [];
    const r = await pool.query(
      `UPDATE render SET stage = COALESCE($2, stage), progress = COALESCE($3, progress), heartbeat_at = now(),
         log = right(log || $4, 40000)
       WHERE id = $1 RETURNING status`,
      [this.id, fields.stage ?? null, fields.progress ?? null, logAdd],
    );
    if (r.rows[0]?.status === "canceling") {
      this.canceled = true;
      throw new Canceled();
    }
  }

  async finish(fields: Partial<Pick<RenderRow, "outputKey" | "posterKey" | "srtKey" | "timeline">>) {
    await this.flush().catch(() => {});
    await db.update(render).set({ ...fields, status: "done", stage: "Done", progress: 1, finishedAt: new Date() }).where(eq(render.id, this.id));
  }

  async fail(err: unknown) {
    const canceled = err instanceof Canceled || this.canceled;
    const message = err instanceof Error ? err.message : String(err);
    this.log(canceled ? "Canceled." : `Failed: ${message}`);
    await this.write({}, true).catch(() => {});
    await db.update(render).set({
      status: canceled ? "canceled" : "failed",
      stage: canceled ? "Canceled" : "Failed",
      error: canceled ? null : message.slice(0, 2000),
      finishedAt: new Date(),
    }).where(eq(render.id, this.id));
  }
}
