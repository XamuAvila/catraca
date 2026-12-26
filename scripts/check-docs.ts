// Checagens determinísticas dos artefatos: Markdown, PRD, contratos, estado e relatórios.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const git = (...args: string[]) =>
  spawnSync("git", args, { cwd: root, encoding: "utf8" }).stdout.trim();
const errors: string[] = [];
const check = (ok: unknown, message: string) => {
  if (!ok) {
    errors.push(message);
  }
};

// Markdown: nada solto fora dos lugares permitidos.
const markdown = git(
  "ls-files",
  "--cached",
  "--others",
  "--exclude-standard",
  "*.md"
)
  .split("\n")
  .filter(Boolean);
for (const file of markdown) {
  check(
    ["README.md", "AGENTS.md"].includes(file) ||
      /^(docs\/(adrs|rfcs)|agent_docs)\//u.test(file),
    `Markdown fora do lugar: ${file}`
  );
  check(
    !file.endsWith("CLAUDE.md"),
    "Não crie CLAUDE.md: a porta de entrada é o AGENTS.md"
  );
}

// PRD: features, regras citadas, arestas com critério cross-feature.
const prd = read("agent_docs/prd.md");
const features = new Set(
  [...prd.matchAll(/^\| (F\d\d) \|/gmu)].map((m) => m[1] as string)
);
const criteria = [...prd.matchAll(/^- \*\*((F\d\d)-C\d\d)\*\*/gmu)];
const cross = [...prd.matchAll(/^- \*\*(CF\d\d-\d)\*\* \((F\d\d)→(F\d\d)/gmu)];
const criteriaLines = prd
  .split("\n")
  .filter((line) => /^- \*\*C?F\d\d-/u.test(line));
check(features.size >= 5, "PRD precisa de pelo menos 5 features");
for (let rule = 1; rule <= 13; rule += 1) {
  const id = `R${String(rule).padStart(2, "0")}`;
  check(
    criteriaLines.some((line) => line.includes(id)),
    `${id} sem critério no PRD`
  );
}
const edges = [...prd.matchAll(/(F\d\d) --> (F\d\d)/gu)].map(
  (m) => `${m[1]}→${m[2]}`
);
check(edges.length > 0, "PRD sem grafo");
for (const edge of edges) {
  check(
    cross.some((m) => `${m[2]}→${m[3]}` === edge),
    `aresta ${edge} sem critério cross-feature`
  );
}
check(/^## Fora de escopo/mu.test(prd), "PRD sem seção de fora de escopo");

// Specs, planos e contratos: cada critério mapeado.
const featureDirs = readdirSync(join(root, "agent_docs/features"));
const mapped = new Set<string>();
for (const id of features) {
  const dir = featureDirs.find((name) => name.startsWith(`${id}-`));
  if (!dir) {
    errors.push(`${id} sem pasta em agent_docs/features`);
    continue;
  }
  for (const file of ["spec.md", "plano.md", "contrato.md"]) {
    check(
      existsSync(join(root, "agent_docs/features", dir, file)),
      `${dir}/${file} ausente`
    );
  }
  const contract = read(`agent_docs/features/${dir}/contrato.md`);
  for (const match of contract.matchAll(
    /^\| (C?F\d\d-C?\d+)\s*\|[^|]*I\d/gmu
  )) {
    mapped.add(match[1] as string);
  }
}
for (const [, id] of [...criteria, ...cross]) {
  check(
    mapped.has(id as string),
    `${id} fora do mapeamento de todos os contratos`
  );
}

// Relatórios: um commit só cada (nunca editados depois).
for (const dir of featureDirs) {
  const reports = join(root, "agent_docs/features", dir, "relatorios");
  if (!existsSync(reports)) {
    continue;
  }
  for (const name of readdirSync(reports)) {
    const path = `agent_docs/features/${dir}/relatorios/${name}`;
    const commits = git("log", "--format=%h", "--", path)
      .split("\n")
      .filter(Boolean);
    check(commits.length <= 1, `relatório alterado depois do commit: ${path}`);
  }
}

// Estado: caminhos existem e "concluida" exige relatório aprovado.
if (existsSync(join(root, "agent_docs/estado.json"))) {
  const state = JSON.parse(read("agent_docs/estado.json")) as {
    features: { id: string; status: string; relatorio: string | null }[];
  };
  check(
    [...features].every((id) => state.features.some((f) => f.id === id)),
    "estado.json não lista todas as features"
  );
  for (const feature of state.features) {
    if (feature.relatorio) {
      check(
        existsSync(join(root, feature.relatorio)),
        `${feature.id}: relatório não existe`
      );
    }
    if (feature.status === "concluida") {
      check(
        feature.relatorio &&
          existsSync(join(root, feature.relatorio)) &&
          /^Resultado: APROVADO\s*$/mu.test(read(feature.relatorio)),
        `${feature.id}: concluída sem relatório aprovado`
      );
    }
  }
} else {
  errors.push("agent_docs/estado.json ausente");
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(
    `artefatos: ok (${features.size} features, ${criteria.length + cross.length} critérios)`
  );
}
