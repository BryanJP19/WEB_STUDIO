import { transaction } from '../db/index.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { overlaps, toHHMM } from '../utils/time.js';
import { hashPassword } from './authService.js';
import * as barberRepo from '../repositories/barberRepo.js';
import * as serviceRepo from '../repositories/serviceRepo.js';
import * as clientRepo from '../repositories/clientRepo.js';
import * as promoRepo from '../repositories/promoRepo.js';
import * as branchRepo from '../repositories/branchRepo.js';
import { createUser, updateUser } from '../repositories/userRepo.js';
import { busyAppointments, clientHistory } from '../repositories/appointmentRepo.js';
import { getSettings, setSetting, SETTING_DEFAULTS } from '../repositories/settingsRepo.js';
import { getBranch } from '../repositories/branchRepo.js';

const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

/* ─────────── Barberos ─────────── */
const BARBER_FIELDS = ['display_name', 'branch_id', 'specialty', 'bio', 'phone', 'commission_type', 'commission_value', 'color', 'active'];

export async function listBarbersWithSchedules(filters) {
  const barbers = await barberRepo.listBarbers(filters);
  if (barbers.length === 0) return [];
  const schedules = await barberRepo.listSchedules(barbers.map((b) => b.id));
  return barbers.map((b) => ({ ...b, schedules: schedules.filter((s) => s.barber_id === b.id) }));
}

export async function getBarberFull(id) {
  const barber = await barberRepo.getBarber(id);
  if (!barber) throw notFound('Barbero no encontrado');
  return { ...barber, schedules: await barberRepo.listSchedules([id]) };
}

async function assertBranch(id) {
  if (id !== undefined && !(await getBranch(id))) throw badRequest('Sucursal no válida');
}

export async function createBarber(input) {
  await assertBranch(input.branch_id);
  const id = await transaction(async (tx) => {
    let userId = null;
    if (input.email && input.password) {
      const user = await createUser({
        name: input.display_name, email: input.email.toLowerCase(), password_hash: await hashPassword(input.password), role: 'barber',
      }, tx);
      userId = user.id;
    }
    const barber = await barberRepo.createBarber({ ...pick(input, BARBER_FIELDS), user_id: userId }, tx);
    if (input.schedules) await barberRepo.replaceSchedules(barber.id, input.schedules, tx);
    return barber.id;
  });
  return getBarberFull(id);
}

export async function updateBarber(id, input) {
  const current = await barberRepo.getBarber(id);
  if (!current) throw notFound('Barbero no encontrado');
  await assertBranch(input.branch_id);
  await transaction(async (tx) => {
    await barberRepo.updateBarber(id, pick(input, BARBER_FIELDS), tx);
    if (input.schedules) await barberRepo.replaceSchedules(id, input.schedules, tx);
    if (current.user_id) {
      const patch = {};
      if (input.email) patch.email = input.email.toLowerCase();
      if (input.password) patch.password_hash = await hashPassword(input.password);
      if (input.display_name) patch.name = input.display_name;
      if (input.active !== undefined) patch.active = input.active;
      if (Object.keys(patch).length) await updateUser(current.user_id, patch, tx);
    } else if (input.email && input.password) {
      const user = await createUser({
        name: input.display_name ?? current.display_name, email: input.email.toLowerCase(),
        password_hash: await hashPassword(input.password), role: 'barber',
      }, tx);
      await barberRepo.updateBarber(id, { user_id: user.id }, tx);
    }
  });
  return getBarberFull(id);
}

/* ─────────── Bloqueos de agenda ─────────── */
export async function listBlocks(barberId, from, to) {
  return barberRepo.listBlocks([barberId], from, to);
}

export async function createBlock(user, input) {
  const barberId = user.role === 'barber' ? user.barberId : input.barber_id;
  if (!barberId) throw badRequest('barber_id es obligatorio');
  if (!(await barberRepo.getBarber(barberId))) throw notFound('Barbero no encontrado');
  if (input.end_min <= input.start_min) throw badRequest('La hora final debe ser posterior a la inicial');

  const clash = (await busyAppointments([barberId], input.date)).filter((a) => overlaps(a.start_min, a.end_min, input.start_min, input.end_min));
  if (clash.length) {
    throw conflict(`Hay ${clash.length} cita(s) en ese intervalo (${clash.map((a) => toHHMM(a.start_min)).join(', ')}). Reprográmalas primero.`, 'BLOCK_CONFLICT');
  }
  return barberRepo.createBlock({
    barber_id: barberId, block_date: input.date, start_min: input.start_min, end_min: input.end_min, reason: input.reason || null,
  });
}

export async function deleteBlock(user, id) {
  const block = await barberRepo.getBlock(id);
  if (!block) throw notFound('Bloqueo no encontrado');
  if (user.role === 'barber' && block.barber_id !== user.barberId) throw forbidden();
  await barberRepo.deleteBlock(id);
}

/* ─────────── Servicios ─────────── */
const SERVICE_FIELDS = ['name', 'category', 'description', 'duration_min', 'price', 'commission_type', 'commission_value', 'active', 'sort_order'];
export const createService = (input) => serviceRepo.createService(pick(input, SERVICE_FIELDS));
export async function updateService(id, input) {
  const s = await serviceRepo.updateService(id, pick(input, SERVICE_FIELDS));
  if (!s) throw notFound('Servicio no encontrado');
  return s;
}

/* ─────────── Sucursales ─────────── */
const BRANCH_FIELDS = ['name', 'address', 'phone', 'active'];
export const createBranch = (input) => branchRepo.createBranch(pick(input, BRANCH_FIELDS));
export async function updateBranch(id, input) {
  const b = await branchRepo.updateBranch(id, pick(input, BRANCH_FIELDS));
  if (!b) throw notFound('Sucursal no encontrada');
  return b;
}

/* ─────────── Clientes ─────────── */
const CLIENT_FIELDS = ['name', 'email', 'tags', 'hair_type', 'style_notes', 'preferences'];
const STYLE_FIELDS = ['hair_type', 'style_notes', 'preferences'];

export async function getClientFull(id) {
  const client = await clientRepo.getClient(id);
  if (!client) throw notFound('Cliente no encontrado');
  return { ...client, history: await clientHistory(id) };
}

/** El admin edita todo; el barbero solo la ficha de estilo. */
export async function updateClient(user, id, input) {
  const fields = user.role === 'admin' ? CLIENT_FIELDS : STYLE_FIELDS;
  const patch = pick(input, fields);
  if (patch.tags !== undefined) {
    patch.tags = [...new Set(String(patch.tags).split(',').map((t) => t.trim()).filter(Boolean))].join(',');
  }
  const c = await clientRepo.updateClient(id, patch);
  if (!c) throw notFound('Cliente no encontrado');
  return c;
}

/* ─────────── Promociones ─────────── */
const PROMO_FIELDS = ['code', 'description', 'discount_type', 'discount_value', 'max_uses', 'valid_from', 'valid_to', 'active'];
export const createPromo = (input) => promoRepo.createPromo({ ...pick(input, PROMO_FIELDS), code: input.code.toUpperCase() });
export async function updatePromo(id, input) {
  const patch = pick(input, PROMO_FIELDS);
  if (patch.code) patch.code = patch.code.toUpperCase();
  const p = await promoRepo.updatePromo(id, patch);
  if (!p) throw notFound('Código no encontrado');
  return p;
}

/* ─────────── Ajustes ─────────── */
export async function updateSettings(input) {
  for (const [key, value] of Object.entries(input)) {
    if (!(key in SETTING_DEFAULTS)) throw badRequest(`Ajuste desconocido: ${key}`);
    await setSetting(key, value);
  }
  return getSettings();
}
