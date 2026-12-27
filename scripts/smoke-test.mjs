/**
 * Planet Bloom API Smoke Test Suite
 * Runs against the running Express server (default: http://127.0.0.1:3000)
 * Usage: node scripts/smoke-test.mjs
 */

const BASE = process.env.API_BASE || 'http://127.0.0.1:3000';

let passed = 0;
let failed = 0;

function assert(cond, label, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`PASS  ${label}`);
  } else {
    failed += 1;
    console.error(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, headers: res.headers, body };
}

async function main() {
  console.log(`Testing Planet Bloom API at ${BASE}\n`);

  // 1. Health & security headers
  const health = await req('/api/health');
  assert(health.status === 200 && health.body?.ok === true, 'GET /api/health returns 200 ok');
  assert(
    health.headers.get('x-content-type-options') === 'nosniff',
    'Security header X-Content-Type-Options: nosniff present',
  );
  assert(!health.headers.get('x-powered-by'), 'X-Powered-By header disabled');

  // 2. Local Raghurampur nursery pincode
  const pinLocal = await req('/api/pincode/721101');
  assert(
    pinLocal.status === 200 && pinLocal.body?.serviceable === true && pinLocal.body?.codAvailable === true,
    'GET /api/pincode/721101 returns local nursery serviceable + COD',
    JSON.stringify(pinLocal.body),
  );

  // 3. Invalid pincode
  const pinBad = await req('/api/pincode/00000');
  assert(
    pinBad.status === 400 || pinBad.body?.serviceable === false,
    'GET /api/pincode/00000 rejects invalid pincode',
    `status=${pinBad.status} body=${JSON.stringify(pinBad.body)}`,
  );

  // 4. Authoritative quote calculation + coupon BLOOM15
  const quote = await req('/api/pricing/quote', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ plantId: 'monstera-deliciosa', potStyle: 'Cream Ceramic', quantity: 2 }],
      couponCode: 'BLOOM15',
    }),
  });
  assert(
    quote.status === 200 &&
      quote.body?.grandTotal === quote.body?.subtotal - quote.body?.couponDiscount + quote.body?.deliveryFee &&
      typeof quote.body?.quoteSignature === 'string' &&
      quote.body.quoteSignature.length > 10,
    'POST /api/pricing/quote returns consistent total + HMAC signature',
    JSON.stringify(quote.body),
  );

  // 5. Reject tampered quote signature on order verify
  const tamper = await req('/api/orders/verify', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ plantId: 'monstera-deliciosa', potStyle: 'Cream Ceramic', quantity: 2 }],
      couponCode: 'BLOOM15',
      paymentMethod: 'UPI',
      address: {
        fullName: 'Smoke Tester',
        phone: '9876543210',
        pincode: '721101',
        city: 'Raghurampur',
        street: 'QQQP+78F Raghurampur',
      },
      quoteSignature: 'tampered_invalid_signature',
      quoteExpiresAt: quote.body?.quoteExpiresAt,
    }),
  });
  assert(
    tamper.status === 409 || tamper.status === 400,
    'POST /api/orders/verify rejects tampered quoteSignature',
    `status=${tamper.status} body=${JSON.stringify(tamper.body)}`,
  );

  // 6. Reject COD on non-COD / unserviceable pincode 999999
  const codReject = await req('/api/orders/verify', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ plantId: 'monstera-deliciosa', potStyle: 'Terracotta', quantity: 1 }],
      paymentMethod: 'COD',
      address: {
        fullName: 'Smoke Tester',
        phone: '9876543210',
        pincode: '999999',
        city: 'Test',
        street: 'Test Street',
      },
    }),
  });
  assert(
    codReject.status === 400,
    'POST /api/orders/verify rejects COD on 999999',
    `status=${codReject.status} body=${JSON.stringify(codReject.body)}`,
  );

  // 7. Valid order verify with real HMAC signature
  const validOrder = await req('/api/orders/verify', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ plantId: 'monstera-deliciosa', potStyle: 'Cream Ceramic', quantity: 2 }],
      couponCode: 'BLOOM15',
      paymentMethod: 'UPI',
      address: {
        fullName: 'Smoke Tester',
        phone: '9876543210',
        pincode: '721101',
        city: 'Raghurampur',
        street: 'QQQP+78F Raghurampur',
      },
      quoteSignature: quote.body?.quoteSignature,
      quoteExpiresAt: quote.body?.quoteExpiresAt,
    }),
  });
  assert(
    validOrder.status === 200 && validOrder.body?.verified === true && validOrder.body?.mode,
    'POST /api/orders/verify accepts valid signed quote',
    `status=${validOrder.status} body=${JSON.stringify(validOrder.body)}`,
  );

  // 8. Demo-test Razorpay order endpoint (server computes amountPaise from items)
  const rzp = await req('/api/payments/razorpay/order', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ plantId: 'monstera-deliciosa', potStyle: 'Terracotta', quantity: 1 }],
    }),
  });
  assert(
    rzp.status === 200 && rzp.body?.mode && typeof rzp.body?.amountPaise === 'number' && rzp.body.amountPaise > 0,
    'POST /api/payments/razorpay/order computes server amountPaise safely',
    `status=${rzp.status} body=${JSON.stringify(rzp.body)}`,
  );

  // 9. Unknown API route returns JSON 404
  const notFound = await req('/api/this-route-does-not-exist');
  assert(
    notFound.status === 404 && typeof notFound.body?.error === 'string',
    'GET /api/unknown returns JSON 404',
    `status=${notFound.status}`,
  );

  // 10. Client error logging endpoint
  const errLog = await req('/api/client-error', {
    method: 'POST',
    body: JSON.stringify({ event: 'smoke_test', message: 'Synthetic test event' }),
  });
  assert(errLog.status === 200 || errLog.status === 204, 'POST /api/client-error accepts report');

  console.log(`\nSummary: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Smoke test crashed:', err);
  process.exit(1);
});
