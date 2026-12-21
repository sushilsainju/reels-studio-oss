"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "./i18n";
import { Button } from "./ui";


export function ShareActions({ id, signedIn }: { id: string; signedIn: boolean }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [reported, setReported] = useState(false);

  const remix = async () => {
    if (!signedIn) {
      document.cookie = `reels_remix=${id}; path=/; max-age=86400; samesite=lax`;
      router.push("/signup");
      return;
    }
    setBusy(true); setError("");
    const res = await fetch(`/api/share/${id}/remix`, { method: "POST" });
    const body = await res.json().catch(() => ({}));
    if (res.ok) router.push(`/projects/${body.id}`);
    else { setBusy(false); setError(body.error || t.common.error); }
  };

  const report = async () => {
    const res = await fetch(`/api/share/${id}/report`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reason }) });
    if (res.ok) setReported(true);
    else setError((await res.json().catch(() => ({}))).error || t.common.error);
  };

  return (
    <div className="flex flex-col gap-3">
      <Button variant="primary" className="self-start px-5 py-3 text-base" onClick={remix} disabled={busy}>{busy ? t.share.making : t.share.makeLike}</Button>
      <p className="max-w-sm text-sm text-zinc-600">{signedIn ? t.share.makeLikeHint : t.share.signUpFirst}</p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="mt-6 text-xs text-zinc-500">
        {reported ? <p role="status">{t.share.reportSent}</p> : reporting ? (
          <div className="flex max-w-sm flex-col gap-2">
            <label htmlFor="report-reason">{t.share.reportPrompt}</label>
            <textarea id="report-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} rows={3}
              className="rounded-lg border border-zinc-300 p-2 text-sm text-zinc-900" />
            <div className="flex gap-2">
              <Button size="sm" onClick={report} disabled={reason.trim().length < 3}>{t.share.reportSend}</Button>
              <Button size="sm" variant="ghost" onClick={() => setReporting(false)}>{t.common.cancel}</Button>
            </div>
          </div>
        ) : <button type="button" className="underline hover:text-zinc-800" onClick={() => setReporting(true)}>{t.share.report}</button>}
      </div>
    </div>
  );
}
