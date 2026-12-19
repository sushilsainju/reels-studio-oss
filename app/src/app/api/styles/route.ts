import { NextResponse } from "next/server";
import { directorAllowedFor } from "@/lib/env";
import { handle, requireUser } from "@/lib/http";
import { allStyles } from "@/lib/styles";

export const GET = handle(async () => {
  const user = await requireUser();
  return NextResponse.json({ styles: allStyles(directorAllowedFor(user.email)) });
});
