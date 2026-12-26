import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { buyTicket, simulateGateway } from "../src/features/compras/index.ts";
import {
  browser,
  card,
  createEvent,
  eventForm,
  HELD,
  newParticipant,
  ORG_A,
  releaseGateway,
  startTestApp,
  until,
} from "./helpers.ts";

let ctx: Awaited<ReturnType<typeof startTestApp>>;
let organizer: ReturnType<typeof browser>;
beforeAll(async () => {
  ctx = await startTestApp();
  organizer = browser(ctx.app);
  await organizer.login(ORG_A);
});
afterAll(async () => {
  await ctx.stop();
});

const tickets = (eventId: string) =>
  ctx.sql<{ status: string; code: string; priceCents: number }[]>`
    select status, code, price_cents as "priceCents" from tickets
    where event_id = ${eventId} order by price_cents, code`;
const settled = (eventId: string) =>
  until(async () =>
    (await tickets(eventId)).every((t) => t.status !== "pending")
  );
const storefront = async () => (await ctx.app.request("/")).text();
/** Só o cartão do evento na vitrine. */
const eventArticle = async (id: string, session = browser(ctx.app)) => {
  const html = await (await session.get("/")).text();
  return html.split(`id="${id}"`)[1]?.split("</article>")[0] ?? "";
};

describe("F03-C02 (R08): gateway simulado", () => {
  it.each([
    ["0001", true, 2000, 5000],
    ["0002", false, 2000, 5000],
    ["0003", true, 30_000, 40_000],
    ["0004", false, 30_000, 40_000],
    ["9999", false, 2000, 5000],
  ])("final %s", (suffix, approved, min, max) => {
    for (let i = 0; i < 200; i += 1) {
      const reply = simulateGateway(card(suffix), 1);
      expect(reply.approved).toBe(approved);
      expect(reply.delayMs).toBeGreaterThanOrEqual(min);
      expect(reply.delayMs).toBeLessThanOrEqual(max);
    }
  });

  it("aprovação confirma, recusa libera a vaga", async () => {
    const id = await createEvent(organizer, { lotacao: "3" });
    const { session } = await newParticipant(ctx.app);
    for (const suffix of ["0001", "0002", "7777"]) {
      expect(
        (await session.post(`/eventos/${id}/comprar`, { cartao: card(suffix) }))
          .status
      ).toBe(303);
    }
    await settled(id);
    expect((await tickets(id)).map((t) => t.status).sort()).toEqual([
      "confirmed",
      "declined",
      "declined",
    ]);
    expect(await eventArticle(id, session)).toContain("2 vagas disponíveis");
    const mine = await (await session.get("/meus-ingressos")).text();
    expect(mine).toContain("confirmado");
    expect(mine).toContain("recusado");
  });

  it.each([["123"], ["40000000000000011"], ["400000000000000a"], [""]])(
    "cartão %j é rejeitado sem criar ingresso",
    async (cartao) => {
      const id = await createEvent(organizer);
      const { session } = await newParticipant(ctx.app);
      expect(
        (await session.post(`/eventos/${id}/comprar`, { cartao })).status
      ).toBe(422);
      expect(await tickets(id)).toHaveLength(0);
    }
  );
});

describe("F03-C01, C03 e C04 (R05, R06, R07, R09)", () => {
  it("nasce pendente, ocupa vaga, esgota e aparece em Meus ingressos", async () => {
    const id = await createEvent(organizer, {
      nome: "Lotação Um",
      lotacao: "1",
    });
    const held = createApp({ sql: ctx.sql, gatewayDelayScale: HELD });
    const first = await newParticipant(held);
    const second = await newParticipant(ctx.app);
    const bought = await first.session.post(`/eventos/${id}/comprar`, {
      cartao: card("0003"),
    });
    expect(bought.headers.get("location")).toBe("/meus-ingressos");

    const [ticket] = await tickets(id);
    expect(ticket?.status).toBe("pending");
    const mine = await (await first.session.get("/meus-ingressos")).text();
    expect(mine).toContain("Lotação Um");
    expect(mine).toContain("pendente");
    expect(mine).toContain(ticket?.code);
    expect(
      await (await second.session.get("/meus-ingressos")).text()
    ).not.toContain(ticket?.code);

    expect(await eventArticle(id)).toContain("Ingressos esgotados");
    const refused = await second.session.post(`/eventos/${id}/comprar`, {
      cartao: card("0001"),
    });
    expect(refused.status).toBe(409);
    expect(await refused.text()).toContain("Ingressos esgotados");
    expect(await tickets(id)).toHaveLength(1);
    await releaseGateway(ctx.sql, id);
    await settled(id);
  });

  it("CF03-1: rascunho não é comprável e visitante precisa entrar", async () => {
    const id = await createEvent(
      organizer,
      { nome: "Rascunho Oculto" },
      { publish: false }
    );
    const { session } = await newParticipant(ctx.app);
    expect(
      (await session.post(`/eventos/${id}/comprar`, { cartao: card("0001") }))
        .status
    ).toBe(404);
    expect(await storefront()).not.toContain("Rascunho Oculto");
    const published = await createEvent(organizer);
    const visitor = await browser(ctx.app).post(
      `/eventos/${published}/comprar`,
      { cartao: card("0001") }
    );
    expect(visitor.headers.get("location")).toBe("/entrar");
    expect(await tickets(id)).toHaveLength(0);
  });

  it.each([1, 2, 3])(
    "rajada %i: 30 compras simultâneas, lotação 5, só 5 passam",
    async () => {
      const id = await createEvent(organizer, { lotacao: "5" });
      const results = await Promise.all(
        Array.from({ length: 30 }, (_, i) =>
          buyTicket(
            ctx.sql,
            {
              eventId: id,
              userId: null,
              buyerEmail: `c${i}@example.com`,
              cardNumber: card("0001"),
              channel: "partner",
            },
            0.05
          )
        )
      );
      expect(results.filter((r) => r.ok)).toHaveLength(5);
      expect(
        results.filter((r) => !r.ok && r.reason === "sold_out")
      ).toHaveLength(25);
      const rows = await tickets(id);
      expect(rows).toHaveLength(5);
      expect(new Set(rows.map((t) => t.code)).size).toBe(5);
      await settled(id);
    }
  );
});

describe("F03-C05 e CF03-2 (R03): lotação e preço", () => {
  it("não reduz abaixo das ocupadas; aumentar vale; preço novo só para compras novas", async () => {
    const id = await createEvent(organizer, { lotacao: "3", preco: "100,00" });
    const { session } = await newParticipant(ctx.app);
    await session.post(`/eventos/${id}/comprar`, { cartao: card("0001") });
    await session.post(`/eventos/${id}/comprar`, { cartao: card("0003") });

    const reduced = await organizer.post(
      `/organizador/eventos/${id}`,
      eventForm({ lotacao: "1" })
    );
    expect(reduced.status).toBe(422);
    expect(await reduced.text()).toContain("abaixo das 2 vagas ocupadas");

    const raised = await organizer.post(
      `/organizador/eventos/${id}`,
      eventForm({ lotacao: "4", preco: "150,00" })
    );
    expect(raised.status).toBe(303);
    await session.post(`/eventos/${id}/comprar`, { cartao: card("0001") });
    expect((await tickets(id)).map((t) => t.priceCents)).toEqual([
      10_000, 10_000, 15_000,
    ]);
    await settled(id);
  });
});
