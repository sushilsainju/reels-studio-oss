"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n";
import { Button, inputCls } from "./ui";

/** Header button: a small form that sends feedback, with the page it was sent from. */
export function FeedbackButton() {
  const path = usePathname();
  const t = useT();
  const fb = t.auth.feedback;
  const ref = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | string>("idle");
  useEffect(() => { if (state === "sent") { const t = setTimeout(() => { ref.current?.close(); setState("idle"); }, 1600); return () => clearTimeout(t); } }, [state]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    const r = await fetch("/api/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message, page: path }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { setMessage(""); setState("sent"); } else setState(j.error ?? t.common.error);
  }

  return (
    <>
      <button className="rounded-md border border-zinc-300 px-2 py-1 text-xs text-zinc-700 hover:bg-white" onClick={() => ref.current?.showModal()}>
        {t.common.feedback}
      </button>
      <dialog ref={ref} aria-labelledby="fb-title" className="w-[min(92vw,28rem)] rounded-xl border border-zinc-200 p-0 shadow-xl backdrop:bg-black/30">
        <form onSubmit={send} className="space-y-3 p-5">
          <h2 id="fb-title" className="font-semibold">{t.common.feedback}</h2>
          <p className="text-sm text-zinc-600">{fb.prompt}</p>
          <textarea className={inputCls} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} required minLength={3} maxLength={4000} autoFocus aria-label={fb.label} />
          {state === "sent" && <p role="status" className="text-sm text-emerald-700">{fb.thanks}</p>}
          {state !== "idle" && state !== "busy" && state !== "sent" && <p role="alert" className="text-sm text-red-700">{state}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => ref.current?.close()}>{t.common.close}</Button>
            <Button type="submit" variant="primary" disabled={state === "busy" || message.trim().length < 3}>{state === "busy" ? fb.sending : fb.send}</Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
