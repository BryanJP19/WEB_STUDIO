import { db } from '../db/index.js';

export const listServices = ({ activeOnly = false } = {}) =>
  activeOnly
    ? db.query('SELECT * FROM services WHERE active = :t ORDER BY sort_order, name', { t: true })
    : db.query('SELECT * FROM services ORDER BY sort_order, name');
export const getServicesByIds = (ids, exec = db) => exec.query('SELECT * FROM services WHERE id IN (:ids)', { ids });
export const getService = (id) => db.one('SELECT * FROM services WHERE id = :id', { id });
export const createService = (row) => db.insert('services', row);
export const updateService = (id, patch) => db.update('services', id, patch);
