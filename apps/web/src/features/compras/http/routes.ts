import { Hono } from "hono";
import type { Db } from "../../../shared/db/types.ts";
import { readForm } from "../../../shared/html/form.ts";
import type { Viewer } from "../../../shared/html/layout.ts";
import type { AppEnv } from "../../contas/index.ts";
import { requireRole, signedIn } from "../../contas/index.ts";
import type { Event, PurchaseSlot } from "../../eventos/index.ts";
import { myTickets } from "../domain/my-tickets.ts";
import { buyTicket } from "../domain/purchase.ts";
import { seatsLeft } from "../domain/seats.ts";
import { myTicketsPage, purchaseArea } from "./views.ts";

const REFUSAL = {
  invalid_card: [422, "Cartão inválido: informe os 16 dígitos."],
  event_not_available: [404, "Este evento não está à venda."],
  sold_out: [409, "Ingressos esgotados"],
} as const;

export const purchaseSlot =
  (sql: Db): PurchaseSlot =>
  async (event: Event, viewer: Viewer | null) =>
    purchaseArea(event.id, await seatsLeft(sql, event), viewer);

export function purchaseRoutes(
  sql: Db,
  gatewayDelayScale: number,
  storefront: (
    viewer: Viewer | null,
    error?: string
  ) => Promise<ReturnType<typeof purchaseArea>>
) {
  const routes = new Hono<AppEnv>();
  const participant = requireRole("participant");

  routes.post("/eventos/:id/comprar", participant, async (c) => {
    const user = signedIn(c);
    const { cartao } = await readForm(c, "cartao");
    const result = await buyTicket(
      sql,
      {
        eventId: c.req.param("id"),
        userId: user.id,
        buyerEmail: user.email,
        cardNumber: cartao.trim(),
        channel: "web",
      },
      gatewayDelayScale
    );
    if (!result.ok) {
      const [status, message] = REFUSAL[result.reason];
      return c.html(await storefront(user, message), status);
    }
    return c.redirect("/meus-ingressos", 303);
  });

  routes.get("/meus-ingressos", participant, async (c) => {
    const user = signedIn(c);
    return c.html(myTicketsPage(user, await myTickets(sql, user.id)));
  });

  return routes;
}
