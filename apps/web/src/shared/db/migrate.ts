import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Db } from "./client.ts";

const dir = join(import.meta.dirname, "migrations");

export async function migrate(sql: Db): Promise<void> {
  const files = (await readdir(dir))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(7421)`;
    await tx`create table if not exists schema_migrations (name text primary key)`;
    const applied = await tx<
      { name: string }[]
    >`select name from schema_migrations`;
    const done = new Set(applied.map((row) => row.name));
    for (const name of files.filter((file) => !done.has(file))) {
      await tx.unsafe(await readFile(join(dir, name), "utf8"));
      await tx`insert into schema_migrations (name) values (${name})`;
    }
  });
}
