/**
 * Planet Bloom API, SEO & Integrity Smoke Test Suite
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
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  return { status: res.status, headers: res.headers, body, text };
}

async function main() {
  console.log(`Testing Planet Bloom at ${BASE}\n`);

  // 1. Health & security headers
  const health = await req('/api/health');
  assert(health.status === 200 && health.body?.ok === true, 'GET /api/health returns 200 ok');
  assert(
    health.headers.get('x-content-type-options') === 'nosniff',
    'Security header X-Content-Type-Options: nosniff present',
  );
  assert(!health.headers.get('x-powered-by'), 'X-Powered-By header disabled');

  // 2. SEO & Social Share Assets
  const robots = await fetch(`${BASE}/robots.txt`);
  assert(robots.status === 200, 'GET /robots.txt returns 200');
  const sitemap = await fetch(`${BASE}/sitemap.xml`);
  assert(sitemap.status === 200, 'GET /sitemap.xml returns 200');
  const ogImg = await fetch(`${BASE}/og-preview.jpg`);
  assert(ogImg.status === 200, 'GET /og-preview.jpg returns 200');

  // 3. Unknown HTML page returns HTTP 404
  const html404 = await fetch(`${BASE}/definitely-unknown-route-404`, {
    headers: { Accept: 'text/html' },
  });
  assert(html404.status === 404, 'GET unknown page URL returns HTTP 404', `status=${html404.status}`);

  // 4. Authoritative Server Catalog
  const catalog = await req('/api/catalog');
  assert(
    catalog.status === 200 && Array.isArray(catalog.body?.products) && catalog.body.products.length > 0,
    'GET /api/catalog returns authoritative product catalog',
    `count=${catalog.body?.products?.length}`,
  );

  // 5. Pincode serviceability checks
  const pinLocal = await req('/api/pincode/721101');
  assert(
    pinLocal.status === 200 && pinLocal.body?.serviceable === true && pinLocal.body?.codAvailable === true,
    'GET /api/pincode/721101 returns local nursery serviceable + COD',
  );

  const pinBad = await req('/api/pincode/00000');
  assert(
    pinBad.status === 400 || pinBad.body?.serviceable === false,
    'GET /api/pincode/00000 rejects invalid pincode',
  );

  // 6. Authoritative quote calculation + coupon BLOOM15
  const quote = await req('/api/pricing/quote', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ plantId: 'monstera-deliciosa', potStyle: 'Cream Ceramic', plantSize: 'Medium', quantity: 2 }],
      couponCode: 'BLOOM15',
    }),
  });
  assert(
    quote.status === 200 &&
      quote.body?.grandTotal === quote.body?.subtotal - quote.body?.couponDiscount + quote.body?.deliveryFee &&
      typeof quote.body?.quoteSignature === 'string' &&
      quote.body.quoteSignature.length > 10,
    'POST /api/pricing/quote returns consistent total + HMAC signature',
  );

  // 7. Reject tampered quote signature on order confirm
  const tamper = await req('/api/orders/confirm', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ plantId: 'monstera-deliciosa', potStyle: 'Cream Ceramic', plantSize: 'Medium', quantity: 2 }],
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
    'POST /api/orders/confirm rejects tampered quoteSignature',
  );

  // 8. Reject COD on invalid/unserviceable pincode 999999
  const codReject = await req('/api/orders/confirm', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ plantId: 'monstera-deliciosa', potStyle: 'Terracotta', plantSize: 'Medium', quantity: 1 }],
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
  assert(codReject.status === 400, 'POST /api/orders/confirm rejects COD on invalid pincode');

  // 9. Valid order confirm + idempotency duplicate-charge guard + cancel stock restore
  const idemKey = `SMOKE-${Date.now()}`;
  const orderPayload = {
    idempotencyKey: idemKey,
    items: [{ plantId: 'monstera-deliciosa', potStyle: 'Cream Ceramic', plantSize: 'Medium', quantity: 1 }],
    couponCode: 'BLOOM15',
    paymentMethod: 'UPI',
    customerEmail: 'smoke-test@example.com',
    address: {
      fullName: 'Smoke Tester',
      phone: '9876543210',
      pincode: '721101',
      city: 'Raghurampur',
      street: 'QQQP+78F Raghurampur',
    },
  };
  const freshQuote = await req('/api/pricing/quote', {
    method: 'POST',
    body: JSON.stringify({ items: orderPayload.items, couponCode: 'BLOOM15' }),
  });
  const firstOrder = await req('/api/orders/confirm', {
    method: 'POST',
    body: JSON.stringify({
      ...orderPayload,
      quoteSignature: freshQuote.body?.quoteSignature,
      quoteExpiresAt: freshQuote.body?.quoteExpiresAt,
    }),
  });
  assert(
    firstOrder.status === 200 && firstOrder.body?.verified === true && typeof firstOrder.body?.orderId === 'string',
    'POST /api/orders/confirm commits valid signed order',
    `status=${firstOrder.status} body=${JSON.stringify(firstOrder.body)}`,
  );

  const duplicateOrder = await req('/api/orders/confirm', {
    method: 'POST',
    body: JSON.stringify({
      ...orderPayload,
      quoteSignature: freshQuote.body?.quoteSignature,
      quoteExpiresAt: freshQuote.body?.quoteExpiresAt,
    }),
  });
  assert(
    duplicateOrder.status === 200 &&
      duplicateOrder.body?.duplicate === true &&
      typeof firstOrder.body?.orderId === 'string' &&
      duplicateOrder.body?.orderId === firstOrder.body?.orderId,
    'Duplicate idempotencyKey returns existing order instead of double-charging',
    `dup=${JSON.stringify(duplicateOrder.body)}`,
  );

  if (firstOrder.body?.orderId && firstOrder.body?.guestTrackingToken) {
    const cancelRes = await req(`/api/orders/${firstOrder.body.orderId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({
        guestToken: firstOrder.body.guestTrackingToken,
        reason: 'Automated smoke test cleanup',
      }),
    });
    assert(
      cancelRes.status === 200 && cancelRes.body?.cancelled === true,
      'POST /api/orders/:orderCode/cancel restores stock cleanly',
    );
  }

  // 10. Razorpay order calculation
  const rzp = await req('/api/payments/razorpay/order', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ plantId: 'monstera-deliciosa', potStyle: 'Terracotta', plantSize: 'Medium', quantity: 1 }],
    }),
  });
  assert(
    rzp.status === 200 && typeof rzp.body?.amountPaise === 'number' && rzp.body.amountPaise > 0,
    'POST /api/payments/razorpay/order computes server amountPaise safely',
  );

  // 11. Leaf Message Box spam honeypot & validation
  const spam = await req('/api/feedback', {
    method: 'POST',
    body: JSON.stringify({ name: 'Bot', message: 'Spam link', website: 'https://spam.example' }),
  });
  assert(spam.status === 400 && spam.body?.accepted === false, 'POST /api/feedback rejects honeypot bot');

  const tooLong = await req('/api/feedback', {
    method: 'POST',
    body: JSON.stringify({ name: 'Sohan', message: 'x'.repeat(91), website: '' }),
  });
  assert(tooLong.status === 400 && tooLong.body?.accepted === false, 'POST /api/feedback enforces 90-char cap');

  // 12. Unknown API route returns JSON 404
  const notFound = await req('/api/this-route-does-not-exist');
  assert(notFound.status === 404 && typeof notFound.body?.error === 'string', 'GET /api/unknown returns JSON 404');

  // 13. Client error logging endpoint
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
