import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import {
  checkinPanel,
  checkinRoutes,
} from "./features/checkin-painel/index.ts";
import {
  occupiedSeats,
  purchaseRoutes,
  purchaseSlot,
} from "./features/compras/index.ts";
import type { AppEnv } from "./features/contas/index.ts";
import { accountRoutes, sessionMiddleware } from "./features/contas/index.ts";
import { eventRoutes, storefrontRenderer } from "./features/eventos/index.ts";
import type { Db } from "./shared/db/types.ts";

export interface AppOptions {
  gatewayDelayScale?: number;
  sql: Db;
}

export function createApp({ sql, gatewayDelayScale = 1 }: AppOptions) {
  const app = new Hono();
  app.use(secureHeaders(), bodyLimit({ maxSize: 16 * 1024 }));
  app.get("/saude", (c) => c.text("ok"));

  const web = new Hono<AppEnv>();
  web.use(csrf(), sessionMiddleware(sql));
  web.route("/", accountRoutes(sql));

  const slot = purchaseSlot(sql);
  web.route(
    "/",
    eventRoutes(sql, {
      occupiedSeats,
      purchaseSlot: slot,
      panels: [checkinPanel(sql)],
    })
  );
  web.route(
    "/",
    purchaseRoutes(sql, gatewayDelayScale, storefrontRenderer(sql, slot))
  );

  web.route("/", checkinRoutes(sql));

  app.route("/", web);
  return app;
}
