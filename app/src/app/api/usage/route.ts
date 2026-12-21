import { NextResponse } from "next/server";
import { usageFor } from "@/lib/credits";
import { handle, requireUser } from "@/lib/http";

export const GET = handle(async () => {
  const user = await requireUser();
  return NextResponse.json(await usageFor(user.id), { headers: { "cache-control": "no-store" } });
});
