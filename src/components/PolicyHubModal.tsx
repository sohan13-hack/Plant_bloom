import React, { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { FileText, HelpCircle, Scale, Shield, Sprout, Truck } from 'lucide-react';
import { submitGrievanceApi } from '../utils/api';
import { SITE_CONFIG } from '../utils/siteEnhancements';
import { useFirebase } from './FirebaseProvider';

export type PolicyTab = 'faq' | 'shipping' | 'refund' | 'privacy' | 'terms' | 'grievance';

interface PolicyHubModalProps {
  open: boolean;
  initialTab?: PolicyTab;
  onClose: () => void;
}

const TABS: { id: PolicyTab; label: string }[] = [
  { id: 'faq', label: 'Help & FAQ' },
  { id: 'shipping', label: 'Shipping' },
  { id: 'refund', label: 'Refunds & Cancel' },
  { id: 'privacy', label: 'Privacy (DPDP)' },
  { id: 'terms', label: 'Terms' },
  { id: 'grievance', label: 'Complaints & Grievance' },
];

export const PolicyHubModal: React.FC<PolicyHubModalProps> = ({
  open,
  initialTab = 'faq',
  onClose,
}) => {
  const { firebaseUser } = useFirebase();
  const [tab, setTab] = useState<PolicyTab>(initialTab);
  const [name, setName] = useState(firebaseUser?.displayName || '');
  const [email, setEmail] = useState(firebaseUser?.email || '');
  const [phone, setPhone] = useState('');
  const [orderCode, setOrderCode] = useState('');
  const [category, setCategory] = useState('Damaged / Sick Plant');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ticketResult, setTicketResult] = useState<{ ticketNumber: string; slaNote: string } | null>(null);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  const handleSubmitGrievance = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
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
  };

  return (
    <Dialog
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      width="min(720px, calc(100vw - 20px))"
      padding={0}
      aria-label="Help, Policies and Grievance Redressal"
    >
      <DialogHeader
        title="Help, Policies & Grievance Desk"
        subtitle="Planet Bloom Nursery · Raghurampur, West Bengal"
        startContent={<Scale className="w-5 h-5 shrink-0 text-[var(--color-text-accent)]" aria-hidden="true" />}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        hasDivider
      />

      <div className="p-4 sm:p-6 max-h-[75dvh] overflow-y-auto space-y-5 text-[var(--pb-ink)]">
        {/* Scrollable tab strip */}
        <div className="flex gap-1.5 overflow-x-auto pb-no-scrollbar pb-1 border-b border-[var(--pb-border)]">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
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
            <div className="flex items-center gap-2 font-bold text-sm text-[var(--pb-ink)]">
              <Truck className="w-4 h-4 text-[var(--color-text-green)]" />
              Shipping & Live-Plant Packaging Policy
            </div>
            <p>
              <strong className="text-[var(--pb-ink)]">Dispatch Origin:</strong> Raghurampur Nursery, Paschim Medinipur, West Bengal (721xxx). Orders placed before 2:00 PM IST dispatch within 24–48 business hours.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Delivery Zones & Fee:</strong> Free moss-wrapped delivery on orders of ₹999 or above (₹79 below ₹999). Local 721xxx delivers in 1–2 days; Kolkata Metro 2–3 days; rest of India 3–6 days.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Weather & Quarantine Restrictions:</strong> During heatwaves (&gt;42°C) or cold snaps (&lt;5°C), insulated liners are added and evening dispatches are prioritized. Live soil plants cannot be shipped to restricted island quarantine zones (e.g., 744xxx).
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Country of Origin & Nursery Notice:</strong> Grown and packed in India. Please confirm state-specific nursery transit or interstate agricultural documentation requirements with a chartered accountant / counsel before scaling high-volume interstate nursery shipments.
            </p>
          </div>
        )}

        {tab === 'refund' && (
          <div className="space-y-3 text-xs leading-relaxed text-[var(--pb-ink-muted)]">
            <div className="flex items-center gap-2 font-bold text-sm text-[var(--pb-ink)]">
              <Sprout className="w-4 h-4 text-[var(--color-text-green)]" />
              48-Hour Live Arrival Guarantee, Cancellation & Refunds
            </div>
            <p>
              <strong className="text-[var(--pb-ink)]">Order Cancellation:</strong> Orders in stage <em>Seed Planted</em> or <em>Sprouting</em> (before coco-moss dispatch) can be cancelled directly from your Order Tracker with instant inventory release and full refund.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Damaged / Wrong Plant Claim (48 Hours):</strong> If a stem breaks, soil spills severely, or you receive the wrong species, submit a claim within 48 hours of delivery with a clear unboxing photo via Profile &rarr; Returns &amp; Photo Claims.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Refund Timeline:</strong> Approved prepaid refunds (UPI, Card, NetBanking, Wallets) are processed back to the original payment method within 5–7 working days. Free replacements dispatch within 48 hours of approval.
            </p>
          </div>
        )}

        {tab === 'privacy' && (
          <div className="space-y-3 text-xs leading-relaxed text-[var(--pb-ink-muted)]">
            <div className="flex items-center gap-2 font-bold text-sm text-[var(--pb-ink)]">
              <Shield className="w-4 h-4 text-[var(--color-text-green)]" />
              Privacy Policy (Digital Personal Data Protection Act, 2023)
            </div>
            <p>
              <strong className="text-[var(--pb-ink)]">Data Collected & Purpose:</strong> Name, delivery address, Indian mobile number, and email are collected solely to fulfill orders, verify pincode serviceability, provide GST invoices, and handle plant arrival claims.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Granular Consent & Withdrawal:</strong> Promotional or WhatsApp/SMS/Email order alerts are never pre-ticked. You may withdraw consent, view stored data, or permanently delete your account from Profile &rarr; Security at any time.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Retention & Storage:</strong> Payment details are handled via Razorpay; card numbers are never stored on our servers. Tax invoice records are retained per statutory Indian GST accounting periods.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Compliance Note:</strong> Grievance inquiries regarding personal data may be submitted directly via the Complaints &amp; Grievance tab and escalated to the Data Protection Board of India where applicable.
            </p>
          </div>
        )}

        {tab === 'terms' && (
          <div className="space-y-3 text-xs leading-relaxed text-[var(--pb-ink-muted)]">
            <div className="flex items-center gap-2 font-bold text-sm text-[var(--pb-ink)]">
              <FileText className="w-4 h-4 text-[var(--color-text-green)]" />
              Terms & Conditions
            </div>
            <p>
              <strong className="text-[var(--pb-ink)]">Merchant Details:</strong> Planet Bloom (Founder: Sohan Jana), QQQP+78F Raghurampur, West Bengal, India · {SITE_CONFIG.siteUrl}.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Natural Variation:</strong> Every plant is living and unique; minor leaf variations or height within the selected size bracket are natural.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Pricing & Server Verification:</strong> All prices are in INR. Final cart totals, coupons, and stock availability are authoritatively computed and cryptographically signed by our server prior to order confirmation.
            </p>
            <p>
              <strong className="text-[var(--pb-ink)]">Legal Review Reminder:</strong> Registered entity GSTIN, IEC (if exporting), FSSAI/Phytosanitary permits, and formal arbitration venue terms should be finalized with a qualified Indian Chartered Accountant / legal counsel prior to high-volume commercial launch.
            </p>
          </div>
        )}

        {tab === 'grievance' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 text-xs space-y-1">
              <p className="font-bold">Grievance Officer Disclosure (Consumer Protection E-Commerce Rules, 2020)</p>
              <p className="text-[var(--pb-ink-muted)]">
                <strong>Grievance Officer:</strong> Sohan Jana · Founder & Operations Lead
              </p>
              <p className="text-[var(--pb-ink-muted)]">
                <strong>Address:</strong> QQQP+78F Raghurampur, West Bengal, India
              </p>
              <p className="text-[var(--pb-ink-muted)]">
                <strong>Contact Email:</strong> {SITE_CONFIG.email || 'santanu77jana@gmail.com'} ·{' '}
                <strong>SLA:</strong> Acknowledgement within 48 hours · Resolution within 1 month
              </p>
            </div>

            {ticketResult && (
              <Banner
                status="success"
                title={`Complaint Logged · ${ticketResult.ticketNumber}`}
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
                  Complaint Category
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
                  <option value="Privacy / DPDP Request">Privacy / Data Removal Request</option>
                  <option value="Other Grievance">Other Grievance</option>
                </select>
              </div>
              <TextArea
                label="Describe your issue"
                isRequired
                value={message}
                onChange={setMessage}
                placeholder="Include what happened and preferred resolution..."
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                width="100%"
                isLoading={busy}
                label={busy ? 'Logging Grievance…' : 'Submit Formal Complaint'}
              />
            </form>
          </div>
        )}
      </div>
    </Dialog>
  );
};
