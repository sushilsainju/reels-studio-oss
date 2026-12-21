"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Usage } from "@/lib/credits";
import { PLANS, PLAN_IDS } from "@/lib/plans";
import { ErrorNote } from "./AuthForm";
import { Button, Card, Field, inputCls } from "./ui";

export function AdminUserActions({ userId, usage }: { userId: string; usage: Usage }) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function act(body: object) {
    setBusy(true); setError(null);
    const r = await fetch(`/api/admin/users/${userId}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    if (!r.ok) { setError((await r.json().catch(() => null))?.error ?? "That didn't work."); return false; }
    router.refresh();
    return true;
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card title="Credits">
        <p className="mb-3 text-sm text-zinc-700">
          <span className="text-2xl font-semibold tabular-nums">{usage.balance}</span> credits · {usage.plan.name} plan · renews {new Date(usage.renewsAt).toLocaleDateString("en-GB", { timeZone: "UTC" })} · AI scripts {usage.aiScripts.used}/{usage.aiScripts.max}
        </p>
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          if (await act({ action: "credit", amount: Number(amount), note })) { setAmount(""); setNote(""); }
        }}>
          <Field label="Add credits (negative to remove)">
            <input type="number" step={1} required value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Reason (kept in the ledger)">
            <input required minLength={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} placeholder="e.g. render failed on our side" />
          </Field>
          <Button variant="primary" disabled={busy || !amount || Number(amount) === 0 || note.trim().length < 3}>Save</Button>
        </form>
      </Card>
      <Card title="Plan and access">
        <Field label="Plan" hint="Limits change now. From Free the period restarts with the new credits; to a bigger plan the difference arrives now; to a smaller one credits follow at renewal. Paid plans normally come from Stripe.">
          <select value={usage.plan.id} disabled={busy} onChange={(e) => act({ action: "plan", plan: e.target.value })} className={inputCls}>
            {PLAN_IDS.map((p) => <option key={p} value={p}>{PLANS[p].name} ({PLANS[p].credits} credits / month)</option>)}
          </select>
        </Field>
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-sm text-zinc-700">{usage.suspended ? "Suspended: can sign in, can't render or write scripts." : "Active."}</p>
          <Button variant={usage.suspended ? "secondary" : "danger"} disabled={busy}
            onClick={() => (usage.suspended || confirm("Suspend this user? They keep their data but can't render.")) && act({ action: "suspend", suspended: !usage.suspended })}>
            {usage.suspended ? "Unsuspend" : "Suspend"}
          </Button>
        </div>
      </Card>
      {error && <div className="md:col-span-2"><ErrorNote>{error}</ErrorNote></div>}
    </div>
  );
}
