import { PGlite } from '@electric-sql/pglite';
import type { Banco } from './banco.js';

/** PostgreSQL rodando dentro do Node (PGlite): sem Docker, ideal para testes. */
export async function bancoMemoria(): Promise<Banco> {
  const db = new PGlite();
  await db.waitReady;
  return {
    async query<T>(sql: string, valores?: unknown[]) {
      const resultado = await db.query(sql, valores);
      return { rows: resultado.rows as T[] };
    },
    async exec(sql) {
      await db.exec(sql);
    },
    fechar: () => db.close(),
  };
}
