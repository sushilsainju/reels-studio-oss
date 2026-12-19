import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/http";
import { LLM_LABELS, LLM_PROVIDERS, providerConfigured } from "@/lib/llm";

export const GET = handle(async () => {
  await requireUser();
  return NextResponse.json({ providers: LLM_PROVIDERS.map((id) => ({ id, label: LLM_LABELS[id], configured: providerConfigured(id) })) });
});
