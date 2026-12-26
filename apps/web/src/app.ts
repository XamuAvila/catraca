import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";

export function createApp() {
  const app = new Hono();
  app.use(secureHeaders(), bodyLimit({ maxSize: 16 * 1024 }));
  app.get("/saude", (c) => c.text("ok"));

  const web = new Hono();
  web.use(csrf());
  app.route("/", web);
  return app;
}
