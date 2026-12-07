import { env } from '../config/env.js';
/**
 * Limitador en memoria (por IP y ruta). Suficiente para un solo servidor;
 * con varias instancias usa uno compartido (Redis) o el WAF del hosting.
 */
export function rateLimit({ windowMs = 60_000, max = 30 } = {}) {
  if (env.isTest) return (req, res, next) => next();
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  }, windowMs).unref();

  return (req, res, next) => {
    const key = `${req.ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.reset < now) hits.set(key, { count: 1, reset: now + windowMs });
    else if (++entry.count > max) {
      res.setHeader('Retry-After', Math.ceil((entry.reset - now) / 1000));
      return res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Demasiadas solicitudes, intenta en un momento' } });
    }
    next();
  };
}
