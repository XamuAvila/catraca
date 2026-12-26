# Contrato F02 — Eventos e vitrine

## Pré-requisitos
Os de F01 (stack no ar, `Origin` nos POSTs, contas da seed).

## Itens
1. **I1** — Organizador A cria um evento válido e é levado à página de gestão própria (`/organizador/eventos/evt_…`); o evento aparece como rascunho e **não** está em `GET /`.
2. **I2** — Criar com data de ontem, lotação 0, preço 0 ou campo vazio é recusado com mensagem; nada é criado. Editar para data passada também é recusado.
3. **I3** — `POST …/publicar` faz o evento aparecer em `GET /` com nome, data, local e preço.
4. **I4** — Na página de gestão, editar nome/local/preço/lotação persiste e é visível após recarregar.
5. **I5** — Organizador B não vê o evento de A em `/organizador`; `GET` e `POST` na URL dele respondem 404 sem nome, números nem dados; participante recebe 403 e visitante vai para `/entrar`.
6. **I6** — Cross F01→F02: as contas da seed são as que criam e veem eventos (I1 e I5 feitos com elas).
7. **I7** — `npm run gates` passa, incluindo `test/F02-eventos.test.ts`.

## Mapeamento
| Critério | Itens |
|----------|-------|
| F02-C01 | I2 |
| F02-C02 | I1, I3 |
| F02-C03 | I1, I4 |
| F02-C04 | I5 |
| CF01-1 | I5, I6 |
