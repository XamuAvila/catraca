import type { Db } from "../../../shared/db/types.ts";
import { seatsLeft, ticketStats } from "../../compras/index.ts";
import type { Event } from "../../eventos/index.ts";
import { findEvent } from "../../eventos/index.ts";

/** R12. Uma fotografia só do banco, evento incluído: os números não se desencontram no meio
 * de uma venda nem de um cancelamento. */
export function panelNumbers(sql: Db, event: Event) {
  return sql.begin("isolation level repeatable read read only", async (tx) => ({
    ...(await ticketStats(tx, event.id)),
    available: await seatsLeft(tx, (await findEvent(tx, event.id)) ?? event),
  }));
}
