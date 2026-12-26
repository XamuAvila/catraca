# Contrato F03 — Compra, gateway e meus ingressos

## Pré-requisitos
Os de F01. Atrasos reais do gateway (modo padrão, sem `NODE_ENV=test`).

## Itens
1. **I1** — Participante compra um evento publicado com `4000000000000001`: a resposta volta em menos de 1 s, `/meus-ingressos` mostra evento, `pendente` e um código; em até 5 s mostra `confirmado`.
2. **I2** — Compra com `…0002` vira `recusado` em até 5 s; com `…9999` também; a vaga volta a ficar disponível na vitrine.
3. **I3** — Compra com `…0003`/`…0004` fica `pendente` por ~30 s e termina `confirmado`/`recusado` antes de 40 s.
4. **I4** — Cartão com menos/mais de 16 dígitos ou com letras é recusado com mensagem e não cria ingresso.
5. **I5** — Evento de lotação 1 com uma compra pendente mostra `Ingressos esgotados` na vitrine e a tentativa de compra responde 409 com essa mensagem.
6. **I6** — 30 compras simultâneas num evento de lotação 5 nunca deixam mais de 5 ingressos `pending|confirmed` (teste automatizado repetido em `test/F03-compras.test.ts`).
7. **I7** — Códigos são únicos (`select code, count(*) … having count(*)>1` vazio) e outro participante não vê o ingresso alheio em `/meus-ingressos`.
8. **I8** — Com 2 vagas ocupadas, reduzir lotação para 1 é recusado e aumentar é aceito; mudar o preço não altera `price_cents` das compras antigas.
9. **I9** — Cross: rascunho não é comprável (POST direto responde 404); o participante usado foi criado pelo cadastro (F01→F03).
10. **I10** — `npm run gates` passa.

## Mapeamento
| Critério | Itens |
|----------|-------|
| F03-C01 | I1, I5 |
| F03-C02 | I1, I2, I3, I4 |
| F03-C03 | I5, I6 |
| F03-C04 | I1, I7 |
| F03-C05 | I8 |
| CF02-1 | I7, I9 |
| CF03-1 | I1, I9 |
| CF03-2 | I8 |
