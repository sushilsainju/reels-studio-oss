/** The plans, as in the plans table of docs/saas-plan.md. Credits are per period (one month). */
export type PlanId = "free" | "creator" | "pro";

export type Plan = {
  id: PlanId;
  name: string;
  credits: number;
  maxSeconds: number;
  height: 720 | 1080; // the short side of the frame
  watermark: boolean;
  aiScripts: number;
  concurrentRenders: number;
  features: { post: boolean; schedule: boolean; brandKits: number; batch: boolean; directorFilmsIncluded: number };
};

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free", name: "Free", credits: 5, maxSeconds: 45, height: 720, watermark: true, aiScripts: 10, concurrentRenders: 1,
    features: { post: false, schedule: false, brandKits: 0, batch: false, directorFilmsIncluded: 0 },
  },
  creator: {
    id: "creator", name: "Creator", credits: 40, maxSeconds: 90, height: 1080, watermark: false, aiScripts: 100, concurrentRenders: 2,
    features: { post: true, schedule: false, brandKits: 1, batch: false, directorFilmsIncluded: 0 },
  },
  pro: {
    id: "pro", name: "Pro", credits: 150, maxSeconds: 90, height: 1080, watermark: false, aiScripts: 400, concurrentRenders: 3,
    features: { post: true, schedule: true, brandKits: 5, batch: true, directorFilmsIncluded: 3 },
  },
};

export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

export const planFor = (id: string | null | undefined): Plan => PLANS[(id ?? "free") as PlanId] ?? PLANS.free;

// shortcut: Director cost is a placeholder until real films are measured (spec); premium-voice +1 waits for step 5
export const RENDER_COST = { template: 1, director: 20 } as const;

/** Voices from paid APIs (OpenAI, Gemini): +1 credit a render, and Creator or Pro. */
export const PREMIUM_PROVIDERS: readonly string[] = ["openai", "gemini"];
export const PREMIUM_VOICE_COST = 1;
export const PREMIUM_NEEDS_PAID = "Premium voices (OpenAI, Gemini) need the Creator or Pro plan. Pick a Microsoft voice, or upgrade on the Pricing page.";
export const isPremium = (provider: string) => PREMIUM_PROVIDERS.includes(provider);
export const renderCost = (kind: keyof typeof RENDER_COST, voiceProvider: string) => RENDER_COST[kind] + (isPremium(voiceProvider) ? PREMIUM_VOICE_COST : 0);
