import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { inputCls } from "@/components/ui";
import { CostReport } from "@/components/CostReport";
import { costReport, listUsers } from "@/lib/admin";
import { currentUser, isAdmin } from "@/lib/http";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await currentUser();
  if (!isAdmin(me)) notFound();
  const q = ((await searchParams).q ?? "").trim().slice(0, 200);
  const [users, costs] = await Promise.all([listUsers(q), costReport()]);
  return (
    <>
      <Header email={me!.email} />
      <main className="mx-auto max-w-5xl p-6">
        <CostReport rows={costs} />
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">Admin · Users <Link href="/admin/beta" className="ml-3 text-sm font-normal text-accent underline">Beta</Link></h1>
          <form className="flex gap-2">
            <input name="q" defaultValue={q} placeholder="Email or name" className={`${inputCls} w-64`} aria-label="Search users" />
            <button className="rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white">Search</button>
          </form>
        </div>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
              <tr><th className="px-3 py-2">User</th><th className="px-3 py-2">Plan</th><th className="px-3 py-2 text-right">Credits</th><th className="px-3 py-2 text-right">Renders</th><th className="px-3 py-2">Joined</th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-zinc-100 hover:bg-zinc-50">
                  <td className="px-3 py-2">
                    <Link href={`/admin/users/${u.id}`} className="font-medium hover:underline">{u.email}</Link>
                    <div className="text-xs text-zinc-500">{u.name}</div>
                  </td>
                  <td className="px-3 py-2">{u.plan ?? "free"}{u.suspended && <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-700">suspended</span>}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{u.balance}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{u.renders}</td>
                  <td className="px-3 py-2 text-zinc-500">{new Date(u.createdAt).toLocaleDateString("en-GB")}</td>
                </tr>
              ))}
              {!users.length && <tr><td colSpan={5} className="px-3 py-6 text-center text-zinc-500">No users found.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-zinc-500">Newest 100{q ? " matches" : ""}.</p>
      </main>
    </>
  );
}
