import React, { useEffect, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Drawer } from '@astryxdesign/core/Drawer';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  Tag,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { COUPONS, PLANTS } from '../data/plants';
import {
  CartItem,
  DemoUser,
  NotificationConsentState,
  Order,
  PaymentMethod,
  Plant,
  SavedAddress,
  SavedItem,
  StoreCoupon,
} from '../types';
import {
  QuoteApiResponse,
  cancelOrderApi,
  checkPincodeApi,
  createRazorpayOrderApi,
  fetchServerQuote,
  loadRazorpayCheckoutScript,
  reportClientError,
  verifyOrderWithServer,
} from '../utils/api';
import { copyTextWithFallback } from '../utils/siteEnhancements';
import { formatINR } from '../utils/storage';
import { PlantMedia } from './BotanicalArt';
import { useFirebase } from './FirebaseProvider';
import { UtmHiddenInputs } from './SiteChromeExtras';

interface CartDrawerProps {
  open: boolean;
  isNight: boolean;
  potBounce: boolean;
  cart: CartItem[];
  saved: SavedItem[];
  user: DemoUser | null;
  orders: Order[];
  catalogPlants?: Plant[];
  coupons?: StoreCoupon[];
  onClose: () => void;
  onUpdateQty: (plantId: string, potStyle: string, delta: number, plantSize?: string) => void;
  onRemoveItem: (plantId: string, potStyle: string, plantSize?: string) => void;
  onSaveForLater: (item: CartItem) => void;
  onMoveToCart: (savedItem: SavedItem) => void;
  onRemoveSaved: (savedItem: SavedItem) => void;
  onLogin: (user: DemoUser) => void;
  onGoogleSignIn?: () => Promise<boolean>;
  onOpenAuth?: (tab?: 'login' | 'signup') => void;
  onOpenProfile?: () => void;
  defaultAddress?: SavedAddress | null;
  authBusy?: boolean;
  isCloudSignedIn?: boolean;
  isEmailVerified?: boolean;
  onLogout: () => void;
  onPlaceOrder: (order: Order) => void;
  onCancelOrder?: (orderId: string, reason: string) => void;
  onViewInvoice?: (order: Order) => void;
}

const TRACK_STAGES = [
  { label: 'Seed Planted', desc: 'Order confirmed & logged at nursery' },
  { label: 'Sprouting', desc: 'Healthy plant picked & inspected' },
  { label: 'Moss Packed', desc: 'Root ball cocooned in damp coco-moss' },
  { label: 'On The Way', desc: 'Out with green courier partner' },
  { label: 'Bloomed!', desc: 'Delivered safely to your doorstep' },
];

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  isNight,
  potBounce,
  cart,
  saved,
  user,
  orders,
  catalogPlants,
  coupons,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onSaveForLater,
  onMoveToCart,
  onRemoveSaved,
  onGoogleSignIn,
  onOpenAuth,
  onOpenProfile,
  defaultAddress,
  authBusy,
  isCloudSignedIn,
  isEmailVerified,
  onLogout,
  onPlaceOrder,
  onCancelOrder,
  onViewInvoice,
}) => {
  const { firebaseUser } = useFirebase();
  const plantsCatalog = catalogPlants && catalogPlants.length > 0 ? catalogPlants : PLANTS;
  const activeCoupons =
    coupons && coupons.length > 0
      ? coupons
      : COUPONS.map((c) => ({ ...c, active: true }));

  const [step, setStep] = useState<'cart' | 'login' | 'address' | 'tracking'>('cart');
  const [guestMode, setGuestMode] = useState(false);
  const [guestEmail, setGuestEmail] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [copiedCoupon, setCopiedCoupon] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);

  const [address, setAddress] = useState({
    fullName: defaultAddress?.fullName || user?.name || '',
    phone: defaultAddress?.phone || user?.phone || '',
    pincode: defaultAddress?.pincode || '',
    city: defaultAddress?.city || user?.city || 'Raghurampur, West Bengal',
    street: defaultAddress?.street || '',
  });
  const [pincodeHint, setPincodeHint] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftNote, setGiftNote] = useState('');
  const [hidePriceOnInvoice, setHidePriceOnInvoice] = useState(false);
  // DPDP Act 2023: notification consents MUST remain unchecked by default
  const [consents, setConsents] = useState<NotificationConsentState>({
    emailUpdates: false,
    smsUpdates: false,
    whatsappUpdates: false,
  });

  const [latestOrderId, setLatestOrderId] = useState<string | null>(null);
  const [serverQuote, setServerQuote] = useState<QuoteApiResponse | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => `PB-IDEM-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    if (!open || cart.length === 0) {
      setServerQuote(null);
      setQuoteError(null);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setQuoteBusy(true);
      const res = await fetchServerQuote(cart, appliedCoupon);
      if (!active) return;
      setQuoteBusy(false);
      if (res.ok) {
        setServerQuote(res.data);
        setQuoteError(null);
        setIdempotencyKey(`PB-IDEM-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      } else {
        setServerQuote(null);
        setQuoteError(res.network ? 'Pricing server unreachable — please wait or retry.' : res.error);
      }
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, cart, appliedCoupon]);

  useEffect(() => {
    if (!open) return;
    if (defaultAddress) {
      setAddress({
        fullName: defaultAddress.fullName,
        phone: defaultAddress.phone,
        pincode: defaultAddress.pincode,
        city: defaultAddress.city,
        street: defaultAddress.street,
      });
    } else if (user) {
      setAddress((prev) => ({
        ...prev,
        fullName: prev.fullName || user.name,
        phone: prev.phone || user.phone || '',
        city: prev.city || user.city,
      }));
    }
  }, [open, defaultAddress, user]);

  useEffect(() => {
    if (address.pincode.length === 6) {
      let alive = true;
      void checkPincodeApi(address.pincode).then((res) => {
        if (!alive) return;
        if (res.ok) {
          setPincodeHint(res.data.seasonalAdvisory ? `${res.data.message} · ${res.data.seasonalAdvisory}` : res.data.message);
        }
      });
      return () => {
        alive = false;
      };
    }
    setPincodeHint(null);
    return undefined;
  }, [address.pincode]);

  useEffect(() => {
    if (step === 'login' && ((isCloudSignedIn && isEmailVerified) || guestMode)) {
      setStep('address');
    }
  }, [step, isCloudSignedIn, isEmailVerified, guestMode]);

  const localSubtotal = cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
  const localMrpTotal = cart.reduce((acc, item) => {
    const p = plantsCatalog.find((x) => x.id === item.plantId);
    const extra = item.unitPrice - (p?.price ?? item.unitPrice);
    return acc + ((p?.originalPrice ?? item.unitPrice) + extra) * item.quantity;
  }, 0);
  const localProductDiscount = Math.max(0, localMrpTotal - localSubtotal);

  const couponObj = activeCoupons.find((c) => c.code === appliedCoupon);
  const localCouponDiscount =
    couponObj && localSubtotal >= couponObj.minCart
      ? couponObj.type === 'percent'
        ? Math.round((localSubtotal * couponObj.value) / 100)
        : couponObj.value
      : 0;

  const localDeliveryFee = localSubtotal === 0 || localSubtotal >= 999 ? 0 : 79;
  const localGrandTotal = Math.max(0, localSubtotal - localCouponDiscount + localDeliveryFee);

  const mrpTotal = serverQuote?.mrpTotal ?? localMrpTotal;
  const subtotal = serverQuote?.subtotal ?? localSubtotal;
  const productDiscount = serverQuote?.productDiscount ?? localProductDiscount;
  const couponDiscount = serverQuote?.couponDiscount ?? localCouponDiscount;
  const deliveryFee = serverQuote?.deliveryFee ?? localDeliveryFee;
  const grandTotal = serverQuote?.grandTotal ?? localGrandTotal;

  const handleApplyCoupon = (codeRaw?: string) => {
    const code = (codeRaw ?? couponInput).trim().toUpperCase();
    const match = activeCoupons.find((c) => c.code === code);
    if (!match) {
      setCouponMsg('Unknown code. Try FIRSTLEAF, BLOOM15, or JUNGLE200.');
      return;
    }
    if (subtotal < match.minCart) {
      setCouponMsg(`Add ${formatINR(match.minCart - subtotal)} more to unlock ${code}.`);
      return;
    }
    setAppliedCoupon(code);
    setCouponInput(code);
    setCouponMsg(`${code} applied — verifying total with server…`);
  };

  const handleCheckoutClick = () => {
    setCheckoutError(null);
    if (quoteError) {
      setCouponMsg(quoteError);
      return;
    }
    if ((!isCloudSignedIn || !isEmailVerified) && !guestMode) setStep('login');
    else setStep('address');
  };

  const runOrderConfirmation = async (rzpPayment?: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => {
    if (!serverQuote) {
      setCheckoutError('Signed server price quote unavailable. Please refresh your cart and retry.');
      setSubmitBusy(false);
      return;
    }

    const idToken = firebaseUser ? await firebaseUser.getIdToken().catch(() => null) : null;
    const verified = await verifyOrderWithServer(
      {
        items: cart,
        couponCode: appliedCoupon,
        paymentMethod: payMethod,
        address,
        customerEmail: guestMode ? guestEmail : user?.email,
        quoteSignature: serverQuote.quoteSignature,
        quoteExpiresAt: serverQuote.quoteExpiresAt,
        idempotencyKey,
        giftWrap,
        giftNote: giftWrap ? giftNote : undefined,
        hidePriceOnInvoice: giftWrap ? hidePriceOnInvoice : false,
        consents,
        ...(rzpPayment ?? {}),
      },
      idToken,
    );

    setSubmitBusy(false);

    if (!verified.ok) {
      if (verified.network) {
        reportClientError('order_confirm_network_failure', verified.error);
      }
      setCheckoutError(verified.error);
      return;
    }

    const authoritativeOrder: Order = {
      id: verified.data.orderId,
      createdAt: verified.data.createdAt,
      items: verified.data.quote.items.map((i) => ({
        plantId: i.plantId,
        potStyle: i.potStyle,
        plantSize: i.plantSize,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
      subtotal: verified.data.quote.subtotal,
      deliveryFee: verified.data.quote.deliveryFee,
      gstPotAmount: verified.data.quote.gstPotAmount,
      total: verified.data.quote.grandTotal,
      discount: verified.data.quote.productDiscount + verified.data.quote.couponDiscount,
      couponCode: verified.data.quote.couponCode,
      address: verified.data.address,
      customerEmail: verified.data.customerEmail,
      isGuest: verified.data.isGuest,
      guestTrackingToken: verified.data.guestTrackingToken,
      giftWrap,
      giftNote: giftWrap ? giftNote : undefined,
      hidePriceOnInvoice: giftWrap ? hidePriceOnInvoice : false,
      paymentMethod: verified.data.paymentMethod,
      paymentStatus: verified.data.paymentStatus,
      razorpayOrderId: rzpPayment?.razorpayOrderId,
      razorpayPaymentId: rzpPayment?.razorpayPaymentId,
      status: 'Confirmed',
      stage: 0,
    };
    onPlaceOrder(authoritativeOrder);
    setLatestOrderId(authoritativeOrder.id);
    setAppliedCoupon(null);
    setCouponMsg(null);
    setGiftWrap(false);
    setGiftNote('');
    setHidePriceOnInvoice(false);
    setStep('tracking');
  };

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);

    const cleanedPhone = address.phone.replace(/[\s\-().]/g, '').replace(/^\+91|^0/, '');
    if (!/^[6-9]\d{9}$/.test(cleanedPhone)) {
      setCheckoutError('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    if (guestMode && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(guestEmail.trim())) {
      setCheckoutError('Enter a valid email address for your guest order receipt.');
      return;
    }
    if (!serverQuote) {
      setCheckoutError('Waiting for signed quote from server. Please try again in a second.');
      return;
    }

    setSubmitBusy(true);

    if (payMethod !== 'COD') {
      const rzpOrder = await createRazorpayOrderApi(cart, appliedCoupon);
      if (!rzpOrder.ok) {
        setSubmitBusy(false);
        setCheckoutError(rzpOrder.error);
        return;
      }

      if (rzpOrder.configured) {
        const scriptOk = await loadRazorpayCheckoutScript();
        const RazorpayCtor = (window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
        }).Razorpay;

        if (!scriptOk || !RazorpayCtor) {
          setSubmitBusy(false);
          setCheckoutError('Unable to load Razorpay Test Checkout script. Disable blockers and retry.');
          return;
        }

        const rzp = new RazorpayCtor({
          key: rzpOrder.keyId,
          amount: rzpOrder.amountPaise,
          currency: rzpOrder.currency,
          name: 'Planet Bloom Nursery',
          description: 'Live Plants & Artisanal Pots (Test Mode)',
          order_id: rzpOrder.razorpayOrderId,
          prefill: {
            name: address.fullName,
            email: guestMode ? guestEmail : user?.email || '',
            contact: cleanedPhone,
          },
          theme: { color: '#245741' },
          modal: {
            ondismiss: () => {
              setSubmitBusy(false);
              setCheckoutError('Payment window closed before completion. No amount was charged.');
            },
          },
          handler: (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            void runOrderConfirmation({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
          },
        });
        rzp.open();
        return;
      }
    }

    await runOrderConfirmation();
  };

  const trackedOrder = orders.find((o) => o.id === latestOrderId) ?? orders[0] ?? null;

  const handleCancelTrackedOrder = async () => {
    if (!trackedOrder) return;
    setCancelBusy(true);
    const idToken = firebaseUser ? await firebaseUser.getIdToken().catch(() => null) : null;
    const res = await cancelOrderApi(trackedOrder.id, 'Customer requested cancellation', {
      idToken,
      guestToken: trackedOrder.guestTrackingToken ?? null,
    });
    setCancelBusy(false);
    if (!res.ok) {
      setCheckoutError(res.error);
      return;
    }
    onCancelOrder?.(trackedOrder.id, 'Cancelled by customer');
  };

  return (
    <Drawer
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      side="end"
      width={460}
      padding={0}
      label="Shopping Cart"
    >
      <div className="min-h-full bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] flex flex-col">
        {/* Header with bouncing terracotta pot target */}
        <div className="px-5 py-4 border-b border-[var(--pb-border)] flex items-center justify-between gap-3 sticky top-0 z-10 bg-[var(--pb-surface-solid)]">
          <div className="flex items-center gap-2.5 min-w-0">
            {step !== 'cart' && (
              <Button
                variant="ghost"
                size="sm"
                isIconOnly
                icon={<ArrowLeft className="w-4 h-4" />}
                label="Back to cart"
                onClick={() => setStep('cart')}
              />
            )}
            <div className={`w-9 h-9 rounded-xl bg-lime-neon/25 flex items-center justify-center shrink-0 ${potBounce ? 'animate-pot-bounce' : ''}`}>
              <svg width="24" height="24" viewBox="0 0 28 28" aria-hidden="true">
                <path d="M14 14 C10 8 8 4 12 4 C14 4 14 9 14 14 Z" fill="#245741" />
                <path d="M14 14 C18 8 21 5 18 4 C15 3 14 9 14 14 Z" fill="#C6FF3D" />
                <path d="M7 14 H21 L19 25 H9 Z" fill="#C97B55" />
                <rect x="6" y="13" width="16" height="3" rx="1.5" fill="#B26541" />
              </svg>
            </div>
            <div className="min-w-0">
              <h2 className="pb-font-display text-lg font-extrabold leading-tight truncate">
                {step === 'cart'
                  ? `Your Plant Pot (${cart.reduce((s, i) => s + i.quantity, 0)})`
                  : step === 'login'
                    ? 'Checkout Sign In or Guest'
                    : step === 'address'
                      ? 'Delivery & Pay'
                      : 'Seed Order Tracker'}
              </h2>
              <p className="text-[11px] text-[var(--pb-ink-muted)] truncate">
                {deliveryFee === 0 && subtotal > 0 ? 'Free moss-wrapped delivery unlocked' : 'Free shipping above ₹999'}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            isIconOnly
            icon={<X className="w-5 h-5" />}
            label="Close cart"
            onClick={onClose}
          />
        </div>

        {/* Body */}
        <div className="flex-1 p-5 space-y-5">
          {step === 'cart' && (
            <>
              {user && (
                <div className="flex items-center justify-between text-xs bg-[var(--pb-surface-muted)]/60 rounded-xl px-3.5 py-2">
                  <span className="flex items-center gap-1.5 font-medium">
                    <UserCheck className="w-4 h-4 text-[var(--color-text-green)]" />
                    {isCloudSignedIn ? `Synced as ${user.name}` : `Signed in as ${user.name}`}
                  </span>
                  <button type="button" onClick={onLogout} className="underline text-[var(--pb-ink-muted)] cursor-pointer min-h-[36px] px-1">
                    Sign out
                  </button>
                </div>
              )}

              {cart.length === 0 ? (
                <EmptyState
                  icon={<ShoppingBag className="w-9 h-9" />}
                  title="Your pot is empty right now"
                  description="Add a Monstera, Tulsi, or succulent and watch it fly right in!"
                  actions={
                    orders.length > 0 ? (
                      <Button
                        variant="secondary"
                        size="md"
                        label={`Track Latest Order (${orders[0].id})`}
                        onClick={() => setStep('tracking')}
                      />
                    ) : undefined
                  }
                />
              ) : (
                <div className="space-y-3">
                  {cart.map((item) => {
                    const plant = plantsCatalog.find((p) => p.id === item.plantId);
                    if (!plant) return null;
                    const sizeLabel = item.plantSize || 'Medium';
                    return (
                      <div
                        key={`${item.plantId}-${item.potStyle}-${sizeLabel}`}
                        className="flex gap-3 p-3 rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)]"
                      >
                        <div className="w-18 h-18 rounded-xl overflow-hidden shrink-0">
                          <PlantMedia plant={plant} isNight={isNight} preferPhoto={Boolean(plant.imageUrl)} />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate">{plant.name}</p>
                              <p className="text-[11px] text-[var(--pb-ink-muted)]">
                                {sizeLabel} · {item.potStyle}
                              </p>
                            </div>
                            <span className="text-sm font-extrabold tabular-nums shrink-0">
                              {formatINR(item.unitPrice * item.quantity)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <div className="flex items-center rounded-lg border border-[var(--pb-border)] bg-[var(--pb-surface-solid)]">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.plantId, item.potStyle, -1, sizeLabel)}
                                aria-label="Decrease quantity"
                                className="p-2 hover:bg-[var(--pb-surface-muted)] cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-2.5 text-xs font-bold tabular-nums">{item.quantity}</span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.plantId, item.potStyle, 1, sizeLabel)}
                                aria-label="Increase quantity"
                                className="p-2 hover:bg-[var(--pb-surface-muted)] cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <div className="flex items-center gap-2 text-[11px]">
                              <button
                                type="button"
                                onClick={() => onSaveForLater(item)}
                                className="flex items-center gap-1 text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)] cursor-pointer min-h-[36px] px-1.5"
                              >
                                <Bookmark className="w-3 h-3" />
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(item.plantId, item.potStyle, sizeLabel)}
                                aria-label="Remove item"
                                className="text-[var(--color-text-error)] hover:opacity-80 cursor-pointer p-2"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Coupons */}
              {cart.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-[var(--pb-border)]">
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <TextInput
                        label="Apply Coupon"
                        startIcon={<Tag className="w-3.5 h-3.5" />}
                        value={couponInput}
                        onChange={(val) => setCouponInput(val)}
                        placeholder="BLOOM15 / JUNGLE200"
                      />
                    </div>
                    <Button
                      variant="secondary"
                      size="md"
                      label="Apply"
                      onClick={() => handleApplyCoupon()}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeCoupons.map((c) => (
                      <div key={c.code} className="inline-flex items-center rounded-md border border-[var(--pb-border)] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => handleApplyCoupon(c.code)}
                          className={`px-2.5 py-1.5 text-[10px] font-bold cursor-pointer ${
                            appliedCoupon === c.code
                              ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                              : 'text-[var(--pb-ink-muted)] hover:bg-[var(--pb-surface-muted)]'
                          }`}
                        >
                          {c.code}
                        </button>
                        <button
                          type="button"
                          aria-label={`Copy coupon ${c.code}`}
                          title={`Copy ${c.code}`}
                          onClick={async () => {
                            const ok = await copyTextWithFallback(c.code);
                            if (ok) {
                              setCopiedCoupon(c.code);
                              window.setTimeout(() => setCopiedCoupon((cur) => (cur === c.code ? null : cur)), 1800);
                            }
                          }}
                          className="px-2 py-1.5 border-l border-[var(--pb-border)] text-[10px] text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)] cursor-pointer inline-flex items-center gap-0.5"
                        >
                          {copiedCoupon === c.code ? (
                            <>
                              <Check className="w-3 h-3 text-[var(--color-text-success)]" />
                              <span className="text-[9px] font-bold">Copied!</span>
                            </>
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                  {couponMsg && (
                    <p className="text-[11px] font-medium text-[var(--color-text-success)]">{couponMsg}</p>
                  )}
                </div>
              )}

              {/* Price Summary */}
              {cart.length > 0 && (
                <div className="rounded-2xl bg-[var(--pb-bg)] border border-[var(--pb-border)] p-4 space-y-2 text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[var(--pb-ink-muted)]">Total MRP</span>
                    <span>{formatINR(mrpTotal)}</span>
                  </div>
                  <div className="flex justify-between text-[var(--color-text-success)]">
                    <span>Catalog Savings</span>
                    <span>−{formatINR(productDiscount)}</span>
                  </div>
                  {couponDiscount > 0 && (
                    <div className="flex justify-between text-[var(--color-text-success)]">
                      <span>Coupon ({appliedCoupon})</span>
                      <span>−{formatINR(couponDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[var(--pb-ink-muted)]">Moss-Wrap Delivery</span>
                    <span>{deliveryFee === 0 ? 'FREE' : formatINR(deliveryFee)}</span>
                  </div>
                  {(serverQuote?.gstPotAmount ?? 0) > 0 && (
                    <div className="flex justify-between text-[11px] text-[var(--pb-ink-muted)]">
                      <span>Incl. 18% GST on Pot Upgrades (Plants 0%)</span>
                      <span>{formatINR(serverQuote!.gstPotAmount)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-[var(--pb-border)] flex justify-between text-base font-extrabold">
                    <span>Total Payable</span>
                    <span>{formatINR(grandTotal)}</span>
                  </div>
                </div>
              )}

              {/* Saved for Later */}
              {saved.length > 0 && (
                <div className="pt-4 border-t border-[var(--pb-border)] space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--pb-ink-muted)]">
                    Saved for Later ({saved.length})
                  </h3>
                  {saved.map((item) => {
                    const plant = plantsCatalog.find((p) => p.id === item.plantId);
                    if (!plant) return null;
                    return (
                      <div key={`${item.plantId}-${item.potStyle}`} className="flex items-center gap-3 p-2.5 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)]">
                        <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0">
                          <PlantMedia plant={plant} isNight={isNight} preferPhoto={Boolean(plant.imageUrl)} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold truncate">{plant.name}</p>
                          <p className="text-[11px] text-[var(--pb-ink-muted)] tabular-nums">{formatINR(plant.price)}</p>
                        </div>
                        <Button
                          variant="primary"
                          size="sm"
                          label="Move"
                          onClick={() => onMoveToCart(item)}
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          isIconOnly
                          icon={<Trash2 className="w-3.5 h-3.5" />}
                          label="Remove saved item"
                          onClick={() => onRemoveSaved(item)}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {step === 'login' && (
            <div className="space-y-4">
              <Banner
                status="info"
                icon={<ShieldCheck className="w-4 h-4 shrink-0" />}
                title="Sign In or Continue as Guest"
                description={
                  isCloudSignedIn && !isEmailVerified
                    ? 'Your email is signed in but not verified yet — verify your link or use Guest Checkout below.'
                    : 'Sign in with Email, Google, or Mobile OTP to sync your garden & orders — or place a fast Guest Order.'
                }
              />

              {onOpenAuth && (
                <Button
                  variant="primary"
                  size="lg"
                  width="100%"
                  label={isCloudSignedIn && !isEmailVerified ? 'Verify Email / Phone OTP' : 'Sign In (Email / OTP / Password)'}
                  onClick={() => onOpenAuth('login')}
                />
              )}

              {onGoogleSignIn && !isCloudSignedIn && (
                <Button
                  variant="secondary"
                  size="lg"
                  width="100%"
                  isLoading={authBusy}
                  label={authBusy ? 'Signing in…' : 'Continue with Google'}
                  onClick={async () => {
                    const ok = await onGoogleSignIn();
                    if (ok) setStep('address');
                  }}
                />
              )}

              <Button
                variant="secondary"
                size="lg"
                width="100%"
                label="Continue with Guest Checkout (No Password)"
                onClick={() => {
                  setGuestMode(true);
                  setStep('address');
                }}
              />

              {onOpenAuth && !isCloudSignedIn && (
                <p className="text-center text-xs text-[var(--pb-ink-muted)]">
                  New to Planet Bloom?{' '}
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="font-bold text-[var(--pb-ink)] underline hover:opacity-80 cursor-pointer"
                  >
                    Create a free account
                  </button>
                </p>
              )}

              {isCloudSignedIn && onOpenProfile && (
                <Button
                  variant="secondary"
                  size="md"
                  width="100%"
                  label="Open Account & Profile"
                  onClick={onOpenProfile}
                />
              )}
            </div>
          )}

          {step === 'address' && (
            <form onSubmit={handleConfirmOrder} className="space-y-4">
              <UtmHiddenInputs />

              {guestMode && (
                <div className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>Guest Checkout</span>
                    <button
                      type="button"
                      onClick={() => {
                        setGuestMode(false);
                        setStep('login');
                      }}
                      className="underline text-[var(--pb-ink-muted)] cursor-pointer"
                    >
                      Sign in instead
                    </button>
                  </div>
                  <TextInput
                    label="Receipt Email"
                    type="email"
                    isRequired
                    value={guestEmail}
                    onChange={(val) => setGuestEmail(val)}
                    placeholder="you@example.com"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextInput
                  label="Full name"
                  isRequired
                  value={address.fullName}
                  onChange={(val) => setAddress({ ...address, fullName: val })}
                  placeholder="Full name"
                />
                <TextInput
                  label="Indian Mobile (+91)"
                  type="tel"
                  isRequired
                  inputMode="numeric"
                  value={address.phone}
                  onChange={(val) => setAddress({ ...address, phone: val.replace(/[^0-9+]/g, '').slice(0, 13) })}
                  placeholder="98XXXXXXXX"
                />
                <TextInput
                  label="Pincode"
                  isRequired
                  inputMode="numeric"
                  value={address.pincode}
                  onChange={(val) => setAddress({ ...address, pincode: val.replace(/\D/g, '').slice(0, 6) })}
                  placeholder="6-digit pincode"
                />
                <TextInput
                  label="City"
                  isRequired
                  value={address.city}
                  onChange={(val) => setAddress({ ...address, city: val })}
                  placeholder="City"
                />
              </div>

              {pincodeHint && (
                <p className="text-[11px] font-medium text-[var(--color-text-success)]">{pincodeHint}</p>
              )}

              <TextInput
                label="Flat, building, street"
                isRequired
                value={address.street}
                onChange={(val) => setAddress({ ...address, street: val })}
                placeholder="Flat, building, street"
              />

              {/* Gifting options */}
              <div className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={giftWrap}
                    onChange={(e) => setGiftWrap(e.target.checked)}
                    className="w-4 h-4 accent-[var(--color-accent)]"
                  />
                  <Gift className="w-4 h-4 text-[var(--color-text-green)]" />
                  Gift this order (eco cotton-twine wrap + message card)
                </label>
                {giftWrap && (
                  <div className="space-y-2 pl-6">
                    <TextInput
                      label="Personal Gift Note"
                      value={giftNote}
                      onChange={(val) => setGiftNote(val.slice(0, 200))}
                      placeholder="Happy Birthday! Hope this Monstera thrives."
                    />
                    <label className="flex items-center gap-2 text-[11px] text-[var(--pb-ink-muted)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hidePriceOnInvoice}
                        onChange={(e) => setHidePriceOnInvoice(e.target.checked)}
                        className="w-4 h-4 accent-[var(--color-accent)]"
                      />
                      Hide item prices on printed gift packing slip
                    </label>
                  </div>
                )}
              </div>

              {/* Payment Methods */}
              <div className="space-y-2">
                <p className="text-xs font-bold">Payment Method (Razorpay Test / Demo Mode)</p>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {(['UPI', 'Card', 'NetBanking', 'Wallet', 'COD'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={`min-h-[42px] px-2 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        payMethod === m
                          ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)] border-transparent'
                          : 'bg-[var(--pb-bg)] border-[var(--pb-border)] text-[var(--pb-ink)] hover:bg-[var(--pb-surface-muted)]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Explicit DPDP Act 2023 Opt-In Updates */}
              <div className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 space-y-1.5">
                <p className="text-[11px] font-bold">Order Tracking Updates Consent (optional — DPDP Act 2023)</p>
                <div className="flex flex-wrap gap-3 text-[11px] text-[var(--pb-ink-muted)]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consents.emailUpdates}
                      onChange={(e) => setConsents((c) => ({ ...c, emailUpdates: e.target.checked }))}
                      className="w-4 h-4 accent-[var(--color-accent)]"
                    />
                    Email
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consents.smsUpdates}
                      onChange={(e) => setConsents((c) => ({ ...c, smsUpdates: e.target.checked }))}
                      className="w-4 h-4 accent-[var(--color-accent)]"
                    />
                    SMS
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consents.whatsappUpdates}
                      onChange={(e) => setConsents((c) => ({ ...c, whatsappUpdates: e.target.checked }))}
                      className="w-4 h-4 accent-[var(--color-accent)]"
                    />
                    WhatsApp
                  </label>
                </div>
              </div>

              {checkoutError && (
                <div role="alert">
                  <Banner status="error" title={checkoutError} />
                </div>
              )}

              <div className="rounded-xl bg-[var(--pb-surface-muted)]/60 p-3 flex justify-between items-center text-sm font-extrabold tabular-nums">
                <span>
                  Order Total{' '}
                  {serverQuote && (
                    <span className="ml-1 text-[10px] font-bold text-[var(--color-text-success)]">
                      (server signed)
                    </span>
                  )}
                </span>
                <span>{formatINR(grandTotal)}</span>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                width="100%"
                isLoading={submitBusy || quoteBusy}
                label={submitBusy ? 'Processing Order…' : `Confirm Order (${payMethod}) · ${formatINR(grandTotal)}`}
              />
            </form>
          )}

          {step === 'tracking' && trackedOrder && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-[var(--pb-surface-muted)]/60 p-4 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 mx-auto text-[var(--color-text-success)]" />
                <p className="pb-font-display text-xl font-extrabold">Order {trackedOrder.id}</p>
                <p className="text-xs text-[var(--pb-ink-muted)] tabular-nums">
                  {trackedOrder.paymentMethod} · {formatINR(trackedOrder.total)} · {trackedOrder.address.city}
                </p>
                {trackedOrder.status === 'Cancelled' && (
                  <p className="text-xs font-bold text-[var(--color-text-error)]">
                    Cancelled — stock restored to Raghurampur Nursery
                  </p>
                )}
                {trackedOrder.guestTrackingToken && (
                  <p className="text-[11px] font-mono bg-[var(--pb-bg)] px-2.5 py-1.5 rounded-lg border border-[var(--pb-border)]">
                    Save Guest Track Token: {trackedOrder.guestTrackingToken}
                  </p>
                )}

                {trackedOrder.status !== 'Cancelled' && (
                  <>
                    <div className="flex justify-center pt-2">
                      <svg width="150" height="120" viewBox="0 0 150 120" aria-hidden="true">
                        <ellipse cx="75" cy="104" rx="48" ry="10" fill="#7D533B" opacity="0.55" />
                        <ellipse cx="75" cy="99" rx="10" ry="6" fill="#C97B55" />
                        {trackedOrder.stage >= 1 && (
                          <path d="M75 96 L75 74" stroke="#53A548" strokeWidth="5" strokeLinecap="round" />
                        )}
                        {trackedOrder.stage >= 2 && (
                          <>
                            <path d="M75 76 C56 72 52 58 62 54 C70 52 75 66 75 76 Z" fill="#C6FF3D" />
                            <path d="M75 74 C94 70 98 56 88 52 C80 50 75 64 75 74 Z" fill="#4BA356" />
                          </>
                        )}
                        {trackedOrder.stage >= 3 && (
                          <path d="M75 74 L75 40" stroke="#3B8746" strokeWidth="4.5" strokeLinecap="round" />
                        )}
                        {trackedOrder.stage >= 4 && (
                          <g>
                            {[0, 72, 144, 216, 288].map((a) => (
                              <ellipse key={a} cx="75" cy="24" rx="9" ry="13" fill="#FF7FA8" transform={`rotate(${a} 75 36)`} />
                            ))}
                            <circle cx="75" cy="36" r="7" fill="#C6FF3D" />
                          </g>
                        )}
                      </svg>
                    </div>
                    <p className="pb-font-pixel text-[10px] text-[var(--color-text-success)]">
                      Stage {Math.min(trackedOrder.stage, 4) + 1}/5: {TRACK_STAGES[Math.min(trackedOrder.stage, 4)].label}
                    </p>
                  </>
                )}
              </div>

              {trackedOrder.status !== 'Cancelled' && (
                <div className="space-y-3">
                  {TRACK_STAGES.map((st, idx) => {
                    const done = idx <= trackedOrder.stage;
                    return (
                      <div key={st.label} className="flex items-start gap-3">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold ${
                            done
                              ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                              : 'border border-[var(--pb-border)] text-[var(--pb-ink-muted)]'
                          }`}
                        >
                          {done ? <Sprout className="w-3.5 h-3.5" /> : idx + 1}
                        </span>
                        <div>
                          <p className={`text-sm font-bold ${done ? 'text-[var(--pb-ink)]' : 'text-[var(--pb-ink-muted)]'}`}>
                            {st.label}
                          </p>
                          <p className="text-xs text-[var(--pb-ink-muted)]">{st.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {checkoutError && (
                <div role="alert">
                  <Banner status="error" title={checkoutError} />
                </div>
              )}

              <div className="space-y-2 pt-1">
                {onViewInvoice && (
                  <Button
                    variant="secondary"
                    size="md"
                    width="100%"
                    label="View / Download GST Tax Invoice"
                    onClick={() => onViewInvoice(trackedOrder)}
                  />
                )}
                {trackedOrder.stage <= 1 && trackedOrder.status !== 'Cancelled' && (
                  <Button
                    variant="ghost"
                    size="md"
                    width="100%"
                    isLoading={cancelBusy}
                    label="Cancel Order (Before Dispatch)"
                    onClick={handleCancelTrackedOrder}
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Checkout Footer */}
        {step === 'cart' && cart.length > 0 && (
          <div className="p-4 border-t border-[var(--pb-border)] bg-[var(--pb-surface-solid)] sticky bottom-0">
            <Button
              variant="primary"
              size="lg"
              width="100%"
              label={`Proceed to Checkout · ${formatINR(grandTotal)}`}
              onClick={handleCheckoutClick}
            />
          </div>
        )}
      </div>
    </Drawer>
  );
};
