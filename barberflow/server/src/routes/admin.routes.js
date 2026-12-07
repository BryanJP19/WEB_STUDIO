import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import * as s from '../validators/schemas.js';
import * as a from '../controllers/adminController.js';

const r = Router();
r.use('/admin', requireAuth, requireRole('admin'));
const byId = { params: s.idParam };

r.get('/admin/metrics', validate({ query: s.metricsQuery }), a.metrics);

r.get('/admin/barbers', a.barbers);
r.post('/admin/barbers', validate({ body: s.barberCreate }), a.createBarber);
r.get('/admin/barbers/:id', validate(byId), a.barber);
r.put('/admin/barbers/:id', validate({ ...byId, body: s.barberUpdate }), a.updateBarberCtl);
r.delete('/admin/barbers/:id', validate(byId), a.deactivateBarber);

r.get('/admin/services', a.services);
r.post('/admin/services', validate({ body: s.serviceCreate }), a.createService);
r.put('/admin/services/:id', validate({ ...byId, body: s.serviceUpdate }), a.updateServiceCtl);
r.delete('/admin/services/:id', validate(byId), a.deactivateService);

r.get('/admin/branches', a.branches);
r.post('/admin/branches', validate({ body: s.branchCreate }), a.createBranch);
r.put('/admin/branches/:id', validate({ ...byId, body: s.branchUpdate }), a.updateBranch);

r.get('/admin/clients', validate({ query: s.clientsQuery }), a.clients);
r.get('/admin/clients/:id', validate(byId), a.client);
r.put('/admin/clients/:id', validate({ ...byId, body: s.clientStyleBody }), a.updateClient);

r.get('/admin/promos', a.promos);
r.post('/admin/promos', validate({ body: s.promoCreate }), a.createPromo);
r.put('/admin/promos/:id', validate({ ...byId, body: s.promoUpdate }), a.updatePromo);

r.get('/admin/waitlist', validate({ query: s.waitlistQuery }), a.waitlist);
r.post('/admin/waitlist/:id/notify', validate(byId), a.notifyWaitlist);
r.patch('/admin/waitlist/:id', validate({ ...byId, body: s.waitlistPatch }), a.patchWaitlist);

r.get('/admin/settings', a.settings);
r.put('/admin/settings', validate({ body: s.settingsBody }), a.updateSettings);
r.get('/admin/notifications', a.notifications);

export default r;
