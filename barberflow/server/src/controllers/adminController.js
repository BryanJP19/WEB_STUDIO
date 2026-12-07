import * as catalog from '../services/catalogService.js';
import { dashboard } from '../services/metricsService.js';
import { notifyEntry } from '../services/waitlistService.js';
import { listBranches } from '../repositories/branchRepo.js';
import { listServices } from '../repositories/serviceRepo.js';
import { searchClients } from '../repositories/clientRepo.js';
import { listPromos } from '../repositories/promoRepo.js';
import { listWaitlist, updateWaitlist } from '../repositories/waitlistRepo.js';
import { getSettings } from '../repositories/settingsRepo.js';
import { listNotifications } from '../repositories/notificationRepo.js';
import { updateBarber } from '../repositories/barberRepo.js';
import { updateService } from '../repositories/serviceRepo.js';
import { notFound } from '../utils/errors.js';

const pid = (req) => req.validParams.id;

export const metrics = async (req, res) => res.json(await dashboard(req.validQuery.date));

export const barbers = async (req, res) => res.json(await catalog.listBarbersWithSchedules());
export const barber = async (req, res) => res.json(await catalog.getBarberFull(pid(req)));
export const createBarber = async (req, res) => res.status(201).json(await catalog.createBarber(req.body));
export const updateBarberCtl = async (req, res) => res.json(await catalog.updateBarber(pid(req), req.body));
export async function deactivateBarber(req, res) {
  if (!(await updateBarber(pid(req), { active: false }))) throw notFound('Barbero no encontrado');
  res.status(204).end();
}

export const services = async (req, res) => res.json(await listServices());
export const createService = async (req, res) => res.status(201).json(await catalog.createService(req.body));
export const updateServiceCtl = async (req, res) => res.json(await catalog.updateService(pid(req), req.body));
export async function deactivateService(req, res) {
  if (!(await updateService(pid(req), { active: false }))) throw notFound('Servicio no encontrado');
  res.status(204).end();
}

export const branches = async (req, res) => res.json(await listBranches());
export const createBranch = async (req, res) => res.status(201).json(await catalog.createBranch(req.body));
export const updateBranch = async (req, res) => res.json(await catalog.updateBranch(pid(req), req.body));

export const clients = async (req, res) => res.json(await searchClients(req.validQuery));
export const client = async (req, res) => res.json(await catalog.getClientFull(pid(req)));
export const updateClient = async (req, res) => res.json(await catalog.updateClient(req.user, pid(req), req.body));

export const promos = async (req, res) => res.json(await listPromos());
export const createPromo = async (req, res) => res.status(201).json(await catalog.createPromo(req.body));
export const updatePromo = async (req, res) => res.json(await catalog.updatePromo(pid(req), req.body));

export const waitlist = async (req, res) => res.json(await listWaitlist(req.validQuery));
export const notifyWaitlist = async (req, res) => res.json(await notifyEntry(pid(req)));
export async function patchWaitlist(req, res) {
  const row = await updateWaitlist(pid(req), { status: req.body.status });
  if (!row) throw notFound('Entrada no encontrada');
  res.json(row);
}

export const settings = async (req, res) => res.json(await getSettings());
export const updateSettings = async (req, res) => res.json(await catalog.updateSettings(req.body));
export const notifications = async (req, res) => res.json(await listNotifications());
