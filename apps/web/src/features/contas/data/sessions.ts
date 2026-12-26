import type { Queryable } from "../../../shared/db/types.ts";
import type { User } from "./users.ts";

export async function insertSession(
  sql: Queryable,
  tokenHash: string,
  userId: string
) {
  await sql`
    insert into sessions (token_hash, user_id, expires_at)
    values (${tokenHash}, ${userId}, now() + interval '7 days')`;
}

export async function findSessionUser(sql: Queryable, tokenHash: string) {
  const [user] = await sql<User[]>`
    select u.id, u.name, u.email, u.role
    from sessions s join users u on u.id = s.user_id
    where s.token_hash = ${tokenHash} and s.expires_at > now()`;
  return user;
}

export async function deleteSession(sql: Queryable, tokenHash: string) {
  await sql`delete from sessions where token_hash = ${tokenHash}`;
}
