import { Router } from 'express';
import { z } from 'zod';
import type { Banco } from '../../banco.js';
import { naoEncontrado } from '../../erros.js';
import { lerId } from '../../validacao.js';

/** CRUD de barbeiros: mesmo padrão de servicos.ts (sempre filtrando pela barbearia do token). */
const corpo = z.object({
  nome: z.string().trim().min(2).max(60),
  especialidade: z.string().trim().max(100).default(''),
  ativo: z.boolean().default(true),
});

const COLUNAS = 'id, nome, especialidade, ativo';

export function rotasBarbeiros(banco: Banco) {
  const rotas = Router();

  rotas.get('/', async (_req, res) => {
    const { rows } = await banco.query(
      `SELECT ${COLUNAS} FROM barbeiros WHERE barbearia_id = $1 ORDER BY ativo DESC, nome`,
      [res.locals.sessao.barbeariaId],
    );
    res.json(rows);
  });

  rotas.post('/', async (req, res) => {
    const d = corpo.parse(req.body);
    const { rows } = await banco.query(
      `INSERT INTO barbeiros (barbearia_id, nome, especialidade, ativo)
       VALUES ($1, $2, $3, $4) RETURNING ${COLUNAS}`,
      [res.locals.sessao.barbeariaId, d.nome, d.especialidade, d.ativo],
    );
    res.status(201).json(rows[0]);
  });

  rotas.put('/:id', async (req, res) => {
    const d = corpo.parse(req.body);
    const { rows } = await banco.query(
      `UPDATE barbeiros SET nome = $3, especialidade = $4, ativo = $5
       WHERE id = $1 AND barbearia_id = $2 RETURNING ${COLUNAS}`,
      [lerId(req.params.id), res.locals.sessao.barbeariaId, d.nome, d.especialidade, d.ativo],
    );
    if (!rows[0]) throw naoEncontrado('Barbeiro');
    res.json(rows[0]);
  });

  // Desativar não cancela os agendamentos que ele já tem: o dono decide o que fazer com eles.
  rotas.delete('/:id', async (req, res) => {
    const { rows } = await banco.query(
      'UPDATE barbeiros SET ativo = false WHERE id = $1 AND barbearia_id = $2 RETURNING id',
      [lerId(req.params.id), res.locals.sessao.barbeariaId],
    );
    if (!rows[0]) throw naoEncontrado('Barbeiro');
    res.status(204).end();
  });

  return rotas;
}
