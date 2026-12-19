// Loads .env.local (then .env) before anything reads process.env. Next.js does this itself for the web app.
import { existsSync } from "node:fs";

for (const f of [".env.local", ".env"]) if (existsSync(f)) process.loadEnvFile(f);
