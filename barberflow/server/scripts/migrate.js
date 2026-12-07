import { connect, disconnect } from '../src/db/index.js';
import { runMigrations } from '../src/db/migrate.js';

const driver = await connect();
console.log(`Migrando (${driver.client})…`);
await runMigrations(driver, { reset: process.argv.includes('--reset') });
await disconnect();
console.log('Listo.');
