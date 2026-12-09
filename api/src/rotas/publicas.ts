import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { buscarAgendamento, criarAgendamento, horariosLivres, type Agendamento } from '../agenda.js';
import type { Banco } from '../banco.js';
import { ErroHttp } from '../erros.js';
import * as v from '../validacao.js';

/**
 * ROTAS PÚBLICAS: o que o site da barbearia (ou um app) chama, sem login.
 * Todas começam com /api/b/<slug-da-barbearia>/...
 * Ex.: o site da Navalha Dourada chama GET /api/b/navalha-dourada/servicos.
 */
export interface BarbeariaCarregada {
  id: number;
  slug: string;
  nome: string;
  whatsapp: string;
  fuso: string;
  antecedenciaMin: number;
}

declare global {
  namespace Express {
    interface Locals {
      barbearia: BarbeariaCarregada;
    }
  }
}

export interface OpcoesPublicas {
  agora: () => Date;
  /** Máximo de agendamentos por IP por hora (anti-spam). */
  limiteAgendar: number;
}

export function rotasPublicas(banco: Banco, op: OpcoesPublicas) {
  const rotas = Router({ mergeParams: true });

  // Primeiro passo de toda rota: achar a barbearia pelo slug. Barbearia desativada
  // (mensalidade atrasada) responde como se não existisse.
  const carregar: RequestHandler = async (req, res, next) => {
    const { rows } = await banco.query<BarbeariaCarregada>(
      `SELECT id, slug, nome, whatsapp, fuso, antecedencia_min AS "antecedenciaMin"
       FROM barbearias WHERE slug = $1 AND ativa`,
      [req.params.slug],
    );
    const barbearia = rows[0];
    if (!barbearia) throw new ErroHttp(404, 'Barbearia não encontrada');
    res.locals.barbearia = barbearia;
    next();
  };
  rotas.use(carregar);

  // Dados para montar o site: nome, contato, regras da agenda e horário de funcionamento.
  rotas.get('/', async (_req, res) => {
    const b = res.locals.barbearia;
    const { rows: horarios } = await banco.query(
      `SELECT dia_semana AS "diaSemana", to_char(abre, 'HH24:MI') AS abre, to_char(fecha, 'HH24:MI') AS fecha
       FROM horarios_funcionamento WHERE barbearia_id = $1 ORDER BY dia_semana`,
      [b.id],
    );
    const { rows } = await banco.query(
      `SELECT intervalo_min AS "intervaloMin", antecedencia_min AS "antecedenciaMin",
              dias_a_frente AS "diasAFrente"
       FROM barbearias WHERE id = $1`,
      [b.id],
    );
    res.json({ slug: b.slug, nome: b.nome, whatsapp: b.whatsapp, fuso: b.fuso, agenda: rows[0], horarios });
  });

  rotas.get('/servicos', async (_req, res) => {
    const { rows } = await banco.query(
      `SELECT id, nome, descricao, preco_centavos AS "precoCentavos", duracao_min AS "duracaoMin"
       FROM servicos WHERE barbearia_id = $1 AND ativo ORDER BY preco_centavos, nome`,
      [res.locals.barbearia.id],
    );
    res.json(rows);
  });

  rotas.get('/barbeiros', async (_req, res) => {
    const { rows } = await banco.query(
      `SELECT id, nome, especialidade FROM barbeiros
       WHERE barbearia_id = $1 AND ativo ORDER BY nome`,
      [res.locals.barbearia.id],
    );
    res.json(rows);
  });

  // GET /horarios-livres?servico=1&dia=2027-01-15&barbeiro=2   (barbeiro é opcional)
  const filtroVagas = z.object({ servico: v.id, dia: v.dia, barbeiro: v.id.optional() });
  rotas.get('/horarios-livres', async (req, res) => {
    const q = filtroVagas.parse(req.query);
    const vagas = await horariosLivres(banco, {
      barbeariaId: res.locals.barbearia.id,
      servicoId: q.servico,
      dia: q.dia,
      barbeiroId: q.barbeiro ?? null,
      agora: op.agora(),
    });
    res.json(vagas);
  });

  // Anti-spam: sem isso, um robô enche a agenda de horários falsos.
  // Num produto maior: captcha (Cloudflare Turnstile é grátis) ou confirmação por SMS.
  const limitarAgendamentos = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: op.limiteAgendar,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { erro: 'Muitos agendamentos seguidos. Tente mais tarde ou chame no WhatsApp.' },
  });

  const corpoAgendamento = z.object({
    servicoId: v.id,
    barbeiroId: v.id.nullish(), // vazio = "qualquer barbeiro"
    inicio: z.iso.datetime({ offset: true }), // um "inicio" vindo de /horarios-livres
    clienteNome: z.string().trim().min(2).max(80),
    clienteTelefone: v.telefone,
  });

  rotas.post('/agendamentos', limitarAgendamentos, async (req, res) => {
    const d = corpoAgendamento.parse(req.body);
    const b = res.locals.barbearia;
    const agendamento = await criarAgendamento(banco, {
      barbeariaId: b.id,
      fuso: b.fuso,
      servicoId: d.servicoId,
      barbeiroId: d.barbeiroId ?? null,
      inicio: new Date(d.inicio),
      clienteNome: d.clienteNome,
      clienteTelefone: d.clienteTelefone,
      agora: op.agora(),
    });
    res.status(201).json({ ...paraCliente(agendamento), linkWhatsapp: linkWhatsapp(b, agendamento) });
  });

  // O cliente consulta/cancela com o código que recebeu (sem precisar de conta).
  const buscarPorCodigo = async (barbeariaId: number, codigo: unknown) => {
    const { rows } = await banco.query<{ id: number }>(
      'SELECT id FROM agendamentos WHERE barbearia_id = $1 AND codigo = $2',
      [barbeariaId, String(codigo)],
    );
    if (!rows[0]) throw new ErroHttp(404, 'Agendamento não encontrado');
    return buscarAgendamento(banco, barbeariaId, rows[0].id);
  };

  rotas.get('/agendamentos/:codigo', async (req, res) => {
    res.json(paraCliente(await buscarPorCodigo(res.locals.barbearia.id, req.params.codigo)));
  });

  // Cancelar pelo site só até a antecedência mínima. Depois disso, só falando com a barbearia.
  rotas.delete('/agendamentos/:codigo', async (req, res) => {
    const b = res.locals.barbearia;
    const atual = await buscarPorCodigo(b.id, req.params.codigo);
    if (atual.status !== 'confirmado') throw new ErroHttp(409, 'Este agendamento não está mais ativo');

    const limite = op.agora().getTime() + b.antecedenciaMin * 60_000;
    if (atual.inicio.getTime() < limite) {
      throw new ErroHttp(409, 'Está em cima da hora para cancelar pelo site. Fale com a barbearia.');
    }
    await banco.query(`UPDATE agendamentos SET status = 'cancelado' WHERE id = $1`, [atual.id]);
    res.json(paraCliente({ ...atual, status: 'cancelado' }));
  });

  return rotas;
}

/** O cliente não precisa ver ids internos nem o próprio telefone de volta. */
function paraCliente(a: Agendamento) {
  return {
    codigo: a.codigo,
    status: a.status,
    inicio: a.inicio,
    fim: a.fim,
    precoCentavos: a.precoCentavos,
    servico: a.servico,
    barbeiro: a.barbeiro,
    clienteNome: a.clienteNome,
  };
}

/**
 * Link pronto para o cliente avisar a barbearia pelo WhatsApp (grátis, sem API paga).
 * Mandar a confirmação AUTOMÁTICA pelo WhatsApp exige a API oficial do WhatsApp Business,
 * que é paga por conversa: seria um plano mais caro do produto.
 */
function linkWhatsapp(b: BarbeariaCarregada, a: Agendamento): string | null {
  if (!b.whatsapp) return null;
  const quando = new Intl.DateTimeFormat('pt-BR', {
    timeZone: b.fuso,
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(a.inicio);
  const texto = `Olá! Agendei ${a.servico} com ${a.barbeiro} para ${quando}. Código: ${a.codigo}`;
  return `https://wa.me/${b.whatsapp}?text=${encodeURIComponent(texto)}`;
}
