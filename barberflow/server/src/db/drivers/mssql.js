import sql from 'mssql';
import { createExecutor } from '../executor.js';

/** Convierte columnas DATE a 'YYYY-MM-DD' para que todos los motores devuelvan lo mismo. */
function normalize(result) {
  const rows = result.recordset ?? [];
  const cols = rows.columns ?? {};
  const dateCols = Object.keys(cols).filter((c) => cols[c].type === sql.Date);
  if (dateCols.length === 0) return rows;
  for (const row of rows) {
    for (const c of dateCols) if (row[c] instanceof Date) row[c] = row[c].toISOString().slice(0, 10);
  }
  return rows;
}

/** Microsoft SQL Server (on-premise o Azure SQL). */
export async function connectMssql(cfg) {
  const pool = await new sql.ConnectionPool({
    server: cfg.server,
    port: cfg.port,
    database: cfg.database,
    user: cfg.user,
    password: cfg.password,
    options: { encrypt: cfg.encrypt, trustServerCertificate: cfg.trustServerCertificate, useUTC: true },
    pool: { max: 10 },
  }).connect();

  const runner = (makeRequest) => async ({ text, params }) => {
    const request = makeRequest();
    for (const [name, value] of Object.entries(params)) {
      if (typeof value === 'number' && !Number.isInteger(value)) request.input(name, sql.Decimal(12, 2), value);
      else request.input(name, value);
    }
    return normalize(await request.query(text));
  };

  return {
    dialect: 'mssql',
    exec: createExecutor('mssql', runner(() => pool.request())),
    async transaction(fn) {
      const tx = new sql.Transaction(pool);
      await tx.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);
      try {
        const result = await fn(createExecutor('mssql', runner(() => new sql.Request(tx))));
        await tx.commit();
        return result;
      } catch (err) {
        await tx.rollback().catch(() => {});
        throw err;
      }
    },
    // Los scripts de SQL Server se separan por lotes con GO.
    async runScript(script) {
      for (const batch of script.split(/^\s*GO\s*$/im).map((b) => b.trim()).filter(Boolean)) {
        await pool.request().batch(batch);
      }
    },
    close: () => pool.close(),
  };
}
