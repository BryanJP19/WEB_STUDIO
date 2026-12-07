import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';

/**
 * Pasarela simulada para desarrollo: redirige a /pago/simulado/:id en el frontend,
 * donde se puede aprobar o rechazar el pago sin tarjeta real.
 */
export const mockProvider = {
  name: 'mock',
  async createCheckout({ payment }) {
    return { url: `${env.APP_URL}/pago/simulado/${payment.id}`, ref: `mock_${randomUUID()}` };
  },
  async refund(payment, amount) {
    return { ok: true, ref: `mock_refund_${payment.id}_${amount}` };
  },
  // En modo mock los eventos llegan por POST /api/payments/mock/:id/{confirm|fail}.
  parseWebhook() {
    throw new Error('El proveedor mock no recibe webhooks');
  },
};
