import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import { cancelPanel, cancelRoutes } from "./features/cancelamento/index.ts";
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
import { partnerRoutes } from "./features/parceiros/index.ts";
import type { Db } from "./shared/db/types.ts";

export interface AppOptions {
  gatewayDelayScale?: number;
  /** Sem chave, a API de parceiros recusa tudo. */
  partnerApiKey?: string;
  sql: Db;
}

export function createApp({
  sql,
  gatewayDelayScale = 1,
  partnerApiKey = "",
}: AppOptions) {
  const app = new Hono();
  app.use(secureHeaders(), bodyLimit({ maxSize: 16 * 1024 }));
  app.get("/saude", (c) => c.text("ok"));
  // Antes do app web: a API autentica por chave, sem sessão nem CSRF.
  app.route(
    "/api/partner",
    partnerRoutes(sql, partnerApiKey, gatewayDelayScale)
  );

  const web = new Hono<AppEnv>();
  web.use(csrf(), sessionMiddleware(sql));
  // Byte nulo no endereço não existe em id nenhum (e derrubaria a consulta).
  web.use(async (c, next) =>
    c.req.path.includes("\0") ? c.notFound() : await next()
  );
  web.route("/", accountRoutes(sql));

  const slot = purchaseSlot(sql);
  web.route(
    "/",
    eventRoutes(sql, {
      occupiedSeats,
      purchaseSlot: slot,
      panels: [checkinPanel(sql), cancelPanel],
    })
  );
  web.route(
    "/",
    purchaseRoutes(sql, gatewayDelayScale, storefrontRenderer(sql, slot))
  );

  web.route("/", checkinRoutes(sql));
  web.route("/", cancelRoutes(sql));

  app.route("/", web);
  return app;
}
