import { randomInt } from "node:crypto";

const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export function randomString(length: number, alphabet = ID_ALPHABET): string {
  return Array.from(
    { length },
    () => alphabet[randomInt(alphabet.length)]
  ).join("");
}
