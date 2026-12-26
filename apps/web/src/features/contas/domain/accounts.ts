import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../../../shared/db/types.ts";
import { isEmail } from "../../../shared/email.ts";
import { randomString } from "../../../shared/random.ts";
import {
  deleteSession,
  findSessionUser,
  insertSession,
} from "../data/sessions.ts";
import type { User } from "../data/users.ts";
import { findCredentials, insertUser } from "../data/users.ts";
import { hashPassword, verifyPassword } from "./password.ts";

export type { User } from "../data/users.ts";

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export async function createUser(
  sql: Db,
  input: { name: string; email: string; password: string; role: User["role"] }
): Promise<User | null> {
  const user = {
    id: `usr_${randomString(10)}`,
    name: input.name,
    email: input.email.toLowerCase(),
    role: input.role,
  };
  const created = await insertUser(sql, {
    ...user,
    passwordHash: await hashPassword(input.password),
  });
  return created ? user : null;
}

/** Cadastro pelo produto: só cria participante. */
export async function registerParticipant(
  sql: Db,
  input: { name: string; email: string; password: string }
): Promise<{ user: User } | { error: string }> {
  const name = input.name.trim();
  const email = input.email.trim();
  if (!name || name.length > 100) {
    return { error: "Informe seu nome (até 100 caracteres)." };
  }
  if (!isEmail(email)) {
    return { error: "Informe um e-mail válido." };
  }
  if (input.password.length < 8 || input.password.length > 200) {
    return { error: "A senha precisa ter de 8 a 200 caracteres." };
  }
  const user = await createUser(sql, {
    name,
    email,
    password: input.password,
    role: "participant",
  });
  return user ? { user } : { error: "E-mail já cadastrado." };
}

// Comparado quando o e-mail não existe, para o tempo de resposta não revelar quem tem conta.
const NOBODY = `${"0".repeat(32)}:${"0".repeat(128)}`;

export async function authenticate(
  sql: Db,
  email: string,
  password: string
): Promise<User | null> {
  const found = await findCredentials(sql, email.trim().toLowerCase());
  const matches = await verifyPassword(password, found?.passwordHash ?? NOBODY);
  if (!(found && matches)) {
    return null;
  }
  return {
    id: found.id,
    name: found.name,
    email: found.email,
    role: found.role,
  };
}

export async function openSession(sql: Db, userId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await insertSession(sql, hashToken(token), userId);
  return token;
}

export function sessionUser(sql: Db, token: string) {
  return findSessionUser(sql, hashToken(token));
}

export function closeSession(sql: Db, token: string) {
  return deleteSession(sql, hashToken(token));
}
