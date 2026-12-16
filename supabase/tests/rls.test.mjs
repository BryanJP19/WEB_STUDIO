// Prueba de migraciones y RLS sobre PostgreSQL en memoria (PGlite) con el esquema auth simulado.
// Ejecutar: npm run test:sql
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'

const repo = new URL('../..', import.meta.url).pathname
const db = new PGlite()
let fails = 0
const ok = (name, cond) => { console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}`); if (!cond) fails++ }

// --- Simulación mínima de Supabase: roles, esquema auth, auth.uid()
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
`)

const migs = readdirSync(`${repo}/supabase/migrations`).sort()
const apply = async () => { for (const f of migs) await db.exec(readFileSync(`${repo}/supabase/migrations/${f}`, 'utf8')) }

// Estado "producción": solo las 3 migraciones anteriores + seed + datos
for (const f of migs.slice(0, 3)) await db.exec(readFileSync(`${repo}/supabase/migrations/${f}`, 'utf8'))
await db.exec(readFileSync(`${repo}/supabase/seed.sql`, 'utf8'))
const U = { owner: '00000000-0000-0000-0000-000000000001', fin: '00000000-0000-0000-0000-000000000002', dev: '00000000-0000-0000-0000-000000000003', other: '00000000-0000-0000-0000-000000000004', admin2: '00000000-0000-0000-0000-000000000005' }
for (const [k, id] of Object.entries(U)) await db.exec(`insert into auth.users values ('${id}', '${k}@x.com', '{}')`)
await db.exec(`update public.profiles set role='admin' where id='${U.owner}'`)
await db.exec(`insert into public.clients (name, status) values ('Cliente previo', 'activo')`)

// Aplicar TODAS (incluida la nueva) dos veces: debe ser idempotente
await apply(); await apply()
ok('migraciones re-ejecutables', true)

const role = async (id) => (await db.query(`select role from public.profiles where id=$1`, [id])).rows[0].role
ok('admin existente pasa a superadmin', (await role(U.owner)) === 'superadmin')
ok('usuarios nuevos siguen como viewer', (await role(U.fin)) === 'viewer')

// Asignaciones desde SQL Editor (sin sesión): permitidas
await db.exec(`update public.profiles set role='finanzas' where id='${U.fin}';
               update public.profiles set role='desarrollador' where id='${U.dev}'`)

async function as(uid, sql, params = []) {
  await db.exec(`begin; set local role authenticated; select set_config('request.jwt.claim.sub', '${uid}', true);`)
  try { const r = await db.query(sql, params); await db.exec('commit'); return { rows: r.rows } }
  catch (e) { await db.exec('rollback'); return { error: e.message } }
}
async function asAnon(sql) {
  await db.exec(`begin; set local role anon; select set_config('request.jwt.claim.sub', '', true);`)
  try { const r = await db.query(sql); await db.exec('commit'); return { rows: r.rows } }
  catch (e) { await db.exec('rollback'); return { error: e.message } }
}

ok('superadmin sigue viendo clientes (is_admin)', (await as(U.owner, `select * from public.clients`)).rows?.length === 1)
ok('finanzas aún no ve clientes (políticas por módulo pendientes)', (await as(U.fin, `select * from public.clients`)).rows?.length === 0)
ok('has_permission: finanzas.ver para finanzas', (await as(U.fin, `select public.has_permission('finanzas.ver') v`)).rows[0].v === true)
ok('has_permission: desarrollador NO finanzas.ver', (await as(U.dev, `select public.has_permission('finanzas.ver') v`)).rows[0].v === false)
ok('has_permission: superadmin todo', (await as(U.owner, `select public.has_permission('usuarios.administrar') v`)).rows[0].v === true)
ok('my_permissions de desarrollador no incluye facturación', !(await as(U.dev, `select * from public.my_permissions() p`)).rows.some((r) => r.p.startsWith('facturacion') || r.p.startsWith('finanzas')))
ok('viewer sin permisos', (await as(U.other, `select count(*)::int n from public.my_permissions()`)).rows[0].n === 0)

// Cambios de rol
ok('nadie cambia su propio rol', !!(await as(U.owner, `update public.profiles set role='admin' where id='${U.owner}'`)).error)
const r1 = await as(U.fin, `update public.profiles set role='admin' where id='${U.fin}' returning id`)
ok('finanzas no se asciende', !!r1.error || r1.rows.length === 0)
ok('superadmin asigna admin', !(await as(U.owner, `update public.profiles set role='admin' where id='${U.admin2}'`)).error && (await role(U.admin2)) === 'admin')
ok('admin NO puede crear otro admin', !!(await as(U.admin2, `update public.profiles set role='admin' where id='${U.other}'`)).error)
ok('admin NO puede degradar al superadmin', !!(await as(U.admin2, `update public.profiles set role='viewer' where id='${U.owner}'`)).error)
ok('admin asigna rol soporte', !(await as(U.admin2, `update public.profiles set role='soporte' where id='${U.other}'`)).error && (await role(U.other)) === 'soporte')
ok('rol inexistente rechazado por FK', !!(await as(U.owner, `update public.profiles set role='hacker' where id='${U.other}'`)).error)

// Matriz de permisos
ok('admin no modifica la matriz', ((await as(U.admin2, `insert into public.role_permissions values ('soporte','finanzas.ver') returning 1`)).error ?? '') !== '')
ok('superadmin sí modifica la matriz', !(await as(U.owner, `insert into public.role_permissions values ('soporte','reportes.ver')`)).error)

// Bitácora
await as(U.owner, `update public.clients set notes='nota' where name='Cliente previo'`)
await as(U.owner, `update public.clients set updated_at=now() where name='Cliente previo'`)
const logs = (await db.query(`select * from public.activity_logs where entity='clients' and action='update'`)).rows
ok('bitácora registra el update con actor', logs.length === 1 && logs[0].actor_id === U.owner && logs[0].changes.notes.despues === 'nota')
ok('cambio solo de updated_at no se registra', logs.length === 1)
ok('cambios de rol quedan en bitácora', (await db.query(`select count(*)::int n from public.activity_logs where entity='profiles'`)).rows[0].n >= 4)
ok('superadmin lee la bitácora', (await as(U.owner, `select count(*)::int n from public.activity_logs`)).rows[0].n > 0)
ok('desarrollador no lee la bitácora', (await as(U.dev, `select count(*)::int n from public.activity_logs`)).rows[0].n === 0)
ok('nadie borra la bitácora desde la API', !!(await as(U.owner, `delete from public.activity_logs`)).error)
ok('nadie inserta en la bitácora desde la API', !!(await as(U.owner, `insert into public.activity_logs (action, entity) values ('insert','x')`)).error)

// Anónimo
ok('anónimo no lee roles', !!(await asAnon(`select * from public.roles`)).error)
ok('anónimo no llama has_permission', !!(await asAnon(`select public.has_permission('crm.ver')`)).error)
ok('anónimo sigue pudiendo enviar solicitudes', !(await asAnon(`insert into public.leads (request_id, source, name, phone) values ('req-12345678','contacto','Ana','8095551234')`)).error)

// Flujo existente: guardar cotización como superadmin
const q = await as(U.owner, `insert into public.quotations (client_id, title) select id, 'Web' from public.clients limit 1 returning id`)
const save = q.rows ? await as(U.owner, `select public.save_quotation($1, $2::jsonb, $3::jsonb)`, [q.rows[0].id, JSON.stringify({ title: 'Web', status: 'borrador', issue_date: '2026-12-16', valid_until: '2026-12-31', discount: 0 }), JSON.stringify([{ description: 'Sitio', quantity: 1, unit_price: 8500 }])]) : { error: q.error }
ok('save_quotation sigue funcionando para superadmin', !save.error)
if (save.error) console.log(save.error)

console.log(fails ? `\n${fails} fallos` : '\nTodo correcto')
process.exit(fails ? 1 : 0)
