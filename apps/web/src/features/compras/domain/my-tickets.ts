import type { Db } from "../../../shared/db/types.ts";
import { findEvent } from "../../eventos/index.ts";
import { listByUser } from "../data/tickets.ts";

export async function myTickets(sql: Db, userId: string) {
  const tickets = await listByUser(sql, userId);
  return Promise.all(
    tickets.map(async (ticket) => ({
      ...ticket,
      eventName: (await findEvent(sql, ticket.eventId))?.name ?? "",
    }))
  );
}
