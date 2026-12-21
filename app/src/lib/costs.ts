import { eq } from "drizzle-orm";
import { db } from "./db";
import { jobCost, subscription, type CostKind } from "./db/schema";
import { env } from "./env";
import type { TtsEngine } from "./voices";

// Estimates for the cost report, not invoices. Update them from the providers' price pages.
/** USD per 1M characters synthesized (cache hits cost nothing). */
export const TTS_USD_PER_M_CHARS: Record<TtsEngine, number> = { azure: 15, openai: 15, gemini: 15, edge: 0, kokoro: 0 };
/** USD per 1M input and output tokens, matched on the model name. A model not listed counts as 0: its tokens are still recorded. */
const LLM_USD_PER_M: [RegExp, number, number][] = [
  [/haiku/i, 1, 5], [/sonnet/i, 3, 15], [/opus/i, 5, 25],
  [/gpt.*(mini|nano)/i, 0.15, 0.6], [/^(gpt|o\d)/i, 2.5, 10],
  [/flash/i, 0.3, 2.5], [/gemini.*pro/i, 1.25, 10],
];
export const STORAGE_USD_PER_GB_MONTH = 0.023;

export type Cost = {
  userId: string;
  kind: CostKind;
  renderId?: string;
  status?: string;
  ttsEngine?: TtsEngine;
  ttsChars?: number;
  llmProvider?: string;
  llmModel?: string;
  llmInputTokens?: number;
  llmOutputTokens?: number;
  renderSeconds?: number;
  storageBytes?: number;
};

export function estimateUsd(c: Cost): number {
  const tts = c.ttsEngine ? ((c.ttsChars ?? 0) / 1e6) * TTS_USD_PER_M_CHARS[c.ttsEngine] : 0;
  const price = c.llmProvider === "ollama" ? undefined : LLM_USD_PER_M.find(([re]) => re.test(c.llmModel ?? ""));
  const llm = price ? ((c.llmInputTokens ?? 0) * price[1] + (c.llmOutputTokens ?? 0) * price[2]) / 1e6 : 0;
  const compute = ((c.renderSeconds ?? 0) / 3600) * env.computeUsdPerHour;
  const storage = ((c.storageBytes ?? 0) / 1e9) * STORAGE_USD_PER_GB_MONTH; // one month kept
  return tts + llm + compute + storage;
}

/** Records one job's cost. Never throws: a missed row must not fail a render or a request. */
export async function recordCost(c: Cost): Promise<void> {
  try {
    const [sub] = await db.select({ plan: subscription.plan }).from(subscription).where(eq(subscription.userId, c.userId));
    await db.insert(jobCost).values({
      userId: c.userId, renderId: c.renderId, kind: c.kind, plan: sub?.plan ?? "free", status: c.status,
      ttsEngine: c.ttsEngine, ttsChars: c.ttsChars ?? 0,
      llmModel: c.llmModel ? `${c.llmProvider}/${c.llmModel}` : null, llmInputTokens: c.llmInputTokens ?? 0, llmOutputTokens: c.llmOutputTokens ?? 0,
      renderSeconds: c.renderSeconds ?? 0, storageBytes: Math.round(c.storageBytes ?? 0), usd: estimateUsd(c),
    });
  } catch (e) {
    console.error("[costs] could not record a job cost:", e instanceof Error ? e.message : e);
  }
}
