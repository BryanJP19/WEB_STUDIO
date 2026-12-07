import { badRequest } from '../utils/errors.js';
import { round2, commissionFor } from '../utils/money.js';
import { nowLocal } from '../utils/time.js';

/** Valida un cupón y devuelve el descuento sobre el subtotal. */
export function promoDiscount(promo, subtotal) {
  if (!promo || !promo.active) throw badRequest('Código promocional no válido');
  const today = nowLocal().date;
  if (promo.valid_from && today < promo.valid_from) throw badRequest('El código aún no está vigente');
  if (promo.valid_to && today > promo.valid_to) throw badRequest('El código expiró');
  if (promo.max_uses != null && promo.used_count >= promo.max_uses) throw badRequest('El código alcanzó su límite de usos');
  const raw = promo.discount_type === 'percent' ? (subtotal * Number(promo.discount_value)) / 100 : Number(promo.discount_value);
  return round2(Math.min(raw, subtotal));
}

/**
 * Calcula el resumen económico de una reserva.
 * total = subtotal − descuentos + propina. La propina se calcula sobre el importe con descuento.
 */
export function quote({ services, barber, tip, promo, useReward, client, settings, paymentOption }) {
  const subtotal = round2(services.reduce((s, x) => s + Number(x.price), 0));

  let discount = 0;
  if (promo) discount += promoDiscount(promo, subtotal);
  const rewardApplied = Boolean(useReward && client && client.rewards_available > 0);
  if (useReward && !rewardApplied) throw badRequest('No tienes recompensas de fidelidad disponibles');
  if (rewardApplied) discount += round2((subtotal * Number(settings.loyalty_reward_percent)) / 100);
  discount = round2(Math.min(discount, subtotal));

  const base = round2(subtotal - discount);
  let tipAmount = 0;
  if (tip?.type === 'percent') tipAmount = round2((base * tip.value) / 100);
  else if (tip?.type === 'amount') tipAmount = round2(tip.value);
  const total = round2(base + tipAmount);

  let dueNow = 0;
  if (paymentOption === 'full') dueNow = total;
  if (paymentOption === 'deposit') {
    dueNow = settings.deposit_type === 'fixed'
      ? Math.min(Number(settings.deposit_value), total)
      : round2((total * Number(settings.deposit_value)) / 100);
  }

  const lines = services.map((s) => {
    const type = s.commission_type ?? barber?.commission_type ?? 'percent';
    const value = s.commission_value ?? barber?.commission_value ?? 0;
    return {
      service_id: s.id,
      name: s.name,
      price: Number(s.price),
      duration_min: s.duration_min,
      commission_amount: barber ? commissionFor(s.price, type, value) : 0,
    };
  });

  return {
    subtotal,
    discount,
    tip: tipAmount,
    total,
    due_now: round2(dueNow),
    deposit_amount: paymentOption === 'deposit' ? round2(dueNow) : 0,
    reward_applied: rewardApplied,
    duration: services.reduce((s, x) => s + x.duration_min, 0),
    lines,
  };
}
