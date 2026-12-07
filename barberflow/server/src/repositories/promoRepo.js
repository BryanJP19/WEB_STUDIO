import { db } from '../db/index.js';

export const findPromoByCode = (code, exec = db) =>
  exec.one('SELECT * FROM promo_codes WHERE UPPER(code) = UPPER(:code)', { code });
export const listPromos = () => db.query('SELECT * FROM promo_codes ORDER BY created_at DESC');
export const getPromo = (id) => db.one('SELECT * FROM promo_codes WHERE id = :id', { id });
export const createPromo = (row) => db.insert('promo_codes', row);
export const updatePromo = (id, patch) => db.update('promo_codes', id, patch);
export const incrementPromoUse = (id, exec = db) =>
  exec.query('UPDATE promo_codes SET used_count = used_count + 1 WHERE id = :id', { id });
