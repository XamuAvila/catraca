# Spec F02 — Eventos e vitrine

## Dados (migração `002_eventos.sql`)
`events(id evt_…, organizer_id, name, starts_at timestamptz, venue, capacity ≥1, price_cents >0, published_at, cancelled_at)`.

## Decisões
- Estados derivados de `published_at`/`cancelled_at`: rascunho, publicado, cancelado. Sem despublicar.
- Fuso fixo America/Sao_Paulo (-03:00, sem horário de verão). O campo `datetime-local` é lido nesse fuso.
- Preço digitado em reais (`100`, `100,50`, `100.50`), guardado em centavos inteiros (máximo R$ 1.000.000,00). Lotação inteira de 1 a 1.000.000.
- R01 validada no servidor em criar e editar (sem `min` no HTML, para a mensagem ser a do produto).
- Edição e publicação travam a linha do evento (`SELECT … FOR UPDATE`), a mesma trava da compra (F03). Evento cancelado não edita nem publica.
- Posse (R13): toda consulta do organizador filtra por `organizer_id`; evento alheio ou inexistente responde o mesmo 404, sem dado algum.
- Extensões por composição (`app.ts`), sem F02 conhecer features posteriores: `seatGuard` (lotação ocupada, vem de F03), `purchaseSlot` (ponto de compra na vitrine), `panels` (blocos da página de gestão).

## Rotas
`GET /` (vitrine), `GET /organizador`, `GET /organizador/eventos/novo`, `POST /organizador/eventos`, `GET|POST /organizador/eventos/:id`, `POST /organizador/eventos/:id/publicar`. Campos: `nome`, `inicio`, `local`, `lotacao`, `preco`.

## Provê
`createEvent`, `updateEvent`, `publishEvent`, `findOwnedEvent`, `lockEvent`, `listOnSale`, `Event`.
