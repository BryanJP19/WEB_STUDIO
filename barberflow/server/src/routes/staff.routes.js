import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import * as s from '../validators/schemas.js';
import * as staff from '../controllers/staffController.js';

// Rutas del personal (barbero y admin). Los barberos quedan limitados a sus propios datos.
const r = Router();
r.use('/staff', requireAuth, requireRole('barber', 'admin'));

r.get('/staff/profile', staff.profile);
r.get('/staff/agenda', validate({ query: s.rangeQuery }), staff.agenda);
r.get('/staff/appointments/:id', validate({ params: s.idParam }), staff.appointment);
r.patch('/staff/appointments/:id/status', validate({ params: s.idParam, body: s.statusBody }), staff.status);
r.post('/staff/appointments/:id/payments', validate({ params: s.idParam, body: s.inStorePaymentBody }), staff.payment);
r.post('/staff/appointments/:id/reschedule', validate({ params: s.idParam, body: s.staffRescheduleBody }), staff.reschedule);

r.get('/staff/blocks', validate({ query: s.rangeQuery }), staff.blocks);
r.post('/staff/blocks', validate({ body: s.blockBody }), staff.createBlock);
r.delete('/staff/blocks/:id', validate({ params: s.idParam }), staff.deleteBlock);

r.get('/staff/earnings', validate({ query: s.rangeQuery }), staff.earnings);

r.get('/staff/clients/:id', validate({ params: s.idParam }), staff.client);
r.patch('/staff/clients/:id', validate({ params: s.idParam, body: s.clientStyleBody }), staff.updateClient);

export default r;
