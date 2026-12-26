# PRD: Catraca (MVP)

Fonte: brief da fundadora (R01 a R13) e contrato fixo da API de parceiros.

## Objetivo

Vender ingressos de eventos pequenos pela vitrine e por uma API de parceiros, com lotação garantida, pagamento simulado assíncrono, check-in, cancelamento com estorno e painel.

## Stack

TypeScript no Node 24, Hono (HTML renderizado no servidor), PostgreSQL 17 em Docker. Detalhes nas specs.

## Features

| ID | Feature | Provê | Consome |
|----|---------|-------|---------|
| F01 | Contas e acesso | usuários e papéis, sessão por cookie, cadastro/entrar/sair de participante, guardas por papel, seed de 2 organizadores e 1 participante | nada |
| F02 | Eventos e vitrine | eventos (rascunho, publicado, cancelado), posse por organizador, página de gestão com pontos de extensão, vitrine dos publicados, consulta travada do evento | F01: usuário logado, papel organizador |
| F03 | Compra, gateway e meus ingressos | compra atômica com lotação, ingressos com código e preço, gateway simulado assíncrono, "Meus ingressos", trava de redução de lotação | F01: usuário participante; F02: evento travável, ponto de compra na vitrine, guarda de lotação na edição |
| F04 | API de parceiros | as três rotas do contrato fixo com X-Api-Key | F02: eventos publicados; F03: compra atômica e consulta de ingresso |
| F05 | Check-in e painel | check-in por código na página de gestão e painel do evento | F02: página de gestão e posse; F03: ingressos, status, preço pago |
| F06 | Cancelamento | cancelamento irreversível com estorno/cancelamento dos ingressos | F02: evento e página de gestão; F03: ingressos e gateway condicional |

## Grafo de dependências

```mermaid
graph LR
  F01 --> F02
  F01 --> F03
  F02 --> F03
  F02 --> F04
  F03 --> F04
  F02 --> F05
  F03 --> F05
  F02 --> F06
  F03 --> F06
```

Arestas: F01→F02, F01→F03, F02→F03, F02→F04, F03→F04, F02→F05, F03→F05, F02→F06, F03→F06.

## Waves

| Wave | Features | Como |
|------|----------|------|
| W1 | F01 | sequencial |
| W2 | F02 | sequencial |
| W3 | F03 | sequencial |
| W4 | F04, F05, F06 | **paralela**: uma worktree, uma branch e um PR por feature |

## Critérios de aceite por feature

### F01 — Contas e acesso
- **F01-C01** (R13): a seed cria organizador A, organizador B e um participante, e pode rodar de novo sem erro nem duplicar.
- **F01-C02**: visitante cria conta de participante (nome, e-mail, senha), fica logado, sai e entra de novo; e-mail repetido e dados inválidos são recusados.
- **F01-C03** (R13): participante e visitante não acessam a área de organizador; o cadastro nunca cria organizador.

### F02 — Eventos e vitrine
- **F02-C01** (R01): criar e editar exigem nome, local, data de início no futuro, lotação inteira ≥ 1 e preço > 0; data no passado é rejeitada.
- **F02-C02** (R02): o evento nasce rascunho e fica fora da vitrine; publicado, aparece.
- **F02-C03** (R04): cada evento tem página de gestão com URL própria, onde o organizador edita e publica.
- **F02-C04** (R13): o organizador vê e opera só os próprios eventos; o endereço direto de evento alheio não mostra dado algum dele.

### F03 — Compra, gateway e meus ingressos
- **F03-C01** (R06): a compra na vitrine é de um ingresso, nasce pendente, ocupa vaga e responde sem esperar o gateway.
- **F03-C02** (R08): o gateway simulado segue a tabela de finais (0001, 0002, 0003, 0004, outros) com os atrasos do enunciado; aprovação confirma, recusa marca recusado e libera a vaga. Cartão fora de 16 dígitos é rejeitado antes de criar o ingresso.
- **F03-C03** (R05, R07): vagas ocupadas = pendentes + confirmados; sem vaga a compra é recusada com "Ingressos esgotados"; compras simultâneas nunca passam da lotação.
- **F03-C04** (R09): cada ingresso tem código único; "Meus ingressos" mostra evento, status (rótulo) e código dos ingressos do próprio participante.
- **F03-C05** (R03): a lotação não pode ficar abaixo das vagas ocupadas, aumentar é aceito e a mudança de preço vale só para compras posteriores.

### F04 — API de parceiros
- **F04-C01**: toda rota exige `X-Api-Key`; ausente ou inválida responde 401 `{"error":"unauthorized"}`.
- **F04-C02** (R02, R05): `GET /api/partner/events` lista só publicados e não cancelados, com `id`, `name`, `startsAt`, `priceCents`, `availableSeats`.
- **F04-C03** (R06, R07): `POST .../purchases` responde 202 com `ticketId`, `code`, `status: pending`; erros na ordem 422 `invalid_request`, 404 `event_not_available`, 409 `sold_out`. 30 compras simultâneas num evento de lotação 5 dão exatamente 5 respostas 202 e 25 409.
- **F04-C04**: `GET /api/partner/tickets/{id}` devolve `ticketId`, `code`, `eventId`, `status`, `checkedIn` de qualquer canal; inexistente responde 404 `ticket_not_found`.

### F05 — Check-in e painel
- **F05-C01** (R10): o check-in mostra a mensagem exata da primeira situação verdadeira: "Ingresso inválido para este evento", "Evento cancelado", "Ingresso não confirmado", "Ingresso já utilizado", "Entrada liberada".
- **F05-C02** (R12): o painel mostra Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados conforme as definições, contando vendas dos dois canais; receita soma o preço pago em cada compra.

### F06 — Cancelamento
- **F06-C01** (R11): o organizador cancela um evento publicado de forma irreversível; rascunho não é cancelável; cancelado não pode ser editado nem republicado.
- **F06-C02** (R02, R05, R11): evento cancelado sai da vitrine, não vende e tem zero vagas disponíveis.
- **F06-C03** (R11): em até 10 s os confirmados viram estornados e os pendentes cancelados; resposta posterior do gateway não muda o status.

## Critérios cross-feature

- **CF01-1** (F01→F02, R13): o organizador A da seed entra, cria um evento e o vê; o organizador B não o vê na lista nem pela URL.
- **CF02-1** (F01→F03, R09): o participante criado pelo cadastro compra e vê o ingresso em "Meus ingressos"; outro participante não o vê.
- **CF03-1** (F02→F03, R02, R06): evento publicado em F02 é comprável em F03; rascunho não é.
- **CF03-2** (F02→F03, R03): editar lotação/preço na página de gestão respeita os ingressos vendidos por F03 (lotação abaixo das ocupadas rejeitada; preço novo só para compras novas).
- **CF04-1** (F02→F04, R02): evento criado e publicado pela área do organizador aparece na API com os campos corretos; rascunho não.
- **CF05-1** (F03→F04, R07): compras da API e da vitrine consomem as mesmas vagas (esgotado num canal, esgotado no outro) e um ingresso da vitrine é consultável pela API.
- **CF06-1** (F02→F05, R04, R13): check-in e painel ficam na página de gestão do evento e só para o dono.
- **CF07-1** (F03→F05, R10, R12): ingresso confirmado pelo gateway passa no check-in; recusado e pendente não; o painel soma compras dos dois canais com o preço pago.
- **CF08-1** (F02→F06, R11): o cancelamento feito na página de gestão tira o evento da vitrine e bloqueia edição e publicação.
- **CF09-1** (F03→F06, R08, R11): cancelar com compra pendente em andamento deixa o ingresso cancelado mesmo depois da resposta do gateway; o confirmado vira estornado.

## Integração da wave W4

Cruzamentos entre features da mesma wave, verificados depois do merge: cancelamento (F06) na API (F04: some da lista, 404 `event_not_available`) e no check-in e painel (F05: "Evento cancelado", Estornados, receita zerada). São cobertos pelos contratos de F04, F05 e F06 quando avaliados na main.

## Fora de escopo

Deploy; gateway real, e-mail e notificações; app mobile e design visual; cadastro de organizador; mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência pelo participante; atualização em tempo real; fuso configurável (fixo America/Sao_Paulo); recuperação de senha.
