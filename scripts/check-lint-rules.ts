// Prova que as regras GritQL de arquitetura pegam as violações e deixam passar o permitido.
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const root = join(import.meta.dirname, "..");
const HTTP = "arquitetura: a camada http";
const BORDER = "arquitetura: importe outra feature";

const cases: [file: string, source: string, expected: string | null][] = [
  ["src/features/a/http/r.ts", "../data/q.ts", HTTP],
  ["src/features/a/http/r.ts", "../../../shared/db/client.ts", HTTP],
  ["src/features/a/http/r.ts", "../../b/domain/x.ts", BORDER],
  ["src/features/a/index.ts", "../b/data/x.ts", BORDER],
  ["src/app.ts", "./features/b/http/x.ts", BORDER],
  ["src/features/a/http/r.ts", "../../b/index.ts", null],
  ["src/features/a/http/r.ts", "../../../shared/db/types.ts", null],
  ["src/features/a/http/r.ts", "../domain/x.ts", null],
  ["src/features/a/domain/x.ts", "../data/q.ts", null],
];

const dir = await mkdtemp(join(tmpdir(), "catraca-lint-"));
try {
  await writeFile(
    join(dir, "biome.json"),
    JSON.stringify({
      plugins: ["http-sem-banco", "fronteira-de-feature"].map((name) =>
        join(root, "lint/grit", `${name}.grit`)
      ),
    })
  );
  const failures: string[] = [];
  for (const [index, [file, source, expected]] of cases.entries()) {
    const path = join(dir, String(index), file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(
      path,
      `import { x } from "${source}";\nexport const y = x;\n`
    );
    const run = spawnSync(
      join(root, "node_modules/.bin/biome"),
      ["lint", "--colors=off", `${index}`],
      { cwd: dir, encoding: "utf8" }
    );
    const output = `${run.stdout}${run.stderr}`;
    const found = [HTTP, BORDER].filter((message) => output.includes(message));
    const ok = expected ? found.includes(expected) : found.length === 0;
    if (!ok) {
      failures.push(
        `${file} importando ${source}: esperado ${expected}, veio [${found}]`
      );
    }
  }
  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(`regras de arquitetura: ${cases.length} casos ok`);
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
