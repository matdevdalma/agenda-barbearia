// Formatos que a API devolve (veja docs/API.md). Datas chegam como texto ISO em UTC.

export type Status = 'confirmado' | 'cancelado' | 'concluido' | 'faltou';

export interface Sessao {
  token: string;
  admin: { id: number; nome: string; email: string };
  barbearia: { id: number; slug: string; nome: string; ativa: boolean };
}

export interface Servico {
  id: number;
  nome: string;
  descricao: string;
  precoCentavos: number;
  duracaoMin: number;
  ativo: boolean;
}

export interface Barbeiro {
  id: number;
  nome: string;
  especialidade: string;
  ativo: boolean;
}

export interface Agendamento {
  id: number;
  codigo: string;
  status: Status;
  inicio: string;
  fim: string;
  precoCentavos: number;
  clienteNome: string;
  clienteTelefone: string;
  servicoId: number;
  servico: string;
  barbeiroId: number;
  barbeiro: string;
}

export interface Vaga {
  barbeiroId: number;
  inicio: string;
  hora: string;
}

export interface Horario {
  diaSemana: number; // 0 = domingo
  abre: string; // "09:00"
  fecha: string;
}

export interface Configuracao {
  slug: string;
  nome: string;
  whatsapp: string;
  fuso: string;
  ativa: boolean;
  intervaloMin: number;
  antecedenciaMin: number;
  diasAFrente: number;
}

export interface Totais {
  concluidos: number;
  confirmados: number;
  cancelados: number;
  faltas: number;
  faturamentoCentavos: number;
}

export interface Resumo {
  de: string;
  ate: string;
  total: Totais;
  porBarbeiro: (Totais & { barbeiroId: number; barbeiro: string })[];
}
