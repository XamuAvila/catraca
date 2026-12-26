import { html } from "hono/html";
import type { Viewer } from "../../../shared/html/layout.ts";
import { page } from "../../../shared/html/layout.ts";
import type { Panel } from "../../eventos/index.ts";
import { isOnSale } from "../../eventos/index.ts";

/** Bloco da página de gestão: só evento publicado e não cancelado pode ser cancelado. */
export const cancelPanel: Panel = async (event) =>
  isOnSale(event)
    ? html`<section>
        <h2>Cancelar evento</h2>
        <p>Não dá para desfazer: ingressos confirmados são estornados e pendentes, cancelados.</p>
        <form method="post" action="/organizador/eventos/${event.id}/cancelar">
          <button>Cancelar evento</button>
        </form>
      </section>`
    : html``;

export const refusalPage = (viewer: Viewer, eventId: string, message: string) =>
  page(
    "Evento não cancelado",
    viewer,
    html`<p class="erro" role="alert">${message}</p>
      <p><a href="/organizador/eventos/${eventId}">Voltar ao evento</a></p>`
  );

export const notFoundPage = (viewer: Viewer) =>
  page(
    "Evento não encontrado",
    viewer,
    html`<p><a href="/organizador">Voltar</a></p>`
  );
