import { env } from '../config/env.js';
import { getSettings } from '../repositories/settingsRepo.js';
import { listBranches } from '../repositories/branchRepo.js';
import { listServices } from '../repositories/serviceRepo.js';
import { listBarbers } from '../repositories/barberRepo.js';
import { findClientByPhone } from '../repositories/clientRepo.js';
import { findPromoByCode } from '../repositories/promoRepo.js';
import { getBarber } from '../repositories/barberRepo.js';
import { getAvailability, loadServices } from '../services/availabilityService.js';
import { quote } from '../services/pricingService.js';
import { normalizePhone } from '../utils/phone.js';
import { badRequest } from '../utils/errors.js';

export async function config(req, res) {
  const s = await getSettings();
  res.json({
    business_name: s.business_name,
    currency: env.CURRENCY,
    timezone: env.BUSINESS_TZ,
    deposit_required: s.deposit_required === 'true',
    deposit_type: s.deposit_type,
    deposit_value: Number(s.deposit_value),
    allow_pay_in_store: s.allow_pay_in_store === 'true',
    cancel_window_hours: Number(s.cancel_window_hours),
    tip_options: s.tip_options.split(',').map(Number),
    loyalty_target_visits: Number(s.loyalty_target_visits),
    loyalty_reward_percent: Number(s.loyalty_reward_percent),
    payment_provider: env.PAYMENT_PROVIDER,
    hold_minutes: env.HOLD_MINUTES,
  });
}

export const branches = async (req, res) => res.json(await listBranches({ activeOnly: true }));
export const services = async (req, res) => res.json(await listServices({ activeOnly: true }));

export async function barbers(req, res) {
  const branchId = req.query.branch_id ? Number(req.query.branch_id) : undefined;
  const list = await listBarbers({ branchId, activeOnly: true });
  res.json(list.map((b) => ({
    id: b.id, branch_id: b.branch_id, display_name: b.display_name, specialty: b.specialty, bio: b.bio, color: b.color,
  })));
}

export async function availability(req, res) {
  const q = req.validQuery;
  res.json(await getAvailability({ branchId: q.branch_id, barberId: q.barber_id, date: q.date, serviceIds: q.service_ids }));
}

/** Presupuesto con la lógica real del servidor (descuentos, propina, depósito, recompensas). */
export async function quotePreview(req, res) {
  const b = req.body;
  const settings = await getSettings();
  const svc = await loadServices(b.service_ids);
  const client = b.phone ? await findClientByPhone(normalizePhone(b.phone)) : null;
  const barber = b.barber_id ? await getBarber(b.barber_id) : null;
  let promo = null;
  if (b.promo_code) {
    promo = await findPromoByCode(b.promo_code);
    if (!promo) throw badRequest('Código promocional no válido');
  }
  const q = quote({
    services: svc, barber, tip: b.tip, promo, useReward: b.use_reward && Boolean(client?.rewards_available),
    client, settings, paymentOption: b.payment_option,
  });
  const { lines, ...rest } = q;
  res.json({
    ...rest,
    lines: lines.map(({ commission_amount, ...l }) => l), // eslint-disable-line no-unused-vars
    promo: promo && { code: promo.code, description: promo.description },
    rewards_available: client?.rewards_available ?? 0,
    visits_count: client?.visits_count ?? 0,
  });
}
