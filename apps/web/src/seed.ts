import { readConfig } from "./config.ts";
import { seedUsers } from "./features/contas/index.ts";
import { createDb } from "./shared/db/client.ts";
import { migrate } from "./shared/db/migrate.ts";

const sql = createDb(readConfig(process.env).databaseUrl);
await migrate(sql);
await seedUsers(sql);
await sql.end();
console.log("seed aplicada");
