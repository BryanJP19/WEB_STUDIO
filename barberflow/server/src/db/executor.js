import { compile, buildInsert, buildUpdate, buildLock } from './sql.js';

/**
 * Crea la API común de acceso a datos sobre una función `run(compiled)` del driver.
 * Todos los repositorios usan solo esta API, así cambiar de motor es cambiar DB_CLIENT.
 */
export function createExecutor(dialect, run) {
  const exec = {
    dialect,
    async query(sql, params = {}) {
      return run(compile(sql, params, dialect));
    },
    async one(sql, params = {}) {
      const rows = await exec.query(sql, params);
      return rows[0] ?? null;
    },
    async insert(table, row) {
      const rows = await exec.query(buildInsert(dialect, table, row), row);
      return rows[0];
    },
    async update(table, id, patch) {
      const sql = buildUpdate(dialect, table, patch);
      if (!sql) return exec.one(`SELECT * FROM ${table} WHERE id = :id`, { id });
      const rows = await exec.query(sql, { ...patch, id });
      return rows[0] ?? null;
    },
    async remove(table, id) {
      await exec.query(`DELETE FROM ${table} WHERE id = :id`, { id });
    },
    async lock(table, id) {
      return exec.one(buildLock(dialect, table), { id });
    },
  };
  return exec;
}
