import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"

const globalForPool = globalThis as unknown as { __crmPool?: Pool }

function createPool() {
  const created = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    // Neon closes idle connections on its side, so drop ours first instead of reusing a dead one.
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    keepAlive: true,
  })
  // Without a listener an error on an idle client crashes the serverless function and the next request fails.
  created.on("error", (error) => {
    console.error("Database pool error:", error.message)
  })
  return created
}

export const pool = globalForPool.__crmPool ?? createPool()
globalForPool.__crmPool = pool
export const db = drizzle(pool, { schema })
