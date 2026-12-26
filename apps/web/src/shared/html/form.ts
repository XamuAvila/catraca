import type { Context } from "hono";

/** Campos de texto de um formulário; ausente ou arquivo vira string vazia. O Postgres não
 * aceita o byte nulo em texto, então ele é descartado aqui. */
export async function readForm<K extends string>(
  c: Context,
  ...names: K[]
): Promise<Record<K, string>> {
  const body = await c.req.parseBody();
  return Object.fromEntries(
    names.map((name) => {
      const value = body[name];
      return [
        name,
        typeof value === "string" ? value.replaceAll("\0", "") : "",
      ];
    })
  ) as Record<K, string>;
}
