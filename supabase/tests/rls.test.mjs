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
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb, last_sign_in_at timestamptz);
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
for (const [k, id] of Object.entries(U)) await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${id}', '${k}@x.com', '{}')`)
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
ok('finanzas ve clientes (tiene crm.ver) pero aún no proyectos (módulo sin migrar)', (await as(U.fin, `select * from public.clients`)).rows?.length === 1 && (await as(U.fin, `select * from public.projects`)).rows?.length === 0)
ok('desarrollador no ve clientes (sin crm.ver)', (await as(U.dev, `select * from public.clients`)).rows?.length === 0)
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

// --- Fase 1: usuarios, fechas de cotización y dashboard
const users = await as(U.owner, `select * from public.admin_list_users()`)
ok('superadmin lista usuarios con correo', users.rows?.length === 5 && users.rows.every((u) => u.email.endsWith('@x.com')))
ok('desarrollador no lista usuarios', !!(await as(U.dev, `select * from public.admin_list_users()`)).error)
ok('anónimo no lista usuarios', !!(await asAnon(`select * from public.admin_list_users()`)).error)

const q2 = (await as(U.owner, `insert into public.quotations (client_id, title, status) select id, 'Tienda', 'enviada' from public.clients limit 1 returning id, sent_at, accepted_at`)).rows[0]
ok('crear cotización enviada fija sent_at', !!q2.sent_at && q2.accepted_at === null)
await as(U.owner, `insert into public.quotation_items (quotation_id, description, quantity, unit_price) values ($1, 'Tienda online', 1, 20000)`, [q2.id])
const acc = (await as(U.owner, `update public.quotations set status='aceptada' where id=$1 returning accepted_at`, [q2.id])).rows[0]
ok('aceptar fija accepted_at', !!acc.accepted_at)
const rev = (await as(U.owner, `update public.quotations set status='enviada' where id=$1 returning accepted_at, sent_at`, [q2.id])).rows[0]
ok('revertir aceptación borra accepted_at y conserva sent_at', rev.accepted_at === null && !!rev.sent_at)
await as(U.owner, `update public.quotations set status='aceptada' where id=$1`, [q2.id])

await as(U.owner, `insert into public.transactions (type, amount, date) values ('ingreso', 5000, current_date), ('gasto', 1200, current_date), ('ingreso', 999, current_date - 400)`)
await as(U.owner, `insert into public.projects (client_id, name, status, agreed_amount, start_date, due_date) select id, 'Atrasado', 'en_desarrollo', 10000, current_date - 30, current_date - 1 from public.clients limit 1`)
const today = new Date().toISOString().slice(0, 10)
const first = today.slice(0, 8) + '01'
const sum = await as(U.owner, `select public.dashboard_summary($1::date, $2::date) s`, [first, today])
const d = sum.rows?.[0]?.s
ok('dashboard: ingresos y gastos del período (excluye fuera de rango)', d && Number(d.income) === 5000 && Number(d.expenses) === 1200)
ok('dashboard: ventas = total de cotizaciones aceptadas', d && Number(d.sales) === 20000 && d.quotes_accepted === 1)
ok('dashboard: proyecto atrasado y por cobrar', d && d.late_projects === 1 && Number(d.receivable) === 10000)
ok('dashboard: serie mensual de al menos 6 meses', d && d.monthly.length >= 6 && Number(d.monthly.at(-1).income) === 5000)
ok('dashboard: rango invertido rechazado', !!(await as(U.owner, `select public.dashboard_summary(current_date, current_date - 1)`)).error)
ok('dashboard: desarrollador sin permiso', !!(await as(U.dev, `select public.dashboard_summary(current_date, current_date)`)).error)
ok('dashboard: finanzas tiene permiso pero RLS oculta datos (0)', Number((await as(U.fin, `select public.dashboard_summary(current_date - 30, current_date) s`)).rows?.[0]?.s.income) === 0)

// --- Registro abierto: una cuenta nueva entra pendiente y sin acceso a datos
const NEWU = '00000000-0000-0000-0000-000000000009'
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${NEWU}', 'nuevo@x.com', '{"full_name":"Persona Nueva"}')`)
const np = (await db.query(`select role, full_name from public.profiles where id=$1`, [NEWU])).rows[0]
ok('registro: perfil creado como viewer con su nombre', np?.role === 'viewer' && np?.full_name === 'Persona Nueva')
ok('registro: no ve clientes, solicitudes, cotizaciones ni finanzas',
  (await as(NEWU, `select (select count(*) from public.clients) + (select count(*) from public.leads) + (select count(*) from public.quotations) + (select count(*) from public.transactions) n`)).rows[0].n == 0)
ok('registro: solo ve su propio perfil', (await as(NEWU, `select count(*)::int n from public.profiles`)).rows[0].n === 1)
ok('registro: no puede darse un rol', !!(await as(NEWU, `update public.profiles set role='admin' where id='${NEWU}'`)).error || (await role(NEWU)) === 'viewer')
ok('registro: no puede pedir el dashboard ni la lista de usuarios', !!(await as(NEWU, `select public.dashboard_summary(current_date, current_date)`)).error && !!(await as(NEWU, `select * from public.admin_list_users()`)).error)
ok('registro: superadmin le da acceso', !(await as(U.owner, `update public.profiles set role='comercial' where id='${NEWU}'`)).error && (await role(NEWU)) === 'comercial')

// --- Fase 2: CRM
const COM = '00000000-0000-0000-0000-000000000010'
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${COM}', 'ventas@x.com', '{}'); update public.profiles set role='comercial' where id='${COM}'`)
// solicitud desde la web (anónimo) con el mismo teléfono que un cliente existente → no debe duplicar
await db.exec(`update public.clients set phone='809-555-1234', email='previo@x.com' where name='Cliente previo'`)
await asAnon(`insert into public.leads (request_id, source, name, phone, email, business_type, estimate_min, estimate_max) values ('req-dup-0001','cotizador','Previo Web','+1 (809) 555 1234','otro@x.com','Restaurante', 8500, 12000)`)
await asAnon(`insert into public.leads (request_id, source, name, phone, email, business_type, estimate_min) values ('req-new-0001','contacto','Marta Nueva','8295550000','marta@x.com','Clínica', 15000)`)
const lid = async (rid) => (await db.query(`select id from public.leads where request_id=$1`, [rid])).rows[0].id
const dupLead = await lid('req-dup-0001'), newLead = await lid('req-new-0001')
const clientsBefore = (await db.query(`select count(*)::int n from public.clients`)).rows[0].n

ok('comercial ve solicitudes', (await as(COM, `select count(*)::int n from public.leads`)).rows[0].n >= 2)
ok('desarrollador no ve solicitudes', (await as(U.dev, `select count(*)::int n from public.leads`)).rows[0].n === 0)
ok('desarrollador no puede convertir', !!(await as(U.dev, `select public.convert_lead($1)`, [newLead])).error)

const c1 = (await as(COM, `select public.convert_lead($1) r`, [dupLead])).rows?.[0]?.r
ok('convertir reutiliza el cliente con el mismo teléfono (sin duplicar)', c1?.created === false && c1?.matched_by === 'telefono' && (await db.query(`select count(*)::int n from public.clients`)).rows[0].n === clientsBefore)
const c2 = (await as(COM, `select public.convert_lead($1) r`, [newLead])).rows?.[0]?.r
ok('convertir crea cliente, contacto principal y oportunidad', c2?.created === true && !!c2?.opportunity_id &&
  (await db.query(`select count(*)::int n from public.contacts where client_id=$1 and is_primary`, [c2.client_id])).rows[0].n === 1 &&
  Number((await db.query(`select value from public.opportunities where id=$1`, [c2.opportunity_id])).rows[0].value) === 15000)
const c3 = (await as(COM, `select public.convert_lead($1) r`, [newLead])).rows?.[0]?.r
ok('convertir dos veces es idempotente', c3?.client_id === c2?.client_id && c3?.matched_by === 'ya_convertida' &&
  (await db.query(`select count(*)::int n from public.opportunities where lead_id=$1`, [newLead])).rows[0].n === 1)
ok('la solicitud queda convertida y enlazada', (await db.query(`select status, client_id from public.leads where id=$1`, [newLead])).rows[0].client_id === c2?.client_id)

const opp = c2.opportunity_id
ok('perder sin motivo se rechaza', !!(await as(COM, `update public.opportunities set stage='perdida' where id=$1`, [opp])).error)
const lost = (await as(COM, `update public.opportunities set stage='perdida', lost_reason='Precio' where id=$1 returning closed_at, probability`, [opp])).rows?.[0]
ok('perder con motivo fija cierre y probabilidad 0', !!lost?.closed_at && lost?.probability === 0)
const reopen = (await as(COM, `update public.opportunities set stage='propuesta' where id=$1 returning closed_at, lost_reason`, [opp])).rows?.[0]
ok('reabrir borra cierre y motivo', reopen?.closed_at === null && reopen?.lost_reason === null)
const won = (await as(COM, `update public.opportunities set stage='ganada' where id=$1 returning probability, closed_at`, [opp])).rows?.[0]
ok('ganar fija probabilidad 100', won?.probability === 100 && !!won?.closed_at)
ok('comercial no borra oportunidades (sin crm.eliminar)', (await as(COM, `delete from public.opportunities where id=$1 returning id`, [opp])).rows?.length === 0)

ok('dos contactos principales se rechazan', !!(await as(COM, `insert into public.contacts (client_id, name, is_primary) values ($1, 'Otro', true)`, [c2.client_id])).error)
ok('RNC con formato inválido se rechaza', !!(await as(COM, `update public.clients set rnc='12-3' where id=$1`, [c2.client_id])).error)
ok('RNC válido se acepta', !(await as(COM, `update public.clients set rnc='101234567', kind='empresa' where id=$1`, [c2.client_id])).error)

const tag = (await as(COM, `insert into public.tags (name, color) values ('VIP', 'violeta') returning id`)).rows?.[0]?.id
ok('etiquetar cliente', !!tag && !(await as(COM, `insert into public.client_tags values ($1, $2)`, [c2.client_id, tag])).error)
ok('etiqueta duplicada (mayúsculas) se rechaza', !!(await as(COM, `insert into public.tags (name) values ('vip')`)).error)

await as(COM, `insert into public.activities (kind, subject, client_id, due_at) values ('llamada', 'Llamar para propuesta', $1, now() - interval '1 day'), ('whatsapp', 'Enviar portafolio', $1, now() + interval '2 days')`, [c2.client_id])
const act = (await as(COM, `select owner_id, created_by from public.activities limit 1`)).rows?.[0]
ok('actividad queda a nombre de quien la crea', act?.owner_id === COM && act?.created_by === COM)
ok('actividad sin cliente, solicitud ni oportunidad se rechaza', !!(await as(COM, `insert into public.activities (subject) values ('suelta')`)).error)
const ds = (await as(COM, `select public.dashboard_summary(current_date - 30, current_date) s`)).rows?.[0]?.s
ok('dashboard: seguimientos vencidos y embudo', ds?.followups_overdue === 1 && ds?.opps_won === 1)
ok('dashboard del comercial no ve dinero (RLS)', Number(ds?.income) === 0 && Number(ds?.receivable) === 0)
ok('bitácora registra la oportunidad y la solicitud', (await db.query(`select count(*)::int n from public.activity_logs where entity in ('opportunities','leads')`)).rows[0].n >= 4)
const PEND = '00000000-0000-0000-0000-000000000011'
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${PEND}', 'pendiente@x.com', '{}')`)
const team = (await as(COM, `select * from public.team_members()`)).rows
ok('equipo: el comercial ve nombres del equipo, sin cuentas pendientes', team?.length >= 3 && !team.some((t) => t.id === PEND) && team.every((t) => Object.keys(t).join() === 'id,name'))
ok('equipo: una cuenta pendiente no puede pedirlo', !!(await as(PEND, `select * from public.team_members()`)).error)
ok('anónimo sigue sin leer clientes ni oportunidades', !!(await asAnon(`select * from public.opportunities`)).error && !!(await asAnon(`select * from public.clients`)).error)

console.log(fails ? `\n${fails} fallos` : '\nTodo correcto')
process.exit(fails ? 1 : 0)
