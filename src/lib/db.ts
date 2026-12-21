import "server-only";
import postgres from "postgres";
import { connection } from "next/server";

/**
 * Read-only access to the tracker's Supabase Postgres.
 * DATABASE_URL must use the read-only role `wj_dashboard` (see supabase/dashboard_setup.sql)
 * through Supabase's transaction pooler (port 6543), so prepared statements are off.
 */
declare global {
  var __wjSql: postgres.Sql | undefined;
}

function client(): postgres.Sql {
  if (!globalThis.__wjSql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    globalThis.__wjSql = postgres(url, {
      prepare: false,
      max: Number(process.env.DB_POOL_MAX ?? 3),
      idle_timeout: 20,
      connect_timeout: 15,
      ssl: /localhost|127\.0\.0\.1/.test(url) ? false : "require",
      connection: { application_name: "wj-dashboard" },
    });
  }
  return globalThis.__wjSql;
}

/** Every page reads live data: mark the render dynamic before touching the database. */
export async function db(): Promise<postgres.Sql> {
  await connection();
  return client();
}
