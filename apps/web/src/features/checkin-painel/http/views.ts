import { html } from "hono/html";
import { formatMoney } from "../../../shared/format.ts";
import type { Event } from "../../eventos/index.ts";
import type { CheckinResult } from "../domain/checkin.ts";
import type { panelNumbers } from "../domain/panel.ts";

const MESSAGE: Record<CheckinResult, string> = {
  invalid: "Ingresso inválido para este evento",
  cancelled: "Evento cancelado",
  unconfirmed: "Ingresso não confirmado",
  used: "Ingresso já utilizado",
  admitted: "Entrada liberada",
};

/** O código da URL só escolhe uma mensagem fixa; o texto recebido nunca vai para a página. */
const resultLine = (result?: string) =>
  result && Object.hasOwn(MESSAGE, result)
    ? html`<p class="resultado" role="status">${MESSAGE[result as CheckinResult]}</p>`
    : "";

const checkinSection = (event: Event, result?: string) => html`
  <section>
    <h2>Check-in</h2>
    ${resultLine(result)}
    ${
      event.cancelledAt
        ? html`<p><strong>Evento cancelado</strong></p>`
        : html`<form method="post" action="/organizador/eventos/${event.id}/checkin">
            <label>Código do ingresso <input name="codigo" autocomplete="off" required /></label>
            <button>Fazer check-in</button>
          </form>`
    }
  </section>`;

const panelSection = (numbers: Awaited<ReturnType<typeof panelNumbers>>) => {
  const items = [
    ["Confirmados", numbers.confirmed],
    ["Pendentes", numbers.pending],
    ["Check-ins", numbers.checkedIn],
    ["Vagas disponíveis", numbers.available],
    ["Receita", formatMoney(numbers.revenueCents)],
    ["Estornados", numbers.refunded],
  ];
  return html`
    <section>
      <h2>Painel</h2>
      <dl>${items.map(([label, value]) => html`<dt>${label}</dt><dd>${value}</dd>`)}</dl>
    </section>`;
};

export const checkinBlock = (
  event: Event,
  result: string | undefined,
  numbers: Awaited<ReturnType<typeof panelNumbers>>
) => html`${checkinSection(event, result)}${panelSection(numbers)}`;
