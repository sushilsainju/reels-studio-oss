"use client";
import { useEffect, useState } from "react";
import { fmt } from "@/lib/i18n";
import { useT } from "../i18n";
import { api, Card, inputCls } from "../ui";
import type { StyleInfo } from "./types";

export function StylePanel({ styles, value, onChange, kitId, onKit }: { styles: StyleInfo[]; value: string; onChange: (id: string) => void; kitId?: string | null; onKit: (id: string | null) => void }) {
  const t = useT();
  const e = t.editor.style;
  const current = styles.find((s) => s.id === value);
  const [tab, setTab] = useState<"template" | "director">(current?.kind ?? "template");
  const [category, setCategory] = useState("All");
  const templates = styles.filter((s) => s.kind === "template");
  const director = styles.filter((s) => s.kind === "director");
  const categories = ["All", ...Array.from(new Set(director.map((s) => s.category)))];
  const directorOn = director.some((s) => s.available);

  return (
    <Card
      title={e.title}
      actions={
        <div className="flex rounded-lg border border-zinc-200 p-0.5 text-xs">
          <button className={`rounded-md px-2 py-1 ${tab === "template" ? "bg-zinc-900 text-white" : ""}`} onClick={() => setTab("template")}>{e.templates}</button>
          <button className={`rounded-md px-2 py-1 ${tab === "director" ? "bg-zinc-900 text-white" : ""}`} onClick={() => setTab("director")}>{fmt(e.director, { n: director.length })}</button>
        </div>
      }
    >
      {tab === "template" ? (
        <ul className="grid grid-cols-3 gap-2">
          {templates.map((s) => (
            <li key={s.id}>
              <button onClick={() => onChange(s.id)} className={`block w-full overflow-hidden rounded-lg border text-left ${value === s.id ? "border-accent ring-2 ring-accent/30" : "border-zinc-200 hover:border-zinc-400"}`}>
                <img src={s.preview} alt="" className="aspect-[9/16] w-full bg-zinc-100 object-cover" />
                <span className="block truncate px-2 py-1 text-xs font-medium">{s.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="mb-3 text-xs text-zinc-600">
            {e.directorInfo}
            {!directorOn && <span className="mt-1 block text-amber-700">{director[0]?.reason ?? e.directorOff}</span>}
          </p>
          <select className={`${inputCls} mb-3 py-1.5 text-xs`} value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => <option key={c} value={c}>{c === "All" ? e.allCategories : c}</option>)}
          </select>
          <ul className="grid max-h-[360px] grid-cols-3 gap-2 overflow-y-auto pr-1">
            {director.filter((s) => category === "All" || s.category === category).map((s) => (
              <li key={s.id}>
                <button disabled={!s.available} title={s.available ? s.description : s.reason} onClick={() => onChange(s.id)}
                  className={`block w-full overflow-hidden rounded-lg border text-left ${value === s.id ? "border-accent ring-2 ring-accent/30" : "border-zinc-200"} ${s.available ? "hover:border-zinc-400" : "opacity-45"}`}>
                  <img src={s.preview} alt="" loading="lazy" className="aspect-video w-full bg-zinc-100 object-cover" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                  <span className="block truncate px-1.5 py-1 text-[11px] font-medium">{s.needsImageGeneration ? "✦ " : ""}{s.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {current && (
        <p className="mt-3 text-xs text-zinc-600"><b>{current.name}</b> · {fmt(e.rendersIn, { time: current.renderTime })} {current.description}</p>
      )}
      {tab === "template" && <KitPicker value={kitId ?? null} onChange={onKit} />}
    </Card>
  );
}

/** Which brand kit this project's renders use. */
function KitPicker({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const t = useT();
  const [kits, setKits] = useState<{ id: string; name: string; primary: string; secondary: string }[] | null>(null);
  const [max, setMax] = useState(0);
  useEffect(() => { api<{ kits: { id: string; name: string; primary: string; secondary: string }[]; max: number }>("/api/brand-kits").then((r) => { setKits(r.kits); setMax(r.max); }).catch(() => setKits([])); }, []);
  if (!kits) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 text-xs">
      <span className="text-zinc-600">{t.editor.style.brandKit}</span>
      {max === 0 ? <a href="/pricing" className="text-zinc-500 underline">{t.editor.style.kitPlans}</a> : !kits.length ? <a href="/settings/brand" className="text-accent underline">{t.editor.style.makeKit}</a> : (
        <>
          <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={`${inputCls} w-auto py-1 text-xs`}>
            <option value="">{t.common.none}</option>
            {kits.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </select>
          {kits.filter((k) => k.id === value).map((k) => <span key={k.id} className="flex gap-1" aria-hidden><i className="h-4 w-4 rounded" style={{ background: k.primary }} /><i className="h-4 w-4 rounded border border-zinc-200" style={{ background: k.secondary }} /></span>)}
          <a href="/settings/brand" className="text-zinc-500 underline">{t.common.edit}</a>
        </>
      )}
    </div>
  );
}
