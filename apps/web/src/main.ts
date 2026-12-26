import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { readConfig } from "./config.ts";
import { startSettlement } from "./features/compras/index.ts";
import { seedUsers } from "./features/contas/index.ts";
import { createDb } from "./shared/db/client.ts";
import { migrate } from "./shared/db/migrate.ts";

const config = readConfig(process.env);
const sql = createDb(config.databaseUrl);
await migrate(sql);
await seedUsers(sql);
startSettlement(sql);

const app = createApp({
  sql,
  gatewayDelayScale: config.gatewayDelayScale,
  partnerApiKey: config.partnerApiKey,
});
serve({ fetch: app.fetch, port: config.port });
