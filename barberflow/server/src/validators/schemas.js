import { z } from 'zod';

export const id = z.coerce.number().int().positive();
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha con formato YYYY-MM-DD');
export const minute = z.coerce.number().int().min(0).max(1440);
const money = z.coerce.number().min(0).max(1_000_000);
const phone = z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, 'Teléfono no válido');
const optionalEmail = z.union([z.email('Correo no válido'), z.literal('')]).optional().nullable();
const idList = z.union([z.string(), z.array(z.coerce.number())]).transform((v, ctx) => {
  const list = (Array.isArray(v) ? v : v.split(',')).map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (list.length === 0) ctx.addIssue({ code: 'custom', message: 'Elige al menos un servicio' });
  return list;
});
const commission = {
  commission_type: z.enum(['percent', 'fixed']),
  commission_value: money,
};

export const idParam = z.object({ id });
export const codeParam = z.object({ code: z.string().trim().min(4).max(12) });

/* ─────────── Públicos / reservas ─────────── */
export const availabilityQuery = z.object({
  branch_id: id,
  barber_id: z.union([z.literal('any'), id]).optional().transform((v) => (v === 'any' || v === undefined ? null : v)),
  date,
  service_ids: idList,
});

const tip = z
  .object({ type: z.enum(['percent', 'amount']), value: z.coerce.number().min(0) })
  .refine((t) => t.type !== 'percent' || t.value <= 100, 'La propina en % no puede superar 100')
  .nullable()
  .optional();

const clientInput = z.object({
  name: z.string().trim().min(2, 'Escribe tu nombre').max(120),
  phone,
  email: optionalEmail,
});

export const quoteBody = z.object({
  service_ids: idList,
  barber_id: id.nullable().optional(),
  tip,
  promo_code: z.string().trim().max(40).optional().nullable(),
  use_reward: z.boolean().optional().default(false),
  phone: phone.optional().nullable(),
  payment_option: z.enum(['full', 'deposit', 'in_store']).default('in_store'),
});

export const bookingBody = z.object({
  branch_id: id,
  barber_id: id.nullable().optional(),
  service_ids: idList.refine((l) => l.length <= 6, 'Máximo 6 servicios por cita'),
  date,
  start_min: minute,
  client: clientInput,
  tip,
  promo_code: z.string().trim().max(40).optional().nullable(),
  use_reward: z.boolean().optional().default(false),
  payment_option: z.enum(['full', 'deposit', 'in_store']),
  notes: z.string().trim().max(500).optional().nullable(),
  waitlist_id: id.optional().nullable(),
});

export const cancelBody = z.object({ phone });
export const rescheduleBody = z.object({ phone, date, start_min: minute, barber_id: id.optional().nullable() });

export const waitlistBody = z.object({
  branch_id: id,
  barber_id: id.nullable().optional(),
  service_ids: idList,
  date,
  from_min: minute,
  to_min: minute,
  client: clientInput,
});

/* ─────────── Auth ─────────── */
export const loginBody = z.object({ email: z.email('Correo no válido'), password: z.string().min(1) });

/* ─────────── Personal ─────────── */
export const rangeQuery = z
  .object({ from: date, to: date, barber_id: id.optional() })
  .refine((q) => q.from <= q.to, 'El rango de fechas no es válido');

export const statusBody = z.object({
  status: z.enum(['confirmed', 'paid', 'in_chair', 'completed', 'cancelled', 'no_show']),
  refund: z.boolean().optional(),
});

export const inStorePaymentBody = z.object({
  amount: z.coerce.number().positive().max(1_000_000),
  method: z.enum(['cash', 'transfer', 'card_pos']),
  kind: z.enum(['full', 'balance', 'tip']).default('balance'),
});

export const staffRescheduleBody = z.object({ date, start_min: minute, barber_id: id.optional().nullable() });

export const blockBody = z.object({
  barber_id: id.optional(),
  date,
  start_min: minute,
  end_min: minute,
  reason: z.string().trim().max(160).optional().nullable(),
});

export const clientStyleBody = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: optionalEmail,
  tags: z.string().max(200).optional(),
  hair_type: z.string().trim().max(80).optional().nullable(),
  style_notes: z.string().trim().max(1000).optional().nullable(),
  preferences: z.string().trim().max(500).optional().nullable(),
});

/* ─────────── Admin ─────────── */
const schedule = z
  .object({ weekday: z.coerce.number().int().min(0).max(6), start_min: minute, end_min: minute })
  .refine((s) => s.end_min > s.start_min, 'Cada tramo debe terminar después de empezar');

const barberBase = z.object({
  display_name: z.string().trim().min(2).max(120),
  branch_id: id,
  specialty: z.string().trim().max(160).optional().nullable(),
  bio: z.string().trim().max(500).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  ...commission,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  active: z.boolean().optional(),
  email: z.email().optional().or(z.literal('')).transform((v) => v || undefined),
  password: z.string().min(8, 'Mínimo 8 caracteres').optional().or(z.literal('')).transform((v) => v || undefined),
  schedules: z.array(schedule).max(28).optional(),
});
export const barberCreate = barberBase.refine(
  (b) => b.commission_type !== 'percent' || b.commission_value <= 100,
  'La comisión en % no puede superar 100',
);
export const barberUpdate = barberBase.partial();

const serviceBase = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).optional().nullable(),
  duration_min: z.coerce.number().int().min(5).max(480),
  price: money,
  commission_type: z.enum(['percent', 'fixed']).nullable().optional(),
  commission_value: money.nullable().optional(),
  active: z.boolean().optional(),
  sort_order: z.coerce.number().int().optional(),
});
export const serviceCreate = serviceBase;
export const serviceUpdate = serviceBase.partial();

const branchBase = z.object({
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().max(255).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  active: z.boolean().optional(),
});
export const branchCreate = branchBase;
export const branchUpdate = branchBase.partial();

const promoBase = z.object({
  code: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9_-]+$/, 'Solo letras, números, - y _'),
  description: z.string().trim().max(200).optional().nullable(),
  discount_type: z.enum(['percent', 'fixed']),
  discount_value: z.coerce.number().positive(),
  max_uses: z.coerce.number().int().positive().nullable().optional(),
  valid_from: date.nullable().optional(),
  valid_to: date.nullable().optional(),
  active: z.boolean().optional(),
});
export const promoCreate = promoBase.refine((p) => p.discount_type !== 'percent' || p.discount_value <= 100, 'Máximo 100%');
export const promoUpdate = promoBase.partial();

export const clientsQuery = z.object({ q: z.string().trim().max(80).optional(), tag: z.string().trim().max(40).optional() });
export const waitlistQuery = z.object({ status: z.enum(['waiting', 'notified', 'booked', 'expired', 'cancelled']).optional() });
export const waitlistPatch = z.object({ status: z.enum(['waiting', 'notified', 'booked', 'expired', 'cancelled']) });
export const metricsQuery = z.object({ date: date.optional() });

export const settingsBody = z
  .object({
    business_name: z.string().trim().min(2).max(120),
    deposit_required: z.boolean(),
    deposit_type: z.enum(['percent', 'fixed']),
    deposit_value: z.coerce.number().min(0),
    cancel_window_hours: z.coerce.number().int().min(0).max(168),
    allow_pay_in_store: z.boolean(),
    tip_options: z.string().regex(/^\d{1,2}(,\d{1,2}){0,5}$/, 'Ej.: 5,10,15'),
    loyalty_target_visits: z.coerce.number().int().min(0).max(100),
    loyalty_reward_percent: z.coerce.number().min(0).max(100),
    reminder_24h: z.boolean(),
    reminder_2h: z.boolean(),
  })
  .partial();
