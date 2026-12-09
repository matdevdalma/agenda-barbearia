// Lê o arquivo .env (se existir) para process.env.
try {
  process.loadEnvFile();
} catch {
  // sem .env: segue com as variáveis do sistema (é assim no Render, por exemplo)
}

export const config = {
  porta: Number(process.env.PORT ?? process.env.PORTA ?? 3333), // Render/Heroku mandam PORT
  producao: process.env.NODE_ENV === 'production',
  bancoUrl: process.env.DATABASE_URL ?? '',
  /** Segredo que assina os tokens de login. Em produção: obrigatório, longo e aleatório. */
  jwtSegredo: process.env.JWT_SEGREDO ?? '',
  /** Sites que podem chamar a API pelo navegador, separados por vírgula. "*" = qualquer um. */
  corsOrigens: process.env.CORS_ORIGENS ?? '*',
  /** 1 = a API está atrás de um proxy (Render, Nginx): o IP real do cliente vem do cabeçalho. */
  confiarProxy: process.env.CONFIAR_PROXY === '1',
};
