import type { Queryable } from "../../../shared/db/types.ts";

export interface Event {
  cancelledAt: Date | null;
  capacity: number;
  id: string;
  name: string;
  organizerId: string;
  priceCents: number;
  publishedAt: Date | null;
  startsAt: Date;
  venue: string;
}

export type EventFields = Pick<
  Event,
  "name" | "startsAt" | "venue" | "capacity" | "priceCents"
>;

const columns = (sql: Queryable) => sql`
  id, organizer_id as "organizerId", name, starts_at as "startsAt", venue, capacity,
  price_cents as "priceCents", published_at as "publishedAt", cancelled_at as "cancelledAt"`;

export async function insertEvent(
  sql: Queryable,
  id: string,
  organizerId: string,
  fields: EventFields
) {
  await sql`
    insert into events (id, organizer_id, name, starts_at, venue, capacity, price_cents)
    values (${id}, ${organizerId}, ${fields.name}, ${fields.startsAt}, ${fields.venue},
            ${fields.capacity}, ${fields.priceCents})`;
}

export async function findById(
  sql: Queryable,
  id: string,
  lock?: "update" | "share"
) {
  const suffix = { update: sql`for update`, share: sql`for share` };
  const [event] = await sql<Event[]>`
    select ${columns(sql)} from events where id = ${id} ${lock ? suffix[lock] : sql``}`;
  return event;
}

export function listByOrganizer(sql: Queryable, organizerId: string) {
  return sql<Event[]>`
    select ${columns(sql)} from events where organizer_id = ${organizerId}
    order by starts_at, id`;
}

export function listPublished(sql: Queryable) {
  return sql<Event[]>`
    select ${columns(sql)} from events
    where published_at is not null and cancelled_at is null
    order by starts_at, id`;
}

export async function updateFields(
  sql: Queryable,
  id: string,
  fields: EventFields
) {
  await sql`
    update events set name = ${fields.name}, starts_at = ${fields.startsAt},
      venue = ${fields.venue}, capacity = ${fields.capacity}, price_cents = ${fields.priceCents}
    where id = ${id}`;
}

export async function markPublished(sql: Queryable, id: string) {
  await sql`update events set published_at = coalesce(published_at, now()) where id = ${id}`;
}

export async function markCancelled(sql: Queryable, id: string) {
  await sql`update events set cancelled_at = now() where id = ${id}`;
}
