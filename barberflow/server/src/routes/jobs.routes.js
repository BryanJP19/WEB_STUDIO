import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { unauthorized } from '../utils/errors.js';
import { runJobs } from '../services/jobService.js';

const r = Router();

/**
 * Disparador para un cron externo (Vercel Schedules, GitHub Actions, cron del sistema…):
 *   curl -X POST -H "x-cron-secret: $CRON_SECRET" https://api.tu-dominio.com/api/jobs/run
 * También lo puede ejecutar un admin autenticado.
 */
r.post('/jobs/run', async (req, res) => {
  const secretOk = env.CRON_SECRET && req.headers['x-cron-secret'] === env.CRON_SECRET;
  let adminOk = false;
  const auth = req.headers.authorization || '';
  if (!secretOk && auth.startsWith('Bearer ')) {
    try { adminOk = jwt.verify(auth.slice(7), env.JWT_SECRET).role === 'admin'; } catch { adminOk = false; }
  }
  if (!secretOk && !adminOk) throw unauthorized('Cron secret o sesión de admin requerida');
  res.json(await runJobs());
});

export default r;
