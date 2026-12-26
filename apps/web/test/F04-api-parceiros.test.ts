import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { markCheckedIn } from "../src/features/compras/index.ts";
import {
  browser,
  card,
  createEvent,
  inDays,
  newParticipant,
  ORG_A,
  startTestApp,
  until,
} from "./helpers.ts";

const KEY = "chave-de-teste";
const UNAUTHORIZED = { error: "unauthorized" };
const INVALID = { error: "invalid_request" };
const NOT_ON_SALE = { error: "event_not_available" };
const SOLD_OUT = { error: "sold_out" };
const NO_TICKET = { error: "ticket_not_found" };
const APPROVED = card("0001");

let ctx: Awaited<ReturnType<typeof startTestApp>>;
let app: ReturnType<typeof createApp>;
let organizer: ReturnType<typeof browser>;
beforeAll(async () => {
  ctx = await startTestApp();
  app = createApp({
    sql: ctx.sql,
    gatewayDelayScale: 0.05,
    partnerApiKey: KEY,
  });
  organizer = browser(app);
  await organizer.login(ORG_A);
});
afterAll(async () => {
  await ctx.stop();
});

const api = (
  path: string,
  init: RequestInit = {},
  key: string | null = KEY
) => {
  const headers = new Headers(init.headers);
  if (key !== null) {
    headers.set("x-api-key", key);
  }
  return app.request(`/api/partner${path}`, { ...init, headers });
};
const post = (eventId: string, body: string) =>
  api(`/events/${eventId}/purchases`, {
    method: "POST",
    body,
    headers: { "content-type": "application/json" },
  });
const buy = (eventId: string, cardNumber = APPROVED) =>
  post(eventId, JSON.stringify({ buyerEmail: "ana@example.com", cardNumber }));
const answer = async (response: Response | Promise<Response>) => {
  const settled = await response;
  return { status: settled.status, body: await settled.json() };
};
const listed = async (id: string) => {
  const events = (await (await api("/events")).json()) as { id: string }[];
  return events.find((event) => event.id === id);
};
const ticketOf = async (eventId: string, cardNumber = APPROVED) =>
  (await (await buy(eventId, cardNumber)).json()) as {
    ticketId: string;
    code: string;
    status: string;
  };
const statusOf = async (ticketId: string) => {
  const response = await api(`/tickets/${ticketId}`);
  return ((await response.json()) as { status: string }).status;
};
const cancel = (id: string) =>
  ctx.sql`update events set cancelled_at = now() where id = ${id}`;

describe("F04-C01: chave de parceiro", () => {
  const routes = [
    ["GET", "/events"],
    ["POST", "/events/evt_nada/purchases"],
    ["GET", "/tickets/tkt_nada"],
  ] as const;

  it.each(routes)("%s %s exige a chave certa", async (method, path) => {
    for (const key of [null, "", "errada", `${KEY}x`]) {
      expect(await answer(api(path, { method }, key))).toEqual({
        status: 401,
        body: UNAUTHORIZED,
      });
    }
  });

  it("sem chave configurada, nada é liberado", async () => {
    const closed = createApp({ sql: ctx.sql });
    for (const headers of [
      {},
      { "x-api-key": "" },
      { "x-api-key": KEY },
    ] as Record<string, string>[]) {
      const response = await closed.request("/api/partner/events", { headers });
      expect(response.status).toBe(401);
    }
  });
});

describe("F04-C02 (R02, R05): eventos à venda", () => {
  it("traz só publicados e não cancelados, com os campos do contrato", async () => {
    const inicio = inDays(40);
    const published = await createEvent(organizer, { inicio, lotacao: "2" });
    const draft = await createEvent(organizer, {}, { publish: false });
    const cancelled = await createEvent(organizer);
    await cancel(cancelled);

    const response = await api("/events");

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await listed(published)).toStrictEqual({
      id: published,
      name: "Jazz no Porão",
      startsAt: `${inicio}:00-03:00`,
      priceCents: 10_000,
      availableSeats: 2,
    });
    expect(await listed(draft)).toBeUndefined();
    expect(await listed(cancelled)).toBeUndefined();
  });
});

describe("F04-C03 (R06, R07): compra", () => {
  it("responde 202 pendente, ocupa vaga e não vincula a participante", async () => {
    const id = await createEvent(organizer, { lotacao: "2" });

    const { status, body } = await answer(buy(id));

    expect(status).toBe(202);
    expect(body).toStrictEqual({
      ticketId: expect.stringMatching(/^tkt_/u),
      code: expect.stringMatching(/^[A-Z0-9]{8}$/u),
      status: "pending",
    });
    expect((await listed(id)) ?? {}).toMatchObject({ availableSeats: 1 });
    const [row] = await ctx.sql`
      select channel, user_id as "userId", buyer_email as "buyerEmail"
      from tickets where event_id = ${id}`;
    expect(row).toEqual({
      channel: "partner",
      userId: null,
      buyerEmail: "ana@example.com",
    });
  });

  it("não passa por CSRF: dispensa origem e tipo de conteúdo", async () => {
    const id = await createEvent(organizer);
    const response = await api(`/events/${id}/purchases`, {
      method: "POST",
      body: JSON.stringify({ buyerEmail: "a@b.co", cardNumber: APPROVED }),
      headers: { origin: "http://outro.example" },
    });
    expect(response.status).toBe(202);
  });

  const good = { buyerEmail: "ana@example.com", cardNumber: APPROVED };
  it.each([
    ["JSON quebrado", "{"],
    ["corpo vazio", ""],
    ["null", "null"],
    ["lista", "[]"],
    ["sem e-mail", JSON.stringify({ cardNumber: APPROVED })],
    ["sem cartão", JSON.stringify({ buyerEmail: good.buyerEmail })],
    ["e-mail ruim", JSON.stringify({ ...good, buyerEmail: "ana@" })],
    ["e-mail com nulo", JSON.stringify({ ...good, buyerEmail: "a\0@b.co" })],
    ["e-mail não texto", JSON.stringify({ ...good, buyerEmail: ["a@b.co"] })],
    [
      "e-mail enorme",
      JSON.stringify({ ...good, buyerEmail: `${"a".repeat(300)}@b.co` }),
    ],
    ["cartão curto", JSON.stringify({ ...good, cardNumber: "123" })],
    [
      "cartão numérico",
      JSON.stringify({ ...good, cardNumber: 4_000_000_000_000 }),
    ],
    [
      "cartão com espaço",
      JSON.stringify({ ...good, cardNumber: ` ${APPROVED}` }),
    ],
  ])("corpo inválido (%s) é 422 antes de olhar o evento", async (_, body) => {
    expect(await answer(post("evt_inexistente", body))).toEqual({
      status: 422,
      body: INVALID,
    });
  });

  it("evento inexistente, rascunho ou cancelado é 404, mesmo esgotado", async () => {
    const draft = await createEvent(organizer, {}, { publish: false });
    const cancelled = await createEvent(organizer, { lotacao: "1" });
    await buy(cancelled);
    await cancel(cancelled);

    for (const id of ["evt_inexistente", "evt_%00", draft, cancelled]) {
      expect(await answer(buy(id))).toEqual({
        status: 404,
        body: NOT_ON_SALE,
      });
    }
  });

  it("sem vaga é 409; corpo inválido continua vindo antes", async () => {
    const id = await createEvent(organizer, { lotacao: "1" });
    await buy(id);

    expect(await answer(buy(id))).toEqual({ status: 409, body: SOLD_OUT });
    expect(await answer(post(id, "{}"))).toEqual({
      status: 422,
      body: INVALID,
    });
  });

  it.each([1, 2])(
    "30 compras simultâneas em lotação 5, rodada %i",
    async () => {
      const id = await createEvent(organizer, { lotacao: "5" });

      const responses = await Promise.all(
        Array.from({ length: 30 }, () => buy(id))
      );

      const statuses = responses.map((response) => response.status).sort();
      expect(statuses).toEqual([
        ...new Array(5).fill(202),
        ...new Array(25).fill(409),
      ]);
      expect((await listed(id)) ?? {}).toMatchObject({ availableSeats: 0 });
    }
  );
});

describe("F04-C04: consulta de ingresso", () => {
  it("acompanha o gateway e o check-in", async () => {
    const id = await createEvent(organizer);
    const { ticketId, code } = await ticketOf(id);
    await until(async () => (await statusOf(ticketId)) === "confirmed");

    expect(await answer(api(`/tickets/${ticketId}`))).toStrictEqual({
      status: 200,
      body: {
        ticketId,
        code,
        eventId: id,
        status: "confirmed",
        checkedIn: false,
      },
    });
    await markCheckedIn(ctx.sql, ticketId);
    expect((await answer(api(`/tickets/${ticketId}`))).body).toMatchObject({
      status: "confirmed",
      checkedIn: true,
    });
  });

  it.each(["tkt_inexistente", "tkt_%00"])("%s é 404", async (ticketId) => {
    expect(await answer(api(`/tickets/${ticketId}`))).toEqual({
      status: 404,
      body: NO_TICKET,
    });
  });
});

describe("CF05-1 (R07): API e vitrine dividem as vagas", () => {
  it("ingresso da vitrine é consultável e esgota os dois canais", async () => {
    const id = await createEvent(organizer, { lotacao: "2" });
    const { session } = await newParticipant(app);
    await session.post(`/eventos/${id}/comprar`, { cartao: APPROVED });

    const [web] = await ctx.sql<{ id: string }[]>`
      select id from tickets where event_id = ${id}`;
    expect((await answer(api(`/tickets/${web?.id}`))).body).toMatchObject({
      ticketId: web?.id,
      eventId: id,
    });
    expect((await listed(id)) ?? {}).toMatchObject({ availableSeats: 1 });

    expect((await buy(id)).status).toBe(202);
    const storefront = await (await session.get("/")).text();
    const article = storefront.split(`id="${id}"`)[1]?.split("</article>")[0];
    expect(article).toContain("Ingressos esgotados");
    const refused = await session.post(`/eventos/${id}/comprar`, {
      cartao: APPROVED,
    });
    expect(refused.status).toBe(409);
  });
});
