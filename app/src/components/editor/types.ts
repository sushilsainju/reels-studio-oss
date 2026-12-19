import type { RenderDto } from "@/lib/projects";
import type { ProjectSettings, Scene, Script, VoiceRef } from "@/lib/script";
import type { StyleInfo } from "@/lib/styles";
import type { VoiceInfo } from "@/lib/voices";

export type { ProjectSettings, RenderDto, Scene, Script, StyleInfo, VoiceInfo, VoiceRef };
export type VoiceProvider = { id: VoiceRef["provider"]; label: string; ok: boolean; reason?: string };
export type LlmProviderInfo = { id: "anthropic" | "openai" | "gemini" | "ollama"; label: string; configured: boolean };

/** A scene's voiced take is valid only for the same voice, speed and text. */
export type Voiced = { sig: string; duration: number; url: string };
export const voiceSig = (v: VoiceRef, text: string) => JSON.stringify([v.provider, v.id, Number(v.rate.toFixed(2)), text.trim()]);
