import { createHash, timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { Db } from "../../../shared/db/types.ts";
import { buyTicket, findTicket } from "../../compras/index.ts";
import { partnerCatalog } from "../domain/catalog.ts";
import { parsePurchaseBody } from "../domain/purchase-body.ts";

const REFUSAL = {
  invalid_card: [422, "invalid_request"],
  event_not_available: [404, "event_not_available"],
  sold_out: [409, "sold_out"],
} as const;

const digest = (value: string) => createHash("sha256").update(value).digest();
// O Postgres não aceita o nulo em texto: trocado, o id só não casa com nada.
const safeId = (id: string) => id.replaceAll("\0", "\uFFFD");

/** Contrato fixo da API de parceiros. A chave é a única autenticação. */
export function partnerRoutes(
  sql: Db,
  apiKey: string,
  gatewayDelayScale: number
) {
  const routes = new Hono();
  const expected = digest(apiKey);

  routes.use(async (c, next) => {
    const key = c.req.header("x-api-key");
    // Resumos de mesmo tamanho: a comparação não revela nem o tamanho da chave.
    if (!(key && timingSafeEqual(digest(key), expected))) {
      return c.json({ error: "unauthorized" }, 401);
    }
    await next();
  });

  // Depois da chave: sem ela o corpo nem é olhado; grande demais é corpo inválido.
  routes.use(
    bodyLimit({
      maxSize: 16 * 1024,
      onError: (c) => c.json({ error: "invalid_request" }, 422),
    })
  );

  routes.get("/events", async (c) => c.json(await partnerCatalog(sql)));

  routes.post("/events/:eventId/purchases", async (c) => {
    const body = parsePurchaseBody(await c.req.text());
    if (!body) {
      return c.json({ error: "invalid_request" }, 422);
    }
    const result = await buyTicket(
      sql,
      {
        ...body,
        eventId: safeId(c.req.param("eventId")),
        userId: null,
        channel: "partner",
      },
      gatewayDelayScale
    );
    if (!result.ok) {
      const [status, error] = REFUSAL[result.reason];
      return c.json({ error }, status);
    }
    const { ticketId, code } = result;
    return c.json({ ticketId, code, status: "pending" }, 202);
  });

  routes.get("/tickets/:ticketId", async (c) => {
    const ticket = await findTicket(sql, safeId(c.req.param("ticketId")));
    if (!ticket) {
      return c.json({ error: "ticket_not_found" }, 404);
    }
    const { id, code, eventId, status, checkedIn } = ticket;
    return c.json({ ticketId: id, code, eventId, status, checkedIn });
  });

  return routes;
}
