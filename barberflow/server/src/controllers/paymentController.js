import { env } from '../config/env.js';
import { badRequest, notFound } from '../utils/errors.js';
import { paymentProvider } from '../services/payments/index.js';
import { markPaymentSucceeded, markPaymentFailed } from '../services/bookingService.js';
import { getPayment } from '../repositories/paymentRepo.js';
import { getAppointment } from '../repositories/appointmentRepo.js';

/** Webhook de la pasarela (Stripe). Requiere el cuerpo crudo para verificar la firma. */
export async function webhook(req, res) {
  let event;
  try {
    event = await paymentProvider().parseWebhook(req.body, req.headers['stripe-signature']);
  } catch (err) {
    throw badRequest(`Webhook inválido: ${err.message}`);
  }
  if (event.type === 'succeeded') await markPaymentSucceeded(event.paymentId, event.ref);
  if (event.type === 'failed') await markPaymentFailed(event.paymentId);
  res.json({ received: true });
}

/* ── Pasarela simulada (solo con PAYMENT_PROVIDER=mock) ── */
async function loadMockPayment(id) {
  if (env.PAYMENT_PROVIDER !== 'mock') throw notFound();
  const payment = await getPayment(id);
  if (!payment || payment.provider !== 'mock') throw notFound('Pago no encontrado');
  return payment;
}

export async function mockShow(req, res) {
  const payment = await loadMockPayment(req.validParams.id);
  const appt = await getAppointment(payment.appointment_id);
  res.json({ id: payment.id, amount: payment.amount, kind: payment.kind, status: payment.status, code: appt.code, currency: env.CURRENCY });
}
export async function mockConfirm(req, res) {
  const payment = await loadMockPayment(req.validParams.id);
  await markPaymentSucceeded(payment.id, payment.provider_ref);
  const appt = await getAppointment(payment.appointment_id);
  res.json({ ok: true, code: appt.code });
}
export async function mockFail(req, res) {
  const payment = await loadMockPayment(req.validParams.id);
  await markPaymentFailed(payment.id);
  const appt = await getAppointment(payment.appointment_id);
  res.json({ ok: true, code: appt.code });
}
