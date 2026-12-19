import { NextResponse } from "next/server";
import { z } from "zod";
import { handle, requireUser } from "@/lib/http";
import { LLM_PROVIDERS, listModels } from "@/lib/llm";

const cache = new Map<string, { at: number; value: Awaited<ReturnType<typeof listModels>> }>();

export const GET = handle(async (req: Request) => {
  await requireUser();
  const provider = z.enum(LLM_PROVIDERS).parse(new URL(req.url).searchParams.get("provider"));
  const hit = cache.get(provider);
  if (hit && Date.now() - hit.at < 10 * 60_000) return NextResponse.json(hit.value);
  const value = await listModels(provider);
  cache.set(provider, { at: Date.now(), value });
  return NextResponse.json(value);
});
