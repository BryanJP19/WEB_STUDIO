import { db } from '../db/index.js';

export const listBranches = ({ activeOnly = false } = {}) =>
  activeOnly
    ? db.query('SELECT * FROM branches WHERE active = :t ORDER BY name', { t: true })
    : db.query('SELECT * FROM branches ORDER BY name');
export const getBranch = (id) => db.one('SELECT * FROM branches WHERE id = :id', { id });
export const createBranch = (row) => db.insert('branches', row);
export const updateBranch = (id, patch) => db.update('branches', id, patch);
