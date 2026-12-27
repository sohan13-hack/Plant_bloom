import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { calculateAuthoritativeQuote, lookupIndianPincode } from './server/catalog';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createJournalEntryForUid,
  deleteJournalEntryForUid,
  getGmailLogsForUid,
  getJournalEntriesForFirebaseUid,
  getOrCreateUser,
  recordGmailLogForUid,
} from './src/db/users.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral fallback avoids committing or hardcoding any signing secret in code.
const QUOTE_SECRET = process.env.QUOTE_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');
const RAZORPAY_KEY_ID = (process.env.RAZORPAY_KEY_ID || '').trim();
const RAZORPAY_KEY_SECRET = (process.env.RAZORPAY_KEY_SECRET || '').trim();
const RAZORPAY_CONFIGURED = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);

const QUOTE_TTL_MS = 15 * 60 * 1000;

function safeStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  // Strip control characters to prevent log injection
  return val.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

function signQuotePayload(payload: {
  items: { plantId: string; potStyle: string; quantity: number }[];
  couponCode: string | null;
  grandTotal: number;
  expiresAt: number;
}): string {
  const canonical = JSON.stringify({
    items: payload.items,
    couponCode: payload.couponCode,
    grandTotal: payload.grandTotal,
    expiresAt: payload.expiresAt,
  });
  return crypto.createHmac('sha256', QUOTE_SECRET).update(canonical).digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || a.length === 0) {
    return false;
  }
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

function generateServerOrderCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  const suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  return `PB-${suffix}`;
}

// Lightweight sliding-window in-memory rate limiter (zero paid services)
const rateBuckets = new Map<string, number[]>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) ?? []).filter((t) => now - t < windowMs);
    if (hits.length >= maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      res.status(429).json({ error: 'Too many requests. Please try again in a moment.' });
      return;
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    if (rateBuckets.size > 5000) {
      for (const [k, arr] of rateBuckets.entries()) {
        if (arr.every((t) => now - t >= windowMs)) rateBuckets.delete(k);
      }
    }
    next();
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Baseline HTTP security headers (omit X-Frame-Options so AI Studio preview iframe works)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self), payment=()');
    next();
  });

  // Health & public non-secret capability info
  app.get('/api/health', rateLimit(60, 60_000), (_req, res) => {
    res.json({
      ok: true,
      razorpayConfigured: RAZORPAY_CONFIGURED,
      paymentMode: RAZORPAY_CONFIGURED ? 'razorpay-test' : 'demo-test',
    });
  });

  // Structured Indian pincode serviceability lookup
  app.get('/api/pincode/:code', rateLimit(60, 60_000), (req, res) => {
    const code = safeStr(String(req.params.code ?? ''), 10);
    const result = lookupIndianPincode(code);
    res.status(result.serviceable || code.length === 6 ? 200 : 400).json(result);
  });

  // Server-authoritative cart pricing, coupon & stock quote
  app.post('/api/pricing/quote', rateLimit(40, 60_000), (req, res) => {
    const { items, couponCode } = (req.body ?? {}) as Record<string, unknown>;
    const computed = calculateAuthoritativeQuote(items, couponCode);
    if (!computed.ok) {
      res.status(400).json({ error: computed.error });
      return;
    }
    const expiresAt = Date.now() + QUOTE_TTL_MS;
    const signature = signQuotePayload({
      items: computed.quote.items.map((i) => ({
        plantId: i.plantId,
        potStyle: i.potStyle,
        quantity: i.quantity,
      })),
      couponCode: computed.quote.couponCode,
      grandTotal: computed.quote.grandTotal,
      expiresAt,
    });
    res.json({
      ...computed.quote,
      quoteExpiresAt: expiresAt,
      quoteSignature: signature,
    });
  });

  // Server-side order validation (recomputes prices, coupons, stock & pincode)
  app.post('/api/orders/verify', rateLimit(15, 60_000), (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const computed = calculateAuthoritativeQuote(body.items, body.couponCode);
    if (!computed.ok) {
      res.status(400).json({ error: computed.error });
      return;
    }

    const paymentMethod = safeStr(body.paymentMethod, 10);
    if (!['UPI', 'Card', 'COD'].includes(paymentMethod)) {
      res.status(400).json({ error: 'Invalid payment method.' });
      return;
    }

    const rawAddr = (body.address ?? {}) as Record<string, unknown>;
    const fullName = safeStr(rawAddr.fullName, 80);
    const phone = safeStr(rawAddr.phone, 20);
    const pincode = safeStr(rawAddr.pincode, 6);
    const city = safeStr(rawAddr.city, 100);
    const street = safeStr(rawAddr.street, 200);

    if (!fullName || phone.length < 6 || !city || !street) {
      res.status(400).json({ error: 'Please complete all delivery address fields.' });
      return;
    }
    const pinInfo = lookupIndianPincode(pincode);
    if (!pinInfo.serviceable) {
      res.status(400).json({ error: pinInfo.message });
      return;
    }
    if (paymentMethod === 'COD' && !pinInfo.codAvailable) {
      res.status(400).json({ error: `Cash on Delivery is unavailable for ${pincode}.` });
      return;
    }

    // Optional quote signature verification
    if (typeof body.quoteSignature === 'string' && typeof body.quoteExpiresAt === 'number') {
      const expiresAt = body.quoteExpiresAt;
      if (Date.now() > expiresAt) {
        res.status(409).json({ error: 'Your price quote expired. Please review totals and try again.' });
        return;
      }
      const expected = signQuotePayload({
        items: computed.quote.items.map((i) => ({
          plantId: i.plantId,
          potStyle: i.potStyle,
          quantity: i.quantity,
        })),
        couponCode: computed.quote.couponCode,
        grandTotal: computed.quote.grandTotal,
        expiresAt,
      });
      if (!timingSafeHexEqual(expected, body.quoteSignature)) {
        res.status(409).json({ error: 'Cart pricing mismatch detected. Totals have been refreshed.' });
        return;
      }
    }

    const orderId = generateServerOrderCode();
    res.json({
      verified: true,
      mode: RAZORPAY_CONFIGURED ? 'razorpay-test' : 'demo-test',
      orderId,
      createdAt: new Date().toISOString(),
      quote: computed.quote,
      address: { fullName, phone, pincode, city, street },
      paymentMethod,
      deliveryEstimate: pinInfo.etaDays,
    });
  });

  // Optional Razorpay Test-Mode order creation (only active when env vars are set)
  app.post('/api/payments/razorpay/order', rateLimit(15, 60_000), async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const computed = calculateAuthoritativeQuote(body.items, body.couponCode);
    if (!computed.ok) {
      res.status(400).json({ error: computed.error });
      return;
    }
    if (!RAZORPAY_CONFIGURED) {
      res.json({
        configured: false,
        mode: 'demo-test',
        amountPaise: computed.quote.grandTotal * 100,
        currency: 'INR',
        message: 'Razorpay test keys are not configured. Continuing in explicit demo/test mode.',
      });
      return;
    }

    try {
      const authHeader = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: computed.quote.grandTotal * 100,
          currency: 'INR',
          receipt: generateServerOrderCode(),
        }),
      });
      if (!rzpRes.ok) {
        console.error('[razorpay] order create failed:', rzpRes.status);
        res.status(502).json({ error: 'Payment gateway could not create a test order.' });
        return;
      }
      const data = (await rzpRes.json()) as { id: string; amount: number; currency: string };
      res.json({
        configured: true,
        mode: 'razorpay-test',
        keyId: RAZORPAY_KEY_ID,
        razorpayOrderId: data.id,
        amountPaise: data.amount,
        currency: data.currency,
      });
    } catch (err) {
      console.error('[razorpay] order exception:', err instanceof Error ? err.message : 'unknown');
      res.status(502).json({ error: 'Unable to reach Razorpay test API right now.' });
    }
  });

  // Razorpay HMAC-SHA256 payment signature verification
  app.post('/api/payments/razorpay/verify', rateLimit(15, 60_000), (req, res) => {
    if (!RAZORPAY_CONFIGURED) {
      res.status(400).json({ error: 'Razorpay keys are not configured on this server.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const orderId = safeStr(body.razorpay_order_id, 128);
    const paymentId = safeStr(body.razorpay_payment_id, 128);
    const signature = safeStr(body.razorpay_signature, 256);
    if (!orderId || !paymentId || !signature) {
      res.status(400).json({ error: 'Missing payment verification fields.' });
      return;
    }
    const expected = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!timingSafeHexEqual(expected, signature)) {
      res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
      return;
    }
    res.json({ verified: true, orderId, paymentId });
  });

  // Client structured error reporter (replaces silent error swallowing)
  app.post('/api/client-error', rateLimit(20, 60_000), (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const event = safeStr(body.event, 80) || 'client_error';
    const message = safeStr(body.message, 400);
    if (message) {
      console.warn(
        JSON.stringify({
          level: 'warn',
          source: 'client',
          event,
          message,
          ts: new Date().toISOString(),
        }),
      );
    }
    res.status(204).end();
  });

  // Authenticated Cloud SQL botanical care journal routes
  app.get('/api/sql/journal', requireAuth, rateLimit(60, 60_000), async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      await getOrCreateUser(uid, email, name);
      const entries = await getJournalEntriesForFirebaseUid(uid);
      res.json({ entries });
    } catch (error: unknown) {
      console.error('Failed to fetch SQL journal entries:', error);
      const message = error instanceof Error ? error.message : 'Failed to fetch journal entries.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/sql/journal', requireAuth, rateLimit(30, 60_000), async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      const body = (req.body ?? {}) as Record<string, unknown>;
      const plantName = safeStr(body.plantName, 100);
      const note = safeStr(body.note, 600);
      const rawDate = safeStr(body.careDate, 20);
      const careDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
        ? rawDate
        : new Date().toISOString().slice(0, 10);

      if (!plantName || !note) {
        res.status(400).json({ error: 'Plant name and care note are required.' });
        return;
      }

      const entry = await createJournalEntryForUid(uid, email, name, {
        plantName,
        note,
        careDate,
      });
      res.status(201).json({ entry });
    } catch (error: unknown) {
      console.error('Failed to create SQL journal entry:', error);
      const message = error instanceof Error ? error.message : 'Failed to save journal entry.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/sql/journal/:id', requireAuth, rateLimit(30, 60_000), async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const entryId = Number(req.params.id);
      if (!Number.isInteger(entryId) || entryId <= 0) {
        res.status(400).json({ error: 'Invalid journal entry id.' });
        return;
      }
      const deleted = await deleteJournalEntryForUid(uid, entryId);
      if (!deleted) {
        res.status(404).json({ error: 'Journal entry not found.' });
        return;
      }
      res.json({ deleted: true, id: entryId });
    } catch (error: unknown) {
      console.error('Failed to delete SQL journal entry:', error);
      const message = error instanceof Error ? error.message : 'Failed to delete journal entry.';
      res.status(500).json({ error: message });
    }
  });

  // Authenticated Cloud SQL Gmail activity log routes
  app.get('/api/sql/gmail-logs', requireAuth, rateLimit(60, 60_000), async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      await getOrCreateUser(uid, email, name);
      const logs = await getGmailLogsForUid(uid);
      res.json({ logs });
    } catch (error: unknown) {
      console.error('Failed to fetch SQL Gmail logs:', error);
      const message = error instanceof Error ? error.message : 'Failed to fetch Gmail activity logs.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/sql/gmail-logs', requireAuth, rateLimit(30, 60_000), async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      const body = (req.body ?? {}) as Record<string, unknown>;
      const gmailMessageId = safeStr(body.gmailMessageId, 128);
      const recipientEmail = safeStr(body.recipientEmail, 200);
      const subject = safeStr(body.subject, 240);
      const category = safeStr(body.category, 60) || 'manual_compose';
      const status = safeStr(body.status, 40) || 'sent';

      if (!recipientEmail || !subject) {
        res.status(400).json({ error: 'Recipient email and subject are required.' });
        return;
      }

      const log = await recordGmailLogForUid(uid, email, name, {
        gmailMessageId,
        recipientEmail,
        subject,
        category,
        status,
      });
      res.status(201).json({ log });
    } catch (error: unknown) {
      console.error('Failed to record SQL Gmail log:', error);
      const message = error instanceof Error ? error.message : 'Failed to record Gmail log.';
      res.status(500).json({ error: message });
    }
  });

  // Unknown API routes return JSON 404 (never HTML)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Serve frontend: Vite middleware in dev, static dist/ in production
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req, res) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Planet Bloom server listening on http://localhost:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Planet Bloom server:', err);
  process.exit(1);
});
