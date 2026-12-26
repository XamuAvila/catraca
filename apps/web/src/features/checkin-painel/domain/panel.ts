import type { Db } from "../../../shared/db/types.ts";
import { seatsLeft, ticketStats } from "../../compras/index.ts";
import type { Event } from "../../eventos/index.ts";

/** R12. Uma fotografia só do banco: os números não se desencontram no meio de uma venda. */
export function panelNumbers(sql: Db, event: Event) {
  return sql.begin("isolation level repeatable read read only", async (tx) => ({
    ...(await ticketStats(tx, event.id)),
    available: await seatsLeft(tx, event),
  }));
}
