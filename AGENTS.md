# Catraca — guia para agentes

Venda de ingressos para eventos pequenos: vitrine, área do organizador e API de parceiros.

## Comandos

```sh
npm run up      # sobe banco e app com a seed (docker compose up -d --build --wait)
npm run down    # derruba tudo o que a subida iniciou
npm run gates   # tipos, lint + GritQL, knip, artefatos, testes e coleção Bruno
```

`gates` cria um Postgres descartável; não precisa da stack no ar. Para rodar um teste só, exporte `TEST_DATABASE_URL` para um Postgres seu e use `npx vitest run <arquivo>`.

## Regras do projeto

- Camadas por feature: `http → domain → data`. `http` não acessa o banco.
- Outra feature só pelo `index.ts` dela. Ligações entre features ficam em `apps/web/src/app.ts`.
- A tabela `events` é de `eventos`; a `tickets`, de `compras`. Migração nova é arquivo novo: nunca edite uma já aplicada.
- Lotação (R07): toda mudança de vagas trava a linha do evento (`FOR UPDATE`) na mesma transação.
- Atraso do gateway só é reduzido com `NODE_ENV=test`.
- Quem implementa não avalia; relatório de avaliação não é editado depois do commit.
- Commits pequenos, Conventional Commits em português.
- Sem `.md` fora de `README.md`, `AGENTS.md`, `docs/` e `agent_docs/`.

## Mapa dos artefatos

| O quê | Onde |
|-------|------|
| PRD (features, grafo, waves, critérios) | `agent_docs/prd.md` |
| Spec, plano, contrato e relatórios por feature | `agent_docs/features/F0x-*/` |
| Estado do projeto | `agent_docs/estado.json` |
| Decisões | `docs/adrs/` |
| Código | `apps/web/src/` |
| Testes e coleção de API | `apps/web/test/`, `bruno/` |
| Regras de arquitetura e gates | `lint/grit/`, `scripts/` |
