import { env } from '../config/env.js';
import { badRequest, notFound } from '../utils/errors.js';
import { nowLocal, toHHMM } from '../utils/time.js';
import { normalizePhone } from '../utils/phone.js';
import { getAvailability, assertBookableDate, loadServices } from './availabilityService.js';
import { notify } from './notifications/notificationService.js';
import * as waitlistRepo from '../repositories/waitlistRepo.js';
import * as clientRepo from '../repositories/clientRepo.js';
import { getBranch } from '../repositories/branchRepo.js';
import { getBarber } from '../repositories/barberRepo.js';


export async function joinWaitlist(input) {
  assertBookableDate(input.date);
  if (input.to_min <= input.from_min) throw badRequest('El rango horario no es válido');
  const branch = await getBranch(input.branch_id);
  if (!branch?.active) throw notFound('Sucursal no disponible');
  await loadServices(input.service_ids);

  const phone = normalizePhone(input.client.phone);
  let client = await clientRepo.findClientByPhone(phone);
  if (!client) client = await clientRepo.createClient({ name: input.client.name, phone, email: input.client.email || null });

  return waitlistRepo.createWaitlist({
    client_id: client.id,
    branch_id: branch.id,
    barber_id: input.barber_id ?? null,
    desired_date: input.date,
    from_min: input.from_min,
    to_min: input.to_min,
    service_ids: [...new Set(input.service_ids)].join(','),
    status: 'waiting',
  });
}

/** Si hay un turno libre dentro del rango deseado, avisa al cliente con un enlace de reserva prellenado. */
async function tryNotify(entry) {
  let slots;
  try {
    ({ slots } = await getAvailability({
      branchId: entry.branch_id,
      barberId: entry.barber_id,
      date: entry.desired_date,
      serviceIds: entry.service_ids.split(',').map(Number),
    }));
  } catch {
    return false;
  }
  const slot = slots.find((s) => s.start_min >= entry.from_min && s.start_min <= entry.to_min);
  if (!slot) return false;

  const barberId = entry.barber_id ?? slot.barber_ids[0];
  const barber = await getBarber(barberId);
  const qs = new URLSearchParams({
    branch: entry.branch_id, barber: entry.barber_id ?? 'any', date: entry.desired_date,
    time: slot.start_min, services: entry.service_ids, waitlist: entry.id,
  });
  await waitlistRepo.updateWaitlist(entry.id, { status: 'notified', notified_at: new Date() });
  await notify('waitlist_slot', {
    clientId: entry.client_id,
    extra: {
      date: entry.desired_date, time: toHHMM(slot.start_min),
      barber: entry.barber_id ? barber?.display_name : null, url: `${env.APP_URL}/reservar?${qs}`,
    },
  });
  return true;
}

/** Se llama al cancelar, reprogramar o expirar una reserva: avisa al primero en la fila que encaje. */
export async function onSlotFreed(appointment) {
  try {
    const entries = await waitlistRepo.waitingFor(appointment.appt_date, appointment.branch_id);
    for (const entry of entries) {
      if (entry.barber_id && entry.barber_id !== appointment.barber_id) continue;
      if (await tryNotify(entry)) return entry;
    }
  } catch (err) {
    console.error('[waitlist]', err.message);
  }
  return null;
}

/** Job: caduca entradas de fechas pasadas y reintenta avisar a las que siguen esperando. */
export async function scanWaitlist() {
  const today = nowLocal().date;
  let notified = 0;
  for (const entry of await waitlistRepo.listWaitlist({ status: 'waiting' })) {
    if (entry.desired_date < today) await waitlistRepo.updateWaitlist(entry.id, { status: 'expired' });
    else if (await tryNotify(entry)) notified += 1;
  }
  return notified;
}

export async function notifyEntry(id) {
  const entry = await waitlistRepo.getWaitlist(id);
  if (!entry) throw notFound('Entrada no encontrada');
  return { notified: await tryNotify(entry) };
}
