// Cria a barbearia de demonstração num PostgreSQL de verdade (npm run db:demo -w api).
import { bancoPostgres } from './banco.js';
import { cadastrarDemo, DEMO } from './barbearias.js';
import { config } from './config.js';

if (!config.bancoUrl) {
  console.error('Defina DATABASE_URL no api/.env.');
  process.exit(1);
}
const banco = bancoPostgres(config.bancoUrl);
try {
  await cadastrarDemo(banco);
  console.log(`Demo pronta: /api/b/${DEMO.slug} · painel ${DEMO.email} / ${DEMO.senha}`);
} finally {
  await banco.fechar();
}
