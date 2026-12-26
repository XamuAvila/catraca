import type { Context } from "hono";
import { Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { Db, Queryable } from "../../../shared/db/types.ts";
import { readForm } from "../../../shared/html/form.ts";
import type { Html, Viewer } from "../../../shared/html/layout.ts";
import type { AppEnv } from "../../contas/index.ts";
import { requireRole, signedIn } from "../../contas/index.ts";
import type { Change, Event, SeatGuard } from "../domain/events.ts";
import {
  createEvent,
  eventsOnSale,
  findOwnedEvent,
  organizerEvents,
  publishEvent,
  updateEvent,
} from "../domain/events.ts";
import type { EventForm } from "../domain/form.ts";
import * as views from "./views.ts";

/** Bloco da página de gestão acrescentado por outra feature. */
export type Panel = (
  event: Event,
  query: (name: string) => string | undefined
) => Promise<Html>;
/** Área de compra de um evento na vitrine; lê pela mesma fotografia da página. */
export type PurchaseSlot = (
  sql: Queryable,
  event: Event,
  viewer: Viewer | null
) => Promise<Html | string>;

export interface EventExtensions {
  occupiedSeats: SeatGuard;
  panels: Panel[];
  purchaseSlot: PurchaseSlot;
}

const readEventForm = (c: Context): Promise<EventForm> =>
  readForm(c, "nome", "inicio", "local", "lotacao", "preco");

export function storefrontRenderer(sql: Db, purchaseSlot: PurchaseSlot) {
  return async (viewer: Viewer | null, error?: string) => {
    const cards = await sql.begin(
      "isolation level repeatable read read only",
      async (tx) => {
        const events = await eventsOnSale(tx);
        return Promise.all(
          events.map(async (event) =>
            views.eventCard(event, await purchaseSlot(tx, event, viewer))
          )
        );
      }
    );
    return views.storefront(viewer, [...cards], error);
  };
}

export function eventRoutes(sql: Db, extensions: EventExtensions) {
  const routes = new Hono<AppEnv>();
  const storefront = storefrontRenderer(sql, extensions.purchaseSlot);
  const organizer = requireRole("organizer");

  routes.get("/", async (c) => c.html(await storefront(c.var.user)));

  const manage = async (
    c: Context<AppEnv>,
    status: ContentfulStatusCode = 200,
    failed?: { message: string; values: EventForm }
  ) => {
    const viewer = signedIn(c);
    const event = await findOwnedEvent(sql, viewer.id, c.req.param("id") ?? "");
    if (!event) {
      return c.html(views.notFoundPage(viewer), 404);
    }
    const panels = await Promise.all(
      extensions.panels.map((panel) =>
        panel(event, (name) => c.req.query(name))
      )
    );
    const values = failed?.values ?? views.formOf(event);
    return c.html(
      views.managePage(viewer, event, values, panels, failed?.message),
      status
    );
  };

  const afterChange = (
    c: Context<AppEnv>,
    change: Change,
    values?: EventForm
  ) => {
    if (change.ok) {
      return c.redirect(`/organizador/eventos/${c.req.param("id")}`, 303);
    }
    if (change.reason === "not_found") {
      return c.html(views.notFoundPage(signedIn(c)), 404);
    }
    return manage(c, 422, values && { message: change.message, values });
  };

  routes.get("/organizador", organizer, async (c) => {
    const viewer = signedIn(c);
    return c.html(
      views.organizerHome(viewer, await organizerEvents(sql, viewer.id))
    );
  });

  routes.get("/organizador/eventos/novo", organizer, (c) =>
    c.html(views.newEventPage(signedIn(c), views.emptyForm))
  );

  routes.post("/organizador/eventos", organizer, async (c) => {
    const viewer = signedIn(c);
    const form = await readEventForm(c);
    const result = await createEvent(sql, viewer.id, form);
    if ("error" in result) {
      return c.html(views.newEventPage(viewer, form, result.error), 422);
    }
    return c.redirect(`/organizador/eventos/${result.id}`, 303);
  });

  routes.get("/organizador/eventos/:id", organizer, (c) => manage(c));

  routes.post("/organizador/eventos/:id", organizer, async (c) => {
    const form = await readEventForm(c);
    const change = await updateEvent(
      sql,
      signedIn(c).id,
      c.req.param("id"),
      form,
      extensions.occupiedSeats
    );
    return afterChange(c, change, form);
  });

  routes.post("/organizador/eventos/:id/publicar", organizer, async (c) =>
    afterChange(c, await publishEvent(sql, signedIn(c).id, c.req.param("id")))
  );

  return routes;
}
