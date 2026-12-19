import { notFound, redirect } from "next/navigation";
import { Editor } from "@/components/editor/Editor";
import { directorAllowedFor } from "@/lib/env";
import { currentUser } from "@/lib/http";
import { LLM_LABELS, LLM_PROVIDERS, providerConfigured } from "@/lib/llm";
import { ownedProject } from "@/lib/projects";
import { VOICE_PROVIDERS } from "@/lib/script";
import { allStyles } from "@/lib/styles";
import { PROVIDER_LABELS, providerAvailable, VOICES } from "@/lib/voices";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const p = await ownedProject((await params).id, user.id).catch(() => null);
  if (!p) notFound();
  const directorAllowed = directorAllowedFor(user.email);
  return (
    <Editor
      email={user.email}
      project={{ id: p.id, script: p.script, settings: p.settings }}
      styles={allStyles(directorAllowed)}
      voices={VOICES}
      voiceProviders={VOICE_PROVIDERS.map((id) => ({ id, label: PROVIDER_LABELS[id], ...providerAvailable(id) }))}
      llmProviders={LLM_PROVIDERS.map((id) => ({ id, label: LLM_LABELS[id], configured: providerConfigured(id) }))}
    />
  );
}
