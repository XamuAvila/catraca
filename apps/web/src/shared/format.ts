// Fuso do produto: America/Sao_Paulo, sem horário de verão.
const OFFSET = "-03:00";
const OFFSET_MS = 3 * 60 * 60 * 1000;
const LOCAL_INPUT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/u;

const wallClock = (date: Date) =>
  new Date(date.getTime() - OFFSET_MS).toISOString();

/** ISO 8601 com o offset do fuso do produto, sem milissegundos. */
export const toOffsetIso = (date: Date) =>
  `${wallClock(date).slice(0, 19)}${OFFSET}`;

/** Valor de `<input type="datetime-local">`. */
export const toLocalInput = (date: Date) => wallClock(date).slice(0, 16);

/** Lê o valor de um `datetime-local`; datas que não existem devolvem `null`. */
export function fromLocalInput(value: string): Date | null {
  if (!LOCAL_INPUT.test(value)) {
    return null;
  }
  const date = new Date(`${value}:00${OFFSET}`);
  return Number.isNaN(date.getTime()) || toLocalInput(date) !== value
    ? null
    : date;
}

export const formatDateTime = (date: Date) =>
  date.toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });

/** Centavos como "350,00". */
export const formatAmount = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const formatMoney = (cents: number) => `R$ ${formatAmount(cents)}`;
