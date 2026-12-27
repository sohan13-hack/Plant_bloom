import crypto from 'node:crypto';
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { COUPONS, PLANTS, POT_OPTIONS } from '../data/plants.ts';
import type { PaymentMethod, PlantSize, PotStyle } from '../types.ts';
import { db } from './index.ts';
import {
  adminActivityLogs,
  banners,
  coupons,
  feedbackMessages,
  grievanceTickets,
  notificationConsents,
  orderItems,
  orders,
  paymentTransactions,
  productQuestions,
  products,
  returnRequests,
  staffRoles,
} from './schema.ts';

export const OWNER_ADMIN_EMAIL = 'santanu77jana@gmail.com';
export const FREE_SHIPPING_THRESHOLD = 999;
export const STANDARD_DELIVERY_FEE = 79;

export const PLANT_SIZE_MULTIPLIER: Record<PlantSize, { label: string; factor: number; heightNote: string }> = {
  Small: { label: 'Small (Desk Starter)', factor: 0.85, heightNote: '15–22 cm · 4" pot' },
  Medium: { label: 'Medium (Nursery Standard)', factor: 1.0, heightNote: '25–40 cm · 6" pot' },
  Large: { label: 'Large (Floor Statement)', factor: 1.35, heightNote: '45–70 cm · 8" pot' },
};

const VALID_POT_STYLES = new Set<PotStyle>(POT_OPTIONS.map((p) => p.style));
const POT_EXTRA_MAP = new Map(POT_OPTIONS.map((p) => [p.style, p.extra]));
const VALID_SIZES = new Set<PlantSize>(['Small', 'Medium', 'Large']);

export function normalizeIndianPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let digits = raw.replace(/[\s\-().]/g, '');
  if (digits.startsWith('+91')) digits = digits.slice(3);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function hashGuestToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function computeSizeUnitBasePrice(basePrice: number, plantSize: PlantSize): number {
  const factor = PLANT_SIZE_MULTIPLIER[plantSize]?.factor ?? 1;
  return Math.max(49, Math.round((basePrice * factor) / 1) * 1);
}

let seededOnce = false;
let seedingPromise: Promise<void> | null = null;

export async function ensureSeededCommerceData(): Promise<void> {
  if (seededOnce) return;
  if (seedingPromise) return seedingPromise;

  seedingPromise = (async () => {
    try {
      await db
        .insert(staffRoles)
        .values({
          email: OWNER_ADMIN_EMAIL,
          role: 'owner',
          addedByEmail: OWNER_ADMIN_EMAIL,
          active: true,
        })
        .onConflictDoNothing({ target: staffRoles.email });

      if (PLANTS.length > 0) {
        await db
          .insert(products)
          .values(
            PLANTS.map((p) => ({
              plantId: p.id,
              name: p.name,
              scientificName: p.scientificName,
              category: p.category,
              price: p.price,
              originalPrice: p.originalPrice,
              stock: p.stock,
              active: true,
              sunlight: p.sunlight,
              watering: p.watering,
              waterEveryDays: p.waterEveryDays,
              petSafe: p.petSafe,
              difficulty: p.difficulty,
              soil: p.soil,
              fertilizer: p.fertilizer,
              tempRange: p.tempRange,
              origin: p.origin,
              description: p.description,
              funFact: p.funFact,
              imageUrl: p.imageUrl ?? null,
              artKey: p.artKey,
              isCombo: Boolean(p.isCombo),
              hsnCode: p.hsnCode ?? '0602',
              gstRatePct: p.gstRatePct ?? 0,
            })),
          )
          .onConflictDoNothing({ target: products.plantId });
      }

      if (COUPONS.length > 0) {
        await db
          .insert(coupons)
          .values(
            COUPONS.map((c) => ({
              code: c.code,
              description: c.desc,
              discountType: c.type,
              value: c.value,
              minCart: c.minCart,
              active: true,
            })),
          )
          .onConflictDoNothing({ target: coupons.code });
      }

      await db
        .insert(banners)
        .values([
          {
            slug: 'raghurampur-fresh',
            title: 'Grown in Raghurampur, Shipped Pan-India',
            subtitle: 'Breathable coco-moss wraps keep live roots hydrated up to 7 days in transit.',
            ctaLabel: 'Explore Nursery',
            ctaHref: '#shop',
            accentHex: '#C6FF3D',
            active: true,
          },
          {
            slug: 'gift-combos',
            title: 'Custom Plant + Pot Combos & Gifting',
            subtitle: 'Add ceramic upgrades, cotton-twine gift wrap, and a price-free keepsake note.',
            ctaLabel: 'Build a Gift',
            ctaHref: '#shop',
            accentHex: '#FF7FA8',
            active: true,
          },
        ])
        .onConflictDoNothing({ target: banners.slug });

      seededOnce = true;
    } catch (err) {
      console.error('Commerce seed error (non-fatal):', err);
    } finally {
      seedingPromise = null;
    }
  })();

  return seedingPromise;
}

export async function getCatalogFromDb() {
  await ensureSeededCommerceData();
  return db.select().from(products).orderBy(products.id);
}

export async function getCouponsFromDb(includeInactive = false) {
  await ensureSeededCommerceData();
  if (includeInactive) {
    return db.select().from(coupons).orderBy(coupons.id);
  }
  return db.select().from(coupons).where(eq(coupons.active, true)).orderBy(coupons.id);
}

export async function getBannersFromDb(includeInactive = false) {
  await ensureSeededCommerceData();
  if (includeInactive) {
    return db.select().from(banners).orderBy(banners.id);
  }
  return db.select().from(banners).where(eq(banners.active, true)).orderBy(banners.id);
}

export async function getStaffRoleForEmail(email: string | undefined | null): Promise<'owner' | 'manager' | 'support' | null> {
  if (!email) return null;
  const normalized = email.trim().toLowerCase();
  if (normalized === OWNER_ADMIN_EMAIL) return 'owner';
  await ensureSeededCommerceData();
  const rows = await db
    .select()
    .from(staffRoles)
    .where(and(eq(staffRoles.email, normalized), eq(staffRoles.active, true)))
    .limit(1);
  const role = rows[0]?.role;
  if (role === 'owner' || role === 'manager' || role === 'support') return role;
  return null;
}

export async function listStaffRoles() {
  await ensureSeededCommerceData();
  return db.select().from(staffRoles).orderBy(staffRoles.id);
}

export async function upsertStaffRole(actorEmail: string, email: string, role: 'owner' | 'manager' | 'support', active: boolean) {
  const normalized = email.trim().toLowerCase();
  const rows = await db
    .insert(staffRoles)
    .values({ email: normalized, role, active, addedByEmail: actorEmail.toLowerCase() })
    .onConflictDoUpdate({
      target: staffRoles.email,
      set: { role, active, addedByEmail: actorEmail.toLowerCase(), updatedAt: new Date() },
    })
    .returning();
  await recordAdminActivity(actorEmail, 'staff_role_upsert', 'staff_roles', normalized, `role=${role}, active=${active}`);
  return rows[0];
}

export async function recordAdminActivity(
  actorEmail: string,
  action: string,
  targetType: string,
  targetId: string,
  details: string,
) {
  try {
    await db.insert(adminActivityLogs).values({
      actorEmail: actorEmail.toLowerCase(),
      action,
      targetType,
      targetId,
      details: details.slice(0, 500),
    });
  } catch (err) {
    console.error('Failed to write admin activity log:', err);
  }
}

export async function listAdminActivityLogs(limit = 80) {
  return db.select().from(adminActivityLogs).orderBy(desc(adminActivityLogs.id)).limit(limit);
}

export async function upsertProductFromAdmin(
  actorEmail: string,
  input: {
    plantId: string;
    name: string;
    scientificName: string;
    category: string;
    price: number;
    originalPrice: number;
    stock: number;
    active: boolean;
    sunlight?: string;
    watering?: string;
    waterEveryDays?: number;
    petSafe?: boolean;
    difficulty?: string;
    soil?: string;
    fertilizer?: string;
    tempRange?: string;
    origin?: string;
    description: string;
    funFact?: string;
    imageUrl?: string | null;
    artKey?: string;
    isCombo?: boolean;
  },
) {
  await ensureSeededCommerceData();
  const rows = await db
    .insert(products)
    .values({
      plantId: input.plantId,
      name: input.name,
      scientificName: input.scientificName,
      category: input.category,
      price: Math.max(1, Math.round(input.price)),
      originalPrice: Math.max(Math.round(input.price), Math.round(input.originalPrice)),
      stock: Math.max(0, Math.round(input.stock)),
      active: input.active,
      sunlight: input.sunlight || 'Indirect',
      watering: input.watering || 'Moderate',
      waterEveryDays: input.waterEveryDays || 7,
      petSafe: Boolean(input.petSafe),
      difficulty: input.difficulty || 'Easy',
      soil: input.soil || 'Well-draining aroid & coco peat mix',
      fertilizer: input.fertilizer || 'Organic vermicompost monthly',
      tempRange: input.tempRange || '18°C – 32°C',
      origin: input.origin || 'India',
      description: input.description,
      funFact: input.funFact || '',
      imageUrl: input.imageUrl ?? null,
      artKey: input.artKey || 'monstera',
      isCombo: Boolean(input.isCombo),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: products.plantId,
      set: {
        name: input.name,
        scientificName: input.scientificName,
        category: input.category,
        price: Math.max(1, Math.round(input.price)),
        originalPrice: Math.max(Math.round(input.price), Math.round(input.originalPrice)),
        stock: Math.max(0, Math.round(input.stock)),
        active: input.active,
        description: input.description,
        ...(input.sunlight ? { sunlight: input.sunlight } : {}),
        ...(input.watering ? { watering: input.watering } : {}),
        ...(typeof input.petSafe === 'boolean' ? { petSafe: input.petSafe } : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
        ...(typeof input.isCombo === 'boolean' ? { isCombo: input.isCombo } : {}),
        updatedAt: new Date(),
      },
    })
    .returning();
  await recordAdminActivity(
    actorEmail,
    'product_upsert',
    'products',
    input.plantId,
    `price=${input.price}, stock=${input.stock}, active=${input.active}`,
  );
  return rows[0];
}

export async function upsertCouponFromAdmin(
  actorEmail: string,
  input: { code: string; description: string; discountType: 'percent' | 'flat'; value: number; minCart: number; active: boolean },
) {
  await ensureSeededCommerceData();
  const code = input.code.trim().toUpperCase();
  const rows = await db
    .insert(coupons)
    .values({
      code,
      description: input.description,
      discountType: input.discountType,
      value: input.value,
      minCart: input.minCart,
      active: input.active,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: coupons.code,
      set: {
        description: input.description,
        discountType: input.discountType,
        value: input.value,
        minCart: input.minCart,
        active: input.active,
        updatedAt: new Date(),
      },
    })
    .returning();
  await recordAdminActivity(actorEmail, 'coupon_upsert', 'coupons', code, `type=${input.discountType}, val=${input.value}, active=${input.active}`);
  return rows[0];
}

export async function upsertBannerFromAdmin(
  actorEmail: string,
  input: { slug: string; title: string; subtitle: string; ctaLabel: string; ctaHref: string; accentHex: string; active: boolean },
) {
  await ensureSeededCommerceData();
  const rows = await db
    .insert(banners)
    .values({ ...input, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: banners.slug,
      set: {
        title: input.title,
        subtitle: input.subtitle,
        ctaLabel: input.ctaLabel,
        ctaHref: input.ctaHref,
        accentHex: input.accentHex,
        active: input.active,
        updatedAt: new Date(),
      },
    })
    .returning();
  await recordAdminActivity(actorEmail, 'banner_upsert', 'banners', input.slug, `active=${input.active}`);
  return rows[0];
}

export interface AuthoritativeItemOutput {
  plantId: string;
  name: string;
  potStyle: PotStyle;
  plantSize: PlantSize;
  quantity: number;
  unitPrice: number;
  mrpUnitPrice: number;
  potExtra: number;
  lineTotal: number;
  hsnCode: string;
  gstRatePct: number;
  inStock: boolean;
  availableStock: number;
}

export interface AuthoritativeQuote {
  items: AuthoritativeItemOutput[];
  mrpTotal: number;
  subtotal: number;
  productDiscount: number;
  couponCode: string | null;
  couponDiscount: number;
  couponMessage: string | null;
  deliveryFee: number;
  gstPotAmount: number;
  grandTotal: number;
  freeShippingThreshold: number;
}

export async function calculateAuthoritativeQuoteFromDb(
  rawItems: unknown,
  rawCoupon?: unknown,
): Promise<{ ok: true; quote: AuthoritativeQuote } | { ok: false; error: string }> {
  await ensureSeededCommerceData();
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: 'Cart is empty.' };
  }
  if (rawItems.length > 50) {
    return { ok: false, error: 'Maximum 50 distinct items allowed per order.' };
  }

  const dbProducts = await db.select().from(products);
  const productMap = new Map(dbProducts.map((p) => [p.plantId, p]));
  const dbCoupons = await db.select().from(coupons).where(eq(coupons.active, true));

  const verifiedItems: AuthoritativeItemOutput[] = [];
  let mrpTotal = 0;
  let subtotal = 0;
  let gstPotIncluded = 0;

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') {
      return { ok: false, error: 'Invalid cart item payload.' };
    }
    const { plantId, potStyle, quantity, plantSize } = entry as Record<string, unknown>;
    if (typeof plantId !== 'string' || !productMap.has(plantId)) {
      return { ok: false, error: 'One or more plants were not found in the catalog.' };
    }
    if (typeof potStyle !== 'string' || !VALID_POT_STYLES.has(potStyle as PotStyle)) {
      return { ok: false, error: 'Invalid pot style selected.' };
    }
    const resolvedSize: PlantSize =
      typeof plantSize === 'string' && VALID_SIZES.has(plantSize as PlantSize)
        ? (plantSize as PlantSize)
        : 'Medium';
    const qty = typeof quantity === 'number' ? Math.floor(quantity) : NaN;
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      return { ok: false, error: 'Item quantity must be an integer between 1 and 50.' };
    }

    const plant = productMap.get(plantId)!;
    if (!plant.active) {
      return { ok: false, error: `${plant.name} is currently unavailable.` };
    }
    if (plant.stock < qty) {
      return {
        ok: false,
        error:
          plant.stock <= 0
            ? `${plant.name} is currently out of stock.`
            : `Only ${plant.stock} unit(s) of ${plant.name} left in stock.`,
      };
    }

    const potExtra = POT_EXTRA_MAP.get(potStyle as PotStyle) ?? 0;
    const sizedBase = computeSizeUnitBasePrice(plant.price, resolvedSize);
    const sizedMrpBase = computeSizeUnitBasePrice(plant.originalPrice, resolvedSize);
    const unitPrice = sizedBase + potExtra;
    const mrpUnitPrice = sizedMrpBase + potExtra;
    const lineTotal = unitPrice * qty;

    // Live plants (HSN 0602) are 0% GST in India; upgraded pots (ceramic/stoneware/resin) include 18% GST portion
    if (potExtra > 0) {
      const potGross = potExtra * qty;
      gstPotIncluded += Math.round(potGross - potGross / 1.18);
    }

    mrpTotal += mrpUnitPrice * qty;
    subtotal += lineTotal;

    verifiedItems.push({
      plantId: plant.plantId,
      name: plant.name,
      potStyle: potStyle as PotStyle,
      plantSize: resolvedSize,
      quantity: qty,
      unitPrice,
      mrpUnitPrice,
      potExtra,
      lineTotal,
      hsnCode: plant.hsnCode || '0602',
      gstRatePct: plant.gstRatePct ?? 0,
      inStock: plant.stock >= qty,
      availableStock: plant.stock,
    });
  }

  const productDiscount = Math.max(0, mrpTotal - subtotal);

  let couponCode: string | null = null;
  let couponDiscount = 0;
  let couponMessage: string | null = null;

  if (typeof rawCoupon === 'string' && rawCoupon.trim().length > 0) {
    const normalized = rawCoupon.trim().toUpperCase().slice(0, 32);
    const coupon = dbCoupons.find((c) => c.code === normalized);
    if (!coupon) {
      couponMessage = 'Unknown or expired coupon code. Try FIRSTLEAF, BLOOM15, or JUNGLE200.';
    } else if (subtotal < coupon.minCart) {
      couponMessage = `Add ₹${(coupon.minCart - subtotal).toLocaleString('en-IN')} more to unlock ${coupon.code}.`;
    } else {
      couponCode = coupon.code;
      couponDiscount =
        coupon.discountType === 'percent'
          ? Math.round((subtotal * coupon.value) / 100)
          : coupon.value;
      couponDiscount = Math.min(couponDiscount, subtotal);
      couponMessage = `${coupon.code} applied (saved ₹${couponDiscount.toLocaleString('en-IN')}).`;
    }
  }

  const deliveryFee = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
  const grandTotal = Math.max(0, subtotal - couponDiscount + deliveryFee);

  return {
    ok: true,
    quote: {
      items: verifiedItems,
      mrpTotal,
      subtotal,
      productDiscount,
      couponCode,
      couponDiscount,
      couponMessage,
      deliveryFee,
      gstPotAmount: gstPotIncluded,
      grandTotal,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    },
  };
}

export async function commitAuthoritativeOrder(params: {
  orderCode: string;
  idempotencyKey?: string | null;
  userUid?: string | null;
  guestTokenHash?: string | null;
  customerEmail?: string | null;
  address: {
    fullName: string;
    phone: string;
    pincode: string;
    city: string;
    stateName: string;
    street: string;
  };
  paymentMethod: PaymentMethod;
  paymentStatus: 'pending' | 'paid' | 'cod_due';
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  quote: AuthoritativeQuote;
  giftWrap?: boolean;
  giftNote?: string | null;
  hidePriceOnInvoice?: boolean;
  consents?: {
    emailUpdates?: boolean;
    smsUpdates?: boolean;
    whatsappUpdates?: boolean;
  };
}) {
  await ensureSeededCommerceData();

  return db.transaction(async (tx) => {
    if (params.idempotencyKey) {
      const existing = await tx
        .select()
        .from(orders)
        .where(eq(orders.idempotencyKey, params.idempotencyKey))
        .limit(1);
      if (existing.length > 0) {
        return { duplicate: true as const, order: existing[0] };
      }
    }

    // Aggregate quantities per plantId so multi-pot items check combined stock accurately
    const qtyByPlant = new Map<string, number>();
    for (const item of params.quote.items) {
      qtyByPlant.set(item.plantId, (qtyByPlant.get(item.plantId) ?? 0) + item.quantity);
    }

    for (const [plantId, needed] of qtyByPlant.entries()) {
      const updated = await tx
        .update(products)
        .set({
          stock: sql`${products.stock} - ${needed}`,
          updatedAt: new Date(),
        })
        .where(and(eq(products.plantId, plantId), gte(products.stock, needed)))
        .returning({ plantId: products.plantId, stock: products.stock });

      if (updated.length === 0) {
        throw new Error(`INSUFFICIENT_STOCK:${plantId}`);
      }
    }

    const trackingNumber = `PBEXP${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const [insertedOrder] = await tx
      .insert(orders)
      .values({
        orderCode: params.orderCode,
        idempotencyKey: params.idempotencyKey || null,
        userUid: params.userUid || null,
        guestTokenHash: params.guestTokenHash || null,
        customerEmail: params.customerEmail || null,
        fullName: params.address.fullName,
        phone: params.address.phone,
        pincode: params.address.pincode,
        city: params.address.city,
        stateName: params.address.stateName,
        street: params.address.street,
        paymentMethod: params.paymentMethod,
        paymentStatus: params.paymentStatus,
        razorpayOrderId: params.razorpayOrderId || null,
        razorpayPaymentId: params.razorpayPaymentId || null,
        subtotal: params.quote.subtotal,
        discount: params.quote.productDiscount + params.quote.couponDiscount,
        deliveryFee: params.quote.deliveryFee,
        gstPotAmount: params.quote.gstPotAmount,
        total: params.quote.grandTotal,
        couponCode: params.quote.couponCode,
        giftWrap: Boolean(params.giftWrap),
        giftNote: params.giftNote || null,
        hidePriceOnInvoice: Boolean(params.hidePriceOnInvoice),
        stage: 0,
        status: 'Confirmed',
        trackingNumber,
      })
      .returning();

    await tx.insert(orderItems).values(
      params.quote.items.map((i) => ({
        orderId: insertedOrder.id,
        plantId: i.plantId,
        plantName: i.name,
        potStyle: i.potStyle,
        plantSize: i.plantSize,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        potExtra: i.potExtra,
        hsnCode: i.hsnCode,
        gstRatePct: i.gstRatePct,
      })),
    );

    if (params.razorpayPaymentId) {
      await tx
        .insert(paymentTransactions)
        .values({
          orderCode: params.orderCode,
          provider: 'razorpay',
          providerOrderId: params.razorpayOrderId || null,
          providerPaymentId: params.razorpayPaymentId,
          amountPaise: params.quote.grandTotal * 100,
          status: 'captured',
          rawMethod: params.paymentMethod,
        })
        .onConflictDoNothing({ target: paymentTransactions.providerPaymentId });
    }

    if (params.consents && (params.consents.emailUpdates || params.consents.smsUpdates || params.consents.whatsappUpdates)) {
      await tx.insert(notificationConsents).values({
        userUid: params.userUid || null,
        orderCode: params.orderCode,
        contactEmail: params.customerEmail || null,
        contactPhone: params.address.phone,
        emailUpdates: Boolean(params.consents.emailUpdates),
        smsUpdates: Boolean(params.consents.smsUpdates),
        whatsappUpdates: Boolean(params.consents.whatsappUpdates),
      });
    }

    return { duplicate: false as const, order: insertedOrder };
  });
}

export async function cancelAuthoritativeOrder(params: {
  orderCode: string;
  actorUid?: string | null;
  guestToken?: string | null;
  isStaff?: boolean;
  actorEmail?: string | null;
  reason: string;
}) {
  return db.transaction(async (tx) => {
    const found = await tx
      .select()
      .from(orders)
      .where(eq(orders.orderCode, params.orderCode))
      .limit(1);
    if (found.length === 0) {
      return { ok: false as const, status: 404, error: 'Order not found.' };
    }
    const order = found[0];

    const uidMatches = Boolean(params.actorUid && order.userUid && order.userUid === params.actorUid);
    const guestMatches = Boolean(
      params.guestToken &&
        order.guestTokenHash &&
        hashGuestToken(params.guestToken) === order.guestTokenHash,
    );

    if (!params.isStaff && !uidMatches && !guestMatches) {
      return { ok: false as const, status: 403, error: 'You are not authorized to cancel this order.' };
    }

    if (order.status === 'Cancelled' || order.stage === 99) {
      return { ok: false as const, status: 409, error: 'Order is already cancelled.' };
    }
    if (!params.isStaff && order.stage > 1) {
      return {
        ok: false as const,
        status: 409,
        error: 'Plants are already packed in moss for dispatch. Please request a Return or Replacement instead.',
      };
    }

    const lines = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    for (const line of lines) {
      await tx
        .update(products)
        .set({
          stock: sql`${products.stock} + ${line.quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(products.plantId, line.plantId));
    }

    const [updated] = await tx
      .update(orders)
      .set({
        stage: 99,
        status: 'Cancelled',
        cancelReason: params.reason.slice(0, 240),
        paymentStatus: order.paymentStatus === 'paid' ? 'refund_pending' : order.paymentStatus,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id))
      .returning();

    if (params.isStaff && params.actorEmail) {
      await recordAdminActivity(params.actorEmail, 'order_cancel', 'orders', params.orderCode, params.reason);
    }

    return { ok: true as const, order: updated };
  });
}

export async function recordRazorpayWebhookEvent(params: {
  webhookEventId: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  amountPaise: number;
  status: 'captured' | 'failed' | 'refunded';
  rawMethod?: string | null;
}) {
  const matchedOrders = params.razorpayOrderId
    ? await db
        .select()
        .from(orders)
        .where(eq(orders.razorpayOrderId, params.razorpayOrderId))
        .limit(1)
    : [];

  const orderCode = matchedOrders[0]?.orderCode || 'UNKNOWN';

  await db
    .insert(paymentTransactions)
    .values({
      orderCode,
      provider: 'razorpay',
      providerOrderId: params.razorpayOrderId,
      providerPaymentId: params.razorpayPaymentId,
      webhookEventId: params.webhookEventId,
      amountPaise: params.amountPaise,
      status: params.status,
      rawMethod: params.rawMethod || null,
    })
    .onConflictDoNothing({ target: paymentTransactions.webhookEventId });

  if (matchedOrders[0]) {
    const nextPaymentStatus =
      params.status === 'captured' ? 'paid' : params.status === 'refunded' ? 'refunded' : 'failed';
    await db
      .update(orders)
      .set({
        paymentStatus: nextPaymentStatus,
        ...(params.razorpayPaymentId ? { razorpayPaymentId: params.razorpayPaymentId } : {}),
        ...(params.status === 'refunded' ? { status: 'Refunded' } : {}),
        updatedAt: new Date(),
      })
      .where(eq(orders.id, matchedOrders[0].id));
  }

  return { orderCode, matched: matchedOrders.length > 0 };
}

export async function lookupOrderForCustomerOrGuest(orderCode: string, userUid?: string | null, guestToken?: string | null) {
  const rows = await db.select().from(orders).where(eq(orders.orderCode, orderCode)).limit(1);
  if (rows.length === 0) return null;
  const order = rows[0];
  const uidMatches = Boolean(userUid && order.userUid === userUid);
  const guestMatches = Boolean(guestToken && order.guestTokenHash === hashGuestToken(guestToken));
  if (!uidMatches && !guestMatches) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  return { ...order, items };
}

export async function listOrdersForAdmin(limit = 150) {
  const rows = await db.select().from(orders).orderBy(desc(orders.id)).limit(limit);
  const allItems = await db.select().from(orderItems);
  const itemsByOrder = new Map<number, typeof allItems>();
  for (const item of allItems) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }
  return rows.map((o) => ({
    ...o,
    items: itemsByOrder.get(o.id) ?? [],
  }));
}

export async function advanceOrderStageSql(actorEmail: string, orderCode: string, stage: number) {
  const clamped = Math.max(0, Math.min(4, Math.floor(stage)));
  const updated = await db
    .update(orders)
    .set({ stage: clamped, updatedAt: new Date() })
    .where(eq(orders.orderCode, orderCode))
    .returning();
  if (updated[0]) {
    await recordAdminActivity(actorEmail, 'order_stage_update', 'orders', orderCode, `stage=${clamped}`);
  }
  return updated[0] ?? null;
}

export async function createReturnClaimSql(params: {
  orderCode: string;
  userUid?: string | null;
  resolutionType: 'Replacement' | 'Refund';
  reason: string;
  details: string;
  photoUrl?: string | null;
}) {
  const claimCode = `CLM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const rows = await db
    .insert(returnRequests)
    .values({
      claimCode,
      orderCode: params.orderCode,
      userUid: params.userUid || null,
      resolutionType: params.resolutionType,
      reason: params.reason,
      details: params.details,
      photoUrl: params.photoUrl || null,
      status: 'Requested',
    })
    .returning();
  return rows[0];
}

export async function listReturnClaimsSql(limit = 100) {
  return db.select().from(returnRequests).orderBy(desc(returnRequests.id)).limit(limit);
}

export async function moderateReturnClaimSql(
  actorEmail: string,
  claimCode: string,
  status: 'Approved' | 'Replaced' | 'Refunded' | 'Rejected',
  adminNote?: string,
) {
  const updated = await db
    .update(returnRequests)
    .set({ status, adminNote: adminNote || null, updatedAt: new Date() })
    .where(eq(returnRequests.claimCode, claimCode))
    .returning();
  if (updated[0]) {
    await recordAdminActivity(actorEmail, 'return_moderate', 'return_requests', claimCode, `status=${status}`);
  }
  return updated[0] ?? null;
}

export async function listQuestionsForPlantSql(plantId: string) {
  return db
    .select()
    .from(productQuestions)
    .where(eq(productQuestions.plantId, plantId))
    .orderBy(desc(productQuestions.id))
    .limit(40);
}

export async function listAllQuestionsForAdminSql() {
  return db.select().from(productQuestions).orderBy(desc(productQuestions.id)).limit(100);
}

export async function createProductQuestionSql(params: {
  plantId: string;
  authorName: string;
  authorUid?: string | null;
  question: string;
}) {
  const rows = await db
    .insert(productQuestions)
    .values({
      plantId: params.plantId,
      authorName: params.authorName,
      authorUid: params.authorUid || null,
      question: params.question,
    })
    .returning();
  return rows[0];
}

export async function answerProductQuestionSql(actorEmail: string, id: number, answer: string) {
  const rows = await db
    .update(productQuestions)
    .set({ answer, answeredBy: actorEmail, answeredAt: new Date() })
    .where(eq(productQuestions.id, id))
    .returning();
  if (rows[0]) {
    await recordAdminActivity(actorEmail, 'question_answered', 'product_questions', String(id), answer.slice(0, 120));
  }
  return rows[0] ?? null;
}

export async function recordFeedbackMessageSql(params: {
  receiptCode: string;
  senderName: string;
  message: string;
  deliveryChannel: string;
  deliveryStatus: 'accepted' | 'error';
  providerMessageId?: string | null;
  errorDetail?: string | null;
}) {
  const rows = await db
    .insert(feedbackMessages)
    .values({
      receiptCode: params.receiptCode,
      senderName: params.senderName,
      recipientName: 'Sohan Jana',
      message: params.message,
      deliveryChannel: params.deliveryChannel,
      deliveryStatus: params.deliveryStatus,
      providerMessageId: params.providerMessageId || null,
      errorDetail: params.errorDetail || null,
    })
    .returning();
  return rows[0];
}

export async function createGrievanceTicketSql(params: {
  userUid?: string | null;
  name: string;
  email: string;
  phone?: string | null;
  orderCode?: string | null;
  category: string;
  message: string;
}) {
  const ticketNumber = `GRV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const rows = await db
    .insert(grievanceTickets)
    .values({
      ticketNumber,
      userUid: params.userUid || null,
      name: params.name,
      email: params.email,
      phone: params.phone || null,
      orderCode: params.orderCode || null,
      category: params.category,
      message: params.message,
      status: 'Open',
    })
    .returning();
  return rows[0];
}

export async function listGrievancesForAdminSql() {
  return db.select().from(grievanceTickets).orderBy(desc(grievanceTickets.id)).limit(100);
}

export async function updateGrievanceStatusSql(actorEmail: string, ticketNumber: string, status: 'Open' | 'Acknowledged' | 'Resolved') {
  const updated = await db
    .update(grievanceTickets)
    .set({ status, updatedAt: new Date() })
    .where(eq(grievanceTickets.ticketNumber, ticketNumber))
    .returning();
  if (updated[0]) {
    await recordAdminActivity(actorEmail, 'grievance_status', 'grievance_tickets', ticketNumber, `status=${status}`);
  }
  return updated[0] ?? null;
}

export async function getAdminAnalyticsReportSql() {
  const [allOrders, allUsersCount, allProducts, allReturns] = await Promise.all([
    db.select().from(orders).orderBy(desc(orders.id)),
    db.select({ count: sql<number>`count(*)::int` }).from(orders),
    db.select().from(products),
    db.select().from(returnRequests),
  ]);

  const activeOrders = allOrders.filter((o) => o.status !== 'Cancelled');
  const totalRevenue = activeOrders.reduce((s, o) => s + o.total, 0);
  const totalGstPot = activeOrders.reduce((s, o) => s + o.gstPotAmount, 0);
  const lowStockCount = allProducts.filter((p) => p.active && p.stock <= 5).length;

  return {
    totalOrders: allOrders.length,
    activeOrdersCount: activeOrders.length,
    cancelledOrdersCount: allOrders.length - activeOrders.length,
    totalRevenue,
    totalGstPot,
    lowStockCount,
    openReturnsCount: allReturns.filter((r) => r.status === 'Requested').length,
    ordersRecorded: allUsersCount[0]?.count ?? allOrders.length,
  };
}
