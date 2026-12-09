import { randomBytes } from 'node:crypto';
import type { Banco } from './banco.js';
import { ErroHttp } from './erros.js';

/**
 * REGRAS DA AGENDA (o que faz este sistema valer dinheiro):
 * - só dentro do horário de funcionamento do dia (tabela horarios_funcionamento);
 * - o serviço inteiro tem que caber antes de fechar (corte de 45 min não começa 15 min antes de fechar);
 * - horários de "intervalo em intervalo" (ex.: a cada 30 min: 09:00, 09:30...);
 * - nada no passado nem em cima da hora (antecedência mínima);
 * - nada além de N dias à frente;
 * - o barbeiro não pode estar ocupado em nenhum minuto do serviço.
 *
 * O cálculo é UMA consulta SQL: o banco gera os horários candidatos e descarta os ocupados.
 * Tudo em horário LOCAL da barbearia e convertido para instante absoluto (AT TIME ZONE),
 * então funciona igual para uma barbearia em Manaus e outra em São Paulo.
 */
export interface Vaga {
  barbeiroId: number;
  inicio: Date;
  hora: string; // "09:30", no horário local da barbearia
}

export interface PedidoVagas {
  barbeariaId: number;
  servicoId: number;
  dia: string; // "2027-01-15", no horário local
  barbeiroId: number | null; // null = qualquer barbeiro
  agora: Date;
}

export async function horariosLivres(banco: Banco, p: PedidoVagas): Promise<Vaga[]> {
  const { rows } = await banco.query<Vaga>(
    `WITH b AS (
       SELECT fuso, intervalo_min, antecedencia_min, dias_a_frente
       FROM barbearias WHERE id = $1 AND ativa
     ),
     s AS (
       SELECT duracao_min FROM servicos WHERE id = $2 AND barbearia_id = $1 AND ativo
     ),
     h AS (
       SELECT abre, fecha FROM horarios_funcionamento
       WHERE barbearia_id = $1 AND dia_semana = EXTRACT(DOW FROM $3::date)
     ),
     -- todos os horários possíveis do dia, em hora local (ex.: 09:00, 09:30, ... até fechar - duração)
     candidatos AS (
       SELECT gs AS local
       FROM b, s, h,
            generate_series($3::date + h.abre,
                            $3::date + h.fecha - make_interval(mins => s.duracao_min),
                            make_interval(mins => b.intervalo_min)) AS gs
     ),
     equipe AS (
       SELECT id FROM barbeiros
       WHERE barbearia_id = $1 AND ativo AND ($4::int IS NULL OR id = $4::int)
     )
     SELECT e.id AS "barbeiroId",
            c.local AT TIME ZONE b.fuso AS inicio,
            to_char(c.local, 'HH24:MI') AS hora
     FROM candidatos c CROSS JOIN equipe e CROSS JOIN b CROSS JOIN s
     WHERE c.local AT TIME ZONE b.fuso >= $5::timestamptz + make_interval(mins => b.antecedencia_min)
       AND $3::date <= ($5::timestamptz AT TIME ZONE b.fuso)::date + b.dias_a_frente
       AND NOT EXISTS (
         SELECT 1 FROM agendamentos a
         WHERE a.barbeiro_id = e.id
           AND a.status = 'confirmado'
           -- && = "os dois intervalos se cruzam"
           AND tstzrange(a.inicio, a.fim) && tstzrange(
                 c.local AT TIME ZONE b.fuso,
                 (c.local + make_interval(mins => s.duracao_min)) AT TIME ZONE b.fuso)
       )
     ORDER BY inicio, e.id`,
    [p.barbeariaId, p.servicoId, p.dia, p.barbeiroId, p.agora.toISOString()],
  );
  return rows;
}

/** "2027-01-15" do instante, no fuso da barbearia (meia-noite em SP não é meia-noite em UTC). */
export function diaLocal(instante: Date, fuso: string): string {
  // en-CA formata como AAAA-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: fuso }).format(instante);
}

export interface NovoAgendamento {
  barbeariaId: number;
  fuso: string;
  servicoId: number;
  barbeiroId: number | null;
  inicio: Date;
  clienteNome: string;
  clienteTelefone: string;
  agora: Date;
}

/** SELECT reaproveitado: um agendamento já com os nomes de serviço e barbeiro. */
export const SELECT_AGENDAMENTO = `
  SELECT a.id, a.codigo, a.status, a.inicio, a.fim,
         a.preco_centavos AS "precoCentavos",
         a.cliente_nome AS "clienteNome", a.cliente_telefone AS "clienteTelefone",
         s.id AS "servicoId", s.nome AS servico,
         bb.id AS "barbeiroId", bb.nome AS barbeiro
  FROM agendamentos a
  JOIN servicos s ON s.id = a.servico_id
  JOIN barbeiros bb ON bb.id = a.barbeiro_id`;

export interface Agendamento {
  id: number;
  codigo: string;
  status: string;
  inicio: Date;
  fim: Date;
  precoCentavos: number;
  clienteNome: string;
  clienteTelefone: string;
  servicoId: number;
  servico: string;
  barbeiroId: number;
  barbeiro: string;
}

/**
 * Cria um agendamento. Usado pelo site (cliente) e pelo painel (dono marcando pelo telefone).
 * 1) confere se o horário pedido está entre as vagas livres (mesmas regras do GET);
 * 2) grava. Se outro cliente pegou a vaga entre o passo 1 e o 2, a restrição EXCLUDE
 *    do banco recusa (erro 23P01 → 409). A regra fica no banco, não só no código.
 */
export async function criarAgendamento(banco: Banco, n: NovoAgendamento): Promise<Agendamento> {
  const vagas = await horariosLivres(banco, {
    barbeariaId: n.barbeariaId,
    servicoId: n.servicoId,
    dia: diaLocal(n.inicio, n.fuso),
    barbeiroId: n.barbeiroId,
    agora: n.agora,
  });
  // Sem barbeiro escolhido: fica com o primeiro livre naquele horário.
  const vaga = vagas.find((v) => v.inicio.getTime() === n.inicio.getTime());
  if (!vaga) throw new ErroHttp(409, 'Horário indisponível. Escolha outro.');

  // Código difícil de adivinhar (96 bits): é a "senha" do cliente para ver/cancelar.
  const codigo = randomBytes(12).toString('base64url');

  const { rows } = await banco.query<{ id: number }>(
    `INSERT INTO agendamentos
       (barbearia_id, servico_id, barbeiro_id, cliente_nome, cliente_telefone,
        inicio, fim, preco_centavos, codigo)
     SELECT $1, s.id, $3, $4, $5, $6::timestamptz,
            $6::timestamptz + make_interval(mins => s.duracao_min), s.preco_centavos, $7
     FROM servicos s WHERE s.id = $2 AND s.barbearia_id = $1
     RETURNING id`,
    [n.barbeariaId, n.servicoId, vaga.barbeiroId, n.clienteNome, n.clienteTelefone, n.inicio.toISOString(), codigo],
  );
  const criado = rows[0];
  if (!criado) throw new ErroHttp(409, 'Horário indisponível. Escolha outro.');
  return buscarAgendamento(banco, n.barbeariaId, criado.id);
}

export async function buscarAgendamento(banco: Banco, barbeariaId: number, id: number): Promise<Agendamento> {
  const { rows } = await banco.query<Agendamento>(
    `${SELECT_AGENDAMENTO} WHERE a.barbearia_id = $1 AND a.id = $2`,
    [barbeariaId, id],
  );
  const agendamento = rows[0];
  if (!agendamento) throw new ErroHttp(404, 'Agendamento não encontrado');
  return agendamento;
}
