import { randomBytes } from "node:crypto";
import postgres from "postgres";
import { createApp } from "../src/app.ts";
import { seedUsers } from "../src/features/contas/index.ts";
import { createDb } from "../src/shared/db/client.ts";
import { migrate } from "../src/shared/db/migrate.ts";

export const ORG_A = { email: "org.a@catraca.test", senha: "senha-org-a1" };
export const ORG_B = { email: "org.b@catraca.test", senha: "senha-org-b1" };
export const PARTICIPANT = {
  email: "participante@catraca.test",
  senha: "senha-participante1",
};
const ORIGIN = "http://localhost";

type App = ReturnType<typeof createApp>;

/** Navegador mínimo: guarda o cookie de sessão e manda a origem nos formulários. */
export function browser(app: App) {
  let cookie = "";
  const send = async (path: string, init: RequestInit = {}) => {
    const response = await app.request(path, {
      ...init,
      headers: { origin: ORIGIN, cookie, ...init.headers },
    });
    const set = response.headers.get("set-cookie");
    if (set) {
      cookie = set.split(";")[0] as string;
    }
    return response;
  };
  return {
    get: (path: string) => send(path),
    post: (path: string, form: Record<string, string> = {}) =>
      send(path, {
        method: "POST",
        body: new URLSearchParams(form).toString(),
        headers: { "content-type": "application/x-www-form-urlencoded" },
      }),
    login: (who: { email: string; senha: string }) =>
      send("/entrar", {
        method: "POST",
        body: new URLSearchParams(who).toString(),
        headers: { "content-type": "application/x-www-form-urlencoded" },
      }),
    cookie: () => cookie,
  };
}

/** App completo sobre um banco novo, migrado e com a seed. */
export async function startTestApp() {
  const adminUrl = process.env.TEST_DATABASE_URL;
  if (!adminUrl) {
    throw new Error("TEST_DATABASE_URL ausente: rode `npm run gates`.");
  }
  const name = `test_${randomBytes(6).toString("hex")}`;
  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  const admin = postgres(adminUrl, { onnotice: () => undefined });
  await admin.unsafe(`create database ${name}`);
  const sql = createDb(url.href);
  await migrate(sql);
  await seedUsers(sql);
  const app = createApp({ sql });
  return {
    app,
    sql,
    stop: async () => {
      await sql.end();
      await admin.unsafe(`drop database ${name} with (force)`);
      await admin.end();
    },
  };
}
