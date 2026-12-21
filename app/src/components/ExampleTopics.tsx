"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { trackClient } from "@/lib/analytics-client";
import { EXAMPLES, type ExampleLanguage } from "@/lib/examples";
import { api } from "./ui";

/** First run: three written example reels, each made and rendered in one click (1 credit). */
export function ExampleTopics() {
  const router = useRouter();
  const [lang, setLang] = useState<ExampleLanguage>("ne");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function make(id: string) {
    setBusy(id); setError(null);
    try {
      const p = await api<{ id: string }>("/api/projects", { method: "POST", json: { example: { id, language: lang } } });
      trackClient("example_render", { example: id, language: lang });
      // If the render can't be queued (no credits, say), the editor still opens with the script.
      await api(`/api/projects/${p.id}/renders`, { method: "POST" }).catch(() => {});
      window.dispatchEvent(new Event("credits-changed"));
      router.push(`/projects/${p.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="start" className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-accent">पहिलो रिल / Your first reel</p>
          <h2 id="start" className="mt-1 text-2xl font-semibold">एउटा उदाहरण छान्नुहोस्, एक क्लिकमा रिल बन्छ।</h2>
          <p className="text-zinc-600">Pick an example and it renders in one click. You can edit everything after.</p>
        </div>
        <div role="group" aria-label="Language" className="inline-flex rounded-lg border border-zinc-300 p-1">
          {(["ne", "en"] as const).map((l) => (
            <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)} className={`min-h-9 rounded-md px-3 text-sm font-medium ${lang === l ? "bg-zinc-900 text-white" : "text-zinc-700 hover:bg-zinc-100"}`}>
              {l === "ne" ? "नेपाली" : "English"}
            </button>
          ))}
        </div>
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <ul className="mt-6 grid gap-4 md:grid-cols-3">
        {EXAMPLES.map((ex) => {
          const c = ex[lang];
          return (
            <li key={ex.id} className="flex flex-col rounded-xl border border-zinc-200 p-5 transition-colors hover:border-accent">
              <h3 className="text-lg font-semibold leading-snug">{c.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-zinc-600">{c.scenes[0].say}</p>
              <p className="mt-3 font-mono text-[11px] uppercase tracking-wider text-zinc-500">{c.scenes.length} scenes · ~25 s</p>
              <button onClick={() => make(ex.id)} disabled={busy !== null}
                className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50">
                {busy === ex.id ? "बनाउँदै… / Starting…" : "रिल बनाउनुहोस् · 1 credit"}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 text-sm text-zinc-600">वा आफ्नै: माथिको <b>New reel</b>। / Or start your own with <b>New reel</b> above.</p>
    </section>
  );
}
