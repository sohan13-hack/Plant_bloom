/**
 * Cloud SQL Non-Destructive Backup & Transaction-Rollback Restore Test
 *
 * 1. Connects to the configured Cloud SQL PostgreSQL instance via src/db/index.ts.
 * 2. Exports a JSON backup snapshot of core commerce & user tables into backups/cloudsql-snapshot-<date>.json.
 * 3. Runs a safe restore verification inside BEGIN ... ROLLBACK using pg_temp (never alters live data).
 *
 * Usage: node scripts/backup-restore-test.mjs
 */

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { createPool } from '../src/db/index.ts';

async function main() {
  const pool = createPool();
  const client = await pool.connect();

  try {
    console.log('1. Checking PostgreSQL connectivity...');
    const ping = await client.query('SELECT current_database() AS db, now() AS ts');
    console.log(`   Connected to ${ping.rows[0].db} at ${ping.rows[0].ts}`);

    const tables = [
      'products',
      'coupons',
      'banners',
      'orders',
      'order_items',
      'grievances',
      'return_claims',
      'product_questions',
      'feedback_messages',
      'staff_roles',
    ];

    const snapshot = {
      exportedAt: new Date().toISOString(),
      database: ping.rows[0].db,
      tables: {},
    };

    console.log('2. Taking read-only table snapshot...');
    for (const table of tables) {
      const exists = await client.query(
        'SELECT to_regclass($1) IS NOT NULL AS present',
        [`public.${table}`],
      );
      if (!exists.rows[0]?.present) {
        snapshot.tables[table] = { present: false, count: 0, rows: [] };
        continue;
      }
      const res = await client.query(`SELECT * FROM "${table}"`);
      snapshot.tables[table] = {
        present: true,
        count: res.rowCount,
        rows: res.rows,
      };
      console.log(`   - ${table}: ${res.rowCount} rows`);
    }

    fs.mkdirSync('backups', { recursive: true });
    const stamp = new Date().toISOString().slice(0, 10);
    const outFile = path.join('backups', `cloudsql-snapshot-${stamp}.json`);
    fs.writeFileSync(outFile, JSON.stringify(snapshot, null, 2));
    console.log(`3. Wrote snapshot to ${outFile} (${fs.statSync(outFile).size} bytes)`);

    // Parse & verify backup readability + run isolated transaction-rollback restore verification
    const parsed = JSON.parse(fs.readFileSync(outFile, 'utf8'));
    const productRows = parsed.tables.products?.rows ?? [];

    console.log('4. Running isolated BEGIN -> temp table restore -> verify -> ROLLBACK test...');
    await client.query('BEGIN');
    await client.query(`
      CREATE TEMP TABLE restore_verify_products (
        plant_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        price INTEGER NOT NULL,
        stock INTEGER NOT NULL
      ) ON COMMIT DROP
    `);

    for (const row of productRows) {
      await client.query(
        'INSERT INTO restore_verify_products (plant_id, name, price, stock) VALUES ($1, $2, $3, $4)',
        [row.plant_id, row.name, Number(row.price), Number(row.stock)],
      );
    }

    const restoredCheck = await client.query('SELECT COUNT(*)::int AS cnt FROM restore_verify_products');
    const restoredCount = restoredCheck.rows[0].cnt;
    if (restoredCount !== productRows.length) {
      throw new Error(`Restore count mismatch: expected ${productRows.length}, got ${restoredCount}`);
    }
    await client.query('ROLLBACK');
    console.log(`   PASS  Restored & verified ${restoredCount} product records inside rolled-back transaction (0 live mutations).`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Backup/restore test failed:', err);
  process.exit(1);
});
