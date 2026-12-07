import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import * as s from '../validators/schemas.js';
import * as pub from '../controllers/publicController.js';
import * as booking from '../controllers/bookingController.js';

const r = Router();
const writeLimit = rateLimit({ windowMs: 60_000, max: 20 });

r.get('/public/config', pub.config);
r.get('/public/branches', pub.branches);
r.get('/public/services', pub.services);
r.get('/public/barbers', pub.barbers);
r.get('/public/availability', validate({ query: s.availabilityQuery }), pub.availability);
r.post('/public/quote', validate({ body: s.quoteBody }), pub.quotePreview);

r.post('/bookings', writeLimit, validate({ body: s.bookingBody }), booking.create);
r.get('/bookings/:code', validate({ params: s.codeParam }), booking.show);
r.post('/bookings/:code/cancel', writeLimit, validate({ params: s.codeParam, body: s.cancelBody }), booking.cancel);
r.post('/bookings/:code/reschedule', writeLimit, validate({ params: s.codeParam, body: s.rescheduleBody }), booking.reschedule);
r.post('/bookings/:code/checkout', writeLimit, validate({ params: s.codeParam }), booking.checkout);
r.post('/waitlist', writeLimit, validate({ body: s.waitlistBody }), booking.waitlist);

export default r;
