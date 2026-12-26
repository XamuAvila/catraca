# Contrato F05 — Check-in e painel

## Pré-requisitos
Stack no ar; contas da seed; ingressos comprados pela vitrine (e pela API quando F04 estiver integrado).

## Itens
1. **I1** — Na página de gestão, código de ingresso confirmado → `Entrada liberada`; de novo → `Ingresso já utilizado`.
2. **I2** — Ingresso pendente ou recusado → `Ingresso não confirmado`; código inexistente ou de outro evento → `Ingresso inválido para este evento`.
3. **I3** — Em evento cancelado aparece `Evento cancelado` no lugar do campo; o POST direto com código do evento responde a mesma mensagem, e código de outro evento continua `Ingresso inválido para este evento`.
4. **I4** — O painel mostra Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita (R$ com vírgula) e Estornados coerentes com o banco, após compras com preços diferentes (receita soma o preço de cada compra) e após o check-in.
5. **I5** — Compras dos dois canais contam no painel (após integrar F04).
6. **I6** — Organizador B, participante e visitante não fazem check-in nem veem o painel de evento de A (404/403/303, sem dados).
7. **I7** — Após cancelamento (F06 integrado): Confirmados 0, Pendentes 0, Check-ins 0, Vagas 0, Receita R$ 0,00 e Estornados com os antigos confirmados.
8. **I8** — `npm run gates` passa.

## Mapeamento
| Critério | Itens |
|----------|-------|
| F05-C01 | I1, I2, I3 |
| F05-C02 | I4, I5, I7 |
| CF06-1 | I1, I4, I6 |
| CF07-1 | I1, I2, I4, I5 |
