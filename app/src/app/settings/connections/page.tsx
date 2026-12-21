import { redirect } from "next/navigation";
import { ConnectionsSettings } from "@/components/ConnectionsSettings";
import { Header } from "@/components/Header";
import { usageFor } from "@/lib/credits";
import { metaEnabled, youtubeEnabled } from "@/lib/env";
import { currentUser } from "@/lib/http";
import { planFor } from "@/lib/plans";
import { listAccounts } from "@/lib/social/accounts";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ connected?: string; error?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const [accounts, usage, q] = await Promise.all([listAccounts(user.id), usageFor(user.id), searchParams]);
  return (
    <>
      <Header email={user.email} />
      <ConnectionsSettings
        accounts={accounts.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() }))}
        canPost={planFor(usage.plan.id).features.post}
        meta={metaEnabled()} youtube={youtubeEnabled()}
        connected={q.connected} error={q.error?.slice(0, 300)}
      />
    </>
  );
}
