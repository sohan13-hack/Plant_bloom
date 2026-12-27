import React, { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  Check,
  Cookie,
  Copy,
  FileText,
  HelpCircle,
  Scale,
  Shield,
  Sprout,
  Trash2,
  Truck,
} from 'lucide-react';
import { submitGrievanceApi } from '../utils/api';
import { copyTextWithFallback, SITE_CONFIG } from '../utils/siteEnhancements';
import { useFirebase } from './FirebaseProvider';

export type PolicyTab =
  | 'faq'
  | 'shipping'
  | 'refund'
  | 'privacy'
  | 'cookie'
  | 'terms'
  | 'grievance';

interface PolicyHubModalProps {
  open: boolean;
  initialTab?: PolicyTab;
  onClose: () => void;
  onJumpToProfileSecurity?: () => void;
}

const TABS: { id: PolicyTab; label: string }[] = [
  { id: 'faq', label: 'Help & FAQ' },
  { id: 'shipping', label: 'Shipping' },
  { id: 'refund', label: 'Refunds & Cancel' },
  { id: 'privacy', label: 'Privacy (DPDP)' },
  { id: 'cookie', label: 'Cookies' },
  { id: 'terms', label: 'Terms' },
  { id: 'grievance', label: 'Grievance & Data Removal' },
];

export const PolicyHubModal: React.FC<PolicyHubModalProps> = ({
  open,
  initialTab = 'faq',
  onClose,
  onJumpToProfileSecurity,
}) => {
  const { firebaseUser } = useFirebase();
  const [tab, setTab] = useState<PolicyTab>(initialTab);
  const [name, setName] = useState(firebaseUser?.displayName || '');
  const [email, setEmail] = useState(firebaseUser?.email || '');
  const [phone, setPhone] = useState('');
  const [orderCode, setOrderCode] = useState('');
  const [category, setCategory] = useState('Damaged / Sick Plant');
  const [message, setMessage] = useState('');
  const [grievanceConsent, setGrievanceConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copiedContact, setCopiedContact] = useState(false);
  const [ticketResult, setTicketResult] = useState<{ ticketNumber: string; slaNote: string } | null>(null);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  const handleSubmitGrievance = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!grievanceConsent) {
      setErr('Please confirm consent for Planet Bloom to process this complaint/removal request under DPDP 2023.');
      return;
    }
    setBusy(true);
    const idToken = firebaseUser ? await firebaseUser.getIdToken().catch(() => null) : null;
    const res = await submitGrievanceApi(
      { name, email, phone, orderCode, category, message },
      idToken,
    );
    setBusy(false);
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    setTicketResult({ ticketNumber: res.ticketNumber, slaNote: res.slaNote });
    setMessage('');
    setGrievanceConsent(false);
  };

  const contactLine = SITE_CONFIG.email || 'Grievance form below';

  return (
    <Dialog
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      width="min(760px, calc(100vw - 16px))"
      padding={0}
      aria-label="Help, Policies and Grievance Redressal"
    >
      <DialogHeader
        title="Help, Policies & Grievance Desk"
        subtitle={`Last updated: ${SITE_CONFIG.lastUpdated} · Planet Bloom, West Bengal`}
        startContent={<Scale className="w-5 h-5 shrink-0 text-[var(--color-text-accent)]" aria-hidden="true" />}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        hasDivider
      />

      <div className="p-4 sm:p-6 max-h-[75dvh] overflow-y-auto space-y-4 text-[var(--pb-ink)]">
        {/* Clear Draft Disclosure */}
        <Banner
          status="warning"
          title="Policy Draft — Owner & CA/Lawyer Review Required"
          description="Verify your registered business name, GSTIN status, exact return window, and customer email/phone before high-volume commercial operations."
        />

        {/* Scrollable tab strip */}
        <div
          role="tablist"
          aria-label="Policy sections"
          className="flex gap-1.5 overflow-x-auto pb-no-scrollbar pb-1.5 border-b border-[var(--pb-border)]"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                  : 'bg-[var(--pb-bg)] text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'faq' && (
          <div className="space-y-3 text-xs leading-relaxed">
            <div className="flex items-center gap-2 font-bold text-sm">
              <HelpCircle className="w-4 h-4 text-[var(--color-text-green)]" />
              Frequently Asked Questions
            </div>
            {[
              {
                q: 'How do live plants survive courier travel across India?',
                a: 'Every live plant is hydrated before packing, anchored with damp breathable coco-moss around its root ball, and wrapped in ventilated biodegradable cardboard sleeves.',
              },
              {
                q: 'What should I do on unboxing?',
                a: 'Remove the outer sleeve carefully, mist the leaves lightly with room-temperature water, check top-inch soil moisture, and keep the plant in bright indirect shade for 48 hours before moving it to its permanent spot.',
              },
              {
                q: 'Are GST Tax Invoices provided?',
                a: 'Yes! Live plants fall under HSN 0602 (0% GST), while upgraded ceramic/stoneware/self-watering pots carry 18% GST under HSN 6912. Download your invoice anytime from your Order Tracker.',
              },
              {
                q: 'Can I order without creating an account?',
                a: 'Yes — select Guest Checkout inside the Cart Drawer. You receive an instant Order ID + private Guest Tracking Token.',
              },
            ].map((item) => (
              <div key={item.q} className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 space-y-1">
                <p className="font-bold">{item.q}</p>
                <p className="text-[var(--pb-ink-muted)]">{item.a}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 'shipping' && (
          <div className="space-y-3 text-xs leading-relaxed text-[var(--pb-ink-muted)]">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 font-bold text-sm text-[var(--pb-ink)]">
                <Truck className="w-4 h-4 text-[var(--color-text-green)]" />
                Shipping &amp; Live-Plant Packaging Policy (Draft)
              </div>
              <span className="text-[11px] font-semibold">Last updated: {SITE_CONFIG.lastUpdated}</span>
            </div>
            <p>
              <strong className="text-[var(--pb-ink)]">Dispatch Origin:</strong> {SITE_CONFIG.address}.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Delivery Zones &amp; Fee:</strong> Free moss-wrapped delivery on orders of ₹999 or above (₹79 below ₹999). Estimated transit times shown per pincode checker before checkout.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Weather &amp; Quarantine Restrictions:</strong> Live soil plants cannot be dispatched to restricted quarantine zones (e.g., Andaman &amp; Nicobar 744xxx). Dispatches may be held temporarily during extreme heatwaves or floods for plant survival.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Country of Origin:</strong> Grown and packed in India.
            </p>
          </div>
        )}

        {tab === 'refund' && (
          <div className="space-y-3 text-xs leading-relaxed text-[var(--pb-ink-muted)]">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 font-bold text-sm text-[var(--pb-ink)]">
                <Sprout className="w-4 h-4 text-[var(--color-text-green)]" />
                Cancellation, Replacement &amp; Refund Policy (Draft)
              </div>
              <span className="text-[11px] font-semibold">Last updated: {SITE_CONFIG.lastUpdated}</span>
            </div>
            <p>
              <strong className="text-[var(--pb-ink)]">Pre-Dispatch Cancellation:</strong> Orders in stage <em>Seed Planted</em> or <em>Sprouting</em> (before dispatch) can be cancelled directly from your Order Tracker or Cart Drawer with instant stock restoration.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Damaged / Wrong Plant Claim:</strong> Submit a claim with unboxing photos via Profile &rarr; Orders &amp; Photo Claims (owner-confirmed return window applies; proposed draft window: 48 hours from delivery).
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Refund Settlement:</strong> Approved prepaid refunds process back to the original payment source (Razorpay UPI/Card/NetBanking/Wallet). COD order refunds require verified bank/UPI confirmation.
            </p>
          </div>
        )}

        {tab === 'privacy' && (
          <div className="space-y-3 text-xs leading-relaxed text-[var(--pb-ink-muted)]">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 font-bold text-sm text-[var(--pb-ink)]">
                <Shield className="w-4 h-4 text-[var(--color-text-green)]" />
                Privacy Policy — DPDP Act, 2023 (Draft)
              </div>
              <span className="text-[11px] font-semibold">Last updated: {SITE_CONFIG.lastUpdated}</span>
            </div>
            <p>
              <strong className="text-[var(--pb-ink)]">Minimal Data Collected:</strong> Name, delivery address, Indian mobile number, and email are collected only to fulfill orders, verify pincode delivery, issue GST invoices, and respond to support or damage claims.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Explicit Consent &amp; Unsubscribe:</strong> Order/marketing WhatsApp, SMS, and Email toggles are never pre-ticked. Promotional emails include clear opt-out/unsubscribe instructions, and consent can be withdrawn anytime via Account Security or the Grievance desk.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Children&apos;s Data &amp; Parental Consent (DPDP Section 9):</strong> Planet Bloom is intended for adults (18+). We do not knowingly track, profile, or target ads to minors, nor collect personal data from individuals under 18 without verifiable parent or lawful guardian consent.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Third-Party Processors:</strong> Firebase Auth &amp; Cloud Firestore (<code>asia-southeast1</code>), Google Cloud SQL (<code>asia-southeast1</code>), Razorpay (for payments), Gmail/Resend email relay (strictly for contact replies), and consented GA4 analytics. Card/UPI credentials are never stored on our servers.
            </p>
            <div className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-[var(--pb-ink)]">Need your data deleted or exported?</p>
                <p className="text-[11px]">
                  Signed-in users can delete cloud account data in Profile Security; guests can submit a removal request via Grievance &amp; Data Removal.
                </p>
              </div>
              <div className="flex gap-2 flex-wrap">
                {firebaseUser && onJumpToProfileSecurity && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    label="Account Security"
                    onClick={() => {
                      onClose();
                      onJumpToProfileSecurity();
                    }}
                  />
                )}
                <Button
                  variant="primary"
                  size="sm"
                  label="Request Data Deletion"
                  onClick={() => {
                    setCategory('Privacy / DPDP Deletion Request');
                    setTab('grievance');
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {tab === 'cookie' && (
          <div className="space-y-3 text-xs leading-relaxed text-[var(--pb-ink-muted)]">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 font-bold text-sm text-[var(--pb-ink)]">
                <Cookie className="w-4 h-4 text-[var(--color-text-green)]" />
                Cookie &amp; Storage Policy (Draft)
              </div>
              <span className="text-[11px] font-semibold">Last updated: {SITE_CONFIG.lastUpdated}</span>
            </div>
            <p>
              <strong className="text-[var(--pb-ink)]">Strictly Necessary Storage:</strong> Browser <code>localStorage</code> stores your cart, wishlist, garden tracker, theme mode, and cookie preference. Campaign UTM parameters stay in <code>sessionStorage</code> for your active visit only.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Analytics Cookies (Consent-Gated):</strong> Google Analytics (GA4) scripts remain completely blocked unless you explicitly click <strong>Accept</strong> on the cookie banner. Declining or ignoring the banner keeps analytics disabled with zero reduction in store functionality.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Change Preference Anytime:</strong> Clear site storage in your browser settings or update preferences below:
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                label="Reset Cookie Choice"
                onClick={() => {
                  try {
                    window.localStorage.removeItem('pb_cookie_consent');
                    window.location.reload();
                  } catch {
                    // ignore
                  }
                }}
              />
            </div>
          </div>
        )}

        {tab === 'terms' && (
          <div className="space-y-3 text-xs leading-relaxed text-[var(--pb-ink-muted)]">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 font-bold text-sm text-[var(--pb-ink)]">
                <FileText className="w-4 h-4 text-[var(--color-text-green)]" />
                Terms &amp; Conditions (Draft)
              </div>
              <span className="text-[11px] font-semibold">Last updated: {SITE_CONFIG.lastUpdated}</span>
            </div>
            <p>
              <strong className="text-[var(--pb-ink)]">Merchant Disclosure:</strong> {SITE_CONFIG.brand} (Founder: {SITE_CONFIG.founder}) ·{' '}
              {SITE_CONFIG.legalEntityName ? SITE_CONFIG.legalEntityName : '[Legal entity name pending owner input]'} ·{' '}
              {SITE_CONFIG.gstin ? `GSTIN: ${SITE_CONFIG.gstin}` : '[GSTIN / registration status pending CA confirmation]'} · {SITE_CONFIG.address}.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Natural Botanical Variation:</strong> Every plant is living and unique; leaf counts, variegation patterns, and slight height shifts within your selected size range are natural.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Server-Authoritative Pricing:</strong> All product totals, pot upgrades, coupon eligibility, GST calculations, and shipping charges are calculated and HMAC-verified on our server before any order is accepted.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Age Eligibility:</strong> By placing an order, you confirm that you are 18 years or older, or ordering with verifiable consent from a parent/legal guardian.
            </p>
          </div>
        )}

        {tab === 'grievance' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="font-bold">Grievance Officer &amp; Data Deletion Desk</p>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={copiedContact ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  label={copiedContact ? 'Copied!' : 'Copy Details'}
                  onClick={async () => {
                    const ok = await copyTextWithFallback(
                      `${SITE_CONFIG.founder} | ${SITE_CONFIG.address} | ${contactLine}`,
                    );
                    if (ok) {
                      setCopiedContact(true);
                      window.setTimeout(() => setCopiedContact(false), 2000);
                    }
                  }}
                />
              </div>
              <p className="text-[var(--pb-ink-muted)]">
                <strong>Grievance Officer:</strong> {SITE_CONFIG.founder} · Founder &amp; Operations Lead
              </p>
              <p className="text-[var(--pb-ink-muted)]">
                <strong>Address:</strong> {SITE_CONFIG.address}
              </p>
              <p className="text-[var(--pb-ink-muted)]">
                <strong>Contact Email:</strong> {SITE_CONFIG.email || 'Pending verified domain email (use form below)'}{' '}
                {SITE_CONFIG.phoneDisplay ? `· Phone: ${SITE_CONFIG.phoneDisplay}` : ''}
              </p>
              <p className="text-[var(--pb-ink-muted)]">
                <strong>Statutory Target:</strong> Acknowledgement within 48 hours · Resolution within 1 month (Consumer Protection E-Commerce Rules, 2020 &amp; DPDP Act, 2023).
              </p>
            </div>

            {ticketResult && (
              <Banner
                status="success"
                title={`Request Logged · ${ticketResult.ticketNumber}`}
                description={ticketResult.slaNote}
              />
            )}

            {err && (
              <div role="alert">
                <Banner status="error" title={err} />
              </div>
            )}

            <form onSubmit={handleSubmitGrievance} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextInput
                  label="Your Name"
                  isRequired
                  value={name}
                  onChange={setName}
                  placeholder="Full name"
                />
                <TextInput
                  label="Email Address"
                  type="email"
                  isRequired
                  value={email}
                  onChange={setEmail}
                  placeholder="you@example.com"
                />
                <TextInput
                  label="Mobile (optional)"
                  type="tel"
                  value={phone}
                  onChange={(v) => setPhone(v.replace(/[^0-9+]/g, '').slice(0, 13))}
                  placeholder="98XXXXXXXX"
                />
                <TextInput
                  label="Order ID (optional)"
                  value={orderCode}
                  onChange={(v) => setOrderCode(v.toUpperCase())}
                  placeholder="PB-XXXXXXXX"
                />
              </div>
              <div>
                <label htmlFor="grv-category" className="block text-xs font-bold mb-1">
                  Request / Complaint Category
                </label>
                <select
                  id="grv-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-[var(--pb-bg)] border border-[var(--pb-border)] px-3 text-xs font-semibold"
                >
                  <option value="Damaged / Sick Plant">Damaged / Sick Plant on Arrival</option>
                  <option value="Payment / Double Charge">Payment / Refund Issue</option>
                  <option value="Late Dispatch / Courier">Late Dispatch / Courier Problem</option>
                  <option value="Privacy / DPDP Deletion Request">Privacy / Data Deletion Request (DPDP Act)</option>
                  <option value="Other Grievance">Other Grievance</option>
                </select>
              </div>
              <TextArea
                label="Describe your issue or deletion request"
                isRequired
                value={message}
                onChange={setMessage}
                placeholder="Include order ID, details, or which personal records you want removed..."
              />
              <label className="flex items-start gap-2 text-[11px] text-[var(--pb-ink-muted)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={grievanceConsent}
                  onChange={(e) => setGrievanceConsent(e.target.checked)}
                  className="mt-0.5 shrink-0"
                />
                <span>
                  I confirm I am 18+ (or have verifiable parent/guardian consent) and consent to Planet Bloom processing this request solely to resolve my complaint or data removal request.
                </span>
              </label>
              <Button
                type="submit"
                variant="primary"
                size="md"
                width="100%"
                isLoading={busy}
                label={busy ? 'Logging Request…' : 'Submit Request'}
              />
            </form>
          </div>
        )}
      </div>
    </Dialog>
  );
};
