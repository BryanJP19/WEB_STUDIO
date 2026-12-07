import { db } from '../db/index.js';
import { forbidden, badRequest } from '../utils/errors.js';
import * as appts from '../services/appointmentService.js';
import * as catalog from '../services/catalogService.js';
import { barberEarnings } from '../services/metricsService.js';

/** El barbero siempre ve lo suyo; el admin puede elegir barber_id (o todos en la agenda). */
const scopeBarber = (req, required = false) => {
  if (req.user.role === 'barber') return req.user.barberId;
  const id = req.validQuery?.barber_id;
  if (required && !id) throw badRequest('barber_id es obligatorio');
  return id;
};

export async function agenda(req, res) {
  const { from, to } = req.validQuery;
  res.json(await appts.listAgenda({ from, to, barberId: scopeBarber(req) }));
}
export const appointment = async (req, res) => res.json(await appts.getAppointmentForStaff(req.user, req.validParams.id));
export const status = async (req, res) =>
  res.json(await appts.changeStatus(req.user, req.validParams.id, req.body.status, { refund: req.body.refund }));
export const payment = async (req, res) =>
  res.status(201).json(await appts.registerInStorePayment(req.user, req.validParams.id, req.body));
export const reschedule = async (req, res) =>
  res.json(await appts.rescheduleByStaff(req.user, req.validParams.id, req.body));

export async function blocks(req, res) {
  const { from, to } = req.validQuery;
  res.json(await catalog.listBlocks(scopeBarber(req, true), from, to));
}
export const createBlock = async (req, res) => res.status(201).json(await catalog.createBlock(req.user, req.body));
export async function deleteBlock(req, res) {
  await catalog.deleteBlock(req.user, req.validParams.id);
  res.status(204).end();
}

export async function earnings(req, res) {
  const { from, to } = req.validQuery;
  res.json(await barberEarnings(scopeBarber(req, true), from, to));
}

export async function profile(req, res) {
  if (!req.user.barberId) throw forbidden('Tu usuario no tiene perfil de barbero');
  res.json(await catalog.getBarberFull(req.user.barberId));
}

/** Un barbero solo accede a fichas de clientes que ha atendido o tiene agendados. */
async function assertClientAccess(user, clientId) {
  if (user.role === 'admin') return;
  const row = await db.one('SELECT COUNT(*) AS n FROM appointments WHERE client_id = :c AND barber_id = :b', {
    c: clientId, b: user.barberId,
  });
  if (!Number(row.n)) throw forbidden('No tienes citas con este cliente');
}

export async function client(req, res) {
  await assertClientAccess(req.user, req.validParams.id);
  res.json(await catalog.getClientFull(req.validParams.id));
}
export async function updateClient(req, res) {
  await assertClientAccess(req.user, req.validParams.id);
  res.json(await catalog.updateClient(req.user, req.validParams.id, req.body));
}
