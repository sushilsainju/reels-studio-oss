import { desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Header } from "@/components/Header";
import { ExampleTopics } from "@/components/ExampleTopics";
import { NewProjectButton } from "@/components/NewProjectButton";
import { db } from "@/lib/db";
import { project, render } from "@/lib/db/schema";
import { currentUser } from "@/lib/http";
import { getLocale } from "@/lib/i18n/server";
import { dictFor } from "@/lib/i18n";
import { REMIX_COOKIE } from "@/lib/share";
import { storage } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if ((await cookies()).has(REMIX_COOKIE)) redirect("/api/share/remix-pending");
  const rows = await db.select({
    id: project.id, title: project.title, updatedAt: project.updatedAt, settings: project.settings,
    // Drizzle prints ${project.id} as a bare "id" inside a select, which the subquery would read as r.id: name the table.
    poster: sql<string | null>`(select poster_key from ${render} r where r.project_id = ${project}.${sql.identifier("id")} and r.status = 'done' order by r.created_at desc limit 1)`,
  }).from(project).where(eq(project.userId, user.id)).orderBy(desc(project.updatedAt)).limit(200);
  const locale = await getLocale();
  const t = dictFor(locale);
  const items = await Promise.all(rows.map(async (r) => ({ ...r, posterUrl: r.poster ? await storage.url(r.poster) : null })));

  return (
    <>
      <Header email={user.email} />
      <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-6">
          <div>
            <h1 className="text-3xl font-semibold sm:text-4xl">{t.projects.list.title}</h1>
          </div>
          <NewProjectButton />
        </div>
        {items.length === 0 ? (
          <ExampleTopics />
        ) : (
          <ul className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 lg:grid-cols-5">
            {items.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="group block rounded-[10px] focus-visible:outline-2 focus-visible:outline-offset-4">
                  <div className="relative aspect-[9/16] overflow-hidden rounded-[10px] border border-zinc-200 bg-zinc-100 shadow-paper transition duration-200 group-hover:-translate-y-0.5 group-hover:border-zinc-300 group-hover:shadow-[0_18px_36px_-20px_rgba(60,40,10,0.45)]">
                    {p.posterUrl ? <img src={p.posterUrl} alt="" className="h-full w-full object-cover" /> : (
                      <div className="flex h-full flex-col justify-between bg-[linear-gradient(160deg,var(--color-zinc-50),var(--color-zinc-200))] p-4">
                        <span aria-hidden className="h-8 w-8 rounded-full border border-zinc-300 bg-white/70 p-2 text-zinc-500"><svg viewBox="0 0 24 24" fill="currentColor" className="h-full w-full"><path d="M8 5.5v13l10.5-6.5z" /></svg></span>
                        <span className="text-sm text-zinc-600">{t.projects.list.notRendered}</span>
                      </div>
                    )}
                  </div>
                  <div className="px-0.5 pt-3">
                    <p className="dev truncate text-[15px] font-semibold text-zinc-900 group-hover:text-accent">{p.title}</p>
                    <p className="mt-0.5 truncate text-[13px] text-zinc-600">{p.settings.styleId.replace(/^lemo:/, `${t.projects.list.director} · `)} · {new Date(p.updatedAt).toLocaleDateString(locale === "ne" ? "ne-NP" : "en-GB")}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
