import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/http";
import { PROVIDER_LABELS, providerAvailable, VOICES } from "@/lib/voices";
import { VOICE_PROVIDERS } from "@/lib/script";

export const GET = handle(async () => {
  await requireUser();
  const providers = VOICE_PROVIDERS.map((id) => ({ id, label: PROVIDER_LABELS[id], ...providerAvailable(id) }));
  return NextResponse.json({ providers, voices: VOICES });
});
