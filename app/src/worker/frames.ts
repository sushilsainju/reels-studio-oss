import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser } from "playwright-core";
import { env } from "../lib/env";

const ORIGIN = "http://reel.local";
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };

export type FrameJob = {
  styleId: string;
  reel: Record<string, unknown> & { width: number; height: number; fps: number; duration: number };
  out: string;
  onProgress?: (p: number) => Promise<void> | void;
  posterAt?: number;
  posterOut?: string;
  shouldStop?: () => boolean;
};

async function launch(): Promise<Browser> {
  return chromium.launch({ executablePath: env.chromePath, args: ["--disable-dev-shm-usage", "--force-color-profile=srgb", "--font-render-hinting=none"] });
}

/**
 * Opens the style's template page in headless Chrome, steps its clock frame by frame and pipes JPEG frames into ffmpeg.
 * The page is served from the templates folder through request interception, so no HTTP server is needed.
 */
export async function renderFrames(job: FrameJob) {
  const { width, height, fps, duration } = job.reel;
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Templates are self-contained: nothing outside our origin may load (data: URLs are not routed).
    await page.route((url) => url.origin !== ORIGIN, (route) => route.abort("blockedbyclient"));
    await page.route(`${ORIGIN}/**`, async (route) => {
      const rel = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\/+/, "");
      const file = path.join(env.templatesDir, rel);
      if (!file.startsWith(env.templatesDir + path.sep)) return route.fulfill({ status: 403 });
      try {
        await route.fulfill({ status: 200, body: await readFile(file), headers: { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" } });
      } catch {
        await route.fulfill({ status: 404, body: "not found" });
      }
    });
    await page.addInitScript((data) => { (window as unknown as { REEL: unknown }).REEL = data; }, job.reel);
    await page.goto(`${ORIGIN}/${job.styleId}/index.html`);
    await page.waitForFunction(() => (window as unknown as { READY?: boolean }).READY === true, null, { timeout: 30_000 }).catch(() => {
      throw new Error(`Template ${job.styleId} did not start${errors.length ? `: ${errors[0]}` : ""}`);
    });

    const frames = Math.max(1, Math.round(duration * fps));
    const ff = spawn(env.ffmpeg, [
      "-y", "-v", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
      "-vf", "scale=in_range=full:out_range=tv,format=yuv420p",
      "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
      "-movflags", "+faststart", job.out,
    ], { stdio: ["pipe", "ignore", "pipe"] });
    let ffErr = "";
    ff.stderr.on("data", (d) => (ffErr += d.toString()));
    const done = new Promise<void>((resolve, reject) => ff.on("close", (c) => (c === 0 ? resolve() : reject(new Error(`ffmpeg (video) exited ${c}: ${ffErr.slice(-500)}`)))));

    const grab = (t: number) =>
      page.evaluate((tt) => {
        const w = window as unknown as { render: (t: number) => void; __canvas: HTMLCanvasElement };
        w.render(tt);
        return w.__canvas.toDataURL("image/jpeg", 0.92).slice("data:image/jpeg;base64,".length);
      }, t);

    for (let i = 0; i < frames; i++) {
      if (job.shouldStop?.()) { ff.stdin.destroy(); ff.kill("SIGKILL"); throw new Error("canceled"); }
      const buf = Buffer.from(await grab(i / fps), "base64");
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
      if (i % 30 === 0) await job.onProgress?.(i / frames);
      if (errors.length) throw new Error(`Template error: ${errors[0]}`);
    }
    ff.stdin.end();
    await done;

    if (job.posterOut) {
      const b64 = await grab(job.posterAt ?? Math.min(duration * 0.3, 3));
      const { writeFile } = await import("node:fs/promises");
      await writeFile(job.posterOut, Buffer.from(b64, "base64"));
    }
  } finally {
    await browser.close();
  }
}
