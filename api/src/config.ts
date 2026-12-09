// Lê o arquivo .env (se existir) para process.env.
try {
  process.loadEnvFile();
} catch {
  // sem .env: segue com os valores padrão
}

export const config = {
  porta: Number(process.env.PORTA ?? 3333),
  bancoUrl: process.env.DATABASE_URL ?? '',
};
