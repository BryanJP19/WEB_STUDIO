import 'dotenv/config';

const bool = (v, d = false) => (v === undefined || v === '' ? d : ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase()));
const int = (v, d) => (v === undefined || v === '' ? d : Number.parseInt(v, 10));

const NODE_ENV = process.env.NODE_ENV || 'development';

export const env = {
  NODE_ENV,
  isProd: NODE_ENV === 'production',
  isTest: NODE_ENV === 'test',
  PORT: int(process.env.PORT, 4000),
  APP_URL: process.env.APP_URL || 'http://localhost:5173',
  CORS_ORIGINS: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((s) => s.trim()),

  // Base de datos: pglite (Postgres embebido, cero instalación) | supabase | postgres | mssql
  DB_CLIENT: (process.env.DB_CLIENT || 'pglite').toLowerCase(),
  PGLITE_DATA_DIR: process.env.PGLITE_DATA_DIR || './.data/pglite',
  DATABASE_URL: process.env.DATABASE_URL || '',
  DB_SSL: bool(process.env.DB_SSL, false),
  MSSQL: {
    server: process.env.MSSQL_SERVER || 'localhost',
    port: int(process.env.MSSQL_PORT, 1433),
    database: process.env.MSSQL_DATABASE || 'BarberFlow',
    user: process.env.MSSQL_USER || 'sa',
    password: process.env.MSSQL_PASSWORD || '',
    encrypt: bool(process.env.MSSQL_ENCRYPT, true),
    trustServerCertificate: bool(process.env.MSSQL_TRUST_CERT, true),
  },

  JWT_SECRET: process.env.JWT_SECRET || 'dev-only-change-me',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '12h',

  BUSINESS_TZ: process.env.BUSINESS_TZ || 'America/Santo_Domingo',
  CURRENCY: (process.env.CURRENCY || 'DOP').toUpperCase(),
  SLOT_STEP_MIN: int(process.env.SLOT_STEP_MIN, 15),
  HOLD_MINUTES: int(process.env.HOLD_MINUTES, 15),

  // Pagos: mock | stripe
  PAYMENT_PROVIDER: (process.env.PAYMENT_PROVIDER || 'mock').toLowerCase(),
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || '',
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET || '',

  // Notificaciones: mock | twilio (WhatsApp) / mock | smtp (correo)
  WHATSAPP_PROVIDER: (process.env.WHATSAPP_PROVIDER || 'mock').toLowerCase(),
  TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID || '',
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN || '',
  TWILIO_WHATSAPP_FROM: process.env.TWILIO_WHATSAPP_FROM || '',
  EMAIL_PROVIDER: (process.env.EMAIL_PROVIDER || 'mock').toLowerCase(),
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: int(process.env.SMTP_PORT, 587),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  EMAIL_FROM: process.env.EMAIL_FROM || 'BarberFlow <no-reply@barberflow.local>',

  // Jobs
  JOBS_ENABLED: bool(process.env.JOBS_ENABLED, true),
  JOBS_INTERVAL_SEC: int(process.env.JOBS_INTERVAL_SEC, 300),
  CRON_SECRET: process.env.CRON_SECRET || '',
};

if (env.isProd && env.JWT_SECRET === 'dev-only-change-me') {
  throw new Error('JWT_SECRET debe configurarse en producción');
}
