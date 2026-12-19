import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/limit";
import { GenerateSchema, generateScript } from "@/lib/llm";
import { ownedProject } from "@/lib/projects";

export const maxDuration = 180;

export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  await ownedProject((await params).id, user.id);
  rateLimit(user.id, "generate", 20, 3600);
  const input = GenerateSchema.parse(await req.json());
  const script = await generateScript(input);
  return NextResponse.json({ script });
});
