import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { track } from "@/lib/analytics";
import { usageFor } from "@/lib/credits";
import { db } from "@/lib/db";
import { render } from "@/lib/db/schema";
import { handle, HttpError, requireUser } from "@/lib/http";
import { ownedProject } from "@/lib/projects";
import { rateLimit } from "@/lib/limit";
import { planFor } from "@/lib/plans";
import { createPosts, listPosts, MAX_SCHEDULE_DAYS } from "@/lib/social/posts";
import { fmt } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";

const Body = z.object({
  renderId: z.string().min(1).max(40),
  accountIds: z.array(z.string().min(1).max(40)).min(1).max(20),
  title: z.string().trim().max(100).default(""),
  caption: z.string().max(2200).default(""), // Instagram's limit, the smallest of the three
  privacy: z.enum(["public", "unlisted", "private"]).default("public"),
  scheduledAt: z.iso.datetime({ offset: true }).optional(),
});

/** Posts a finished render to connected accounts now (Creator, Pro) or later (Pro). */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  await rateLimit(user.id, "post", 30, 3600);
  const body = Body.parse(await req.json());
  const features = planFor((await usageFor(user.id)).plan.id).features;
  if (!features.post) throw new HttpError(402, (await getT()).errors.postNeedsPaid);
  let scheduledAt: Date | undefined;
  if (body.scheduledAt) {
    scheduledAt = new Date(body.scheduledAt);
    const ahead = scheduledAt.getTime() - Date.now();
    if (ahead > 120_000 && !features.schedule) throw new HttpError(402, (await getT()).errors.scheduleNeedsPro);
    if (ahead > MAX_SCHEDULE_DAYS * 86_400_000) throw new HttpError(400, fmt((await getT()).errors.scheduleTooFar, { n: MAX_SCHEDULE_DAYS }));
    if (ahead < 0) scheduledAt = undefined;
  }
  const ids = await createPosts(user.id, { ...body, scheduledAt });
  track(user.id, "post_created", { accounts: ids.length, scheduled: !!scheduledAt });
  return NextResponse.json({ ids });
});

/** The posts of one project's renders, for the render panel. */
export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  const projectId = new URL(req.url).searchParams.get("project") ?? "";
  await ownedProject(projectId, user.id);
  const renders = await db.select({ id: render.id }).from(render).where(and(eq(render.projectId, projectId), eq(render.userId, user.id)));
  return NextResponse.json({ posts: await listPosts(user.id, renders.map((r) => r.id)) }, { headers: { "cache-control": "no-store" } });
});
