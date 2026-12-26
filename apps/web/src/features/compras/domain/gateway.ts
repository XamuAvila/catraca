import { randomInt } from "node:crypto";

// Faixas dentro das do enunciado, com folga para a liquidação e o recarregar da página.
const FAST = [2000, 4500] as const;
const SLOW = [31_000, 39_000] as const;

const BY_SUFFIX: Record<
  string,
  { approved: boolean; range: readonly [number, number] }
> = {
  "0001": { approved: true, range: FAST },
  "0002": { approved: false, range: FAST },
  "0003": { approved: true, range: SLOW },
  "0004": { approved: false, range: SLOW },
};

const CARD = /^\d{16}$/u;

export const isCardNumber = (value: string) => CARD.test(value);

/** Gateway simulado: decide na hora o que vai responder e quando. O cartão não é guardado. */
export function simulateGateway(cardNumber: string, delayScale: number) {
  const { approved, range } = BY_SUFFIX[cardNumber.slice(-4)] ?? {
    approved: false,
    range: FAST,
  };
  return {
    approved,
    delayMs: Math.round(randomInt(range[0], range[1] + 1) * delayScale),
  };
}
