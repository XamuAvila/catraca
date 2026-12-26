import type { Db, Queryable } from "../../../shared/db/types.ts";
import { randomString } from "../../../shared/random.ts";
import type { Event } from "../data/events.ts";
import {
  findById,
  insertEvent,
  listByOrganizer,
  listPublished,
  markPublished,
  updateFields,
} from "../data/events.ts";
import type { EventForm } from "./form.ts";
import { parseEventForm } from "./form.ts";

export type { Event } from "../data/events.ts";

/** Vagas ocupadas de um evento; quem vende ingressos é que sabe. */
export type SeatGuard = (sql: Queryable, eventId: string) => Promise<number>;

export type Change =
  | { ok: true }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "rejected"; message: string };

const rejected = (message: string): Change => ({
  ok: false,
  reason: "rejected",
  message,
});
const notFound: Change = { ok: false, reason: "not_found" };

export async function createEvent(
  sql: Db,
  organizerId: string,
  form: EventForm
) {
  const parsed = parseEventForm(form);
  if ("error" in parsed) {
    return parsed;
  }
  const id = `evt_${randomString(10)}`;
  await insertEvent(sql, id, organizerId, parsed.fields);
  return { id };
}

export const isOnSale = (event: Event) =>
  event.publishedAt !== null && event.cancelledAt === null;

/** R13: evento de outro organizador é tratado como inexistente. */
export async function findOwnedEvent(
  sql: Queryable,
  organizerId: string,
  id: string,
  lock?: "update" | "share"
) {
  const event = await findById(sql, id, lock);
  return event?.organizerId === organizerId ? event : undefined;
}

export const findEvent = (sql: Queryable, id: string) => findById(sql, id);

/** Trava a linha do evento: compra, edição e cancelamento passam um de cada vez. */
export const lockEvent = (tx: Queryable, id: string) =>
  findById(tx, id, "update");

export const organizerEvents = (sql: Db, organizerId: string) =>
  listByOrganizer(sql, organizerId);

export const eventsOnSale = (sql: Queryable) => listPublished(sql);

export function updateEvent(
  sql: Db,
  organizerId: string,
  id: string,
  form: EventForm,
  occupiedSeats: SeatGuard
): Promise<Change> {
  return sql.begin(async (tx): Promise<Change> => {
    const event = await findOwnedEvent(tx, organizerId, id, "update");
    if (!event) {
      return notFound;
    }
    if (event.cancelledAt) {
      return rejected("Evento cancelado não pode ser editado.");
    }
    const parsed = parseEventForm(form);
    if ("error" in parsed) {
      return rejected(parsed.error);
    }
    const occupied = await occupiedSeats(tx, id);
    if (parsed.fields.capacity < occupied) {
      return rejected(
        `A lotação não pode ficar abaixo das ${occupied} vagas ocupadas.`
      );
    }
    await updateFields(tx, id, parsed.fields);
    return { ok: true };
  });
}

export function publishEvent(
  sql: Db,
  organizerId: string,
  id: string
): Promise<Change> {
  return sql.begin(async (tx): Promise<Change> => {
    const event = await findOwnedEvent(tx, organizerId, id, "update");
    if (!event) {
      return notFound;
    }
    if (event.cancelledAt) {
      return rejected("Evento cancelado não pode ser republicado.");
    }
    await markPublished(tx, id);
    return { ok: true };
  });
}
