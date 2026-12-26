import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  browser,
  createEvent,
  eventForm,
  inDays,
  ORG_A,
  ORG_B,
  PARTICIPANT,
  startTestApp,
} from "./helpers.ts";

let ctx: Awaited<ReturnType<typeof startTestApp>>;
let a: ReturnType<typeof browser>;
let b: ReturnType<typeof browser>;
beforeAll(async () => {
  ctx = await startTestApp();
  a = browser(ctx.app);
  b = browser(ctx.app);
  await a.login(ORG_A);
  await b.login(ORG_B);
});
afterAll(async () => {
  await ctx.stop();
});

const text = async (response: Response | Promise<Response>) =>
  (await response).text();
const count = async () => (await ctx.sql`select 1 from events`).length;

describe("F02-C01 (R01): validação", () => {
  it.each([
    ["data de ontem", { inicio: inDays(-1) }],
    ["lotação zero", { lotacao: "0" }],
    ["lotação quebrada", { lotacao: "1.5" }],
    ["preço zero", { preco: "0" }],
    ["preço inválido", { preco: "dez" }],
    ["nome vazio", { nome: "  " }],
    ["local vazio", { local: "" }],
    ["data impossível", { inicio: "2099-02-31T20:00" }],
  ])("recusa %s", async (_caso, overrides) => {
    const before = await count();
    const response = await a.post("/organizador/eventos", eventForm(overrides));
    expect(response.status).toBe(422);
    expect(await count()).toBe(before);
  });

  it("recusa editar para uma data passada", async () => {
    const id = await createEvent(a);
    const response = await a.post(
      `/organizador/eventos/${id}`,
      eventForm({ inicio: inDays(-1) })
    );
    expect(response.status).toBe(422);
    expect(await text(response)).toContain("precisa estar no futuro");
  });
});

describe("F02-C02 e C03 (R02, R04): rascunho, publicação e página de gestão", () => {
  it("rascunho fica fora da vitrine; publicado aparece; edição persiste", async () => {
    const id = await createEvent(
      a,
      { nome: "Oficina Secreta", preco: "59.9" },
      { publish: false }
    );
    expect(await text(ctx.app.request("/"))).not.toContain("Oficina Secreta");
    expect(await text(a.get(`/organizador/eventos/${id}`))).toContain(
      "Rascunho"
    );

    expect((await a.post(`/organizador/eventos/${id}/publicar`)).status).toBe(
      303
    );
    const home = await text(ctx.app.request("/"));
    expect(home).toContain("Oficina Secreta");
    expect(home).toContain("R$ 59,90");

    const edited = eventForm({
      nome: "Oficina Aberta",
      lotacao: "8",
      preco: "70",
    });
    expect((await a.post(`/organizador/eventos/${id}`, edited)).status).toBe(
      303
    );
    const page = await text(a.get(`/organizador/eventos/${id}`));
    expect(page).toContain("Oficina Aberta");
    expect(page).toContain('value="8"');
    expect(page).toContain('value="70,00"');
    expect(page).toContain(`value="${edited.inicio}"`);
  });
});

describe("F02-C04 e CF01-1 (R13): posse", () => {
  it("B não vê o evento de A nem pelo endereço; participante e visitante não entram", async () => {
    const id = await createEvent(a, { nome: "Só da Ana", preco: "123,45" });
    expect(await text(a.get("/organizador"))).toContain("Só da Ana");
    expect(await text(b.get("/organizador"))).not.toContain("Só da Ana");

    for (const response of [
      await b.get(`/organizador/eventos/${id}`),
      await b.post(
        `/organizador/eventos/${id}`,
        eventForm({ nome: "Invadido" })
      ),
      await b.post(`/organizador/eventos/${id}/publicar`),
    ]) {
      expect(response.status).toBe(404);
      const body = await response.text();
      expect(body).not.toContain("Só da Ana");
      expect(body).not.toContain("123,45");
    }
    expect(
      (await ctx.sql`select 1 from events where name = 'Invadido'`).length
    ).toBe(0);

    const participant = browser(ctx.app);
    await participant.login(PARTICIPANT);
    expect((await participant.get(`/organizador/eventos/${id}`)).status).toBe(
      403
    );
    expect((await ctx.app.request(`/organizador/eventos/${id}`)).status).toBe(
      303
    );
  });
});
