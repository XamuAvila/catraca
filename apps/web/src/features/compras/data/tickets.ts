import type { Queryable } from "../../../shared/db/types.ts";

export type TicketStatus =
  "pending" | "confirmed" | "declined" | "cancelled" | "refunded";

export interface Ticket {
  checkedIn: boolean;
  code: string;
  eventId: string;
  id: string;
  status: TicketStatus;
}

export interface NewTicket {
  buyerEmail: string;
  channel: "web" | "partner";
  code: string;
  eventId: string;
  gatewayApproved: boolean;
  gatewayDelayMs: number;
  id: string;
  priceCents: number;
  userId: string | null;
}

const columns = (sql: Queryable) => sql`
  id, event_id as "eventId", code, status, checked_in_at is not null as "checkedIn"`;

export async function insertTicket(sql: Queryable, ticket: NewTicket) {
  await sql`
    insert into tickets (id, event_id, user_id, buyer_email, code, price_cents, channel,
                         gateway_approved, gateway_reply_at)
    values (${ticket.id}, ${ticket.eventId}, ${ticket.userId}, ${ticket.buyerEmail},
            ${ticket.code}, ${ticket.priceCents}, ${ticket.channel}, ${ticket.gatewayApproved},
            now() + ${ticket.gatewayDelayMs} * interval '1 millisecond')`;
}

/** R05: pendentes mais confirmados. */
export async function occupiedSeats(
  sql: Queryable,
  eventId: string
): Promise<number> {
  const [row] = await sql<{ total: number }[]>`
    select count(*)::int as total from tickets
    where event_id = ${eventId} and status in ('pending', 'confirmed')`;
  return row?.total ?? 0;
}

export async function settleDueTickets(sql: Queryable) {
  // Só mexe em pendente: resposta que chega depois do cancelamento não muda nada (R11).
  // Ingresso travado por outra transação fica para a próxima volta: sem essa espera não há
  // deadlock com o cancelamento, que atualiza os mesmos ingressos em outra ordem.
  await sql`
    update tickets
    set status = case when gateway_approved then 'confirmed' else 'declined' end
    where id in (
      select id from tickets
      where status = 'pending' and gateway_reply_at <= now()
      for update skip locked)`;
}

export async function findTicket(sql: Queryable, id: string) {
  const [ticket] = await sql<
    Ticket[]
  >`select ${columns(sql)} from tickets where id = ${id}`;
  return ticket;
}

export function listByUser(sql: Queryable, userId: string) {
  return sql<Ticket[]>`
    select ${columns(sql)} from tickets where user_id = ${userId}
    order by gateway_reply_at desc, id`;
}

export async function lockTicketByCode(sql: Queryable, code: string) {
  const [ticket] = await sql<Ticket[]>`
    select ${columns(sql)} from tickets where code = ${code} for update`;
  return ticket;
}

export async function markCheckedIn(sql: Queryable, id: string) {
  await sql`update tickets set checked_in_at = now() where id = ${id}`;
}

/** Cancelamento de evento: um único comando, para nenhuma liquidação escapar no meio. */
export async function voidEventTickets(sql: Queryable, eventId: string) {
  await sql`
    update tickets
    set status = case status when 'confirmed' then 'refunded' else 'cancelled' end
    where event_id = ${eventId} and status in ('pending', 'confirmed')`;
}

export async function ticketStats(sql: Queryable, eventId: string) {
  const [row] = await sql<
    {
      confirmed: number;
      pending: number;
      checkedIn: number;
      refunded: number;
      revenueCents: string;
    }[]
  >`
    select
      count(*) filter (where status = 'confirmed')::int as confirmed,
      count(*) filter (where status = 'pending')::int as pending,
      count(*) filter (where status = 'confirmed' and checked_in_at is not null)::int as "checkedIn",
      count(*) filter (where status = 'refunded')::int as refunded,
      coalesce(sum(price_cents) filter (where status = 'confirmed'), 0) as "revenueCents"
    from tickets where event_id = ${eventId}`;
  return {
    confirmed: row?.confirmed ?? 0,
    pending: row?.pending ?? 0,
    checkedIn: row?.checkedIn ?? 0,
    refunded: row?.refunded ?? 0,
    revenueCents: Number(row?.revenueCents ?? 0),
  };
}
