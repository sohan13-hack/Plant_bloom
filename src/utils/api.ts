import type {
  AdminActivityLog,
  CartItem,
  NotificationConsentState,
  PaymentMethod,
  PlantQuestion,
  PlantSize,
  PotStyle,
  StaffMember,
  StoreBanner,
  StoreCoupon,
} from '../types';

export interface QuoteApiResponse {
  items: {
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
  }[];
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
  quoteExpiresAt: number;
  quoteSignature: string;
}

export interface PincodeApiResponse {
  pincode: string;
  serviceable: boolean;
  zone: string;
  stateName: string;
  etaDays: string;
  codAvailable: boolean;
  seasonalAdvisory: string | null;
  message: string;
}

export interface VerifiedOrderApiResponse {
  verified: boolean;
  duplicate?: boolean;
  mode: 'razorpay-test' | 'demo-test';
  orderId: string;
  createdAt: string;
  quote: Omit<QuoteApiResponse, 'quoteExpiresAt' | 'quoteSignature'>;
  address: {
    fullName: string;
    phone: string;
    pincode: string;
    city: string;
    stateName: string;
    street: string;
  };
  customerEmail?: string;
  isGuest?: boolean;
  guestTrackingToken?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: 'pending' | 'paid' | 'cod_due' | 'refunded' | 'failed';
  deliveryEstimate: string;
  seasonalAdvisory?: string | null;
}

export interface ServerProductRow {
  plantId: string;
  name: string;
  scientificName: string;
  category: string;
  price: number;
  originalPrice: number;
  stock: number;
  active: boolean;
  sunlight: string;
  watering: string;
  waterEveryDays: number;
  petSafe: boolean;
  difficulty: string;
  soil: string;
  fertilizer: string;
  tempRange: string;
  origin: string;
  description: string;
  funFact: string;
  imageUrl: string | null;
  artKey: string;
  isCombo: boolean;
  hsnCode: string;
  gstRatePct: number;
}

export async function fetchHealthStatus(): Promise<{
  ok: boolean;
  razorpayConfigured: boolean;
  razorpayKeyId: string | null;
  paymentMode: 'razorpay-test' | 'demo-test';
  feedbackEmailConfigured: boolean;
}> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error('Health unavailable');
    return (await res.json()) as {
      ok: boolean;
      razorpayConfigured: boolean;
      razorpayKeyId: string | null;
      paymentMode: 'razorpay-test' | 'demo-test';
      feedbackEmailConfigured: boolean;
    };
  } catch {
    return {
      ok: false,
      razorpayConfigured: false,
      razorpayKeyId: null,
      paymentMode: 'demo-test',
      feedbackEmailConfigured: false,
    };
  }
}

export async function fetchServerCatalog(): Promise<{
  ok: true;
  products: ServerProductRow[];
  coupons: StoreCoupon[];
  banners: StoreBanner[];
} | { ok: false }> {
  try {
    const res = await fetch('/api/catalog');
    if (!res.ok) return { ok: false };
    const json = (await res.json()) as {
      products: ServerProductRow[];
      coupons: { code: string; description: string; discountType: 'percent' | 'flat'; value: number; minCart: number; active: boolean }[];
      banners: StoreBanner[];
    };
    return {
      ok: true,
      products: json.products,
      coupons: json.coupons.map((c) => ({
        code: c.code,
        desc: c.description,
        type: c.discountType,
        value: c.value,
        minCart: c.minCart,
        active: c.active,
      })),
      banners: json.banners,
    };
  } catch {
    return { ok: false };
  }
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
          plantSize: i.plantSize || 'Medium',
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

export async function createRazorpayOrderApi(
  cart: CartItem[],
  couponCode: string | null,
): Promise<
  | { ok: true; configured: false; amountPaise: number }
  | { ok: true; configured: true; keyId: string; razorpayOrderId: string; amountPaise: number; currency: string }
  | { ok: false; error: string }
> {
  try {
    const res = await fetch('/api/payments/razorpay/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart.map((i) => ({
          plantId: i.plantId,
          potStyle: i.potStyle,
          plantSize: i.plantSize || 'Medium',
          quantity: i.quantity,
        })),
        couponCode: couponCode ?? undefined,
      }),
    });
    const json = (await res.json()) as Record<string, unknown>;
    if (!res.ok) return { ok: false, error: String(json.error || 'Failed to initiate payment.') };
    if (!json.configured) {
      return { ok: true, configured: false, amountPaise: Number(json.amountPaise || 0) };
    }
    return {
      ok: true,
      configured: true,
      keyId: String(json.keyId),
      razorpayOrderId: String(json.razorpayOrderId),
      amountPaise: Number(json.amountPaise),
      currency: String(json.currency || 'INR'),
    };
  } catch {
    return { ok: false, error: 'Payment gateway unreachable.' };
  }
}

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if ((window as unknown as { Razorpay?: unknown }).Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

export async function verifyOrderWithServer(
  payload: {
    items: CartItem[];
    couponCode: string | null;
    paymentMethod: PaymentMethod;
    address: { fullName: string; phone: string; pincode: string; city: string; street: string };
    customerEmail?: string;
    quoteSignature: string;
    quoteExpiresAt: number;
    idempotencyKey: string;
    giftWrap?: boolean;
    giftNote?: string;
    hidePriceOnInvoice?: boolean;
    consents?: NotificationConsentState;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
  },
  idToken?: string | null,
): Promise<{ ok: true; data: VerifiedOrderApiResponse } | { ok: false; error: string; network?: boolean }> {
  try {
    const res = await fetch('/api/orders/confirm', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({
        ...payload,
        items: payload.items.map((i) => ({
          plantId: i.plantId,
          potStyle: i.potStyle,
          plantSize: i.plantSize || 'Medium',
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

export async function cancelOrderApi(
  orderCode: string,
  reason: string,
  auth?: { idToken?: string | null; guestToken?: string | null },
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderCode)}/cancel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(auth?.idToken ? { Authorization: `Bearer ${auth.idToken}` } : {}),
        ...(auth?.guestToken ? { 'x-guest-token': auth.guestToken } : {}),
      },
      body: JSON.stringify({ reason, guestToken: auth?.guestToken }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) return { ok: false, error: json.error || 'Unable to cancel order.' };
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error while cancelling order.' };
  }
}

export async function lookupOrderApi(
  orderCode: string,
  auth?: { idToken?: string | null; guestToken?: string | null },
): Promise<{ ok: true; order: Record<string, unknown> } | { ok: false; error: string }> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderCode)}`, {
      headers: {
        ...(auth?.idToken ? { Authorization: `Bearer ${auth.idToken}` } : {}),
        ...(auth?.guestToken ? { 'x-guest-token': auth.guestToken } : {}),
      },
    });
    const json = (await res.json().catch(() => ({}))) as { order?: Record<string, unknown>; error?: string };
    if (!res.ok || !json.order) return { ok: false, error: json.error || 'Order not found.' };
    return { ok: true, order: json.order };
  } catch {
    return { ok: false, error: 'Network error while looking up order.' };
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

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadClaimPhotoApi(
  input: File | string,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  try {
    let dataUrl = '';
    if (typeof input === 'string') {
      dataUrl = input;
    } else {
      if (input.size > 2.5 * 1024 * 1024) {
        return { ok: false, error: 'Image must be 2.5 MB or smaller.' };
      }
      dataUrl = await readFileAsDataUrl(input);
    }
    const res = await fetch('/api/uploads/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl }),
    });
    const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !json.url) return { ok: false, error: json.error || 'Image upload failed.' };
    return { ok: true, url: json.url };
  } catch {
    return { ok: false, error: 'Network error uploading photo.' };
  }
}

export async function submitReturnClaimApi(
  payload: {
    orderCode: string;
    resolutionType: 'Replacement' | 'Refund';
    reason: string;
    details: string;
    photoUrl?: string;
    guestToken?: string;
  },
  idToken?: string | null,
): Promise<{ ok: true; claimCode: string } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/returns', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        ...(payload.guestToken ? { 'x-guest-token': payload.guestToken } : {}),
      },
      body: JSON.stringify({
        orderCode: payload.orderCode,
        resolutionType: payload.resolutionType,
        reason: payload.reason,
        details: payload.details,
        photoUrl: payload.photoUrl,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { claim?: { claimCode: string }; error?: string };
    if (!res.ok || !json.claim) return { ok: false, error: json.error || 'Unable to submit claim.' };
    return { ok: true, claimCode: json.claim.claimCode };
  } catch {
    return { ok: false, error: 'Network error submitting claim.' };
  }
}

export async function fetchProductQuestionsApi(plantId: string): Promise<PlantQuestion[]> {
  try {
    const res = await fetch(`/api/questions/${encodeURIComponent(plantId)}`);
    if (!res.ok) return [];
    const json = (await res.json()) as { questions?: PlantQuestion[] };
    return json.questions ?? [];
  } catch {
    return [];
  }
}

export async function askProductQuestionApi(
  payload: { plantId: string; authorName: string; question: string },
  idToken?: string | null,
): Promise<{ ok: true; question: PlantQuestion } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/questions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => ({}))) as { question?: PlantQuestion; error?: string };
    if (!res.ok || !json.question) return { ok: false, error: json.error || 'Unable to post question.' };
    return { ok: true, question: json.question };
  } catch {
    return { ok: false, error: 'Network error posting question.' };
  }
}

export async function submitFeedbackEmailApi(payload: {
  name: string;
  message: string;
  website?: string;
  gmailAccessToken?: string | null;
}): Promise<
  | {
      ok: true;
      receiptCode: string;
      from: string;
      to: string;
      message: string;
      createdAt: string;
      channel: string;
    }
  | { ok: false; error: string }
> {
  try {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(payload.gmailAccessToken ? { 'x-gmail-access-token': payload.gmailAccessToken } : {}),
      },
      body: JSON.stringify({
        name: payload.name,
        message: payload.message,
        website: payload.website || '',
      }),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || json.accepted !== true) {
      return { ok: false, error: String(json.error || 'Email delivery service declined request.') };
    }
    return {
      ok: true,
      receiptCode: String(json.receiptCode),
      from: String(json.from),
      to: String(json.to),
      message: String(json.message),
      createdAt: String(json.createdAt),
      channel: String(json.channel || 'email'),
    };
  } catch {
    return { ok: false, error: 'Network unreachable while sending your note.' };
  }
}

export async function submitGrievanceApi(
  payload: { name: string; email: string; phone?: string; orderCode?: string; category: string; message: string },
  idToken?: string | null,
): Promise<{ ok: true; ticketNumber: string; slaNote: string } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/grievances', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => ({}))) as {
      ticket?: { ticketNumber: string };
      slaNote?: string;
      error?: string;
    };
    if (!res.ok || !json.ticket) return { ok: false, error: json.error || 'Unable to log grievance.' };
    return {
      ok: true,
      ticketNumber: json.ticket.ticketNumber,
      slaNote: json.slaNote || 'Acknowledged within 48 hours · Resolution target 30 days.',
    };
  } catch {
    return { ok: false, error: 'Network error submitting grievance.' };
  }
}

export interface AdminOverviewPayload {
  staffRole: 'owner' | 'manager' | 'support';
  analytics: {
    totalOrders: number;
    activeOrdersCount: number;
    cancelledOrdersCount: number;
    totalRevenue: number;
    totalGstPot: number;
    lowStockCount: number;
    openReturnsCount: number;
  };
  orders: Array<{
    orderCode: string;
    fullName: string;
    phone: string;
    customerEmail: string | null;
    pincode: string;
    city: string;
    stateName: string;
    street: string;
    paymentMethod: string;
    paymentStatus: string;
    total: number;
    discount: number;
    deliveryFee: number;
    gstPotAmount: number;
    stage: number;
    status: string;
    trackingNumber: string | null;
    createdAt: string;
    items: Array<{ plantId: string; plantName: string; potStyle: string; plantSize: string; quantity: number; unitPrice: number }>;
  }>;
  products: ServerProductRow[];
  coupons: Array<{
    code: string;
    description: string;
    discountType: 'percent' | 'flat';
    value: number;
    minCart: number;
    active: boolean;
  }>;
  banners: StoreBanner[];
  returns: Array<{
    claimCode: string;
    orderCode: string;
    resolutionType: string;
    reason: string;
    details: string;
    photoUrl: string | null;
    status: string;
    adminNote: string | null;
    createdAt: string;
  }>;
  grievances: Array<{
    ticketNumber: string;
    name: string;
    email: string;
    orderCode: string | null;
    category: string;
    message: string;
    status: string;
    createdAt: string;
  }>;
  questions: PlantQuestion[];
  staff: StaffMember[];
  activityLogs: AdminActivityLog[];
}

export async function fetchAdminOverviewApi(
  idToken: string,
): Promise<{ ok: true; data: AdminOverviewPayload } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/admin/overview', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const json = (await res.json().catch(() => ({}))) as AdminOverviewPayload & { error?: string };
    if (!res.ok) return { ok: false, error: json.error || 'Admin access denied.' };
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: 'Unable to reach admin server.' };
  }
}

export async function adminMutateApi<T = Record<string, unknown>>(
  path: string,
  method: 'POST' | 'PATCH',
  idToken: string,
  body: unknown,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) return { ok: false, error: json.error || 'Request failed.' };
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: 'Network error communicating with server.' };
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
