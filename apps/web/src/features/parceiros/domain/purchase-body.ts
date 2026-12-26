import { isEmail } from "../../../shared/email.ts";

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
    !isEmail(buyerEmail)
  ) {
    return null;
  }
  return { buyerEmail, cardNumber };
}
