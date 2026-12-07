import { db } from '../db/index.js';

export const createPayment = (row, exec = db) => exec.insert('payments', row);
export const getPayment = (id, exec = db) => exec.one('SELECT * FROM payments WHERE id = :id', { id });
export const findPaymentByRef = (ref) => db.one('SELECT * FROM payments WHERE provider_ref = :ref', { ref });
export const updatePayment = (id, patch, exec = db) => exec.update('payments', id, patch);
export const paymentsForAppointment = (appointmentId) =>
  db.query('SELECT * FROM payments WHERE appointment_id = :appointmentId ORDER BY created_at', { appointmentId });

export async function sumSucceeded(appointmentId, exec = db) {
  const row = await exec.one(
    `SELECT COALESCE(SUM(amount - refunded_amount), 0) AS total FROM payments
      WHERE appointment_id = :appointmentId AND status IN (:s)`,
    { appointmentId, s: ['succeeded', 'refunded'] },
  );
  return Number(row.total);
}
