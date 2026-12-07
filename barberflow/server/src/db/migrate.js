import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../db');

const TABLES = [
  'notifications', 'waitlist', 'payments', 'appointment_services', 'appointments', 'promo_codes',
  'clients', 'services', 'barber_blocks', 'barber_schedules', 'barbers', 'users', 'branches',
  'settings', 'schema_migrations',
];

async function reset(driver) {
  const { exec, dialect } = driver;
  if (dialect === 'mssql') {
    for (const p of ['sp_barber_busy', 'sp_dashboard_metrics', 'sp_barber_commissions']) {
      await exec.query(`IF OBJECT_ID('${p}', 'P') IS NOT NULL DROP PROCEDURE ${p}`);
    }
    for (const v of ['v_barber_daily_earnings', 'v_appointment_details']) {
      await exec.query(`IF OBJECT_ID('${v}', 'V') IS NOT NULL DROP VIEW ${v}`);
    }
    for (const t of TABLES) await exec.query(`IF OBJECT_ID('${t}', 'U') IS NOT NULL DROP TABLE ${t}`);
  } else {
    await exec.query('DROP VIEW IF EXISTS v_barber_daily_earnings, v_appointment_details');
    await exec.query('DROP FUNCTION IF EXISTS fn_barber_busy(INT, DATE)');
    for (const t of TABLES) await exec.query(`DROP TABLE IF EXISTS ${t} CASCADE`);
  }
}

/** Aplica en orden los .sql pendientes del motor activo y los registra en schema_migrations. */
export async function runMigrations(driver, { reset: doReset = false, log = console.log } = {}) {
  const { exec, dialect } = driver;
  if (doReset) {
    await reset(driver);
    log('↺ Base de datos vaciada');
  }

  if (dialect === 'mssql') {
    await exec.query(`IF OBJECT_ID('schema_migrations', 'U') IS NULL
      CREATE TABLE schema_migrations (name NVARCHAR(200) PRIMARY KEY, applied_at DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET())`);
  } else {
    await exec.query(`CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(200) PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  }

  const folder = join(ROOT, dialect === 'mssql' ? 'mssql' : 'postgres');
  const files = readdirSync(folder)
    .filter((f) => /^\d+_.*\.sql$/.test(f))
    .sort();
  if (driver.client === 'supabase') files.push('supabase_rls.sql');

  const applied = new Set((await exec.query('SELECT name FROM schema_migrations')).map((r) => r.name));
  for (const file of files) {
    if (applied.has(file)) continue;
    await driver.runScript(readFileSync(join(folder, file), 'utf8'));
    await exec.query('INSERT INTO schema_migrations (name) VALUES (:name)', { name: file });
    log(`✔ ${file}`);
  }
}
