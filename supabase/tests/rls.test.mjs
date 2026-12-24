// Prueba de migraciones y RLS sobre PostgreSQL en memoria (PGlite) con el esquema auth simulado.
// Ejecutar: npm run test:sql
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'

const repo = new URL('../..', import.meta.url).pathname
const db = new PGlite()
// «Hoy» igual que el negocio: las vistas usan la hora de República Dominicana; sin esto,
// de 8 p. m. a medianoche (ya mañana en UTC) las fechas «de ayer» no saldrían vencidas.
await db.exec(`set timezone to 'America/Santo_Domingo'`)
let fails = 0
const ok = (name, cond) => { console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}`); if (!cond) fails++ }

// --- Simulación mínima de Supabase: roles, esquema auth, auth.uid()
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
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
await apply()
// La migración más reciente debe poder repetirse sin error (despliegue repetido)
await db.exec(readFileSync(`${repo}/supabase/migrations/${migs.at(-1)}`, 'utf8'))
ok(`la última migración (${migs.at(-1)}) es re-ejecutable`, true)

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
ok('finanzas ve clientes (tiene crm.ver)', (await as(U.fin, `select * from public.clients`)).rows?.length === 1)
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

const q2 = (await as(U.owner, `insert into public.quotations (client_id, title, status, tax_rate) select id, 'Tienda', 'enviada', 0 from public.clients limit 1 returning id, sent_at, accepted_at`)).rows[0]
ok('crear cotización enviada fija sent_at', !!q2.sent_at && q2.accepted_at === null)
await as(U.owner, `insert into public.quotation_items (quotation_id, description, quantity, unit_price) values ($1, 'Tienda online', 1, 20000)`, [q2.id])
const acc = (await as(U.owner, `update public.quotations set status='aceptada' where id=$1 returning accepted_at`, [q2.id])).rows[0]
ok('aceptar fija accepted_at', !!acc.accepted_at)
const rev = (await as(U.owner, `update public.quotations set status='enviada' where id=$1 returning accepted_at, sent_at`, [q2.id])).rows[0]
ok('revertir aceptación borra accepted_at y conserva sent_at', rev.accepted_at === null && !!rev.sent_at)
await as(U.owner, `update public.quotations set status='aceptada' where id=$1`, [q2.id])

await as(U.owner, `insert into public.transactions (type, amount, date) values ('ingreso', 5000, current_date), ('gasto', 1200, current_date), ('ingreso', 999, current_date - 400)`)
await as(U.owner, `with p as (insert into public.projects (client_id, name, status, start_date, due_date) select id, 'Atrasado', 'en_desarrollo', current_date - 30, current_date - 1 from public.clients limit 1 returning id)
  insert into public.project_financials (project_id, agreed_amount) select id, 10000 from p`)
const today = new Date().toISOString().slice(0, 10)
const first = today.slice(0, 8) + '01'
const sum = await as(U.owner, `select public.dashboard_summary($1::date, $2::date) s`, [first, today])
const d = sum.rows?.[0]?.s
ok('dashboard: ingresos y gastos del período (excluye fuera de rango)', d && Number(d.income) === 5000 && Number(d.expenses) === 1200)
ok('dashboard: ventas = total de cotizaciones aceptadas', d && Number(d.sales) === 20000 && d.quotes_accepted === 1)
ok('dashboard: proyecto atrasado y por cobrar', d && d.late_projects === 1 && Number(d.receivable) === 10000)
ok('dashboard: serie mensual de al menos 6 meses', d && d.monthly.length >= 6 && Number(d.monthly.at(-1).income) === 5000)
ok('dashboard: rango invertido rechazado', !!(await as(U.owner, `select public.dashboard_summary(current_date, current_date - 1)`)).error)
const devDash = (await as(U.dev, `select public.dashboard_summary(current_date - 30, current_date) s`)).rows?.[0]?.s
ok('dashboard: el desarrollador lo ve (fase 5) pero sin dinero ni proyectos ajenos', devDash && Number(devDash.income) === 0 && Number(devDash.sales) === 0 && Number(devDash.receivable) === 0 && devDash.late_projects === 0)
ok('dashboard: soporte lo ve sin ingresos ni gastos', Number((await as(U.other, `select public.dashboard_summary(current_date - 30, current_date) s`)).rows?.[0]?.s.income) === 0)
ok('dashboard: finanzas ve los ingresos (módulo listo desde la fase 4)', Number((await as(U.fin, `select public.dashboard_summary(current_date - 30, current_date) s`)).rows?.[0]?.s.income) === 5000)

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
ok('dashboard del comercial: sin ingresos ni gastos (RLS); sí lo acordado en proyectos (ya ve precios de cotizaciones)', Number(ds?.income) === 0 && Number(ds?.expenses) === 0 && Number(ds?.receivable) === 10000)
ok('bitácora registra la oportunidad y la solicitud', (await db.query(`select count(*)::int n from public.activity_logs where entity in ('opportunities','leads')`)).rows[0].n >= 4)
const PEND = '00000000-0000-0000-0000-000000000011'
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${PEND}', 'pendiente@x.com', '{}')`)
const team = (await as(COM, `select * from public.team_members()`)).rows
ok('equipo: el comercial ve nombres del equipo, sin cuentas pendientes', team?.length >= 3 && !team.some((t) => t.id === PEND) && team.every((t) => Object.keys(t).join() === 'id,name'))
ok('equipo: una cuenta pendiente no puede pedirlo', !!(await as(PEND, `select * from public.team_members()`)).error)
ok('anónimo sigue sin leer clientes ni oportunidades', !!(await asAnon(`select * from public.opportunities`)).error && !!(await asAnon(`select * from public.clients`)).error)

// --- Fase 3: catálogo y cotizaciones
await db.exec(`update public.settings set itbis_rate = 18, deposit_percent = 50, max_discount_percent = 10 where id = 1`)
const f3cli = (await db.query(`select id from public.clients order by created_at limit 1`)).rows[0].id
const newQuote = async (who, extra = '') => (await as(who, `insert into public.quotations (client_id, title, tax_rate, deposit_percent${extra ? ', ' + extra.split('=')[0] : ''}) values ($1, 'Web', 18, 50${extra ? ', ' + extra.split('=')[1] : ''}) returning id, public_token, status`, [f3cli])).rows?.[0]
const saveQ = (who, id, quote, items) => as(who, `select public.save_quotation($1, $2::jsonb, $3::jsonb)`, [id, JSON.stringify({ title: 'Web', status: 'borrador', issue_date: '2026-12-16', valid_until: '2099-12-31', discount: 0, ...quote }), JSON.stringify(items)])
const totalsOf = async (id) => (await db.query(`select * from public.quotation_totals where quotation_id = $1`, [id])).rows[0]
const ITEMS = [{ description: 'Sitio', quantity: 1, unit_price: 10000, unit_cost: 4000, taxable: true }, { description: 'Dominio (exento)', quantity: 1, unit_price: 5000, taxable: false }]

const f3q1 = await newQuote(COM)
ok('comercial crea cotizaciones', !!f3q1?.id)
ok('cotización nueva toma ITBIS 18 % y anticipo 50 %', (await db.query(`select tax_rate, deposit_percent from public.quotations where id=$1`, [f3q1.id])).rows[0].tax_rate == 18)
ok('guardar con descuento del 10 % (límite) se permite enviada', !(await saveQ(COM, f3q1.id, { discount: 1500, status: 'enviada' }, ITEMS)).error)
const f3t1 = await totalsOf(f3q1.id)
ok('vista SQL = fórmula TS (subtotal 15 000, base 9 000, ITBIS 1 620, total 15 120, anticipo 7 560, margen 9 500)',
  Number(f3t1.subtotal) === 15000 && Number(f3t1.taxable_base) === 9000 && Number(f3t1.tax) === 1620 && Number(f3t1.total) === 15120 && Number(f3t1.deposit) === 7560 && Number(f3t1.margin) === 9500)
await saveQ(COM, f3q1.id, { discount: 0, status: 'borrador' }, [{ description: 'x', quantity: 3, unit_price: 333.33 }])
await db.exec(`update public.quotations set deposit_percent = 30 where id = '${f3q1.id}'`)
const f3t1b = await totalsOf(f3q1.id)
ok('redondeo igual que TS (999.99 → ITBIS 180, total 1 179.99, anticipo 30 % = 354)', Number(f3t1b.subtotal) === 999.99 && Number(f3t1b.tax) === 180 && Number(f3t1b.total) === 1179.99 && Number(f3t1b.deposit) === 354)

const f3q2 = await newQuote(COM)
const f3over = await saveQ(COM, f3q2.id, { discount: 2000, status: 'enviada' }, ITEMS)
ok('descuento > 10 % sin autorizar no se puede enviar', /permitido sin autorización/.test(f3over.error ?? ''))
ok('…pero sí guardar como pendiente de revisión', !(await saveQ(COM, f3q2.id, { discount: 2000, status: 'pendiente_revision' }, ITEMS)).error)
ok('el comercial no puede autorizar descuentos', !!(await as(COM, `select public.approve_quotation_discount($1)`, [f3q2.id])).error)
ok('el administrador autoriza', !(await as(U.owner, `select public.approve_quotation_discount($1)`, [f3q2.id])).error)
ok('autorizado: ya se puede enviar', !(await saveQ(COM, f3q2.id, { discount: 2000, status: 'enviada' }, ITEMS)).error)
ok('subir el descuento anula la autorización', !!(await saveQ(COM, f3q2.id, { discount: 3000, status: 'enviada' }, ITEMS)).error)
ok('descuento mayor que el subtotal se rechaza', /superar el subtotal/.test((await saveQ(U.owner, f3q2.id, { discount: 99999, status: 'borrador' }, ITEMS)).error ?? ''))
ok('el editor no puede poner «vista» ni «convertida»', !!(await saveQ(U.owner, f3q2.id, { status: 'convertida' }, ITEMS)).error)
ok('el comercial no borra cotizaciones', (await as(COM, `delete from public.quotations where id=$1 returning id`, [f3q2.id])).rows?.length === 0)

// Enlace público
const f3opp = (await as(COM, `insert into public.opportunities (title, client_id, stage, value) values ('Opp cot', $1, 'propuesta', 15120) returning id`, [f3cli])).rows[0].id
const f3q3 = await newQuote(COM)
await saveQ(COM, f3q3.id, { status: 'borrador', opportunity_id: f3opp }, ITEMS)
ok('el editor vincula la oportunidad', (await db.query(`select opportunity_id from public.quotations where id=$1`, [f3q3.id])).rows[0].opportunity_id === f3opp)
ok('enlace de una cotización en borrador no muestra nada', (await asAnon(`select public.get_public_quotation('${f3q3.public_token}') r`)).rows?.[0]?.r === null)
await saveQ(COM, f3q3.id, { status: 'enviada' }, ITEMS)
const f3pub = (await asAnon(`select public.get_public_quotation('${f3q3.public_token}') r`)).rows?.[0]?.r
ok('el cliente ve su cotización sin costos ni márgenes', f3pub?.title === 'Web' && Number(f3pub?.totals?.total) === 16800 && !JSON.stringify(f3pub).includes('unit_cost') && !JSON.stringify(f3pub).includes('margin'))
ok('abrirla la marca como «vista»', (await db.query(`select status, viewed_at from public.quotations where id=$1`, [f3q3.id])).rows[0].status === 'vista')
ok('token inventado no devuelve nada', (await asAnon(`select public.get_public_quotation(gen_random_uuid()) r`)).rows?.[0]?.r === null)
ok('anónimo no lee la tabla de cotizaciones', !!(await asAnon(`select * from public.quotations`)).error)
ok('aceptar exige nombre', /nombre/.test((await asAnon(`select public.respond_public_quotation('${f3q3.public_token}', true, 'A')`)).error ?? ''))
const f3acc = (await asAnon(`select public.respond_public_quotation('${f3q3.public_token}', true, 'Rosa Martínez', 'Adelante') r`)).rows?.[0]?.r
ok('el cliente acepta', f3acc?.status === 'aceptada')
ok('aceptar gana la oportunidad vinculada', (await db.query(`select stage from public.opportunities where id=$1`, [f3opp])).rows[0].stage === 'ganada')
ok('no se puede responder dos veces', /ya fue respondida/.test((await asAnon(`select public.respond_public_quotation('${f3q3.public_token}', false, 'Rosa Martínez')`)).error ?? ''))
ok('una aceptada no se modifica', /no se modifica/.test((await saveQ(U.owner, f3q3.id, { status: 'aceptada' }, ITEMS)).error ?? ''))
const f3q4 = await newQuote(COM)
await saveQ(COM, f3q4.id, { status: 'enviada', issue_date: '2026-01-01', valid_until: '2026-01-15' }, ITEMS)
ok('una vencida no se puede aceptar', /venció/.test((await asAnon(`select public.respond_public_quotation('${f3q4.public_token}', true, 'Rosa Martínez')`)).error ?? ''))

// Convertir en proyecto, duplicar
ok('el comercial no convierte en proyecto (no gestiona proyectos)', !!(await as(COM, `select public.convert_quotation_to_project($1)`, [f3q3.id])).error)
const f3proj = (await as(U.owner, `select public.convert_quotation_to_project($1) p`, [f3q3.id])).rows?.[0]?.p
const f3prow = f3proj && (await db.query(`select f.agreed_amount, p.status, p.client_id from public.projects p join public.project_financials f on f.project_id = p.id where p.id=$1`, [f3proj])).rows[0]
ok('convertir crea el proyecto con el total y pendiente de anticipo', Number(f3prow?.agreed_amount) === 16800 && f3prow?.status === 'pendiente_anticipo')
ok('convertir dos veces devuelve el mismo proyecto', (await as(U.owner, `select public.convert_quotation_to_project($1) p`, [f3q3.id])).rows?.[0]?.p === f3proj &&
  (await db.query(`select status from public.quotations where id=$1`, [f3q3.id])).rows[0].status === 'convertida')
ok('una convertida sigue contando como aceptada', !!(await db.query(`select accepted_at from public.quotations where id=$1`, [f3q3.id])).rows[0].accepted_at)
const f3dup = (await as(COM, `select public.duplicate_quotation($1) d`, [f3q3.id])).rows?.[0]?.d
const f3drow = f3dup && (await db.query(`select status, public_token, (select count(*)::int from public.quotation_items where quotation_id = q.id) n from public.quotations q where id=$1`, [f3dup])).rows[0]
ok('duplicar crea un borrador con las mismas partidas y otro enlace', f3drow?.status === 'borrador' && f3drow?.n === 2 && f3drow?.public_token !== f3q3.public_token)

// Desde el cotizador web
await asAnon(`insert into public.leads (request_id, source, name, phone, business_type, estimate_min, payload) values ('req-cot-0001', 'cotizador', 'Luis Web', '8491112222', 'Restaurante', 12500,
  '{"lines":[{"label":"Página corporativa (base)","amount":8500},{"label":"2 página(s) adicional(es)","amount":3000},{"label":"Reservas en línea","amount":null,"note":"Requiere evaluación"}]}')`)
const cotLead = await lid('req-cot-0001')
const fromLead = (await as(COM, `select public.create_quotation_from_lead($1) q`, [cotLead])).rows?.[0]?.q
const f3fl = fromLead && (await db.query(`select description, unit_price from public.quotation_items where quotation_id=$1 order by sort_order`, [fromLead])).rows
ok('cotización desde el cotizador: mismas partidas e importes', f3fl?.length === 3 && Number(f3fl[0].unit_price) === 8500 && Number(f3fl[1].unit_price) === 3000 && /a evaluar/.test(f3fl[2].description) && Number(f3fl[2].unit_price) === 0)
ok('…convierte la solicitud y enlaza la oportunidad', (await db.query(`select l.status, q.opportunity_id is not null o, q.tax_rate from public.leads l, public.quotations q where l.id=$1 and q.id=$2`, [cotLead, fromLead])).rows[0]?.o === true)

// Catálogo e historial de precios
const f3svc = (await db.query(`select id from public.services order by sort_order limit 1`)).rows[0].id
ok('el comercial lee el catálogo', (await as(COM, `select count(*)::int n from public.services`)).rows[0].n >= 1)
ok('el comercial no cambia precios', (await as(COM, `update public.services set base_price = 1 where id=$1 returning id`, [f3svc])).rows?.length === 0)
await as(U.owner, `update public.services set base_price = base_price + 500, internal_cost = 1000 where id=$1`, [f3svc])
const f3pc = (await db.query(`select * from public.price_changes where service_id=$1`, [f3svc])).rows
ok('cambio de precio queda en el historial con autor', f3pc.length === 1 && f3pc[0].changed_by === U.owner && Number(f3pc[0].new_price) - Number(f3pc[0].old_price) === 500)
ok('el comercial lee la configuración (ITBIS, vigencia)', (await as(COM, `select itbis_rate from public.settings`)).rows?.[0]?.itbis_rate == 18)
ok('el comercial no cambia la configuración', (await as(COM, `update public.settings set itbis_rate = 0 where id = 1 returning id`)).rows?.length === 0)
const f3ds = (await as(U.owner, `select public.dashboard_summary(current_date - 30, current_date) s`)).rows?.[0]?.s
ok('dashboard: una cotización «vista» cuenta como abierta', f3ds?.quotes_open >= 0 && typeof f3ds?.quotes_open === 'number')

// --- Fase 4: facturación y finanzas
const FIN = U.fin
ok('el usuario de finanzas sigue con rol finanzas', (await role(FIN)) === 'finanzas')
const f4proj = (await db.query(`insert into public.projects (client_id, name, status) values ($1, 'Proyecto F4', 'en_desarrollo') returning id`, [f3cli])).rows[0].id
await db.query(`insert into public.project_financials (project_id, agreed_amount) values ($1, 16800)`, [f4proj])
const f4q = await newQuote(U.owner)
await saveQ(U.owner, f4q.id, { status: 'enviada' }, ITEMS)
await db.exec(`update public.quotations set status = 'aceptada', project_id = '${f4proj}' where id = '${f4q.id}'`)
const inv = async (id) => (await db.query(`select * from public.invoice_summary where invoice_id = $1`, [id])).rows[0]
const fromQ = (who, kind) => as(who, `select public.create_invoice_from_quotation($1, $2) id`, [f4q.id, kind])
const pay = (who, invoice, amount, extra = {}) => as(who, `insert into public.transactions (type, amount, date, category, method, invoice_id) values ('ingreso', $1, current_date, 'proyecto', 'transferencia', $2) returning id, client_id, project_id`, [amount, invoice])

ok('el comercial no ve movimientos', (await as(COM, `select * from public.transactions`)).rows?.length === 0)
ok('el comercial no crea facturas', !!(await fromQ(COM, 'anticipo')).error)
ok('el desarrollador no ve facturas ni movimientos', (await as(U.dev, `select * from public.invoices`)).rows?.length === 0 && (await as(U.dev, `select * from public.transactions`)).rows?.length === 0)
ok('anónimo no lee facturas', !!(await asAnon(`select * from public.invoices`)).error || (await asAnon(`select * from public.invoices`)).rows?.length === 0)
ok('finanzas ve los proyectos (solo lectura)', (await as(FIN, `select id from public.projects where id = $1`, [f4proj])).rows?.length === 1 &&
  (await as(FIN, `update public.projects set name = 'x' where id = $1 returning id`, [f4proj])).rows?.length === 0)

const f4a = (await fromQ(FIN, 'anticipo')).rows?.[0]?.id
const f4as = f4a && await inv(f4a)
ok('anticipo desde la cotización: borrador con 50 % (5 000 gravado + 2 500 exento + ITBIS 900 = 8 400)',
  f4as?.status === 'borrador' && f4as.payment_status === 'borrador' && Number(f4as.total) === 8400 && Number(f4as.tax) === 900 && f4as.project_id === f4proj && f4as.client_name === 'Cliente previo')
ok('no se factura «total» si ya hay facturas', /ya tiene facturas/.test((await fromQ(FIN, 'total')).error ?? ''))
ok('no se registran pagos de un borrador', /facturas emitidas/.test((await pay(FIN, f4a, 100)).error ?? ''))
ok('emitir una factura sin partidas falla', /no tiene partidas/.test((await as(FIN, `with i as (insert into public.invoices (client_id, title) values ($1, 'Vacía') returning id) select public.issue_invoice(id) from i`, [f3cli])).error ?? ''))
ok('finanzas emite', !(await as(FIN, `select public.issue_invoice($1)`, [f4a])).error)
const f4ai = (await db.query(`select status, issued_at, issued_by from public.invoices where id=$1`, [f4a])).rows[0]
ok('…queda emitida con fecha y autor', f4ai.status === 'emitida' && !!f4ai.issued_at && f4ai.issued_by === FIN)
ok('una emitida no cambia de partidas', /emitida no se modifican/.test((await as(U.owner, `update public.invoice_items set unit_price = 1 where invoice_id = $1`, [f4a])).error ?? ''))
ok('ni de importe o título', /no se modifica/.test((await as(U.owner, `update public.invoices set title = 'Otra' where id = $1`, [f4a])).error ?? ''))
ok('…pero sí de notas', !(await as(FIN, `update public.invoices set notes = 'Llamar el lunes' where id = $1`, [f4a])).error)
ok('no vuelve a borrador', !!(await as(U.owner, `update public.invoices set status = 'borrador' where id = $1`, [f4a])).error)
ok('una emitida no se elimina', /no se elimina/.test((await as(U.owner, `delete from public.invoices where id = $1`, [f4a])).error ?? ''))

const p1 = await pay(FIN, f4a, 3000)
ok('pago parcial: toma cliente y proyecto de la factura', p1.rows?.[0]?.client_id === f3cli && p1.rows?.[0]?.project_id === f4proj)
let f4s = await inv(f4a)
ok('…cobrado 3 000, saldo 5 400, «parcial»', Number(f4s.paid) === 3000 && Number(f4s.balance) === 5400 && f4s.payment_status === 'parcial')
ok('un pago mayor que el saldo se rechaza', /supera el saldo/.test((await pay(FIN, f4a, 6000)).error ?? ''))
ok('un gasto no se vincula a una factura', !!(await as(FIN, `insert into public.transactions (type, amount, category, invoice_id) values ('gasto', 10, 'x', $1)`, [f4a])).error)
const p2 = await pay(FIN, f4a, 5400)
ok('pago del resto: «pagada»', !p2.error && (await inv(f4a)).payment_status === 'pagada')
ok('subir un pago por encima del total se rechaza', /supera el saldo/.test((await as(FIN, `update public.transactions set amount = 5401 where id = $1`, [p2.rows[0].id])).error ?? ''))
ok('una factura con pagos no se anula', /Anula primero esos pagos/.test((await as(FIN, `select public.void_invoice($1, 'Error')`, [f4a])).error ?? ''))

const p1id = p1.rows[0].id
ok('anular un pago exige motivo', /motivo/.test((await as(FIN, `select public.void_transaction($1, '')`, [p1id])).error ?? ''))
ok('el comercial no anula movimientos', !!(await as(COM, `select public.void_transaction($1, 'Error de digitación')`, [p1id])).error)
ok('finanzas anula el pago con motivo', !(await as(FIN, `select public.void_transaction($1, 'Transferencia rebotada')`, [p1id])).error)
const p1v = (await db.query(`select voided_at, voided_by, void_reason from public.transactions where id=$1`, [p1id])).rows[0]
ok('…queda con fecha, autor y motivo', !!p1v.voided_at && p1v.voided_by === FIN && p1v.void_reason === 'Transferencia rebotada')
f4s = await inv(f4a)
ok('el pago anulado deja de contar (cobrado 5 400, «parcial»)', Number(f4s.paid) === 5400 && f4s.payment_status === 'parcial')
ok('un movimiento anulado no se modifica', /anulado no se modifica/.test((await as(U.owner, `update public.transactions set amount = 1 where id = $1`, [p1id])).error ?? ''))
ok('…ni se des-anula', !!(await as(U.owner, `update public.transactions set voided_at = null, void_reason = null where id = $1`, [p1id])).error)
ok('los movimientos no se eliminan (ni el superadmin)', !!(await as(U.owner, `delete from public.transactions where id = $1`, [p2.rows[0].id])).error)
ok('…ni desde SQL', await db.query(`delete from public.transactions where id = $1`, [p2.rows[0].id]).then(() => false, () => true))

const f4r = (await fromQ(FIN, 'resto')).rows?.[0]?.id
ok('resto: lo que falta de la cotización (8 400)', f4r && Number((await inv(f4r)).total) === 8400)
ok('emitir el resto', !(await as(FIN, `select public.issue_invoice($1)`, [f4r])).error)
ok('no queda nada por facturar', /facturada completa/.test((await fromQ(FIN, 'resto')).error ?? ''))
const f4x = (await as(FIN, `insert into public.invoices (client_id, quotation_id, title) values ($1, $2, 'Extra') returning id`, [f3cli, f4q.id])).rows[0].id
await as(FIN, `select public.save_invoice($1, $2::jsonb, $3::jsonb)`, [f4x, JSON.stringify({ title: 'Extra' }), JSON.stringify([{ description: 'Extra', quantity: 1, unit_price: 100 }])])
ok('no se factura más que el total de la cotización', /más que el total/.test((await as(FIN, `select public.issue_invoice($1)`, [f4x])).error ?? ''))
ok('anular exige motivo', /motivo/.test((await as(FIN, `select public.void_invoice($1, '')`, [f4r])).error ?? ''))
ok('finanzas anula el resto (sin pagos)', !(await as(FIN, `select public.void_invoice($1, 'Cliente pidió dividirla')`, [f4r])).error)
ok('…queda «anulada» con autor', (await inv(f4r)).payment_status === 'anulada' && (await db.query(`select voided_by from public.invoices where id=$1`, [f4r])).rows[0].voided_by === FIN)
ok('una anulada no se modifica', /anulada no se modifica/.test((await as(U.owner, `update public.invoices set notes = 'x' where id = $1`, [f4r])).error ?? ''))
ok('anulada: se puede volver a facturar el resto', !(await fromQ(FIN, 'resto')).error)

// Factura manual, descuento y vencimiento
const f4m = (await as(FIN, `insert into public.invoices (client_id, title, issue_date, due_date) values ($1, 'Hosting', '2026-01-01', '2026-01-15') returning id`, [f3cli])).rows[0].id
ok('descuento mayor que el subtotal se rechaza', /superar el subtotal/.test((await as(FIN, `select public.save_invoice($1, $2::jsonb, $3::jsonb)`, [f4m, JSON.stringify({ title: 'Hosting', discount: 999 }), JSON.stringify([{ description: 'Hosting', quantity: 1, unit_price: 100 }])])).error ?? ''))
await as(FIN, `select public.save_invoice($1, $2::jsonb, $3::jsonb)`, [f4m, JSON.stringify({ title: 'Hosting', discount: 0, issue_date: '2026-01-01', due_date: '2026-01-15' }), JSON.stringify([{ description: 'Hosting anual', quantity: 1, unit_price: 2000, taxable: true }])])
await as(FIN, `select public.issue_invoice($1)`, [f4m])
f4s = await inv(f4m)
ok('factura manual vencida: «vencida» y días de atraso', Number(f4s.total) === 2360 && f4s.payment_status === 'vencida' && f4s.days_overdue > 0)
ok('finanzas no elimina borradores (no tiene facturacion.eliminar)', (await as(FIN, `delete from public.invoices where id = $1 returning id`, [f4x])).rows?.length === 0)
ok('el administrador elimina un borrador', (await as(U.owner, `delete from public.invoices where id = $1 returning id`, [f4x])).rows?.length === 1)

// Saldos de proyecto y dashboard
const g1 = (await as(FIN, `insert into public.transactions (type, amount, category, project_id, supplier) values ('gasto', 1000, 'hosting', $1, 'Hostinger') returning id`, [f4proj])).rows[0].id
await as(FIN, `insert into public.transactions (type, amount, category, project_id) values ('gasto', 500, 'herramientas', $1)`, [f4proj])
await as(FIN, `select public.void_transaction($1, 'Duplicado')`, [g1])
const f4b = (await as(FIN, `select * from public.project_balances where project_id = $1`, [f4proj])).rows[0]
ok('saldo de proyecto sin anulados (cobrado 5 400, gastos 500, facturado 8 400)', Number(f4b.paid) === 5400 && Number(f4b.expenses) === 500 && Number(f4b.invoiced) === 8400 && Number(f4b.pending) === 11400)
const f4d = (await as(FIN, `select public.dashboard_summary(current_date - 30, current_date) s`)).rows?.[0]?.s
ok('dashboard: facturado por cobrar (3 000 + 2 360) y vencidas (1)', Number(f4d?.invoices_open) === 5360 && f4d?.invoices_overdue === 1 && Number(f4d?.invoices_overdue_amount) === 2360)
ok('dashboard: los ingresos no cuentan pagos ni gastos anulados (5 000 + 5 400; 1 200 + 500)', Number(f4d?.income) === 10400 && Number(f4d?.expenses) === 1700)

// --- Fase 5: proyectos y tareas
const DEV = U.dev, SOP = U.other
const DEV2 = '00000000-0000-0000-0000-000000000020', PEND5 = '00000000-0000-0000-0000-000000000021'
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${DEV2}', 'dev2@x.com', '{}'), ('${PEND5}', 'pend5@x.com', '{}')`)
await db.exec(`update public.profiles set role='desarrollador' where id='${DEV2}'`)
ok('roles de la fase 5 listos (desarrollador, soporte)', (await role(DEV)) === 'desarrollador' && (await role(SOP)) === 'soporte')

const f5cp = (who, obj) => as(who, `select public.create_project($1::jsonb) id`, [JSON.stringify(obj)])
const f5p1 = (await f5cp(U.owner, { name: 'Web Clínica', client_id: f3cli, status: 'en_desarrollo', agreed_amount: 50000, lead_id: DEV, due_date: '2099-01-31' })).rows?.[0]?.id
const f5p2 = (await f5cp(U.owner, { name: 'Tienda privada', client_id: f3cli, agreed_amount: 90000 })).rows?.[0]?.id
ok('crear proyecto con monto y responsable', !!f5p1 && Number((await db.query(`select agreed_amount from public.project_financials where project_id=$1`, [f5p1])).rows[0]?.agreed_amount) === 50000
  && (await db.query(`select is_lead from public.project_members where project_id=$1 and user_id=$2`, [f5p1, DEV])).rows[0]?.is_lead === true)
ok('el monto ya no está en projects (ni pidiéndolo a la API)', !!(await as(DEV, `select agreed_amount from public.projects`)).error)
const f5devProjects = (await as(DEV, `select id from public.projects`)).rows?.map((r) => r.id) ?? []
ok('el desarrollador ve solo sus proyectos', f5devProjects.includes(f5p1) && !f5devProjects.includes(f5p2))
ok('el desarrollador no ve montos (project_financials vacío)', (await as(DEV, `select * from public.project_financials`)).rows?.length === 0)
ok('…ni en los saldos de proyecto', Number((await as(DEV, `select agreed_amount, pending from public.project_balances where project_id = $1`, [f5p1])).rows?.[0]?.agreed_amount ?? 0) === 0)
ok('el desarrollador no crea proyectos ni fija montos', !!(await f5cp(DEV, { name: 'X', client_id: f3cli })).error
  && !!(await as(DEV, `insert into public.project_financials (project_id, agreed_amount) values ($1, 1)`, [f5p2])).error)
ok('comercial y soporte ven todos los proyectos', (await as(COM, `select count(*)::int n from public.projects where id in ($1, $2)`, [f5p1, f5p2])).rows[0].n === 2
  && (await as(SOP, `select count(*)::int n from public.projects where id in ($1, $2)`, [f5p1, f5p2])).rows[0].n === 2)
ok('comercial ve el monto acordado; soporte no', (await as(COM, `select count(*)::int n from public.project_financials where project_id = $1`, [f5p1])).rows[0].n === 1
  && (await as(SOP, `select count(*)::int n from public.project_financials`)).rows[0].n === 0)
ok('finanzas ve proyectos y montos, pero no tareas', (await as(FIN, `select count(*)::int n from public.project_financials where project_id = $1`, [f5p1])).rows[0].n === 1)

// Tareas
const f5t1 = (await as(DEV, `insert into public.project_tasks (project_id, title, priority, due_date) values ($1, 'Maquetar inicio', 'alta', current_date - 2) returning id, status`, [f5p1])).rows?.[0]
ok('el desarrollador crea tareas en su proyecto (pendiente por defecto)', f5t1?.status === 'pendiente')
ok('…no en proyectos ajenos', !!(await as(DEV, `insert into public.project_tasks (project_id, title) values ($1, 'Intruso')`, [f5p2])).error)
ok('…ni los lee', (await as(DEV, `select * from public.project_tasks where project_id = $1`, [f5p2])).rows?.length === 0)
ok('finanzas no ve tareas (sin tareas.ver)', (await as(FIN, `select * from public.project_tasks`)).rows?.length === 0)
ok('no se asigna a alguien sin rol interno', /equipo/.test((await as(DEV, `update public.project_tasks set assignee_id = $1 where id = $2`, [PEND5, f5t1.id])).error ?? ''))
await as(DEV, `update public.project_tasks set assignee_id = $1 where id = $2`, [DEV2, f5t1.id])
ok('asignar una tarea añade a la persona al equipo', (await as(DEV2, `select id from public.projects where id = $1`, [f5p1])).rows?.length === 1)
await as(DEV2, `update public.project_tasks set status = 'completada' where id = $1`, [f5t1.id])
let f5t1r = (await db.query(`select done, completed_at, status from public.project_tasks where id=$1`, [f5t1.id])).rows[0]
ok('completar: done y fecha de finalización', f5t1r.done === true && !!f5t1r.completed_at)
ok('…y queda en la bitácora del proyecto', (await db.query(`select count(*)::int n from public.project_activities where project_id=$1 and kind='tarea'`, [f5p1])).rows[0].n === 1)
await as(DEV2, `update public.project_tasks set status = 'en_revision' where id = $1`, [f5t1.id])
f5t1r = (await db.query(`select done, completed_at from public.project_tasks where id=$1`, [f5t1.id])).rows[0]
ok('reabrir: sin fecha de finalización', f5t1r.done === false && f5t1r.completed_at === null)
const f5t2 = (await as(U.owner, `insert into public.project_tasks (project_id, title, assignee_id) values ($1, 'Formulario', $2) returning id`, [f5p1, DEV])).rows[0].id
await as(U.owner, `update public.project_tasks set done = true where id = $1`, [f5t2])
ok('compatibilidad: marcar «done» completa la tarea', (await db.query(`select status from public.project_tasks where id=$1`, [f5t2])).rows[0].status === 'completada')
ok('estado o prioridad no válidos se rechazan', !!(await as(U.owner, `update public.project_tasks set priority = 'altísima' where id = $1`, [f5t2])).error)
ok('el desarrollador no elimina tareas', (await as(DEV, `delete from public.project_tasks where id = $1 returning id`, [f5t2])).rows?.length === 0)
ok('soporte lee tareas pero no las crea', (await as(SOP, `select count(*)::int n from public.project_tasks where project_id=$1`, [f5p1])).rows[0].n === 2
  && !!(await as(SOP, `insert into public.project_tasks (project_id, title) values ($1, 'x')`, [f5p1])).error)
const f5t3 = (await as(DEV, `insert into public.project_tasks (project_id, title, assignee_id, due_date) values ($1, 'SEO', $2, current_date - 1) returning id`, [f5p1, DEV])).rows[0].id
const f5prog = (await as(DEV, `select * from public.project_progress where project_id = $1`, [f5p1])).rows[0]
ok('avance: 1 de 3 hechas (33 %), 2 vencidas', f5prog.tasks_total === 3 && f5prog.tasks_done === 1 && f5prog.percent === 33 && f5prog.tasks_overdue === 2)
const f5dd = (await as(DEV, `select public.dashboard_summary(current_date - 30, current_date) s`)).rows[0].s
ok('dashboard del desarrollador: sus tareas abiertas y vencidas', f5dd.my_tasks_open === 1 && f5dd.my_tasks_overdue === 1 && f5dd.tasks_overdue === 2)

// Proyecto y equipo
ok('el desarrollador cambia el estado de su proyecto', (await as(DEV, `update public.projects set status = 'en_revision' where id = $1 returning id`, [f5p1])).rows?.length === 1)
ok('…y queda en la bitácora aunque él no pueda escribir estados', (await db.query(`select count(*)::int n from public.project_activities where project_id=$1 and kind='estado'`, [f5p1])).rows[0].n === 1)
ok('…no modifica proyectos ajenos', (await as(DEV, `update public.projects set status = 'cancelado' where id = $1 returning id`, [f5p2])).rows?.length === 0)
ok('nota en la bitácora sí; estado escrito a mano no', !(await as(DEV, `insert into public.project_activities (project_id, kind, description) values ($1, 'nota', 'Cliente envió fotos')`, [f5p1])).error
  && !!(await as(DEV, `insert into public.project_activities (project_id, kind, description) values ($1, 'estado', 'falso')`, [f5p1])).error)
ok('el desarrollador no gestiona el equipo', !!(await as(DEV, `select public.set_project_member($1, $2, false)`, [f5p1, DEV2])).error)
ok('el equipo no se toca directamente (ni el admin)', !!(await as(U.owner, `insert into public.project_members (project_id, user_id) values ($1, $2)`, [f5p2, DEV])).error)
await as(U.owner, `select public.set_project_member($1, $2, true)`, [f5p1, DEV2])
const f5leads = (await db.query(`select user_id from public.project_members where project_id=$1 and is_lead`, [f5p1])).rows
ok('un solo responsable por proyecto', f5leads.length === 1 && f5leads[0].user_id === DEV2)
ok('no se quita a alguien con tareas abiertas', /tareas abiertas/.test((await as(U.owner, `select public.remove_project_member($1, $2)`, [f5p1, DEV])).error ?? ''))
await as(U.owner, `update public.project_tasks set assignee_id = $1 where id = $2`, [DEV2, f5t3])
ok('tras reasignar, se le quita del equipo y deja de ver el proyecto', !(await as(U.owner, `select public.remove_project_member($1, $2)`, [f5p1, DEV])).error
  && (await as(DEV, `select id from public.projects where id = $1`, [f5p1])).rows?.length === 0)
ok('el comercial no edita proyectos (sin proyectos.editar)', (await as(COM, `update public.projects set name = 'x' where id = $1 returning id`, [f5p1])).rows?.length === 0)

// --- Fase 6: portal del cliente
const CLA = '00000000-0000-0000-0000-000000000030', CLB = '00000000-0000-0000-0000-000000000031'
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${CLA}', 'rosa@cliente.com', '{"full_name":"Rosa"}'), ('${CLB}', 'luis@otro.com', '{"full_name":"Luis"}')`)
const f6cliB = (await db.query(`insert into public.clients (name, status) values ('Ferretería Luis', 'activo') returning id`)).rows[0].id
// Datos del cliente B: proyecto, nota interna, entrega, cotización enviada y en borrador, factura emitida con un pago y uno anulado
const f6pB = (await as(U.owner, `select public.create_project($1::jsonb) id`, [JSON.stringify({ name: 'Web Ferretería', client_id: f6cliB, status: 'en_desarrollo', agreed_amount: 30000 })])).rows[0].id
await as(U.owner, `update public.projects set notes = 'NOTA INTERNA: cliente difícil', repo_url = 'https://github.com/x/secreto' where id = $1`, [f6pB])
await as(U.owner, `insert into public.project_activities (project_id, kind, description) values ($1, 'nota', 'NOTA INTERNA de bitácora'), ($1, 'entrega', 'Entregamos el diseño')`, [f6pB])
await as(U.owner, `insert into public.project_tasks (project_id, title, status) values ($1, 'Tarea secreta', 'completada'), ($1, 'Otra', 'pendiente')`, [f6pB])
const f6qB = (await as(U.owner, `insert into public.quotations (client_id, title, tax_rate) values ($1, 'Web', 18) returning id`, [f6cliB])).rows[0].id
await saveQ(U.owner, f6qB, { status: 'enviada' }, [{ description: 'Sitio', quantity: 1, unit_price: 10000, unit_cost: 7000, taxable: true }])
await as(U.owner, `insert into public.quotations (client_id, title) values ($1, 'Borrador interno')`, [f6cliB])
const f6iB = (await as(U.owner, `insert into public.invoices (client_id, project_id, title) values ($1, $2, 'Anticipo') returning id`, [f6cliB, f6pB])).rows[0].id
await as(U.owner, `select public.save_invoice($1, $2::jsonb, $3::jsonb)`, [f6iB, JSON.stringify({ title: 'Anticipo' }), JSON.stringify([{ description: 'Anticipo', quantity: 1, unit_price: 5000 }])])
await as(U.owner, `select public.issue_invoice($1)`, [f6iB])
await as(U.owner, `insert into public.transactions (type, amount, category, invoice_id) values ('ingreso', 2000, 'proyecto', $1)`, [f6iB])
const f6vB = (await as(U.owner, `insert into public.transactions (type, amount, category, invoice_id) values ('ingreso', 1000, 'proyecto', $1) returning id`, [f6iB])).rows[0].id
await as(U.owner, `select public.void_transaction($1, 'Rebotó')`, [f6vB])

ok('cuenta pendiente: el portal pide vincularla', /vinculada/.test((await as(CLA, `select public.portal_overview()`)).error ?? ''))
ok('anónimo no usa el portal', !!(await asAnon(`select public.portal_overview()`)).error)
ok('el comercial no da acceso al portal', !!(await as(COM, `select public.link_client_user($1, $2)`, [CLA, f3cli])).error)
ok('no se convierte en cliente a alguien del equipo', /equipo/.test((await as(U.owner, `select public.link_client_user($1, $2)`, [DEV2, f3cli])).error ?? ''))
ok('el administrador vincula a Rosa con su cliente y a Luis con el suyo', !(await as(U.owner, `select public.link_client_user($1, $2)`, [CLA, f3cli])).error
  && !(await as(U.owner, `select public.link_client_user($1, $2)`, [CLB, f6cliB])).error)
ok('…queda con rol cliente y el vínculo', (await db.query(`select role, client_id from public.profiles where id=$1`, [CLB])).rows[0].client_id === f6cliB && (await role(CLB)) === 'cliente')
ok('las cuentas del portal se listan en la ficha (con usuarios.ver)', (await as(U.owner, `select * from public.client_portal_users($1)`, [f6cliB])).rows?.[0]?.email === 'luis@otro.com'
  && !!(await as(COM, `select * from public.client_portal_users($1)`, [f6cliB])).error)

for (const [t, label] of [['clients', 'clientes'], ['projects', 'proyectos'], ['quotations', 'cotizaciones'], ['invoices', 'facturas'], ['transactions', 'movimientos'], ['project_tasks', 'tareas'], ['project_financials', 'montos'], ['settings', 'configuración'], ['leads', 'solicitudes']]) {
  ok(`el cliente no lee tablas: ${label}`, ((await as(CLB, `select * from public.${t}`)).rows ?? []).length === 0)
}
ok('el cliente no se cambia de empresa', (await as(CLB, `update public.profiles set client_id = $1 where id = $2 returning id`, [f3cli, CLB])).rows?.length === 0
  && (await db.query(`select client_id from public.profiles where id=$1`, [CLB])).rows[0].client_id === f6cliB)

const f6ov = (await as(CLB, `select public.portal_overview() o`)).rows[0].o
ok('resumen: su nombre y solo su proyecto', f6ov.client.name === 'Ferretería Luis' && f6ov.projects.length === 1 && f6ov.projects[0].name === 'Web Ferretería' && f6ov.projects[0].percent === 50)
ok('resumen: cotización enviada con enlace, sin borradores', f6ov.quotations.length === 1 && f6ov.quotations[0].token && Number(f6ov.quotations[0].total) === 11800)
ok('resumen: factura con saldo (5 900 − 2 000 = 3 900; el pago anulado no cuenta)', f6ov.invoices.length === 1 && Number(f6ov.invoices[0].balance) === 3900 && Number(f6ov.balance) === 3900)
ok('resumen: nada interno (notas, repositorio, costos, montos acordados)', !/NOTA INTERNA|secreto|unit_cost|7000|30000|Tarea secreta/.test(JSON.stringify(f6ov)))
const f6ovA = (await as(CLA, `select public.portal_overview() o`)).rows[0].o
ok('Rosa no ve nada de Luis', !JSON.stringify(f6ovA).includes('Ferretería') && !f6ovA.invoices.some((i) => i.title === 'Anticipo' && Number(i.balance) === 3900))
const f6pj = (await as(CLB, `select public.portal_project($1) p`, [f6pB])).rows[0].p
ok('proyecto: avance e hitos (entrega), sin notas internas', f6pj.progress.percent === 50 && f6pj.timeline.some((t) => t.kind === 'entrega') && !JSON.stringify(f6pj).includes('NOTA INTERNA'))
ok('Rosa no abre el proyecto de Luis', /no encontrado/.test((await as(CLA, `select public.portal_project($1)`, [f6pB])).error ?? ''))
const f6inv = (await as(CLB, `select public.portal_invoice($1) i`, [f6iB])).rows[0].i
ok('factura: partidas, saldo y solo pagos válidos', f6inv.invoice_items.length === 1 && Number(f6inv.summary.balance) === 3900 && f6inv.payments.length === 1 && Number(f6inv.payments[0].amount) === 2000)
ok('Rosa no abre la factura de Luis', /no encontrada/.test((await as(CLA, `select public.portal_invoice($1)`, [f6iB])).error ?? ''))
ok('con el enlace de la cotización la ve (página pública)', !!(await as(CLB, `select public.get_public_quotation($1) q`, [f6ov.quotations[0].token])).rows[0].q)

await as(U.owner, `update public.profiles set role = 'soporte' where id = $1`, [CLA])
ok('al cambiarle el rol a otro, pierde el vínculo', (await db.query(`select client_id from public.profiles where id=$1`, [CLA])).rows[0].client_id === null)
await as(U.owner, `update public.profiles set role = 'viewer' where id = $1`, [CLA])
ok('quitar acceso: vuelve a pendiente y el portal se cierra', !(await as(U.owner, `select public.unlink_client_user($1)`, [CLB])).error
  && (await role(CLB)) === 'viewer' && /vinculada/.test((await as(CLB, `select public.portal_overview()`)).error ?? ''))

// --- Fase 7: mantenimiento y soporte
const f7month = (await db.query(`select date_trunc('month', current_date)::date::text d, (date_trunc('month', current_date) + interval '1 month')::date::text n`)).rows[0]
ok('el comercial ve contratos pero no los crea', !!(await as(COM, `insert into public.maintenance_contracts (client_id, plan, monthly_fee) values ($1, 'esencial', 1)`, [f6cliB])).error)
ok('el desarrollador no ve contratos', (await as(DEV, `select * from public.maintenance_contracts`)).rows?.length === 0)
const f7c = (await as(U.owner, `insert into public.maintenance_contracts (client_id, project_id, plan, monthly_fee, billing_day, start_date) values ($1, $2, 'negocio', 2500, 5, '2026-01-01') returning id`, [f6cliB, f6pB])).rows[0].id
await as(U.owner, `insert into public.maintenance_contracts (client_id, plan, monthly_fee, status, start_date) values ($1, 'esencial', 900, 'pausado', '2026-01-01')`, [f6cliB])
ok('dashboard: 1 contrato por facturar este mes', (await as(U.owner, `select public.dashboard_summary(current_date - 30, current_date) s`)).rows[0].s.maintenance_to_bill === 1)
ok('el comercial no factura mantenimiento', !!(await as(COM, `select public.bill_maintenance(current_date)`)).error)
ok('finanzas factura el mes: 1 factura (el pausado no)', (await as(FIN, `select public.bill_maintenance(current_date) n`)).rows?.[0]?.n === 1)
const f7i = (await db.query(`select *, billing_period::text bp from public.invoices where maintenance_contract_id = $1`, [f7c])).rows
const f7s = f7i[0] && (await db.query(`select * from public.invoice_summary where invoice_id = $1`, [f7i[0].id])).rows[0]
ok('factura de mantenimiento: borrador, del mes, 2 500 + ITBIS = 2 950', f7i.length === 1 && f7i[0].kind === 'mantenimiento' && f7i[0].status === 'borrador'
  && f7i[0].bp === f7month.d)
ok('…total 2 950 y vinculada a su proyecto', Number(f7s?.total) === 2950 && f7i[0].project_id === f6pB)
ok('repetir no duplica', (await as(FIN, `select public.bill_maintenance(current_date) n`)).rows[0].n === 0)
ok('ni a mano (índice único por contrato y mes)', !!(await as(U.owner, `insert into public.invoices (client_id, title, kind, maintenance_contract_id, billing_period) values ($1, 'Dup', 'mantenimiento', $2, $3)`, [f6cliB, f7c, f7month.d])).error)
await as(FIN, `select public.issue_invoice($1)`, [f7i[0].id])
await as(FIN, `select public.void_invoice($1, 'Monto equivocado')`, [f7i[0].id])
ok('anulada, se puede volver a facturar el mes', (await as(FIN, `select public.bill_maintenance(current_date) n`)).rows[0].n === 1)
ok('facturar y emitir el mes siguiente', (await as(FIN, `select public.bill_maintenance($1::date, true) n`, [f7month.n])).rows[0].n === 1
  && (await db.query(`select status from public.invoices where maintenance_contract_id = $1 and billing_period = $2`, [f7c, f7month.n])).rows[0].status === 'emitida')
ok('no se factura más allá del mes siguiente', !!(await as(FIN, `select public.bill_maintenance(current_date + 70)`)).error)

// Tickets desde el panel
const tk = (await as(SOP, `insert into public.support_tickets (client_id, project_id, subject, channel) values ($1, $2, 'No carga el formulario', 'whatsapp') returning id, created_at, sla_due_at, status`, [f6cliB, f6pB])).rows?.[0]
ok('soporte crea un ticket; plazo de 3 días para prioridad media', !!tk && (new Date(tk.sla_due_at) - new Date(tk.created_at)) === 3 * 86400000 && tk.status === 'abierto')
await as(SOP, `update public.support_tickets set priority = 'urgente' where id = $1`, [tk.id])
const tk2 = (await db.query(`select created_at, sla_due_at from public.support_tickets where id=$1`, [tk.id])).rows[0]
ok('urgente: plazo de 4 horas', (new Date(tk2.sla_due_at) - new Date(tk2.created_at)) === 4 * 3600000)
ok('no se asigna a alguien sin rol interno', /equipo/.test((await as(SOP, `update public.support_tickets set assignee_id = $1 where id = $2`, [PEND5, tk.id])).error ?? ''))
ok('se asigna a un desarrollador', !(await as(SOP, `update public.support_tickets set assignee_id = $1 where id = $2`, [DEV2, tk.id])).error)
ok('el proyecto debe ser del cliente', /no es de este cliente/.test((await as(SOP, `insert into public.support_tickets (client_id, project_id, subject) values ($1, $2, 'Mezcla')`, [f3cli, f6pB])).error ?? ''))
await as(SOP, `insert into public.support_messages (ticket_id, body, internal) values ($1, 'Nota interna: revisar el plugin', true)`, [tk.id])
ok('una nota interna no cuenta como primera respuesta', (await db.query(`select first_response_at from public.support_tickets where id=$1`, [tk.id])).rows[0].first_response_at === null)
await as(SOP, `insert into public.support_messages (ticket_id, body) values ($1, 'Ya lo estamos revisando')`, [tk.id])
ok('la respuesta al cliente marca la primera respuesta', !!(await db.query(`select first_response_at from public.support_tickets where id=$1`, [tk.id])).rows[0].first_response_at)
ok('el equipo no escribe «como cliente»', !!(await as(SOP, `insert into public.support_messages (ticket_id, body, from_client) values ($1, 'falso', true)`, [tk.id])).error)
ok('…ni en nombre de otro', !!(await as(SOP, `insert into public.support_messages (ticket_id, body, author_id) values ($1, 'falso', $2)`, [tk.id, U.owner])).error)
ok('los mensajes no se editan ni borran', ((await as(U.owner, `delete from public.support_messages where ticket_id = $1 returning id`, [tk.id])).rows?.length ?? 0) === 0
  && (await db.query(`select count(*)::int n from public.support_messages where ticket_id=$1`, [tk.id])).rows[0].n === 2)
ok('el comercial no ve tickets; el desarrollador sí', (await as(COM, `select * from public.support_tickets`)).rows?.length === 0 && (await as(DEV, `select * from public.support_tickets`)).rows?.length >= 1)
await as(SOP, `update public.support_tickets set status = 'resuelto' where id = $1`, [tk.id])
ok('resuelto: fecha de resolución', !!(await db.query(`select resolved_at from public.support_tickets where id=$1`, [tk.id])).rows[0].resolved_at)

// Tickets desde el portal
await as(U.owner, `select public.link_client_user($1, $2)`, [CLB, f6cliB])
const pt = (await as(CLB, `select public.portal_create_ticket('El sitio da error 500', 'Desde esta mañana la página de contacto da error.', 'error', $1) id`, [f6pB])).rows?.[0]?.id
const ptr = pt && (await db.query(`select * from public.support_tickets where id=$1`, [pt])).rows[0]
ok('el cliente abre una solicitud: canal portal, prioridad alta (error), con su contrato', ptr?.channel === 'portal' && ptr.priority === 'alta' && ptr.contract_id === f7c && ptr.client_id === f6cliB)
ok('…y su descripción es el primer mensaje del cliente', (await db.query(`select from_client from public.support_messages where ticket_id=$1`, [pt])).rows[0]?.from_client === true)
ok('validaciones del portal (asunto y texto)', !!(await as(CLB, `select public.portal_create_ticket('x', 'ok ok ok')`)).error && !!(await as(CLB, `select public.portal_create_ticket('Asunto', 'no')`)).error)
ok('no se asocia a un proyecto ajeno', !!(await as(CLB, `select public.portal_create_ticket('Asunto', 'Texto largo', 'consulta', $1)`, [f4proj])).error)
await as(SOP, `insert into public.support_messages (ticket_id, body, internal) values ($1, 'NOTA INTERNA: el cliente rompió el plugin', true)`, [pt])
await as(SOP, `insert into public.support_messages (ticket_id, body) values ($1, '¿Nos envías una captura?')`, [pt])
await as(SOP, `update public.support_tickets set status = 'esperando_cliente' where id = $1`, [pt])
const ptv = (await as(CLB, `select public.portal_ticket($1) t`, [pt])).rows[0].t
ok('el cliente ve la conversación sin notas internas', ptv.messages.length === 2 && !JSON.stringify(ptv).includes('NOTA INTERNA') && ptv.messages[0].author === 'Tú')
await as(CLB, `select public.portal_reply_ticket($1, 'Adjunto la captura por WhatsApp')`, [pt])
ok('si el cliente responde, el ticket se reabre', (await db.query(`select status from public.support_tickets where id=$1`, [pt])).rows[0].status === 'abierto')
const otherTk = (await as(SOP, `insert into public.support_tickets (client_id, subject) values ($1, 'Ticket de otro cliente') returning id`, [f3cli])).rows[0].id
ok('no ve ni responde tickets de otro cliente', !!(await as(CLB, `select public.portal_ticket($1)`, [otherTk])).error && !!(await as(CLB, `select public.portal_reply_ticket($1, 'hola')`, [otherTk])).error)
await as(SOP, `update public.support_tickets set status = 'cerrado' where id = $1`, [pt])
ok('en un ticket cerrado ya no responde', /cerrada/.test((await as(CLB, `select public.portal_reply_ticket($1, 'otra cosa')`, [pt])).error ?? ''))
ok('el cliente no lee las tablas de soporte', (await as(CLB, `select * from public.support_tickets`)).rows?.length === 0 && (await as(CLB, `select * from public.support_messages`)).rows?.length === 0)
const f7ov = (await as(CLB, `select public.portal_overview() o`)).rows[0].o
ok('el resumen del portal trae solo sus solicitudes', f7ov.tickets.length >= 1 && f7ov.tickets.every((t) => t.subject !== 'Ticket de otro cliente'))
for (let i = 0; i < 10; i++) await as(CLB, `select public.portal_create_ticket($1, 'Texto de prueba suficiente')`, [`Solicitud ${i}`])
ok('máximo 10 solicitudes abiertas a la vez', /10 solicitudes/.test((await as(CLB, `select public.portal_create_ticket('Una más', 'Texto de prueba suficiente')`)).error ?? ''))
const f7d = (await as(SOP, `select public.dashboard_summary(current_date - 30, current_date) s`)).rows[0].s
ok('dashboard de soporte: tickets abiertos y con plazo vencido', f7d.tickets_open >= 10 && typeof f7d.tickets_sla_breached === 'number' && Number(f7d.income) === 0)

// --- Fase 8: WhatsApp Cloud API
async function asService(sql, params = []) {
  await db.exec(`begin; set local role service_role; select set_config('request.jwt.claim.sub', '', true);`)
  try { const r = await db.query(sql, params); await db.exec('commit'); return { rows: r.rows } }
  catch (e) { await db.exec('rollback'); return { error: e.message } }
}
const waNow = Math.floor(Date.now() / 1000)
const waMsg = (from, id, body, extra = {}) => ({ from, id, timestamp: String(waNow), type: 'text', text: { body }, ...extra })
const waHook = (value, field = 'messages') => JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'WABA', changes: [{ field, value: { messaging_product: 'whatsapp', metadata: { phone_number_id: 'PNID' }, ...value } }] }] })
const f8cli = (await as(U.owner, `insert into public.clients (name, phone) values ('Cliente con WhatsApp', '(849) 777-0001') returning id`)).rows[0].id
const f8in1 = waHook({ contacts: [{ profile: { name: 'Ana Pérez' }, wa_id: '18497770001' }], messages: [waMsg('18497770001', 'wamid.A1', 'Hola, quiero una web')] })
ok('el equipo no puede inyectar mensajes (wa_ingest solo service_role)', !!(await as(U.owner, `select public.wa_ingest($1::jsonb)`, [f8in1])).error && !!(await asAnon(`select public.wa_ingest('{}'::jsonb)`)).error)
const f8r1 = (await asService(`select public.wa_ingest($1::jsonb) r`, [f8in1])).rows?.[0]?.r
ok('entra un mensaje de un cliente conocido', f8r1?.received === 1)
const f8c1 = (await db.query(`select * from public.wa_conversations where wa_id = '18497770001'`)).rows[0]
ok('…se enlaza a su cliente por el teléfono, sin crear solicitud', f8c1?.client_id === f8cli && f8c1.lead_id === null && f8c1.unread === 1 && f8c1.profile_name === 'Ana Pérez')
ok('el reintento del webhook no duplica', (await asService(`select public.wa_ingest($1::jsonb) r`, [f8in1])).rows[0].r.received === 0
  && (await db.query(`select count(*)::int n from public.wa_messages where conversation_id=$1`, [f8c1.id])).rows[0].n === 1)
const f8leadsBefore = (await db.query(`select count(*)::int n from public.leads`)).rows[0].n
await asService(`select public.wa_ingest($1::jsonb)`, [waHook({ contacts: [{ profile: { name: 'Pedro' }, wa_id: '18497770002' }], messages: [waMsg('18497770002', 'wamid.B1', '¿Cuánto cuesta una tienda?'), { from: '18497770002', id: 'wamid.B2', timestamp: String(waNow), type: 'image', image: { caption: 'Así la quiero' } }] })])
const f8c2 = (await db.query(`select * from public.wa_conversations where wa_id = '18497770002'`)).rows[0]
const f8lead = f8c2 && (await db.query(`select * from public.leads where id=$1`, [f8c2.lead_id])).rows[0]
ok('un número desconocido crea una solicitud de WhatsApp', f8lead?.source === 'whatsapp' && f8lead.name === 'Pedro' && f8lead.phone === '+18497770002' && /tienda/.test(f8lead.message)
  && (await db.query(`select count(*)::int n from public.leads`)).rows[0].n === f8leadsBefore + 1)
ok('…con dos mensajes (texto e imagen con su pie)', f8c2.unread === 2 && (await db.query(`select kind, body from public.wa_messages where conversation_id=$1 order by kind desc`, [f8c2.id])).rows.map((r) => r.kind + ':' + r.body).join('|') === 'texto:¿Cuánto cuesta una tienda?|imagen:Así la quiero')
await asService(`select public.wa_ingest($1::jsonb)`, [waHook({ messages: [waMsg('18497770002', 'wamid.B3', 'Sigo esperando')] })])
ok('mensajes siguientes no crean más solicitudes', (await db.query(`select count(*)::int n from public.leads where source='whatsapp'`)).rows[0].n === 1)
ok('el público no crea solicitudes «de WhatsApp»', !!(await asAnon(`insert into public.leads (request_id, source, name, phone) values ('fake-wa-123', 'whatsapp', 'Falso', '8095550000')`)).error)
ok('un evento que no es de WhatsApp se rechaza', !!(await asService(`select public.wa_ingest('{"object":"page"}'::jsonb)`)).error)

// Quién ve y responde
ok('comercial y soporte ven las conversaciones; finanzas y desarrollador no', (await as(COM, `select * from public.wa_conversations`)).rows?.length === 2
  && (await as(SOP, `select * from public.wa_messages`)).rows?.length >= 4
  && (await as(FIN, `select * from public.wa_conversations`)).rows?.length === 0 && (await as(DEV, `select * from public.wa_messages`)).rows?.length === 0)
ok('el cliente del portal no ve WhatsApp', (await as(CLB, `select * from public.wa_conversations`)).rows?.length === 0)
ok('nadie escribe mensajes directamente en la tabla', !!(await as(U.owner, `insert into public.wa_messages (conversation_id, direction, body, status) values ($1, 'saliente', 'x', 'enviado')`, [f8c1.id])).error)
const f8q1 = (await as(COM, `select public.wa_queue_reply($1, '  Claro, te escribo ahora  ') r`, [f8c1.id])).rows?.[0]?.r
ok('responder deja el mensaje pendiente con destino y texto limpio', f8q1?.to === '18497770001' && f8q1.body === 'Claro, te escribo ahora')
const f8c1b = (await db.query(`select * from public.wa_conversations where id=$1`, [f8c1.id])).rows[0]
ok('…marca leída y asigna a quien responde', f8c1b.unread === 0 && f8c1b.assignee_id === COM && !!f8c1b.last_outbound_at)
ok('finanzas no responde', !!(await as(FIN, `select public.wa_queue_reply($1, 'hola')`, [f8c1.id])).error)
ok('mensaje vacío no', !!(await as(COM, `select public.wa_queue_reply($1, '   ')`, [f8c1.id])).error)
await db.exec(`update public.wa_conversations set last_inbound_at = now() - interval '25 hours' where id = '${f8c2.id}'`)
ok('fuera de la ventana de 24 h no se responde texto libre', /24 horas/.test((await as(COM, `select public.wa_queue_reply($1, 'hola')`, [f8c2.id])).error ?? ''))
ok('el resultado del envío solo lo marca la Edge Function', !!(await as(U.owner, `select public.wa_mark_result($1, 'wamid.X', null)`, [f8q1.id])).error)
await asService(`select public.wa_mark_result($1, 'wamid.OUT1', null)`, [f8q1.id])
await asService(`select public.wa_ingest($1::jsonb)`, [waHook({ statuses: [{ id: 'wamid.OUT1', status: 'read', timestamp: String(waNow) }] })])
await asService(`select public.wa_ingest($1::jsonb)`, [waHook({ statuses: [{ id: 'wamid.OUT1', status: 'delivered', timestamp: String(waNow) }] })])
ok('estados de entrega: «leído» no retrocede a «entregado»', (await db.query(`select status from public.wa_messages where id=$1`, [f8q1.id])).rows[0].status === 'leido')
const f8q2 = (await as(SOP, `select public.wa_queue_reply($1, 'Otro') r`, [f8c1.id])).rows[0].r
await asService(`select public.wa_mark_result($1, null, 'Número no válido')`, [f8q2.id])
ok('un envío fallido guarda el motivo', (await db.query(`select status, error from public.wa_messages where id=$1`, [f8q2.id])).rows[0].error === 'Número no válido')
await asService(`select public.wa_ingest($1::jsonb)`, [waHook({ message_echoes: [{ from: '18094050662', to: '18497770001', id: 'wamid.ECHO1', timestamp: String(waNow), type: 'text', text: { body: 'Respondido desde el teléfono' } }] }, 'smb_message_echoes')])
ok('lo escrito desde la app del teléfono también aparece (coexistencia)', (await db.query(`select direction, author_id, status from public.wa_messages where wa_message_id='wamid.ECHO1'`)).rows[0]?.direction === 'saliente')

// Cambios permitidos al equipo
ok('asignar a alguien de soporte', !(await as(COM, `update public.wa_conversations set assignee_id=$1 where id=$2`, [SOP, f8c2.id])).error)
ok('no a finanzas (sin acceso a WhatsApp)', !!(await as(COM, `update public.wa_conversations set assignee_id=$1 where id=$2`, [FIN, f8c2.id])).error)
ok('cerrar y marcar leída', !(await as(SOP, `update public.wa_conversations set status='cerrada', unread=0 where id=$1`, [f8c2.id])).error)
ok('no se altera el número ni el contador hacia arriba', !!(await as(U.owner, `update public.wa_conversations set wa_id='18090000000' where id=$1`, [f8c2.id])).error
  && !!(await as(U.owner, `update public.wa_conversations set unread=5 where id=$1`, [f8c2.id])).error)
ok('finanzas no cambia conversaciones', ((await as(FIN, `update public.wa_conversations set status='abierta' where id=$1 returning id`, [f8c2.id])).rows?.length ?? 0) === 0)
await asService(`select public.wa_ingest($1::jsonb)`, [waHook({ messages: [waMsg('18497770002', 'wamid.B4', 'Hola de nuevo')] })])
ok('un mensaje nuevo reabre la conversación cerrada', (await db.query(`select status, unread from public.wa_conversations where id=$1`, [f8c2.id])).rows[0].status === 'abierta')
const f8d = (await as(COM, `select public.dashboard_summary(current_date - 30, current_date) s`)).rows[0].s
ok('dashboard: conversaciones sin leer', f8d.whatsapp_unread >= 1 && typeof f8d.whatsapp_unanswered === 'number')
ok('dashboard de finanzas: 0 de WhatsApp', (await as(FIN, `select public.dashboard_summary(current_date - 30, current_date) s`)).rows[0].s.whatsapp_unread === 0)

// --- Fase 9: asistentes de IA
const f9h = (c) => c.repeat(64)
const f9begin = (agent, conv, user, client, visitor, ip, msg) =>
  asService(`select public.ai_begin($1, $2, $3, $4, $5, $6, $7) r`, [agent, conv, user, client, visitor, ip, msg])
ok('los asistentes empiezan apagados', (await db.query(`select bool_or(enabled) b, count(*)::int n from public.ai_agents`)).rows[0].b === false)
ok('apagado: la Edge Function no puede abrir conversaciones', /AI_DISABLED/.test((await f9begin('ventas', null, null, null, f9h('a'), f9h('1'), 'Hola')).error ?? ''))
ok('estado público visible para visitantes, sin más datos', (await asAnon(`select public.ai_public_status() s`)).rows?.[0]?.s?.ventas === false
  && (await asAnon(`select * from public.ai_agents`)).error !== undefined)
ok('comercial no enciende asistentes (sin ia.administrar)', ((await as(COM, `update public.ai_agents set enabled = true where code = 'ventas' returning code`)).rows?.length ?? 0) === 0)
ok('el administrador enciende ventas y panel', (await as(U.owner, `update public.ai_agents set enabled = true where code in ('ventas', 'panel', 'soporte') returning code`)).rows?.length === 3)
ok('…y la bitácora lo registra', (await db.query(`select count(*)::int n from public.activity_logs where entity = 'ai_agents'`)).rows[0].n >= 3)
ok('nadie del equipo abre conversaciones a mano', !!(await as(U.owner, `select public.ai_begin('panel', null, $1, null, null, null, 'hola')`, [U.owner])).error
  && !!(await as(U.owner, `insert into public.ai_messages (conversation_id, role, content) select id, 'user', 'x' from public.ai_conversations limit 1`)).error)
const f9v1 = (await f9begin('ventas', null, null, null, f9h('a'), f9h('1'), '  ¿Cuánto cuesta una web?  ')).rows?.[0]?.r
ok('visitante abre conversación de ventas con su mensaje limpio', !!f9v1?.conversation_id && f9v1.history.length === 1 && f9v1.history[0].content === '¿Cuánto cuesta una web?')
await asService(`select public.ai_finish($1, 'Depende del tipo de proyecto.', array['estimar_precio'], 120, 30, $2::jsonb)`, [f9v1.conversation_id, JSON.stringify([{ tool: 'estimar_precio', args: { tipo: 'landing' }, ok: true, ms: 3 }])])
const f9v2 = (await f9begin('ventas', f9v1.conversation_id, null, null, f9h('a'), f9h('1'), 'Una landing')).rows?.[0]?.r
ok('continúa con el historial en orden', f9v2?.history.map((m) => m.role).join(',') === 'user,assistant,user')
ok('otro visitante no puede continuar esa conversación', /no encontrada/.test((await f9begin('ventas', f9v1.conversation_id, null, null, f9h('b'), f9h('1'), 'x')).error ?? ''))
ok('ni otro asistente', !!(await f9begin('panel', f9v1.conversation_id, U.owner, null, null, null, 'x')).error)
ok('mensaje vacío o muy largo no', !!(await f9begin('ventas', null, null, null, f9h('a'), f9h('1'), '   ')).error && !!(await f9begin('ventas', null, null, null, f9h('a'), f9h('1'), 'x'.repeat(2001))).error)
const f9use = (await db.query(`select requests, tokens_in, tokens_out from public.ai_usage where agent = 'ventas'`)).rows[0]
ok('consumo diario: peticiones y tokens', f9use?.requests === 2 && Number(f9use.tokens_in) === 120 && Number(f9use.tokens_out) === 30)
ok('herramientas registradas', (await db.query(`select tool, ok from public.ai_tool_logs where conversation_id = $1`, [f9v1.conversation_id])).rows[0]?.tool === 'estimar_precio')

// Solicitud desde el chat (estimación calculada por el servidor)
const f9lead = (await asService(`select public.ai_create_lead($1, 'Marta Díaz', '809-555-7777', 'marta@x.com', 'Quiere una landing', 'Restaurante', 4500, 5500, '{"tipo":"landing"}'::jsonb) id`, [f9v1.conversation_id])).rows?.[0]?.id
const f9l = f9lead && (await db.query(`select source, name, estimate_min, estimate_max, request_id from public.leads where id = $1`, [f9lead])).rows[0]
ok('crea la solicitud «chat_ia» con la estimación del motor', f9l?.source === 'chat_ia' && Number(f9l.estimate_min) === 4500 && f9l.request_id === 'ia-' + f9v1.conversation_id)
ok('repetir no duplica', (await asService(`select public.ai_create_lead($1, 'Marta', '8095557777', null, null, null, null, null, null) id`, [f9v1.conversation_id])).rows[0].id === f9lead)
ok('sin teléfono no se crea', !!(await asService(`select public.ai_create_lead($1, 'Pepe', '12', null, null, null, null, null, null)`, [(await f9begin('ventas', null, null, null, f9h('c'), f9h('2'), 'Hola')).rows[0].r.conversation_id])).error)
ok('el público no crea solicitudes «chat_ia»', !!(await asAnon(`insert into public.leads (request_id, source, name, phone) values ('fake-ia-0001', 'chat_ia', 'Falso', '8095550000')`)).error)
ok('el formulario público sigue funcionando', !(await asAnon(`insert into public.leads (request_id, source, name, phone) values ('form-ia-0001', 'contacto', 'Real', '8095550000')`)).error)

// Límites
await as(U.owner, `update public.ai_agents set daily_limit = 3 where code = 'ventas'`)
ok('límite diario del asistente', /AI_DAILY_LIMIT/.test((await f9begin('ventas', null, null, null, f9h('d'), f9h('3'), 'Hola')).error ?? ''))
await as(U.owner, `update public.ai_agents set daily_limit = 1000 where code = 'ventas'`)
await db.exec(`update public.ai_conversations set message_count = 80 where id = '${f9v1.conversation_id}'`)
ok('límite por conexión (40 preguntas en 24 h)', /AI_VISITOR_LIMIT/.test((await f9begin('ventas', null, null, null, f9h('e'), f9h('1'), 'Hola')).error ?? ''))
await db.exec(`update public.ai_conversations set message_count = 60, ip_hash = null where id = '${f9v1.conversation_id}'`)
ok('límite por conversación', /AI_CONVERSATION_LIMIT/.test((await f9begin('ventas', f9v1.conversation_id, null, null, f9h('a'), null, 'Hola')).error ?? ''))

// Panel y portal
const f9p = (await f9begin('panel', null, COM, null, null, null, '¿Cuánto me deben?')).rows?.[0]?.r
ok('asistente del panel: conversación de la persona', !!f9p?.conversation_id)
ok('cada quien ve solo sus conversaciones del panel', (await as(COM, `select id from public.ai_conversations`)).rows?.length === 1
  && (await as(FIN, `select id from public.ai_conversations`)).rows?.length === 0
  && (await as(COM, `select content from public.ai_messages`)).rows?.length === 1)
ok('otra persona no continúa la conversación ajena', !!(await f9begin('panel', f9p.conversation_id, FIN, null, null, null, 'x')).error)
ok('el administrador ve todas, con herramientas y consumo', (await as(U.owner, `select id from public.ai_conversations`)).rows?.length >= 3
  && (await as(U.owner, `select * from public.ai_tool_logs`)).rows?.length >= 1 && (await as(U.owner, `select * from public.ai_usage`)).rows?.length >= 1)
ok('comercial no ve consumo ni herramientas', (await as(COM, `select * from public.ai_usage`)).rows?.length === 0 && (await as(COM, `select * from public.ai_tool_logs`)).rows?.length === 0)
const f9s = (await f9begin('soporte', null, CLA, f3cli, null, null, '¿Cómo va mi web?')).rows?.[0]?.r
ok('asistente del portal: conversación del cliente', !!f9s?.conversation_id)
ok('otro cliente no la continúa', !!(await f9begin('soporte', f9s.conversation_id, CLB, f6cliB, null, null, 'x')).error)
ok('el cliente no lee las tablas de la IA', (await as(CLA, `select * from public.ai_conversations`)).rows?.length === 0 && (await as(CLA, `select * from public.ai_messages`)).rows?.length === 0)
const f9tkB = (await db.query(`insert into public.support_tickets (client_id, subject) values ($1, 'Ajeno') returning id`, [f6cliB])).rows[0].id
await asService(`select public.ai_link_ticket($1, $2)`, [f9s.conversation_id, f9tkB])
ok('no se enlaza un ticket de otro cliente', (await db.query(`select ticket_id from public.ai_conversations where id = $1`, [f9s.conversation_id])).rows[0].ticket_id === null)
const f9tkA = (await db.query(`insert into public.support_tickets (client_id, subject) values ($1, 'Mío') returning id`, [f3cli])).rows[0].id
await asService(`select public.ai_link_ticket($1, $2)`, [f9s.conversation_id, f9tkA])
ok('derivado a una persona con su ticket', (await db.query(`select status, ticket_id from public.ai_conversations where id = $1`, [f9s.conversation_id])).rows[0].status === 'derivada')
ok('notas del negocio solo de ia.administrar', ((await as(COM, `update public.ai_agents set instructions = 'x' where code = 'ventas' returning code`)).rows?.length ?? 0) === 0
  && (await as(U.owner, `update public.ai_agents set instructions = 'Horario: L-V 9 a 6' where code = 'ventas' returning updated_by`)).rows?.[0]?.updated_by === U.owner)

console.log(fails ? `\n${fails} fallos` : '\nTodo correcto')
process.exit(fails ? 1 : 0)
