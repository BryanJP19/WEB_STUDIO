import { env } from '../config/env.js';
import { db } from '../db/index.js';
import { badRequest, notFound } from '../utils/errors.js';
import { nowLocal, addDays, weekdayOf, overlaps, toHHMM } from '../utils/time.js';
import * as barberRepo from '../repositories/barberRepo.js';
import * as serviceRepo from '../repositories/serviceRepo.js';
import { busyAppointments } from '../repositories/appointmentRepo.js';

export const MAX_DAYS_AHEAD = 60;

export async function loadServices(serviceIds, exec = db) {
  const ids = [...new Set(serviceIds.map(Number))];
  const services = await serviceRepo.getServicesByIds(ids, exec);
  if (services.length !== ids.length || services.some((s) => !s.active)) {
    throw badRequest('Uno o más servicios no existen o no están disponibles');
  }
  return services;
}

export function assertBookableDate(date) {
  const today = nowLocal().date;
  if (date < today) throw badRequest('No se puede reservar en una fecha pasada');
  if (date > addDays(today, MAX_DAYS_AHEAD)) throw badRequest(`Solo se puede reservar con hasta ${MAX_DAYS_AHEAD} días de anticipación`);
}

/**
 * Tramos ocupados de cada barbero en una fecha: citas activas + bloqueos.
 * `excludeAppointmentId` permite reprogramar sin chocar con la propia cita.
 */
async function busyMap(barberIds, date, excludeAppointmentId, exec = db) {
  // Secuencial a propósito: dentro de una transacción de SQL Server no se permiten peticiones en paralelo.
  const appts = await busyAppointments(barberIds, date, exec);
  const blocks = await barberRepo.listBlocks(barberIds, date, date, exec);
  const map = new Map(barberIds.map((id) => [id, []]));
  for (const a of appts) if (a.id !== excludeAppointmentId) map.get(a.barber_id)?.push([a.start_min, a.end_min]);
  for (const b of blocks) map.get(b.barber_id)?.push([b.start_min, b.end_min]);
  return map;
}

async function schedulesByBarber(barberIds, weekday, exec = db) {
  const rows = await exec.query(
    'SELECT * FROM barber_schedules WHERE barber_id IN (:ids) AND weekday = :weekday ORDER BY start_min',
    { ids: barberIds, weekday },
  );
  const map = new Map(barberIds.map((id) => [id, []]));
  for (const r of rows) map.get(r.barber_id).push([r.start_min, r.end_min]);
  return map;
}

/** Slots libres para un barbero dado su jornada y sus tramos ocupados. */
function freeSlots(workIntervals, busy, duration, minStart) {
  const slots = [];
  for (const [ws, we] of workIntervals) {
    // Alinea al paso de agenda (p. ej. cada 15 min) desde el inicio de la jornada.
    for (let t = ws; t + duration <= we; t += env.SLOT_STEP_MIN) {
      if (t < minStart) continue;
      if (busy.some(([bs, be]) => overlaps(t, t + duration, bs, be))) continue;
      slots.push(t);
    }
  }
  return slots;
}

/**
 * Disponibilidad real para una fecha: jornada del barbero − citas activas − bloqueos − horas ya pasadas.
 * Con barberId = null devuelve la unión de todos los barberos activos de la sucursal.
 */
export async function getAvailability({ branchId, barberId = null, date, serviceIds, excludeAppointmentId = null }) {
  assertBookableDate(date);
  const services = await loadServices(serviceIds);
  const duration = services.reduce((sum, s) => sum + s.duration_min, 0);

  let barbers;
  if (barberId) {
    const barber = await barberRepo.getBarber(barberId);
    if (!barber || !barber.active) throw notFound('Barbero no disponible');
    if (branchId && barber.branch_id !== Number(branchId)) throw badRequest('El barbero no pertenece a esa sucursal');
    barbers = [barber];
  } else {
    barbers = await barberRepo.listBarbers({ branchId, activeOnly: true });
  }
  if (barbers.length === 0) return { date, duration, slots: [] };

  const ids = barbers.map((b) => b.id);
  const [schedules, busy] = await Promise.all([
    schedulesByBarber(ids, weekdayOf(date)),
    busyMap(ids, date, excludeAppointmentId),
  ]);
  const now = nowLocal();
  const minStart = date === now.date ? now.min + 1 : 0;

  const bySlot = new Map();
  for (const id of ids) {
    for (const t of freeSlots(schedules.get(id), busy.get(id), duration, minStart)) {
      if (!bySlot.has(t)) bySlot.set(t, []);
      bySlot.get(t).push(id);
    }
  }
  const slots = [...bySlot.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([start_min, barber_ids]) => ({ start_min, time: toHHMM(start_min), barber_ids }));
  return { date, duration, slots };
}

/**
 * Comprobación definitiva dentro de la transacción de reserva (tras bloquear al barbero):
 * el tramo debe caer dentro de su jornada y no chocar con citas ni bloqueos.
 */
export async function isSlotFree(exec, barberId, date, start, end, excludeAppointmentId = null) {
  const schedules = await schedulesByBarber([barberId], weekdayOf(date), exec);
  const inShift = schedules.get(barberId).some(([ws, we]) => start >= ws && end <= we);
  if (!inShift) return false;
  const busy = (await busyMap([barberId], date, excludeAppointmentId, exec)).get(barberId);
  return !busy.some(([bs, be]) => overlaps(start, end, bs, be));
}
