import type { Db } from "../../../shared/db/types.ts";
import { createUser } from "./accounts.ts";

// Credenciais de demonstração, documentadas no README.
const SEED = [
  {
    name: "Organizador A",
    email: "org.a@catraca.test",
    password: "senha-org-a1",
    role: "organizer",
  },
  {
    name: "Organizador B",
    email: "org.b@catraca.test",
    password: "senha-org-b1",
    role: "organizer",
  },
  {
    name: "Participante",
    email: "participante@catraca.test",
    password: "senha-participante1",
    role: "participant",
  },
] as const;

/** Idempotente: e-mail que já existe é ignorado. */
export async function seedUsers(sql: Db): Promise<void> {
  for (const account of SEED) {
    await createUser(sql, account);
  }
}
