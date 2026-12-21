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
      <main className="mx-auto max-w-[1400px] p-6">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-semibold">{t.projects.list.title}</h1>
          <NewProjectButton />
        </div>
        {items.length === 0 ? (
          <ExampleTopics />
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {items.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="group block overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm hover:border-accent">
                  <div className="aspect-[9/16] bg-zinc-100">
                    {p.posterUrl ? <img src={p.posterUrl} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center font-mono text-xs text-zinc-400">{t.projects.list.notRendered}</div>}
                  </div>
                  <div className="p-3">
                    <p className="dev truncate font-medium group-hover:text-accent">{p.title}</p>
                    <p className="text-xs text-zinc-500">{p.settings.styleId.replace(/^lemo:/, `${t.projects.list.director} · `)} · {new Date(p.updatedAt).toLocaleDateString(locale === "ne" ? "ne-NP" : "en-GB")}</p>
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
