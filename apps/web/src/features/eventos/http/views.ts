import { html } from "hono/html";
import {
  formatAmount,
  formatDateTime,
  formatMoney,
  toLocalInput,
} from "../../../shared/format.ts";
import type { Html, Viewer } from "../../../shared/html/layout.ts";
import { page } from "../../../shared/html/layout.ts";
import type { Event } from "../domain/events.ts";
import type { EventForm } from "../domain/form.ts";

export const emptyForm: EventForm = {
  nome: "",
  inicio: "",
  local: "",
  lotacao: "",
  preco: "",
};

export const formOf = (event: Event): EventForm => ({
  nome: event.name,
  inicio: toLocalInput(event.startsAt),
  local: event.venue,
  lotacao: String(event.capacity),
  preco: formatAmount(event.priceCents).replaceAll(".", ""),
});

const errorLine = (error?: string) =>
  error ? html`<p class="erro" role="alert">${error}</p>` : "";

const statusLabel = (event: Event) => {
  if (event.cancelledAt) {
    return "Cancelado";
  }
  return event.publishedAt ? "Publicado" : "Rascunho";
};

const fields = (values: EventForm) => html`
  <label>Nome <input name="nome" value="${values.nome}" required /></label>
  <label>Início <input name="inicio" type="datetime-local" value="${values.inicio}" required /></label>
  <label>Local <input name="local" value="${values.local}" required /></label>
  <label>Lotação <input name="lotacao" type="number" step="1" value="${values.lotacao}" required /></label>
  <label>Preço (R$) <input name="preco" inputmode="decimal" value="${values.preco}" required /></label>`;

export const storefront = (
  viewer: Viewer | null,
  cards: Html[],
  error?: string
) =>
  page(
    "Eventos",
    viewer,
    html`${errorLine(error)}
      ${cards.length > 0 ? cards : html`<p>Nenhum evento à venda no momento.</p>`}`
  );

export const eventCard = (event: Event, purchase: Html | string) => html`
  <article id="${event.id}">
    <h2>${event.name}</h2>
    <p>${formatDateTime(event.startsAt)} · ${event.venue} · ${formatMoney(event.priceCents)}</p>
    ${purchase}
  </article>`;

export const organizerHome = (viewer: Viewer, events: Event[]) =>
  page(
    "Meus eventos",
    viewer,
    html`<p><a href="/organizador/eventos/novo">Novo evento</a></p>
      <ul>
        ${events.map(
          (event) => html`<li>
            <a href="/organizador/eventos/${event.id}">${event.name}</a> ·
            ${formatDateTime(event.startsAt)} · ${statusLabel(event)}
          </li>`
        )}
      </ul>`
  );

export const newEventPage = (
  viewer: Viewer,
  values: EventForm,
  error?: string
) =>
  page(
    "Novo evento",
    viewer,
    html`${errorLine(error)}
      <form method="post" action="/organizador/eventos">
        ${fields(values)}
        <button>Criar rascunho</button>
      </form>`
  );

export const managePage = (
  viewer: Viewer,
  event: Event,
  values: EventForm,
  panels: Html[],
  error?: string
) => {
  const path = `/organizador/eventos/${event.id}`;
  return page(
    event.name,
    viewer,
    html`<p>Situação: <strong>${statusLabel(event)}</strong></p>
      ${errorLine(error)}
      ${
        event.cancelledAt
          ? html`<p>${formatDateTime(event.startsAt)} · ${event.venue} · ${formatMoney(event.priceCents)}</p>`
          : html`<section>
              <h2>Editar</h2>
              <form method="post" action="${path}">${fields(values)}<button>Salvar</button></form>
            </section>`
      }
      ${
        event.publishedAt
          ? ""
          : html`<form method="post" action="${path}/publicar"><button>Publicar</button></form>`
      }
      ${panels}`
  );
};

export const notFoundPage = (viewer: Viewer) =>
  page(
    "Evento não encontrado",
    viewer,
    html`<p><a href="/organizador">Voltar</a></p>`
  );
