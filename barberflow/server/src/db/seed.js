import bcrypt from 'bcryptjs';
import { db } from './index.js';
import { nowLocal, addDays, weekdayOf, toMin } from '../utils/time.js';
import { quote } from '../services/pricingService.js';
import { appointmentCode } from '../utils/code.js';
import { getSettings, setSetting } from '../repositories/settingsRepo.js';

// Generador pseudoaleatorio determinista: el seed produce siempre los mismos datos.
function rng(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export const DEMO_USERS = {
  admin: { email: 'admin@barberflow.local', password: 'Admin123!' },
  barber: { email: 'carlos@barberflow.local', password: 'Barber123!' },
};

export async function seed({ log = console.log, withHistory = true } = {}) {
  const hash = (p) => bcrypt.hash(p, 10);
  await setSetting('business_name', 'BarberFlow Studio');

  const centro = await db.insert('branches', { name: 'BarberFlow Centro', address: 'Av. Principal 120, Local 4', phone: '+18095550100' });
  const norte = await db.insert('branches', { name: 'BarberFlow Norte', address: 'Plaza Norte, 2.º nivel', phone: '+18095550200' });

  await db.insert('users', { name: 'Dueño BarberFlow', email: DEMO_USERS.admin.email, password_hash: await hash(DEMO_USERS.admin.password), role: 'admin' });

  const barberDefs = [
    { name: 'Carlos Méndez', email: DEMO_USERS.barber.email, branch: centro.id, specialty: 'Degradados y fades', color: '#D4A24C', commission_type: 'percent', commission_value: 45, days: [1, 2, 3, 4, 5, 6] },
    { name: 'Luis Ortega', email: 'luis@barberflow.local', branch: centro.id, specialty: 'Barba y afeitado clásico', color: '#4FB3A9', commission_type: 'percent', commission_value: 40, days: [2, 3, 4, 5, 6, 0] },
    { name: 'Miguel Santos', email: 'miguel@barberflow.local', branch: centro.id, specialty: 'Diseños y freestyle', color: '#E0675A', commission_type: 'fixed', commission_value: 200, days: [1, 2, 3, 4, 5] },
    { name: 'Andrés Rivera', email: 'andres@barberflow.local', branch: norte.id, specialty: 'Cortes clásicos', color: '#8A7CF0', commission_type: 'percent', commission_value: 40, days: [1, 2, 3, 4, 5, 6] },
  ];
  const barbers = [];
  for (const d of barberDefs) {
    const user = await db.insert('users', { name: d.name, email: d.email, password_hash: await hash('Barber123!'), role: 'barber' });
    const barber = await db.insert('barbers', {
      user_id: user.id, branch_id: d.branch, display_name: d.name, specialty: d.specialty, color: d.color,
      commission_type: d.commission_type, commission_value: d.commission_value,
      bio: `${d.specialty}. Más de 5 años de experiencia.`,
    });
    // Jornada partida con almuerzo de 13:00 a 14:00.
    for (const weekday of d.days) {
      await db.insert('barber_schedules', { barber_id: barber.id, weekday, start_min: toMin('09:00'), end_min: toMin('13:00') });
      await db.insert('barber_schedules', { barber_id: barber.id, weekday, start_min: toMin('14:00'), end_min: toMin('19:00') });
    }
    barbers.push(barber);
  }

  const serviceDefs = [
    ['Corte clásico', 'Corte', 30, 500, 'Tijera y máquina, lavado incluido'],
    ['Degradado / Fade', 'Corte', 45, 700, 'Low, mid o high fade con acabado a navaja'],
    ['Barba', 'Barba', 25, 350, 'Perfilado, toalla caliente y aceite'],
    ['Combo corte + barba', 'Combo', 60, 950, 'El favorito: corte a elección + barba completa'],
    ['Cejas', 'Detalles', 10, 150, 'Limpieza y perfilado'],
    ['Diseño / Line-up', 'Detalles', 20, 300, 'Líneas y diseños a navaja'],
    ['Tratamiento capilar', 'Tratamientos', 30, 600, 'Hidratación y masaje', 'percent', 30],
  ];
  const services = [];
  for (const [i, [name, category, duration_min, price, description, ct, cv]] of serviceDefs.entries()) {
    services.push(await db.insert('services', {
      name, category, duration_min, price, description, sort_order: i, commission_type: ct ?? null, commission_value: cv ?? null,
    }));
  }

  const clientDefs = [
    ['Juan Pérez', '+18095551001', 'juan@example.com', 'VIP,Frecuente', 'Lacio grueso', 'Fade bajo #1 a los lados, #3 arriba con tijera. Raya marcada lado izquierdo.', 'Prefiere poca conversación. Café negro.'],
    ['Pedro Gómez', '+18095551002', null, 'Frecuente', 'Rizado', 'Mid fade #0.5, rizos arriba solo despuntar 1 cm.', 'Alergia a la loción mentolada.'],
    ['Rafael Núñez', '+18095551003', 'rafa@example.com', '', 'Ondulado', 'Clásico con tijera, nuca cuadrada.', null],
    ['Diego Castillo', '+18095551004', null, 'VIP', 'Lacio fino', 'Barba con degradado en patillas, bigote corto.', 'Siempre con Luis.'],
    ['Samuel Reyes', '+18095551005', null, '', 'Afro', 'High top, line-up frontal.', null],
    ['Tomás Herrera', '+18095551006', 'tomas@example.com', '', 'Lacio', null, null],
  ];
  const clients = [];
  for (const [name, phone, email, tags, hair_type, style_notes, preferences] of clientDefs) {
    clients.push(await db.insert('clients', { name, phone, email, tags, hair_type, style_notes, preferences }));
  }

  await db.insert('promo_codes', { code: 'BIENVENIDO10', description: '10% en tu primera visita', discount_type: 'percent', discount_value: 10, max_uses: 100 });
  await db.insert('promo_codes', { code: 'COMBO200', description: 'RD$200 menos en combos', discount_type: 'fixed', discount_value: 200 });

  if (withHistory) await seedAppointments({ barbers, services, clients, log });
  log(`✔ Seed: 2 sucursales, ${barbers.length} barberos, ${services.length} servicios, ${clients.length} clientes, 2 cupones`);
  return { centro, norte, barbers, services, clients };
}

/** Historial de los últimos 30 días + agenda de hoy y mañana para que el panel tenga datos reales. */
async function seedAppointments({ barbers, services, clients, log }) {
  const settings = await getSettings();
  const rand = rng(7);
  const today = nowLocal().date;
  const busy = new Map(); // `${barber}|${date}` → [[s,e]]
  let created = 0;

  const tryCreate = async (barber, date, start, svcList, status, client) => {
    const dur = svcList.reduce((s, x) => s + x.duration_min, 0);
    const end = start + dur;
    const key = `${barber.id}|${date}`;
    const list = busy.get(key) ?? [];
    if (list.some(([s, e]) => start < e && s < end) || (start < 780 && end > 780) || end > 1140) return;
    list.push([start, end]);
    busy.set(key, list);

    const tipPct = [0, 0, 10, 15][Math.floor(rand() * 4)];
    const q = quote({ services: svcList, barber, tip: tipPct ? { type: 'percent', value: tipPct } : null, settings, paymentOption: 'in_store' });
    const paid = ['completed', 'paid'].includes(status) ? q.total : 0;
    const appt = await db.insert('appointments', {
      code: appointmentCode(), branch_id: barber.branch_id, barber_id: barber.id, client_id: client.id,
      appt_date: date, start_min: start, end_min: end, status, payment_option: 'in_store',
      subtotal: q.subtotal, discount: q.discount, tip: q.tip, total: q.total, deposit_amount: 0, amount_paid: paid,
      completed_at: status === 'completed' ? new Date() : null,
      cancelled_at: status === 'cancelled' ? new Date() : null,
    });
    for (const l of q.lines) await db.insert('appointment_services', { appointment_id: appt.id, ...l });
    if (paid > 0) {
      const method = ['cash', 'card_pos', 'transfer'][Math.floor(rand() * 3)];
      await db.insert('payments', { appointment_id: appt.id, amount: paid, method, kind: 'full', status: 'succeeded', provider: 'manual', paid_at: new Date() });
    }
    created += 1;
  };

  const pickServices = () => {
    const r = rand();
    if (r < 0.35) return [services[1]];
    if (r < 0.6) return [services[0]];
    if (r < 0.8) return [services[3]];
    if (r < 0.9) return [services[2], services[4]];
    return [services[1], services[5]];
  };

  for (let back = 30; back >= -1; back -= 1) {
    const date = addDays(today, -back);
    for (const barber of barbers) {
      const rows = await db.query('SELECT start_min FROM barber_schedules WHERE barber_id = :id AND weekday = :w', { id: barber.id, w: weekdayOf(date) });
      if (rows.length === 0) continue;
      const count = back > 0 ? 3 + Math.floor(rand() * 4) : 2 + Math.floor(rand() * 2);
      for (let i = 0; i < count; i += 1) {
        const start = 540 + Math.floor(rand() * 18) * 30; // 09:00 … 17:30
        const client = clients[Math.floor(rand() * clients.length)];
        let status;
        if (back > 0) {
          const r = rand();
          status = r < 0.86 ? 'completed' : r < 0.93 ? 'no_show' : 'cancelled';
        } else {
          status = ['confirmed', 'paid', 'confirmed'][Math.floor(rand() * 3)];
        }
        await tryCreate(barber, date, start, pickServices(), status, client);
      }
    }
  }

  // Visitas acumuladas coherentes con el historial.
  for (const c of clients) {
    const row = await db.one("SELECT COUNT(*) AS n FROM appointments WHERE client_id = :id AND status = 'completed'", { id: c.id });
    const visits = Number(row.n);
    const target = Number(settings.loyalty_target_visits);
    await db.update('clients', c.id, { visits_count: visits, rewards_available: target && visits >= target ? 1 : 0 });
  }
  log(`✔ Seed: ${created} citas (historial de 30 días + agenda de hoy y mañana)`);
}
