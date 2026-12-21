import { NextResponse } from "next/server";
import { track } from "@/lib/analytics";
import { recordCost } from "@/lib/costs";
import { releaseAllowance, useAllowance } from "@/lib/credits";
import { handle, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/limit";
import { GenerateSchema, generateScript } from "@/lib/llm";
import { ownedProject } from "@/lib/projects";

export const maxDuration = 180;

export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  await ownedProject((await params).id, user.id);
  await rateLimit(user.id, "generate", 20, 3600);
  const input = GenerateSchema.parse(await req.json());
  const period = await useAllowance(user.id, "ai-script", (p) => p.aiScripts);
  try {
    const { script, usage } = await generateScript(input);
    await recordCost({ userId: user.id, kind: "script", llmProvider: usage.provider, llmModel: usage.model, llmInputTokens: usage.inputTokens, llmOutputTokens: usage.outputTokens });
    track(user.id, "script_generated", { provider: usage.provider, model: usage.model, language: input.language });
    return NextResponse.json({ script });
  } catch (e) {
    await releaseAllowance(user.id, "ai-script", period);
    throw e;
  }
});
