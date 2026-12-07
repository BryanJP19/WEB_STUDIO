import { env } from './config/env.js';
import { connect, disconnect } from './db/index.js';
import { runMigrations } from './db/migrate.js';
import { createApp } from './app.js';
import { startScheduler } from './services/jobService.js';

const driver = await connect();
// Con PGlite (desarrollo) aplicamos migraciones al arrancar; en Supabase/SQL Server usa `npm run migrate`.
if (driver.client === 'pglite') await runMigrations(driver, { log: () => {} });

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.log(`✂  BarberFlow API en http://localhost:${env.PORT}/api  ·  DB=${driver.client}  ·  pagos=${env.PAYMENT_PROVIDER}`);
});
if (env.JOBS_ENABLED) startScheduler(env.JOBS_INTERVAL_SEC);

const shutdown = async () => {
  server.close();
  await disconnect();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
