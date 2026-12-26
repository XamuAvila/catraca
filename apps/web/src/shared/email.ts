// Parte local sem ponto nas pontas nem repetido; domínio com pelo menos dois rótulos válidos.
const ATOM = "[\\p{L}\\p{N}!#$%&'*+/=?^_`{|}~-]+";
const LABEL = "[\\p{L}\\p{N}](?:[\\p{L}\\p{N}-]*[\\p{L}\\p{N}])?";
const EMAIL = new RegExp(
  `^${ATOM}(?:\\.${ATOM})*@${LABEL}(?:\\.${LABEL})+$`,
  "u"
);
const MAX_LENGTH = 254;

export const isEmail = (value: string) =>
  value.length <= MAX_LENGTH && EMAIL.test(value);
