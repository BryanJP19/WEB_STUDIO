import pg from 'pg';
import { createExecutor } from '../executor.js';

// Fechas DATE como 'YYYY-MM-DD', NUMERIC y BIGINT como number.
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(1700, (v) => Number.parseFloat(v));
pg.types.setTypeParser(20, (v) => Number(v));

/** PostgreSQL / Supabase vía connection string (usa el pooler de Supabase en producción). */
export async function connectPostgres({ connectionString, ssl }) {
  if (!connectionString) throw new Error('DATABASE_URL es obligatorio para DB_CLIENT=supabase|postgres');
  const pool = new pg.Pool({ connectionString, ssl: ssl ? { rejectUnauthorized: false } : undefined, max: 10 });
  const runner = (client) => async ({ text, values }) => (await client.query(text, values)).rows;

  return {
    dialect: 'postgres',
    exec: createExecutor('postgres', runner(pool)),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(createExecutor('postgres', runner(client)));
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    runScript: (sql) => pool.query(sql),
    close: () => pool.end(),
  };
}
