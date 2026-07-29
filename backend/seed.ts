import { initDb, pool } from './src/db';

async function runSeed() {
  try {
    await initDb();
    console.log('Seeding completed successfully.');
    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runSeed();
