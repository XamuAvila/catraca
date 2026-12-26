// Sem caracteres de controle: o Postgres não aceita o nulo em texto.
const EMAIL = /^[^\s@\p{Cc}]+@[^\s@\p{Cc}]+\.[^\s@\p{Cc}]+$/u;
const MAX_EMAIL = 200;

/** Lê o corpo da compra do parceiro. Os dígitos do cartão quem confere é a compra. */
export function parsePurchaseBody(text: string) {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return null;
  }
  const { buyerEmail, cardNumber } = (body ?? {}) as Record<string, unknown>;
  if (
    typeof buyerEmail !== "string" ||
    typeof cardNumber !== "string" ||
    buyerEmail.length > MAX_EMAIL ||
    !EMAIL.test(buyerEmail)
  ) {
    return null;
  }
  return { buyerEmail, cardNumber };
}
