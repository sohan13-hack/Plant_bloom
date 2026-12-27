import { COUPONS, PLANTS, POT_OPTIONS } from '../src/data/plants';
import type { PotStyle } from '../src/types';

export interface QuoteItemInput {
  plantId: string;
  potStyle: PotStyle;
  quantity: number;
}

export interface VerifiedLineItem {
  plantId: string;
  name: string;
  potStyle: PotStyle;
  quantity: number;
  unitPrice: number;
  mrpUnitPrice: number;
  lineTotal: number;
  inStock: boolean;
  availableStock: number;
}

export interface ServerQuoteResult {
  items: VerifiedLineItem[];
  mrpTotal: number;
  subtotal: number;
  productDiscount: number;
  couponCode: string | null;
  couponDiscount: number;
  couponMessage: string | null;
  deliveryFee: number;
  grandTotal: number;
  freeShippingThreshold: number;
}

const VALID_POT_STYLES = new Set<PotStyle>(POT_OPTIONS.map((p) => p.style));
const PLANT_MAP = new Map(PLANTS.map((p) => [p.id, p]));
const POT_EXTRA_MAP = new Map(POT_OPTIONS.map((p) => [p.style, p.extra]));

export const FREE_SHIPPING_THRESHOLD = 999;
export const STANDARD_DELIVERY_FEE = 79;

export function calculateAuthoritativeQuote(
  rawItems: unknown,
  rawCoupon?: unknown,
): { ok: true; quote: ServerQuoteResult } | { ok: false; error: string } {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: 'Cart is empty.' };
  }
  if (rawItems.length > 50) {
    return { ok: false, error: 'Maximum 50 distinct items allowed per order.' };
  }

  const verifiedItems: VerifiedLineItem[] = [];
  let mrpTotal = 0;
  let subtotal = 0;

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') {
      return { ok: false, error: 'Invalid cart item payload.' };
    }
    const { plantId, potStyle, quantity } = entry as Record<string, unknown>;
    if (typeof plantId !== 'string' || !PLANT_MAP.has(plantId)) {
      return { ok: false, error: 'One or more plants were not found in the catalog.' };
    }
    if (typeof potStyle !== 'string' || !VALID_POT_STYLES.has(potStyle as PotStyle)) {
      return { ok: false, error: 'Invalid pot style selected.' };
    }
    const qty = typeof quantity === 'number' ? Math.floor(quantity) : NaN;
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      return { ok: false, error: 'Item quantity must be an integer between 1 and 50.' };
    }

    const plant = PLANT_MAP.get(plantId)!;
    const potExtra = POT_EXTRA_MAP.get(potStyle as PotStyle) ?? 0;

    if (plant.stock < qty) {
      return {
        ok: false,
        error:
          plant.stock <= 0
            ? `${plant.name} is currently out of stock.`
            : `Only ${plant.stock} unit(s) of ${plant.name} left in stock.`,
      };
    }

    const unitPrice = plant.price + potExtra;
    const mrpUnitPrice = plant.originalPrice + potExtra;
    const lineTotal = unitPrice * qty;

    mrpTotal += mrpUnitPrice * qty;
    subtotal += lineTotal;

    verifiedItems.push({
      plantId: plant.id,
      name: plant.name,
      potStyle: potStyle as PotStyle,
      quantity: qty,
      unitPrice,
      mrpUnitPrice,
      lineTotal,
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
    const coupon = COUPONS.find((c) => c.code === normalized);
    if (!coupon) {
      couponMessage = 'Unknown coupon code. Try FIRSTLEAF, BLOOM15, or JUNGLE200.';
    } else if (subtotal < coupon.minCart) {
      couponMessage = `Add ₹${(coupon.minCart - subtotal).toLocaleString('en-IN')} more to unlock ${coupon.code}.`;
    } else {
      couponCode = coupon.code;
      couponDiscount =
        coupon.type === 'percent'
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
      grandTotal,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    },
  };
}

export interface PincodeLookupResult {
  pincode: string;
  serviceable: boolean;
  zone: string;
  etaDays: string;
  codAvailable: boolean;
  message: string;
}

const PIN_ZONES: Record<string, { zone: string; etaDays: string; cod: boolean }> = {
  '1': { zone: 'North India (Delhi NCR, PB, HR, HP, J&K)', etaDays: '3–5 days', cod: true },
  '2': { zone: 'North-Central India (UP, UK)', etaDays: '3–5 days', cod: true },
  '3': { zone: 'Western India (RJ, GJ)', etaDays: '4–6 days', cod: true },
  '4': { zone: 'West-Central India (MH, GA, MP, CG)', etaDays: '3–5 days', cod: true },
  '5': { zone: 'South-Central India (AP, TS, KA)', etaDays: '3–5 days', cod: true },
  '6': { zone: 'Southern India (TN, KL, PY)', etaDays: '3–5 days', cod: true },
  '7': { zone: 'Eastern India (WB, OD, AS, NE)', etaDays: '2–4 days', cod: true },
  '8': { zone: 'East-Central India (BR, JH)', etaDays: '3–4 days', cod: true },
  '9': { zone: 'Army Postal Service (APS)', etaDays: '5–7 days', cod: false },
};

export function lookupIndianPincode(rawPin: string): PincodeLookupResult {
  const pincode = rawPin.trim();
  if (!/^[1-9]\d{5}$/.test(pincode)) {
    return {
      pincode,
      serviceable: false,
      zone: 'Invalid',
      etaDays: '—',
      codAvailable: false,
      message: 'Enter a valid 6-digit Indian pincode (e.g. 721101 or 560001).',
    };
  }

  // Local fast lane directly from Raghurampur, West Bengal (721xxx)
  if (pincode.startsWith('721')) {
    return {
      pincode,
      serviceable: true,
      zone: 'Local Raghurampur Nursery Zone (West Bengal)',
      etaDays: '1–2 days',
      codAvailable: true,
      message: `Express nursery delivery to ${pincode} in 1–2 days · Cash on Delivery available`,
    };
  }

  // West Bengal & Kolkata metro band
  if (pincode.startsWith('700') || pincode.startsWith('711') || pincode.startsWith('712') || pincode.startsWith('713')) {
    return {
      pincode,
      serviceable: true,
      zone: 'Kolkata & South Bengal Priority Zone',
      etaDays: '2–3 days',
      codAvailable: true,
      message: `Priority moss-wrapped delivery to ${pincode} in 2–3 days · Cash on Delivery available`,
    };
  }

  const info = PIN_ZONES[pincode[0]];
  if (!info) {
    return {
      pincode,
      serviceable: false,
      zone: 'Unsupported',
      etaDays: '—',
      codAvailable: false,
      message: `Delivery to ${pincode} is not currently available.`,
    };
  }

  return {
    pincode,
    serviceable: true,
    zone: info.zone,
    etaDays: info.etaDays,
    codAvailable: info.cod,
    message: `Moss-wrapped delivery to ${pincode} in ${info.etaDays} · ${
      info.cod ? 'Cash on Delivery available' : 'Prepaid orders only'
    }`,
  };
}
