import request from 'supertest';
import { criarApp, type OpcoesApp } from '../src/app.js';
import type { Banco } from '../src/banco.js';
import { bancoMemoria } from '../src/banco-memoria.js';
import { cadastrarDemo, DEMO } from '../src/barbearias.js';
import { migrar } from '../src/migrar.js';

/** Relógio fixo dos testes: quinta-feira, 14/01/2027, 09:00 em São Paulo (12:00 UTC). */
export const AGORA = new Date('2027-01-14T12:00:00Z');
export const SEXTA = '2027-01-15'; // Navalha Dourada abre 09:00–21:00
export const DOMINGO = '2027-01-17'; // fechado
export const BASE = `/api/b/${DEMO.slug}`;

/** "09:00 de sexta em SP" → instante ISO em UTC. */
export const sexta = (hora: string) => new Date(`${SEXTA}T${hora}:00-03:00`).toISOString();

export interface Ambiente {
  banco: Banco;
  app: ReturnType<typeof criarApp>;
  login(email?: string, senha?: string): Promise<string>;
  idServico(nome: string): Promise<number>;
  idBarbeiro(nome: string): Promise<number>;
}

/** Banco novo em memória + migrações + barbearia demo + app com relógio fixo. */
export async function criarAmbiente(op: Partial<OpcoesApp> = {}): Promise<Ambiente> {
  const banco = await bancoMemoria();
  await migrar(banco, () => {});
  await cadastrarDemo(banco);
  const app = criarApp(banco, { jwtSegredo: 'segredo-so-de-teste', agora: () => AGORA, ...op });

  const idPorNome = async (tabela: 'servicos' | 'barbeiros', nome: string) => {
    const { rows } = await banco.query<{ id: number }>(`SELECT id FROM ${tabela} WHERE nome = $1`, [nome]);
    if (!rows[0]) throw new Error(`${nome} não existe em ${tabela}`);
    return rows[0].id;
  };

  return {
    banco,
    app,
    async login(email = DEMO.email, senha = DEMO.senha) {
      const r = await request(app).post('/api/admin/login').send({ email, senha });
      if (r.status !== 200) throw new Error(`login falhou: ${r.status}`);
      return r.body.token as string;
    },
    idServico: (nome) => idPorNome('servicos', nome),
    idBarbeiro: (nome) => idPorNome('barbeiros', nome),
  };
}
