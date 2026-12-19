// Checks caption breaking: the SRT (src/lib/timeline.ts) and the templates (templates/_shared/reel.js) must cut the same chunks,
// and the Nepali test script must break at sentence ends. Usage: npm run check:captions
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { buildTimeline, chunkWords, spreadWords, toSrt } from "../src/lib/timeline";

type Word = { w: string; t0: number; t1: number };

// reel.js only needs a canvas stub to load.
const sandbox: Record<string, unknown> = { console, performance };
sandbox.window = sandbox;
sandbox.document = { createElement: () => ({ getContext: () => ({}) }), body: { appendChild() {} } };
vm.runInNewContext(readFileSync("templates/_shared/reel.js", "utf8"), sandbox);
const jsChunkWords = (sandbox.Reel as { chunkWords: (w: Word[], max: number) => Word[][] }).chunkWords;

const SAYS = [
  "साँझ पर्दा हरेक घरमा एउटा दियो बल्छ। तर हामी दियो किन बाल्छौं?",
  "दियोको उज्यालोले अन्धकार हटाउँछ, र अन्धकार भनेको अज्ञान पनि हो।",
  "तेल हाम्रो मनको मैला हो, र बत्ती हाम्रो अहंकार। दियो बल्दा दुवै बिस्तारै जल्छन्।",
  "त्यसैले पूजामा, तिहारमा र हरेक शुभ काममा पहिले दियो बालिन्छ।",
  "आज साँझ एउटा दियो बाल्नुहोस्, र मनमा पनि उज्यालो ल्याउनुहोस्।",
  "Every kitchen knows that sound: the pressure cooker whistle. But why does it whistle?",
  "The rubber gasket seals the lid, so the steam cannot escape and the pressure keeps rising.",
  "He said \"stop!\" and we did. Yes. And then, after a very long pause that went on and on and on, we left.",
  "Supercalifragilisticexpialidociousandmore is one word.",
];
const text = (ws: Word[]) => ws.map((w) => w.w).join(" ");

for (const say of SAYS) {
  const words = spreadWords(say, 0, 5);
  for (const max of [30, 34, 40, 42, 52]) {
    const ts = chunkWords(words, max).map(text);
    assert.deepEqual(Array.from(jsChunkWords(words, max), text), ts, `reel.js and timeline.ts differ at ${max} chars: ${say}`);
    assert.equal(ts.join(" "), say, "chunks must keep every word in order");
    for (const c of ts.slice(0, -1)) {
      const words = c.split(" ");
      assert.ok(words.length > 1 || words[0].length > 3, `lone short word "${c}" at ${max}: ${say}`);
    }
  }
}

const scenes = SAYS.slice(0, 5).map((say, i) => ({ id: `d${i + 1}`, say }));
const tl = buildTimeline(scenes as never, Object.fromEntries(scenes.map((s) => [s.id, 5])), { fps: 30, width: 1080, height: 1920 });
const cues = toSrt(tl).split("\n\n").map((c) => c.split("\n").slice(2).join(" "));
assert.equal(cues[0], "साँझ पर्दा हरेक घरमा एउटा दियो बल्छ।");
assert.ok(cues[1].startsWith("तर हामी"), cues[1]);
for (const max of [34, 30]) console.log(`${max}:`, SAYS.slice(0, 5).flatMap((s) => chunkWords(spreadWords(s, 0, 5), max).map(text)).join(" | "));
console.log("SRT:", cues.join(" | "));
console.log("captions ok");
