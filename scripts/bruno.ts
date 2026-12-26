// Sobe o app num banco descartável, com o gateway acelerado, e roda a coleção Bruno contra ele.
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import postgres from "postgres";

const adminUrl = process.env.TEST_DATABASE_URL;
if (!adminUrl) {
  throw new Error("TEST_DATABASE_URL ausente: rode `npm run gates`.");
}

const root = join(import.meta.dirname, "..");
const database = `bruno_${randomBytes(4).toString("hex")}`;
const databaseUrl = new URL(adminUrl);
databaseUrl.pathname = `/${database}`;

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() =>
        resolve(typeof address === "object" && address ? address.port : 0)
      );
    });
  });

const admin = postgres(adminUrl);
await admin.unsafe(`create database ${database}`);
const port = await freePort();
const app = spawn(process.execPath, [join(root, "apps/web/src/main.ts")], {
  env: {
    ...process.env,
    NODE_ENV: "test",
    GATEWAY_DELAY_SCALE: "0.2",
    DATABASE_URL: databaseUrl.href,
    PORT: String(port),
  },
  stdio: "inherit",
});

let status = 1;
try {
  const baseUrl = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const ok = await fetch(`${baseUrl}/saude`).then(
      (r) => r.ok,
      () => false
    );
    if (ok) {
      break;
    }
    await sleep(100);
  }
  const bru = spawnSync(
    join(root, "node_modules/.bin/bru"),
    ["run", "-r", "--env", "teste", "--env-var", `baseUrl=${baseUrl}`],
    { cwd: join(root, "bruno"), stdio: "inherit" }
  );
  status = bru.status ?? 1;
} finally {
  app.kill();
  await admin.unsafe(`drop database ${database} with (force)`);
  await admin.end();
}
process.exitCode = status;
