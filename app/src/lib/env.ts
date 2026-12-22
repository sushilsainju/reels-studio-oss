import path from "node:path";

const root = /* turbopackIgnore: true */ process.cwd();
const list = (v?: string) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const lemoHome = path.resolve(/* turbopackIgnore: true */ root, process.env.LEMO_OPUSCAR_HOME ?? "../lemo-opuscar");

export const env = {
  root,
  databaseUrl: process.env.DATABASE_URL ?? "postgres://localhost:5432/reels",
  appUrl: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  /** Proxies in front of the app that append to X-Forwarded-For (1 = one load balancer). 0: ignore the header. */
  proxyHops: Math.max(0, Number(process.env.TRUSTED_PROXY_HOPS ?? 1) || 0),
  /** Load balancer IPs or CIDR ranges, for Better Auth's sign-in rate limits. */
  trustedProxies: list(process.env.TRUSTED_PROXIES),
  adminEmails: list(process.env.ADMIN_EMAILS).map((e) => e.toLowerCase()),
  /** SIGNUP_ENABLED: 1 (default) anyone, 0 nobody, invite: only with an invite code (private beta). */
  signupMode: (process.env.SIGNUP_ENABLED === "0" ? "closed" : process.env.SIGNUP_ENABLED === "invite" ? "invite" : "open") as "open" | "closed" | "invite",
  /** SIGNUP_MONTHLY_CAP: with open sign-up, new accounts per calendar month (UTC) before newcomers need an invite (waitlist). 0 = no cap. */
  signupMonthlyCap: Math.max(0, Number(process.env.SIGNUP_MONTHLY_CAP ?? 500) || 0),
  /** Days of free Creator for someone who signs up with an invite. */
  betaDays: Number(process.env.BETA_DAYS ?? 28),

  storageDriver: (process.env.STORAGE_DRIVER ?? "local") as "local" | "s3",
  storageDir: path.resolve(/* turbopackIgnore: true */ root, process.env.STORAGE_DIR ?? "data/storage"),
  workDir: path.resolve(/* turbopackIgnore: true */ root, process.env.WORK_DIR ?? "data/work"),
  s3: {
    bucket: process.env.S3_BUCKET ?? "",
    region: process.env.S3_REGION ?? process.env.AWS_REGION ?? "us-east-1",
    endpoint: process.env.S3_ENDPOINT || undefined,
    prefix: process.env.S3_PREFIX ?? "",
  },

  mail: {
    // Unset: Resend when its key is set, otherwise print to the log.
    driver: (["log", "resend", "ses"].includes(process.env.MAIL_DRIVER ?? "")
      ? process.env.MAIL_DRIVER
      : process.env.RESEND_API_KEY ? "resend" : "log") as "log" | "resend" | "ses",
    resendKey: process.env.RESEND_API_KEY ?? "",
    from: process.env.MAIL_FROM || "Reels Studio <no-reply@localhost>",
    region: process.env.AWS_REGION || "us-east-1",
  },

  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY ?? "",
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
    /** Stripe Tax: turn on only once registered to collect tax somewhere (Dashboard → Tax → Registrations). */
    tax: process.env.STRIPE_TAX === "true",
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  },

  /** Posting to Facebook Pages and Instagram (one Meta app; the INSTAGRAM_* names are SupoClipper's and also work). */
  meta: {
    appId: process.env.META_APP_ID || process.env.INSTAGRAM_APP_ID || "",
    appSecret: process.env.META_APP_SECRET || process.env.INSTAGRAM_APP_SECRET || "",
    /** Facebook Login for Business configuration; without it the login asks for META_SCOPES (development mode). */
    configId: process.env.META_CONFIG_ID || process.env.INSTAGRAM_CONFIG_ID || "",
    graph: process.env.META_GRAPH_VERSION || "v23.0",
  },
  /** Posting to YouTube; the sign-in Google client works too if it allows our callback URL. */
  youtube: {
    clientId: process.env.YOUTUBE_OAUTH_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.YOUTUBE_OAUTH_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || "",
  },
  /** Encrypts social account tokens at rest. */
  socialKey: process.env.SOCIAL_ENCRYPTION_KEY || process.env.BETTER_AUTH_SECRET || "",

  templatesDir: path.join(/* turbopackIgnore: true */ root, "templates"),
  lemoHome,
  pythonBin: process.env.PYTHON_BIN ?? path.join(lemoHome, ".venv", "bin", "python"),
  ffmpeg: process.env.FFMPEG_BIN ?? "ffmpeg",
  ffprobe: process.env.FFPROBE_BIN ?? "ffprobe",
  chromePath: process.env.CHROME_PATH || undefined,

  /** Azure AI Speech: the licensed engine for the Microsoft neural voices. */
  azure: { key: process.env.AZURE_SPEECH_KEY ?? "", region: process.env.AZURE_SPEECH_REGION ?? "" },
  /** The free Edge read-aloud service is not licensed for commercial products: self-hosting only, and only when Azure isn't set. */
  allowEdge: process.env.ALLOW_EDGE_VOICES === "true",
  /** Estimated cost of a render server hour, for the cost report. */
  computeUsdPerHour: Number(process.env.COMPUTE_USD_PER_HOUR ?? 0.15),
  keys: {
    anthropic: process.env.ANTHROPIC_API_KEY ?? "",
    openai: process.env.OPENAI_API_KEY ?? "",
    gemini: process.env.GEMINI_API_KEY ?? "",
  },
  models: {
    anthropic: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5",
    openai: process.env.OPENAI_MODEL ?? "",
    gemini: process.env.GEMINI_MODEL ?? "",
    ollama: process.env.OLLAMA_MODEL ?? "",
    geminiTts: process.env.GEMINI_TTS_MODEL ?? "gemini-3.8-flash-tts",
    openaiTts: process.env.OPENAI_TTS_MODEL ?? "gpt-4o-mini-tts",
  },
  ollamaUrl: process.env.OLLAMA_BASE_URL ?? "",

  render: {
    concurrency: Number(process.env.RENDER_CONCURRENCY ?? 1),
    fps: Number(process.env.RENDER_FPS ?? 30),
    maxActivePerUser: Number(process.env.MAX_ACTIVE_RENDERS_PER_USER ?? 3),
  },

  director: {
    enabled: process.env.DIRECTOR_ENABLED === "1",
    claudeBin: process.env.CLAUDE_BIN ?? "claude",
    model: process.env.DIRECTOR_MODEL ?? "claude-opus-5-5",
    maxTurns: Number(process.env.DIRECTOR_MAX_TURNS ?? 400),
    timeoutMinutes: Number(process.env.DIRECTOR_TIMEOUT_MINUTES ?? 120),
    allowedEmails: list(process.env.DIRECTOR_ALLOWED_EMAILS),
    imageGeneration: process.env.DIRECTOR_IMAGE_GENERATION === "1",
    concurrency: Number(process.env.DIRECTOR_CONCURRENCY ?? 1),
  },
};

/** Called when the web server and the worker start: in production, refuse to run on defaults that are only safe locally. */
export function assertProductionConfig() {
  if (process.env.NODE_ENV !== "production") return;
  const missing = ["DATABASE_URL", "BETTER_AUTH_URL"].filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Missing required settings: ${missing.join(", ")}`);
  if ((process.env.BETTER_AUTH_SECRET ?? "").length < 32) throw new Error("BETTER_AUTH_SECRET must be set to at least 32 random characters (openssl rand -base64 32)");
}

export function directorAllowedFor(email: string | null | undefined) {
  if (!env.director.enabled) return false;
  if (env.director.allowedEmails.length === 0) return true;
  return !!email && env.director.allowedEmails.includes(email.toLowerCase());
}

export const billingEnabled = () => !!(env.stripe.secretKey && env.stripe.webhookSecret);
export const googleEnabled = () => !!(env.google.clientId && env.google.clientSecret);
export const metaEnabled = () => !!(env.meta.appId && env.meta.appSecret);
export const youtubeEnabled = () => !!(env.youtube.clientId && env.youtube.clientSecret);
