// tests/api.test.js
// Run: node tests/api.test.js  (make sure server is running first)
'use strict';

const BASE = 'http://localhost:3001/api';
const TEST_EMAIL = `test_${Date.now()}@momente.test`;
const TEST_PASS  = 'testpass123';
let token = null, configId = null, cartItemId = null;

let passed = 0, failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  \x1b[32m✓\x1b[0m ${name}`);
    passed++;
  } catch(e) {
    console.log(`  \x1b[31m✕\x1b[0m ${name}`);
    console.log(`    \x1b[2m${e.message}\x1b[0m`);
    failed++;
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

async function req(method, path, body, tok) {
  const headers = { 'Content-Type':'application/json', 'X-Session-Id':'test-session-123' };
  if (tok) headers['Authorization'] = 'Bearer ' + tok;
  const res = await fetch(BASE + path, {
    method, headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

(async () => {
  console.log('\n\x1b[36m  Momente API Tests\x1b[0m\n');

  await test('GET /health returns 200', async () => {
    const { status, data } = await req('GET', '/health');
    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.status === 'ok', 'Expected status: ok');
  });

  await test('GET /products/dials returns array', async () => {
    const { status, data } = await req('GET', '/products/dials');
    assert(status === 200);
    assert(Array.isArray(data), 'Expected array');
    assert(data.length > 0, 'Expected at least 1 dial');
    assert(data[0].id, 'Expected id field');
    assert(typeof data[0].price === 'number', 'Expected numeric price');
  });

  await test('GET /products/cases returns array', async () => {
    const { status, data } = await req('GET', '/products/cases');
    assert(status === 200);
    assert(Array.isArray(data) && data.length > 0);
  });

  await test('POST /auth/register creates user', async () => {
    const { status, data } = await req('POST', '/auth/register', {
      email: TEST_EMAIL, password: TEST_PASS, name: 'Test User'
    });
    assert(status === 201, `Expected 201, got ${status}: ${data.error||''}`);
    assert(data.token, 'Expected token');
    assert(data.user.email === TEST_EMAIL);
    token = data.token;
  });

  await test('POST /auth/register rejects duplicate email', async () => {
    const { status } = await req('POST', '/auth/register', {
      email: TEST_EMAIL, password: TEST_PASS, name: 'Duplicate'
    });
    assert(status === 409, `Expected 409, got ${status}`);
  });

  await test('POST /auth/login returns JWT', async () => {
    const { status, data } = await req('POST', '/auth/login', {
      email: TEST_EMAIL, password: TEST_PASS
    });
    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.token, 'Expected token');
    token = data.token;
  });

  await test('POST /auth/login rejects wrong password', async () => {
    const { status } = await req('POST', '/auth/login', {
      email: TEST_EMAIL, password: 'wrongpassword'
    });
    assert(status === 401, `Expected 401, got ${status}`);
  });

  await test('GET /auth/me returns user profile', async () => {
    const { status, data } = await req('GET', '/auth/me', null, token);
    assert(status === 200);
    assert(data.email === TEST_EMAIL);
    assert(data.role === 'customer');
  });

  await test('GET /auth/me rejects unauthenticated', async () => {
    const { status } = await req('GET', '/auth/me');
    assert(status === 401);
  });

  await test('POST /configurations saves a build', async () => {
    const { status, data } = await req('POST', '/configurations', {
      dial_id: 'Purple_Diver', case_id: 'GMT_Batman',
      hands: 'Baton Silver', strap: 'Black Leather', size: '40mm',
      name: 'Test Build'
    }, token);
    assert(status === 201, `Expected 201, got ${status}: ${data.error||''}`);
    assert(data.id, 'Expected config id');
    assert(typeof data.total_price === 'number', 'Expected numeric total');
    assert(data.total_price > 0, 'Total should be > 0');
    configId = data.id;
  });

  await test('POST /configurations works as guest', async () => {
    const { status, data } = await req('POST', '/configurations', {
      dial_id: 'Teal_Wave', case_id: 'GMT_Pepsi',
      hands: 'Sword Gold', strap: 'NATO Olive', size: '36mm'
    });
    assert(status === 201, `Expected 201, got ${status}: ${data.error||''}`);
    assert(data.id);
  });

  await test('GET /configurations returns saved builds', async () => {
    const { status, data } = await req('GET', '/configurations', null, token);
    assert(status === 200);
    assert(Array.isArray(data));
    assert(data.some(c => c.id === configId), 'Should contain saved config');
  });

  await test('POST /cart adds item', async () => {
    const { status, data } = await req('POST', '/cart', {
      configuration_id: configId
    }, token);
    assert(status === 201, `Expected 201, got ${status}: ${data.error||''}`);
    assert(data.cart_item_id, 'Expected cart_item_id');
    cartItemId = data.cart_item_id;
  });

  await test('GET /cart returns items', async () => {
    const { status, data } = await req('GET', '/cart', null, token);
    assert(status === 200);
    assert(data.items.length > 0, 'Cart should have items');
    assert(data.total > 0, 'Total should be > 0');
    assert(data.count > 0, 'Count should be > 0');
  });

  await test('PUT /cart/:id updates quantity', async () => {
    const { status } = await req('PUT', `/cart/${cartItemId}`, { quantity: 2 }, token);
    assert(status === 200);
  });

  await test('DELETE /configurations/:id deletes', async () => {
    const { status } = await req('DELETE', `/configurations/${configId}`, null, token);
    assert(status === 200);
  });

  await test('POST /ar/session logs AR event', async () => {
    const { status } = await req('POST', '/ar/session', {
      dial_id: 'Purple_Diver', case_id: 'GMT_Batman',
      duration_s: 45, session_id: 'test-session-123'
    });
    assert(status === 201);
  });

  // Summary
  const total = passed + failed;
  console.log(`\n  ${passed}/${total} tests passed  ${failed > 0 ? '\x1b[31m' : '\x1b[32m'}${failed === 0 ? '✓ All passing' : `${failed} failing`}\x1b[0m\n`);
  process.exit(failed > 0 ? 1 : 0);
})();
