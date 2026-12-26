import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AppEnv } from "../src/features/contas/index.ts";
import {
  requireRole,
  seedUsers,
  sessionMiddleware,
} from "../src/features/contas/index.ts";
import { browser, ORG_A, PARTICIPANT, startTestApp } from "./helpers.ts";

let ctx: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  ctx = await startTestApp();
});
afterAll(async () => {
  await ctx.stop();
});

const users = () =>
  ctx.sql<
    { email: string; role: string }[]
  >`select email, role from users order by email`;

describe("F01-C01: seed", () => {
  it("cria 2 organizadores e 1 participante e repete sem erro nem duplicar", async () => {
    await seedUsers(ctx.sql);
    const rows = await users();
    expect(rows.map((u) => u.role).sort()).toEqual([
      "organizer",
      "organizer",
      "participant",
    ]);
  });

  it("as contas da seed entram", async () => {
    const res = await browser(ctx.app).login(ORG_A);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/organizador");
    expect(res.headers.get("set-cookie")).toContain("HttpOnly");
    expect((await browser(ctx.app).login(PARTICIPANT)).status).toBe(303);
  });
});

describe("F01-C02: participante", () => {
  const nova = {
    nome: "Carla",
    email: "Carla@Example.com",
    senha: "segredo-123",
  };

  it("cadastra, fica logado, sai e entra de novo", async () => {
    const carla = browser(ctx.app);
    expect((await carla.post("/cadastro", nova)).status).toBe(303);
    expect(await (await carla.get("/")).text()).toContain("Carla");
    const antigo = carla.cookie();
    await carla.post("/sair");
    const comCookieAntigo = await ctx.app.request("/", {
      headers: { cookie: antigo },
    });
    expect(await comCookieAntigo.text()).not.toContain("Carla");
    expect(
      (await carla.login({ email: "carla@example.com", senha: nova.senha }))
        .status
    ).toBe(303);
  });

  it("recusa e-mail repetido, e-mail ruim, senha curta e senha errada", async () => {
    const antes = (await users()).length;
    for (const form of [
      nova,
      { ...nova, email: "sem-arroba" },
      { ...nova, email: "outra@example.com", senha: "curta" },
      { ...nova, email: "outra@example.com", nome: " " },
    ]) {
      expect((await browser(ctx.app).post("/cadastro", form)).status).toBe(422);
    }
    expect((await users()).length).toBe(antes);
    expect(
      (await browser(ctx.app).login({ ...PARTICIPANT, senha: "errada-123" }))
        .status
    ).toBe(401);
  });

  it("recusa POST de outra origem", async () => {
    const res = await ctx.app.request("/entrar", {
      method: "POST",
      body: new URLSearchParams(PARTICIPANT).toString(),
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        origin: "http://evil.test",
      },
    });
    expect(res.status).toBe(403);
  });
});

describe("F01-C03: papéis", () => {
  const probe = () => {
    const app = new Hono<AppEnv>();
    app.use(sessionMiddleware(ctx.sql));
    app.get("/so-organizador", requireRole("organizer"), (c) => c.text("área"));
    return app;
  };

  it("visitante vai para /entrar, participante recebe 403, organizador passa", async () => {
    const app = probe();
    const visitante = await app.request("/so-organizador");
    expect(visitante.status).toBe(303);
    expect(visitante.headers.get("location")).toBe("/entrar");
    for (const [who, status] of [
      [PARTICIPANT, 403],
      [ORG_A, 200],
    ] as const) {
      const session = browser(ctx.app);
      await session.login(who);
      const res = await app.request("/so-organizador", {
        headers: { cookie: session.cookie() },
      });
      expect(res.status).toBe(status);
    }
  });

  it("o cadastro ignora o papel enviado", async () => {
    await browser(ctx.app).post("/cadastro", {
      nome: "Eva",
      email: "eva@example.com",
      senha: "segredo-123",
      role: "organizer",
    });
    const [eva] =
      await ctx.sql`select role from users where email = 'eva@example.com'`;
    expect(eva?.role).toBe("participant");
  });
});
