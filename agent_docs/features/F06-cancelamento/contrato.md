# Contrato F06 — Cancelamento

## Pré-requisitos
Stack no ar com atrasos reais; contas da seed.

## Itens
1. **I1** — Página de gestão de evento publicado tem a ação de cancelar; rascunho não (e o POST direto é recusado sem cancelar).
2. **I2** — Com um ingresso confirmado e um pendente (`…0003`), cancelar leva em até 10 s o confirmado a `estornado` e o pendente a `cancelado` (visível em `/meus-ingressos`).
3. **I3** — 45 s depois da compra lenta, o ingresso pendente cancelado continua `cancelado`.
4. **I4** — O evento sai de `GET /`; comprar por POST direto é recusado sem criar ingresso.
5. **I5** — Editar ou publicar o evento cancelado é recusado e a página de gestão não oferece edição; cancelar de novo não muda nada.
6. **I6** — Organizador B não cancela evento de A (404).
7. **I7** — Depois de integrado F04: some da API e a compra pela API responde 404 `event_not_available`; `GET` dos ingressos mostra `refunded`/`cancelled`.
8. **I8** — `npm run gates` passa.

## Mapeamento
| Critério | Itens |
|----------|-------|
| F06-C01 | I1, I5, I6 |
| F06-C02 | I4, I7 |
| F06-C03 | I2, I3, I7 |
| CF08-1 | I4, I5 |
| CF09-1 | I2, I3 |
