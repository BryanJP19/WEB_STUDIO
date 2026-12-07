-- BarberFlow · Esquema PostgreSQL / Supabase
-- Las horas de las citas se guardan como fecha local de la barbería (DATE) + minutos
-- desde medianoche (INT). Es portable entre motores y hace triviales los solapes.

CREATE TABLE IF NOT EXISTS branches (
  id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        VARCHAR(120) NOT NULL,
  address     VARCHAR(255),
  phone       VARCHAR(30),
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id             INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name           VARCHAR(120) NOT NULL,
  email          VARCHAR(160) NOT NULL UNIQUE,
  password_hash  VARCHAR(100) NOT NULL,
  role           VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'barber')),
  active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS barbers (
  id                INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id           INT UNIQUE REFERENCES users (id),
  branch_id         INT NOT NULL REFERENCES branches (id),
  display_name      VARCHAR(120) NOT NULL,
  specialty         VARCHAR(160),
  bio               VARCHAR(500),
  phone             VARCHAR(30),
  commission_type   VARCHAR(10) NOT NULL DEFAULT 'percent' CHECK (commission_type IN ('percent', 'fixed')),
  commission_value  NUMERIC(10, 2) NOT NULL DEFAULT 40 CHECK (commission_value >= 0),
  color             VARCHAR(9) NOT NULL DEFAULT '#D4A24C',
  active            BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Jornada laboral por día de la semana (0 = domingo … 6 = sábado). Varios tramos por día permitidos.
CREATE TABLE IF NOT EXISTS barber_schedules (
  id         INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  barber_id  INT NOT NULL REFERENCES barbers (id) ON DELETE CASCADE,
  weekday    SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_min  INT NOT NULL CHECK (start_min BETWEEN 0 AND 1440),
  end_min    INT NOT NULL CHECK (end_min BETWEEN 0 AND 1440),
  CHECK (end_min > start_min)
);

-- Bloqueos puntuales: almuerzo, descansos, ausencias.
CREATE TABLE IF NOT EXISTS barber_blocks (
  id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  barber_id   INT NOT NULL REFERENCES barbers (id) ON DELETE CASCADE,
  block_date  DATE NOT NULL,
  start_min   INT NOT NULL CHECK (start_min BETWEEN 0 AND 1440),
  end_min     INT NOT NULL CHECK (end_min BETWEEN 0 AND 1440),
  reason      VARCHAR(160),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_min > start_min)
);

CREATE TABLE IF NOT EXISTS services (
  id                INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name              VARCHAR(120) NOT NULL,
  category          VARCHAR(60) NOT NULL DEFAULT 'Corte',
  description       VARCHAR(300),
  duration_min      INT NOT NULL CHECK (duration_min > 0),
  price             NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  -- Comisión propia del servicio (si es NULL se usa la del barbero)
  commission_type   VARCHAR(10) CHECK (commission_type IN ('percent', 'fixed')),
  commission_value  NUMERIC(10, 2) CHECK (commission_value >= 0),
  active            BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order        INT NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clients (
  id                 INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name               VARCHAR(120) NOT NULL,
  phone              VARCHAR(30) NOT NULL UNIQUE,
  email              VARCHAR(160),
  tags               VARCHAR(200) NOT NULL DEFAULT '',          -- separadas por coma: VIP,Frecuente
  hair_type          VARCHAR(80),
  style_notes        VARCHAR(1000),                              -- ficha técnica: máquina, degradado…
  preferences        VARCHAR(500),
  visits_count       INT NOT NULL DEFAULT 0,
  rewards_available  INT NOT NULL DEFAULT 0,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS promo_codes (
  id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code            VARCHAR(40) NOT NULL UNIQUE,
  description     VARCHAR(200),
  discount_type   VARCHAR(10) NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value  NUMERIC(10, 2) NOT NULL CHECK (discount_value > 0),
  max_uses        INT,
  used_count      INT NOT NULL DEFAULT 0,
  valid_from      DATE,
  valid_to        DATE,
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS appointments (
  id                 INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code               VARCHAR(12) NOT NULL UNIQUE,
  branch_id          INT NOT NULL REFERENCES branches (id),
  barber_id          INT NOT NULL REFERENCES barbers (id),
  client_id          INT NOT NULL REFERENCES clients (id),
  appt_date          DATE NOT NULL,
  start_min          INT NOT NULL,
  end_min            INT NOT NULL,
  status             VARCHAR(12) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'confirmed', 'paid', 'in_chair', 'completed', 'cancelled', 'no_show')),
  payment_option     VARCHAR(10) NOT NULL DEFAULT 'in_store' CHECK (payment_option IN ('full', 'deposit', 'in_store')),
  subtotal           NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount           NUMERIC(10, 2) NOT NULL DEFAULT 0,
  tip                NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total              NUMERIC(10, 2) NOT NULL DEFAULT 0,
  deposit_amount     NUMERIC(10, 2) NOT NULL DEFAULT 0,
  amount_paid        NUMERIC(10, 2) NOT NULL DEFAULT 0,
  promo_code_id      INT REFERENCES promo_codes (id),
  used_reward        BOOLEAN NOT NULL DEFAULT FALSE,
  notes              VARCHAR(500),
  hold_expires_at    TIMESTAMPTZ,
  reminder_24h_sent  BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_2h_sent   BOOLEAN NOT NULL DEFAULT FALSE,
  cancelled_at       TIMESTAMPTZ,
  cancel_reason      VARCHAR(200),
  completed_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_min > start_min)
);

CREATE TABLE IF NOT EXISTS appointment_services (
  id                 INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  appointment_id     INT NOT NULL REFERENCES appointments (id) ON DELETE CASCADE,
  service_id         INT NOT NULL REFERENCES services (id),
  name               VARCHAR(120) NOT NULL,       -- copia al momento de reservar
  price              NUMERIC(10, 2) NOT NULL,
  duration_min       INT NOT NULL,
  commission_amount  NUMERIC(10, 2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS payments (
  id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  appointment_id  INT NOT NULL REFERENCES appointments (id),
  amount          NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  refunded_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  method          VARCHAR(12) NOT NULL CHECK (method IN ('card_online', 'cash', 'transfer', 'card_pos')),
  kind            VARCHAR(10) NOT NULL CHECK (kind IN ('deposit', 'full', 'balance', 'tip')),
  status          VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  provider        VARCHAR(20) NOT NULL DEFAULT 'manual',
  provider_ref    VARCHAR(255),
  recorded_by     INT REFERENCES users (id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at         TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS waitlist (
  id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  client_id     INT NOT NULL REFERENCES clients (id),
  branch_id     INT NOT NULL REFERENCES branches (id),
  barber_id     INT REFERENCES barbers (id),           -- NULL = cualquier barbero
  desired_date  DATE NOT NULL,
  from_min      INT NOT NULL,
  to_min        INT NOT NULL,
  service_ids   VARCHAR(100) NOT NULL,                 -- ids separados por coma
  status        VARCHAR(10) NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'notified', 'booked', 'expired', 'cancelled')),
  notified_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  appointment_id  INT REFERENCES appointments (id),
  client_id       INT REFERENCES clients (id),
  channel         VARCHAR(10) NOT NULL CHECK (channel IN ('whatsapp', 'email')),
  template        VARCHAR(40) NOT NULL,
  to_address      VARCHAR(160) NOT NULL,
  body            VARCHAR(2000) NOT NULL,
  status          VARCHAR(10) NOT NULL CHECK (status IN ('sent', 'simulated', 'failed')),
  error           VARCHAR(500),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  setting_key    VARCHAR(60) PRIMARY KEY,
  setting_value  VARCHAR(500) NOT NULL
);

-- Índices para las consultas calientes: disponibilidad, agenda, métricas, recordatorios.
CREATE INDEX IF NOT EXISTS ix_appt_barber_date   ON appointments (barber_id, appt_date, start_min);
CREATE INDEX IF NOT EXISTS ix_appt_date_status   ON appointments (appt_date, status);
CREATE INDEX IF NOT EXISTS ix_appt_client        ON appointments (client_id, appt_date);
CREATE INDEX IF NOT EXISTS ix_appt_hold          ON appointments (status, hold_expires_at);
CREATE INDEX IF NOT EXISTS ix_appt_services_appt ON appointment_services (appointment_id);
CREATE INDEX IF NOT EXISTS ix_blocks_barber_date ON barber_blocks (barber_id, block_date);
CREATE INDEX IF NOT EXISTS ix_sched_barber       ON barber_schedules (barber_id, weekday);
CREATE INDEX IF NOT EXISTS ix_payments_appt      ON payments (appointment_id);
CREATE INDEX IF NOT EXISTS ix_payments_ref       ON payments (provider_ref);
CREATE INDEX IF NOT EXISTS ix_waitlist_date      ON waitlist (desired_date, status);
CREATE INDEX IF NOT EXISTS ix_barbers_branch     ON barbers (branch_id);
CREATE INDEX IF NOT EXISTS ix_notifications_appt ON notifications (appointment_id);
