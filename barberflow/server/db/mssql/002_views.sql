-- BarberFlow · Vistas (SQL Server). Cada vista va en su propio lote (GO).

CREATE OR ALTER VIEW v_appointment_details AS
SELECT a.id, a.code, a.appt_date, a.start_min, a.end_min, a.status, a.payment_option,
       a.subtotal, a.discount, a.tip, a.total, a.deposit_amount, a.amount_paid,
       a.branch_id, br.name AS branch_name,
       a.barber_id, b.display_name AS barber_name,
       a.client_id, c.name AS client_name, c.phone AS client_phone, c.tags AS client_tags,
       a.created_at
FROM appointments a
JOIN branches br ON br.id = a.branch_id
JOIN barbers  b  ON b.id  = a.barber_id
JOIN clients  c  ON c.id  = a.client_id;
GO

CREATE OR ALTER VIEW v_barber_daily_earnings AS
SELECT a.barber_id, a.appt_date,
       COUNT(*)                       AS appointments,
       SUM(a.total)                   AS revenue,
       SUM(a.tip)                     AS tips,
       SUM(COALESCE(s.commission, 0)) AS commission
FROM appointments a
LEFT JOIN (
  SELECT appointment_id, SUM(commission_amount) AS commission
  FROM appointment_services GROUP BY appointment_id
) s ON s.appointment_id = a.id
WHERE a.status = 'completed'
GROUP BY a.barber_id, a.appt_date;
GO
