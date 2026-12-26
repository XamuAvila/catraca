import postgres from "postgres";
import type { Db } from "./types.ts";

export function createDb(url: string): Db {
  return postgres(url, { onnotice: () => undefined });
}
