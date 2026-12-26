# Catraca

Venda de ingressos para eventos pequenos: vitrine, área do organizador e API de parceiros.

## Como rodar

Pré-requisitos: Linux ou macOS com Docker (com o plugin `compose`), Git e Node.js LTS (22.18 ou mais novo).

```sh
git clone https://github.com/XamuAvila/catraca.git && cd catraca
npm run up      # sobe Postgres e app já com a seed (docker compose up -d --build --wait)
npm run down    # derruba tudo o que a subida iniciou (os dados ficam no volume)
npm run gates   # tipos, lint e regras de arquitetura, knip, artefatos, testes e coleção Bruno
```

`up` e `down` não precisam de `npm install`. `gates` instala as dependências, cria um Postgres descartável e não depende da stack no ar. Porta 3000 ocupada? `WEB_PORT=3100 npm run up`. Para apagar os dados: `docker compose down -v`.

## Endereços

| Variável | Endereço |
|----------|----------|
| `$WEB` (produto) | http://localhost:3000 |
| `$API` (API de parceiros, rotas em `/api/partner`) | http://localhost:3000 |

## Credenciais

Contas criadas pela seed (só de demonstração):

| Quem | E-mail | Senha |
|------|--------|-------|
| Organizador A | `org.a@catraca.test` | `senha-org-a1` |
| Organizador B | `org.b@catraca.test` | `senha-org-b1` |
| Participante | `participante@catraca.test` | `senha-participante1` |

Chave de parceiro (`$KEY`, cabeçalho `X-Api-Key`): `catraca-parceiro-chave-demo`

```sh
curl -s -H "X-Api-Key: catraca-parceiro-chave-demo" http://localhost:3000/api/partner/events
```

Cartões do gateway simulado (16 dígitos, pelo final): `0001` aprova e `0002` recusa em 2–5 s; `0003` aprova e `0004` recusa em 30–40 s; qualquer outro recusa em 2–5 s. O status novo aparece ao recarregar a página.

## Mapa dos artefatos

| Artefato | Onde |
|----------|------|
| PRD (features, grafo, waves, critérios) | [agent_docs/prd.md](agent_docs/prd.md) |
| F01 Contas e acesso | [spec, plano, contrato e relatórios](agent_docs/features/F01-contas) |
| F02 Eventos e vitrine | [spec, plano, contrato e relatórios](agent_docs/features/F02-eventos) |
| F03 Compra, gateway e meus ingressos | [spec, plano, contrato e relatórios](agent_docs/features/F03-compras) |
| F04 API de parceiros | [spec, plano, contrato e relatórios](agent_docs/features/F04-api-parceiros) |
| F05 Check-in e painel | [spec, plano, contrato e relatórios](agent_docs/features/F05-checkin-painel) |
| F06 Cancelamento | [spec, plano, contrato e relatórios](agent_docs/features/F06-cancelamento) |
| Estado do projeto | [agent_docs/estado.json](agent_docs/estado.json) |
| Guia dos agentes | [AGENTS.md](AGENTS.md) |
| Decisões de arquitetura | [docs/adrs](docs/adrs) |
| PRs da wave paralela (W4) | [#1 API de parceiros](https://github.com/XamuAvila/catraca/pull/1) · [#2 check-in e painel](https://github.com/XamuAvila/catraca/pull/2) · [#3 cancelamento](https://github.com/XamuAvila/catraca/pull/3) |

## Decisões

### Stack

TypeScript de ponta a ponta no Node 24, que executa `.ts` direto (sem etapa de build). Hono com HTML renderizado no servidor: o produto é formulário e tabela, não precisa de JavaScript no navegador. PostgreSQL 17 com SQL escrito à mão (driver `postgres`), porque as garantias de lotação e cancelamento são do banco e ficam legíveis em SQL. Vitest, coleção Bruno, Biome (ultracite + GritQL) e knip nos gates. Estrutura de pastas em [ADR-001](docs/adrs/ADR-001-estrutura-de-pastas.md).

### R07: lotação sob concorrência

Cada compra roda numa transação que primeiro trava a linha do evento (`SELECT … FOR UPDATE`), depois conta os ingressos `pending` e `confirmed` e só então insere. Compras do mesmo evento passam uma de cada vez; eventos diferentes não se bloqueiam. Não há contador paralelo que possa divergir. Edição de lotação e cancelamento usam a mesma trava. A prova é a rajada de 30 compras simultâneas em lotação 5 (Vitest e Bruno); sem a trava o mesmo teste vende de 9 a 11 ingressos.

### Resposta assíncrona do gateway

Na compra, o simulador decide o resultado e o instante da resposta, gravados no ingresso (o número do cartão não é guardado). A compra responde na hora com `pending`. Um laço no processo do app aplica, a cada 250 ms, as respostas vencidas, só em ingressos ainda `pending`: reiniciar o app não perde compra, e resposta que chega depois de um cancelamento não muda nada. `GATEWAY_DELAY_SCALE` encurta os atrasos apenas com `NODE_ENV=test`.

### Como a avaliação foi isolada do implementador

Cada feature foi avaliada por um subagente novo, de contexto vazio, que não escreveu o código. Ele recebeu só o commit, o contrato e as credenciais públicas, trabalhou num clone limpo com a própria stack (projeto compose e porta separados) e escreveu o relatório, commitado sem edição. Cada relatório registra data, commit, ferramenta, modelo e o veredito por item com evidência; reprovação gera correção e um relatório novo.
