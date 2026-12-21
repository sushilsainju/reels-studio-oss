"use client";
import { useCallback, useEffect, useState } from "react";
import { trackClient } from "@/lib/analytics-client";
import { KIT_FONTS, type KitInput } from "@/lib/brand-kit";
import { api, Card } from "./ui";

type Kit = KitInput & { id: string; logoUrl: string | null };
const BLANK: KitInput = { name: "My brand", primary: "#FF4D1A", secondary: "#141414", font: "template", outro: { enabled: true, headline: "", handle: "", website: "" } };
const field = "mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm";

/** Brand kits: logo, two colours, a heading font and an outro card. Creator 1, Pro 5. */
export function BrandKits() {
  const [kits, setKits] = useState<Kit[] | null>(null);
  const [max, setMax] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await api<{ kits: Kit[]; max: number }>("/api/brand-kits");
    setKits(r.kits); setMax(r.max);
  }, []);
  useEffect(() => { load().catch((e) => setError(String(e))); }, [load]);

  async function add() {
    setError(null);
    try { await api("/api/brand-kits", { method: "POST", json: BLANK }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">ब्रान्ड किट / Brand kits</h1>
          <p className="text-sm text-zinc-600">Your logo, colours, heading font and an outro, on every template. Pick a kit in a project&apos;s Style panel.</p>
        </div>
        {kits && max > 0 && <button onClick={add} disabled={kits.length >= max} className="min-h-10 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-40">+ New kit ({kits.length}/{max})</button>}
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {kits && max === 0 && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">ब्रान्ड किट Creator (१) र Pro (५) मा छ। / Brand kits come with Creator (1) and Pro (5). <a href="/pricing" className="font-medium underline" onClick={() => trackClient("upgrade_click", { from: "brand_kit" })}>See plans</a></p>
      )}
      {kits?.map((k) => <KitEditor key={k.id} kit={k} onChange={load} />)}
      {kits && max > 0 && !kits.length && <p className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-600">No kits yet. Make one with <b>New kit</b>.</p>}
    </main>
  );
}

function KitEditor({ kit, onChange }: { kit: Kit; onChange: () => void }) {
  const [k, setK] = useState<KitInput>({ name: kit.name, primary: kit.primary, secondary: kit.secondary, font: kit.font, outro: kit.outro });
  const [logo, setLogo] = useState(kit.logoUrl);
  const [state, setState] = useState<string | null>(null);
  const set = (p: Partial<KitInput>) => { setK({ ...k, ...p }); setState(null); };
  const setOutro = (p: Partial<KitInput["outro"]>) => set({ outro: { ...k.outro, ...p } });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try { await api(`/api/brand-kits/${kit.id}`, { method: "PATCH", json: k }); setState("Saved."); onChange(); }
    catch (x) { setState(x instanceof Error ? x.message : String(x)); }
  }
  async function upload(file: File) {
    const fd = new FormData(); fd.append("logo", file);
    const r = await fetch(`/api/brand-kits/${kit.id}/logo`, { method: "POST", body: fd });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { setLogo(j.logoUrl); setState("Logo saved."); } else setState(j.error ?? "Upload failed.");
  }
  async function remove() {
    if (!confirm(`Delete the kit "${kit.name}"?`)) return;
    await api(`/api/brand-kits/${kit.id}`, { method: "DELETE" }).catch(() => {});
    onChange();
  }

  const colour = (label: string, v: string, on: (v: string) => void) => (
    <label className="block text-xs font-medium text-zinc-600">{label}
      <span className="mt-1 flex items-center gap-2">
        <input type="color" value={v} onChange={(e) => on(e.target.value.toUpperCase())} className="h-10 w-12 cursor-pointer rounded border border-zinc-300" aria-label={`${label} picker`} />
        <input value={v} onChange={(e) => on(e.target.value)} pattern="#[0-9a-fA-F]{6}" maxLength={7} className="w-28 rounded-lg border border-zinc-300 px-2 py-2 font-mono text-sm" />
      </span>
    </label>
  );

  return (
    <Card title={k.name || "Kit"} actions={<button onClick={remove} className="text-xs text-red-600 underline">Delete</button>}>
      <form onSubmit={save} className="space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-20 w-40 items-center justify-center rounded-lg border border-dashed border-zinc-300 p-2" style={{ background: k.secondary }}>
            {logo ? <img src={logo} alt="Logo" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-zinc-400">No logo</span>}
          </div>
          <label className="text-sm">
            <span className="inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-zinc-300 bg-white px-3 font-medium hover:bg-zinc-50">Upload logo</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            <span className="mt-1 block text-xs text-zinc-500">PNG with a transparent background works best. Under 2 MB.</span>
          </label>
        </div>
        <label className="block text-xs font-medium text-zinc-600">Name<input value={k.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} required className={field} /></label>
        <div className="flex flex-wrap gap-6">
          {colour("Main colour", k.primary, (v) => set({ primary: v }))}
          {colour("Second colour", k.secondary, (v) => set({ secondary: v }))}
        </div>
        <label className="block text-xs font-medium text-zinc-600">Heading font
          <select value={k.font} onChange={(e) => set({ font: e.target.value as KitInput["font"] })} className={field}>
            {KIT_FONTS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        <fieldset className="space-y-3 rounded-lg border border-zinc-200 p-3">
          <legend className="px-1 text-xs font-medium text-zinc-600">Outro card (2.5 s after the reel)</legend>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={k.outro.enabled} onChange={(e) => setOutro({ enabled: e.target.checked })} className="accent-[#ff4d1a]" /> Add an outro</label>
          {k.outro.enabled && (
            <>
              <label className="block text-xs font-medium text-zinc-600">Headline (empty: &quot;Follow for more&quot; in the reel&apos;s language)<input value={k.outro.headline} onChange={(e) => setOutro({ headline: e.target.value })} maxLength={60} className={`dev ${field}`} /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-zinc-600">Handle<input value={k.outro.handle} onChange={(e) => setOutro({ handle: e.target.value })} maxLength={40} placeholder="@yourpage" className={field} /></label>
                <label className="block text-xs font-medium text-zinc-600">Website<input value={k.outro.website} onChange={(e) => setOutro({ website: e.target.value })} maxLength={60} placeholder="example.com.np" className={field} /></label>
              </div>
            </>
          )}
        </fieldset>
        <div className="flex items-center gap-3">
          <button className="min-h-10 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-700">Save</button>
          {state && <span role="status" className="text-sm text-zinc-600">{state}</span>}
        </div>
      </form>
    </Card>
  );
}
