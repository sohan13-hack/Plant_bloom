import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { calculateAuthoritativeQuote, lookupIndianPincode } from './server/catalog.ts';
import {
  advanceOrderStageSql,
  answerProductQuestionSql,
  cancelAuthoritativeOrder,
  commitAuthoritativeOrder,
  createGrievanceTicketSql,
  createProductQuestionSql,
  createReturnClaimSql,
  getAdminAnalyticsReportSql,
  getBannersFromDb,
  getCatalogFromDb,
  getCouponsFromDb,
  getStaffRoleForEmail,
  hashGuestToken,
  listAdminActivityLogs,
  listAllQuestionsForAdminSql,
  listGrievancesForAdminSql,
  listOrdersForAdmin,
  listQuestionsForPlantSql,
  listReturnClaimsSql,
  listStaffRoles,
  lookupOrderForCustomerOrGuest,
  moderateReturnClaimSql,
  normalizeIndianPhone,
  OWNER_ADMIN_EMAIL,
  recordFeedbackMessageSql,
  recordRazorpayWebhookEvent,
  updateGrievanceStatusSql,
  upsertBannerFromAdmin,
  upsertCouponFromAdmin,
  upsertProductFromAdmin,
  upsertStaffRole,
} from './src/db/commerce.ts';
import {
  createJournalEntryForUid,
  deleteJournalEntryForUid,
  getGmailLogsForUid,
  getJournalEntriesForFirebaseUid,
  getOrCreateUser,
  recordGmailLogForUid,
} from './src/db/users.ts';
import { optionalAuth, requireAuth, requireStaff, type AuthRequest } from './src/middleware/auth.ts';
import type { PaymentMethod } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const QUOTE_SECRET = process.env.QUOTE_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.QUOTE_SIGNING_SECRET) {
  console.warn('[security] QUOTE_SIGNING_SECRET not set; using ephemeral runtime signing key.');
}

const RAZORPAY_KEY_ID = (process.env.RAZORPAY_KEY_ID || '').trim();
const RAZORPAY_KEY_SECRET = (process.env.RAZORPAY_KEY_SECRET || '').trim();
const RAZORPAY_WEBHOOK_SECRET = (process.env.RAZORPAY_WEBHOOK_SECRET || RAZORPAY_KEY_SECRET).trim();
const RAZORPAY_CONFIGURED = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);

const RESEND_API_KEY = (process.env.RESEND_API_KEY || '').trim();
const FEEDBACK_TO_EMAIL = (process.env.FEEDBACK_TO_EMAIL || OWNER_ADMIN_EMAIL).trim();

const UPLOAD_DIR = '/tmp/planet-bloom-uploads';
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const QUOTE_TTL_MS = 15 * 60 * 1000;
const VALID_PAYMENT_METHODS = new Set<PaymentMethod>(['UPI', 'Card', 'NetBanking', 'Wallet', 'COD']);

const KNOWN_CLIENT_ROUTES = new Set([
  '/',
  '/index.html',
  '/shop',
  '/care',
  '/doctor',
  '/about',
  '/feedback',
  '/policies',
  '/privacy',
  '/terms',
  '/shipping',
  '/refund',
  '/complaints',
  '/grievance',
  '/help',
  '/faq',
]);

function safeStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

function safeMultiline(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').slice(0, maxLen);
}

function isValidEmail(val: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
}

function signQuotePayload(payload: {
  items: { plantId: string; potStyle: string; plantSize: string; quantity: number }[];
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

function detectImageType(buf: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  // WebP: RIFF .... WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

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

async function dispatchFeedbackEmail(params: {
  senderName: string;
  message: string;
  receiptCode: string;
  sentAtIso: string;
  gmailAccessToken?: string | null;
}): Promise<{ ok: true; channel: 'resend' | 'gmail_relay'; providerId: string } | { ok: false; error: string }> {
  const plainText = [
    `Planet Bloom — Leaf Message Box Receipt (${params.receiptCode})`,
    `To: Sohan Jana (${FEEDBACK_TO_EMAIL})`,
    `From: ${params.senderName}`,
    `Time: ${params.sentAtIso}`,
    '',
    'Message:',
    params.message,
  ].join('\n');

  if (RESEND_API_KEY) {
    try {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Planet Bloom <onboarding@resend.dev>',
          to: [FEEDBACK_TO_EMAIL],
          subject: `[Leaf Message Box] ${params.senderName} (${params.receiptCode})`,
          text: plainText,
        }),
      });
      if (!resendRes.ok) {
        const errBody = await resendRes.text().catch(() => '');
        return {
          ok: false,
          error: `Email service returned ${resendRes.status}. ${errBody.slice(0, 120)}`.trim(),
        };
      }
      const data = (await resendRes.json().catch(() => ({}))) as { id?: string };
      return { ok: true, channel: 'resend', providerId: data.id || params.receiptCode };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to connect to email delivery service.',
      };
    }
  }

  if (params.gmailAccessToken) {
    try {
      const rawMime = [
        `To: ${FEEDBACK_TO_EMAIL}`,
        `Subject: [Leaf Message Box] ${params.senderName} (${params.receiptCode})`,
        'Content-Type: text/plain; charset="UTF-8"',
        '',
        plainText,
      ].join('\r\n');
      const encoded = Buffer.from(rawMime, 'utf8').toString('base64url');
      const gmailRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.gmailAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: encoded }),
      });
      if (!gmailRes.ok) {
        return {
          ok: false,
          error: `Gmail relay rejected send (${gmailRes.status}). Reconnect Gmail or configure RESEND_API_KEY.`,
        };
      }
      const gJson = (await gmailRes.json().catch(() => ({}))) as { id?: string };
      return { ok: true, channel: 'gmail_relay', providerId: gJson.id || params.receiptCode };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to send via Gmail relay.',
      };
    }
  }

  return {
    ok: false,
    error:
      'Email delivery service is not configured yet (set RESEND_API_KEY on server or connect Gmail in Header Mail Panel).',
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security headers on every response (no X-Frame-Options so AI Studio preview iframe renders)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self), payment=()');
    next();
  });

  // Razorpay Webhook must receive raw unparsed bytes before express.json
  app.post(
    '/api/payments/razorpay/webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    rateLimit(60, 60_000),
    async (req, res) => {
      if (!RAZORPAY_WEBHOOK_SECRET) {
        res.status(503).json({ error: 'Razorpay webhook secret not configured.' });
        return;
      }
      const sigHeader = req.headers['x-razorpay-signature'];
      const signature = typeof sigHeader === 'string' ? sigHeader.trim() : '';
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      if (!signature || rawBody.length === 0) {
        res.status(400).json({ error: 'Missing webhook signature or payload.' });
        return;
      }
      const expected = crypto
        .createHmac('sha256', RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');

      if (!timingSafeHexEqual(expected, signature)) {
        res.status(400).json({ error: 'Invalid webhook signature.' });
        return;
      }

      try {
        const parsed = JSON.parse(rawBody.toString('utf8')) as {
          event?: string;
          payload?: {
            payment?: {
              entity?: {
                id?: string;
                order_id?: string;
                amount?: number;
                method?: string;
              };
            };
          };
        };
        const eventName = parsed.event || '';
        const payment = parsed.payload?.payment?.entity;
        const eventId =
          safeStr(req.headers['x-razorpay-event-id'], 128) ||
          `${eventName}:${payment?.id || Date.now()}`;

        const mappedStatus =
          eventName === 'payment.captured' || eventName === 'order.paid'
            ? 'captured'
            : eventName.startsWith('refund')
              ? 'refunded'
              : 'failed';

        const result = await recordRazorpayWebhookEvent({
          webhookEventId: eventId,
          razorpayOrderId: payment?.order_id || null,
          razorpayPaymentId: payment?.id || null,
          amountPaise: Number(payment?.amount || 0),
          status: mappedStatus,
          rawMethod: payment?.method || null,
        });
        res.json({ received: true, ...result });
      } catch (err) {
        console.error('[razorpay-webhook] parse/update error:', err);
        res.status(400).json({ error: 'Malformed webhook body.' });
      }
    },
  );

  // Standard JSON parser for all non-webhook API routes
  app.use(express.json({ limit: '5mb' }));

  // Serve safe uploaded return-claim / review images
  app.get('/uploads/:filename', (req, res) => {
    const filename = safeStr(String(req.params.filename ?? ''), 80);
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(filename)) {
      res.status(404).end();
      return;
    }
    const target = path.resolve(UPLOAD_DIR, filename);
    if (!target.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(target)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(target);
  });

  // Image upload endpoint (magic-byte verified <= 3MB JPG/PNG/WebP)
  app.post('/api/uploads/claim', rateLimit(15, 60_000), (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawDataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
    const match = /^data:image\/(?:png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(rawDataUrl);
    if (!match) {
      res.status(400).json({ error: 'Upload a valid JPG, PNG, or WebP image.' });
      return;
    }
    const buf = Buffer.from(match[1], 'base64');
    if (buf.length === 0 || buf.length > 3 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be smaller than 3 MB.' });
      return;
    }
    const detectedExt = detectImageType(buf);
    if (!detectedExt) {
      res.status(400).json({ error: 'File content failed image signature validation.' });
      return;
    }
    const filename = `claim-${crypto.randomBytes(10).toString('hex')}.${detectedExt}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), buf);
    res.status(201).json({ url: `/uploads/${filename}`, sizeBytes: buf.length, format: detectedExt });
  });

  // Health & capability info
  app.get('/api/health', rateLimit(60, 60_000), (_req, res) => {
    res.json({
      ok: true,
      razorpayConfigured: RAZORPAY_CONFIGURED,
      razorpayKeyId: RAZORPAY_CONFIGURED ? RAZORPAY_KEY_ID : null,
      paymentMode: RAZORPAY_CONFIGURED ? 'razorpay-test' : 'demo-test',
      feedbackEmailConfigured: Boolean(RESEND_API_KEY),
    });
  });

  // Live PostgreSQL catalog + coupons + banners
  app.get('/api/catalog', rateLimit(60, 60_000), async (_req, res) => {
    try {
      const [dbProducts, dbCoupons, dbBanners] = await Promise.all([
        getCatalogFromDb(),
        getCouponsFromDb(false),
        getBannersFromDb(false),
      ]);
      res.json({ products: dbProducts, coupons: dbCoupons, banners: dbBanners });
    } catch (err) {
      console.error('/api/catalog failed:', err);
      res.status(500).json({ error: 'Unable to load nursery catalog.' });
    }
  });

  // Structured Indian pincode + state + seasonal shipping lookup
  app.get('/api/pincode/:code', rateLimit(60, 60_000), (req, res) => {
    const code = safeStr(String(req.params.code ?? ''), 10);
    const result = lookupIndianPincode(code);
    res.status(result.serviceable || code.length === 6 ? 200 : 400).json(result);
  });

  // Server-authoritative cart pricing, coupon, GST pot split & stock quote
  app.post('/api/pricing/quote', rateLimit(40, 60_000), async (req, res) => {
    const { items, couponCode } = (req.body ?? {}) as Record<string, unknown>;
    const computed = await calculateAuthoritativeQuote(items, couponCode);
    if (!computed.ok) {
      res.status(400).json({ error: computed.error });
      return;
    }
    const expiresAt = Date.now() + QUOTE_TTL_MS;
    const signature = signQuotePayload({
      items: computed.quote.items.map((i) => ({
        plantId: i.plantId,
        potStyle: i.potStyle,
        plantSize: i.plantSize,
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

  // Authoritative Order Verification + Atomic PostgreSQL Commit + Stock Decrement
  const handleVerifyOrConfirmOrder = async (req: AuthRequest, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const computed = await calculateAuthoritativeQuote(body.items, body.couponCode);
    if (!computed.ok) {
      res.status(400).json({ error: computed.error });
      return;
    }

    const paymentMethod = safeStr(body.paymentMethod, 16) as PaymentMethod;
    if (!VALID_PAYMENT_METHODS.has(paymentMethod)) {
      res.status(400).json({ error: 'Invalid payment method selected.' });
      return;
    }

    const rawAddr = (body.address ?? {}) as Record<string, unknown>;
    const fullName = safeStr(rawAddr.fullName, 80);
    const normalizedPhone = normalizeIndianPhone(rawAddr.phone);
    const pincode = safeStr(rawAddr.pincode, 6);
    const city = safeStr(rawAddr.city, 100);
    const street = safeStr(rawAddr.street, 200);
    const customerEmail = safeStr(body.customerEmail ?? req.user?.email, 120);

    if (!fullName || !city || !street) {
      res.status(400).json({ error: 'Please complete your full name, city, and street address.' });
      return;
    }
    if (!normalizedPhone) {
      res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number starting with 6–9.' });
      return;
    }
    if (!req.user && !isValidEmail(customerEmail)) {
      res.status(400).json({ error: 'Guest checkout requires a valid email address for order receipt.' });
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

    // Mandatory HMAC price quote check (fixes optional-signature bypass)
    const sig = typeof body.quoteSignature === 'string' ? body.quoteSignature.trim() : '';
    const expiresAt = typeof body.quoteExpiresAt === 'number' ? body.quoteExpiresAt : NaN;
    if (!sig || !Number.isFinite(expiresAt)) {
      res.status(400).json({ error: 'Missing signed price quote. Please refresh cart totals.' });
      return;
    }
    if (Date.now() > expiresAt) {
      res.status(409).json({ error: 'Your price quote expired. Please review totals and try again.' });
      return;
    }
    const expectedQuoteSig = signQuotePayload({
      items: computed.quote.items.map((i) => ({
        plantId: i.plantId,
        potStyle: i.potStyle,
        plantSize: i.plantSize,
        quantity: i.quantity,
      })),
      couponCode: computed.quote.couponCode,
      grandTotal: computed.quote.grandTotal,
      expiresAt,
    });
    if (!timingSafeHexEqual(expectedQuoteSig, sig)) {
      res.status(409).json({ error: 'Cart pricing mismatch detected. Totals have been refreshed.' });
      return;
    }

    // Prepaid verification when Razorpay keys are configured
    const rzpOrderId = safeStr(body.razorpayOrderId, 128) || null;
    const rzpPaymentId = safeStr(body.razorpayPaymentId, 128) || null;
    const rzpSignature = safeStr(body.razorpaySignature, 256) || null;

    if (RAZORPAY_CONFIGURED && paymentMethod !== 'COD') {
      if (!rzpOrderId || !rzpPaymentId || !rzpSignature) {
        res.status(400).json({ error: 'Complete Razorpay payment authorization before placing this order.' });
        return;
      }
      const expectedPaySig = crypto
        .createHmac('sha256', RAZORPAY_KEY_SECRET)
        .update(`${rzpOrderId}|${rzpPaymentId}`)
        .digest('hex');
      if (!timingSafeHexEqual(expectedPaySig, rzpSignature)) {
        res.status(400).json({ error: 'Razorpay payment signature verification failed.' });
        return;
      }
    }

    const idempotencyKey = safeStr(body.idempotencyKey ?? req.headers['idempotency-key'], 128) || null;
    const orderCode = generateServerOrderCode();
    const guestTrackingToken = !req.user ? crypto.randomBytes(16).toString('hex') : null;
    const rawConsents = (body.consents ?? {}) as Record<string, unknown>;

    try {
      const committed = await commitAuthoritativeOrder({
        orderCode,
        idempotencyKey,
        userUid: req.user?.uid ?? null,
        guestTokenHash: guestTrackingToken ? hashGuestToken(guestTrackingToken) : null,
        customerEmail: customerEmail || null,
        address: {
          fullName,
          phone: normalizedPhone,
          pincode,
          city,
          stateName: pinInfo.stateName,
          street,
        },
        paymentMethod,
        paymentStatus: paymentMethod === 'COD' ? 'cod_due' : 'paid',
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        quote: computed.quote,
        giftWrap: Boolean(body.giftWrap),
        giftNote: safeStr(body.giftNote, 240) || null,
        hidePriceOnInvoice: Boolean(body.hidePriceOnInvoice),
        consents: {
          emailUpdates: rawConsents.emailUpdates === true,
          smsUpdates: rawConsents.smsUpdates === true,
          whatsappUpdates: rawConsents.whatsappUpdates === true,
        },
      });

      res.json({
        verified: true,
        duplicate: committed.duplicate,
        mode: RAZORPAY_CONFIGURED ? 'razorpay-test' : 'demo-test',
        orderId: committed.order.orderCode,
        createdAt: committed.order.createdAt?.toISOString() ?? new Date().toISOString(),
        quote: computed.quote,
        address: {
          fullName,
          phone: normalizedPhone,
          pincode,
          city,
          stateName: pinInfo.stateName,
          street,
        },
        customerEmail: customerEmail || undefined,
        isGuest: !req.user,
        guestTrackingToken: committed.duplicate ? undefined : guestTrackingToken ?? undefined,
        paymentMethod,
        paymentStatus: committed.order.paymentStatus,
        deliveryEstimate: pinInfo.etaDays,
        seasonalAdvisory: pinInfo.seasonalAdvisory,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.startsWith('INSUFFICIENT_STOCK:')) {
        const pid = msg.split(':')[1] || 'plant';
        res.status(409).json({ error: `Stock just changed for ${pid}. Refresh cart to continue.` });
        return;
      }
      console.error('Order commit error:', err);
      res.status(500).json({ error: 'Unable to record order safely right now. Please try again.' });
    }
  };

  app.post('/api/orders/verify', optionalAuth, rateLimit(15, 60_000), handleVerifyOrConfirmOrder);
  app.post('/api/orders/confirm', optionalAuth, rateLimit(15, 60_000), handleVerifyOrConfirmOrder);

  // Guest / Customer Order lookup
  app.get('/api/orders/:orderCode', optionalAuth, rateLimit(30, 60_000), async (req: AuthRequest, res) => {
    const orderCode = safeStr(String(req.params.orderCode ?? ''), 32).toUpperCase();
    const guestToken = safeStr(req.headers['x-guest-token'] ?? req.query.token, 128) || null;
    if (!orderCode) {
      res.status(400).json({ error: 'Order code required.' });
      return;
    }
    const found = await lookupOrderForCustomerOrGuest(orderCode, req.user?.uid, guestToken);
    if (!found) {
      res.status(404).json({ error: 'Order not found or tracking token invalid.' });
      return;
    }
    res.json({ order: found });
  });

  // Customer / Guest Cancel Order (restores inventory atomically)
  app.post('/api/orders/:orderCode/cancel', optionalAuth, rateLimit(15, 60_000), async (req: AuthRequest, res) => {
    const orderCode = safeStr(String(req.params.orderCode ?? ''), 32).toUpperCase();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const guestToken = safeStr(body.guestToken ?? req.headers['x-guest-token'], 128) || null;
    const reason = safeStr(body.reason, 240) || 'Cancelled by customer';
    const isStaff = req.user?.email_verified ? Boolean(await getStaffRoleForEmail(req.user.email)) : false;

    const result = await cancelAuthoritativeOrder({
      orderCode,
      actorUid: req.user?.uid ?? null,
      guestToken,
      isStaff,
      actorEmail: req.user?.email ?? null,
      reason,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ cancelled: true, order: result.order });
  });

  // Razorpay Test-Mode order creation
  app.post('/api/payments/razorpay/order', rateLimit(15, 60_000), async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const computed = await calculateAuthoritativeQuote(body.items, body.couponCode);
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

  // Return / Replacement / Damaged Plant Photo Claims
  app.post('/api/returns', optionalAuth, rateLimit(12, 60_000), async (req: AuthRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const orderCode = safeStr(body.orderCode, 32).toUpperCase();
    const reason = safeStr(body.reason, 40) || 'Damaged Plant';
    const resolutionType = body.resolutionType === 'Refund' ? 'Refund' : 'Replacement';
    const details = safeStr(body.details, 500);
    const photoUrl = safeStr(body.photoUrl, 200) || null;

    if (!orderCode) {
      res.status(400).json({ error: 'Order code is required.' });
      return;
    }
    if (photoUrl && !photoUrl.startsWith('/uploads/')) {
      res.status(400).json({ error: 'Invalid uploaded photo reference.' });
      return;
    }

    const claim = await createReturnClaimSql({
      orderCode,
      userUid: req.user?.uid ?? null,
      resolutionType,
      reason,
      details,
      photoUrl,
    });
    res.status(201).json({ claim });
  });

  // Product Q&A
  app.get('/api/questions/:plantId', rateLimit(60, 60_000), async (req, res) => {
    const plantId = safeStr(String(req.params.plantId ?? ''), 64);
    if (!plantId) {
      res.status(400).json({ error: 'Invalid plant id.' });
      return;
    }
    const questions = await listQuestionsForPlantSql(plantId);
    res.json({ questions });
  });

  app.post('/api/questions', optionalAuth, rateLimit(12, 60_000), async (req: AuthRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const plantId = safeStr(body.plantId, 64);
    const authorName = safeStr(body.authorName ?? req.user?.name, 60) || 'Plant Lover';
    const question = safeStr(body.question, 300);
    if (!plantId || question.length < 5) {
      res.status(400).json({ error: 'Please write a question of at least 5 characters.' });
      return;
    }
    const created = await createProductQuestionSql({
      plantId,
      authorName,
      authorUid: req.user?.uid ?? null,
      question,
    });
    res.status(201).json({ question: created });
  });

  // Leaf Message Box feedback submission (strict 90-char cap, real email delivery)
  app.post('/api/feedback', rateLimit(8, 60_000), async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    // Silent honeypot reject for automated bots
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      res.status(400).json({ accepted: false, error: 'Spam check rejected request.' });
      return;
    }

    const senderName = safeStr(body.name, 60);
    const normalizedInput = typeof body.message === 'string' ? body.message.replace(/\r\n/g, '\n').trim() : '';
    if (!senderName) {
      res.status(400).json({ accepted: false, error: 'Please enter your name.' });
      return;
    }
    if (!normalizedInput || normalizedInput.length > 90) {
      res.status(400).json({
        accepted: false,
        error: 'Message must be between 1 and 90 characters.',
      });
      return;
    }
    const rawMsg = safeMultiline(normalizedInput, 90);

    const gmailAccessToken = safeStr(req.headers['x-gmail-access-token'], 2048) || null;
    const receiptCode = `LMB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const sentAtIso = new Date().toISOString();

    const dispatch = await dispatchFeedbackEmail({
      senderName,
      message: rawMsg,
      receiptCode,
      sentAtIso,
      gmailAccessToken,
    });

    await recordFeedbackMessageSql({
      receiptCode,
      senderName,
      message: rawMsg,
      deliveryChannel: dispatch.ok ? dispatch.channel : 'unconfigured',
      deliveryStatus: dispatch.ok ? 'accepted' : 'error',
      providerMessageId: dispatch.ok ? dispatch.providerId : null,
      errorDetail: dispatch.ok ? null : dispatch.error,
    });

    if (!dispatch.ok) {
      res.status(503).json({
        accepted: false,
        error: dispatch.error,
      });
      return;
    }

    res.json({
      accepted: true,
      receiptCode,
      from: senderName,
      to: 'Sohan Jana',
      message: rawMsg,
      createdAt: sentAtIso,
      channel: dispatch.channel,
    });
  });

  // Complaints & Grievance Redressal Submission (India E-Commerce Rules 2020)
  app.post('/api/grievances', optionalAuth, rateLimit(10, 60_000), async (req: AuthRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = safeStr(body.name, 80);
    const email = safeStr(body.email, 120);
    const phone = normalizeIndianPhone(body.phone);
    const orderCode = safeStr(body.orderCode, 32).toUpperCase() || null;
    const category = safeStr(body.category, 60) || 'Order / Live Plant Care';
    const message = safeStr(body.message, 1000);

    if (!name || !isValidEmail(email) || message.length < 10) {
      res.status(400).json({ error: 'Provide your name, valid email, and details (min 10 chars).' });
      return;
    }
    const created = await createGrievanceTicketSql({
      userUid: req.user?.uid ?? null,
      name,
      email,
      phone,
      orderCode,
      category,
      message,
    });
    res.status(201).json({
      ticket: created,
      slaNote: 'Acknowledged within 48 hours · Resolution target within 30 days (Consumer Protection E-Commerce Rules, 2020).',
    });
  });

  // Admin / Nursery Staff RBAC endpoints
  app.get('/api/admin/overview', requireAuth, requireStaff(['owner', 'manager', 'support']), async (req: AuthRequest, res) => {
    try {
      const [
        analytics,
        allOrders,
        allProducts,
        allCoupons,
        allBanners,
        allReturns,
        allGrievances,
        allQuestions,
        allStaff,
        activityLogs,
      ] = await Promise.all([
        getAdminAnalyticsReportSql(),
        listOrdersForAdmin(150),
        getCatalogFromDb(),
        getCouponsFromDb(true),
        getBannersFromDb(true),
        listReturnClaimsSql(100),
        listGrievancesForAdminSql(),
        listAllQuestionsForAdminSql(),
        listStaffRoles(),
        listAdminActivityLogs(80),
      ]);

      res.json({
        staffRole: req.staffRole,
        analytics,
        orders: allOrders,
        products: allProducts,
        coupons: allCoupons,
        banners: allBanners,
        returns: allReturns,
        grievances: allGrievances,
        questions: allQuestions,
        staff: allStaff,
        activityLogs,
      });
    } catch (err) {
      console.error('/api/admin/overview failed:', err);
      res.status(500).json({ error: 'Failed to load admin overview.' });
    }
  });

  app.post('/api/admin/products', requireAuth, requireStaff(['owner', 'manager']), async (req: AuthRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const plantId = safeStr(body.plantId, 64).toLowerCase().replace(/[^a-z0-9\-_]/g, '-');
    const name = safeStr(body.name, 90);
    const scientificName = safeStr(body.scientificName, 90) || name;
    const category = safeStr(body.category, 60) || 'Indoor Jungle';
    const description = safeStr(body.description, 500) || `${name} shipped fresh from Raghurampur Nursery.`;
    const price = Number(body.price);
    const originalPrice = Number(body.originalPrice || price);
    const stock = Number(body.stock);
    const active = body.active !== false;

    if (!plantId || !name || !Number.isFinite(price) || price < 1 || !Number.isFinite(stock) || stock < 0) {
      res.status(400).json({ error: 'Valid plantId, name, price >= 1, and stock >= 0 are required.' });
      return;
    }

    const saved = await upsertProductFromAdmin(req.user!.email!, {
      plantId,
      name,
      scientificName,
      category,
      price,
      originalPrice,
      stock,
      active,
      sunlight: safeStr(body.sunlight, 30) || 'Indirect',
      watering: safeStr(body.watering, 30) || 'Moderate',
      petSafe: body.petSafe === true,
      description,
      isCombo: body.isCombo === true,
      imageUrl: typeof body.imageUrl === 'string' ? safeStr(body.imageUrl, 300) || null : undefined,
    });
    res.json({ product: saved });
  });

  app.post('/api/admin/products/bulk-csv', requireAuth, requireStaff(['owner', 'manager']), async (req: AuthRequest, res) => {
    const rows = (req.body as Record<string, unknown>)?.rows;
    if (!Array.isArray(rows) || rows.length === 0 || rows.length > 200) {
      res.status(400).json({ error: 'Provide between 1 and 200 parsed CSV rows.' });
      return;
    }
    let updated = 0;
    for (const raw of rows) {
      if (!raw || typeof raw !== 'object') continue;
      const r = raw as Record<string, unknown>;
      const plantId = safeStr(r.plantId, 64).toLowerCase().replace(/[^a-z0-9\-_]/g, '-');
      const name = safeStr(r.name, 90);
      const price = Number(r.price);
      const stock = Number(r.stock);
      if (!plantId || !name || !Number.isFinite(price) || price < 1 || !Number.isFinite(stock) || stock < 0) {
        continue;
      }
      await upsertProductFromAdmin(req.user!.email!, {
        plantId,
        name,
        scientificName: safeStr(r.scientificName, 90) || name,
        category: safeStr(r.category, 60) || 'Indoor Jungle',
        price,
        originalPrice: Number(r.originalPrice) >= price ? Number(r.originalPrice) : price,
        stock,
        active: r.active !== false && r.active !== 'false',
        description: safeStr(r.description, 500) || `${name} cultivated at Raghurampur Nursery.`,
        sunlight: safeStr(r.sunlight, 30) || 'Indirect',
        watering: safeStr(r.watering, 30) || 'Moderate',
        petSafe: r.petSafe === true || r.petSafe === 'true',
      });
      updated += 1;
    }
    res.json({ ok: true, updated });
  });

  app.post('/api/admin/coupons', requireAuth, requireStaff(['owner', 'manager']), async (req: AuthRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const code = safeStr(body.code, 32).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const discountType = body.discountType === 'flat' ? 'flat' : 'percent';
    const value = Number(body.value);
    const minCart = Math.max(0, Number(body.minCart || 0));
    const description = safeStr(body.description, 160) || `${code} discount`;
    const active = body.active !== false;

    if (!code || !Number.isFinite(value) || value < 1 || (discountType === 'percent' && value > 80)) {
      res.status(400).json({ error: 'Valid coupon code and discount value (max 80%) required.' });
      return;
    }
    const saved = await upsertCouponFromAdmin(req.user!.email!, {
      code,
      description,
      discountType,
      value,
      minCart,
      active,
    });
    res.json({ coupon: saved });
  });

  app.post('/api/admin/banners', requireAuth, requireStaff(['owner', 'manager']), async (req: AuthRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const slug = safeStr(body.slug, 48).toLowerCase().replace(/[^a-z0-9\-]/g, '-');
    const title = safeStr(body.title, 120);
    const subtitle = safeStr(body.subtitle, 240);
    const ctaLabel = safeStr(body.ctaLabel, 40) || 'Explore';
    const ctaHref = safeStr(body.ctaHref, 120) || '#shop';
    const accentHex = /^#[0-9A-Fa-f]{6}$/.test(String(body.accentHex || '')) ? String(body.accentHex) : '#C6FF3D';
    const active = body.active !== false;

    if (!slug || !title) {
      res.status(400).json({ error: 'Banner slug and title are required.' });
      return;
    }
    const banner = await upsertBannerFromAdmin(req.user!.email!, {
      slug,
      title,
      subtitle,
      ctaLabel,
      ctaHref,
      accentHex,
      active,
    });
    res.json({ banner });
  });

  app.patch('/api/admin/orders/:orderCode/stage', requireAuth, requireStaff(['owner', 'manager', 'support']), async (req: AuthRequest, res) => {
    const orderCode = safeStr(String(req.params.orderCode ?? ''), 32).toUpperCase();
    const stage = Number((req.body as Record<string, unknown>)?.stage);
    if (!orderCode || !Number.isInteger(stage) || stage < 0 || stage > 4) {
      res.status(400).json({ error: 'Stage must be between 0 and 4.' });
      return;
    }
    const updated = await advanceOrderStageSql(req.user!.email!, orderCode, stage);
    if (!updated) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order: updated });
  });

  app.post('/api/admin/orders/:orderCode/refund', requireAuth, requireStaff(['owner', 'manager']), async (req: AuthRequest, res) => {
    const orderCode = safeStr(String(req.params.orderCode ?? ''), 32).toUpperCase();
    const reason = safeStr((req.body as Record<string, unknown>)?.reason, 200) || 'Nursery-issued refund';
    const ordersList = await listOrdersForAdmin(200);
    const target = ordersList.find((o) => o.orderCode === orderCode);
    if (!target) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    if (RAZORPAY_CONFIGURED && target.razorpayPaymentId) {
      const authHeader = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
      const rzpRefund = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(target.razorpayPaymentId)}/refund`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ amount: target.total * 100, notes: { reason } }),
      });
      if (!rzpRefund.ok) {
        res.status(502).json({ error: 'Razorpay refund API declined or failed.' });
        return;
      }
    }

    const cancelled = await cancelAuthoritativeOrder({
      orderCode,
      isStaff: true,
      actorEmail: req.user!.email!,
      reason: `REFUND: ${reason}`,
    });
    res.json({ refunded: true, order: cancelled.ok ? cancelled.order : target });
  });

  app.patch('/api/admin/returns/:claimCode', requireAuth, requireStaff(['owner', 'manager', 'support']), async (req: AuthRequest, res) => {
    const claimCode = safeStr(String(req.params.claimCode ?? ''), 32).toUpperCase();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const status = safeStr(body.status, 24) as 'Approved' | 'Replaced' | 'Refunded' | 'Rejected';
    if (!['Approved', 'Replaced', 'Refunded', 'Rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid return moderation status.' });
      return;
    }
    const updated = await moderateReturnClaimSql(
      req.user!.email!,
      claimCode,
      status,
      safeStr(body.adminNote, 240),
    );
    if (!updated) {
      res.status(404).json({ error: 'Claim not found.' });
      return;
    }
    res.json({ claim: updated });
  });

  app.patch('/api/admin/grievances/:ticketNumber', requireAuth, requireStaff(['owner', 'manager', 'support']), async (req: AuthRequest, res) => {
    const ticketNumber = safeStr(String(req.params.ticketNumber ?? ''), 32).toUpperCase();
    const status = safeStr((req.body as Record<string, unknown>)?.status, 24) as 'Open' | 'Acknowledged' | 'Resolved';
    if (!['Open', 'Acknowledged', 'Resolved'].includes(status)) {
      res.status(400).json({ error: 'Invalid grievance status.' });
      return;
    }
    const updated = await updateGrievanceStatusSql(req.user!.email!, ticketNumber, status);
    if (!updated) {
      res.status(404).json({ error: 'Grievance ticket not found.' });
      return;
    }
    res.json({ ticket: updated });
  });

  app.post('/api/admin/questions/:id/answer', requireAuth, requireStaff(['owner', 'manager', 'support']), async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const answer = safeStr((req.body as Record<string, unknown>)?.answer, 500);
    if (!Number.isInteger(id) || id <= 0 || answer.length < 3) {
      res.status(400).json({ error: 'Valid question ID and answer required.' });
      return;
    }
    const updated = await answerProductQuestionSql(req.user!.email!, id, answer);
    if (!updated) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    res.json({ question: updated });
  });

  app.post('/api/admin/staff', requireAuth, requireStaff(['owner']), async (req: AuthRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = safeStr(body.email, 120).toLowerCase();
    const role = body.role === 'owner' || body.role === 'manager' || body.role === 'support' ? body.role : 'support';
    const active = body.active !== false;
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Valid staff email required.' });
      return;
    }
    const member = await upsertStaffRole(req.user!.email!, email, role, active);
    res.json({ member });
  });

  // Client structured error reporter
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

  // Unknown API routes return JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Serve frontend: Vite middleware in dev, static dist/ in production, returning real 404 status for unknown page URLs
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.use(async (req, res, next) => {
      if (req.method !== 'GET' || !req.accepts('html')) {
        next();
        return;
      }
      try {
        const template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        const cleanPath = req.path.replace(/\/+$/, '') || '/';
        const statusCode = KNOWN_CLIENT_ROUTES.has(cleanPath) ? 200 : 404;
        res.status(statusCode).setHeader('Content-Type', 'text/html').end(html);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req, res) => {
        const cleanPath = req.path.replace(/\/+$/, '') || '/';
        const statusCode = KNOWN_CLIENT_ROUTES.has(cleanPath) ? 200 : 404;
        res.status(statusCode).sendFile(path.resolve(distDir, 'index.html'));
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
