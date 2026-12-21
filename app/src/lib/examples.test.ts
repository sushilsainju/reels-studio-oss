import { expect, test } from "vitest";
import { EXAMPLES, exampleProject } from "./examples";
import { ScriptSchema } from "./script";

test("every example is a valid script in both languages, with accents taken from their headings", () => {
  let n = 0;
  for (const ex of EXAMPLES) {
    for (const lang of ["ne", "en"] as const) {
      const { script, settings } = exampleProject(ex, lang, () => `s${++n}`);
      expect(() => ScriptSchema.parse(script)).not.toThrow();
      expect(settings.voice.id.startsWith(lang === "ne" ? "ne-NP" : "en-")).toBe(true);
      for (const s of script.scenes) {
        if (s.accent) expect(s.heading, `${ex.id}/${lang}`).toContain(s.accent);
        for (const l of s.labels ?? []) expect(l.split(/\s+/).length).toBeLessThanOrEqual(3);
        expect((s.labels ?? []).length).toBeLessThanOrEqual(3);
        if (lang === "ne") expect(s.say, "spell numbers out in say").not.toMatch(/[0-9०-९]/);
      }
    }
  }
});
