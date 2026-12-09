/**
 * Cadastra uma barbearia CLIENTE no banco de produção (o "onboarding" da venda).
 *
 *   npm run barbearia:nova -w api -- --slug barbearia-do-ze --nome "Barbearia do Zé" \
 *       --dono "José" --email ze@email.com --whatsapp 5511999999999
 *
 * Gera uma senha aleatória e mostra UMA vez: mande para o cliente e peça para trocar no painel.
 * Depois ele cadastra serviços, barbeiros e horários pelo próprio painel.
 */
import { parseArgs } from 'node:util';
import { bancoPostgres } from './banco.js';
import { cadastrarBarbearia } from './barbearias.js';
import { config } from './config.js';
import { gerarSenhaAleatoria } from './seguranca/senha.js';

const { values: a } = parseArgs({
  options: {
    slug: { type: 'string' },
    nome: { type: 'string' },
    dono: { type: 'string' },
    email: { type: 'string' },
    whatsapp: { type: 'string', default: '' },
  },
});

if (!a.slug || !a.nome || !a.dono || !a.email) {
  console.error('Uso: --slug <slug> --nome "<nome>" --dono "<nome do dono>" --email <email> [--whatsapp 55119...]');
  process.exit(1);
}
if (!config.bancoUrl) {
  console.error('Defina DATABASE_URL no api/.env.');
  process.exit(1);
}

const banco = bancoPostgres(config.bancoUrl);
const senha = gerarSenhaAleatoria();
try {
  await cadastrarBarbearia(banco, {
    slug: a.slug,
    nome: a.nome,
    whatsapp: a.whatsapp.replace(/\D/g, ''),
    admin: { nome: a.dono, email: a.email, senha },
  });
  console.log(`Barbearia criada: /api/b/${a.slug}`);
  console.log(`Login do painel: ${a.email}`);
  console.log(`Senha provisória: ${senha}   (aparece só agora)`);
} finally {
  await banco.fechar();
}
