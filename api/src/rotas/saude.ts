import { Router } from 'express';
import type { Banco } from '../banco.js';

/**
 * EXEMPLO de rota, para servir de modelo às suas.
 * GET /api/saude → 200 { status: "ok" } se a API e o banco respondem.
 */
export function rotasSaude(banco: Banco) {
  const rotas = Router();

  rotas.get('/saude', async (_req, res) => {
    await banco.query('SELECT 1');
    res.json({ status: 'ok' });
  });

  return rotas;
}
