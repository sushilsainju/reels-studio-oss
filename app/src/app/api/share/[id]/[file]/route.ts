import { handle, HttpError } from "@/lib/http";
import { serveFile } from "@/lib/serve-file";
import { sharedRender } from "@/lib/share";
import { isSafeKey } from "@/lib/storage";

/** Public: the video or poster of a shared reel, only while its owner shares it. */
export const GET = handle(async (req: Request, { params }: { params: Promise<{ id: string; file: string }> }) => {
  const { id, file } = await params;
  const r = await sharedRender(id);
  const key = file === "video" ? r?.outputKey : file === "poster" ? r?.posterKey : null;
  if (!key || !isSafeKey(key)) throw new HttpError(404, "Not found.");
  return serveFile(req, key, "public, max-age=300");
});
