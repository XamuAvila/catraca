import type { Db } from "../../../shared/db/types.ts";
import { toOffsetIso } from "../../../shared/format.ts";
import { seatsLeft } from "../../compras/index.ts";
import { eventsOnSale } from "../../eventos/index.ts";

/** R02/R05: os eventos à venda, no formato do contrato. */
export async function partnerCatalog(sql: Db) {
  const events = await eventsOnSale(sql);
  return Promise.all(
    events.map(async (event) => ({
      id: event.id,
      name: event.name,
      startsAt: toOffsetIso(event.startsAt),
      priceCents: event.priceCents,
      availableSeats: await seatsLeft(sql, event),
    }))
  );
}
