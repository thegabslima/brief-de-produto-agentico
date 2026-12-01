export const config = {
  port: Number(process.env.PORT || 3000),
  databaseUrl: process.env.DATABASE_URL || 'postgres://catraca:catraca@localhost:5432/catraca',
  partnerApiKey: process.env.PARTNER_API_KEY || 'catraca-partner-dev-key',
  // Multiplica os atrasos do gateway simulado. Padrão 1 = tabela do brief.
  gatewayDelayScale: process.env.GATEWAY_DELAY_SCALE === undefined ? 1 : Number(process.env.GATEWAY_DELAY_SCALE),
  // Fuso fixo do produto (America/Sao_Paulo, sem horário de verão): -03:00.
  tzOffsetMinutes: -180,
};
