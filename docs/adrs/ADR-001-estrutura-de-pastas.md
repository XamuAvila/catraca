# ADR-001: estrutura de pastas

- Status: aceito
- Data: 2026-12-26

## Contexto

O produto é um só (vitrine, área do organizador e API de parceiros) e precisa subir com um comando numa máquina com Docker, Git e Node LTS. As features são implementadas por agentes diferentes, inclusive em paralelo, então cada uma precisa de um lugar próprio e de uma fronteira verificável por máquina.

## Decisão

Monorepo com npm workspaces e um único app (`apps/web`). Não há `packages/`: nada é compartilhado entre apps porque só existe um.

```
apps/web/
  src/
    main.ts                sobe o servidor (migração, seed, worker do gateway)
    app.ts                 composição: único lugar que liga as features entre si
    shared/                banco (cliente, migrações) e HTML/formatação
    features/<feature>/
      index.ts             o que a feature PROVÊ (única porta de entrada para as outras)
      http/                rotas e telas; não acessa o banco
      domain/              regras e casos de uso
      data/                SQL
  test/                    testes por feature (FNN-*.test.ts)
bruno/                     coleção de API (passos do fluxo do avaliador)
lint/grit/                 regras de arquitetura
scripts/                   gates e checagens
agent_docs/                PRD, specs, planos, contratos, relatórios e estado
docs/adrs/                 decisões
```

Dependências apontam `http → domain → data`. `shared/db` só é importado por `data/`, `domain/` (para abrir transação), `app.ts` e `main.ts`.

## Consequências

- Uma feature nova acrescenta uma pasta, uma migração SQL própria e poucas linhas em `app.ts`; o conflito esperado numa wave paralela fica restrito a esse arquivo.
- As duas fronteiras (`http` sem banco; feature só importa o `index.ts` de outra) são plugins GritQL do Biome em `lint/grit/`.
- Node 24 executa os `.ts` direto (type stripping): não há build. Por isso as telas usam `hono/html` (template literal) e não JSX.
