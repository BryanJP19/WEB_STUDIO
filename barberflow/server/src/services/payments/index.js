import { env } from '../../config/env.js';
import { mockProvider } from './mockProvider.js';
import { stripeProvider } from './stripeProvider.js';

const providers = { mock: mockProvider, stripe: stripeProvider };

export function paymentProvider() {
  const p = providers[env.PAYMENT_PROVIDER];
  if (!p) throw new Error(`PAYMENT_PROVIDER no soportado: ${env.PAYMENT_PROVIDER}`);
  return p;
}

/** Proveedor que procesó un pago concreto (para reembolsos). */
export const providerFor = (payment) => providers[payment.provider] ?? null;
