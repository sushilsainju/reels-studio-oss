"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { inputCls } from "./ui";

async function post(body: object): Promise<{ code?: string; error?: string }> {
  const r = await fetch("/api/admin/beta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return r.json().catch(() => ({ error: "That didn't work." }));
}

/** Emails a waitlist entry a single-use invite code. */
export function InviteButton({ id }: { id: number }) {
  const router = useRouter();
  const [state, setState] = useState<string | null>(null);
  return (
    <button className="rounded-md bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-50" disabled={state === "…"}
      onClick={async () => { setState("…"); const j = await post({ action: "invite", waitlistId: id }); setState(j.error ?? null); if (!j.error) router.refresh(); }}>
      {state === "…" ? "Sending…" : state ?? "Invite"}
    </button>
  );
}

/** Makes a code to share by hand, e.g. one code for a creators' group. */
export function CodeForm() {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [uses, setUses] = useState(1);
  const [result, setResult] = useState<string | null>(null);
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={async (e) => {
      e.preventDefault();
      const j = await post({ action: "code", label, maxUses: uses });
      setResult(j.code ? `Code: ${j.code}` : j.error ?? "That didn't work.");
      if (j.code) { setLabel(""); router.refresh(); }
    }}>
      <label className="text-xs text-zinc-600">For<input className={`${inputCls} mt-1 w-56`} value={label} onChange={(e) => setLabel(e.target.value)} required maxLength={100} placeholder="e.g. Kathmandu creators group" /></label>
      <label className="text-xs text-zinc-600">Uses<input className={`${inputCls} mt-1 w-20`} type="number" min={1} max={500} value={uses} onChange={(e) => setUses(Number(e.target.value))} /></label>
      <button className="rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white">Make code</button>
      {result && <p role="status" className="w-full font-mono text-sm">{result}</p>}
    </form>
  );
}
