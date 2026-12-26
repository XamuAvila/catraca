import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { readConfig } from "./config.ts";
import { createDb } from "./shared/db/client.ts";
import { migrate } from "./shared/db/migrate.ts";

const config = readConfig(process.env);
const sql = createDb(config.databaseUrl);
await migrate(sql);

serve({ fetch: createApp().fetch, port: config.port });
