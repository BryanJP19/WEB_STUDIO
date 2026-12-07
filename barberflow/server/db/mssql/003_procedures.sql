-- BarberFlow · Procedimientos almacenados (SQL Server)
-- La API usa consultas parametrizadas equivalentes; estos procedimientos quedan
-- disponibles para reportes, integraciones (Power BI, SSRS) o jobs del Agent.

-- Tramos ocupados (citas activas + bloqueos) de un barbero en una fecha.
CREATE OR ALTER PROCEDURE sp_barber_busy
  @barber_id INT,
  @date DATE
AS
BEGIN
  SET NOCOUNT ON;
  SELECT start_min, end_min, 'appointment' AS source FROM appointments
   WHERE barber_id = @barber_id AND appt_date = @date AND status NOT IN ('cancelled', 'no_show')
  UNION ALL
  SELECT start_min, end_min, 'block' FROM barber_blocks
   WHERE barber_id = @barber_id AND block_date = @date
  ORDER BY start_min;
END;
GO

-- Métricas del panel: ingresos del día / mes, completadas y % de no-show del mes.
CREATE OR ALTER PROCEDURE sp_dashboard_metrics
  @date DATE
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @month_start DATE = DATEFROMPARTS(YEAR(@date), MONTH(@date), 1);
  DECLARE @month_end   DATE = EOMONTH(@date);

  SELECT
    (SELECT COALESCE(SUM(p.amount - p.refunded_amount), 0) FROM payments p JOIN appointments a ON a.id = p.appointment_id
      WHERE p.status IN ('succeeded', 'refunded') AND a.appt_date = @date)                                  AS revenue_day,
    (SELECT COALESCE(SUM(p.amount - p.refunded_amount), 0) FROM payments p JOIN appointments a ON a.id = p.appointment_id
      WHERE p.status IN ('succeeded', 'refunded') AND a.appt_date BETWEEN @month_start AND @month_end)      AS revenue_month,
    (SELECT COUNT(*) FROM appointments WHERE status = 'completed'
      AND appt_date BETWEEN @month_start AND @month_end)                                      AS completed_month,
    (SELECT CASE WHEN COUNT(*) = 0 THEN 0
            ELSE CAST(100.0 * SUM(CASE WHEN status = 'no_show' THEN 1 ELSE 0 END) / COUNT(*) AS DECIMAL(5, 2)) END
       FROM appointments WHERE status IN ('completed', 'no_show')
        AND appt_date BETWEEN @month_start AND @month_end)                                    AS no_show_rate;
END;
GO

-- Comisiones por barbero en un rango de fechas.
CREATE OR ALTER PROCEDURE sp_barber_commissions
  @from DATE,
  @to DATE,
  @barber_id INT = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SELECT barber_id, SUM(appointments) AS appointments, SUM(revenue) AS revenue,
         SUM(tips) AS tips, SUM(commission) AS commission
  FROM v_barber_daily_earnings
  WHERE appt_date BETWEEN @from AND @to AND (@barber_id IS NULL OR barber_id = @barber_id)
  GROUP BY barber_id;
END;
GO
