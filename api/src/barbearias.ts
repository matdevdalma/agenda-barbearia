import type { Banco } from './banco.js';
import { gerarHash } from './seguranca/senha.js';

/**
 * Cadastro de uma barbearia CLIENTE (o que acontece quando você fecha uma venda).
 * Tudo numa transação: barbearia, horários, serviços, barbeiros e o login do dono.
 */
export interface NovaBarbearia {
  slug: string;
  nome: string;
  whatsapp?: string;
  admin: { nome: string; email: string; senha: string };
  horarios?: { diaSemana: number; abre: string; fecha: string }[];
  servicos?: { nome: string; descricao?: string; precoCentavos: number; duracaoMin: number }[];
  barbeiros?: { nome: string; especialidade?: string }[];
}

/** Padrão para cliente novo: segunda a sábado, 09:00 às 19:00 (o dono ajusta no painel). */
export const HORARIO_PADRAO = [1, 2, 3, 4, 5, 6].map((diaSemana) => ({ diaSemana, abre: '09:00', fecha: '19:00' }));

export async function cadastrarBarbearia(banco: Banco, n: NovaBarbearia): Promise<number> {
  const senhaHash = await gerarHash(n.admin.senha);
  return banco.transacao(async (tx) => {
    const { rows } = await tx.query<{ id: number }>(
      'INSERT INTO barbearias (slug, nome, whatsapp) VALUES ($1, $2, $3) RETURNING id',
      [n.slug, n.nome, n.whatsapp ?? ''],
    );
    const id = rows[0]!.id;

    for (const h of n.horarios ?? HORARIO_PADRAO) {
      await tx.query(
        'INSERT INTO horarios_funcionamento (barbearia_id, dia_semana, abre, fecha) VALUES ($1, $2, $3, $4)',
        [id, h.diaSemana, h.abre, h.fecha],
      );
    }
    for (const s of n.servicos ?? []) {
      await tx.query(
        'INSERT INTO servicos (barbearia_id, nome, descricao, preco_centavos, duracao_min) VALUES ($1, $2, $3, $4, $5)',
        [id, s.nome, s.descricao ?? '', s.precoCentavos, s.duracaoMin],
      );
    }
    // A agenda é por barbeiro: sem nenhum, não há horários. Barbearia de um homem só = o próprio dono.
    for (const b of n.barbeiros?.length ? n.barbeiros : [{ nome: n.admin.nome }]) {
      await tx.query('INSERT INTO barbeiros (barbearia_id, nome, especialidade) VALUES ($1, $2, $3)', [
        id,
        b.nome,
        'especialidade' in b ? (b.especialidade ?? '') : '',
      ]);
    }
    await tx.query('INSERT INTO administradores (barbearia_id, nome, email, senha_hash) VALUES ($1, $2, $3, $4)', [
      id,
      n.admin.nome,
      n.admin.email.toLowerCase(),
      senhaHash,
    ]);
    return id;
  });
}

/** Login da demonstração. Só existe no banco em memória / de desenvolvimento. */
export const DEMO = { slug: 'navalha-dourada', email: 'dono@navalhadourada.demo', senha: 'demo12345' };

/**
 * Apaga a demo (o ON DELETE CASCADE leva junto serviços, barbeiros, agendamentos...) e cria de novo.
 * Usado na vitrine pública: o que os visitantes bagunçaram some quando o servidor reinicia.
 */
export async function recriarDemo(banco: Banco): Promise<void> {
  await banco.query('DELETE FROM barbearias WHERE slug = $1', [DEMO.slug]);
  await cadastrarDemo(banco);
}

/** A barbearia fictícia do site-barbearia (mesmos dados do config.js), para testar e demonstrar. */
export async function cadastrarDemo(banco: Banco): Promise<void> {
  const { rows } = await banco.query('SELECT 1 FROM barbearias WHERE slug = $1', [DEMO.slug]);
  if (rows.length) return;
  await cadastrarBarbearia(banco, {
    slug: DEMO.slug,
    nome: 'Navalha Dourada',
    admin: { nome: 'Dono da Navalha', email: DEMO.email, senha: DEMO.senha },
    horarios: [
      { diaSemana: 1, abre: '13:00', fecha: '20:00' },
      { diaSemana: 2, abre: '09:00', fecha: '20:00' },
      { diaSemana: 3, abre: '09:00', fecha: '20:00' },
      { diaSemana: 4, abre: '09:00', fecha: '21:00' },
      { diaSemana: 5, abre: '09:00', fecha: '21:00' },
      { diaSemana: 6, abre: '08:00', fecha: '18:00' },
    ],
    servicos: [
      { nome: 'Corte', precoCentavos: 6000, duracaoMin: 45, descricao: 'Tesoura ou máquina, lavagem e finalização com pomada.' },
      { nome: 'Barba', precoCentavos: 4500, duracaoMin: 30, descricao: 'Toalha quente, navalha e óleo. O ritual completo.' },
      { nome: 'Corte + Barba', precoCentavos: 9500, duracaoMin: 75, descricao: 'O combo da casa. Você sai outra pessoa.' },
      { nome: 'Pigmentação', precoCentavos: 4000, duracaoMin: 30, descricao: 'Disfarça falhas na barba ou no cabelo.' },
      { nome: 'Sobrancelha', precoCentavos: 2000, duracaoMin: 15, descricao: 'Na navalha ou na pinça, alinhamento discreto.' },
      { nome: 'Luzes / Platinado', precoCentavos: 15000, duracaoMin: 120, descricao: 'Descoloração com tratamento para não detonar o fio.' },
    ],
    barbeiros: [
      { nome: 'Rafael', especialidade: 'Degradê e navalhado' },
      { nome: 'Diego', especialidade: 'Barba e visagismo' },
      { nome: 'Lucas', especialidade: 'Tesoura e clássicos' },
    ],
  });
}
