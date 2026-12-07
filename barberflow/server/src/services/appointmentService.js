import { transaction } from '../db/index.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';
import { round2 } from '../utils/money.js';
import { toHHMM } from '../utils/time.js';
import * as apptRepo from '../repositories/appointmentRepo.js';
import * as paymentRepo from '../repositories/paymentRepo.js';
import * as clientRepo from '../repositories/clientRepo.js';
import { getSettings } from '../repositories/settingsRepo.js';
import { cancelAppointment, getBookingView, rescheduleAppointment } from './bookingService.js';

/** Transiciones de estado permitidas para el personal. */
export const TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['paid', 'in_chair', 'completed', 'cancelled', 'no_show'],
  paid: ['in_chair', 'completed', 'cancelled', 'no_show'],
  in_chair: ['completed'],
  completed: [],
  cancelled: [],
  no_show: [],
};

/** Un barbero solo puede tocar sus propias citas; el admin, todas. */
async function loadForUser(user, id) {
  const appt = await apptRepo.getAppointment(id);
  if (!appt) throw notFound('Cita no encontrada');
  if (user.role === 'barber' && appt.barber_id !== user.barberId) throw forbidden('Esta cita no es tuya');
  return appt;
}

export async function getAppointmentForStaff(user, id) {
  const appt = await loadForUser(user, id);
  const view = await getBookingView(appt);
  const client = await clientRepo.getClient(appt.client_id);
  // La ficha de estilo es visible para el barbero que atiende.
  return {
    ...view,
    client: {
      ...view.client, id: client.id, phone: client.phone, email: client.email, tags: client.tags,
      hair_type: client.hair_type, style_notes: client.style_notes, preferences: client.preferences,
    },
    allowed_transitions: TRANSITIONS[appt.status].filter((s) => s !== 'paid' || view.balance_due <= 0),
  };
}

export async function listAgenda({ from, to, barberId, statuses }) {
  const rows = await apptRepo.listAppointments({ from, to, barberId, statuses });
  if (rows.length === 0) return [];
  const services = await apptRepo.servicesForAppointments(rows.map((r) => r.id));
  const byAppt = new Map();
  for (const s of services) {
    if (!byAppt.has(s.appointment_id)) byAppt.set(s.appointment_id, []);
    byAppt.get(s.appointment_id).push(s.name);
  }
  return rows.map((r) => ({
    ...r, time: toHHMM(r.start_min), end_time: toHHMM(r.end_min), services: byAppt.get(r.id) ?? [],
    balance_due: round2(Math.max(0, Number(r.total) - Number(r.amount_paid))),
  }));
}

/** Suma una visita y, cada N visitas, una recompensa de fidelidad. A partir de 5 visitas: etiqueta "Frecuente". */
async function registerVisit(clientId, settings, tx) {
  const client = await clientRepo.getClient(clientId, tx);
  const visits = client.visits_count + 1;
  const target = Number(settings.loyalty_target_visits);
  const tags = new Set(client.tags.split(',').map((t) => t.trim()).filter(Boolean));
  if (visits >= 5) tags.add('Frecuente');
  await clientRepo.updateClient(clientId, {
    visits_count: visits,
    rewards_available: client.rewards_available + (target > 0 && visits % target === 0 ? 1 : 0),
    tags: [...tags].join(','),
  }, tx);
}

export async function changeStatus(user, id, status, { refund = true } = {}) {
  const appt = await loadForUser(user, id);
  if (!TRANSITIONS[appt.status].includes(status)) {
    throw badRequest(`No se puede pasar de "${appt.status}" a "${status}"`);
  }
  if (status === 'paid' && Number(appt.amount_paid) < Number(appt.total)) {
    throw badRequest('Registra el cobro del saldo pendiente: la cita pasa a "Pagada" al quedar saldada');
  }
  if (status === 'cancelled') {
    await cancelAppointment(appt, { free: refund, reason: `staff:${user.id}` });
  } else {
    const settings = await getSettings();
    await transaction(async (tx) => {
      const patch = { status, hold_expires_at: null };
      if (status === 'completed') {
        patch.completed_at = new Date();
        await registerVisit(appt.client_id, settings, tx);
      }
      await apptRepo.updateAppointment(appt.id, patch, tx);
    });
  }
  return getAppointmentForStaff(user, id);
}

/**
 * Registra un cobro presencial (efectivo, transferencia o tarjeta en local).
 * kind = 'tip' suma la propina a la cita; el resto se abona al saldo.
 */
export async function registerInStorePayment(user, id, { amount, method, kind }) {
  const appt = await loadForUser(user, id);
  if (['cancelled', 'no_show', 'pending'].includes(appt.status)) throw badRequest('No se pueden registrar pagos en esta cita');
  const value = round2(amount);

  await transaction(async (tx) => {
    await tx.lock('appointments', appt.id);
    const current = await apptRepo.getAppointment(appt.id, tx);
    const patch = {};
    if (kind === 'tip') {
      patch.tip = round2(Number(current.tip) + value);
      patch.total = round2(Number(current.total) + value);
    } else {
      const due = round2(Number(current.total) - Number(current.amount_paid));
      if (value > due + 0.009) throw badRequest(`El monto supera el saldo pendiente (${due})`);
    }
    await paymentRepo.createPayment({
      appointment_id: appt.id, amount: value, method, kind, status: 'succeeded',
      provider: 'manual', recorded_by: user.id, paid_at: new Date(),
    }, tx);
    patch.amount_paid = await paymentRepo.sumSucceeded(appt.id, tx);
    const total = patch.total ?? Number(current.total);
    if (current.status === 'confirmed' && patch.amount_paid >= total) patch.status = 'paid';
    await apptRepo.updateAppointment(appt.id, patch, tx);
  });
  return getAppointmentForStaff(user, id);
}

export async function rescheduleByStaff(user, id, { date, start_min, barber_id }) {
  const appt = await loadForUser(user, id);
  if (user.role === 'barber' && barber_id && barber_id !== user.barberId) throw forbidden('Solo puedes mover citas en tu agenda');
  await rescheduleAppointment(appt, { date, start_min, barber_id, enforcePolicy: false });
  return getAppointmentForStaff(user, id);
}
