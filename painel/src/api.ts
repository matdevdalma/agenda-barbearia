import type {
  Agendamento, Barbeiro, Configuracao, Horario, Resumo, Servico, Sessao, Status, Vaga,
} from './tipos';

/**
 * Toda conversa com a API passa por aqui.
 * - Em desenvolvimento, "/api" vai para a API pelo proxy do Vite (vite.config.ts).
 * - Publicado (painel num domínio, API em outro), VITE_API_URL diz onde a API está.
 */
const BASE = `${import.meta.env.VITE_API_URL ?? ''}/api`;

export class ErroApi extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly detalhes: { campo: string; mensagem: string }[] = [],
  ) {
    super(message);
  }
}

let token: string | null = null;
let aoExpirar: () => void = () => {};

/** A sessão (sessao.tsx) entrega o token e o que fazer quando ele expira. */
export function configurarApi(novoToken: string | null, expirou: () => void) {
  token = novoToken;
  aoExpirar = expirou;
}

async function pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(BASE + caminho, {
      method: metodo,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi(0, 'Sem conexão com o servidor. Confira a internet.');
  }

  // Token vencido (8 h) ou inválido: volta para o login.
  if (resposta.status === 401 && token) aoExpirar();
  if (resposta.status === 204) return undefined as T;

  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new ErroApi(resposta.status, dados.erro ?? 'Algo deu errado', dados.detalhes);
  return dados as T;
}

const q = (params: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') p.set(k, String(v));
  return `?${p}`;
};

export type DadosServico = Omit<Servico, 'id'>;
export type DadosBarbeiro = Omit<Barbeiro, 'id'>;
export interface DadosAgendamento {
  servicoId: number;
  barbeiroId: number | null;
  inicio: string;
  clienteNome: string;
  clienteTelefone: string;
}

export const api = {
  login: (email: string, senha: string) => pedir<Sessao>('POST', '/admin/login', { email, senha }),
  trocarSenha: (senhaAtual: string, novaSenha: string) => pedir<void>('PUT', '/admin/senha', { senhaAtual, novaSenha }),

  configuracao: () => pedir<Configuracao>('GET', '/admin/barbearia'),
  salvarConfiguracao: (c: Omit<Configuracao, 'slug' | 'ativa'>) => pedir<Configuracao>('PUT', '/admin/barbearia', c),
  horarios: () => pedir<Horario[]>('GET', '/admin/horarios'),
  salvarHorarios: (h: Horario[]) => pedir<Horario[]>('PUT', '/admin/horarios', h),

  servicos: () => pedir<Servico[]>('GET', '/admin/servicos'),
  criarServico: (s: DadosServico) => pedir<Servico>('POST', '/admin/servicos', s),
  salvarServico: (id: number, s: DadosServico) => pedir<Servico>('PUT', `/admin/servicos/${id}`, s),

  barbeiros: () => pedir<Barbeiro[]>('GET', '/admin/barbeiros'),
  criarBarbeiro: (b: DadosBarbeiro) => pedir<Barbeiro>('POST', '/admin/barbeiros', b),
  salvarBarbeiro: (id: number, b: DadosBarbeiro) => pedir<Barbeiro>('PUT', `/admin/barbeiros/${id}`, b),

  agendamentos: (dia: string, barbeiro?: number) =>
    pedir<Agendamento[]>('GET', `/admin/agendamentos${q({ dia, barbeiro })}`),
  criarAgendamento: (a: DadosAgendamento) => pedir<Agendamento>('POST', '/admin/agendamentos', a),
  mudarStatus: (id: number, status: Status) => pedir<Agendamento>('PATCH', `/admin/agendamentos/${id}`, { status }),
  resumo: (de: string, ate: string) => pedir<Resumo>('GET', `/admin/resumo${q({ de, ate })}`),

  /** Vagas vêm da rota pública: o painel enxerga exatamente o que o cliente enxerga no site. */
  vagas: (slug: string, servico: number, dia: string, barbeiro?: number) =>
    pedir<Vaga[]>('GET', `/b/${slug}/horarios-livres${q({ servico, dia, barbeiro })}`),
};
