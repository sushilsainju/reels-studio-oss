/** PostHog is off unless a project key is set at build time (NEXT_PUBLIC_*), so self-hosted installs send nothing by default. */
export const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() || "";
export const POSTHOG_HOST = (process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://eu.i.posthog.com").replace(/\/$/, "");
export const posthogEnabled = POSTHOG_KEY !== "";
/** Cloud serves its web UI from eu.posthog.com for the eu.i.posthog.com ingest host. */
export const posthogUiHost = POSTHOG_HOST.replace(/^https:\/\/(us|eu)\.i\.posthog\.com$/, "https://$1.posthog.com");
