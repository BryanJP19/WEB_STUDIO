import { db } from '../db/index.js';

export const ACTIVE_STATUSES = ['pending', 'confirmed', 'paid', 'in_chair', 'completed'];

/** Citas que ocupan agenda (todas menos canceladas / no-show) de varios barberos en una fecha. */
export const busyAppointments = (barberIds, date, exec = db) =>
  exec.query(
    `SELECT id, barber_id, start_min, end_min FROM appointments
      WHERE barber_id IN (:ids) AND appt_date = :date AND status IN (:statuses)`,
    { ids: barberIds, date, statuses: ACTIVE_STATUSES },
  );

export const createAppointment = (row, exec = db) => exec.insert('appointments', row);
export const addAppointmentService = (row, exec = db) => exec.insert('appointment_services', row);
export const updateAppointment = (id, patch, exec = db) => exec.update('appointments', id, patch);

export const getAppointment = (id, exec = db) => exec.one('SELECT * FROM appointments WHERE id = :id', { id });
export const getAppointmentByCode = (code) =>
  db.one('SELECT * FROM appointments WHERE UPPER(code) = UPPER(:code)', { code });

export const getDetailsRow = (id) => db.one('SELECT * FROM v_appointment_details WHERE id = :id', { id });

export const servicesForAppointments = (ids) =>
  db.query('SELECT * FROM appointment_services WHERE appointment_id IN (:ids) ORDER BY id', { ids });

export function listAppointments({ from, to, barberId, clientId, statuses } = {}) {
  const where = ['appt_date BETWEEN :from AND :to'];
  const params = { from, to };
  if (barberId) { where.push('barber_id = :barberId'); params.barberId = barberId; }
  if (clientId) { where.push('client_id = :clientId'); params.clientId = clientId; }
  if (statuses?.length) { where.push('status IN (:statuses)'); params.statuses = statuses; }
  return db.query(
    `SELECT * FROM v_appointment_details WHERE ${where.join(' AND ')} ORDER BY appt_date, start_min`,
    params,
  );
}

export const clientHistory = (clientId) =>
  db.query('SELECT * FROM v_appointment_details WHERE client_id = :clientId ORDER BY appt_date DESC, start_min DESC', { clientId });

/** Reservas pendientes de pago cuyo bloqueo temporal expiró. */
export const expiredHolds = (now) =>
  db.query(
    `SELECT * FROM appointments WHERE status = :status AND hold_expires_at IS NOT NULL AND hold_expires_at < :now`,
    { status: 'pending', now },
  );

/** Citas confirmadas/pagadas entre dos fechas que aún tienen recordatorios pendientes. */
export const reminderCandidates = (from, to) =>
  db.query(
    `SELECT * FROM appointments
      WHERE appt_date BETWEEN :from AND :to AND status IN (:statuses)
        AND (reminder_24h_sent = :f OR reminder_2h_sent = :f)`,
    { from, to, statuses: ['confirmed', 'paid'], f: false },
  );
