import { randomBytes } from "node:crypto";
import postgres from "postgres";
import { createApp } from "../src/app.ts";
import { startSettlement } from "../src/features/compras/index.ts";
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

/** Atrasos do gateway nos testes: rápido ~0,1-0,2 s, lento ~1,6-2 s. */
const GATEWAY_DELAY_SCALE = 0.05;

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
  const app = createApp({ sql, gatewayDelayScale: GATEWAY_DELAY_SCALE });
  const stopSettlement = startSettlement(sql, 25);
  return {
    app,
    sql,
    stop: async () => {
      await stopSettlement();
      await sql.end();
      await admin.unsafe(`drop database ${name} with (force)`);
      await admin.end();
    },
  };
}

/** Valor de `<input type="datetime-local">` daqui a `days` dias. */
export const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 16);

export const eventForm = (overrides: Record<string, string> = {}) => ({
  nome: "Jazz no Porão",
  inicio: inDays(30),
  local: "Porão do Zé",
  lotacao: "2",
  preco: "100,00",
  ...overrides,
});

/** Cria um evento pela tela do organizador e devolve o id. */
export async function createEvent(
  organizer: ReturnType<typeof browser>,
  overrides: Record<string, string> = {},
  { publish = true } = {}
) {
  const response = await organizer.post(
    "/organizador/eventos",
    eventForm(overrides)
  );
  const id = response.headers.get("location")?.split("/").at(-1);
  if (!id) {
    throw new Error(
      `evento não criado: ${response.status} ${await response.text()}`
    );
  }
  if (publish) {
    await organizer.post(`/organizador/eventos/${id}/publicar`);
  }
  return id;
}

/** Participante novo, criado pelo cadastro. */
export async function newParticipant(app: App, name = "Dora") {
  const session = browser(app);
  const email = `${randomBytes(5).toString("hex")}@example.com`;
  await session.post("/cadastro", { nome: name, email, senha: "segredo-123" });
  return { session, email };
}

export const card = (suffix: string) => `400000000000${suffix}`;

/** Espera a condição do banco (a liquidação do gateway é assíncrona). */
export async function until(
  condition: () => Promise<boolean>,
  timeoutMs = 5000
) {
  const deadline = Date.now() + timeoutMs;
  while (!(await condition())) {
    if (Date.now() > deadline) {
      throw new Error("condição não satisfeita no prazo");
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

/**
 * Atraso usado para segurar respostas: num app criado com esta escala o gateway só responde
 * em horas, então o teste não depende de ser rápido. `releaseGateway` faz responder na hora.
 */
export const HELD = 10_000;

export async function releaseGateway(
  sql: ReturnType<typeof createDb>,
  eventId: string
) {
  await sql`
    update tickets set gateway_reply_at = now()
    where event_id = ${eventId} and gateway_reply_at > now()`;
}
