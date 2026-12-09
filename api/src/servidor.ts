import { randomBytes } from 'node:crypto';
import { criarApp } from './app.js';
import { bancoPostgres, type Banco } from './banco.js';
import { cadastrarDemo, DEMO, recriarDemo } from './barbearias.js';
import { config } from './config.js';
import { migrar } from './migrar.js';

let banco: Banco;
if (config.bancoUrl) {
  banco = bancoPostgres(config.bancoUrl);
  await migrar(banco);
  if (config.criarDemo) {
    await recriarDemo(banco);
    console.log(`Vitrine: demo recriada (${DEMO.email})`);
  }
} else {
  if (config.producao) throw new Error('Em produção, DATABASE_URL é obrigatória.');
  console.warn('Sem DATABASE_URL: banco EM MEMÓRIA com a barbearia de demonstração (os dados somem ao reiniciar).');
  // import dinâmico: o PGlite é só de desenvolvimento e nem é instalado em produção.
  const { bancoMemoria } = await import('./banco-memoria.js');
  banco = await bancoMemoria();
  await migrar(banco, () => {});
  await cadastrarDemo(banco);
  console.log(`Painel demo: ${DEMO.email} / ${DEMO.senha}`);
}

let segredo = config.jwtSegredo;
if (!segredo) {
  if (config.producao) throw new Error('Em produção, JWT_SEGREDO é obrigatório (64+ caracteres aleatórios).');
  // Em desenvolvimento: segredo novo a cada início (os logins caem ao reiniciar; tudo bem).
  segredo = randomBytes(32).toString('hex');
}

const app = criarApp(banco, {
  jwtSegredo: segredo,
  corsOrigens: config.corsOrigens,
  confiarProxy: config.confiarProxy,
  demoProtegida: config.criarDemo,
});

const servidor = app.listen(config.porta, () => {
  console.log(`API em http://localhost:${config.porta}/api/saude`);
});

// Desligamento educado: termina as requisições em andamento e fecha o banco (deploys sem erro).
for (const sinal of ['SIGINT', 'SIGTERM']) {
  process.on(sinal, () => {
    servidor.close(() => void banco.fechar().finally(() => process.exit(0)));
  });
}
