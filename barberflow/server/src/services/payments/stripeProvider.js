import { env } from '../../config/env.js';

let client = null;
async function stripe() {
  if (!client) {
    if (!env.STRIPE_SECRET_KEY) throw new Error('STRIPE_SECRET_KEY no configurada');
    const { default: Stripe } = await import('stripe');
    client = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return client;
}

/** Stripe Checkout: página de pago alojada por Stripe + webhook para confirmar. */
export const stripeProvider = {
  name: 'stripe',
  async createCheckout({ payment, appointment, description }) {
    const s = await stripe();
    const session = await s.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        quantity: 1,
        price_data: {
          currency: env.CURRENCY.toLowerCase(),
          unit_amount: Math.round(Number(payment.amount) * 100),
          product_data: { name: description },
        },
      }],
      metadata: { payment_id: String(payment.id), appointment_code: appointment.code },
      payment_intent_data: { metadata: { payment_id: String(payment.id) } },
      success_url: `${env.APP_URL}/cita/${appointment.code}?pago=ok`,
      cancel_url: `${env.APP_URL}/cita/${appointment.code}?pago=cancelado`,
      // Stripe exige al menos 30 minutos de vigencia.
      expires_at: Math.floor(Date.now() / 1000) + Math.max(env.HOLD_MINUTES, 30) * 60,
    });
    return { url: session.url, ref: session.id };
  },
  async refund(payment, amount) {
    const s = await stripe();
    const intent = payment.provider_ref?.startsWith('pi_') ? payment.provider_ref : null;
    if (!intent) throw new Error('El pago no tiene payment_intent para reembolsar');
    const refund = await s.refunds.create({ payment_intent: intent, amount: Math.round(Number(amount) * 100) });
    return { ok: true, ref: refund.id };
  },
  /** Verifica la firma y traduce el evento a { type, paymentId, ref }. */
  async parseWebhook(rawBody, signature) {
    const s = await stripe();
    const event = s.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
    const obj = event.data.object;
    const paymentId = Number(obj.metadata?.payment_id);
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        if (obj.payment_status !== 'paid') return { type: 'ignored' };
        return { type: 'succeeded', paymentId, ref: obj.payment_intent };
      case 'checkout.session.expired':
      case 'checkout.session.async_payment_failed':
        return { type: 'failed', paymentId };
      default:
        return { type: 'ignored' };
    }
  },
};
