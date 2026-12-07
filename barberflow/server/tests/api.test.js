// Pruebas de integración: Express + PGlite en memoria (no requiere base de datos externa).
process.env.NODE_ENV = 'test';
process.env.PAYMENT_PROVIDER = 'mock';
process.env.WHATSAPP_PROVIDER = 'mock';
process.env.EMAIL_PROVIDER = 'mock';

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

const { connect, disconnect, db } = await import('../src/db/index.js');
const { runMigrations } = await import('../src/db/migrate.js');
const { seed, DEMO_USERS } = await import('../src/db/seed.js');
const { createApp } = await import('../src/app.js');
const { setSetting } = await import('../src/repositories/settingsRepo.js');
const { nowLocal, addDays, weekdayOf } = await import('../src/utils/time.js');
const { compile } = await import('../src/db/sql.js');

let server;
let base;
let data;

/** N-ésimo día futuro (desde pasado mañana) en que trabajan Carlos, Luis y Miguel (martes a viernes). */
function workday(n) {
  let d = addDays(nowLocal().date, 2);
  for (let found = 0; ; d = addDays(d, 1)) {
    if ([2, 3, 4, 5].includes(weekdayOf(d)) && ++found === n) return d;
  }
}

async function api(method, path, body, token) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const login = async (email, password) => (await api('POST', '/auth/login', { email, password })).body.token;

const booking = (overrides = {}) => ({
  branch_id: data.centro.id,
  barber_id: data.barbers[0].id,
  service_ids: [data.services[0].id],
  date: workday(1),
  start_min: 600,
  client: { name: 'Cliente Prueba', phone: '+18095550001' },
  payment_option: 'in_store',
  ...overrides,
});

before(async () => {
  const driver = await connect({ client: 'pglite', dataDir: 'memory://' });
  await runMigrations(driver, { log: () => {} });
  data = await seed({ log: () => {}, withHistory: false });
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  await disconnect();
});

test('compile traduce parámetros con nombre a Postgres y SQL Server', () => {
  const sql = 'SELECT * FROM t WHERE a = :a AND b IN (:ids) AND c = :a';
  const pg = compile(sql, { a: 1, ids: [5, 6] }, 'postgres');
  assert.equal(pg.text, 'SELECT * FROM t WHERE a = $1 AND b IN ($2, $3) AND c = $1');
  assert.deepEqual(pg.values, [1, 5, 6]);
  const ms = compile(sql, { a: 1, ids: [] }, 'mssql');
  assert.equal(ms.text, 'SELECT * FROM t WHERE a = @a AND b IN (NULL) AND c = @a');
  assert.throws(() => compile('SELECT :x', {}, 'postgres'), /Falta el parámetro/);
});

test('la disponibilidad respeta jornada, almuerzo y bloqueos', async () => {
  const date = workday(1);
  const barber = data.barbers[0];
  await db.insert('barber_blocks', { barber_id: barber.id, block_date: date, start_min: 600, end_min: 660, reason: 'Ausencia' });

  const { body } = await api('GET', `/public/availability?branch_id=${data.centro.id}&barber_id=${barber.id}&date=${date}&service_ids=${data.services[1].id}`);
  const starts = body.slots.map((s) => s.start_min);
  assert.equal(body.duration, 45);
  assert.ok(starts.includes(540), 'abre a las 09:00');
  assert.ok(!starts.includes(600) && !starts.includes(570), 'el bloqueo de 10:00 a 11:00 no admite citas que lo pisen');
  assert.ok(!starts.some((t) => t > 735 && t < 840), 'sin citas que crucen el almuerzo (13:00-14:00)');
  assert.ok(Math.max(...starts) <= 1140 - 45, 'ninguna cita termina después de las 19:00');
});

test('reserva en local queda confirmada y el mismo turno ya no se puede tomar', async () => {
  const date = workday(2);
  const first = await api('POST', '/bookings', booking({ date, start_min: 540 }));
  assert.equal(first.status, 201);
  assert.equal(first.body.booking.status, 'confirmed');
  assert.match(first.body.booking.code, /^BF-[A-Z0-9]{8}$/);

  const clash = await api('POST', '/bookings', booking({ date, start_min: 555, client: { name: 'Otro', phone: '8095550002' } }));
  assert.equal(clash.status, 409);
  assert.equal(clash.body.error.code, 'SLOT_TAKEN');
});

test('reservas simultáneas del mismo turno: solo una gana', async () => {
  const date = workday(3);
  const results = await Promise.all(
    Array.from({ length: 6 }, (_, i) => api('POST', '/bookings', booking({ date, start_min: 840, client: { name: `C${i}`, phone: `80955510${i}0` } }))),
  );
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  assert.equal(results.filter((r) => r.status === 409).length, 5);
});

test('"cualquier barbero" reparte entre los libres', async () => {
  const date = workday(4);
  const a = await api('POST', '/bookings', booking({ date, barber_id: null, start_min: 900, client: { name: 'Ana', phone: '8095552001' } }));
  const b = await api('POST', '/bookings', booking({ date, barber_id: null, start_min: 900, client: { name: 'Beto', phone: '8095552002' } }));
  assert.equal(a.status, 201, JSON.stringify(a.body));
  assert.equal(b.status, 201);
  assert.notEqual(a.body.booking.barber_id, b.body.booking.barber_id);
});

test('depósito en línea: pending → pago simulado → confirmed, con cupón y propina', async () => {
  const res = await api('POST', '/bookings', booking({
    start_min: 720, payment_option: 'deposit', promo_code: 'bienvenido10', tip: { type: 'percent', value: 10 },
    client: { name: 'Depo', phone: '8095553001' },
  }));
  assert.equal(res.status, 201);
  const b = res.body.booking;
  assert.equal(b.status, 'pending');
  assert.equal(b.subtotal, 500);
  assert.equal(b.discount, 50);
  assert.equal(b.tip, 45);
  assert.equal(b.total, 495);
  assert.equal(b.deposit_amount, 148.5);

  const paymentId = res.body.checkout_url.split('/').pop();
  assert.equal((await api('POST', `/payments/mock/${paymentId}/confirm`)).status, 200);
  // Idempotente: un webhook repetido no duplica el pago.
  await api('POST', `/payments/mock/${paymentId}/confirm`);
  const after = (await api('GET', `/bookings/${b.code}`)).body;
  assert.equal(after.status, 'confirmed');
  assert.equal(after.amount_paid, 148.5);
  assert.equal(after.balance_due, 346.5);
});

test('cancelación fuera de plazo retiene el depósito; dentro de plazo lo reembolsa', async () => {
  await setSetting('cancel_window_hours', '168'); // 7 días: la cita queda "fuera de plazo"
  const late = await api('POST', '/bookings', booking({ start_min: 1020, payment_option: 'full', client: { name: 'Tarde', phone: '8095554001' } }));
  await api('POST', `/payments/mock/${late.body.checkout_url.split('/').pop()}/confirm`);
  const r1 = await api('POST', `/bookings/${late.body.booking.code}/cancel`, { phone: '809-555-4001' });
  assert.equal(r1.status, 200);
  assert.equal(r1.body.retained, 150); // 30% de 500
  assert.equal(r1.body.refunded, 350);

  await setSetting('cancel_window_hours', '12');
  const early = await api('POST', '/bookings', booking({ start_min: 1080, payment_option: 'deposit', client: { name: 'Antes', phone: '8095554002' } }));
  await api('POST', `/payments/mock/${early.body.checkout_url.split('/').pop()}/confirm`);
  const r2 = await api('POST', `/bookings/${early.body.booking.code}/cancel`, { phone: '8095554002' });
  assert.equal(r2.body.retained, 0);
  assert.equal(r2.body.refunded, 150);

  const wrongPhone = await api('POST', `/bookings/${early.body.booking.code}/cancel`, { phone: '8095550000' });
  assert.equal(wrongPhone.status, 403);
});

test('lista de espera: al cancelar se avisa al cliente en espera', async () => {
  const date = workday(5);
  const barberId = data.barbers[2].id;
  // Llena la tarde de Miguel y deja a alguien esperando.
  const bookings = [];
  for (let t = 840; t + 30 <= 1140; t += 30) {
    const r = await api('POST', '/bookings', booking({ date, barber_id: barberId, start_min: t, client: { name: `F${t}`, phone: `80955560${t}` } }));
    assert.equal(r.status, 201, JSON.stringify(r.body));
    bookings.push(r.body.booking);
  }
  const wl = await api('POST', '/waitlist', {
    branch_id: data.centro.id, barber_id: barberId, service_ids: [data.services[0].id], date, from_min: 900, to_min: 960,
    client: { name: 'Esperando', phone: '8095557777', email: 'espera@example.com' },
  });
  assert.equal(wl.status, 201);

  const target = bookings.find((b) => b.start_min === 900);
  await api('POST', `/bookings/${target.code}/cancel`, { phone: `80955560900` });

  const entry = await db.one('SELECT status FROM waitlist WHERE id = :id', { id: wl.body.id });
  assert.equal(entry.status, 'notified');
  const msgs = await db.query("SELECT * FROM notifications WHERE template = 'waitlist_slot'");
  assert.ok(msgs.some((m) => m.to_address === '+8095557777' || m.to_address === '8095557777'));
});

test('permisos: un barbero no ve citas ajenas y no entra al admin', async () => {
  const token = await login(DEMO_USERS.barber.email, DEMO_USERS.barber.password);
  const other = await api('POST', '/bookings', booking({ barber_id: data.barbers[1].id, start_min: 600, client: { name: 'Xavi', phone: '8095558001' } }));
  assert.equal((await api('GET', `/staff/appointments/${other.body.booking.id}`, null, token)).status, 403);
  assert.equal((await api('GET', '/admin/metrics', null, token)).status, 403);
  assert.equal((await api('GET', '/admin/metrics')).status, 401);
});

test('completar cita suma visita, comisión y recompensa de fidelidad', async () => {
  await setSetting('loyalty_target_visits', '1');
  const admin = await login(DEMO_USERS.admin.email, DEMO_USERS.admin.password);
  const res = await api('POST', '/bookings', booking({
    service_ids: [data.services[3].id], start_min: 960, client: { name: 'Leal', phone: '8095559001' },
  }));
  const id = res.body.booking.id;
  const paid = await api('POST', `/staff/appointments/${id}/payments`, { amount: 950, method: 'cash', kind: 'balance' }, admin);
  assert.equal(paid.body.status, 'paid');
  await api('POST', `/staff/appointments/${id}/payments`, { amount: 100, method: 'cash', kind: 'tip' }, admin);
  await api('PATCH', `/staff/appointments/${id}/status`, { status: 'in_chair' }, admin);
  const done = await api('PATCH', `/staff/appointments/${id}/status`, { status: 'completed' }, admin);
  assert.equal(done.body.status, 'completed');
  assert.equal(done.body.tip, 100);
  assert.equal(done.body.client.visits_count, 1);
  assert.equal(done.body.client.rewards_available, 1);

  const bad = await api('PATCH', `/staff/appointments/${id}/status`, { status: 'confirmed' }, admin);
  assert.equal(bad.status, 400);

  const earnings = await api('GET', `/staff/earnings?from=${res.body.booking.appt_date}&to=${res.body.booking.appt_date}&barber_id=${data.barbers[0].id}`, null, admin);
  assert.equal(earnings.body.totals.commission, 427.5); // 45% de 950
  assert.equal(earnings.body.totals.tips, 100);

  // La recompensa se puede usar en la siguiente reserva (50% de descuento).
  const next = await api('POST', '/bookings', booking({ start_min: 1110, use_reward: true, client: { name: 'Leal', phone: '8095559001' } }));
  assert.equal(next.body.booking.discount, 250);
  await setSetting('loyalty_target_visits', '10');
});

test('validación: datos inválidos devuelven 400 con detalle', async () => {
  const res = await api('POST', '/bookings', { branch_id: 1, service_ids: [], date: 'mañana' });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  assert.ok(res.body.error.details.length > 0);
});
