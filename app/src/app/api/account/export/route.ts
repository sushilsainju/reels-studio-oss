import { exportUserData } from "@/lib/account";
import { handle, requireUser } from "@/lib/http";

export const GET = handle(async () => {
  const u = await requireUser();
  const data = await exportUserData(u.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": 'attachment; filename="reels-studio-export.json"',
      "cache-control": "no-store",
    },
  });
});
