import type { NextConfig } from "next";

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
const host = (process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://eu.i.posthog.com").replace(/\/$/, "");
const assets = host.replace(/^https:\/\/(us|eu)\.i\./, "https://$1-assets.i.");

const config: NextConfig = {
  // Packages that run native tools or large SDKs stay out of the server bundle.
  serverExternalPackages: ["playwright-core", "pg"],
  // PostHog's API paths end in a slash (/e/); don't redirect them.
  skipTrailingSlashRedirect: !!key,
  async rewrites() {
    if (!key) return [];
    return [
      { source: "/ingest/static/:path*", destination: `${assets}/static/:path*` },
      { source: "/ingest/array/:path*", destination: `${assets}/array/:path*` },
      { source: "/ingest/:path*", destination: `${host}/:path*` },
    ];
  },
};

export default config;
