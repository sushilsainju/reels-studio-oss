import { sql } from "drizzle-orm";
import { bigint, boolean, index, integer, jsonb, pgTable, primaryKey, real, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type { KitFontId, KitInput } from "../brand-kit";
import type { ProjectSettings, Script, Timeline, VoiceRef } from "../script";

// ---- accounts (Better Auth) ----
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

/** Better Auth's rate-limit counters, kept in Postgres so limits hold across restarts and web servers. */
export const authRateLimit = pgTable("auth_rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

// ---- reels ----
export const project = pgTable(
  "project",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    script: jsonb("script").$type<Script>().notNull(),
    settings: jsonb("settings").$type<ProjectSettings>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("project_user_idx").on(t.userId, t.updatedAt)],
);

export type RenderInput = {
  script: Script;
  settings: ProjectSettings;
  voice: VoiceRef;
  /** The plan's limits when the render was queued (absent on older rows: no limit). */
  limits?: { maxSeconds: number; height: number; watermark?: boolean };
  /** The brand kit as it was when the render was queued (src/lib/brand-kits.ts kitSnapshot). */
  kit?: { primary: string; secondary: string; font: string | null; logoKey: string | null; outro: KitInput["outro"] };
};

/** A render job. The table doubles as the job queue: the worker claims rows with FOR UPDATE SKIP LOCKED. */
export const render = pgTable(
  "render",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull().references(() => project.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    mode: text("mode").$type<"template" | "director">().notNull(),
    status: text("status").$type<"queued" | "running" | "done" | "failed" | "canceling" | "canceled">().notNull().default("queued"),
    stage: text("stage").notNull().default("Waiting in the queue"),
    progress: real("progress").notNull().default(0),
    input: jsonb("input").$type<RenderInput>().notNull(),
    timeline: jsonb("timeline").$type<Timeline>(),
    outputKey: text("output_key"),
    posterKey: text("poster_key"),
    srtKey: text("srt_key"),
    log: text("log").notNull().default(""),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }),
    /** Set while the owner shares the reel at /r/<id>; null = private. */
    sharedAt: timestamp("shared_at", { withTimezone: true }),
  },
  (t) => [index("render_queue_idx").on(t.status, t.mode, t.createdAt), index("render_project_idx").on(t.projectId, t.createdAt)],
);

// ---- plans and credits ----
/** One row per user, made on first use. Billing (step 4) fills the provider columns. */
export const subscription = pgTable("subscription", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  plan: text("plan").notNull().default("free"),
  status: text("status").notNull().default("active"),
  periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
  periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
  provider: text("provider"),
  providerCustomerId: text("provider_customer_id"),
  providerSubscriptionId: text("provider_subscription_id"),
  suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  priceSet: text("price_set"),
  billingCountry: text("billing_country"),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  /** Private beta: Creator for free until then (provider = 'beta'). */
  betaEndsAt: timestamp("beta_ends_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type LedgerReason = "grant" | "upgrade" | "spend" | "refund" | "expire" | "top-up" | "top-up-refund" | "admin";

/** Every credit movement. A user's balance is the sum of delta. */
export const creditLedger = pgTable(
  "credit_ledger",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    delta: integer("delta").notNull(),
    reason: text("reason").$type<LedgerReason>().notNull(),
    periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
    renderId: text("render_id"), // no FK: the row outlives a deleted project
    note: text("note"),
    actorId: text("actor_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("credit_ledger_user_idx").on(t.userId, t.createdAt),
    uniqueIndex("credit_ledger_grant_uq").on(t.userId, t.periodStart).where(sql`reason = 'grant'`),
    uniqueIndex("credit_ledger_spend_uq").on(t.renderId).where(sql`reason = 'spend'`),
    uniqueIndex("credit_ledger_refund_uq").on(t.renderId).where(sql`reason = 'refund'`),
  ],
);

/** Stripe events already handled (inserted in the same transaction as their effects). */
export const billingEvent = pgTable("billing_event", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Monthly allowances other than credits (AI scripts). */
/** Private beta invite codes: single-use (from the waitlist) or multi-use (for a group). */
export const invite = pgTable("invite", {
  code: text("code").primaryKey(),
  label: text("label"),
  maxUses: integer("max_uses").notNull().default(1),
  uses: integer("uses").notNull().default(0),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const waitlist = pgTable("waitlist", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  about: text("about"),
  inviteCode: text("invite_code"),
  invitedAt: timestamp("invited_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** In-app feedback from beta users; kept without the user if the account is deleted. */
export const feedback = pgTable("feedback", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  page: text("page"),
  message: text("message").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---- social posting ----
export type SocialProvider = "facebook" | "instagram" | "youtube";

/** A Facebook Page, Instagram business account or YouTube channel the user connected. Tokens are encrypted (src/lib/social/crypto.ts). */
export const socialAccount = pgTable("social_account", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  provider: text("provider").$type<SocialProvider>().notNull(),
  externalId: text("external_id").notNull(),
  name: text("name").notNull(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  status: text("status").$type<"ok" | "reauth">().notNull().default("ok"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("social_account_unique").on(t.userId, t.provider, t.externalId)]);

export type PostStatus = "scheduled" | "publishing" | "published" | "failed" | "canceled";

/** One reel going to one account. "Post now" is a post scheduled for now; the worker publishes due posts (src/worker/social.ts). */
export const socialPost = pgTable("social_post", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  renderId: text("render_id").notNull().references(() => render.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull().references(() => socialAccount.id, { onDelete: "cascade" }),
  title: text("title").notNull().default(""),
  caption: text("caption").notNull().default(""),
  privacy: text("privacy").$type<"public" | "unlisted" | "private">().notNull().default("public"),
  status: text("status").$type<PostStatus>().notNull().default("scheduled"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull().defaultNow(),
  attempts: integer("attempts").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  externalId: text("external_id"),
  url: text("url"),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("social_post_due_idx").on(t.status, t.scheduledAt), index("social_post_render_idx").on(t.renderId)]);

// ---- brand kits ----
/** A user's logo, colours, heading font and outro, applied to every template when a project picks it. Creator 1, Pro 5. */
export const brandKit = pgTable("brand_kit", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  primary: text("primary").notNull().default("#FF4D1A"),
  secondary: text("secondary").notNull().default("#141414"),
  font: text("font").$type<KitFontId>().notNull().default("template"),
  logoKey: text("logo_key"),
  outro: jsonb("outro").$type<KitInput["outro"]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("brand_kit_user_idx").on(t.userId)]);

export type CostKind = "template" | "director" | "script" | "voice";

/** What one job cost us (estimated USD from src/lib/costs.ts), for pricing credits. Kept, without the user, after account deletion. */
export const jobCost = pgTable(
  "job_cost",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    renderId: text("render_id"),
    kind: text("kind").$type<CostKind>().notNull(),
    plan: text("plan").notNull(),
    status: text("status"),
    ttsEngine: text("tts_engine"),
    ttsChars: integer("tts_chars").notNull().default(0),
    llmModel: text("llm_model"),
    llmInputTokens: integer("llm_input_tokens").notNull().default(0),
    llmOutputTokens: integer("llm_output_tokens").notNull().default(0),
    renderSeconds: real("render_seconds").notNull().default(0),
    storageBytes: integer("storage_bytes").notNull().default(0),
    usd: real("usd").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("job_cost_created_idx").on(t.createdAt)],
);

export const usageCounter = pgTable(
  "usage_counter",
  {
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.kind, t.periodStart] })],
);

/** Fixed-window rate limits, one row per user and action. */
export const rateLimit = pgTable("rate_limit", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  count: integer("count").notNull(),
});

export type ProjectRow = typeof project.$inferSelect;
export type RenderRow = typeof render.$inferSelect;
