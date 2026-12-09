import pg from 'pg';

/**
 * O que a API precisa de um banco. As rotas só conhecem esta interface,
 * então o mesmo código roda no PostgreSQL de verdade e no banco em memória dos testes.
 */
export interface Banco {
  /** Um comando SQL. Use $1, $2... para os valores: NUNCA monte SQL juntando strings. */
  query<T>(sql: string, valores?: unknown[]): Promise<{ rows: T[] }>;
  /** Vários comandos de uma vez, sem valores (usado nas migrações). */
  exec(sql: string): Promise<void>;
  fechar(): Promise<void>;
}

export function bancoPostgres(url: string): Banco {
  const pool = new pg.Pool({ connectionString: url });
  return {
    async query<T>(sql: string, valores?: unknown[]) {
      const resultado = await pool.query(sql, valores);
      return { rows: resultado.rows as T[] };
    },
    async exec(sql) {
      await pool.query(sql);
    },
    fechar: () => pool.end(),
  };
}
