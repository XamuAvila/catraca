# Spec F04 — API de parceiros

## Decisões
- Sub-app Hono montado em `/api/partner`. Middleware de chave em **todas** as rotas, comparando SHA-256 da chave com `timingSafeEqual`. Chave em `PARTNER_API_KEY` (valor de demonstração no `compose.yaml` e README).
- Sem sessão e sem CSRF: a chave é a autenticação.
- Ordem dos erros da compra: chave (401) → corpo (422) → evento (404) → vaga (409). Corpo: JSON com `buyerEmail` (string com formato de e-mail) e `cardNumber` (string de 16 dígitos); JSON ilegível também é 422, assim como corpo acima de 16 KB. A chave é conferida antes de o corpo ser lido. O e-mail tem até 254 caracteres.
- A compra reusa `buyTicket` de F03 (mesma trava, mesma lotação) com `channel: 'partner'` e sem `user_id`.
- `startsAt` em ISO 8601 com `-03:00`.
- A rota só traduz HTTP ⇄ domínio; nenhuma regra de compra é reimplementada.

## Contrato fixo
`GET /api/partner/events` → 200 lista; `POST /api/partner/events/{eventId}/purchases` → 202; `GET /api/partner/tickets/{ticketId}` → 200 | 404 `ticket_not_found`.

## Provê
Rotas da API; coleção Bruno dos passos 6, 7, 8, 15 e 16.
