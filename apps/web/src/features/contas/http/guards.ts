import type { Context, MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import type { Db } from "../../../shared/db/types.ts";
import { page } from "../../../shared/html/layout.ts";
import type { User } from "../domain/accounts.ts";
import { sessionUser } from "../domain/accounts.ts";

export const SESSION_COOKIE = "sid";

export interface AppEnv {
  Variables: { user: User | null };
}

export const sessionMiddleware =
  (sql: Db): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE);
    c.set("user", token ? ((await sessionUser(sql, token)) ?? null) : null);
    await next();
  };

/** Visitante vai para /entrar; papel errado recebe 403. */
export const requireRole =
  (role: User["role"]): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    const { user } = c.var;
    if (!user) {
      return c.redirect("/entrar", 303);
    }
    if (user.role !== role) {
      return c.html(
        page("Acesso negado", user, "Sua conta não tem acesso a esta área."),
        403
      );
    }
    await next();
  };

/** Usuário de uma rota já protegida por `requireRole`. */
export function signedIn(c: Context<AppEnv>): User {
  const { user } = c.var;
  if (!user) {
    throw new Error("rota sem requireRole");
  }
  return user;
}
