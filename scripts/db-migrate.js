'use strict';
require('dotenv').config();
const { Pool } = require('pg');
const { runMigrations } = require('../lib/migrations');
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is required to run database migrations.');
  process.exitCode = 1;
} else {
  let ssl;
  try {
    const parsed = new URL(databaseUrl);
    const hostname = parsed.hostname.toLowerCase();
    const managedHost = ['supabase.co', 'neon.tech', 'render.com']
      .some(domain => hostname === domain || hostname.endsWith('.' + domain));
    const sslMode = parsed.searchParams.get('sslmode');
    if (managedHost || sslMode === 'require' || sslMode === 'no-verify') {
      ssl = { rejectUnauthorized: false };
    }
  } catch {
    console.error('DATABASE_URL must be a valid PostgreSQL URL.');
    process.exitCode = 1;
  }
  const pool = new Pool({ connectionString: databaseUrl, ssl });
  runMigrations(pool)
    .then(result => {
      console.log('Database migrations complete: ' + result.applied.length + ' applied, ' + result.skipped.length + ' already applied.');
      if (result.applied.length) console.log('Applied: ' + result.applied.join(', '));
    })
    .catch(error => {
      console.error('Database migration failed:', error.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
