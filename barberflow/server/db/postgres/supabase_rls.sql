-- Solo para Supabase (se aplica con DB_CLIENT=supabase).
-- La API Express se conecta con el rol de servicio / conexión directa, que ignora RLS.
-- Activamos RLS sin políticas públicas para que la clave anónima de Supabase
-- NO pueda leer ni escribir estas tablas directamente: todo pasa por la API.
ALTER TABLE branches             ENABLE ROW LEVEL SECURITY;
ALTER TABLE users                ENABLE ROW LEVEL SECURITY;
ALTER TABLE barbers              ENABLE ROW LEVEL SECURITY;
ALTER TABLE barber_schedules     ENABLE ROW LEVEL SECURITY;
ALTER TABLE barber_blocks        ENABLE ROW LEVEL SECURITY;
ALTER TABLE services             ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients              ENABLE ROW LEVEL SECURITY;
ALTER TABLE promo_codes          ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments         ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments             ENABLE ROW LEVEL SECURITY;
ALTER TABLE waitlist             ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications        ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings             ENABLE ROW LEVEL SECURITY;
ALTER TABLE schema_migrations    ENABLE ROW LEVEL SECURITY;

-- Catálogo público de solo lectura (opcional, por si el frontend lee directo de Supabase).
DROP POLICY IF EXISTS public_read_services ON services;
CREATE POLICY public_read_services ON services FOR SELECT TO anon USING (active);
DROP POLICY IF EXISTS public_read_branches ON branches;
CREATE POLICY public_read_branches ON branches FOR SELECT TO anon USING (active);

-- Las vistas se ejecutan con los permisos de quien consulta, no del dueño.
ALTER VIEW v_appointment_details   SET (security_invoker = true);
ALTER VIEW v_barber_daily_earnings SET (security_invoker = true);
