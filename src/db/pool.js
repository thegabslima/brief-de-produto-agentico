import pg from 'pg';
import { config } from '../config.js';

// count(*) volta como bigint (string); converte para número.
pg.types.setTypeParser(20, (v) => Number(v));

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 40 });

export function query(text, params) {
  return pool.query(text, params);
}

/** Executa fn(client) dentro de uma transação. */
export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
