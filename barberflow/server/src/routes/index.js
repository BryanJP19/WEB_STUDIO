import { Router } from 'express';
import publicRoutes from './public.routes.js';
import paymentRoutes from './payments.routes.js';
import authRoutes from './auth.routes.js';
import staffRoutes from './staff.routes.js';
import adminRoutes from './admin.routes.js';
import jobRoutes from './jobs.routes.js';
import { getDriver } from '../db/index.js';

const api = Router();
api.get('/health', (req, res) => res.json({ ok: true, db: getDriver()?.client ?? null, time: new Date().toISOString() }));
api.use(publicRoutes, authRoutes, staffRoutes, adminRoutes, jobRoutes);
export { paymentRoutes };
export default api;
