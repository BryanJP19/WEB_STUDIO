import { db } from '../db/index.js';

const BASE = `SELECT b.*, u.email, br.name AS branch_name
                FROM barbers b
                LEFT JOIN users u ON u.id = b.user_id
                JOIN branches br ON br.id = b.branch_id`;

export function listBarbers({ branchId, activeOnly = false } = {}) {
  const where = [];
  const params = {};
  if (branchId) { where.push('b.branch_id = :branchId'); params.branchId = branchId; }
  if (activeOnly) { where.push('b.active = :t'); params.t = true; }
  return db.query(`${BASE} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY b.display_name`, params);
}
export const getBarber = (id, exec = db) => exec.one(`${BASE} WHERE b.id = :id`, { id });
export const createBarber = (row, exec = db) => exec.insert('barbers', row);
export const updateBarber = (id, patch, exec = db) => exec.update('barbers', id, patch);

export const listSchedules = (barberIds) =>
  db.query('SELECT * FROM barber_schedules WHERE barber_id IN (:ids) ORDER BY weekday, start_min', { ids: barberIds });

export async function replaceSchedules(barberId, schedules, exec = db) {
  await exec.query('DELETE FROM barber_schedules WHERE barber_id = :barberId', { barberId });
  for (const s of schedules) {
    await exec.insert('barber_schedules', { barber_id: barberId, weekday: s.weekday, start_min: s.start_min, end_min: s.end_min });
  }
}

export const listBlocks = (barberIds, from, to, exec = db) =>
  exec.query(
    `SELECT * FROM barber_blocks WHERE barber_id IN (:ids) AND block_date BETWEEN :from AND :to
      ORDER BY block_date, start_min`,
    { ids: barberIds, from, to },
  );
export const getBlock = (id) => db.one('SELECT * FROM barber_blocks WHERE id = :id', { id });
export const createBlock = (row) => db.insert('barber_blocks', row);
export const deleteBlock = (id) => db.remove('barber_blocks', id);
