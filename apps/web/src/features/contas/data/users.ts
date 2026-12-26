import type { Queryable } from "../../../shared/db/types.ts";

export interface User {
  email: string;
  id: string;
  name: string;
  role: "organizer" | "participant";
}

/** Devolve falso quando o e-mail já existe. */
export async function insertUser(
  sql: Queryable,
  user: User & { passwordHash: string }
): Promise<boolean> {
  const rows = await sql`
    insert into users (id, name, email, password_hash, role)
    values (${user.id}, ${user.name}, ${user.email}, ${user.passwordHash}, ${user.role})
    on conflict (email) do nothing
    returning id`;
  return rows.length > 0;
}

export async function findCredentials(sql: Queryable, email: string) {
  const [row] = await sql<(User & { passwordHash: string })[]>`
    select id, name, email, role, password_hash as "passwordHash"
    from users where email = ${email}`;
  return row;
}
