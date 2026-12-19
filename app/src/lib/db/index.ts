import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "../env";
import * as schema from "./schema";

const g = globalThis as unknown as { __reelsPool?: Pool };
export const pool = g.__reelsPool ?? new Pool({ connectionString: env.databaseUrl, max: 10 });
if (process.env.NODE_ENV !== "production") g.__reelsPool = pool;

export const db = drizzle(pool, { schema });
export { schema };
