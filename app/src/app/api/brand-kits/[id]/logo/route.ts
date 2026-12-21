import { NextResponse } from "next/server";
import { LOGO_MAX_BYTES } from "@/lib/brand-kit";
import { setLogo } from "@/lib/brand-kits";
import { handle, HttpError, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/limit";
import { storage } from "@/lib/storage";

/** Upload a kit's logo as multipart form field "logo". */
export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  await rateLimit(user.id, "logo", 20, 3600);
  if (Number(req.headers.get("content-length") ?? 0) > LOGO_MAX_BYTES + 10_000) throw new HttpError(413, "The logo must be under 2 MB.");
  const file = (await req.formData()).get("logo");
  if (!(file instanceof File)) throw new HttpError(400, "Choose a logo file.");
  const key = await setLogo(user.id, (await params).id, Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ logoUrl: await storage.url(key) });
});
