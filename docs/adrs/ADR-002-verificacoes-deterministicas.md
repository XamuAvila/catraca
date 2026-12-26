# ADR-002: verificações determinísticas

- Status: aceito
- Data: 2026-12-26

## Contexto

Regras que uma máquina consegue conferir não devem depender de o agente lembrar delas nem de o avaliador notar. Cada uma ganha uma ferramenta e todas rodam em um comando: `npm run gates`.

## Decisão

| Regra | Ferramenta |
|-------|------------|
| Tipos (`strict`, `noUncheckedIndexedAccess`, só sintaxe apagável) | `tsc --noEmit` |
| Formatação e defeitos comuns (preset ultracite) | Biome |
| Camada `http` não acessa o banco | plugin GritQL `lint/grit/http-sem-banco.grit` |
| Feature só importa o `index.ts` de outra | plugin GritQL `lint/grit/fronteira-de-feature.grit` |
| As duas regras acima pegam violações de verdade | `scripts/check-lint-rules.ts` |
| Arquivo, export e dependência sem uso | knip |
| R01 a R13: validações, compra, gateway, check-in, cancelamento, painel, posse | Vitest contra Postgres real (`apps/web/test`) |
| R07 sob concorrência | rajada de 30 compras repetida, em Vitest e Bruno |
| Contrato fixo da API e passos 6, 7, 8, 13, 15 e 16 | coleção Bruno (`scripts/bruno.ts`) |
| Sem `.md` solto, sem `CLAUDE.md`; R01–R13 citadas; aresta com critério cross-feature; critério mapeado em contrato; relatório com um commit só; `estado.json` coerente | `scripts/check-docs.ts` |
| Autoria dos commits e ausência de atribuição de IA | hook `commit-msg` local (fora do repositório) |

Sem Ruff, import-linter ou ESLint: não há Python e o projeto não usa ESLint. Sem evals de LLM: o produto não chama modelo.

## Consequências

- Os gates precisam de Docker (Postgres descartável) e Node ≥ 22.18 no host.
- A verificação de relatórios depende do histórico do git (clone completo).
