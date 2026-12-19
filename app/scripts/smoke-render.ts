// Smoke test: renders one reel per template through the real worker code. Usage: npx tsx scripts/smoke-render.ts <styleId> <provider> <voiceId>
import "../src/worker/load-env";
import { nanoid } from "nanoid";
import { db } from "../src/lib/db";
import { project, render, user } from "../src/lib/db/schema";
import { JobControl } from "../src/worker/queue";
import { renderTemplate } from "../src/worker/render-template";
import { eq } from "drizzle-orm";

const [styleId = "paper-steps", provider = "kokoro", voiceId = "af_heart", aspect = "9:16"] = process.argv.slice(2);
const uid = "smoke-user";
await db.insert(user).values({ id: uid, name: "Smoke", email: "smoke@example.com" }).onConflictDoNothing();
const english = {
  title: "Why a pressure cooker whistles", language: "en",
  scenes: [
    { id: "s1", say: "Every kitchen knows that sound: the pressure cooker whistle. But why does it whistle?", heading: "Why does it whistle?", accent: "whistle", labels: ["Lid", "Gasket"] },
    { id: "s2", say: "The rubber gasket seals the lid, so the steam cannot escape and the pressure keeps rising.", heading: "Pressure builds up", accent: "Pressure", labels: ["Steam", "Gasket", "Pressure"] },
    { id: "s3", say: "At that pressure water boils at about one hundred and twenty degrees, so food cooks faster.", caption: "At that pressure water boils at about 120 °C, so food cooks faster.", heading: "Hotter water", accent: "Hotter", labels: ["120 °C"] },
    { id: "s4", say: "Never force the lid open while there is pressure inside.", heading: "Safety first", accent: "Safety" },
  ],
};
// The Nepali script from HANDOFF.md, used for Nepali voices (ne-NP-*).
const nepali = {
  title: "दियो किन बाल्छौं?", language: "ne",
  scenes: [
    { id: "d1", say: "साँझ पर्दा हरेक घरमा एउटा दियो बल्छ। तर हामी दियो किन बाल्छौं?", heading: "दियो किन बाल्छौं?", accent: "दियो" },
    { id: "d2", say: "दियोको उज्यालोले अन्धकार हटाउँछ, र अन्धकार भनेको अज्ञान पनि हो।", heading: "उज्यालो र ज्ञान", accent: "ज्ञान", labels: ["उज्यालो", "ज्ञान"] },
    { id: "d3", say: "तेल हाम्रो मनको मैला हो, र बत्ती हाम्रो अहंकार। दियो बल्दा दुवै बिस्तारै जल्छन्।", heading: "तेल र बत्ती", accent: "बत्ती", labels: ["मनको मैला", "अहंकार"] },
    { id: "d4", say: "त्यसैले पूजामा, तिहारमा र हरेक शुभ काममा पहिले दियो बालिन्छ।", heading: "हरेक शुभ काममा", accent: "शुभ", labels: ["पूजा", "तिहार"] },
    { id: "d5", say: "आज साँझ एउटा दियो बाल्नुहोस्, र मनमा पनि उज्यालो ल्याउनुहोस्।", heading: "मनमा उज्यालो", accent: "उज्यालो" },
  ],
};
const script = voiceId.startsWith("ne-") ? nepali : english;
const pid = nanoid(10);
await db.insert(project).values({ id: pid, userId: uid, title: script.title, script, settings: { aspect: aspect as "9:16", styleId, voice: { provider: provider as "kokoro", id: voiceId, rate: 1 }, music: 0.5 } });
const rid = nanoid(12);
await db.insert(render).values({ id: rid, projectId: pid, userId: uid, mode: "template", status: "running", input: { script, settings: { aspect: aspect as "9:16", styleId, voice: { provider: provider as "kokoro", id: voiceId, rate: 1 }, music: 0.5 }, voice: { provider: provider as "kokoro", id: voiceId, rate: 1 } } });
const [job] = await db.select().from(render).where(eq(render.id, rid));
const t0 = Date.now();
const ctl = new JobControl(rid);
try { await renderTemplate(job, ctl); } catch (e) { await ctl.fail(e); }
const [done] = await db.select().from(render).where(eq(render.id, rid));
console.log(JSON.stringify({ status: done.status, error: done.error, outputKey: done.outputKey, secs: Math.round((Date.now() - t0) / 1000), duration: done.timeline?.duration }));
console.log(done.log.split("\n").slice(-6).join("\n"));
process.exit(0);
