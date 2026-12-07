import { connect, disconnect, db } from '../src/db/index.js';
import { runMigrations } from '../src/db/migrate.js';
import { seed, DEMO_USERS } from '../src/db/seed.js';

const driver = await connect();
await runMigrations(driver, { log: () => {} });
const { n } = await db.one('SELECT COUNT(*) AS n FROM users');
if (Number(n) > 0) {
  console.log('La base de datos ya tiene datos. Para empezar de cero: npm run db:reset');
} else {
  await seed();
  console.log('\nAccesos de prueba:');
  console.log(`  Admin   → ${DEMO_USERS.admin.email} / ${DEMO_USERS.admin.password}`);
  console.log(`  Barbero → ${DEMO_USERS.barber.email} / ${DEMO_USERS.barber.password} (también luis@, miguel@, andres@)`);
  console.log('  Cupones → BIENVENIDO10, COMBO200');
}
await disconnect();
