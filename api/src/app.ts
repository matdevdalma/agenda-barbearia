import express, { type ErrorRequestHandler } from 'express';
import type { Banco } from './banco.js';
import { rotasSaude } from './rotas/saude.js';

/**
 * Monta a API. Recebe o banco de fora (injeção de dependência):
 * o servidor passa o PostgreSQL, os testes passam o banco em memória.
 */
export function criarApp(banco: Banco) {
  const app = express();
  app.use(express.json());

  app.use('/api', rotasSaude(banco));
  // Suas rotas entram aqui (veja docs/ROTEIRO.md).

  app.use((_req, res) => {
    res.status(404).json({ erro: 'Rota não encontrada' });
  });

  const tratarErro: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ erro: 'Erro interno' });
  };
  app.use(tratarErro);

  return app;
}
