import type { NextConfig } from "next";

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
const host = (process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://eu.i.posthog.com").replace(/\/$/, "");
const assets = host.replace(/^https:\/\/(us|eu)\.i\./, "https://$1-assets.i.");

const dev = process.env.NODE_ENV !== "production";
// No nonces (they would force every page to render per request), so inline scripts stay allowed;
// everything else is locked to our own origin (PostHog goes through the /ingest proxy).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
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
