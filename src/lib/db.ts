import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { pgClientConfig } from "./pg-config.mjs";
import { seedIfNeeded } from "./seed";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const dataDir = process.env.PGLITE_DATA_DIR?.trim() || path.join(process.cwd(), ".data", "pglite");

let pool: pg.Pool | undefined;

const globalForDb = globalThis as unknown as {
  pglite?: Promise<PGlite>;
  ready?: Promise<void>;
};

export async function sql<T extends Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ready();
  return query<T>(text, params);
}

/** Query without waiting for seed. Used only while the database is booting. */
export async function query<T extends Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({ ...pgClientConfig(databaseUrl), max: 5 });
    return (await pool.query(text, params)).rows as T[];
  }
  const db = await localDb();
  return (await db.query<T>(text, params)).rows;
}

async function ready(): Promise<void> {
  globalForDb.ready ??= boot().catch((error: unknown) => {
    globalForDb.ready = undefined;
    throw error;
  });
  await globalForDb.ready;
}

async function boot(): Promise<void> {
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({ ...pgClientConfig(databaseUrl), max: 5 });
    await pool.query(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    const files = await migrationFiles();
    const done = new Set((await pool.query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name));
    for (const file of files) {
      if (done.has(file)) continue;
      const client = await pool.connect();
      try {
        await client.query("begin");
        await client.query(await readFile(path.join("migrations", file), "utf8"));
        await client.query("insert into schema_migrations (name) values ($1)", [file]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
    }
  } else {
    await localDb();
  }
  await seedIfNeeded();
}

async function localDb(): Promise<PGlite> {
  globalForDb.pglite ??= startLocal().catch((error: unknown) => {
    globalForDb.pglite = undefined;
    throw error;
  });
  return globalForDb.pglite;
}

async function startLocal(): Promise<PGlite> {
  await mkdir(dataDir, { recursive: true });
  const db = new PGlite(dataDir);
  await db.waitReady;
  await db.exec(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const files = await migrationFiles();
  const done = new Set((await db.query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name));
  for (const file of files) {
    if (done.has(file)) continue;
    const sqlText = await readFile(path.join("migrations", file), "utf8");
    await db.transaction(async (tx) => {
      await tx.exec(sqlText);
      await tx.query("insert into schema_migrations (name) values ($1)", [file]);
    });
  }
  return db;
}

async function migrationFiles(): Promise<string[]> {
  return (await readdir("migrations").catch(() => [] as string[]))
    .filter((file) => file.endsWith(".sql"))
    .sort();
}

export type TxQuery = <T extends Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

/** Run fn inside one database transaction. Throwing rolls everything back. */
export async function withTransaction<R>(fn: (tx: TxQuery) => Promise<R>): Promise<R> {
  await ready();
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({ ...pgClientConfig(databaseUrl), max: 5 });
    const client = await pool.connect();
    try {
      await client.query("begin");
      const result = await fn(async <T extends Record<string, unknown>>(text: string, params: unknown[] = []) => (await client.query(text, params)).rows as T[]);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }
  const db = await localDb();
  return db.transaction(async (t) =>
    fn(async <T extends Record<string, unknown>>(text: string, params: unknown[] = []) => (await t.query<T>(text, params)).rows),
  );
}

export function isHostedDatabase(): boolean {
  return databaseUrl !== "";
}
