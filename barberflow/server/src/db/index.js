import { env } from '../config/env.js';

let driver = null;

/**
 * Conecta al motor indicado por DB_CLIENT:
 *   pglite   → Postgres embebido en ./.data (desarrollo, sin instalar nada)
 *   supabase → Supabase (PostgreSQL) vía DATABASE_URL
 *   postgres → cualquier PostgreSQL vía DATABASE_URL
 *   mssql    → Microsoft SQL Server vía MSSQL_*
 */
export async function connect(overrides = {}) {
  if (driver) return driver;
  const client = overrides.client ?? env.DB_CLIENT;
  switch (client) {
    case 'pglite': {
      const { connectPglite } = await import('./drivers/pglite.js');
      driver = await connectPglite({ dataDir: overrides.dataDir ?? env.PGLITE_DATA_DIR });
      break;
    }
    case 'supabase':
    case 'postgres': {
      const { connectPostgres } = await import('./drivers/postgres.js');
      driver = await connectPostgres({ connectionString: env.DATABASE_URL, ssl: env.DB_SSL || client === 'supabase' });
      break;
    }
    case 'mssql':
    case 'sqlserver': {
      const { connectMssql } = await import('./drivers/mssql.js');
      driver = await connectMssql(env.MSSQL);
      break;
    }
    default:
      throw new Error(`DB_CLIENT no soportado: ${client}`);
  }
  driver.client = client;
  return driver;
}

/** API de consultas para los repositorios (lanza si aún no se conectó). */
export const db = new Proxy(
  {},
  {
    get(_, prop) {
      if (!driver) throw new Error('Base de datos no conectada: llama a connect() primero');
      return driver.exec[prop];
    },
  },
);

/** Ejecuta fn(tx) dentro de una transacción; tx tiene la misma API que db. */
export function transaction(fn) {
  if (!driver) throw new Error('Base de datos no conectada');
  return driver.transaction(fn);
}

export function getDriver() {
  return driver;
}

export async function disconnect() {
  if (driver) await driver.close();
  driver = null;
}
