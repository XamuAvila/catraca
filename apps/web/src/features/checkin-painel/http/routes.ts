import { Hono } from "hono";
import type { Db } from "../../../shared/db/types.ts";
import { readForm } from "../../../shared/html/form.ts";
import type { AppEnv } from "../../contas/index.ts";
import { requireRole, signedIn } from "../../contas/index.ts";
import type { Panel } from "../../eventos/index.ts";
import { checkIn } from "../domain/checkin.ts";
import { panelNumbers } from "../domain/panel.ts";
import { checkinBlock } from "./views.ts";

/** Check-in e painel na página de gestão; a posse já foi conferida por ela. */
export const checkinPanel =
  (sql: Db): Panel =>
  async (event, query) =>
    checkinBlock(event, query("checkin"), await panelNumbers(sql, event));

export function checkinRoutes(sql: Db) {
  const routes = new Hono<AppEnv>();

  routes.post(
    "/organizador/eventos/:id/checkin",
    requireRole("organizer"),
    async (c) => {
      const eventId = c.req.param("id");
      const { codigo } = await readForm(c, "codigo");
      const result = await checkIn(sql, signedIn(c).id, eventId, codigo);
      if (!result) {
        return c.notFound();
      }
      return c.redirect(
        `/organizador/eventos/${eventId}?checkin=${result}`,
        303
      );
    }
  );

  return routes;
}
