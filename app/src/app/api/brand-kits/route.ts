import { NextResponse } from "next/server";
import { KitInputSchema } from "@/lib/brand-kit";
import { createKit, listKits } from "@/lib/brand-kits";
import { usageFor } from "@/lib/credits";
import { handle, requireUser } from "@/lib/http";
import { planFor } from "@/lib/plans";
import { storage } from "@/lib/storage";

export const GET = handle(async () => {
  const user = await requireUser();
  const [kits, usage] = await Promise.all([listKits(user.id), usageFor(user.id)]);
  return NextResponse.json({
    kits: await Promise.all(kits.map(async (k) => ({ ...k, logoUrl: k.logoKey ? await storage.url(k.logoKey) : null }))),
    max: planFor(usage.plan.id).features.brandKits,
  }, { headers: { "cache-control": "no-store" } });
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const input = KitInputSchema.parse(await req.json());
  const max = planFor((await usageFor(user.id)).plan.id).features.brandKits;
  return NextResponse.json({ id: await createKit(user.id, input, max) });
});
