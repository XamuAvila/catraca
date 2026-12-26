# Contrato F01 — Contas e acesso

## Pré-requisitos
Clone limpo no commit avaliado; `docker compose up -d --build --wait` (portas e nome do projeto ajustáveis com `WEB_PORT` e `COMPOSE_PROJECT_NAME`). POSTs de formulário via curl precisam do cabeçalho `Origin: $WEB`. Credenciais da seed no `compose.yaml`/README.

## Itens
1. **I1** — Entrar como organizador A, organizador B e participante da seed funciona (303 e cookie `sid` HttpOnly).
2. **I2** — Rodar a seed de novo (`docker compose exec app node apps/web/src/seed.ts`) termina com código 0 e não duplica usuários (`select email, count(*) from users group by email`).
3. **I3** — `POST /cadastro` válido cria participante, loga; `POST /sair` encerra (o cookie antigo deixa de valer); `POST /entrar` volta a entrar.
4. **I4** — Cadastro com e-mail já usado, e-mail mal formado ou senha curta é recusado com mensagem, sem criar usuário.
5. **I5** — Visitante em `/organizador` é mandado para `/entrar`; participante recebe 403.
6. **I6** — `POST /cadastro` com `role=organizer` extra ainda cria participante.
7. **I7** — `npm run gates` passa, incluindo `test/F01-contas.test.ts`.

## Mapeamento
| Critério | Itens |
|----------|-------|
| F01-C01 | I1, I2 |
| F01-C02 | I3, I4 |
| F01-C03 | I5, I6 |
