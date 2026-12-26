// Só tipos: é o que a camada http pode conhecer do banco (para repassar a conexão ao domínio).
import type postgres from "postgres";

export type Db = postgres.Sql;
/** Conexão comum ou transação: o que as funções de `data/` recebem. */
export type Queryable = postgres.Sql | postgres.TransactionSql;
