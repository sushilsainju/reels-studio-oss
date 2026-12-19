import type { NextConfig } from "next";

const config: NextConfig = {
  // Packages that run native tools or large SDKs stay out of the server bundle.
  serverExternalPackages: ["playwright-core", "pg"],
};

export default config;
