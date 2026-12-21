import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { waitlist } from "@/lib/db/schema";
import { clientIp, handle } from "@/lib/http";
import { rateLimit } from "@/lib/limit";

/** Public: joins the private beta waitlist. Says the same whether or not the email was already on it. */
export const POST = handle(async (req: Request) => {
  await rateLimit(`ip:${clientIp(req)}`, "waitlist", 5, 3600);
  const body = z.object({
    email: z.string().trim().toLowerCase().email().max(200),
    name: z.string().trim().min(1).max(100),
    about: z.string().trim().max(1000).optional(),
    website: z.string().max(0).optional(), // honeypot: people never see it
  }).parse(await req.json());
  await db.insert(waitlist).values({ email: body.email, name: body.name, about: body.about || null }).onConflictDoNothing();
  return NextResponse.json({ ok: true });
});
