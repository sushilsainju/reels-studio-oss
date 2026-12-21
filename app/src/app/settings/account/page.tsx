import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { AccountSettings } from "@/components/AccountSettings";
import { Header } from "@/components/Header";
import { usageFor } from "@/lib/credits";
import { db } from "@/lib/db";
import { account } from "@/lib/db/schema";
import { currentUser } from "@/lib/http";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ billing?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const [pw] = await db.select({ id: account.id }).from(account).where(and(eq(account.userId, user.id), eq(account.providerId, "credential"))).limit(1);
  return (
    <>
      <Header email={user.email} />
      <AccountSettings email={user.email} hasPassword={!!pw} usage={await usageFor(user.id)} billing={(await searchParams).billing} />
    </>
  );
}
