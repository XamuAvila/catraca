# Spec F03 — Compra, gateway e meus ingressos

## Dados (migração `003_compras.sql`)
`tickets(id tkt_…, event_id, user_id nulo para parceiro, buyer_email, code único, price_cents, channel web|partner, status, checked_in_at, gateway_approved, gateway_reply_at)`.

## R07: lotação sob concorrência
A compra roda numa transação: `SELECT … FROM events WHERE id=$1 FOR UPDATE` → confere publicado e não cancelado → `count(*)` dos ingressos `pending|confirmed` (em READ COMMITTED, o comando posterior à trava enxerga os commits anteriores) → insere. Compras do mesmo evento passam uma de cada vez; eventos diferentes não se bloqueiam. Não há contador desnormalizado para divergir.

## Gateway simulado e resposta assíncrona (R06, R08)
- Na compra, o simulador decide pelo final do cartão o resultado e o instante da resposta (`gateway_reply_at = now() + atraso`). O número do cartão não é gravado.
- Um laço no próprio processo, a cada 250 ms, roda `UPDATE tickets SET status = … WHERE status='pending' AND gateway_reply_at <= now()`. Sobrevive a reinício (o estado está no banco) e a condição `status='pending'` impede resposta atrasada de sobrescrever cancelamento.
- Atrasos: rápido 2,0–4,5 s; lento 31–39 s (dentro das faixas do enunciado, com folga para o laço e o recarregar).
- `GATEWAY_DELAY_SCALE` multiplica os atrasos **somente** com `NODE_ENV=test`.

## Outras decisões
- Código: 8 caracteres de um alfabeto sem 0/O/1/I, gerado com `crypto.randomInt`, `unique` no banco.
- Preço pago = `price_cents` do evento no momento da compra, copiado no ingresso (R03).
- Trava de R03: `occupiedSeats` é injetado como `seatGuard` na edição de F02 (mesma transação e mesma trava).
- Compra só por participante logado; visitante é mandado para `/entrar`.

## Rotas
`POST /eventos/:id/comprar` (campo `cartao`), `GET /meus-ingressos`.

## Provê
A tabela `tickets` é só de F03; as outras features passam por:
`buyTicket`, `findTicket`, `occupiedSeats`, `settleDueTickets`, `purchaseSlot` (vitrine), `ticketStats` (painel de F05), `lockTicketByCode` e `markCheckedIn` (check-in de F05), `voidEventTickets` (cancelamento de F06).
