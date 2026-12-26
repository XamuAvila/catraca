import { setTimeout as sleep } from "node:timers/promises";
import type { Db } from "../../../shared/db/types.ts";
import { settleDueTickets } from "../data/tickets.ts";

/**
 * Entrega as respostas do gateway que venceram. O estado está no banco, então reiniciar o
 * processo não perde compra pendente. Devolve a função que para o laço.
 */
export function startSettlement(sql: Db, intervalMs = 250) {
  const stop = new AbortController();
  const loop = (async () => {
    while (!stop.signal.aborted) {
      try {
        await settleDueTickets(sql);
      } catch (error) {
        console.error("falha ao aplicar respostas do gateway", error);
      }
      await sleep(intervalMs, undefined, { signal: stop.signal }).catch(
        () => undefined
      );
    }
  })();
  return async () => {
    stop.abort();
    await loop;
  };
}
