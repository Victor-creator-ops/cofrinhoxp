import fs from 'node:fs';
import path from 'node:path';
import { Pool, PoolClient, QueryResultRow, types } from 'pg';
import { env } from './env';

// NUMERIC e BIGINT chegam como string por padrão; aqui viram number.
types.setTypeParser(1700, (valor) => parseFloat(valor));
types.setTypeParser(20, (valor) => parseInt(valor, 10));
// TIMESTAMP (sem fuso) é gravado em UTC (sessão com timezone=UTC) e lido como UTC.
types.setTypeParser(1114, (valor) => new Date(`${valor.replace(' ', 'T')}Z`));
// DATE permanece 'YYYY-MM-DD' (evita deslocamento por fuso).
types.setTypeParser(1082, (valor) => valor);

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  options: '-c timezone=UTC',
});

pool.on('error', (error) => {
  console.error('[db] erro em conexão ociosa:', error.message);
});

export const SCHEMA_PATH = path.resolve(__dirname, '../../database/schema.sql');

/** Executa uma query parametrizada ($1, $2, ...) e devolve as linhas. */
export async function query<T extends QueryResultRow = QueryResultRow>(
  texto: string,
  params: readonly unknown[] = [],
): Promise<T[]> {
  const resultado = await pool.query<T>(texto, params as unknown[]);
  return resultado.rows;
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultado = await fn(client);
    await client.query('COMMIT');
    return resultado;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** Aplica database/schema.sql (idempotente). Um advisory lock evita corrida entre instâncias. */
export async function initSchema(): Promise<void> {
  const sql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock(727274)');
    await client.query(sql);
  } finally {
    await client.query('SELECT pg_advisory_unlock(727274)').catch(() => undefined);
    client.release();
  }
}

export async function connectDatabase(): Promise<void> {
  await pool.query('SELECT 1');
  if (env.DB_AUTO_INIT) {
    await initSchema();
    console.log('[db] schema aplicado.');
  }
  console.log('[db] PostgreSQL conectado.');
}

export async function disconnectDatabase(): Promise<void> {
  await pool.end();
}
