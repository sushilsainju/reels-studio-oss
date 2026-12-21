import { NextResponse } from "next/server";
import { KitInputSchema } from "@/lib/brand-kit";
import { deleteKit, updateKit } from "@/lib/brand-kits";
import { handle, requireUser } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser();
  await updateKit(user.id, (await params).id, KitInputSchema.parse(await req.json()));
  return NextResponse.json({ ok: true });
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  await deleteKit(user.id, (await params).id);
  return NextResponse.json({ ok: true });
});
