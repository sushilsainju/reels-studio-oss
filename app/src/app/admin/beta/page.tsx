import Link from "next/link";
import { notFound } from "next/navigation";
import { BetaActions } from "@/components/BetaActionsServer";
import { Header } from "@/components/Header";
import { betaReview, listFeedback, listInvites, listWaitlist } from "@/lib/admin";
import { signupsThisMonth } from "@/lib/invites";
import { env } from "@/lib/env";
import { currentUser, isAdmin } from "@/lib/http";

export const dynamic = "force-dynamic";

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
const day = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function BetaPage() {
  const me = await currentUser();
  if (!isAdmin(me)) notFound();
  const [week, all, waitlist, invites, feedback] = await Promise.all([betaReview(7), betaReview(3650), listWaitlist(), listInvites(), listFeedback()]);
  const stats = (r: typeof week) => [
    ["Sign-ups", String(r.signups)],
    ["Activation (reel within 24 h)", `${pct(r.activated, r.signups)}`, `${r.activated} of ${r.signups}`],
    ["Renders per active user", r.activeUsers ? (r.renders / r.activeUsers).toFixed(1) : "–", `${r.activeUsers} active`],
    ["Failure rate", pct(r.failed, r.done + r.failed), `${r.failed} of ${r.done + r.failed}`],
    ["Cost per template reel", r.templateReelUsd === null ? "–" : `$${r.templateReelUsd.toFixed(4)}`],
    ["Feedback", String(r.feedback)],
  ];
  return (
    <>
      <Header email={me!.email} />
      <main className="mx-auto max-w-5xl space-y-10 p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-semibold">Admin · Beta</h1>
          <p className="text-sm text-zinc-600">
            Sign-up: <strong>{env.signupMode}</strong>{env.signupMode === "open" && env.signupMonthlyCap > 0 && <> · {await signupsThisMonth()} of {env.signupMonthlyCap} this month, then invite-only</>} · {all.betaUsers} on the beta now · {env.betaDays} days each · <Link className="underline" href="/admin">Users and costs</Link>
          </p>
        </div>

        <section aria-labelledby="review">
          <h2 id="review" className="mb-3 text-lg font-semibold">Weekly review</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {[["Last 7 days", week], ["Since the start", all]].map(([title, r]) => (
              <div key={title as string} className="rounded-xl border border-zinc-200 bg-white p-4">
                <h3 className="mb-2 font-mono text-xs uppercase tracking-widest text-zinc-500">{title as string}</h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                  {stats(r as typeof week).map(([k, v, sub]) => (
                    <div key={k}><dt className="text-xs text-zinc-500">{k}</dt><dd className="text-xl font-semibold tabular-nums">{v}{sub && <span className="ml-1.5 text-xs font-normal text-zinc-500">{sub}</span>}</dd></div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>

        <BetaActions waitlist={waitlist} invites={invites} />

        <section aria-labelledby="feedback">
          <h2 id="feedback" className="mb-3 text-lg font-semibold">Feedback</h2>
          <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
            {feedback.map((f) => (
              <li key={f.id} className="p-4">
                <p className="text-xs text-zinc-500">{f.email ?? "deleted account"} · {day(f.createdAt)}{f.page && <> · <span className="font-mono">{f.page}</span></>}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{f.message}</p>
              </li>
            ))}
            {!feedback.length && <li className="p-6 text-center text-sm text-zinc-500">No feedback yet.</li>}
          </ul>
        </section>
      </main>
    </>
  );
}
