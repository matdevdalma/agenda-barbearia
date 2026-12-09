import { Router } from 'express';
import { z } from 'zod';
import { buscarAgendamento, criarAgendamento, SELECT_AGENDAMENTO } from '../../agenda.js';
import type { Banco } from '../../banco.js';
import { ErroHttp } from '../../erros.js';
import * as v from '../../validacao.js';

/** A agenda do dono: ver o dia, marcar pelo telefone/balcão, dar baixa e ver o faturamento. */
export function rotasAgenda(banco: Banco, agora: () => Date) {
  const rotas = Router();

  const fusoDa = async (barbeariaId: number) => {
    const { rows } = await banco.query<{ fuso: string }>('SELECT fuso FROM barbearias WHERE id = $1', [barbeariaId]);
    return rows[0]?.fuso ?? 'America/Sao_Paulo';
  };

  // GET /agendamentos?dia=2027-01-15&barbeiro=2&status=confirmado
  const filtro = z.object({
    dia: v.dia,
    barbeiro: v.id.optional(),
    status: z.enum(['confirmado', 'cancelado', 'concluido', 'faltou']).optional(),
  });

  rotas.get('/agendamentos', async (req, res) => {
    const f = filtro.parse(req.query);
    // O "dia" é no horário da barbearia: converte cada início para o fuso dela antes de comparar.
    const { rows } = await banco.query(
      `${SELECT_AGENDAMENTO}
       JOIN barbearias b ON b.id = a.barbearia_id
       WHERE a.barbearia_id = $1
         AND (a.inicio AT TIME ZONE b.fuso)::date = $2::date
         AND ($3::int IS NULL OR a.barbeiro_id = $3::int)
         AND ($4::text IS NULL OR a.status = $4::text)
       ORDER BY a.inicio, bb.nome`,
      [res.locals.sessao.barbeariaId, f.dia, f.barbeiro ?? null, f.status ?? null],
    );
    res.json(rows);
  });

  // O dono marca pelo painel (cliente que ligou ou chegou na hora): mesmas regras do site.
  const corpoNovo = z.object({
    servicoId: v.id,
    barbeiroId: v.id.nullish(),
    inicio: z.iso.datetime({ offset: true }),
    clienteNome: z.string().trim().min(2).max(80),
    clienteTelefone: v.telefone,
  });

  rotas.post('/agendamentos', async (req, res) => {
    const d = corpoNovo.parse(req.body);
    const barbeariaId = res.locals.sessao.barbeariaId;
    const agendamento = await criarAgendamento(banco, {
      ...d,
      barbeariaId,
      fuso: await fusoDa(barbeariaId),
      barbeiroId: d.barbeiroId ?? null,
      inicio: new Date(d.inicio),
      agora: agora(),
    });
    res.status(201).json(agendamento);
  });

  // Dar baixa: concluido (atendeu e recebeu), faltou (não apareceu) ou cancelado.
  // "faltou" serve para o dono saber quem costuma furar (e cobrar sinal no futuro).
  const corpoStatus = z.object({ status: z.enum(['confirmado', 'cancelado', 'concluido', 'faltou']) });

  rotas.patch('/agendamentos/:id', async (req, res) => {
    const id = v.lerId(req.params.id);
    const { status } = corpoStatus.parse(req.body);
    const barbeariaId = res.locals.sessao.barbeariaId;
    // Voltar para "confirmado" pode bater com outro horário já ocupado: o banco recusa (409).
    const { rows } = await banco.query(
      'UPDATE agendamentos SET status = $3 WHERE id = $1 AND barbearia_id = $2 RETURNING id',
      [id, barbeariaId, status],
    );
    if (!rows[0]) throw new ErroHttp(404, 'Agendamento não encontrado');
    res.json(await buscarAgendamento(banco, barbeariaId, id));
  });

  // GET /resumo?de=2027-01-01&ate=2027-01-31 → números do período, no total e por barbeiro.
  // FILTER conta cada status numa passada só pela tabela.
  const periodo = z.object({ de: v.dia, ate: v.dia }).refine((p) => p.ate >= p.de, 'Período inválido');

  rotas.get('/resumo', async (req, res) => {
    const p = periodo.parse(req.query);
    const { rows } = await banco.query<Record<string, unknown> & { barbeiroId: number | null }>(
      `SELECT bb.id AS "barbeiroId", bb.nome AS barbeiro,
              count(*) FILTER (WHERE a.status = 'concluido')::int AS concluidos,
              count(*) FILTER (WHERE a.status = 'confirmado')::int AS confirmados,
              count(*) FILTER (WHERE a.status = 'cancelado')::int AS cancelados,
              count(*) FILTER (WHERE a.status = 'faltou')::int AS faltas,
              COALESCE(sum(a.preco_centavos) FILTER (WHERE a.status = 'concluido'), 0)::int AS "faturamentoCentavos"
       FROM agendamentos a
       JOIN barbearias b ON b.id = a.barbearia_id
       JOIN barbeiros bb ON bb.id = a.barbeiro_id
       WHERE a.barbearia_id = $1
         AND (a.inicio AT TIME ZONE b.fuso)::date BETWEEN $2::date AND $3::date
       GROUP BY ROLLUP ((bb.id, bb.nome))
       ORDER BY bb.nome NULLS FIRST`,
      [res.locals.sessao.barbeariaId, p.de, p.ate],
    );
    // ROLLUP acrescenta uma linha com barbeiroId nulo: o total geral.
    const total = rows.find((r) => r.barbeiroId === null);
    const vazio = { concluidos: 0, confirmados: 0, cancelados: 0, faltas: 0, faturamentoCentavos: 0 };
    const { barbeiroId: _b, barbeiro: _n, ...totais } = total ?? { barbeiroId: null, barbeiro: null, ...vazio };
    res.json({ ...p, total: totais, porBarbeiro: rows.filter((r) => r.barbeiroId !== null) });
  });

  return rotas;
}
