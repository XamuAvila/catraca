import type { Context } from "hono";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Db } from "../../../shared/db/types.ts";
import { readForm } from "../../../shared/html/form.ts";
import type { User } from "../domain/accounts.ts";
import {
  authenticate,
  closeSession,
  openSession,
  registerParticipant,
} from "../domain/accounts.ts";
import type { AppEnv } from "./guards.ts";
import { SESSION_COOKIE } from "./guards.ts";
import { loginPage, signupPage } from "./views.ts";

export function accountRoutes(sql: Db) {
  const routes = new Hono<AppEnv>();

  const endSession = async (c: Context<AppEnv>) => {
    const token = getCookie(c, SESSION_COOKIE);
    if (token) {
      await closeSession(sql, token);
    }
  };

  const signIn = async (c: Context<AppEnv>, user: User) => {
    await endSession(c);
    setCookie(c, SESSION_COOKIE, await openSession(sql, user.id), {
      httpOnly: true,
      sameSite: "Lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return c.redirect(user.role === "organizer" ? "/organizador" : "/", 303);
  };

  routes.get("/cadastro", (c) => c.html(signupPage(c.var.user)));
  routes.post("/cadastro", async (c) => {
    const form = await readForm(c, "nome", "email", "senha");
    const result = await registerParticipant(sql, {
      name: form.nome,
      email: form.email,
      password: form.senha,
    });
    if ("error" in result) {
      return c.html(
        signupPage(c.var.user, result.error, form.nome, form.email),
        422
      );
    }
    return signIn(c, result.user);
  });

  routes.get("/entrar", (c) => c.html(loginPage(c.var.user)));
  routes.post("/entrar", async (c) => {
    const form = await readForm(c, "email", "senha");
    const user = await authenticate(sql, form.email, form.senha);
    if (!user) {
      return c.html(
        loginPage(c.var.user, "E-mail ou senha inválidos.", form.email),
        401
      );
    }
    return signIn(c, user);
  });

  routes.post("/sair", async (c) => {
    await endSession(c);
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.redirect("/", 303);
  });

  return routes;
}
