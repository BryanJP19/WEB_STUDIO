import { db } from '../db/index.js';

export const findClientByPhone = (phone, exec = db) => exec.one('SELECT * FROM clients WHERE phone = :phone', { phone });
export const getClient = (id, exec = db) => exec.one('SELECT * FROM clients WHERE id = :id', { id });
export const createClient = (row, exec = db) => exec.insert('clients', row);
export const updateClient = (id, patch, exec = db) => exec.update('clients', id, patch);

export function searchClients({ q, tag } = {}) {
  const where = [];
  const params = {};
  if (q) {
    where.push('(LOWER(c.name) LIKE :q OR c.phone LIKE :q OR LOWER(c.email) LIKE :q)');
    params.q = `%${q.toLowerCase()}%`;
  }
  if (tag) { where.push('LOWER(c.tags) LIKE :tag'); params.tag = `%${tag.toLowerCase()}%`; }
  return db.query(
    `SELECT c.*,
            (SELECT MAX(a.appt_date) FROM appointments a WHERE a.client_id = c.id AND a.status = 'completed') AS last_visit,
            (SELECT COALESCE(SUM(a.total), 0) FROM appointments a WHERE a.client_id = c.id AND a.status = 'completed') AS lifetime_value
       FROM clients c ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY c.name`,
    params,
  );
}
