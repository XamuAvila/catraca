import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import type { AppEnv } from "./features/contas/index.ts";
import { accountRoutes, sessionMiddleware } from "./features/contas/index.ts";
import { eventRoutes } from "./features/eventos/index.ts";
import type { Db } from "./shared/db/types.ts";

export function createApp({ sql }: { sql: Db }) {
  const app = new Hono();
  app.use(secureHeaders(), bodyLimit({ maxSize: 16 * 1024 }));
  app.get("/saude", (c) => c.text("ok"));

  const web = new Hono<AppEnv>();
  web.use(csrf(), sessionMiddleware(sql));
  web.route("/", accountRoutes(sql));
  web.route(
    "/",
    eventRoutes(sql, {
      occupiedSeats: async () => 0,
      purchaseSlot: async () => "",
      panels: [],
    })
  );
  app.route("/", web);
  return app;
}
