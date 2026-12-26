import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { buyTicket } from "../src/features/compras/index.ts";
import {
  browser,
  card,
  createEvent,
  eventForm,
  HELD,
  newParticipant,
  ORG_A,
  ORG_B,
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

const manage = async (id: string) =>
  (await organizer.get(`/organizador/eventos/${id}`)).text();
const cancel = (id: string, session = organizer) =>
  session.post(`/organizador/eventos/${id}/cancelar`);
const statuses = async (eventId: string) =>
  (
    await ctx.sql<{ status: string }[]>`
      select status from tickets where event_id = ${eventId} order by status`
  ).map((t) => t.status);
const eventRow = async (id: string) => {
  const [row] = await ctx.sql`select * from events where id = ${id}`;
  return row;
};
const confirmed = (eventId: string) =>
  until(async () => (await statuses(eventId)).includes("confirmed"));
/** Passou da hora de todas as respostas do gateway, com folga para a liquidação. */
const gatewayReplied = (eventId: string) =>
  until(async () => {
    const waiting = await ctx.sql`
      select 1 from tickets where event_id = ${eventId}
      and gateway_reply_at > now() - interval '200 milliseconds'`;
    return waiting.length === 0;
  });
const purchase = (eventId: string, suffix: string, delayScale = 0.05) =>
  buyTicket(
    ctx.sql,
    {
      eventId,
      userId: null,
      buyerEmail: "p@example.com",
      cardNumber: card(suffix),
      channel: "partner",
    },
    delayScale
  );

describe("F06-C01 (R11): só evento publicado do próprio dono é cancelado", () => {
  it("gestão de publicado oferece cancelar; rascunho não, e o POST é recusado", async () => {
    const published = await createEvent(organizer);
    expect(await manage(published)).toContain(
      `action="/organizador/eventos/${published}/cancelar"`
    );

    const draft = await createEvent(organizer, {}, { publish: false });
    expect(await manage(draft)).not.toContain("/cancelar");
    const refused = await cancel(draft);
    expect(refused.status).toBe(422);
    expect(await refused.text()).toContain("Só evento publicado");
    expect((await eventRow(draft))?.cancelled_at).toBeNull();
  });

  it("outro organizador, participante e visitante não cancelam", async () => {
    const id = await createEvent(organizer);
    await purchase(id, "0001");
    await confirmed(id);
    const other = browser(ctx.app);
    await other.login(ORG_B);
    expect((await cancel(id, other)).status).toBe(404);
    const { session } = await newParticipant(ctx.app);
    expect((await cancel(id, session)).status).toBe(403);
    const visitor = await cancel(id, browser(ctx.app));
    expect(visitor.headers.get("location")).toBe("/entrar");
    expect((await cancel("evt_inexistente")).status).toBe(404);
    expect((await eventRow(id))?.cancelled_at).toBeNull();
    expect(await statuses(id)).toEqual(["confirmed"]);
  });

  it("cancelado não é editado, republicado nem cancelado de novo", async () => {
    const id = await createEvent(organizer, { nome: "Sem Volta" });
    await purchase(id, "0001");
    await confirmed(id);
    const done = await cancel(id);
    expect(done.status).toBe(303);
    expect(done.headers.get("location")).toBe(`/organizador/eventos/${id}`);

    const page = await manage(id);
    expect(page).toContain("Cancelado");
    expect(page).not.toContain(`action="/organizador/eventos/${id}"`);
    expect(page).not.toContain("/publicar");
    expect(page).not.toContain("/cancelar");

    const before = await eventRow(id);
    const edit = await organizer.post(
      `/organizador/eventos/${id}`,
      eventForm({ nome: "Voltou" })
    );
    expect(edit.status).toBe(422);
    const publish = await organizer.post(`/organizador/eventos/${id}/publicar`);
    expect(publish.status).toBe(422);
    const again = await cancel(id);
    expect(again.status).toBe(422);
    expect(await again.text()).toContain("já está cancelado");
    expect(await eventRow(id)).toEqual(before);
    expect(await statuses(id)).toEqual(["refunded"]);
  });
});

describe("F06-C02 (R02, R05, R11): cancelado sai de venda", () => {
  it("some da vitrine, não vende e não tem vaga", async () => {
    const id = await createEvent(organizer, {
      nome: "Noite Cancelada",
      lotacao: "5",
    });
    const { session } = await newParticipant(ctx.app);
    expect(await (await session.get("/")).text()).toContain("Noite Cancelada");

    await cancel(id);

    expect(await (await session.get("/")).text()).not.toContain(
      "Noite Cancelada"
    );
    const web = await session.post(`/eventos/${id}/comprar`, {
      cartao: card("0001"),
    });
    expect(web.status).toBe(404);
    expect(await purchase(id, "0001")).toEqual({
      ok: false,
      reason: "event_not_available",
    });
    expect(await statuses(id)).toEqual([]);
  });
});

describe("F06-C03 (R11): estorno, cancelamento e resposta atrasada", () => {
  it("confirmado vira estornado, pendente vira cancelado e assim ficam", async () => {
    const id = await createEvent(organizer, { lotacao: "5" });
    const held = createApp({ sql: ctx.sql, gatewayDelayScale: HELD });
    const { session } = await newParticipant(held);
    const buy = (suffix: string) =>
      session.post(`/eventos/${id}/comprar`, { cartao: card(suffix) });
    await buy("0002");
    await buy("0001");
    await releaseGateway(ctx.sql, id);
    await until(async () => {
      const now = await statuses(id);
      return now.includes("confirmed") && now.includes("declined");
    });
    await buy("0003");
    await buy("0004");
    expect(await statuses(id)).toEqual([
      "confirmed",
      "declined",
      "pending",
      "pending",
    ]);

    await cancel(id);

    const expected = ["cancelled", "cancelled", "declined", "refunded"];
    expect(await statuses(id)).toEqual(expected);
    const mine = await (await session.get("/meus-ingressos")).text();
    expect(mine).toContain("estornado");
    expect(mine).toContain("cancelado");
    expect(mine).not.toContain("pendente");

    await releaseGateway(ctx.sql, id);
    await gatewayReplied(id);
    expect(await statuses(id)).toEqual(expected);
  });

  // Liquidação e cancelamento atualizam os mesmos ingressos: se os dois esperarem um pelo
  // outro em ordens diferentes, o Postgres aborta um deles e o cancelamento pode falhar.
  it("liquidação não fica esperando ingresso travado por outra transação", async () => {
    const id = await createEvent(organizer, { lotacao: "5" });
    await purchase(id, "0001", 1);
    await purchase(id, "0001", 1);
    // Mesmo vencimento para os dois: é uma única leva de respostas do gateway.
    await ctx.sql`
      update tickets set gateway_reply_at = now() + interval '300 milliseconds'
      where event_id = ${id}`;
    await ctx.sql.begin(async (tx) => {
      await tx`select 1 from tickets where event_id = ${id} limit 1 for update`;
      // O outro ingresso é liquidado mesmo com este ainda travado.
      await confirmed(id);
    });
    await until(
      async () => (await statuses(id)).join() === "confirmed,confirmed"
    );
  });

  it.each([1, 2, 3, 4, 5])(
    "rodada %i: compras e liquidação concorrentes não deixam ingresso vivo",
    async (round) => {
      const id = await createEvent(organizer, { lotacao: "200" });
      // Atraso zero: as respostas vencem enquanto o cancelamento acontece.
      const early = await Promise.all(
        Array.from({ length: 30 }, () => purchase(id, "0001", 0))
      );
      expect(early.every((r) => r.ok)).toBe(true);

      const wave = () =>
        Array.from({ length: 15 }, (_, i) =>
          purchase(id, i % 3 === 0 ? "0003" : "0001", i % 2 === 0 ? 0 : 0.05)
        );
      const before = wave();
      // Cada rodada entra num ponto diferente da fila de compras.
      await Promise.all(before.slice(0, (round - 1) * 3));
      const cancelled = cancel(id);
      const [response, ...results] = await Promise.all([
        cancelled,
        ...before,
        ...wave(),
      ]);

      expect(response.status).toBe(303);
      for (const result of results) {
        expect(result.ok || result.reason === "event_not_available").toBe(true);
      }
      await gatewayReplied(id);
      const final = await statuses(id);
      expect(final).toHaveLength(
        early.length + results.filter((r) => r.ok).length
      );
      expect(final.filter((s) => s === "pending" || s === "confirmed")).toEqual(
        []
      );
    }
  );
});
