import { db } from '../db/index.js';

const BASE = `SELECT w.*, c.name AS client_name, c.phone AS client_phone, b.display_name AS barber_name
                FROM waitlist w JOIN clients c ON c.id = w.client_id LEFT JOIN barbers b ON b.id = w.barber_id`;

export const createWaitlist = (row) => db.insert('waitlist', row);
export const updateWaitlist = (id, patch) => db.update('waitlist', id, patch);
export const getWaitlist = (id) => db.one(`${BASE} WHERE w.id = :id`, { id });

export function listWaitlist({ status, from } = {}) {
  const where = [];
  const params = {};
  if (status) { where.push('w.status = :status'); params.status = status; }
  if (from) { where.push('w.desired_date >= :from'); params.from = from; }
  return db.query(`${BASE} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY w.desired_date, w.created_at`, params);
}

/** Entradas en espera para una fecha/sucursal, en orden de llegada. */
export const waitingFor = (date, branchId) =>
  db.query(`${BASE} WHERE w.desired_date = :date AND w.branch_id = :branchId AND w.status = :s ORDER BY w.created_at`, {
    date, branchId, s: 'waiting',
  });
