import { handle, HttpError, requireUser } from "@/lib/http";
import { serveFile } from "@/lib/serve-file";
import { isSafeKey } from "@/lib/storage";

/** Serves stored files to their owner. TTS cache files are shared. */
export const GET = handle(async (req: Request, { params }: { params: Promise<{ key: string[] }> }) => {
  const user = await requireUser();
  const key = (await params).key.join("/");
  if (!isSafeKey(key)) throw new HttpError(404, "Not found.");
  if (!key.startsWith(`u/${user.id}/`) && !key.startsWith("cache/")) throw new HttpError(404, "Not found.");
  return serveFile(req, key);
});
