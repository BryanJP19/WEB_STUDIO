import { mkdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { createExecutor } from '../executor.js';

/** Postgres embebido (WASM): ideal para desarrollo y pruebas, sin instalar nada. */
export async function connectPglite({ dataDir }) {
  if (!dataDir.startsWith('memory://')) mkdirSync(dataDir, { recursive: true });
  const pg = await PGlite.create(dataDir, {
    parsers: { 1082: (v) => v, 1700: (v) => Number.parseFloat(v), 20: (v) => Number(v) },
  });
  const runner = (client) => async ({ text, values }) => (await client.query(text, values)).rows;

  return {
    dialect: 'postgres',
    exec: createExecutor('postgres', runner(pg)),
    transaction: (fn) => pg.transaction((tx) => fn(createExecutor('postgres', runner(tx)))),
    runScript: (sql) => pg.exec(sql),
    close: () => pg.close(),
  };
}
