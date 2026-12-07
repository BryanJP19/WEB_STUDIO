import { env } from '../config/env.js';
import { transaction } from '../db/index.js';
import { AppError, badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { appointmentCode } from '../utils/code.js';
import { round2 } from '../utils/money.js';
import { normalizePhone } from '../utils/phone.js';
import { nowLocal, absMin, toHHMM, addDays } from '../utils/time.js';
import { getAvailability, isSlotFree, loadServices, assertBookableDate } from './availabilityService.js';
import { quote } from './pricingService.js';
import { paymentProvider, providerFor } from './payments/index.js';
import { notify } from './notifications/notificationService.js';
import { onSlotFreed } from './waitlistService.js';
import * as apptRepo from '../repositories/appointmentRepo.js';
import * as paymentRepo from '../repositories/paymentRepo.js';
import * as clientRepo from '../repositories/clientRepo.js';
import { getBarber } from '../repositories/barberRepo.js';
import { getBranch } from '../repositories/branchRepo.js';
import { findPromoByCode, incrementPromoUse } from '../repositories/promoRepo.js';
import { getSettings } from '../repositories/settingsRepo.js';
import { updateWaitlist } from '../repositories/waitlistRepo.js';


/** Minutos que faltan para la cita (negativo si ya pasó). */
const minutesUntil = (a) => {
  const now = nowLocal();
  return absMin(a.appt_date, a.start_min) - absMin(now.date, now.min);
};

/** Política de cancelación/reprogramación aplicada a una cita. */
export function policyFor(appointment, settings) {
  const windowH = Number(settings.cancel_window_hours);
  const until = minutesUntil(appointment);
  const active = ['pending', 'confirmed', 'paid'].includes(appointment.status);
  const deadlineAbs = absMin(appointment.appt_date, appointment.start_min) - windowH * 60;
  const deadlineDay = Math.floor(deadlineAbs / 1440) - Math.floor(absMin(appointment.appt_date, 0) / 1440);
  return {
    cancel_window_hours: windowH,
    free_until: { date: addDays(appointment.appt_date, deadlineDay), time: toHHMM(((deadlineAbs % 1440) + 1440) % 1440) },
    can_cancel: active && until > 0,
    can_cancel_free: active && until >= windowH * 60,
    can_reschedule: ['confirmed', 'paid'].includes(appointment.status) && until >= windowH * 60,
  };
}

/** Vista completa de una cita: servicios, pagos, barbero, sucursal, cliente y política. */
export async function getBookingView(appointment) {
  const settings = await getSettings();
  const [services, payments, barber, branch, client] = await Promise.all([
    apptRepo.servicesForAppointments([appointment.id]),
    paymentRepo.paymentsForAppointment(appointment.id),
    getBarber(appointment.barber_id),
    getBranch(appointment.branch_id),
    clientRepo.getClient(appointment.client_id),
  ]);
  return {
    ...appointment,
    time: toHHMM(appointment.start_min),
    end_time: toHHMM(appointment.end_min),
    balance_due: round2(Math.max(0, Number(appointment.total) - Number(appointment.amount_paid))),
    services,
    payments: payments.map(({ provider_ref, ...p }) => p), // eslint-disable-line no-unused-vars
    barber: barber && { id: barber.id, display_name: barber.display_name, specialty: barber.specialty, color: barber.color },
    branch: branch && { id: branch.id, name: branch.name, address: branch.address, phone: branch.phone },
    client: client && {
      name: client.name,
      visits_count: client.visits_count,
      rewards_available: client.rewards_available,
      loyalty_target: Number(settings.loyalty_target_visits),
    },
    policy: policyFor(appointment, settings),
  };
}

export async function getPublicBooking(code) {
  const appt = await apptRepo.getAppointmentByCode(code);
  if (!appt) throw notFound('Cita no encontrada');
  return getBookingView(appt);
}

async function loadOwnBooking(code, phone) {
  const appt = await apptRepo.getAppointmentByCode(code);
  if (!appt) throw notFound('Cita no encontrada');
  const client = await clientRepo.getClient(appt.client_id);
  if (normalizePhone(phone) !== client.phone) throw forbidden('El teléfono no coincide con el de la reserva');
  return appt;
}

/** Ordena barberos candidatos por carga del día (menos citas primero) para repartir trabajo. */
async function byLoad(barberIds, date) {
  const rows = await apptRepo.busyAppointments(barberIds, date);
  const load = Object.fromEntries(barberIds.map((id) => [id, 0]));
  for (const r of rows) load[r.barber_id] += 1;
  return [...barberIds].sort((a, b) => load[a] - load[b]);
}

/**
 * Crea una reserva.
 * - Pago en local: queda "confirmed" al instante.
 * - Pago en línea (total o depósito): queda "pending" con un bloqueo temporal (HOLD_MINUTES)
 *   y se devuelve la URL de checkout. El webhook/confirmación la pasa a confirmed/paid.
 */
export async function createBooking(input) {
  const settings = await getSettings();
  const option = input.payment_option;
  if (option === 'in_store' && settings.deposit_required === 'true') {
    throw badRequest('Esta barbería requiere un depósito en línea para reservar');
  }
  if (option === 'in_store' && settings.allow_pay_in_store !== 'true') throw badRequest('Debes pagar en línea para reservar');

  assertBookableDate(input.date);
  const now = nowLocal();
  if (input.date === now.date && input.start_min <= now.min) throw badRequest('Esa hora ya pasó');

  const branch = await getBranch(input.branch_id);
  if (!branch || !branch.active) throw notFound('Sucursal no disponible');
  const services = await loadServices(input.service_ids);
  const duration = services.reduce((s, x) => s + x.duration_min, 0);
  const start = input.start_min;
  const end = start + duration;

  let candidates;
  if (input.barber_id) {
    candidates = [input.barber_id];
  } else {
    const { slots } = await getAvailability({ branchId: branch.id, date: input.date, serviceIds: input.service_ids });
    const slot = slots.find((s) => s.start_min === start);
    if (!slot) throw conflict('No hay barberos libres a esa hora. Elige otro horario o únete a la lista de espera.', 'SLOT_TAKEN');
    candidates = await byLoad(slot.barber_ids, input.date);
  }

  const phone = normalizePhone(input.client.phone);
  const provider = paymentProvider();

  const created = await transaction(async (tx) => {
    let client = await clientRepo.findClientByPhone(phone, tx);
    if (!client) {
      client = await clientRepo.createClient({ name: input.client.name, phone, email: input.client.email || null }, tx);
    } else if (input.client.email && input.client.email !== client.email) {
      client = await clientRepo.updateClient(client.id, { email: input.client.email }, tx);
    }

    // Bloqueo por barbero + recomprobación: evita dobles reservas aunque lleguen a la vez.
    let barber = null;
    for (const id of candidates) {
      await tx.lock('barbers', id);
      const b = await getBarber(id, tx);
      if (!b?.active || b.branch_id !== branch.id) continue;
      if (await isSlotFree(tx, id, input.date, start, end)) { barber = b; break; }
    }
    if (!barber) throw conflict('Ese horario acaba de ocuparse. Elige otro.', 'SLOT_TAKEN');

    let promo = null;
    if (input.promo_code) {
      promo = await findPromoByCode(input.promo_code, tx);
      if (!promo) throw badRequest('Código promocional no válido');
    }
    const q = quote({ services, barber, tip: input.tip, promo, useReward: input.use_reward, client, settings, paymentOption: option });
    const online = option !== 'in_store' && q.due_now > 0;

    const appointment = await apptRepo.createAppointment({
      code: appointmentCode(),
      branch_id: branch.id,
      barber_id: barber.id,
      client_id: client.id,
      appt_date: input.date,
      start_min: start,
      end_min: end,
      status: online ? 'pending' : 'confirmed',
      payment_option: online ? option : 'in_store',
      subtotal: q.subtotal,
      discount: q.discount,
      tip: q.tip,
      total: q.total,
      deposit_amount: q.deposit_amount,
      amount_paid: 0,
      promo_code_id: promo?.id ?? null,
      used_reward: q.reward_applied,
      notes: input.notes || null,
      hold_expires_at: online ? new Date(Date.now() + env.HOLD_MINUTES * 60_000) : null,
    }, tx);

    for (const line of q.lines) await apptRepo.addAppointmentService({ appointment_id: appointment.id, ...line }, tx);
    if (promo) await incrementPromoUse(promo.id, tx);
    if (q.reward_applied) await clientRepo.updateClient(client.id, { rewards_available: client.rewards_available - 1 }, tx);

    const payment = online
      ? await paymentRepo.createPayment({
        appointment_id: appointment.id,
        amount: q.due_now,
        method: 'card_online',
        kind: option === 'full' ? 'full' : 'deposit',
        status: 'pending',
        provider: provider.name,
      }, tx)
      : null;
    return { appointment, payment };
  });

  const { appointment, payment } = created;
  let checkoutUrl = null;
  if (payment) {
    try {
      const desc = `${option === 'full' ? 'Pago' : 'Depósito'} cita ${appointment.code} · ${services.map((s) => s.name).join(' + ')}`;
      const { url, ref } = await provider.createCheckout({ payment, appointment, description: desc });
      await paymentRepo.updatePayment(payment.id, { provider_ref: ref });
      checkoutUrl = url;
    } catch (err) {
      // Si la pasarela falla, liberamos el turno en vez de dejarlo bloqueado.
      await releaseHold(appointment, 'payment_error');
      throw new AppError(502, `No se pudo iniciar el pago: ${err.message}`, 'PAYMENT_PROVIDER_ERROR');
    }
  } else {
    await notify('booking_confirmed', { appointmentId: appointment.id });
  }

  if (input.waitlist_id) await updateWaitlist(input.waitlist_id, { status: 'booked' }).catch(() => {});
  return { booking: await getBookingView(await apptRepo.getAppointment(appointment.id)), checkout_url: checkoutUrl };
}

/** Libera una reserva pendiente (pago expirado o fallido): devuelve cupón y recompensa. */
async function releaseHold(appointment, reason) {
  const released = await transaction(async (tx) => {
    await tx.lock('appointments', appointment.id);
    const appt = await apptRepo.getAppointment(appointment.id, tx);
    if (appt.status !== 'pending') return null;
    await apptRepo.updateAppointment(appt.id, { status: 'cancelled', cancelled_at: new Date(), cancel_reason: reason, hold_expires_at: null }, tx);
    await tx.query('UPDATE payments SET status = :failed WHERE appointment_id = :id AND status = :pending', {
      failed: 'failed', id: appt.id, pending: 'pending',
    });
    if (appt.promo_code_id) {
      await tx.query('UPDATE promo_codes SET used_count = used_count - 1 WHERE id = :id AND used_count > 0', { id: appt.promo_code_id });
    }
    if (appt.used_reward) {
      await tx.query('UPDATE clients SET rewards_available = rewards_available + 1 WHERE id = :id', { id: appt.client_id });
    }
    return appt;
  });
  if (released) await onSlotFreed(released);
  return released;
}

/** Libera todas las reservas cuyo bloqueo de pago expiró (lo llama el job). */
export async function expireHolds() {
  const expired = await apptRepo.expiredHolds(new Date());
  for (const appt of expired) await releaseHold(appt, 'hold_expired');
  return expired.length;
}

async function refundPayments(appointment, maxRefund) {
  let remaining = round2(maxRefund);
  let refunded = 0;
  const payments = await paymentRepo.paymentsForAppointment(appointment.id);
  for (const p of payments) {
    if (remaining <= 0) break;
    if (p.status !== 'succeeded' || p.method !== 'card_online') continue;
    const available = round2(Number(p.amount) - Number(p.refunded_amount));
    const amount = Math.min(available, remaining);
    if (amount <= 0) continue;
    const provider = providerFor(p);
    if (!provider) continue;
    try {
      await provider.refund(p, amount);
      const total = round2(Number(p.refunded_amount) + amount);
      await paymentRepo.updatePayment(p.id, { refunded_amount: total, status: total >= Number(p.amount) ? 'refunded' : 'succeeded' });
      remaining = round2(remaining - amount);
      refunded = round2(refunded + amount);
    } catch (err) {
      console.error(`[refund] pago ${p.id}:`, err.message);
    }
  }
  return refunded;
}

/**
 * Cancela una cita. Con `free = true` se reembolsa todo lo pagado en línea;
 * si no, se retiene el depósito (o el monto equivalente) y se reembolsa el resto.
 */
export async function cancelAppointment(appointment, { free, reason }) {
  if (appointment.status === 'pending') {
    await releaseHold(appointment, reason);
    await notify('booking_cancelled', { appointmentId: appointment.id });
    return { refunded: 0, retained: 0 };
  }
  if (!['confirmed', 'paid'].includes(appointment.status)) throw badRequest('Esta cita ya no se puede cancelar');

  const settings = await getSettings();
  const paid = await paymentRepo.sumSucceeded(appointment.id);
  let retain = 0;
  if (!free) {
    retain = Number(appointment.deposit_amount) > 0
      ? Number(appointment.deposit_amount)
      : settings.deposit_type === 'fixed'
        ? Number(settings.deposit_value)
        : (Number(appointment.total) * Number(settings.deposit_value)) / 100;
    retain = round2(Math.min(retain, paid));
  }
  const refunded = await refundPayments(appointment, paid - retain);
  const amountPaid = await paymentRepo.sumSucceeded(appointment.id);
  await apptRepo.updateAppointment(appointment.id, {
    status: 'cancelled', cancelled_at: new Date(), cancel_reason: reason, amount_paid: amountPaid,
  });
  await notify('booking_cancelled', { appointmentId: appointment.id, extra: { refunded, retained: retain } });
  await onSlotFreed(appointment);
  return { refunded, retained: retain };
}

export async function cancelByClient({ code, phone }) {
  const appt = await loadOwnBooking(code, phone);
  const settings = await getSettings();
  const policy = policyFor(appt, settings);
  if (!policy.can_cancel) throw badRequest('Esta cita ya no se puede cancelar');
  const result = await cancelAppointment(appt, { free: policy.can_cancel_free, reason: 'client' });
  return { ...result, booking: await getPublicBooking(code) };
}

/** Reprograma una cita propia dentro de la ventana permitida (mismo barbero salvo que se indique otro). */
export async function reschedule({ code, phone, date, start_min, barber_id }) {
  const appt = await loadOwnBooking(code, phone);
  return rescheduleAppointment(appt, { date, start_min, barber_id, enforcePolicy: true });
}

export async function rescheduleAppointment(appt, { date, start_min, barber_id, enforcePolicy }) {
  const settings = await getSettings();
  if (enforcePolicy && !policyFor(appt, settings).can_reschedule) {
    throw badRequest(`Solo puedes reprogramar hasta ${settings.cancel_window_hours} h antes de la cita`);
  }
  if (!['confirmed', 'paid'].includes(appt.status)) throw badRequest('Esta cita no se puede reprogramar');
  assertBookableDate(date);
  const now = nowLocal();
  if (date === now.date && start_min <= now.min) throw badRequest('Esa hora ya pasó');

  const barberId = barber_id ?? appt.barber_id;
  const end = start_min + (appt.end_min - appt.start_min);
  const old = { ...appt };

  await transaction(async (tx) => {
    await tx.lock('barbers', barberId);
    const barber = await getBarber(barberId, tx);
    if (!barber?.active || barber.branch_id !== appt.branch_id) throw badRequest('Barbero no disponible');
    if (!(await isSlotFree(tx, barberId, date, start_min, end, appt.id))) {
      throw conflict('Ese horario no está disponible', 'SLOT_TAKEN');
    }
    await apptRepo.updateAppointment(appt.id, {
      barber_id: barberId, appt_date: date, start_min, end_min: end, reminder_24h_sent: false, reminder_2h_sent: false,
    }, tx);
  });
  await notify('booking_rescheduled', { appointmentId: appt.id });
  await onSlotFreed(old);
  return getBookingView(await apptRepo.getAppointment(appt.id));
}

/**
 * Marca un pago en línea como cobrado (webhook de Stripe o pasarela simulada). Idempotente.
 * Si el pago llega tarde y el bloqueo ya expiró, reactiva la cita si el turno sigue libre
 * o la reembolsa automáticamente si alguien más lo tomó.
 */
export async function markPaymentSucceeded(paymentId, ref) {
  const result = await transaction(async (tx) => {
    const payment = await paymentRepo.getPayment(paymentId, tx);
    if (!payment) throw notFound('Pago no encontrado');
    if (payment.status === 'succeeded' || payment.status === 'refunded') return { already: true, payment };

    await tx.lock('appointments', payment.appointment_id);
    const appt = await apptRepo.getAppointment(payment.appointment_id, tx);
    await paymentRepo.updatePayment(payment.id, { status: 'succeeded', paid_at: new Date(), provider_ref: ref ?? payment.provider_ref }, tx);

    const expired = appt.status === 'cancelled' && ['hold_expired', 'payment_error'].includes(appt.cancel_reason);
    if (expired) {
      await tx.lock('barbers', appt.barber_id);
      const free = await isSlotFree(tx, appt.barber_id, appt.appt_date, appt.start_min, appt.end_min, appt.id);
      if (!free) return { lateConflict: true, payment, appt };
    }
    const paid = await paymentRepo.sumSucceeded(appt.id, tx);
    const wasPending = appt.status === 'pending' || expired;
    const patch = { amount_paid: paid, hold_expires_at: null };
    if (wasPending || appt.status === 'confirmed') patch.status = paid >= Number(appt.total) ? 'paid' : 'confirmed';
    if (expired) Object.assign(patch, { cancelled_at: null, cancel_reason: null });
    await apptRepo.updateAppointment(appt.id, patch, tx);
    return { wasPending, payment, appt };
  });

  if (result.already) return result;
  const { appt, payment } = result;
  if (result.lateConflict) {
    const p = await paymentRepo.getPayment(payment.id);
    await refundPayments(appt, Number(p.amount));
    await notify('booking_cancelled', { appointmentId: appt.id, extra: { refunded: Number(p.amount) } });
    return { refunded: true };
  }
  await notify(result.wasPending ? 'booking_confirmed' : 'payment_received', {
    appointmentId: appt.id, extra: { amount: Number(payment.amount) },
  });
  return { ok: true };
}

export async function markPaymentFailed(paymentId) {
  const payment = await paymentRepo.getPayment(paymentId);
  if (!payment) throw notFound('Pago no encontrado');
  if (payment.status !== 'pending') return { ignored: true };
  await paymentRepo.updatePayment(payment.id, { status: 'failed' });
  const appt = await apptRepo.getAppointment(payment.appointment_id);
  if (appt.status === 'pending') await releaseHold(appt, 'payment_failed');
  return { ok: true };
}

/** Reintenta el pago de una reserva pendiente (p. ej. el cliente cerró el checkout). */
export async function retryCheckout(code) {
  const appt = await apptRepo.getAppointmentByCode(code);
  if (!appt) throw notFound('Cita no encontrada');
  if (appt.status !== 'pending') throw badRequest('Esta cita no tiene pagos pendientes');
  const payment = (await paymentRepo.paymentsForAppointment(appt.id)).find((p) => p.status === 'pending');
  if (!payment) throw badRequest('No hay pago pendiente');
  const { url, ref } = await paymentProvider().createCheckout({ payment, appointment: appt, description: `Cita ${appt.code}` });
  await paymentRepo.updatePayment(payment.id, { provider_ref: ref });
  return { checkout_url: url };
}
