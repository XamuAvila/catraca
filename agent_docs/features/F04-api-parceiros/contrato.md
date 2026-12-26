# Contrato F04 — API de parceiros

## Pré-requisitos
Stack no ar; eventos criados pela área do organizador (contas da seed); `$KEY` do README.

## Itens
1. **I1** — As três rotas sem `X-Api-Key` e com chave errada respondem 401 `{"error":"unauthorized"}`.
2. **I2** — `GET /api/partner/events` traz só publicados e não cancelados, com exatamente `id`, `name`, `startsAt` (ISO com offset), `priceCents`, `availableSeats`; rascunho não aparece.
3. **I3** — `POST …/purchases` válido responde 202 `{ticketId, code, status:"pending"}`.
4. **I4** — Corpo inválido (campo faltando, e-mail ruim, `cardNumber:"123"`, JSON quebrado) → 422 `invalid_request`, mesmo em evento inexistente; evento inexistente/rascunho → 404 `event_not_available`; sem vaga → 409 `sold_out`.
5. **I5** — 30 POSTs simultâneos (`xargs -P 30`) em evento novo de lotação 5 → exatamente 5×202 e 25×409; repetir em outro evento novo.
6. **I6** — `GET /api/partner/tickets/{id}` devolve `ticketId, code, eventId, status, checkedIn` de um ingresso da API e de um da vitrine; id inexistente → 404 `ticket_not_found`.
7. **I7** — Compra pela API esgota a vitrine (mensagem `Ingressos esgotados`) e compra pela vitrine reduz `availableSeats`.
8. **I8** — Depois de integrado F06: evento cancelado some da lista e a compra responde 404 `event_not_available`.
9. **I9** — `npm run gates` passa, incluindo a coleção `bruno/`.

## Mapeamento
| Critério | Itens |
|----------|-------|
| F04-C01 | I1 |
| F04-C02 | I2, I8 |
| F04-C03 | I3, I4, I5 |
| F04-C04 | I6 |
| CF04-1 | I2 |
| CF05-1 | I6, I7 |
