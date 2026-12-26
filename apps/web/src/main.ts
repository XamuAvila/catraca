import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { readConfig } from "./config.ts";
import { seedUsers } from "./features/contas/index.ts";
import { createDb } from "./shared/db/client.ts";
import { migrate } from "./shared/db/migrate.ts";

const config = readConfig(process.env);
const sql = createDb(config.databaseUrl);
await migrate(sql);
await seedUsers(sql);

serve({ fetch: createApp({ sql }).fetch, port: config.port });
