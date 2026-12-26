import type { Queryable } from "../../../shared/db/types.ts";
import type { Event } from "../../eventos/index.ts";
import { occupiedSeats } from "../data/tickets.ts";

/** R05: lotação menos ocupadas; zero em evento cancelado. */
export async function seatsLeft(sql: Queryable, event: Event): Promise<number> {
  return event.cancelledAt
    ? 0
    : Math.max(0, event.capacity - (await occupiedSeats(sql, event.id)));
}
