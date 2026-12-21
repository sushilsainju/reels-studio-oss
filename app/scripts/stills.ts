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
// SIZE=1080x1080: draw a template's own demo (its demo.js) at another size
if (process.env.SIZE) {
  const [w, h] = process.env.SIZE.split("x").map(Number);
  await p.addInitScript(([w, h]) => { let v: unknown; Object.defineProperty(window, "REEL_DEMO", { set(x) { v = { ...x, width: w, height: h }; }, get() { return v; } }); }, [w, h]);
}
// KIT=1 [KIT_LOGO=file.png] [KIT_FONT=Poppins]: draw with a demo brand kit (colours, heading font, logo, outro text)
if (process.env.KIT) {
  const logo = process.env.KIT_LOGO ? `data:image/png;base64,${(await readFile(process.env.KIT_LOGO)).toString("base64")}` : null;
  const kit = { primary: "#1D4ED8", secondary: "#FACC15", font: process.env.KIT_FONT ?? "Poppins", logo, outro: { enabled: true, headline: "", handle: "@demo.np", website: "demo.com.np" } };
  await p.addInitScript((k) => { (window as any).__DEMO_KIT = k; }, kit);
}
await p.goto(`http://reel.local/${style}/index.html`);
await p.waitForFunction(() => (window as any).READY === true, null, { timeout: 20000 });
for (const t of times) { const d = await p.evaluate(tt => { (window as any).render(tt); return (window as any).__canvas.toDataURL("image/jpeg", .85).slice(23); }, t); await writeFile(`/tmp/t/${style}_${t}.jpg`, Buffer.from(d, "base64")); }
console.log("errors:", errs.length ? errs : "none");
await b.close();
