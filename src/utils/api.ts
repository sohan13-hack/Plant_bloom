import type { CartItem, PotStyle } from '../types';

export interface QuoteApiResponse {
  items: {
    plantId: string;
    name: string;
    potStyle: PotStyle;
    quantity: number;
    unitPrice: number;
    mrpUnitPrice: number;
    lineTotal: number;
    inStock: boolean;
    availableStock: number;
  }[];
  mrpTotal: number;
  subtotal: number;
  productDiscount: number;
  couponCode: string | null;
  couponDiscount: number;
  couponMessage: string | null;
  deliveryFee: number;
  grandTotal: number;
  freeShippingThreshold: number;
  quoteExpiresAt: number;
  quoteSignature: string;
}

export interface PincodeApiResponse {
  pincode: string;
  serviceable: boolean;
  zone: string;
  etaDays: string;
  codAvailable: boolean;
  message: string;
}

export interface VerifiedOrderApiResponse {
  verified: boolean;
  mode: 'razorpay-test' | 'demo-test';
  orderId: string;
  createdAt: string;
  quote: Omit<QuoteApiResponse, 'quoteExpiresAt' | 'quoteSignature'>;
  address: {
    fullName: string;
    phone: string;
    pincode: string;
    city: string;
    street: string;
  };
  paymentMethod: 'UPI' | 'Card' | 'COD';
  deliveryEstimate: string;
}

export async function fetchServerQuote(
  cart: CartItem[],
  couponCode: string | null,
): Promise<{ ok: true; data: QuoteApiResponse } | { ok: false; error: string; network?: boolean }> {
  try {
    const res = await fetch('/api/pricing/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart.map((i) => ({
          plantId: i.plantId,
          potStyle: i.potStyle,
          quantity: i.quantity,
        })),
        couponCode: couponCode ?? undefined,
      }),
    });
    const json = (await res.json()) as QuoteApiResponse & { error?: string };
    if (!res.ok) return { ok: false, error: json.error || 'Could not verify cart pricing.' };
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: 'Pricing server unreachable.', network: true };
  }
}

export async function verifyOrderWithServer(payload: {
  items: CartItem[];
  couponCode: string | null;
  paymentMethod: 'UPI' | 'Card' | 'COD';
  address: { fullName: string; phone: string; pincode: string; city: string; street: string };
  quoteSignature?: string;
  quoteExpiresAt?: number;
}): Promise<{ ok: true; data: VerifiedOrderApiResponse } | { ok: false; error: string; network?: boolean }> {
  try {
    const res = await fetch('/api/orders/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        items: payload.items.map((i) => ({
          plantId: i.plantId,
          potStyle: i.potStyle,
          quantity: i.quantity,
        })),
      }),
    });
    const json = (await res.json()) as VerifiedOrderApiResponse & { error?: string };
    if (!res.ok) return { ok: false, error: json.error || 'Order verification failed.' };
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: 'Order server unreachable.', network: true };
  }
}

export async function checkPincodeApi(
  pincode: string,
): Promise<{ ok: true; data: PincodeApiResponse } | { ok: false; error: string }> {
  try {
    const res = await fetch(`/api/pincode/${encodeURIComponent(pincode.trim())}`);
    const json = (await res.json()) as PincodeApiResponse & { error?: string };
    if (!res.ok && !json.message) return { ok: false, error: 'Invalid pincode.' };
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: 'Could not reach delivery checker right now.' };
  }
}

export function reportClientError(event: string, message: string): void {
  try {
    void fetch('/api/client-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: event.slice(0, 80), message: message.slice(0, 400) }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Ignore logging failures
  }
}
