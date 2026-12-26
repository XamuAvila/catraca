# Spec F06 — Cancelamento

## Decisões
- Uma transação: trava o evento do dono (`FOR UPDATE`), exige publicado e não cancelado, grava `cancelled_at` e roda **um único** `UPDATE tickets SET status = CASE status WHEN 'confirmed' THEN 'refunded' ELSE 'cancelled' END WHERE event_id=$1 AND status IN ('pending','confirmed')`. Um único comando evita que uma liquidação concorrente escape entre dois updates.
- Imediato (cumpre os 10 s). A resposta posterior do gateway não tem efeito porque a liquidação de F03 só altera `pending`.
- O cancelamento trava o evento e depois os ingressos; a liquidação do gateway (F03) usa `FOR UPDATE SKIP LOCKED`, então pula o ingresso travado e pega na volta seguinte. Sem isso os dois podiam entrar em deadlock.
- Check-in (F05) trava na mesma ordem (evento, depois ingresso).
- Irreversível: não há rota de desfazer; edição e publicação já recusam cancelado (F02).
- Vitrine, compra e vagas já consultam `cancelled_at` (F02/F03).

## Rota
`POST /organizador/eventos/:id/cancelar`, botão na página de gestão (registrado em `panels`), só para evento publicado.
