import { db } from '../db/index.js';

export async function revenueBetween(from, to) {
  const row = await db.one(
    `SELECT COALESCE(SUM(p.amount - p.refunded_amount), 0) AS total FROM payments p
       JOIN appointments a ON a.id = p.appointment_id
      WHERE p.status IN (:s) AND a.appt_date BETWEEN :from AND :to`,
    { s: ['succeeded', 'refunded'], from, to },
  );
  return Number(row.total);
}

export async function statusCounts(from, to) {
  const rows = await db.query(
    `SELECT status, COUNT(*) AS n FROM appointments WHERE appt_date BETWEEN :from AND :to GROUP BY status`,
    { from, to },
  );
  return Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));
}

export const barberPerformance = (from, to) =>
  db.query(
    `SELECT b.id AS barber_id, b.display_name, b.color,
            COALESCE(SUM(e.appointments), 0) AS completed,
            COALESCE(SUM(e.revenue), 0) AS revenue,
            COALESCE(SUM(e.tips), 0) AS tips,
            COALESCE(SUM(e.commission), 0) AS commission
       FROM barbers b
       LEFT JOIN v_barber_daily_earnings e ON e.barber_id = b.id AND e.appt_date BETWEEN :from AND :to
      WHERE b.active = :t
      GROUP BY b.id, b.display_name, b.color
      ORDER BY revenue DESC`,
    { from, to, t: true },
  );

export const dailyRevenue = (from, to) =>
  db.query(
    `SELECT a.appt_date, COALESCE(SUM(p.amount - p.refunded_amount), 0) AS revenue FROM payments p
       JOIN appointments a ON a.id = p.appointment_id
      WHERE p.status IN (:s) AND a.appt_date BETWEEN :from AND :to
      GROUP BY a.appt_date ORDER BY a.appt_date`,
    { s: ['succeeded', 'refunded'], from, to },
  );

/** Detalle de comisiones por línea de servicio para un barbero (citas completadas). */
export const commissionLines = (barberId, from, to) =>
  db.query(
    `SELECT a.id AS appointment_id, a.code, a.appt_date, a.start_min, a.tip, c.name AS client_name,
            s.name AS service_name, s.price, s.commission_amount
       FROM appointments a
       JOIN appointment_services s ON s.appointment_id = a.id
       JOIN clients c ON c.id = a.client_id
      WHERE a.barber_id = :barberId AND a.status = :s AND a.appt_date BETWEEN :from AND :to
      ORDER BY a.appt_date DESC, a.start_min DESC`,
    { barberId, s: 'completed', from, to },
  );
