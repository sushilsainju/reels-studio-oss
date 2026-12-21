import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/http";
import { listAccounts } from "@/lib/social/accounts";

export const GET = handle(async () => {
  const user = await requireUser();
  return NextResponse.json({ accounts: await listAccounts(user.id) }, { headers: { "cache-control": "no-store" } });
});
