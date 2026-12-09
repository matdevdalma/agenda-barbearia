import { Router } from 'express';
import { z } from 'zod';
import type { Banco } from '../../banco.js';
import * as v from '../../validacao.js';

/** Configurações da barbearia e horário de funcionamento (o "config.js" do site, agora editável pelo dono). */
const corpoConfig = z.object({
  nome: z.string().trim().min(2).max(80),
  whatsapp: z.string().transform((t) => t.replace(/\D/g, '')).pipe(z.string().max(13)),
  fuso: v.fuso,
  intervaloMin: z.number().int().min(5).max(120),
  antecedenciaMin: z.number().int().min(0).max(7 * 24 * 60),
  diasAFrente: z.number().int().min(1).max(90),
});

const corpoHorarios = z
  .array(z.object({ diaSemana: z.number().int().min(0).max(6), abre: v.hora, fecha: v.hora }))
  .max(7)
  .refine((dias) => dias.every((d) => d.fecha > d.abre), 'O horário de fechar tem que ser depois do de abrir')
  .refine((dias) => new Set(dias.map((d) => d.diaSemana)).size === dias.length, 'Dia da semana repetido');

const SELECT_CONFIG = `
  SELECT slug, nome, whatsapp, fuso, ativa, intervalo_min AS "intervaloMin",
         antecedencia_min AS "antecedenciaMin", dias_a_frente AS "diasAFrente"
  FROM barbearias WHERE id = $1`;

const SELECT_HORARIOS = `
  SELECT dia_semana AS "diaSemana", to_char(abre, 'HH24:MI') AS abre, to_char(fecha, 'HH24:MI') AS fecha
  FROM horarios_funcionamento WHERE barbearia_id = $1 ORDER BY dia_semana`;

export function rotasBarbearia(banco: Banco) {
  const rotas = Router();

  rotas.get('/barbearia', async (_req, res) => {
    const { rows } = await banco.query(SELECT_CONFIG, [res.locals.sessao.barbeariaId]);
    res.json(rows[0]);
  });

  // slug e ativa NÃO são editáveis pelo dono: o slug está nos links já divulgados,
  // e ativa é controlada por quem vende (você), conforme o pagamento.
  rotas.put('/barbearia', async (req, res) => {
    const d = corpoConfig.parse(req.body);
    const id = res.locals.sessao.barbeariaId;
    await banco.query(
      `UPDATE barbearias SET nome = $2, whatsapp = $3, fuso = $4, intervalo_min = $5,
              antecedencia_min = $6, dias_a_frente = $7
       WHERE id = $1`,
      [id, d.nome, d.whatsapp, d.fuso, d.intervaloMin, d.antecedenciaMin, d.diasAFrente],
    );
    const { rows } = await banco.query(SELECT_CONFIG, [id]);
    res.json(rows[0]);
  });

  rotas.get('/horarios', async (_req, res) => {
    const { rows } = await banco.query(SELECT_HORARIOS, [res.locals.sessao.barbeariaId]);
    res.json(rows);
  });

  // Recebe a semana inteira e substitui a anterior. Dia que não vier = fechado.
  // Em TRANSAÇÃO: se um INSERT falhar no meio, o DELETE é desfeito e a semana antiga continua.
  // Mudar o horário não cancela agendamentos já marcados.
  rotas.put('/horarios', async (req, res) => {
    const dias = corpoHorarios.parse(req.body);
    const id = res.locals.sessao.barbeariaId;
    await banco.transacao(async (tx) => {
      await tx.query('DELETE FROM horarios_funcionamento WHERE barbearia_id = $1', [id]);
      for (const d of dias) {
        await tx.query(
          'INSERT INTO horarios_funcionamento (barbearia_id, dia_semana, abre, fecha) VALUES ($1, $2, $3, $4)',
          [id, d.diaSemana, d.abre, d.fecha],
        );
      }
    });
    const { rows } = await banco.query(SELECT_HORARIOS, [id]);
    res.json(rows);
  });

  return rotas;
}
