# Spec F05 — Check-in e painel

## Check-in (R10)
Uma transação: trava o evento (`FOR SHARE`, para não correr com o cancelamento), trava o ingresso pelo código (`FOR UPDATE`) e devolve a primeira situação verdadeira: outro evento/inexistente → evento cancelado → não confirmado → já utilizado → liberado (grava `checked_in_at`). O código digitado é normalizado (espaços fora, maiúsculas). Em evento cancelado, a página mostra `Evento cancelado` no lugar do campo; um POST direto segue a lista.

## Painel (R12)
Uma consulta agregada sobre `tickets` do evento (os dois canais): confirmados, pendentes, check-ins (confirmados com `checked_in_at`), vagas disponíveis (R05; zero se cancelado), receita (soma de `price_cents` dos confirmados) e estornados.

## Encaixe
Blocos registrados em `panels` da página de gestão (F02) e rota `POST /organizador/eventos/:id/checkin` (campo `codigo`), protegida pela posse.
