import type { CostRow } from "@/lib/admin";

const usd = (v: number) => (v < 0.01 ? `$${v.toFixed(4)}` : `$${v.toFixed(3)}`);
const KIND: Record<string, string> = { template: "Template reel", director: "Director film", script: "AI script", voice: "Voice sample / lines" };

/** The admin's cost table: what a job costs us on average, to set credit prices and the free allowance. */
export function CostReport({ rows }: { rows: CostRow[] }) {
  const tpl = rows.filter((r) => r.kind === "template");
  const tplJobs = tpl.reduce((n, r) => n + r.jobs, 0);
  const tplAvg = tplJobs ? tpl.reduce((s, r) => s + r.avgUsd * r.jobs, 0) / tplJobs : null;
  const total = rows.reduce((s, r) => s + r.totalUsd, 0);
  return (
    <section aria-labelledby="costs" className="mb-10">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="costs" className="text-lg font-semibold">Costs · last 30 days</h2>
        <p className="text-sm text-zinc-600">
          Average template reel: <strong className="tabular-nums">{tplAvg === null ? "no renders yet" : usd(tplAvg)}</strong>
          <span className="mx-2 text-zinc-300">|</span>Total: <strong className="tabular-nums">{usd(total)}</strong>
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-3 py-2">Job</th><th className="px-3 py-2">Plan</th><th className="px-3 py-2">Voice engine</th>
              <th className="px-3 py-2 text-right">Jobs</th><th className="px-3 py-2 text-right">Avg cost</th><th className="px-3 py-2 text-right">Total</th>
              <th className="px-3 py-2 text-right">Avg chars</th><th className="px-3 py-2 text-right">Avg tokens</th><th className="px-3 py-2 text-right">Avg seconds</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((r) => (
              <tr key={`${r.kind}/${r.plan}/${r.engine}`} className="border-t border-zinc-100">
                <td className="px-3 py-2">{KIND[r.kind] ?? r.kind}</td>
                <td className="px-3 py-2">{r.plan}</td>
                <td className="px-3 py-2">{r.engine ?? "—"}</td>
                <td className="px-3 py-2 text-right">{r.jobs}{r.failed > 0 && <span className="ml-1 text-xs text-red-700">({r.failed} failed)</span>}</td>
                <td className="px-3 py-2 text-right font-medium">{usd(r.avgUsd)}</td>
                <td className="px-3 py-2 text-right">{usd(r.totalUsd)}</td>
                <td className="px-3 py-2 text-right">{Math.round(r.avgChars)}</td>
                <td className="px-3 py-2 text-right">{Math.round(r.avgTokens)}</td>
                <td className="px-3 py-2 text-right">{r.avgSeconds.toFixed(1)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={9} className="px-3 py-6 text-center text-zinc-500">No jobs recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-zinc-500">Estimates from the price table in src/lib/costs.ts and COMPUTE_USD_PER_HOUR; cached voice lines cost nothing. Director mode&apos;s Claude usage isn&apos;t included.</p>
    </section>
  );
}
