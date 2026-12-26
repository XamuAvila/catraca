import { fromLocalInput } from "../../../shared/format.ts";
import type { EventFields } from "../data/events.ts";

export interface EventForm {
  inicio: string;
  local: string;
  lotacao: string;
  nome: string;
  preco: string;
}

const WHOLE = /^\d{1,7}$/u;
const PRICE = /^\d{1,7}(?:[.,]\d{1,2})?$/u;
// Com separador de milhar, como o produto exibe: 12.345,67.
const GROUPED = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/u;
const MAX_CAPACITY = 1_000_000;
const MAX_PRICE_CENTS = 100_000_000;

/** R01: nome, início no futuro, local, lotação inteira >= 1 e preço > 0. */
export function parseEventForm(
  form: EventForm
): { fields: EventFields } | { error: string } {
  const name = form.nome.trim();
  const venue = form.local.trim();
  const startsAt = fromLocalInput(form.inicio);
  const capacity = WHOLE.test(form.lotacao.trim()) ? Number(form.lotacao) : 0;
  const typed = form.preco.trim();
  const price = GROUPED.test(typed) ? typed.replaceAll(".", "") : typed;
  const priceCents = PRICE.test(price)
    ? Math.round(Number(price.replace(",", ".")) * 100)
    : 0;

  if (!name || name.length > 120) {
    return { error: "Informe o nome do evento (até 120 caracteres)." };
  }
  if (!startsAt) {
    return { error: "Informe a data e a hora de início." };
  }
  if (startsAt.getTime() <= Date.now()) {
    return { error: "A data de início precisa estar no futuro." };
  }
  if (!venue || venue.length > 200) {
    return { error: "Informe o local (até 200 caracteres)." };
  }
  if (capacity < 1 || capacity > MAX_CAPACITY) {
    return {
      error: "A lotação precisa ser um número inteiro de 1 a 1.000.000.",
    };
  }
  if (priceCents <= 0 || priceCents > MAX_PRICE_CENTS) {
    return {
      error: "O preço precisa ser maior que zero, em reais (ex.: 100,00).",
    };
  }
  return { fields: { name, venue, startsAt, capacity, priceCents } };
}
