export function readConfig(env: NodeJS.ProcessEnv) {
  const test = env.NODE_ENV === "test";
  return {
    databaseUrl:
      env.DATABASE_URL ?? "postgres://catraca:catraca@127.0.0.1:5432/catraca",
    port: Number(env.PORT ?? 3000),
    partnerApiKey: env.PARTNER_API_KEY ?? "catraca-parceiro-chave-demo",
    // Atraso reduzido existe só para testes; fora deles o gateway segue a tabela do enunciado.
    gatewayDelayScale: test ? Number(env.GATEWAY_DELAY_SCALE ?? 1) : 1,
  };
}
