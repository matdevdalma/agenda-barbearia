import { Router } from 'express';
import { z } from 'zod';
import type { Banco } from '../../banco.js';
import { naoEncontrado } from '../../erros.js';
import { lerId } from '../../validacao.js';

/**
 * CRUD de serviços do dono. Repare que TODA consulta tem "barbearia_id = <da sessão>":
 * o id da barbearia vem do TOKEN, nunca do corpo ou da URL. Assim o dono da barbearia A
 * não altera o serviço 7 da barbearia B só trocando o número na URL (falha chamada IDOR).
 */
const corpo = z.object({
  nome: z.string().trim().min(2).max(60),
  descricao: z.string().trim().max(300).default(''),
  precoCentavos: z.number().int().min(0).max(1_000_000), // R$ 60,00 = 6000
  duracaoMin: z.number().int().min(5).max(480),
  ativo: z.boolean().default(true),
});

const COLUNAS = `id, nome, descricao, preco_centavos AS "precoCentavos", duracao_min AS "duracaoMin", ativo`;

export function rotasServicos(banco: Banco) {
  const rotas = Router();

  // O dono vê também os desativados (para poder reativar).
  rotas.get('/', async (_req, res) => {
    const { rows } = await banco.query(
      `SELECT ${COLUNAS} FROM servicos WHERE barbearia_id = $1 ORDER BY ativo DESC, nome`,
      [res.locals.sessao.barbeariaId],
    );
    res.json(rows);
  });

  rotas.post('/', async (req, res) => {
    const d = corpo.parse(req.body);
    const { rows } = await banco.query(
      `INSERT INTO servicos (barbearia_id, nome, descricao, preco_centavos, duracao_min, ativo)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${COLUNAS}`,
      [res.locals.sessao.barbeariaId, d.nome, d.descricao, d.precoCentavos, d.duracaoMin, d.ativo],
    );
    res.status(201).json(rows[0]);
  });

  rotas.put('/:id', async (req, res) => {
    const id = lerId(req.params.id);
    const d = corpo.parse(req.body);
    const { rows } = await banco.query(
      `UPDATE servicos SET nome = $3, descricao = $4, preco_centavos = $5, duracao_min = $6, ativo = $7
       WHERE id = $1 AND barbearia_id = $2 RETURNING ${COLUNAS}`,
      [id, res.locals.sessao.barbeariaId, d.nome, d.descricao, d.precoCentavos, d.duracaoMin, d.ativo],
    );
    if (!rows[0]) throw naoEncontrado('Serviço');
    res.json(rows[0]);
  });

  // "Excluir" = desativar. Apagar de verdade quebraria o histórico de agendamentos e o faturamento.
  rotas.delete('/:id', async (req, res) => {
    const { rows } = await banco.query(
      'UPDATE servicos SET ativo = false WHERE id = $1 AND barbearia_id = $2 RETURNING id',
      [lerId(req.params.id), res.locals.sessao.barbeariaId],
    );
    if (!rows[0]) throw naoEncontrado('Serviço');
    res.status(204).end();
  });

  return rotas;
}
