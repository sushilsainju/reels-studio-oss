import { CodeForm, InviteButton } from "./BetaActions";

type W = { id: number; email: string; name: string; about: string | null; createdAt: Date; invitedAt: Date | null; joined: boolean };
type I = { code: string; label: string | null; maxUses: number; uses: number; createdAt: Date };
const day = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Waitlist (with one-click invites) and invite codes. */
export function BetaActions({ waitlist, invites }: { waitlist: W[]; invites: I[] }) {
  return (
    <>
      <section aria-labelledby="waitlist">
        <h2 id="waitlist" className="mb-3 text-lg font-semibold">Waitlist <span className="text-sm font-normal text-zinc-500">({waitlist.filter((w) => !w.invitedAt).length} waiting)</span></h2>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
              <tr><th className="px-3 py-2">Person</th><th className="px-3 py-2">What they make</th><th className="px-3 py-2">Joined list</th><th className="px-3 py-2 text-right">Invite</th></tr>
            </thead>
            <tbody>
              {waitlist.map((w) => (
                <tr key={w.id} className="border-t border-zinc-100 align-top">
                  <td className="px-3 py-2"><div className="font-medium">{w.name}</div><div className="text-xs text-zinc-500">{w.email}</div></td>
                  <td className="max-w-xs px-3 py-2 text-zinc-700"><p className="line-clamp-3 break-words">{w.about ?? "–"}</p></td>
                  <td className="px-3 py-2 text-zinc-500">{day(w.createdAt)}</td>
                  <td className="px-3 py-2 text-right">
                    {w.joined ? <span className="text-xs text-emerald-700">signed up</span> : w.invitedAt ? <span className="text-xs text-zinc-500">invited {day(w.invitedAt)}</span> : <InviteButton id={w.id} />}
                  </td>
                </tr>
              ))}
              {!waitlist.length && <tr><td colSpan={4} className="px-3 py-6 text-center text-zinc-500">Nobody on the waitlist yet. The form is at /waitlist.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="codes">
        <h2 id="codes" className="mb-3 text-lg font-semibold">Invite codes</h2>
        <CodeForm />
        <div className="mt-3 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
              <tr><th className="px-3 py-2">Code</th><th className="px-3 py-2">For</th><th className="px-3 py-2 text-right">Used</th><th className="px-3 py-2">Made</th></tr>
            </thead>
            <tbody className="tabular-nums">
              {invites.map((i) => (
                <tr key={i.code} className="border-t border-zinc-100">
                  <td className="px-3 py-2 font-mono">{i.code}</td>
                  <td className="px-3 py-2">{i.label ?? "–"}</td>
                  <td className="px-3 py-2 text-right">{i.uses} / {i.maxUses}</td>
                  <td className="px-3 py-2 text-zinc-500">{day(i.createdAt)}</td>
                </tr>
              ))}
              {!invites.length && <tr><td colSpan={4} className="px-3 py-6 text-center text-zinc-500">No codes yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
