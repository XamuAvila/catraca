// Onde as features da wave paralela se encontram: cancelamento x API, check-in e painel.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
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

const KEY = "chave-de-teste";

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

const api = (path: string, body?: object, on = app) =>
  on.request(`/api/partner${path}`, {
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
    headers: { "x-api-key": KEY },
  });
const buy = async (eventId: string, suffix: string, on = app) => {
  const response = await api(
    `/events/${eventId}/purchases`,
    { buyerEmail: "t@example.com", cardNumber: card(suffix) },
    on
  );
  return (await response.json()) as { ticketId: string; code: string };
};
const ticketStatus = async (id: string) =>
  ((await (await api(`/tickets/${id}`)).json()) as { status: string }).status;
/** Painel da página de gestão como { rótulo: valor }. */
const panel = async (eventId: string) => {
  const html = await (
    await organizer.get(`/organizador/eventos/${eventId}`)
  ).text();
  const pairs = [
    ...html.matchAll(/<dt>(?<label>[^<]+)<\/dt><dd>(?<value>[^<]+)<\/dd>/gu),
  ];
  return {
    html,
    numbers: Object.fromEntries(
      pairs.map((m) => [m.groups?.label, m.groups?.value])
    ),
  };
};

describe("cancelamento visto pela API, pelo check-in e pelo painel", () => {
  it("evento some da API, ingressos viram refunded/cancelled e o painel zera", async () => {
    const id = await createEvent(organizer, { lotacao: "5", preco: "50,00" });
    const held = createApp({
      sql: ctx.sql,
      gatewayDelayScale: HELD,
      partnerApiKey: KEY,
    });
    const slow = await buy(id, "0003", held);
    const fast = await buy(id, "0001");
    await until(
      async () => (await ticketStatus(fast.ticketId)) === "confirmed"
    );
    expect((await panel(id)).numbers.Receita).toBe("R$ 50,00");

    expect(
      (await organizer.post(`/organizador/eventos/${id}/cancelar`)).status
    ).toBe(303);

    const listed = (await (await api("/events")).json()) as { id: string }[];
    expect(listed.map((event) => event.id)).not.toContain(id);
    const refused = await api(`/events/${id}/purchases`, {
      buyerEmail: "t@example.com",
      cardNumber: card("0001"),
    });
    expect(refused.status).toBe(404);
    expect(await refused.json()).toEqual({ error: "event_not_available" });
    expect(await ticketStatus(fast.ticketId)).toBe("refunded");
    expect(await ticketStatus(slow.ticketId)).toBe("cancelled");
    // A resposta do gateway chega depois do cancelamento e não muda nada.
    await releaseGateway(ctx.sql, id);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(await ticketStatus(slow.ticketId)).toBe("cancelled");

    const { html, numbers } = await panel(id);
    expect(numbers).toEqual({
      Confirmados: "0",
      Pendentes: "0",
      "Check-ins": "0",
      "Vagas disponíveis": "0",
      Receita: "R$ 0,00",
      Estornados: "1",
    });
    expect(html).toContain("Evento cancelado");
    expect(html).not.toContain('name="codigo"');
    expect(html).not.toContain('name="nome"');
    const posted = await organizer.post(`/organizador/eventos/${id}/checkin`, {
      codigo: fast.code,
    });
    expect(posted.headers.get("location")).toContain("checkin=cancelled");
    expect(
      (await organizer.post(`/organizador/eventos/${id}`, eventForm())).status
    ).toBe(422);
  });

  it("compra pela vitrine e pela API contam no mesmo painel", async () => {
    const id = await createEvent(organizer, { lotacao: "3", preco: "20,00" });
    const { session } = await newParticipant(app);
    await session.post(`/eventos/${id}/comprar`, { cartao: card("0001") });
    const partner = await buy(id, "0001");
    await until(
      async () => (await ticketStatus(partner.ticketId)) === "confirmed"
    );
    await until(async () => (await panel(id)).numbers.Pendentes === "0");
    const { numbers } = await panel(id);
    expect(numbers.Confirmados).toBe("2");
    expect(numbers.Receita).toBe("R$ 40,00");
    expect(numbers["Vagas disponíveis"]).toBe("1");
  });
});

describe("byte nulo na entrada não vira erro 500", () => {
  it("no endereço responde 404", async () => {
    for (const response of [
      await organizer.get("/organizador/eventos/%00"),
      await organizer.post("/organizador/eventos/evt_%00/publicar"),
      await organizer.post("/organizador/eventos/%00/cancelar"),
      await organizer.post("/organizador/eventos/%00/checkin", { codigo: "A" }),
    ]) {
      expect(response.status).toBe(404);
    }
  });

  it("em campo de formulário é descartado", async () => {
    const signup = await browser(app).post("/cadastro", {
      nome: "Nu\u0000lo",
      email: "nu\u0000lo@example.com",
      senha: "segredo-123",
    });
    expect(signup.status).toBe(303);
    const created = await organizer.post(
      "/organizador/eventos",
      eventForm({ nome: "Sho\u0000w" })
    );
    expect(created.status).toBe(303);
    const login = await browser(app).login({
      email: "a\u0000@b.co",
      senha: "x",
    });
    expect(login.status).toBe(401);
  });
});

describe("correções da avaliação de F04", () => {
  const raw = (body: string, key: string | null) =>
    app.request("/api/partner/events/evt_x/purchases", {
      method: "POST",
      body,
      headers: key ? { "x-api-key": key } : {},
    });

  it("corpo grande: sem chave é 401; com chave é 422 invalid_request", async () => {
    const big = JSON.stringify({
      buyerEmail: "a@b.co",
      cardNumber: card("0001"),
      pad: "x".repeat(20_000),
    });
    const anonymous = await raw(big, null);
    expect(anonymous.status).toBe(401);
    expect(await anonymous.json()).toEqual({ error: "unauthorized" });
    const known = await raw(big, KEY);
    expect(known.status).toBe(422);
    expect(await known.json()).toEqual({ error: "invalid_request" });
  });

  it.each([
    "a@b..com",
    "a@.b.com",
    ".a@b.com",
    "a.@b.com",
    "a@b.com.",
    "a,b@c.com",
    "<a>@c.com",
    "a@-b.com",
    "a@b",
  ])("e-mail %s é recusado", async (buyerEmail) => {
    const response = await raw(
      JSON.stringify({ buyerEmail, cardNumber: card("0001") }),
      KEY
    );
    expect(response.status).toBe(422);
  });

  it.each([
    "ana@example.com",
    "ana.souza+show@mail.example.com.br",
    "joão@café.com",
    `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(50)}.com`,
  ])("e-mail %s é aceito", async (buyerEmail) => {
    const response = await raw(
      JSON.stringify({ buyerEmail, cardNumber: card("0001") }),
      KEY
    );
    expect(response.status).toBe(404);
  });

  it("evento que está sendo cancelado nunca aparece com vaga livre", async () => {
    for (let round = 0; round < 20; round += 1) {
      const id = await createEvent(organizer, { lotacao: "1" });
      await buy(id, "0001");
      // Listagens espalhadas em volta do commit do cancelamento.
      const reads = Array.from({ length: 30 }, async (_, i) => {
        await new Promise((resolve) => setTimeout(resolve, i));
        const events = (await (await api("/events")).json()) as {
          id: string;
          availableSeats: number;
        }[];
        return events.find((event) => event.id === id)?.availableSeats ?? 0;
      });
      await organizer.post(`/organizador/eventos/${id}/cancelar`);
      expect(new Set(await Promise.all(reads))).toEqual(new Set([0]));
    }
  });
});

describe("correções de defeitos apontados fora dos contratos", () => {
  it("painel aberto durante o cancelamento não mistura antes e depois", async () => {
    for (let round = 0; round < 20; round += 1) {
      const id = await createEvent(organizer, { lotacao: "1" });
      const ticket = await buy(id, "0001");
      await until(
        async () => (await ticketStatus(ticket.ticketId)) === "confirmed"
      );
      const reads = Array.from({ length: 12 }, async (_, i) => {
        await new Promise((resolve) => setTimeout(resolve, i));
        const { numbers } = await panel(id);
        return `${numbers["Vagas disponíveis"]}/${numbers.Estornados}`;
      });
      await organizer.post(`/organizador/eventos/${id}/cancelar`);
      // Antes: 0 vagas e 0 estornados. Depois: 0 vagas e 1 estornado.
      for (const read of await Promise.all(reads)) {
        expect(["0/0", "0/1"]).toContain(read);
      }
    }
  });

  it("preço aceita o formato que o produto exibe (12.345,67)", async () => {
    const id = await createEvent(organizer, { preco: "12.345,67" });
    const [event] =
      await ctx.sql`select price_cents as cents from events where id = ${id}`;
    expect(event?.cents).toBe(1_234_567);
  });

  it("entrar de novo encerra a sessão anterior e as telas de conta mostram quem está logado", async () => {
    const person = browser(app);
    await person.login({
      email: "participante@catraca.test",
      senha: "senha-participante1",
    });
    const first = person.cookie();
    await person.login(ORG_A);
    const old = await app.request("/meus-ingressos", {
      headers: { cookie: first },
    });
    expect(old.status).toBe(303);
    for (const path of ["/entrar", "/cadastro"]) {
      expect(await (await person.get(path)).text()).toContain("Organizador A");
    }
  });
});

describe("observações da avaliação de F03", () => {
  it("Meus ingressos lista do mais novo ao mais antigo, pela data da compra", async () => {
    const slow = await createEvent(organizer, { nome: "Primeiro (lento)" });
    const fast = await createEvent(organizer, { nome: "Segundo (rápido)" });
    const { session } = await newParticipant(app);
    await session.post(`/eventos/${slow}/comprar`, { cartao: card("0003") });
    await session.post(`/eventos/${fast}/comprar`, { cartao: card("0001") });
    const mine = await (await session.get("/meus-ingressos")).text();
    expect(mine.indexOf("Segundo (rápido)")).toBeLessThan(
      mine.indexOf("Primeiro (lento)")
    );
  });

  it("uma vaga só fica no singular", async () => {
    const id = await createEvent(organizer, {
      nome: "Última vaga",
      lotacao: "1",
    });
    const html = await (await app.request("/")).text();
    expect(html.split(`id="${id}"`)[1]?.split("</article>")[0]).toContain(
      "1 vaga disponível"
    );
  });
});

describe("observação da avaliação de F06", () => {
  it("republicar um cancelado diz por que foi recusado", async () => {
    const id = await createEvent(organizer);
    await organizer.post(`/organizador/eventos/${id}/cancelar`);
    const response = await organizer.post(
      `/organizador/eventos/${id}/publicar`
    );
    expect(response.status).toBe(422);
    expect(await response.text()).toContain("não pode ser republicado");
  });
});
