import type { Db } from "../../../shared/db/types.ts";
import { randomString } from "../../../shared/random.ts";
import { isOnSale, lockEvent } from "../../eventos/index.ts";
import { insertTicket, occupiedSeats } from "../data/tickets.ts";
import { isCardNumber, simulateGateway } from "./gateway.ts";

// Sem 0/O e 1/I: o código é digitado no check-in.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export interface PurchaseInput {
  buyerEmail: string;
  cardNumber: string;
  channel: "web" | "partner";
  eventId: string;
  userId: string | null;
}

export type PurchaseResult =
  | { ok: true; ticketId: string; code: string }
  | { ok: false; reason: "invalid_card" | "event_not_available" | "sold_out" };

/** R06/R07: nasce pendente, ocupa vaga e não espera o gateway. */
export function buyTicket(
  sql: Db,
  input: PurchaseInput,
  delayScale: number
): Promise<PurchaseResult> {
  if (!isCardNumber(input.cardNumber)) {
    return Promise.resolve({ ok: false, reason: "invalid_card" });
  }
  return sql.begin(async (tx): Promise<PurchaseResult> => {
    // A trava da linha do evento serializa as compras: a contagem abaixo não fica velha.
    const event = await lockEvent(tx, input.eventId);
    if (!(event && isOnSale(event))) {
      return { ok: false, reason: "event_not_available" };
    }
    if ((await occupiedSeats(tx, event.id)) >= event.capacity) {
      return { ok: false, reason: "sold_out" };
    }
    const id = `tkt_${randomString(10)}`;
    const code = randomString(8, CODE_ALPHABET);
    const reply = simulateGateway(input.cardNumber, delayScale);
    await insertTicket(tx, {
      id,
      code,
      eventId: event.id,
      userId: input.userId,
      buyerEmail: input.buyerEmail,
      priceCents: event.priceCents,
      channel: input.channel,
      gatewayApproved: reply.approved,
      gatewayDelayMs: reply.delayMs,
    });
    return { ok: true, ticketId: id, code };
  });
}
