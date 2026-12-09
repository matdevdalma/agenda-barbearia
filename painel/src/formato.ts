// Funções puras de formatação (sem React): fáceis de testar e reaproveitar.

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 6000 → "R$ 60,00" */
export const reais = (centavos: number) => moeda.format(centavos / 100);

/** "60", "60,5", "1.200,00" → centavos (ou null se não for um valor válido). */
export function centavosDeTexto(texto: string): number | null {
  const limpo = texto.replace(/[R$\s.]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(limpo)) return null;
  return Math.round(Number(limpo) * 100);
}

/** 6000 → "60,00" (para preencher o campo de edição). */
export const textoDeCentavos = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',');

/** Hora local da barbearia: o painel pode estar aberto num celular com outro fuso. */
export const hora = (iso: string, fuso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

/** "AAAA-MM-DD" de hoje no fuso da barbearia. */
export const hoje = (fuso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: fuso }).format(new Date());

/** Soma dias numa data "AAAA-MM-DD" (meio-dia UTC evita pular dia por fuso). */
export function somarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "2027-01-15" → "sexta-feira, 15 de janeiro" */
export const diaPorExtenso = (dia: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(`${dia}T12:00:00Z`),
  );

/** Primeiro e último dia do mês "AAAA-MM". */
export function limitesDoMes(mes: string): { de: string; ate: string } {
  const [ano, m] = mes.split('-').map(Number) as [number, number];
  const ultimo = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  return { de: `${mes}-01`, ate: `${mes}-${String(ultimo).padStart(2, '0')}` };
}

/** "11987654321" → "(11) 98765-4321" */
export function telefone(t: string): string {
  const d = t.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
}

/** Link para o dono chamar o cliente no WhatsApp (grátis, abre o app dele). */
export const whatsappCliente = (t: string) => {
  const d = t.replace(/\D/g, '');
  return `https://wa.me/${d.length <= 11 ? `55${d}` : d}`;
};

export const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export const ROTULO_STATUS = {
  confirmado: 'Confirmado',
  concluido: 'Atendido',
  faltou: 'Faltou',
  cancelado: 'Cancelado',
} as const;
