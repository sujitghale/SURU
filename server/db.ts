import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Validate DATABASE_URL format
const dbUrl = process.env.DATABASE_URL;
if (dbUrl.includes(":5432/") && !dbUrl.includes("pooler")) {
  console.warn(
    "⚠️  WARNING: You're using direct connection (port 5432). " +
    "This often causes timeouts. Use Connection Pooler (port 6543) instead.\n" +
    "Get it from: Supabase Dashboard > Settings > Database > Connection pooling > URI"
  );
}

// Create pool with better connection settings
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Increase timeout for initial connection
  connectionTimeoutMillis: 10000,
  // Retry connection on failure
  max: 10,
  idleTimeoutMillis: 30000,
});

// Test connection
pool.on("error", (err) => {
  console.error("❌ Database connection error:", err.message);
  if (err.message.includes("ETIMEDOUT") || err.message.includes("5432")) {
    console.error(
      "\n💡 SOLUTION: Use Connection Pooler string from Supabase Dashboard\n" +
      "   Settings > Database > Connection pooling > URI (port 6543)\n"
    );
  }
});

export const db = drizzle(pool, { schema });
