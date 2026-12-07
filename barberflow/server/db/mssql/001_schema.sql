-- BarberFlow · Esquema Microsoft SQL Server (T-SQL)
-- Las horas de las citas se guardan como fecha local de la barbería (DATE) + minutos
-- desde medianoche (INT). Es portable entre motores y hace triviales los solapes.

CREATE TABLE branches (
  id          INT IDENTITY(1,1) PRIMARY KEY,
  name        NVARCHAR(120) NOT NULL,
  address     NVARCHAR(255),
  phone       NVARCHAR(30),
  active      BIT NOT NULL DEFAULT 1,
  created_at  DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE users (
  id             INT IDENTITY(1,1) PRIMARY KEY,
  name           NVARCHAR(120) NOT NULL,
  email          NVARCHAR(160) NOT NULL UNIQUE,
  password_hash  NVARCHAR(100) NOT NULL,
  role           NVARCHAR(20) NOT NULL CHECK (role IN ('admin', 'barber')),
  active         BIT NOT NULL DEFAULT 1,
  created_at     DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE barbers (
  id                INT IDENTITY(1,1) PRIMARY KEY,
  user_id           INT NULL REFERENCES users (id),
  branch_id         INT NOT NULL REFERENCES branches (id),
  display_name      NVARCHAR(120) NOT NULL,
  specialty         NVARCHAR(160),
  bio               NVARCHAR(500),
  phone             NVARCHAR(30),
  commission_type   NVARCHAR(10) NOT NULL DEFAULT 'percent' CHECK (commission_type IN ('percent', 'fixed')),
  commission_value  DECIMAL(10, 2) NOT NULL DEFAULT 40 CHECK (commission_value >= 0),
  color             NVARCHAR(9) NOT NULL DEFAULT '#D4A24C',
  active            BIT NOT NULL DEFAULT 1,
  created_at        DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

-- Jornada laboral por día de la semana (0 = domingo … 6 = sábado). Varios tramos por día permitidos.
CREATE TABLE barber_schedules (
  id         INT IDENTITY(1,1) PRIMARY KEY,
  barber_id  INT NOT NULL REFERENCES barbers (id) ON DELETE CASCADE,
  weekday    TINYINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_min  INT NOT NULL CHECK (start_min BETWEEN 0 AND 1440),
  end_min    INT NOT NULL CHECK (end_min BETWEEN 0 AND 1440),
  CHECK (end_min > start_min)
);

-- Bloqueos puntuales: almuerzo, descansos, ausencias.
CREATE TABLE barber_blocks (
  id          INT IDENTITY(1,1) PRIMARY KEY,
  barber_id   INT NOT NULL REFERENCES barbers (id) ON DELETE CASCADE,
  block_date  DATE NOT NULL,
  start_min   INT NOT NULL CHECK (start_min BETWEEN 0 AND 1440),
  end_min     INT NOT NULL CHECK (end_min BETWEEN 0 AND 1440),
  reason      NVARCHAR(160),
  created_at  DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET(),
  CHECK (end_min > start_min)
);

CREATE TABLE services (
  id                INT IDENTITY(1,1) PRIMARY KEY,
  name              NVARCHAR(120) NOT NULL,
  category          NVARCHAR(60) NOT NULL DEFAULT 'Corte',
  description       NVARCHAR(300),
  duration_min      INT NOT NULL CHECK (duration_min > 0),
  price             DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
  -- Comisión propia del servicio (si es NULL se usa la del barbero)
  commission_type   NVARCHAR(10) CHECK (commission_type IN ('percent', 'fixed')),
  commission_value  DECIMAL(10, 2) CHECK (commission_value >= 0),
  active            BIT NOT NULL DEFAULT 1,
  sort_order        INT NOT NULL DEFAULT 0,
  created_at        DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE clients (
  id                 INT IDENTITY(1,1) PRIMARY KEY,
  name               NVARCHAR(120) NOT NULL,
  phone              NVARCHAR(30) NOT NULL UNIQUE,
  email              NVARCHAR(160),
  tags               NVARCHAR(200) NOT NULL DEFAULT N'',          -- separadas por coma: VIP,Frecuente
  hair_type          NVARCHAR(80),
  style_notes        NVARCHAR(1000),                              -- ficha técnica: máquina, degradado…
  preferences        NVARCHAR(500),
  visits_count       INT NOT NULL DEFAULT 0,
  rewards_available  INT NOT NULL DEFAULT 0,
  created_at         DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE promo_codes (
  id              INT IDENTITY(1,1) PRIMARY KEY,
  code            NVARCHAR(40) NOT NULL UNIQUE,
  description     NVARCHAR(200),
  discount_type   NVARCHAR(10) NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value  DECIMAL(10, 2) NOT NULL CHECK (discount_value > 0),
  max_uses        INT,
  used_count      INT NOT NULL DEFAULT 0,
  valid_from      DATE,
  valid_to        DATE,
  active          BIT NOT NULL DEFAULT 1,
  created_at      DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE appointments (
  id                 INT IDENTITY(1,1) PRIMARY KEY,
  code               NVARCHAR(12) NOT NULL UNIQUE,
  branch_id          INT NOT NULL REFERENCES branches (id),
  barber_id          INT NOT NULL REFERENCES barbers (id),
  client_id          INT NOT NULL REFERENCES clients (id),
  appt_date          DATE NOT NULL,
  start_min          INT NOT NULL,
  end_min            INT NOT NULL,
  status             NVARCHAR(12) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'confirmed', 'paid', 'in_chair', 'completed', 'cancelled', 'no_show')),
  payment_option     NVARCHAR(10) NOT NULL DEFAULT 'in_store' CHECK (payment_option IN ('full', 'deposit', 'in_store')),
  subtotal           DECIMAL(10, 2) NOT NULL DEFAULT 0,
  discount           DECIMAL(10, 2) NOT NULL DEFAULT 0,
  tip                DECIMAL(10, 2) NOT NULL DEFAULT 0,
  total              DECIMAL(10, 2) NOT NULL DEFAULT 0,
  deposit_amount     DECIMAL(10, 2) NOT NULL DEFAULT 0,
  amount_paid        DECIMAL(10, 2) NOT NULL DEFAULT 0,
  promo_code_id      INT REFERENCES promo_codes (id),
  used_reward        BIT NOT NULL DEFAULT 0,
  notes              NVARCHAR(500),
  hold_expires_at    DATETIMEOFFSET,
  reminder_24h_sent  BIT NOT NULL DEFAULT 0,
  reminder_2h_sent   BIT NOT NULL DEFAULT 0,
  cancelled_at       DATETIMEOFFSET,
  cancel_reason      NVARCHAR(200),
  completed_at       DATETIMEOFFSET,
  created_at         DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET(),
  CHECK (end_min > start_min)
);

CREATE TABLE appointment_services (
  id                 INT IDENTITY(1,1) PRIMARY KEY,
  appointment_id     INT NOT NULL REFERENCES appointments (id) ON DELETE CASCADE,
  service_id         INT NOT NULL REFERENCES services (id),
  name               NVARCHAR(120) NOT NULL,       -- copia al momento de reservar
  price              DECIMAL(10, 2) NOT NULL,
  duration_min       INT NOT NULL,
  commission_amount  DECIMAL(10, 2) NOT NULL DEFAULT 0
);

CREATE TABLE payments (
  id              INT IDENTITY(1,1) PRIMARY KEY,
  appointment_id  INT NOT NULL REFERENCES appointments (id),
  amount          DECIMAL(10, 2) NOT NULL CHECK (amount > 0),
  refunded_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
  method          NVARCHAR(12) NOT NULL CHECK (method IN ('card_online', 'cash', 'transfer', 'card_pos')),
  kind            NVARCHAR(10) NOT NULL CHECK (kind IN ('deposit', 'full', 'balance', 'tip')),
  status          NVARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  provider        NVARCHAR(20) NOT NULL DEFAULT 'manual',
  provider_ref    NVARCHAR(255),
  recorded_by     INT REFERENCES users (id),
  created_at      DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET(),
  paid_at         DATETIMEOFFSET
);

CREATE TABLE waitlist (
  id            INT IDENTITY(1,1) PRIMARY KEY,
  client_id     INT NOT NULL REFERENCES clients (id),
  branch_id     INT NOT NULL REFERENCES branches (id),
  barber_id     INT REFERENCES barbers (id),           -- NULL = cualquier barbero
  desired_date  DATE NOT NULL,
  from_min      INT NOT NULL,
  to_min        INT NOT NULL,
  service_ids   NVARCHAR(100) NOT NULL,                 -- ids separados por coma
  status        NVARCHAR(10) NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'notified', 'booked', 'expired', 'cancelled')),
  notified_at   DATETIMEOFFSET,
  created_at    DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE notifications (
  id              INT IDENTITY(1,1) PRIMARY KEY,
  appointment_id  INT REFERENCES appointments (id),
  client_id       INT REFERENCES clients (id),
  channel         NVARCHAR(10) NOT NULL CHECK (channel IN ('whatsapp', 'email')),
  template        NVARCHAR(40) NOT NULL,
  to_address      NVARCHAR(160) NOT NULL,
  body            NVARCHAR(2000) NOT NULL,
  status          NVARCHAR(10) NOT NULL CHECK (status IN ('sent', 'simulated', 'failed')),
  error           NVARCHAR(500),
  created_at      DATETIMEOFFSET NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

CREATE TABLE settings (
  setting_key    NVARCHAR(60) PRIMARY KEY,
  setting_value  NVARCHAR(500) NOT NULL
);

-- Índices para las consultas calientes: disponibilidad, agenda, métricas, recordatorios.
CREATE INDEX ix_appt_barber_date   ON appointments (barber_id, appt_date, start_min);
CREATE INDEX ix_appt_date_status   ON appointments (appt_date, status);
CREATE INDEX ix_appt_client        ON appointments (client_id, appt_date);
CREATE INDEX ix_appt_hold          ON appointments (status, hold_expires_at);
CREATE INDEX ix_appt_services_appt ON appointment_services (appointment_id);
CREATE INDEX ix_blocks_barber_date ON barber_blocks (barber_id, block_date);
CREATE INDEX ix_sched_barber       ON barber_schedules (barber_id, weekday);
CREATE INDEX ix_payments_appt      ON payments (appointment_id);
CREATE INDEX ix_payments_ref       ON payments (provider_ref);
CREATE INDEX ix_waitlist_date      ON waitlist (desired_date, status);
CREATE INDEX ix_barbers_branch     ON barbers (branch_id);
CREATE INDEX ix_notifications_appt ON notifications (appointment_id);

-- En SQL Server UNIQUE admite un solo NULL: índice filtrado para barberos sin usuario.
CREATE UNIQUE INDEX ux_barbers_user ON barbers (user_id) WHERE user_id IS NOT NULL;
