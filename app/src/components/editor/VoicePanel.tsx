"use client";
import { useState } from "react";
import { isPremium } from "@/lib/plans";
import { fmt } from "@/lib/i18n";
import { useT } from "../i18n";
import { api, Card, Spinner } from "../ui";
import type { VoiceInfo, VoiceProvider, VoiceRef } from "./types";

export function VoicePanel({ voices, providers, value, language, onChange }: { voices: VoiceInfo[]; providers: VoiceProvider[]; value: VoiceRef; language: string; onChange: (v: VoiceRef) => void }) {
  const t = useT();
  const e = t.editor.voice;
  const languageName = (code: string) => t.editor.langs[code as keyof typeof t.editor.langs] ?? code;
  const [all, setAll] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const shown = voices.filter((v) => all || v.language === language || v.language === "multi");

  async function preview(v: VoiceInfo) {
    const key = `${v.provider}/${v.id}`;
    setLoading(key); setErr(null);
    try {
      const r = await api<{ url: string }>("/api/voices/preview", { method: "POST", json: { voice: { provider: v.provider, id: v.id, rate: value.rate }, language } });
      await new Audio(r.url).play();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(null);
    }
  }

  return (
    <Card
      title={e.title}
      actions={
        <div className="flex rounded-lg border border-zinc-200 p-0.5 text-xs">
          <button className={`rounded-md px-2 py-1 ${!all ? "bg-zinc-900 text-white" : ""}`} onClick={() => setAll(false)}>{languageName(language)}</button>
          <button className={`rounded-md px-2 py-1 ${all ? "bg-zinc-900 text-white" : ""}`} onClick={() => setAll(true)}>{e.all}</button>
        </div>
      }
    >
      <div className="max-h-[420px] space-y-4 overflow-y-auto pr-1">
        {providers.map((p) => {
          const list = shown.filter((v) => v.provider === p.id);
          if (!list.length) return null;
          return (
            <div key={p.id}>
              <p className="mb-1 text-xs font-medium text-zinc-500">
                {p.label}
                {isPremium(p.id) && <span className="ml-1.5 rounded bg-orange-50 px-1.5 py-0.5 text-[11px] text-orange-800">{e.premium}</span>}
                {!p.ok && <span className="ml-1 text-amber-700">{fmt(e.unavailable, { reason: p.reason ?? "" })}</span>}
              </p>
              <ul className="grid grid-cols-2 gap-1.5">
                {list.map((v) => {
                  const selected = value.provider === v.provider && value.id === v.id;
                  const key = `${v.provider}/${v.id}`;
                  return (
                    <li key={key} className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-sm ${selected ? "border-accent bg-orange-50" : "border-zinc-200"} ${p.ok ? "" : "opacity-50"}`}>
                      <button className="min-w-0 flex-1 text-left" disabled={!p.ok} onClick={() => onChange({ provider: v.provider, id: v.id, rate: value.rate })}>
                        <span className="block truncate font-medium">{v.name}</span>
                        <span className="block truncate text-[11px] text-zinc-500">{e[v.gender]}{v.accent ? ` · ${v.accent}` : ""} · {v.language === "multi" ? e.multilingual : languageName(v.language)}</span>
                      </button>
                      <button className="rounded p-1 text-xs text-zinc-600 hover:bg-zinc-100 disabled:opacity-40" disabled={!p.ok || loading !== null} onClick={() => preview(v)} aria-label={fmt(e.sample, { name: v.name })}>
                        {loading === key ? <Spinner /> : "▶"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      <label className="mt-4 block text-xs text-zinc-600">
        {fmt(e.speed, { n: Math.round(value.rate * 100) })}
        <input type="range" min={0.8} max={1.2} step={0.05} value={value.rate} onChange={(e) => onChange({ ...value, rate: Number(e.target.value) })} className="mt-1 w-full accent-[#ff4d1a]" />
      </label>
      {err && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{err}</p>}
    </Card>
  );
}
