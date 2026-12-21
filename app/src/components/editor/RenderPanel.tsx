"use client";
import { useEffect, useState } from "react";
import { trackClient } from "@/lib/analytics-client";
import { isPremium, renderCost } from "@/lib/plans";
import { ASPECTS } from "@/lib/script";
import { fmt } from "@/lib/i18n";
import { useLocale, useT } from "../i18n";
import { Button, Card, fmtTime, Spinner } from "../ui";
import { PostButton, PostList, usePosts } from "./PostPanel";
import type { ProjectSettings, RenderDto, StyleInfo } from "./types";

const STATUS: Record<string, string> = { queued: "bg-zinc-200 text-zinc-700", running: "bg-blue-100 text-blue-800", canceling: "bg-amber-100 text-amber-800", done: "bg-emerald-100 text-emerald-800", failed: "bg-red-100 text-red-800", canceled: "bg-zinc-100 text-zinc-500" };

export function RenderPanel({ projectId, title, settings, setSettings, style, renders, onRender, onCancel }: { projectId: string; title: string; settings: ProjectSettings; setSettings: (s: ProjectSettings) => void; style?: StyleInfo; renders: RenderDto[]; onRender: () => Promise<void>; onCancel: (id: string) => void }) {
  const t = useT();
  const locale = useLocale();
  const e = t.editor.render;
  const [busy, setBusy] = useState(false);
  const { posts, reload: reloadPosts } = usePosts(projectId);
  const [error, setError] = useState<string | null>(null);
  const director = style?.kind === "director";
  const cost = renderCost(director ? "director" : "template", settings.voice.provider);
  // The header's credit count changes when a render is queued, and again when one fails or is canceled (refund).
  const settled = renders.filter((r) => r.status === "failed" || r.status === "canceled").length;
  useEffect(() => { window.dispatchEvent(new Event("credits-changed")); }, [settled]);

  return (
    <Card title={e.title}>
      <div className="mb-3 flex items-center gap-2">
        <span className="text-xs text-zinc-600">{e.shape}</span>
        <div className="flex rounded-lg border border-zinc-200 p-0.5 text-xs">
          {ASPECTS.map((a) => (
            <button key={a} className={`rounded-md px-2.5 py-1 ${settings.aspect === a ? "bg-zinc-900 text-white" : ""}`} onClick={() => setSettings({ ...settings, aspect: a })}>
              {a === "9:16" ? e.reel : a === "1:1" ? e.square : e.wide}
            </button>
          ))}
        </div>
      </div>
      {!director && (
        <label className="mb-3 block text-xs text-zinc-600">
          {fmt(e.music, { n: Math.round(settings.music * 100) })}
          <input type="range" min={0} max={1} step={0.05} value={settings.music} onChange={(e) => setSettings({ ...settings, music: Number(e.target.value) })} className="mt-1 w-full accent-[#ff4d1a]" />
        </label>
      )}
      <Button variant="primary" className="w-full" disabled={busy || !style?.available} onClick={async () => {
        setBusy(true); setError(null);
        try { await onRender(); } catch (x) { setError(x instanceof Error ? x.message : String(x)); } finally { setBusy(false); window.dispatchEvent(new Event("credits-changed")); }
      }}>
        {busy ? <><Spinner /> {e.starting}</> : director ? fmt(e.direct, { time: style?.renderTime ?? "" }) : fmt(e.render, { time: style?.renderTime ?? "1–3 min" })}
        {!busy && <span className="ml-1 opacity-70">· {cost === 1 ? t.common.credit1 : fmt(t.common.credits, { n: cost })}{isPremium(settings.voice.provider) ? e.premiumVoice : ""}</span>}
      </Button>
      {error && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}{/credits/i.test(error) && <> <a href="/pricing" className="font-medium underline" onClick={() => trackClient("upgrade_click", { from: "render_error" })}>{e.plansPacks}</a></>}</p>}

      <ul className="mt-4 space-y-3">
        {renders.map((r) => (
          <li key={r.id} className="rounded-lg border border-zinc-200 p-3">
            <div className="flex items-center gap-2 text-xs">
              <span className={`rounded px-1.5 py-0.5 font-medium ${STATUS[r.status]}`}>{e.status[r.status as keyof typeof e.status] ?? r.status}</span>
              <span className="truncate text-zinc-600">{r.styleId.replace(/^lemo:/, e.directorPrefix)} · {r.aspect}{r.duration ? ` · ${fmtTime(r.duration)}` : ""}</span>
              <span className="ml-auto text-zinc-400">{new Date(r.createdAt).toLocaleTimeString(locale === "ne" ? "ne-NP" : "en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
            </div>
            {["queued", "running", "canceling"].includes(r.status) && (
              <>
                <div className="mt-2 h-1.5 overflow-hidden rounded bg-zinc-100"><div className="h-full bg-accent transition-all" style={{ width: `${Math.round(r.progress * 100)}%` }} /></div>
                <div className="mt-1 flex items-center justify-between text-xs text-zinc-600">
                  <span>{r.stage}</span>
                  {r.status !== "canceling" && <button className="text-red-600 underline" onClick={() => onCancel(r.id)}>{t.common.cancel}</button>}
                </div>
              </>
            )}
            {r.status === "done" && r.videoUrl && (
              <>
                <video src={r.videoUrl} poster={r.posterUrl ?? undefined} controls playsInline className={`mt-2 w-full rounded-md bg-black ${r.aspect === "9:16" ? "mx-auto max-h-[520px] w-auto" : ""}`} />
                <div className="mt-2 flex gap-3 text-xs">
                  <a className="text-accent underline" href={withDownload(r.videoUrl)} download onClick={() => trackClient("download", { render_id: r.id, kind: "mp4" })}>{e.download}</a>
                  {r.srtUrl && <a className="text-accent underline" href={withDownload(r.srtUrl)} download>{e.subtitles}</a>}
                  <PostButton renderId={r.id} title={title} onPosted={reloadPosts} />
                </div>
                <ShareToggle id={r.id} initial={r.shareUrl} />
                <PostList posts={posts.filter((p) => p.renderId === r.id)} onChange={reloadPosts} />
              </>
            )}
            {r.status === "failed" && <p className="mt-2 text-xs text-red-700">{r.error}</p>}
            {r.log && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-zinc-500">{e.log}</summary>
                <pre className="mt-1 max-h-48 overflow-auto rounded bg-zinc-950 p-2 text-[10px] leading-relaxed text-zinc-200 whitespace-pre-wrap">{r.log}</pre>
              </details>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Turns the reel's public page on or off, and copies its link. */
function ShareToggle({ id, initial }: { id: string; initial: string | null }) {
  const t = useT();
  const s = t.share;
  const [url, setUrl] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = async (on: boolean) => {
    setBusy(true); setError(null);
    const res = await fetch(`/api/renders/${id}/share`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ on }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) { setUrl(j.url); if (on) trackClient("share_on", { render_id: id }); } else setError(j.error ?? t.common.error);
  };
  return (
    <div className="mt-2 rounded-md bg-zinc-50 p-2 text-xs">
      <label className="flex items-center gap-2 text-zinc-700" title={s.toggleHint}>
        <input type="checkbox" checked={!!url} disabled={busy} onChange={(ev) => void set(ev.target.checked)} className="accent-[#ff4d1a]" />
        {s.toggle}
      </label>
      {url && (
        <div className="mt-1.5 flex items-center gap-2">
          <a href={url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-accent underline">{url}</a>
          <button type="button" className="shrink-0 underline" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? s.copied : s.copyLink}</button>
        </div>
      )}
      {!url && <p className="mt-1 text-zinc-500">{s.toggleHint}</p>}
      {error && <p className="mt-1 text-red-700">{error}</p>}
    </div>
  );
}

const withDownload = (u: string) => (u.startsWith("/api/files/") ? `${u}?download=1` : u);
