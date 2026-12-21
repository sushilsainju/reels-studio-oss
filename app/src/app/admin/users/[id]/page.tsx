import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminUserActions } from "@/components/AdminUserActions";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui";
import { userDetail } from "@/lib/admin";
import { usageFor } from "@/lib/credits";
import { currentUser, isAdmin } from "@/lib/http";

export const dynamic = "force-dynamic";

const when = (d: Date) => d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await currentUser();
  if (!isAdmin(me)) notFound();
  const detail = await userDetail((await params).id);
  if (!detail) notFound();
  const { user, ledger, renders } = detail;
  const usage = await usageFor(user.id);
  return (
    <>
      <Header email={me!.email} />
      <main className="mx-auto max-w-5xl space-y-6 p-6">
        <div>
          <Link href="/admin" className="text-sm text-zinc-500 hover:underline">← Users</Link>
          <h1 className="mt-1 text-2xl font-semibold">{user.email}</h1>
          <p className="text-sm text-zinc-600">{user.name} · joined {when(user.createdAt)} · email {user.emailVerified ? "verified" : "not verified"}</p>
        </div>
        <AdminUserActions userId={user.id} usage={usage} />
        <Card title="Credit ledger">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-zinc-500">
                <tr><th className="py-1 pr-3">When</th><th className="py-1 pr-3">Reason</th><th className="py-1 pr-3 text-right">Change</th><th className="py-1">Note / render</th></tr>
              </thead>
              <tbody>
                {ledger.map((l) => (
                  <tr key={l.id} className="border-t border-zinc-100">
                    <td className="py-1.5 pr-3 whitespace-nowrap text-zinc-600">{when(l.createdAt)}</td>
                    <td className="py-1.5 pr-3">{l.reason}</td>
                    <td className={`py-1.5 pr-3 text-right tabular-nums ${l.delta < 0 ? "text-red-700" : "text-emerald-700"}`}>{l.delta > 0 ? `+${l.delta}` : l.delta}</td>
                    <td className="py-1.5 text-zinc-600">{l.note ?? ""}{l.renderId && <span className="font-mono text-xs"> {l.renderId}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-zinc-500">Latest 100 entries.</p>
        </Card>
        <Card title="Recent renders">
          <ul className="space-y-1 text-sm">
            {renders.map((r) => (
              <li key={r.id} className="flex flex-wrap gap-x-3">
                <span className="font-mono text-xs text-zinc-500">{r.id}</span><span>{r.mode}</span><span>{r.status}</span>
                <span className="text-zinc-500">{when(r.createdAt)}</span>{r.error && <span className="text-red-700">{r.error.slice(0, 120)}</span>}
              </li>
            ))}
            {!renders.length && <li className="text-zinc-500">None.</li>}
          </ul>
        </Card>
      </main>
    </>
  );
}
