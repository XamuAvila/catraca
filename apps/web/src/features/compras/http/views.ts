import { html } from "hono/html";
import type { Viewer } from "../../../shared/html/layout.ts";
import { page } from "../../../shared/html/layout.ts";
import type { TicketStatus } from "../domain/status.ts";

const LABEL: Record<TicketStatus, string> = {
  pending: "pendente",
  confirmed: "confirmado",
  declined: "recusado",
  cancelled: "cancelado",
  refunded: "estornado",
};

export const purchaseArea = (
  eventId: string,
  available: number,
  viewer: Viewer | null
) => {
  if (available <= 0) {
    return html`<p><strong>Ingressos esgotados</strong></p>`;
  }
  const seats = html`<p>${available === 1 ? "1 vaga disponível" : `${available} vagas disponíveis`}</p>`;
  if (!viewer) {
    return html`${seats}<p><a href="/entrar">Entre para comprar</a></p>`;
  }
  if (viewer.role !== "participant") {
    return seats;
  }
  return html`${seats}
    <form method="post" action="/eventos/${eventId}/comprar">
      <label>Cartão (16 dígitos) <input name="cartao" inputmode="numeric" autocomplete="off" required /></label>
      <button>Comprar ingresso</button>
    </form>`;
};

export const myTicketsPage = (
  viewer: Viewer,
  tickets: { eventName: string; status: TicketStatus; code: string }[]
) =>
  page(
    "Meus ingressos",
    viewer,
    tickets.length === 0
      ? html`<p>Você ainda não comprou ingressos.</p>`
      : html`<table>
          <thead><tr><th>Evento</th><th>Status</th><th>Código</th></tr></thead>
          <tbody>
            ${tickets.map(
              (ticket) => html`<tr>
                <td>${ticket.eventName}</td><td>${LABEL[ticket.status]}</td><td><code>${ticket.code}</code></td>
              </tr>`
            )}
          </tbody>
        </table>
        <p>Recarregue a página para ver o status novo.</p>`
  );
