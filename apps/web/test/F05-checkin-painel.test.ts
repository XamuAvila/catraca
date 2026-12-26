import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buyTicket, voidEventTickets } from "../src/features/compras/index.ts";
import {
  browser,
  card,
  createEvent,
  eventForm,
  newParticipant,
  ORG_A,
  ORG_B,
  PARTICIPANT,
  startTestApp,
  until,
} from "./helpers.ts";

const INVALID = "Ingresso inválido para este evento";
const CANCELLED = "Evento cancelado";
const UNCONFIRMED = "Ingresso não confirmado";
const USED = "Ingresso já utilizado";
const ADMITTED = "Entrada liberada";

const RESULT = /<p class="resultado" role="status">([^<]*)<\/p>/u;
const PANEL_ITEM = /<dt>([^<]*)<\/dt>\s*<dd>([^<]*)<\/dd>/gu;

type Browser = ReturnType<typeof browser>;

let ctx: Awaited<ReturnType<typeof startTestApp>>;
let organizer: Browser;
beforeAll(async () => {
  ctx = await startTestApp();
  organizer = browser(ctx.app);
  await organizer.login(ORG_A);
});
afterAll(async () => {
  await ctx.stop();
});

const ticket = async (code: string) => {
  const [row] = await ctx.sql<{ status: string; checkedInAt: Date | null }[]>`
    select status, checked_in_at as "checkedInAt" from tickets where code = ${code}`;
  return row;
};

const settled = (code: string) =>
  until(async () => (await ticket(code))?.status !== "pending");

/** Compra pelo canal de parceiro e devolve o código do ingresso. */
async function sell(eventId: string, suffix: string) {
  const result = await buyTicket(
    ctx.sql,
    {
      eventId,
      userId: null,
      buyerEmail: "parceiro@example.com",
      cardNumber: card(suffix),
      channel: "partner",
    },
    0.05
  );
  if (!result.ok) {
    throw new Error(`compra recusada: ${result.reason}`);
  }
  if (suffix === "0003") {
    // Segura a resposta do gateway: o ingresso fica pendente até o fim do teste.
    await ctx.sql`
      update tickets set gateway_reply_at = now() + interval '1 hour'
      where code = ${result.code}`;
  } else {
    await settled(result.code);
  }
  return result.code;
}

/** Compra pela vitrine e devolve o código do ingresso. */
async function sellOnStorefront(eventId: string, suffix: string) {
  const { session, email } = await newParticipant(ctx.app);
  await session.post(`/eventos/${eventId}/comprar`, { cartao: card(suffix) });
  const [row] = await ctx.sql<{ code: string }[]>`
    select code from tickets where event_id = ${eventId} and buyer_email = ${email}`;
  const code = row?.code ?? "";
  await settled(code);
  return code;
}

const managePath = (eventId: string) => `/organizador/eventos/${eventId}`;
const managePage = async (eventId: string, session = organizer) =>
  (await session.get(managePath(eventId))).text();

/** Envia o código, segue o redirecionamento e devolve a mensagem exibida. */
async function checkIn(eventId: string, codigo: string) {
  const response = await organizer.post(`${managePath(eventId)}/checkin`, {
    codigo,
  });
  expect(response.status).toBe(303);
  const location = response.headers.get("location") ?? "";
  expect(location.startsWith(`${managePath(eventId)}?`)).toBe(true);
  const html = await (await organizer.get(location)).text();
  return RESULT.exec(html)?.[1];
}

const panel = async (eventId: string) =>
  Object.fromEntries(
    [...(await managePage(eventId)).matchAll(PANEL_ITEM)].map((match) => [
      match[1],
      match[2],
    ])
  );

/** O botão de cancelar é de outra feature: aqui o estado é gravado no banco. */
const cancel = (eventId: string) =>
  ctx.sql`update events set cancelled_at = now() where id = ${eventId}`;

describe("F05-C01 (R10): check-in", () => {
  it("libera o confirmado uma vez só, com o código digitado de qualquer jeito", async () => {
    const id = await createEvent(organizer, { lotacao: "3" });
    const code = await sellOnStorefront(id, "0001");
    expect(await managePage(id)).toContain('name="codigo"');
    expect((await ticket(code))?.checkedInAt).toBeNull();
    expect(await checkIn(id, `  ${code.toLowerCase()} `)).toBe(ADMITTED);
    expect((await ticket(code))?.checkedInAt).not.toBeNull();
    expect(await checkIn(id, code)).toBe(USED);
  });

  it("pendente e recusado não entram, mesmo com marca de check-in", async () => {
    const id = await createEvent(organizer, { lotacao: "3" });
    const pending = await sell(id, "0003");
    const declined = await sell(id, "0002");
    expect(await checkIn(id, pending)).toBe(UNCONFIRMED);
    expect(await checkIn(id, declined)).toBe(UNCONFIRMED);
    expect((await ticket(pending))?.checkedInAt).toBeNull();
    // Situação 3 vem antes da 4.
    await ctx.sql`update tickets set checked_in_at = now() where code = ${declined}`;
    expect(await checkIn(id, declined)).toBe(UNCONFIRMED);
  });

  it("código inexistente, vazio ou de outro evento é inválido", async () => {
    const id = await createEvent(organizer);
    const other = await createEvent(organizer);
    const foreign = await sell(other, "0001");
    expect(await checkIn(id, "ZZZZZZZZ")).toBe(INVALID);
    expect(await checkIn(id, "")).toBe(INVALID);
    expect(await checkIn(id, "\u0000")).toBe(INVALID);
    expect(await checkIn(id, foreign)).toBe(INVALID);
    expect((await ticket(foreign))?.checkedInAt).toBeNull();
  });

  it("em evento cancelado o campo some e o envio direto segue a ordem", async () => {
    const id = await createEvent(organizer, { lotacao: "3" });
    const other = await createEvent(organizer);
    const foreign = await sell(other, "0001");
    const used = await sell(id, "0001");
    const fresh = await sell(id, "0001");
    const declined = await sell(id, "0002");
    expect(await checkIn(id, used)).toBe(ADMITTED);
    await cancel(id);

    const html = await managePage(id);
    expect(html).not.toContain('name="codigo"');
    expect(html).toContain(CANCELLED);
    expect(await checkIn(id, foreign)).toBe(INVALID);
    expect(await checkIn(id, "ZZZZZZZZ")).toBe(INVALID);
    for (const code of [used, fresh, declined]) {
      expect(await checkIn(id, code)).toBe(CANCELLED);
    }
    expect((await ticket(fresh))?.checkedInAt).toBeNull();
  });

  it("dois envios simultâneos do mesmo código liberam uma entrada só", async () => {
    const id = await createEvent(organizer);
    const code = await sell(id, "0001");
    const messages = await Promise.all(
      Array.from({ length: 10 }, () => checkIn(id, code))
    );
    expect(messages.filter((m) => m === ADMITTED)).toHaveLength(1);
    expect(messages.filter((m) => m === USED)).toHaveLength(9);
  });

  it("a página não repete o texto da URL", async () => {
    const id = await createEvent(organizer);
    for (const value of ["<b>invasor</b>", "toString", "__proto__"]) {
      const response = await organizer.get(
        `${managePath(id)}?checkin=${encodeURIComponent(value)}`
      );
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).not.toContain("invasor");
      expect(html).not.toMatch(RESULT);
    }
  });
});

describe("F05-C02 (R12): painel", () => {
  it("conta os dois canais, soma o preço de cada compra e zera ao cancelar", async () => {
    const id = await createEvent(organizer, {
      lotacao: "6",
      preco: "100,00",
    });
    expect(await panel(id)).toEqual({
      Confirmados: "0",
      Pendentes: "0",
      "Check-ins": "0",
      "Vagas disponíveis": "6",
      Receita: "R$ 0,00",
      Estornados: "0",
    });

    const web = await sellOnStorefront(id, "0001");
    await sell(id, "0003");
    await organizer.post(
      managePath(id),
      eventForm({ lotacao: "6", preco: "150,00" })
    );
    await sell(id, "0001");
    await sell(id, "0001");
    await sell(id, "0002");
    const sold = {
      Confirmados: "3",
      Pendentes: "1",
      "Check-ins": "0",
      "Vagas disponíveis": "2",
      Receita: "R$ 400,00",
      Estornados: "0",
    };
    expect(await panel(id)).toEqual(sold);

    expect(await checkIn(id, web)).toBe(ADMITTED);
    expect(await panel(id)).toEqual({ ...sold, "Check-ins": "1" });

    await cancel(id);
    await voidEventTickets(ctx.sql, id);
    expect(await panel(id)).toEqual({
      Confirmados: "0",
      Pendentes: "0",
      "Check-ins": "0",
      "Vagas disponíveis": "0",
      Receita: "R$ 0,00",
      Estornados: "3",
    });
  });
});

describe("CF06-1 (R13): só o dono faz check-in e vê o painel", () => {
  it("outro organizador, participante e visitante não passam", async () => {
    const id = await createEvent(organizer, { nome: "Evento Reservado" });
    const code = await sell(id, "0001");
    const rival = browser(ctx.app);
    await rival.login(ORG_B);
    const participant = browser(ctx.app);
    await participant.login(PARTICIPANT);

    for (const [session, status] of [
      [rival, 404],
      [participant, 403],
      [browser(ctx.app), 303],
    ] as const) {
      const sent = await session.post(`${managePath(id)}/checkin`, {
        codigo: code,
      });
      expect(sent.status).toBe(status);
      const seen = await session.get(`${managePath(id)}?checkin=admitted`);
      expect(seen.status).toBe(status);
      for (const text of [await sent.text(), await seen.text()]) {
        expect(text).not.toContain("Evento Reservado");
        expect(text).not.toContain("Confirmados");
        expect(text).not.toContain(ADMITTED);
      }
    }
    expect((await ticket(code))?.checkedInAt).toBeNull();
  });
});
