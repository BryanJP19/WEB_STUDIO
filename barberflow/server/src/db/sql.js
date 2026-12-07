/**
 * Utilidades SQL portables entre PostgreSQL (Supabase / PGlite) y SQL Server.
 *
 * Las consultas de los repositorios usan parámetros con nombre `:nombre`.
 * Aquí se traducen a `$1, $2…` (Postgres) o `@nombre` (SQL Server).
 * Un parámetro array se expande para `IN (:ids)`; un array vacío se vuelve NULL
 * (así `IN (NULL)` no coincide con nada en vez de romper la consulta).
 */
const PARAM_RE = /(?<![:\w]):([a-zA-Z_][a-zA-Z0-9_]*)/g;

export function compile(sql, params = {}, dialect) {
  const values = [];
  const named = {};
  const pgIndex = new Map();

  const placeholder = (name, value) => {
    if (dialect === 'mssql') {
      named[name] = value;
      return `@${name}`;
    }
    if (!pgIndex.has(name)) {
      values.push(value);
      pgIndex.set(name, values.length);
    }
    return `$${pgIndex.get(name)}`;
  };

  const text = sql.replace(PARAM_RE, (_, name) => {
    if (!(name in params)) throw new Error(`Falta el parámetro SQL :${name}`);
    const value = params[name];
    if (Array.isArray(value)) {
      if (value.length === 0) return 'NULL';
      return value.map((v, i) => placeholder(`${name}_${i}`, v)).join(', ');
    }
    return placeholder(name, value === undefined ? null : value);
  });

  return dialect === 'mssql' ? { text, params: named } : { text, values };
}

const IDENT_RE = /^[a-z_][a-z0-9_]*$/;
export function ident(name) {
  if (!IDENT_RE.test(name)) throw new Error(`Identificador SQL no válido: ${name}`);
  return name;
}

/** INSERT que devuelve la fila creada, en el dialecto correcto. */
export function buildInsert(dialect, table, row) {
  const cols = Object.keys(row).filter((k) => row[k] !== undefined).map(ident);
  const vals = cols.map((c) => `:${c}`).join(', ');
  const colList = cols.join(', ');
  if (dialect === 'mssql') {
    return `INSERT INTO ${ident(table)} (${colList}) OUTPUT INSERTED.* VALUES (${vals})`;
  }
  return `INSERT INTO ${ident(table)} (${colList}) VALUES (${vals}) RETURNING *`;
}

/** UPDATE por id que devuelve la fila actualizada. */
export function buildUpdate(dialect, table, patch) {
  const cols = Object.keys(patch).filter((k) => patch[k] !== undefined && k !== 'id').map(ident);
  if (cols.length === 0) return null;
  const sets = cols.map((c) => `${c} = :${c}`).join(', ');
  if (dialect === 'mssql') {
    return `UPDATE ${ident(table)} SET ${sets} OUTPUT INSERTED.* WHERE id = :id`;
  }
  return `UPDATE ${ident(table)} SET ${sets} WHERE id = :id RETURNING *`;
}

/** Bloqueo de fila para serializar reservas de un mismo barbero. */
export function buildLock(dialect, table) {
  if (dialect === 'mssql') return `SELECT id FROM ${ident(table)} WITH (UPDLOCK, HOLDLOCK) WHERE id = :id`;
  return `SELECT id FROM ${ident(table)} WHERE id = :id FOR UPDATE`;
}
