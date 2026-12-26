import type { Db } from "../../../shared/db/types.ts";
import { lockTicketByCode, markCheckedIn } from "../../compras/index.ts";
import { findOwnedEvent } from "../../eventos/index.ts";

export type CheckinResult =
  "invalid" | "cancelled" | "unconfirmed" | "used" | "admitted";

const CODE = /^[A-Z0-9]{1,32}$/u;

/** R10: a primeira situação verdadeira. `null` se o evento não é do organizador (R13). */
export function checkIn(
  sql: Db,
  organizerId: string,
  eventId: string,
  typed: string
): Promise<CheckinResult | null> {
  const code = typed.replaceAll(/\s/gu, "").toUpperCase();
  return sql.begin(async (tx): Promise<CheckinResult | null> => {
    // Evento com FOR SHARE (não corre com o cancelamento), ingresso com FOR UPDATE (não entra duas vezes).
    const event = await findOwnedEvent(tx, organizerId, eventId, "share");
    if (!event) {
      return null;
    }
    const ticket = CODE.test(code)
      ? await lockTicketByCode(tx, code)
      : undefined;
    if (ticket?.eventId !== event.id) {
      return "invalid";
    }
    if (event.cancelledAt) {
      return "cancelled";
    }
    if (ticket.status !== "confirmed") {
      return "unconfirmed";
    }
    if (ticket.checkedIn) {
      return "used";
    }
    await markCheckedIn(tx, ticket.id);
    return "admitted";
  });
}
