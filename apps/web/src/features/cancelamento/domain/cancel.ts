import type { Db } from "../../../shared/db/types.ts";
import { voidEventTickets } from "../../compras/index.ts";
import { findOwnedEvent, markCancelled } from "../../eventos/index.ts";

export type Cancellation =
  | { ok: true }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "rejected"; message: string };

const rejected = (message: string): Cancellation => ({
  ok: false,
  reason: "rejected",
  message,
});

/**
 * R11: a trava na linha do evento segura compra, edição e publicação até o evento e os
 * ingressos mudarem juntos. Não existe caminho de volta.
 */
export function cancelEvent(
  sql: Db,
  organizerId: string,
  eventId: string
): Promise<Cancellation> {
  return sql.begin(async (tx): Promise<Cancellation> => {
    const event = await findOwnedEvent(tx, organizerId, eventId, "update");
    if (!event) {
      return { ok: false, reason: "not_found" };
    }
    if (event.cancelledAt) {
      return rejected("Este evento já está cancelado.");
    }
    if (!event.publishedAt) {
      return rejected("Só evento publicado pode ser cancelado.");
    }
    await markCancelled(tx, eventId);
    await voidEventTickets(tx, eventId);
    return { ok: true };
  });
}
