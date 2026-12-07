import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth } from '../middlewares/auth.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { loginBody } from '../validators/schemas.js';
import * as auth from '../controllers/authController.js';

const r = Router();
r.post('/auth/login', rateLimit({ windowMs: 15 * 60_000, max: 10 }), validate({ body: loginBody }), auth.login);
r.get('/auth/me', requireAuth, auth.me);
export default r;
