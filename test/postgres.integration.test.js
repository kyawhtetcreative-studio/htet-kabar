'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { createServer } = require('node:net');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');
const { runMigrations } = require('../lib/migrations');
const { createRefreshToken, hashRefreshToken, createSessionId } = require('../lib/customer-sessions');

const root = path.resolve(__dirname, '..');
const enabled = process.env.RUN_DB_INTEGRATION_TESTS === '1';
const pngFixture = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jfV8AAAAASUVORK5CYII=';

async function reservePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

async function stopProcess(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise(resolve => child.once('exit', resolve));
  child.kill('SIGTERM');
  await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 5000))]);
  if (child.exitCode === null && child.signalCode === null) {
    child.kill('SIGKILL');
    await exited;
  }
}

async function verifyReferenceSchemaSnapshot(pool, suffix) {
  const schemaName = 'htet_kabar_snapshot_' + suffix;
  const quotedSchema = '"' + schemaName + '"';
  const client = await pool.connect();
  try {
    await client.query('CREATE SCHEMA ' + quotedSchema);
    await client.query('SET search_path TO ' + quotedSchema);
    const snapshotSql = fs.readFileSync(path.join(root, 'database', 'schema.sql'), 'utf8');
    await client.query(snapshotSql);

    const tables = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' ORDER BY table_name"
    );
    assert.deepEqual(tables.rows.map(row => row.table_name), [
      'admin_audit_logs', 'admins', 'customers', 'orders', 'payment_accounts',
      'payments', 'schema_migrations', 'services', 'site_settings'
    ]);

    const constraints = await client.query(
      'SELECT conname FROM pg_constraint WHERE conrelid = $1::regclass',
      [schemaName + '.admin_audit_logs']
    );
    const constraintNames = new Set(constraints.rows.map(row => row.conname));
    for (const name of [
      'admin_audit_logs_action_check',
      'admin_audit_logs_entity_type_check',
      'admin_audit_logs_entity_action_check'
    ]) assert.ok(constraintNames.has(name), 'Missing reference-schema constraint: ' + name);

    const paymentColumns = await client.query(
      "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'payments'"
    );
    const paymentTypes = new Map(paymentColumns.rows.map(row => [row.column_name, row.data_type]));
    assert.equal(paymentTypes.get('paid_date'), 'date');
    assert.equal(paymentTypes.get('paid_time'), 'time without time zone');
    assert.equal(paymentTypes.get('receipt_data'), 'bytea');

    const triggerRows = await client.query(
      "SELECT tgname FROM pg_trigger WHERE tgrelid = $1::regclass AND NOT tgisinternal",
      [schemaName + '.admin_audit_logs']
    );
    const triggerNames = new Set(triggerRows.rows.map(row => row.tgname));
    for (const name of ['admin_audit_logs_prevent_row_mutation', 'admin_audit_logs_prevent_truncate']) {
      assert.ok(triggerNames.has(name), 'Missing append-only audit trigger: ' + name);
    }

    const snapshotAdmin = await client.query(
      'INSERT INTO admins(email, password_hash) VALUES($1, $2) RETURNING id',
      ['snapshot-' + suffix + '@example.invalid', 'test-only-placeholder']
    );
    const snapshotAudit = await client.query(
      "INSERT INTO admin_audit_logs(admin_id, action, entity_type, entity_id) VALUES($1, 'site_settings.updated', 'site_settings', 'global') RETURNING id",
      [snapshotAdmin.rows[0].id]
    );
    const snapshotAuditId = snapshotAudit.rows[0].id;
    await assert.rejects(
      client.query("UPDATE admin_audit_logs SET note = 'tampered' WHERE id = $1", [snapshotAuditId]),
      /admin_audit_logs is append-only/
    );
    await assert.rejects(
      client.query('DELETE FROM admin_audit_logs WHERE id = $1', [snapshotAuditId]),
      /admin_audit_logs is append-only/
    );
    await assert.rejects(
      client.query('TRUNCATE TABLE admin_audit_logs'),
      /admin_audit_logs is append-only/
    );
    await assert.rejects(
      client.query('DELETE FROM admins WHERE id = $1', [snapshotAdmin.rows[0].id]),
      /admin_audit_logs_admin_id_fkey/
    );
    await assert.rejects(client.query(
      "INSERT INTO admin_audit_logs(action, entity_type, entity_id) VALUES ('payment.reviewed', 'site_settings', 'global')"
    ));
  } finally {
    try { await client.query('RESET search_path'); } catch {}
    try { await client.query('DROP SCHEMA IF EXISTS ' + quotedSchema + ' CASCADE'); } catch {}
    client.release();
  }
}

test('PostgreSQL order and manual payment workflow', {
  skip: !enabled && 'Set RUN_DB_INTEGRATION_TESTS=1 with the dedicated local test database.',
  timeout: 120000
}, async () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  assert.ok(databaseUrl, 'TEST_DATABASE_URL is required.');
  const parsed = new URL(databaseUrl);
  assert.ok(['127.0.0.1', 'localhost', '::1', '[::1]'].includes(parsed.hostname), 'Only a local PostgreSQL server is allowed.');
  assert.equal(decodeURIComponent(parsed.pathname), '/htet_kabar_test', 'Use only the dedicated htet_kabar_test database.');

  const pool = new Pool({ connectionString: databaseUrl, max: 3 });
  await pool.query('SELECT 1');

  const suffix = randomBytes(6).toString('hex');
  await verifyReferenceSchemaSnapshot(pool, suffix);
  const email = 'integration-' + suffix + '@example.invalid';
  const password = randomBytes(24).toString('base64url');
  const jwtSecret = randomBytes(48).toString('base64url');
  const phone = '09' + randomBytes(5).toString('hex');
  const port = await reservePort();
  const base = 'http://127.0.0.1:' + port;
  const orderCodes = [];
  let serviceId = null;
  let createdAccountId = null;
  let auditAccountId = null;
  let adminId = null;
  let customerId = null;
  let otherCustomerId = null;
  let originalSiteSettings = null;
  const siteSettingKeys = ['brand_name', 'logo_url', 'announcement', 'post_title', 'post_body', 'post_image_url'];
  let cookie = null;
  let output = '';

  const child = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      JWT_SECRET: jwtSecret,
      ADMIN_EMAIL: email,
      ADMIN_PASSWORD: password,
      NODE_ENV: 'production',
      TRUST_PROXY_HOPS: '0',
      PORT: String(port),
      GOOGLE_CLIENT_ID: '',
      GOOGLE_WEB_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
      GOOGLE_REDIRECT_URI: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const collect = chunk => { output = (output + chunk.toString()).slice(-5000); };
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);

  async function api(route, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.origin !== null) headers.set('Origin', options.origin || base);
    if (options.cookie) headers.set('Cookie', options.cookie);
    if (options.body !== undefined) headers.set('Content-Type', 'application/json');
    const response = await fetch(base + route, {
      method: options.method || 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
    const raw = await response.text();
    let data = null;
    try { data = JSON.parse(raw); } catch {}
    return { response, data, raw };
  }

  async function waitForHealth() {
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) throw new Error('Test server exited: ' + output);
      try {
        const response = await fetch(base + '/api/health');
        if (response.status === 200) return;
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    throw new Error('Test server did not become healthy: ' + output);
  }

  async function submitPayment(code, method, reference, receiptDataUrl) {
    return api('/api/orders/' + code + '/payment', {
      method: 'POST',
      body: {
        phone,
        method,
        reference,
        referenceLast6: '123456',
        paidDate: new Date().toISOString().slice(0, 10),
        paidTime: '12:34',
        ...(receiptDataUrl ? { receiptDataUrl } : {})
      }
    });
  }

  try {
    await waitForHealth();

    const migrationRows = await pool.query('SELECT version, filename, checksum FROM schema_migrations ORDER BY version');
    assert.deepEqual(migrationRows.rows.map(row => Number(row.version)), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.ok(migrationRows.rows.every(row => /^[a-f0-9]{64}$/.test(row.checksum)));
    const migrationRerun = await runMigrations(pool);
    assert.deepEqual(migrationRerun.applied, []);
    assert.equal(migrationRerun.skipped.length, 9);

    const anonymous = await api('/api/admin/orders');
    assert.equal(anonymous.response.status, 401);
    assert.equal((await api('/api/admin/audit-logs')).response.status, 401);

    const login = await api('/api/admin/login', {
      method: 'POST', body: { email, password }
    });
    assert.equal(login.response.status, 200, login.raw);
    const setCookie = login.response.headers.get('set-cookie') || '';
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Strict/i);
    assert.match(setCookie, /Secure/i);
    cookie = setCookie.split(';', 1)[0];
    assert.match(cookie, /^hk_admin=/);
    assert.equal((await api('/api/admin/me', { cookie })).response.status, 200);
    adminId = (await pool.query('SELECT id FROM admins WHERE email=$1',[email])).rows[0].id;

    const customerEmail = 'customer-' + suffix + '@example.invalid';
    const customerRecord = await pool.query(
      'INSERT INTO customers(provider,provider_id,email,name) VALUES($1,$2,$3,$4) RETURNING id',
      ['google', 'integration-' + suffix, customerEmail, 'CI Customer']
    );
    customerId = customerRecord.rows[0].id;
    const customerSessionId = createSessionId();
    const customerRefreshToken = createRefreshToken();
    await pool.query(
      'INSERT INTO customer_sessions(id,customer_id,refresh_token_hash,expires_at) VALUES($1,$2,$3,now()+interval \'30 days\')',
      [customerSessionId, customerId, hashRefreshToken(customerRefreshToken)]
    );
    let customerToken = jwt.sign(
      { customerId, provider: 'google', email: customerEmail, sessionId: customerSessionId },
      jwtSecret,
      { expiresIn: '15m' }
    );
    let customerCookie = 'hk_customer=' + encodeURIComponent(customerToken) + '; hk_customer_refresh=' + encodeURIComponent(customerRefreshToken);
    const customerMe = await api('/api/customer/me', { cookie: customerCookie });
    assert.equal(customerMe.response.status, 200, customerMe.raw);
    assert.equal(customerMe.data.id, customerId);

    const mobileConfig = await api('/api/v1/mobile-config');
    assert.equal(mobileConfig.response.status, 200, mobileConfig.raw);
    assert.equal(mobileConfig.data.googleServerClientId, null);
    assert.match(mobileConfig.response.headers.get('cache-control') || '', /no-store/i);
    const mobileGoogleUnavailable = await api('/api/v1/auth/google', {
      method: 'POST', body: { idToken: 'synthetic-google-id-token-not-valid' }
    });
    assert.equal(mobileGoogleUnavailable.response.status, 503);
    const mobileCatalog = await api('/api/v1/services');
    assert.equal(mobileCatalog.response.status, 200, mobileCatalog.raw);
    assert.ok(Array.isArray(mobileCatalog.data));
    const mobileMe = await api('/api/v1/customer/me', {
      headers: { Authorization: 'Bearer ' + customerToken }
    });
    assert.equal(mobileMe.response.status, 200, mobileMe.raw);
    assert.equal(mobileMe.data.id, customerId);

    const refreshResponse = await api('/api/customer/refresh', {
      method: 'POST',
      cookie: 'hk_customer_refresh=' + encodeURIComponent(customerRefreshToken)
    });
    assert.equal(refreshResponse.response.status, 200, refreshResponse.raw);
    const refreshSetCookies = typeof refreshResponse.response.headers.getSetCookie === 'function'
      ? refreshResponse.response.headers.getSetCookie()
      : [refreshResponse.response.headers.get('set-cookie') || ''];
    const refreshCookieHeader = refreshSetCookies.join(', ');
    const refreshedAccessMatch = refreshCookieHeader.match(/(?:^|,\s*)hk_customer=([^;,\s]+)/);
    const refreshedRefreshMatch = refreshCookieHeader.match(/(?:^|,\s*)hk_customer_refresh=([^;,\s]+)/);
    assert.ok(refreshedAccessMatch, 'Refresh response should set a new access cookie.');
    assert.ok(refreshedRefreshMatch, 'Refresh response should rotate the refresh cookie.');
    const previousSession = await pool.query('SELECT revoked_at,replaced_by FROM customer_sessions WHERE id=$1', [customerSessionId]);
    assert.ok(previousSession.rows[0].revoked_at);
    customerToken = decodeURIComponent(refreshedAccessMatch[1]);
    const refreshedClaims = jwt.verify(customerToken, jwtSecret, { algorithms: ['HS256'] });
    assert.equal(previousSession.rows[0].replaced_by, refreshedClaims.sessionId);
    const rotatedRefreshToken = decodeURIComponent(refreshedRefreshMatch[1]);
    assert.notEqual(rotatedRefreshToken, customerRefreshToken);
    customerCookie = 'hk_customer=' + encodeURIComponent(customerToken) + '; hk_customer_refresh=' + encodeURIComponent(rotatedRefreshToken);
    const rotatedSession = await pool.query('SELECT refresh_token_hash,revoked_at FROM customer_sessions WHERE id=$1', [refreshedClaims.sessionId]);
    assert.equal(rotatedSession.rows[0].refresh_token_hash, hashRefreshToken(rotatedRefreshToken));
    assert.equal(rotatedSession.rows[0].revoked_at, null);

    const customerAsAdmin = await api('/api/admin/me', {
      cookie: 'hk_admin=' + encodeURIComponent(customerToken)
    });
    assert.equal(customerAsAdmin.response.status, 401);

    const adminToken = cookie.slice('hk_admin='.length);
    const adminAsCustomer = await api('/api/customer/me', {
      cookie: 'hk_customer=' + adminToken
    });
    assert.equal(adminAsCustomer.response.status, 401);

    const unsupportedAlgorithmToken = jwt.sign(
      { adminId, email },
      jwtSecret,
      { algorithm: 'HS512', expiresIn: '1h' }
    );
    assert.equal((await api('/api/admin/me', {
      cookie: 'hk_admin=' + encodeURIComponent(unsupportedAlgorithmToken)
    })).response.status, 401);

    const mobileAccessToken = jwt.sign(
      { customerId, tokenType: 'customer_access' },
      jwtSecret,
      { issuer: 'htet-kabar-api', expiresIn: '15m' }
    );
    assert.equal((await api('/api/admin/me', {
      cookie: 'hk_admin=' + encodeURIComponent(mobileAccessToken)
    })).response.status, 401);
    assert.equal((await api('/api/customer/me', {
      cookie: 'hk_customer=' + encodeURIComponent(mobileAccessToken)
    })).response.status, 401);

    originalSiteSettings = (await pool.query('SELECT key,value FROM site_settings WHERE key=ANY($1::text[])', [siteSettingKeys])).rows;
    const originalSettingsMap = new Map(originalSiteSettings.map(item => [item.key, item.value]));
    const invalidSiteSettings = await api('/api/admin/site-settings', { method: 'PUT', cookie, body: { brand_name: 42 } });
    assert.equal(invalidSiteSettings.response.status, 400);
    const siteSettingsPayload = {
      brand_name: 'HTET KABAR Integration',
      logo_url: 'https://assets.example.invalid/logo.png?token=private-ci-token',
      announcement: 'Integration announcement',
      post_title: 'Integration news',
      post_body: 'Temporary public-site content for the isolated test database.',
      post_image_url: 'data:image/png;base64,' + pngFixture
    };
    const siteSettingsUpdate = await api('/api/admin/site-settings', { method: 'PUT', cookie, body: siteSettingsPayload });
    assert.equal(siteSettingsUpdate.response.status, 200, siteSettingsUpdate.raw);
    assert.equal(siteSettingsUpdate.data.unchanged, false);
    const savedSiteSettings = await api('/api/admin/site-settings', { cookie });
    assert.equal(savedSiteSettings.response.status, 200);
    assert.equal(savedSiteSettings.data.brand_name, siteSettingsPayload.brand_name);
    assert.equal(savedSiteSettings.data.post_body, siteSettingsPayload.post_body);
    let siteSettingsAudit = await api('/api/admin/audit-logs?limit=100', { cookie });
    const siteSettingsEvent = siteSettingsAudit.data.find(item => item.action === 'site_settings.updated' && item.entity_id === 'global');
    assert.ok(siteSettingsEvent, 'Updating website settings should create an audit entry.');
    assert.equal(siteSettingsEvent.entity_type, 'site_settings');
    assert.equal(siteSettingsEvent.before_state.brand_name, originalSettingsMap.get('brand_name') || '');
    assert.equal(siteSettingsEvent.after_state.brand_name, siteSettingsPayload.brand_name);
    assert.deepEqual(siteSettingsEvent.after_state.logo_url, { present: true, source: 'https', length: siteSettingsPayload.logo_url.length });
    assert.deepEqual(siteSettingsEvent.after_state.post_image_url, { present: true, source: 'upload', length: siteSettingsPayload.post_image_url.length });
    assert.equal(JSON.stringify(siteSettingsEvent.after_state).includes('private-ci-token'), false);
    assert.equal(JSON.stringify(siteSettingsEvent.after_state).includes(pngFixture), false);
    const siteSettingsAuditCount = siteSettingsAudit.data.filter(item => item.action === 'site_settings.updated').length;
    const repeatedSiteSettingsUpdate = await api('/api/admin/site-settings', { method: 'PUT', cookie, body: siteSettingsPayload });
    assert.equal(repeatedSiteSettingsUpdate.response.status, 200);
    assert.equal(repeatedSiteSettingsUpdate.data.unchanged, true);
    siteSettingsAudit = await api('/api/admin/audit-logs?limit=100', { cookie });
    assert.equal(siteSettingsAudit.data.filter(item => item.action === 'site_settings.updated').length, siteSettingsAuditCount);
    assert.equal((await api('/api/admin/audit-logs?limit=101', { cookie })).response.status, 400);
    const invalidReviewId = await api('/api/admin/payments/not-a-number/review', { method: 'PATCH', cookie, body: { status: 'approved' } });
    assert.equal(invalidReviewId.response.status, 400);
    const invalidReviewNote = await api('/api/admin/payments/1/review', { method: 'PATCH', cookie, body: { status: 'approved', note: { unexpected: true } } });
    assert.equal(invalidReviewNote.response.status, 400);
    const nullReviewBody = await api('/api/admin/payments/1/review', { method: 'PATCH', cookie, body: null });
    assert.equal(nullReviewBody.response.status, 400);

    const csrf = await api('/api/admin/payment-accounts', {
      method: 'POST',
      cookie,
      origin: 'https://attacker.invalid',
      body: { method: 'KBZPay', accountName: 'Blocked', accountNumber: 'BLOCK-' + suffix }
    });
    assert.equal(csrf.response.status, 403);

    const servicePayload = {
      name: 'Integration Test Service',
      slug: 'integration-' + suffix,
      icon: '🧪',
      description: 'Temporary PostgreSQL integration-test service.',
      active: true,
      packages: [{ name: 'Integration Package', price: 12345, description: 'CI only' }]
    };
    const service = await api('/api/admin/services', {
      method: 'POST', cookie, body: servicePayload
    });
    assert.equal(service.response.status, 201, service.raw);
    serviceId = service.data.id;
    let auditFeed = await api('/api/admin/audit-logs?limit=100', { cookie });
    const serviceCreatedEvent = auditFeed.data.find(item => item.action === 'service.created' && item.entity_id === String(serviceId));
    assert.ok(serviceCreatedEvent, 'Creating a service should create an audit entry.');
    assert.deepEqual(serviceCreatedEvent.before_state, {});
    assert.equal(serviceCreatedEvent.after_state.name, servicePayload.name);
    assert.equal(serviceCreatedEvent.admin_id, adminId);

    const updatedServicePayload = { ...servicePayload, description: 'Updated description for audit coverage.' };
    const serviceUpdate = await api('/api/admin/services/' + serviceId, {
      method: 'PUT', cookie, body: updatedServicePayload
    });
    assert.equal(serviceUpdate.response.status, 200, serviceUpdate.raw);
    auditFeed = await api('/api/admin/audit-logs?limit=100', { cookie });
    const serviceUpdatedEvent = auditFeed.data.find(item => item.action === 'service.updated' && item.entity_id === String(serviceId));
    assert.ok(serviceUpdatedEvent, 'Updating a service should create an audit entry.');
    assert.equal(serviceUpdatedEvent.before_state.description, servicePayload.description);
    assert.equal(serviceUpdatedEvent.after_state.description, updatedServicePayload.description);

    const catalog = await api('/api/services');
    assert.equal(catalog.response.status, 200);
    assert.ok(catalog.data.some(item => item.id === serviceId));

    let accounts = await api('/api/payment-accounts');
    assert.equal(accounts.response.status, 200);
    let method = accounts.data[0] && accounts.data[0].method;
    if (!method) {
      const account = await api('/api/admin/payment-accounts', {
        method: 'POST',
        cookie,
        body: {
          method: 'KBZPay',
          accountName: 'Disposable CI account',
          accountNumber: 'CI-' + suffix,
          instructions: 'Integration test only',
          active: true,
          displayOrder: 999
        }
      });
      assert.equal(account.response.status, 201, account.raw);
      createdAccountId = account.data.id;
      method = account.data.method;
    }
    assert.ok(method);

    const currentAccounts = await api('/api/payment-accounts');
    const auditMethod = ['KBZPay', 'UAB Pay', 'AYA Bank'].find(candidate =>
      !currentAccounts.data.some(account => account.method === candidate)
    );
    assert.ok(auditMethod, 'The isolated integration database should have an unused active payment method.');
    const auditAccountNumber = 'AUDIT-' + suffix;
    const auditAccount = await api('/api/admin/payment-accounts', {
      method: 'POST', cookie,
      body: {
        method: auditMethod,
        accountName: 'Audit Test Account',
        accountNumber: auditAccountNumber,
        instructions: 'Initial test instructions',
        active: true,
        displayOrder: 998
      }
    });
    assert.equal(auditAccount.response.status, 201, auditAccount.raw);
    auditAccountId = auditAccount.data.id;
    auditFeed = await api('/api/admin/audit-logs?limit=100', { cookie });
    const accountCreatedEvent = auditFeed.data.find(item => item.action === 'payment_account.created' && item.entity_id === String(auditAccountId));
    assert.ok(accountCreatedEvent, 'Creating a payment account should create an audit entry.');
    assert.equal(accountCreatedEvent.after_state.account_number_last4, auditAccountNumber.slice(-4));
    assert.equal(Object.hasOwn(accountCreatedEvent.after_state, 'account_number'), false);

    const updatedAccountNumber = 'UPDATED-' + randomBytes(6).toString('hex');
    const auditAccountUpdate = await api('/api/admin/payment-accounts/' + auditAccountId, {
      method: 'PUT', cookie,
      body: {
        method: auditMethod,
        accountName: 'Updated Audit Test Account',
        accountNumber: updatedAccountNumber,
        instructions: 'Updated test instructions',
        active: true,
        displayOrder: 997
      }
    });
    assert.equal(auditAccountUpdate.response.status, 200, auditAccountUpdate.raw);
    auditFeed = await api('/api/admin/audit-logs?limit=100', { cookie });
    const accountUpdatedEvent = auditFeed.data.find(item => item.action === 'payment_account.updated' && item.entity_id === String(auditAccountId));
    assert.ok(accountUpdatedEvent, 'Updating a payment account should create an audit entry.');
    assert.equal(accountUpdatedEvent.before_state.account_name, 'Audit Test Account');
    assert.equal(accountUpdatedEvent.after_state.account_name, 'Updated Audit Test Account');
    assert.equal(accountUpdatedEvent.after_state.account_number_last4, updatedAccountNumber.slice(-4));
    assert.equal(Object.hasOwn(accountUpdatedEvent.after_state, 'account_number'), false);

    const customerOwnedOrder = await api('/api/customer/orders', {
      method: 'POST',
      cookie: customerCookie,
      body: {
        phone,
        serviceId,
        packageName: 'Integration Package',
        brief: 'Verify authenticated customer ownership and database-derived price.'
      }
    });
    assert.equal(customerOwnedOrder.response.status, 201, customerOwnedOrder.raw);
    orderCodes.push(customerOwnedOrder.data.order_code);
    const ownedOrderRow = await pool.query(
      'SELECT customer_id,price FROM orders WHERE order_code=$1',
      [customerOwnedOrder.data.order_code]
    );
    assert.equal(ownedOrderRow.rows[0].customer_id, customerId);
    assert.equal(Number(ownedOrderRow.rows[0].price), 12345);

    const mobileOwnedOrder = await api('/api/v1/customer/orders', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + customerToken },
      body: {
        phone,
        serviceId,
        packageName: 'Integration Package',
        brief: 'Verify versioned mobile customer order ownership and database-derived pricing.'
      }
    });
    assert.equal(mobileOwnedOrder.response.status, 201, mobileOwnedOrder.raw);
    orderCodes.push(mobileOwnedOrder.data.order_code);
    const mobileOrderDetail = await api('/api/v1/customer/orders/' + mobileOwnedOrder.data.order_code, {
      headers: { Authorization: 'Bearer ' + customerToken }
    });
    assert.equal(mobileOrderDetail.response.status, 200, mobileOrderDetail.raw);
    assert.equal(mobileOrderDetail.data.order_code, mobileOwnedOrder.data.order_code);
    const mobileOrderList = await api('/api/v1/customer/orders', {
      headers: { Authorization: 'Bearer ' + customerToken }
    });
    assert.equal(mobileOrderList.response.status, 200, mobileOrderList.raw);
    assert.ok(mobileOrderList.data.some(item => item.order_code === mobileOwnedOrder.data.order_code));

    const customerOrderList = await api('/api/customer/orders', { cookie: customerCookie });
    assert.equal(customerOrderList.response.status, 200);
    assert.ok(customerOrderList.data.some(item => item.order_code === customerOwnedOrder.data.order_code));
    const bearerOrderList = await api('/api/customer/orders', {
      headers: { Authorization: 'Bearer ' + customerToken }
    });
    assert.equal(bearerOrderList.response.status, 200, bearerOrderList.raw);
    assert.ok(bearerOrderList.data.some(item => item.order_code === customerOwnedOrder.data.order_code));

    const otherEmail = 'other-customer-' + suffix + '@example.invalid';
    const otherCustomer = await pool.query(
      'INSERT INTO customers(provider,provider_id,email,name) VALUES($1,$2,$3,$4) RETURNING id',
      ['google', 'other-' + suffix, otherEmail, 'Other CI Customer']
    );
    otherCustomerId = otherCustomer.rows[0].id;
    const otherSessionId = createSessionId();
    await pool.query(
      'INSERT INTO customer_sessions(id,customer_id,refresh_token_hash,expires_at) VALUES($1,$2,$3,now()+interval \'30 days\')',
      [otherSessionId, otherCustomerId, hashRefreshToken(createRefreshToken())]
    );
    const otherToken = jwt.sign(
      { customerId: otherCustomerId, provider: 'google', email: otherEmail, sessionId: otherSessionId },
      jwtSecret,
      { expiresIn: '15m' }
    );
    const otherCookie = 'hk_customer=' + encodeURIComponent(otherToken);
    assert.equal((await api('/api/customer/orders/' + customerOwnedOrder.data.order_code, { cookie: otherCookie })).response.status, 404);
    const otherOrderList = await api('/api/customer/orders', { cookie: otherCookie });
    assert.equal(otherOrderList.response.status, 200);
    assert.equal(otherOrderList.data.length, 0);

    const customerPayment = await api('/api/customer/orders/' + customerOwnedOrder.data.order_code + '/payment', {
      method: 'POST',
      cookie: customerCookie,
      body: {
        method,
        reference: 'CI-CUSTOMER-' + suffix,
        referenceLast6: '654321',
        paidDate: new Date().toISOString().slice(0, 10),
        paidTime: '12:35'
      }
    });
    assert.equal(customerPayment.response.status, 201, customerPayment.raw);
    const customerAdminPayments = await api('/api/admin/payments', { cookie });
    const customerPendingPayment = customerAdminPayments.data.find(item => item.order_code === customerOwnedOrder.data.order_code);
    assert.ok(customerPendingPayment);
    assert.equal(customerPendingPayment.status, 'pending');
    const customerManualReview = await api('/api/admin/payments/' + customerPendingPayment.id + '/review', {
      method: 'PATCH', cookie, body: { status: 'rejected', note: 'Customer API manual review test.' }
    });
    assert.equal(customerManualReview.response.status, 200, customerManualReview.raw);
    assert.equal(customerManualReview.data.status, 'rejected');

    const mobilePayment = await api('/api/v1/customer/orders/' + mobileOwnedOrder.data.order_code + '/payment-submissions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + customerToken },
      body: {
        method,
        reference: 'CI-MOBILE-' + suffix,
        referenceLast6: '765432',
        paidDate: new Date().toISOString().slice(0, 10),
        paidTime: '12:36'
      }
    });
    assert.equal(mobilePayment.response.status, 201, mobilePayment.raw);
    const mobilePendingPayments = await api('/api/admin/payments', { cookie });
    const mobilePendingPayment = mobilePendingPayments.data.find(item => item.order_code === mobileOwnedOrder.data.order_code);
    assert.ok(mobilePendingPayment);
    assert.equal(mobilePendingPayment.status, 'pending');
    const mobileManualReview = await api('/api/admin/payments/' + mobilePendingPayment.id + '/review', {
      method: 'PATCH', cookie, body: { status: 'rejected', note: 'Mobile payment remains manual.' }
    });
    assert.equal(mobileManualReview.response.status, 200, mobileManualReview.raw);
    assert.equal(mobileManualReview.data.status, 'rejected');

    const mobileSessionId = createSessionId();
    const mobileRefreshToken = createRefreshToken();
    await pool.query(
      'INSERT INTO customer_sessions(id,customer_id,refresh_token_hash,expires_at) VALUES($1,$2,$3,now()+interval \'30 days\')',
      [mobileSessionId, customerId, hashRefreshToken(mobileRefreshToken)]
    );
    const mobileRefresh = await api('/api/v1/auth/refresh', {
      method: 'POST', body: { refreshToken: mobileRefreshToken }
    });
    assert.equal(mobileRefresh.response.status, 200, mobileRefresh.raw);
    assert.ok(mobileRefresh.data.accessToken);
    assert.ok(mobileRefresh.data.refreshToken);
    assert.notEqual(mobileRefresh.data.refreshToken, mobileRefreshToken);
    const mobileClaims = jwt.verify(mobileRefresh.data.accessToken, jwtSecret, { algorithms: ['HS256'] });
    const mobileOldSession = await pool.query('SELECT revoked_at,replaced_by FROM customer_sessions WHERE id=$1', [mobileSessionId]);
    assert.ok(mobileOldSession.rows[0].revoked_at);
    assert.equal(mobileOldSession.rows[0].replaced_by, mobileClaims.sessionId);
    const mobileNewSession = await pool.query('SELECT refresh_token_hash,revoked_at FROM customer_sessions WHERE id=$1', [mobileClaims.sessionId]);
    assert.equal(mobileNewSession.rows[0].refresh_token_hash, hashRefreshToken(mobileRefresh.data.refreshToken));
    assert.equal(mobileNewSession.rows[0].revoked_at, null);
    const mobileLogout = await api('/api/v1/auth/logout', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + mobileRefresh.data.accessToken },
      body: { refreshToken: mobileRefresh.data.refreshToken }
    });
    assert.equal(mobileLogout.response.status, 200, mobileLogout.raw);
    const mobileLoggedOutSession = await pool.query('SELECT revoked_at FROM customer_sessions WHERE id=$1', [mobileClaims.sessionId]);
    assert.ok(mobileLoggedOutSession.rows[0].revoked_at);

    const replayedRefresh = await api('/api/customer/refresh', {
      method: 'POST',
      cookie: 'hk_customer_refresh=' + encodeURIComponent(customerRefreshToken)
    });
    assert.equal(replayedRefresh.response.status, 401);
    assert.equal((await api('/api/customer/me', { cookie: customerCookie })).response.status, 401);

    const order = await api('/api/orders', {
      method: 'POST',
      body: {
        customerName: 'CI Customer',
        phone,
        serviceId,
        serviceName: 'Tampered client service name',
        packageName: 'Integration Package',
        price: 1,
        brief: 'Confirm that the server uses the saved package price.'
      }
    });
    assert.equal(order.response.status, 201, order.raw);
    const code = order.data.order_code;
    assert.match(code, /^HK-[A-F0-9]{16}$/);
    orderCodes.push(code);
    const stored = await pool.query(
      'SELECT id, service_name, package_name, price FROM orders WHERE order_code = $1',
      [code]
    );
    assert.equal(stored.rowCount, 1);
    assert.equal(stored.rows[0].service_name, servicePayload.name);
    assert.equal(stored.rows[0].package_name, 'Integration Package');
    assert.equal(Number(stored.rows[0].price), 12345);

    const tracking = await api('/api/orders/' + code + '?phone=' + encodeURIComponent(phone));
    assert.equal(tracking.response.status, 200);
    assert.equal(tracking.data.payment_status, 'unpaid');
    assert.equal(Object.hasOwn(tracking.data, 'phone'), false);
    assert.equal((await api('/api/orders/' + code + '?phone=0000000000')).response.status, 404);

    const orderId = stored.rows[0].id;
    const premature = await api('/api/admin/orders/' + orderId + '/status', {
      method: 'PATCH', cookie, body: { status: 'approved' }
    });
    assert.equal(premature.response.status, 409);
    const reviewing = await api('/api/admin/orders/' + orderId + '/status', {
      method: 'PATCH', cookie, body: { status: 'reviewing' }
    });
    assert.equal(reviewing.response.status, 200, reviewing.raw);
    const orderAuditAfterReviewing = await api('/api/admin/audit-logs?limit=100', { cookie });
    assert.equal(orderAuditAfterReviewing.response.status, 200);
    assert.match(orderAuditAfterReviewing.response.headers.get('cache-control') || '', /private, no-store/i);
    const reviewingEvent = orderAuditAfterReviewing.data.find(item => item.action === 'order.status_changed' && item.entity_id === orderId);
    assert.ok(reviewingEvent, 'Order status change should create an audit entry.');
    assert.equal(reviewingEvent.admin_id, adminId);
    assert.equal(reviewingEvent.before_state.status, 'pending');
    assert.equal(reviewingEvent.after_state.status, 'reviewing');
    assert.equal(Object.hasOwn(reviewingEvent, 'phone'), false);
    const repeatedReviewing = await api('/api/admin/orders/' + orderId + '/status', { method: 'PATCH', cookie, body: { status: 'reviewing' } });
    assert.equal(repeatedReviewing.response.status, 200);
    assert.equal(repeatedReviewing.data.unchanged, true);
    const auditAfterNoop = await api('/api/admin/audit-logs?limit=100', { cookie });
    assert.equal(auditAfterNoop.data.filter(item => item.action === 'order.status_changed' && item.entity_id === orderId).length, 1);

    const paymentSubmit = await submitPayment(code, method, 'CI-' + suffix, 'data:image/png;base64,' + pngFixture);
    assert.equal(paymentSubmit.response.status, 201, paymentSubmit.raw);
    const unpaidReview = await pool.query('SELECT payment_status FROM orders WHERE order_code = $1', [code]);
    assert.equal(unpaidReview.rows[0].payment_status, 'submitted');

    const adminPayments = await api('/api/admin/payments', { cookie });
    assert.equal(adminPayments.response.status, 200);
    const payment = adminPayments.data.find(item => item.order_code === code);
    assert.ok(payment);
    assert.equal(payment.has_receipt, true);
    assert.equal(Object.hasOwn(payment, 'receipt_data'), false);

    const deniedReceipt = await fetch(base + '/api/admin/payments/' + payment.id + '/receipt');
    assert.equal(deniedReceipt.status, 401);
    const receipt = await fetch(base + '/api/admin/payments/' + payment.id + '/receipt', {
      headers: { Cookie: cookie }
    });
    assert.equal(receipt.status, 200);
    assert.match(receipt.headers.get('content-type') || '', /^image\/png/);
    assert.match(receipt.headers.get('cache-control') || '', /private, no-store/);
    const receiptBytes = Buffer.from(await receipt.arrayBuffer());
    assert.deepEqual(receiptBytes.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

    const beforePaymentReview = await api('/api/admin/orders/' + orderId + '/status', {
      method: 'PATCH', cookie, body: { status: 'approved' }
    });
    assert.equal(beforePaymentReview.response.status, 409);

    const paymentApproval = await api('/api/admin/payments/' + payment.id + '/review', {
      method: 'PATCH', cookie,
      body: { status: 'approved', note: 'Manual approval integration test.' }
    });
    assert.equal(paymentApproval.response.status, 200, paymentApproval.raw);
    assert.equal(paymentApproval.data.status, 'approved');
    const paymentAuditResponse = await api('/api/admin/audit-logs?limit=100', { cookie });
    const paymentApprovalEvent = paymentAuditResponse.data.find(item => item.action === 'payment.reviewed' && item.entity_id === String(payment.id));
    assert.ok(paymentApprovalEvent, 'Payment review should create an audit entry.');
    assert.equal(paymentApprovalEvent.admin_id, adminId);
    assert.equal(paymentApprovalEvent.before_state.status, 'pending');
    assert.equal(paymentApprovalEvent.before_state.order_payment_status, 'submitted');
    assert.equal(paymentApprovalEvent.after_state.status, 'approved');
    assert.equal(paymentApprovalEvent.after_state.order_payment_status, 'paid');
    assert.equal(paymentApprovalEvent.note, 'Manual approval integration test.');
    assert.equal(Object.hasOwn(paymentApprovalEvent, 'reference'), false);
    assert.equal(Object.hasOwn(paymentApprovalEvent, 'receipt_data'), false);

    const approved = await api('/api/admin/orders/' + orderId + '/status', {
      method: 'PATCH', cookie, body: { status: 'approved' }
    });
    assert.equal(approved.response.status, 200, approved.raw);
    const completed = await api('/api/admin/orders/' + orderId + '/status', {
      method: 'PATCH', cookie, body: { status: 'completed' }
    });
    assert.equal(completed.response.status, 200, completed.raw);
    const terminal = await api('/api/admin/orders/' + orderId + '/status', {
      method: 'PATCH', cookie, body: { status: 'pending' }
    });
    assert.equal(terminal.response.status, 409);

    const completedTracking = await api('/api/orders/' + code + '?phone=' + encodeURIComponent(phone));
    assert.equal(completedTracking.data.status, 'completed');
    assert.equal(completedTracking.data.payment_status, 'paid');
    const completedAuditResponse = await api('/api/admin/audit-logs?limit=100', { cookie });
    assert.ok(completedAuditResponse.data.some(item => item.action === 'order.status_changed' && item.entity_id === orderId && item.after_state.status === 'completed'));

    const secondOrder = await api('/api/orders', {
      method: 'POST',
      body: {
        customerName: 'CI Customer', phone, serviceId,
        serviceName: servicePayload.name, packageName: 'Integration Package',
        brief: 'Verify payment rejection and resubmission.'
      }
    });
    assert.equal(secondOrder.response.status, 201, secondOrder.raw);
    orderCodes.push(secondOrder.data.order_code);
    const firstAttempt = await submitPayment(secondOrder.data.order_code, method, 'CI-REJECT-' + suffix);
    assert.equal(firstAttempt.response.status, 201, firstAttempt.raw);
    const list = await api('/api/admin/payments', { cookie });
    const secondPayment = list.data.find(item => item.order_code === secondOrder.data.order_code);
    assert.ok(secondPayment);

    const rejected = await api('/api/admin/payments/' + secondPayment.id + '/review', {
      method: 'PATCH', cookie, body: { status: 'rejected', note: 'Test rejection.' }
    });
    assert.equal(rejected.response.status, 200, rejected.raw);
    const rejectedAuditResponse = await api('/api/admin/audit-logs?limit=100', { cookie });
    const rejectedPaymentEvent = rejectedAuditResponse.data.find(item => item.action === 'payment.reviewed' && item.entity_id === String(secondPayment.id));
    assert.ok(rejectedPaymentEvent);
    assert.equal(rejectedPaymentEvent.after_state.status, 'rejected');
    assert.equal(rejectedPaymentEvent.after_state.order_payment_status, 'rejected');
    const rejectedOrder = await pool.query('SELECT payment_status FROM orders WHERE order_code = $1', [secondOrder.data.order_code]);
    assert.equal(rejectedOrder.rows[0].payment_status, 'rejected');

    const retry = await submitPayment(secondOrder.data.order_code, method, 'CI-RETRY-' + suffix);
    assert.equal(retry.response.status, 201, retry.raw);
    const duplicatePending = await submitPayment(secondOrder.data.order_code, method, 'CI-DUP-' + suffix);
    assert.equal(duplicatePending.response.status, 409);

    const retryList = await api('/api/admin/payments', { cookie });
    const retryPayment = retryList.data.find(item => item.order_code === secondOrder.data.order_code && item.status === 'pending');
    assert.ok(retryPayment);
    const finalReject = await api('/api/admin/payments/' + retryPayment.id + '/review', {
      method: 'PATCH', cookie, body: { status: 'rejected', note: 'Close integration test.' }
    });
    assert.equal(finalReject.response.status, 200, finalReject.raw);

    const accountDisable = await api('/api/admin/payment-accounts/' + auditAccountId, {
      method: 'DELETE', cookie
    });
    assert.equal(accountDisable.response.status, 200, accountDisable.raw);
    const repeatedAccountDisable = await api('/api/admin/payment-accounts/' + auditAccountId, {
      method: 'DELETE', cookie
    });
    assert.equal(repeatedAccountDisable.response.status, 200);
    assert.equal(repeatedAccountDisable.data.unchanged, true);

    const serviceDisable = await api('/api/admin/services/' + serviceId, {
      method: 'DELETE', cookie
    });
    assert.equal(serviceDisable.response.status, 200, serviceDisable.raw);
    const repeatedServiceDisable = await api('/api/admin/services/' + serviceId, {
      method: 'DELETE', cookie
    });
    assert.equal(repeatedServiceDisable.response.status, 200);
    assert.equal(repeatedServiceDisable.data.unchanged, true);

    auditFeed = await api('/api/admin/audit-logs?limit=100', { cookie });
    const accountDisabledEvent = auditFeed.data.find(item => item.action === 'payment_account.disabled' && item.entity_id === String(auditAccountId));
    assert.ok(accountDisabledEvent, 'Disabling a payment account should create an audit entry.');
    assert.equal(accountDisabledEvent.before_state.active, true);
    assert.equal(accountDisabledEvent.after_state.active, false);
    assert.equal(Object.hasOwn(accountDisabledEvent.after_state, 'account_number'), false);
    const serviceDisabledEvents = auditFeed.data.filter(item => item.action === 'service.disabled' && item.entity_id === String(serviceId));
    assert.equal(serviceDisabledEvents.length, 1, 'Repeated service deactivation should be idempotent.');

    const immutableAuditRows = await pool.query(
      'SELECT id FROM admin_audit_logs WHERE admin_id = $1 ORDER BY id LIMIT 1',
      [adminId]
    );
    assert.ok(immutableAuditRows.rows[0], 'The runtime migration should retain admin audit entries.');
    const immutableAuditId = immutableAuditRows.rows[0].id;
    await assert.rejects(
      pool.query("UPDATE admin_audit_logs SET note = 'tampered' WHERE id = $1", [immutableAuditId]),
      /admin_audit_logs is append-only/
    );
    await assert.rejects(
      pool.query('DELETE FROM admin_audit_logs WHERE id = $1', [immutableAuditId]),
      /admin_audit_logs is append-only/
    );
    await assert.rejects(
      pool.query('TRUNCATE TABLE admin_audit_logs'),
      /admin_audit_logs is append-only/
    );
    await assert.rejects(
      pool.query('DELETE FROM admins WHERE id = $1', [adminId]),
      /admin_audit_logs_admin_id_fkey/
    );

    const logout = await api('/api/admin/logout', { method: 'POST', cookie });
    assert.equal(logout.response.status, 200);
    assert.match(logout.response.headers.get('set-cookie') || '', /Max-Age=0/i);
    assert.equal((await api('/api/admin/me')).response.status, 401);
  } finally {
    await stopProcess(child);
    try {
      if (originalSiteSettings) {
        await pool.query('DELETE FROM site_settings WHERE key=ANY($1::text[])', [siteSettingKeys]);
        for (const setting of originalSiteSettings) await pool.query('INSERT INTO site_settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()', [setting.key, setting.value]);
      }
      if (orderCodes.length) await pool.query('DELETE FROM orders WHERE order_code = ANY($1::text[])', [orderCodes]);
      if (otherCustomerId) await pool.query('DELETE FROM customers WHERE id = $1', [otherCustomerId]);
      if (customerId) await pool.query('DELETE FROM customers WHERE id = $1', [customerId]);
      if (serviceId) await pool.query('DELETE FROM services WHERE id = $1', [serviceId]);
      if (createdAccountId) await pool.query('DELETE FROM payment_accounts WHERE id = $1', [createdAccountId]);
      if (auditAccountId) await pool.query('DELETE FROM payment_accounts WHERE id = $1', [auditAccountId]);
      // Audit history is append-only; retain this synthetic admin identity in the disposable test database.
    } catch {
      // The CI database is disposable; cleanup must never target a non-test database.
    }
    await pool.end();
  }
});
