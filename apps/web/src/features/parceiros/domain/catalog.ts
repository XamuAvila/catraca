import type { Db } from "../../../shared/db/types.ts";
import { toOffsetIso } from "../../../shared/format.ts";
import { seatsLeft } from "../../compras/index.ts";
import { eventsOnSale } from "../../eventos/index.ts";

/** R02/R05: os eventos à venda, no formato do contrato. Uma fotografia só do banco, para um
 * cancelamento em andamento não aparecer pela metade (evento listado com as vagas livres). */
export function partnerCatalog(sql: Db) {
  return sql.begin("isolation level repeatable read read only", async (tx) => {
    const events = await eventsOnSale(tx);
    return Promise.all(
      events.map(async (event) => ({
        id: event.id,
        name: event.name,
        startsAt: toOffsetIso(event.startsAt),
        priceCents: event.priceCents,
        availableSeats: await seatsLeft(tx, event),
      }))
    );
  });
}
