import { chromium } from "playwright-core";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const style = process.argv[2]; const times = process.argv.slice(3).map(Number);
const dir = path.resolve("templates");
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
const errs: string[] = []; p.on("pageerror", e => errs.push(e.message)); p.on("console", m => { if (m.type()==="error"||m.type()==="warning") errs.push(m.text()); });
await p.route("http://reel.local/**", async r => { const f = path.join(dir, decodeURIComponent(new URL(r.request().url()).pathname)); try { await r.fulfill({ body: await readFile(f), headers: {"content-type": f.endsWith(".js")?"text/javascript":f.endsWith(".css")?"text/css":f.endsWith(".woff2")?"font/woff2":"text/html"} }); } catch { await r.fulfill({status:404}); } });
// signal "rendered by the worker" so the demo does not loop
await p.addInitScript(() => { (window as any).__STILL = true; });
await p.goto(`http://reel.local/${style}/index.html`);
await p.waitForFunction(() => (window as any).READY === true, null, { timeout: 20000 });
for (const t of times) { const d = await p.evaluate(tt => { (window as any).render(tt); return (window as any).__canvas.toDataURL("image/jpeg", .85).slice(23); }, t); await writeFile(`/tmp/t/${style}_${t}.jpg`, Buffer.from(d, "base64")); }
console.log("errors:", errs.length ? errs : "none");
await b.close();
