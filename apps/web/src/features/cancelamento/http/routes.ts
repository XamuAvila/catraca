import { Hono } from "hono";
import type { Db } from "../../../shared/db/types.ts";
import type { AppEnv } from "../../contas/index.ts";
import { requireRole, signedIn } from "../../contas/index.ts";
import { cancelEvent } from "../domain/cancel.ts";
import { notFoundPage, refusalPage } from "./views.ts";

export function cancelRoutes(sql: Db) {
  const routes = new Hono<AppEnv>();

  routes.post(
    "/organizador/eventos/:id/cancelar",
    requireRole("organizer"),
    async (c) => {
      const viewer = signedIn(c);
      const id = c.req.param("id");
      const result = await cancelEvent(sql, viewer.id, id);
      if (result.ok) {
        return c.redirect(`/organizador/eventos/${id}`, 303);
      }
      if (result.reason === "not_found") {
        return c.html(notFoundPage(viewer), 404);
      }
      return c.html(refusalPage(viewer, id, result.message), 422);
    }
  );

  return routes;
}
