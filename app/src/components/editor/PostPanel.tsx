"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { trackClient } from "@/lib/analytics-client";
import { planFor, type PlanId } from "@/lib/plans";
import { useLocale, useT } from "../i18n";
import { api } from "../ui";

type Provider = "facebook" | "instagram" | "youtube";
type Account = { id: string; provider: Provider; name: string; status: "ok" | "reauth" };
export type PostDto = { id: string; renderId: string; status: "scheduled" | "publishing" | "published" | "failed" | "canceled"; scheduledAt: string; url: string | null; error: string | null; account: string; provider: Provider };

const LABEL: Record<Provider, string> = { facebook: "Facebook", instagram: "Instagram", youtube: "YouTube" };
const BADGE: Record<PostDto["status"], string> = { scheduled: "bg-zinc-200 text-zinc-700", publishing: "bg-blue-100 text-blue-800", published: "bg-emerald-100 text-emerald-800", failed: "bg-red-100 text-red-800", canceled: "bg-zinc-100 text-zinc-500" };

/** The project's posts, refreshed every 10 s while any is waiting or publishing. */
export function usePosts(projectId: string) {
  const [posts, setPosts] = useState<PostDto[]>([]);
  const load = useCallback(async () => {
    const r = await api<{ posts: PostDto[] }>(`/api/posts?project=${projectId}`).catch(() => null);
    if (r) setPosts(r.posts);
  }, [projectId]);
  useEffect(() => { load(); }, [load]);
  const active = posts.some((p) => p.status === "publishing" || (p.status === "scheduled" && new Date(p.scheduledAt).getTime() < Date.now() + 60_000));
  useEffect(() => {
    if (!active) return;
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [active, load]);
  return { posts, reload: load };
}

/** A local datetime-local value for tomorrow at 9:00. */
const tomorrowNine = () => { const d = new Date(Date.now() + 86_400_000); d.setHours(9, 0, 0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };

export function PostButton({ renderId, title, onPosted }: { renderId: string; title: string; onPosted: () => void }) {
  const t = useT();
  const e = t.editor.post;
  const dlg = useRef<HTMLDialogElement>(null);
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [plan, setPlan] = useState<PlanId | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [caption, setCaption] = useState("");
  const [ytTitle, setYtTitle] = useState(title);
  const [privacy, setPrivacy] = useState<"public" | "unlisted" | "private">("public");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState(tomorrowNine);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openDialog() {
    setError(null); setCaption(title); setYtTitle(title);
    dlg.current?.showModal();
    const [a, u] = await Promise.all([api<{ accounts: Account[] }>("/api/social/accounts"), api<{ plan: { id: PlanId } }>("/api/usage")]).catch(() => [null, null] as const);
    setAccounts(a?.accounts ?? []);
    setPlan(u?.plan.id ?? "free");
    setPicked((a?.accounts ?? []).filter((x) => x.status === "ok").map((x) => x.id));
  }
  const features = plan ? planFor(plan).features : null;
  const hasYoutube = !!accounts?.some((a) => picked.includes(a.id) && a.provider === "youtube");

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true); setError(null);
    try {
      await api("/api/posts", { method: "POST", json: { renderId, accountIds: picked, caption, title: ytTitle, privacy, scheduledAt: when === "later" ? new Date(at).toISOString() : undefined } });
      dlg.current?.close();
      onPosted();
    } catch (x) { setError(x instanceof Error ? x.message : String(x)); }
    finally { setBusy(false); }
  }

  return (
    <>
      <button className="text-accent underline" onClick={openDialog}>{e.post}</button>
      <dialog ref={dlg} aria-labelledby={`post-${renderId}`} className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl p-0 backdrop:bg-black/40">
        <form onSubmit={submit} className="space-y-4 p-5">
          <h2 id={`post-${renderId}`} className="text-lg font-semibold">{e.heading}</h2>
          {!accounts || !features ? <p className="text-sm text-zinc-500">{t.common.loading}</p> : !features.post ? (
            <p className="text-sm text-zinc-700">{e.needsPlan} <a href="/pricing" className="font-medium text-accent underline" onClick={() => trackClient("upgrade_click", { from: "post" })}>{t.common.seePlans}</a></p>
          ) : !accounts.length ? (
            <p className="text-sm text-zinc-700">{e.noAccounts} <a href="/settings/connections" className="font-medium text-accent underline">{e.connect}</a></p>
          ) : (
            <>
              <fieldset className="space-y-1.5">
                <legend className="mb-1 text-xs font-medium text-zinc-600">{e.postTo}</legend>
                {accounts.map((a) => (
                  <label key={a.id} className={`flex min-h-10 items-center gap-2 rounded-lg border border-zinc-200 px-3 text-sm ${a.status !== "ok" ? "opacity-50" : ""}`}>
                    <input type="checkbox" disabled={a.status !== "ok"} checked={picked.includes(a.id)} onChange={(ev) => setPicked(ev.target.checked ? [...picked, a.id] : picked.filter((x) => x !== a.id))} className="accent-[#ff4d1a]" />
                    <span className="truncate">{a.name}</span>
                    <span className="ml-auto font-mono text-[10px] uppercase tracking-wider text-zinc-500">{a.status === "ok" ? LABEL[a.provider] : e.reconnect}</span>
                  </label>
                ))}
              </fieldset>
              <label className="block text-xs font-medium text-zinc-600">{e.caption}
                <textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={2200} rows={4} className="dev mt-1 w-full rounded-lg border border-zinc-300 p-2 text-sm" />
              </label>
              {hasYoutube && (
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <label className="block text-xs font-medium text-zinc-600">{e.ytTitle}
                    <input value={ytTitle} onChange={(e) => setYtTitle(e.target.value)} maxLength={100} required className="dev mt-1 w-full rounded-lg border border-zinc-300 p-2 text-sm" />
                  </label>
                  <label className="block text-xs font-medium text-zinc-600">{e.visibility}
                    <select value={privacy} onChange={(e) => setPrivacy(e.target.value as typeof privacy)} className="mt-1 block rounded-lg border border-zinc-300 p-2 text-sm">
                      <option value="public">{e.public}</option><option value="unlisted">{e.unlisted}</option><option value="private">{e.private}</option>
                    </select>
                  </label>
                </div>
              )}
              <fieldset className="flex flex-wrap items-center gap-3 text-sm">
                <legend className="sr-only">{e.when}</legend>
                <label className="flex items-center gap-1.5"><input type="radio" checked={when === "now"} onChange={() => setWhen("now")} className="accent-[#ff4d1a]" /> {e.now}</label>
                <label className={`flex items-center gap-1.5 ${features.schedule ? "" : "opacity-50"}`}>
                  <input type="radio" disabled={!features.schedule} checked={when === "later"} onChange={() => setWhen("later")} className="accent-[#ff4d1a]" /> {e.later}
                  {!features.schedule && <span className="rounded bg-zinc-100 px-1.5 font-mono text-[10px] uppercase">Pro</span>}
                </label>
                {when === "later" && <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} required className="rounded-lg border border-zinc-300 p-1.5 text-sm" />}
              </fieldset>
            </>
          )}
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => dlg.current?.close()} className="min-h-10 rounded-lg px-3 text-sm text-zinc-700 hover:bg-zinc-100">{t.common.close}</button>
            {features?.post && !!accounts?.length && (
              <button disabled={busy || !picked.length} className="min-h-10 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50">
                {busy ? "…" : when === "later" ? e.schedule : e.postNow}
              </button>
            )}
          </div>
        </form>
      </dialog>
    </>
  );
}

export function PostList({ posts, onChange }: { posts: PostDto[]; onChange: () => void }) {
  const t = useT();
  const locale = useLocale();
  if (!posts.length) return null;
  return (
    <ul className="mt-2 space-y-1 text-xs">
      {posts.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-2">
          <span className={`rounded px-1.5 py-0.5 font-medium ${BADGE[p.status]}`}>{t.editor.post.status[p.status]}</span>
          <span className="truncate text-zinc-700">{LABEL[p.provider]} · {p.account}</span>
          {p.status === "scheduled" && new Date(p.scheduledAt).getTime() > Date.now() + 60_000 && <span className="text-zinc-500">{new Date(p.scheduledAt).toLocaleString(locale === "ne" ? "ne-NP" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}</span>}
          {p.url && <a href={p.url} target="_blank" rel="noreferrer" className="text-accent underline">{t.editor.post.open}</a>}
          {p.status === "scheduled" && <button className="text-red-600 underline" onClick={async () => { await api(`/api/posts/${p.id}`, { method: "DELETE" }).catch(() => {}); onChange(); }}>{t.common.cancel}</button>}
          {p.error && p.status !== "published" && <span className="w-full text-red-700">{p.error}</span>}
        </li>
      ))}
    </ul>
  );
}
