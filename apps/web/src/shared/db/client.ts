import postgres from "postgres";

export type Db = postgres.Sql;
/** Conexão comum ou transação: o que as funções de `data/` recebem. */
export type Queryable = postgres.Sql | postgres.TransactionSql;

export function createDb(url: string): Db {
  return postgres(url, { onnotice: () => undefined });
}
