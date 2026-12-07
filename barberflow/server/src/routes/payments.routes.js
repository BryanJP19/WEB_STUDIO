import express, { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { idParam } from '../validators/schemas.js';
import * as pay from '../controllers/paymentController.js';

const r = Router();

// Cuerpo crudo: Stripe firma los bytes exactos que envía.
r.post('/payments/webhook', express.raw({ type: '*/*' }), pay.webhook);

r.get('/payments/mock/:id', validate({ params: idParam }), pay.mockShow);
r.post('/payments/mock/:id/confirm', validate({ params: idParam }), pay.mockConfirm);
r.post('/payments/mock/:id/fail', validate({ params: idParam }), pay.mockFail);

export default r;
