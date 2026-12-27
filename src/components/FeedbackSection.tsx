import React, { useEffect, useRef, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  Check,
  CheckCircle2,
  Copy,
  Leaf,
  Mail,
  RefreshCw,
  Send,
  Sparkles,
  TicketCheck,
} from 'lucide-react';
import { FAQ_ITEMS } from '../data/plantDoctorDb';
import { FeedbackEntry, QueryTicket } from '../types';
import { submitFeedbackEmailApi } from '../utils/api';
import { generateShortCode } from '../utils/cloudSync';
import { copyTextWithFallback, SITE_CONFIG } from '../utils/siteEnhancements';
import { useFirebase } from './FirebaseProvider';
import { PolicyTab } from './PolicyHubModal';
import { UtmHiddenInputs } from './SiteChromeExtras';

interface FeedbackSectionProps {
  feedbacks: FeedbackEntry[];
  tickets: QueryTicket[];
  isCloudSignedIn?: boolean;
  onOpenPolicy?: (tab: PolicyTab) => void;
  onCelebrate?: (x: number, y: number) => void;
  onSubmitFeedback: (entry: FeedbackEntry, x: number, y: number) => void;
  onSubmitTicket: (ticket: QueryTicket) => void;
}

type LeafPhase = 'idle' | 'sending' | 'printing' | 'stamped' | 'leaf' | 'sent' | 'error';

interface AcceptedReceipt {
  receiptCode: string;
  from: string;
  to: string;
  message: string;
  dateStr: string;
  timeStr: string;
  channel: string;
}

const MAX_MESSAGE_CHARS = 90;

const BARCODE_BARS = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3];

export const FeedbackSection: React.FC<FeedbackSectionProps> = ({
  feedbacks,
  tickets,
  isCloudSignedIn,
  onOpenPolicy,
  onCelebrate,
  onSubmitFeedback,
  onSubmitTicket,
}) => {
  const { gmailAccessToken } = useFirebase();

  // Leaf Message Box state
  const [senderName, setSenderName] = useState('');
  const [leafMessage, setLeafMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [phase, setPhase] = useState<LeafPhase>('idle');
  const [leafError, setLeafError] = useState('');
  const [receipt, setReceipt] = useState<AcceptedReceipt | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);

  const sendingLockRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Ask a Plant Query state
  const [qName, setQName] = useState('');
  const [qEmail, setQEmail] = useState('');
  const [qCat, setQCat] = useState('Order & Delivery');
  const [qMsg, setQMsg] = useState('');
  const [qConsent, setQConsent] = useState(false);
  const [qErrors, setQErrors] = useState<{
    name?: string;
    email?: string;
    msg?: string;
    consent?: string;
  }>({});
  const [latestTicket, setLatestTicket] = useState<QueryTicket | null>(null);
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const formatReceiptDateTime = (iso: string) => {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) {
      return {
        dateStr: new Date().toLocaleDateString('en-IN'),
        timeStr: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      };
    }
    return {
      dateStr: dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      timeStr: dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    };
  };

  const triggerLeafSend = async () => {
    if (sendingLockRef.current) return;

    const cleanName = senderName.trim();
    const cleanMsg = leafMessage.slice(0, MAX_MESSAGE_CHARS);

    if (!cleanName) {
      setLeafError('Please enter your name before sending.');
      return;
    }
    if (!cleanMsg.trim()) {
      setLeafError('Write a short message (up to 90 characters) before sending.');
      return;
    }

    clearTimers();
    sendingLockRef.current = true;
    setLeafError('');
    setPhase('sending');

    const res = await submitFeedbackEmailApi({
      name: cleanName,
      message: cleanMsg,
      website: honeypot,
      gmailAccessToken,
    });

    if (!res.ok) {
      sendingLockRef.current = false;
      setPhase('error');
      setLeafError(res.error || 'Could not send message right now. Your text is preserved below.');
      return;
    }

    const { dateStr, timeStr } = formatReceiptDateTime(res.createdAt);
    const accepted: AcceptedReceipt = {
      receiptCode: res.receiptCode,
      from: res.from,
      to: res.to,
      message: res.message,
      dateStr,
      timeStr,
      channel: res.channel,
    };
    setReceipt(accepted);

    const rect = stageRef.current?.getBoundingClientRect();
    const burstX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const burstY = rect ? rect.top + 80 : 220;

    onSubmitFeedback(
      {
        id: res.receiptCode,
        rating: 5,
        reaction: 'Leaf Mail',
        comment: `${res.from}: ${res.message}`,
        createdAt: dateStr,
      },
      burstX,
      burstY,
    );

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setPhase('sent');
      onCelebrate?.(burstX, burstY);
      setPopupOpen(true);
      sendingLockRef.current = false;
      return;
    }

    // Full multi-stage mechanical printer -> READY TO GO stamp -> folded green leaf flight -> burst popup
    setPhase('printing');
    timersRef.current.push(
      window.setTimeout(() => setPhase('stamped'), 1200),
      window.setTimeout(() => setPhase('leaf'), 1950),
      window.setTimeout(() => {
        setPhase('sent');
        onCelebrate?.(burstX, burstY);
        setPopupOpen(true);
        sendingLockRef.current = false;
      }, 3050),
    );
  };

  const handleResetLeafBox = () => {
    clearTimers();
    sendingLockRef.current = false;
    setPopupOpen(false);
    setReceipt(null);
    setLeafError('');
    setLeafMessage('');
    setPhase('idle');
  };

  const handleMessageKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void triggerLeafSend();
    }
  };

  const handleTicket = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: { name?: string; email?: string; msg?: string; consent?: string } = {};
    if (qName.trim().length < 2) errs.name = 'Please enter your full name (at least 2 characters).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(qEmail.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if (qMsg.trim().length < 8) errs.msg = 'Please share a bit more detail (at least 8 characters).';
    if (!qConsent) errs.consent = 'Please confirm consent (18+ or guardian consent) to submit.';
    setQErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const t: QueryTicket = {
      ticketNumber: generateShortCode('PB-2026', 6),
      name: qName.trim(),
      email: qEmail.trim(),
      category: qCat,
      message: qMsg.trim(),
      createdAt: new Date().toLocaleDateString('en-IN'),
      status: isCloudSignedIn ? 'Open' : 'Logged locally',
    };
    onSubmitTicket(t);
    setLatestTicket(t);
    setCopiedTicket(false);
    setQErrors({});
    setQName('');
    setQEmail('');
    setQMsg('');
    setQConsent(false);
  };

  const handleCopyTicket = async (code: string) => {
    const ok = await copyTextWithFallback(code);
    if (ok) {
      setCopiedTicket(true);
      window.setTimeout(() => setCopiedTicket(false), 2000);
    }
  };

  const handleCopyAddress = async () => {
    const ok = await copyTextWithFallback(SITE_CONFIG.address);
    if (ok) {
      setCopiedAddr(true);
      window.setTimeout(() => setCopiedAddr(false), 2000);
    }
  };

  const isBusy = phase === 'sending' || phase === 'printing' || phase === 'stamped' || phase === 'leaf';
  const remaining = MAX_MESSAGE_CHARS - leafMessage.length;

  const sendButtonLabel =
    phase === 'sending'
      ? 'Sending…'
      : phase === 'printing' || phase === 'stamped' || phase === 'leaf'
        ? 'Printing receipt…'
        : phase === 'sent'
          ? '✓ Sent'
          : 'Send';

  return (
    <section id="feedback" className="py-20 px-4 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1380px] space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <p className="pb-font-pixel text-[10px] tracking-widest text-[var(--pb-ink-muted)]">
            SEND FEEDBACK · LEAF MESSAGE BOX
          </p>
          <h2 className="pb-font-display text-[clamp(2rem,4vw,3.25rem)] font-extrabold leading-tight text-[var(--pb-ink)] [text-wrap:balance]">
            Tell us how your jungle is growing
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Primary Leaf Message Box */}
          <Card elevation="low" padding={6} className="flex flex-col justify-between gap-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void triggerLeafSend();
              }}
              className="flex flex-col gap-4"
              noValidate
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="pb-font-display text-2xl font-extrabold flex items-center gap-2">
                    <Leaf className="w-5 h-5 text-forest-700 dark:text-lime-neon" aria-hidden="true" />
                    Leaf Message Box
                  </h3>
                  <p className="text-xs text-[var(--pb-ink-muted)] mt-0.5">
                    Press Enter to send, Shift+Enter for a new line (90-char limit).
                  </p>
                </div>
                <span
                  aria-live="polite"
                  className={`text-xs font-extrabold tabular-nums px-2.5 py-1 rounded-lg border ${
                    remaining <= 10
                      ? 'border-rose-500/40 text-rose-700 dark:text-rose-300 bg-rose-500/10'
                      : 'border-[var(--pb-border)] text-[var(--pb-ink-muted)] bg-[var(--pb-bg)]'
                  }`}
                >
                  {leafMessage.length} / {MAX_MESSAGE_CHARS}
                </span>
              </div>

              {/* Hidden spam honeypot */}
              <div
                aria-hidden="true"
                className="absolute -left-[9999px] w-px h-px overflow-hidden opacity-0 pointer-events-none"
              >
                <label htmlFor="pb-leaf-website">Website</label>
                <input
                  id="pb-leaf-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="pb-leaf-name"
                  className="block text-xs font-bold text-[var(--pb-ink)] mb-1.5"
                >
                  Enter your name
                </label>
                <input
                  id="pb-leaf-name"
                  type="text"
                  maxLength={60}
                  required
                  disabled={isBusy}
                  value={senderName}
                  onChange={(e) => {
                    setSenderName(e.target.value);
                    if (leafError) setLeafError('');
                  }}
                  placeholder="Enter your name"
                  className="w-full min-h-[42px] rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-3.5 py-2 text-sm text-[var(--pb-ink)] disabled:opacity-60"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="pb-leaf-message"
                    className="block text-xs font-bold text-[var(--pb-ink)]"
                  >
                    Message
                  </label>
                  <span className="text-[11px] text-[var(--pb-ink-muted)]">
                    Enter = Send · Shift+Enter = New line
                  </span>
                </div>
                <textarea
                  id="pb-leaf-message"
                  rows={3}
                  maxLength={MAX_MESSAGE_CHARS}
                  required
                  disabled={isBusy}
                  value={leafMessage}
                  onKeyDown={handleMessageKeyDown}
                  onChange={(e) => {
                    setLeafMessage(e.target.value.slice(0, MAX_MESSAGE_CHARS));
                    if (leafError) setLeafError('');
                  }}
                  placeholder="Write a quick note for Sohan…"
                  aria-describedby="pb-leaf-counter-note"
                  className="w-full rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-3.5 py-2.5 text-sm text-[var(--pb-ink)] resize-none disabled:opacity-60"
                />
                <p id="pb-leaf-counter-note" className="text-[11px] text-[var(--pb-ink-muted)] mt-1">
                  {remaining} characters remaining · Prints a physical nursery receipt once accepted.
                </p>
              </div>

              {leafError && (
                <div role="alert" className="space-y-2">
                  <Banner
                    status="error"
                    title={leafError}
                    endContent={
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        icon={<RefreshCw className="w-3.5 h-3.5" />}
                        label="Retry"
                        onClick={() => void triggerLeafSend()}
                      />
                    }
                  />
                </div>
              )}

              <div className="flex items-center gap-2.5">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  width="100%"
                  isDisabled={isBusy || phase === 'sent'}
                  icon={
                    phase === 'sent' ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Send className="w-4 h-4" aria-hidden="true" />
                    )
                  }
                  label={sendButtonLabel}
                />
                {phase === 'sent' && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    label="New"
                    onClick={handleResetLeafBox}
                  />
                )}
              </div>
            </form>

            {/* Mechanical Printer Slot & Fold-to-Leaf Stage (ONLY active once backend accepted) */}
            <div
              ref={stageRef}
              aria-live="polite"
              className="relative rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 overflow-hidden min-h-[150px] flex flex-col justify-end"
            >
              {/* Status LED + Printer Mouth */}
              <div
                className={`relative z-10 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-4 py-2.5 flex items-center justify-between ${
                  phase === 'printing' ? 'pb-animate-slot-jitter' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`w-2.5 h-2.5 rounded-full ${
                      phase === 'printing' || phase === 'sending'
                        ? 'bg-lime-neon pb-animate-led-blink'
                        : phase === 'sent'
                          ? 'bg-emerald-500'
                          : phase === 'error'
                            ? 'bg-rose-500'
                            : 'bg-[var(--pb-border)]'
                    }`}
                  />
                  <span className="pb-font-pixel text-[9px] text-[var(--pb-ink-muted)] tracking-wider">
                    {phase === 'idle' && 'PRINTER SLOT READY'}
                    {phase === 'sending' && 'DELIVERING TO SERVICE…'}
                    {phase === 'printing' && 'PRINTING RECEIPT…'}
                    {phase === 'stamped' && 'STAMPING READY TO GO'}
                    {phase === 'leaf' && 'FOLDING GREEN LEAF…'}
                    {phase === 'sent' && 'READY TO GO · DISPATCHED'}
                    {phase === 'error' && 'SEND PAUSED — TEXT KEPT'}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[var(--pb-ink-muted)]">
                  {receipt ? receipt.receiptCode : '90 CHAR DISPATCH'}
                </span>
              </div>

              {/* Emerging Receipt + Leaf Animation */}
              {receipt && (phase === 'printing' || phase === 'stamped' || phase === 'leaf') && (
                <div className="relative mt-3 flex justify-center">
                  <div
                    className={`relative w-full max-w-xs bg-[#fdfcf5] text-[#1a1c14] rounded-t-lg border border-[#dce3ce] shadow-lg px-4 pt-4 pb-5 ${
                      phase === 'printing'
                        ? 'pb-animate-receipt-print'
                        : phase === 'stamped'
                          ? 'pb-animate-receipt-tear'
                          : 'pb-animate-leaf-fold'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono border-b border-dashed border-[#aab593] pb-1.5 mb-2">
                      <span>FROM: {receipt.from}</span>
                      <span>TO: {receipt.to}</span>
                    </div>
                    <p className="font-mono text-xs leading-snug break-words mb-3 text-[#12140e]">
                      {receipt.message}
                    </p>
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#5a6b2a] mb-2">
                      <span>{receipt.dateStr}</span>
                      <span>{receipt.timeStr}</span>
                    </div>

                    {/* Crisp SVG Barcode */}
                    <svg
                      viewBox="0 0 120 20"
                      className="w-full h-5"
                      role="img"
                      aria-label={`Receipt barcode ${receipt.receiptCode}`}
                    >
                      {BARCODE_BARS.reduce<{ x: number; nodes: React.ReactNode[] }>(
                        (acc, w, idx) => {
                          const x = acc.x;
                          acc.nodes.push(
                            <rect
                              key={idx}
                              x={x}
                              y={0}
                              width={w * 2.2}
                              height={18}
                              fill={idx % 2 === 0 ? '#12140e' : 'transparent'}
                            />,
                          );
                          return { x: x + w * 2.4, nodes: acc.nodes };
                        },
                        { x: 4, nodes: [] },
                      ).nodes}
                    </svg>
                    <p className="text-center font-mono text-[9px] tracking-[0.22em] text-[#3e481d] mt-1">
                      {receipt.receiptCode}
                    </p>

                    {/* Torn jagged bottom edge */}
                    <svg
                      viewBox="0 0 240 12"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className="absolute -bottom-2.5 left-0 w-full h-3"
                    >
                      <polygon
                        fill="#fdfcf5"
                        points="0,0 12,11 24,0 36,11 48,0 60,11 72,0 84,11 96,0 108,11 120,0 132,11 144,0 156,11 168,0 180,11 192,0 204,11 216,0 228,11 240,0"
                      />
                    </svg>

                    {/* READY TO GO rubber stamp (never "SENT") */}
                    {(phase === 'stamped' || phase === 'leaf') && (
                      <div
                        className="pb-animate-stamp-slam absolute right-3 top-7 border-2 border-emerald-700 text-emerald-800 bg-emerald-100/90 px-2.5 py-1 rounded font-mono text-[11px] font-black tracking-widest uppercase shadow-sm"
                        aria-label="READY TO GO stamp"
                      >
                        READY TO GO
                      </div>
                    )}
                  </div>

                  {/* Dotted trail & floating spinning green leaf */}
                  {phase === 'leaf' && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <svg
                        viewBox="0 0 180 140"
                        aria-hidden="true"
                        className="w-44 h-36 opacity-80"
                      >
                        <path
                          d="M 20 120 Q 75 75 150 18"
                          fill="none"
                          stroke="#5a6b2a"
                          strokeWidth="2"
                          strokeDasharray="4 6"
                        />
                      </svg>
                      <div className="pb-animate-leaf-flight absolute">
                        <Leaf className="w-9 h-9 text-emerald-600 fill-lime-neon" />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {feedbacks.length > 0 && phase === 'idle' && (
                <div className="mt-3 pt-3 border-t border-[var(--pb-border)] space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  <p className="text-[11px] font-bold text-[var(--pb-ink-muted)]">
                    Recent community notes ({feedbacks.length})
                  </p>
                  {feedbacks.slice(0, 4).map((fb) => (
                    <div
                      key={fb.id}
                      className="text-xs text-[var(--pb-ink)] bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] rounded-xl p-2 flex items-start justify-between gap-2"
                    >
                      <p className="leading-snug break-words min-w-0">“{fb.comment}”</p>
                      <span className="shrink-0 text-[10px] font-bold text-[var(--pb-ink-muted)] whitespace-nowrap">
                        {fb.createdAt}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* Ask a Plant Query Form */}
          <Card elevation="low" padding={6} className="flex flex-col">
            <form noValidate onSubmit={handleTicket} className="flex flex-col gap-4 flex-1">
              <UtmHiddenInputs />
              <div>
                <h3 className="pb-font-display text-2xl font-extrabold flex items-center gap-2">
                  <Mail className="w-5 h-5 text-sunset" aria-hidden="true" />
                  Ask a Plant Query
                </h3>
                <p className="text-xs text-[var(--pb-ink-muted)] mt-0.5">
                  {isCloudSignedIn
                    ? 'Submit a question — saved securely to your account.'
                    : 'Submit a question and get an instant support ticket number.'}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <p className="text-xs font-semibold text-[var(--pb-ink)]">
                    Nursery: {SITE_CONFIG.address}
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={copiedAddr ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    label={copiedAddr ? 'Address copied' : 'Copy address'}
                    onClick={() => void handleCopyAddress()}
                  />
                </div>
              </div>

              {Object.keys(qErrors).length > 0 && (
                <div role="alert">
                  <Banner
                    status="error"
                    title="Please fix the highlighted fields below before submitting your ticket."
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextInput
                  label="Full name"
                  isLabelHidden
                  isRequired
                  value={qName}
                  onChange={(val) => {
                    setQName(val);
                    if (qErrors.name) setQErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  status={qErrors.name ? { type: 'error', message: qErrors.name } : undefined}
                  placeholder="Full name"
                />
                <TextInput
                  label="Email address"
                  isLabelHidden
                  isRequired
                  type="email"
                  value={qEmail}
                  onChange={(val) => {
                    setQEmail(val);
                    if (qErrors.email) setQErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  status={qErrors.email ? { type: 'error', message: qErrors.email } : undefined}
                  placeholder="Email address"
                />
              </div>

              <select
                value={qCat}
                onChange={(e) => setQCat(e.target.value)}
                aria-label="Query category"
                className="min-h-[40px] rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-3.5 py-2 text-sm text-[var(--pb-ink)]"
              >
                <option>Order &amp; Delivery</option>
                <option>Plant Care Help</option>
                <option>Bulk / Office Gifting</option>
                <option>Pots &amp; Accessories</option>
                <option>Feedback &amp; Ideas</option>
              </select>

              <div className="flex-1">
                <TextArea
                  label="Your question"
                  isLabelHidden
                  isRequired
                  rows={4}
                  value={qMsg}
                  onChange={(val) => {
                    setQMsg(val);
                    if (qErrors.msg) setQErrors((prev) => ({ ...prev, msg: undefined }));
                  }}
                  status={qErrors.msg ? { type: 'error', message: qErrors.msg } : undefined}
                  placeholder="Write your question here…"
                />
              </div>

              <div className="space-y-1">
                <label className="flex items-start gap-2.5 text-xs text-[var(--pb-ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={qConsent}
                    onChange={(e) => {
                      setQConsent(e.target.checked);
                      if (qErrors.consent) setQErrors((prev) => ({ ...prev, consent: undefined }));
                    }}
                    className="mt-0.5 rounded accent-[var(--pb-green-primary)]"
                  />
                  <span>
                    I confirm I am 18+ (or have verifiable parental/guardian consent under DPDP Act
                    2023) and consent to Planet Bloom replying to this query.{' '}
                    {onOpenPolicy && (
                      <button
                        type="button"
                        onClick={() => onOpenPolicy('privacy')}
                        className="underline font-bold cursor-pointer"
                      >
                        Privacy Policy
                      </button>
                    )}
                  </span>
                </label>
                {qErrors.consent && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {qErrors.consent}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                width="100%"
                label="Generate Support Ticket"
              />

              {latestTicket && (
                <div role="status">
                  <Banner
                    status="success"
                    icon={<TicketCheck className="w-5 h-5 shrink-0" />}
                    title={`TICKET ${latestTicket.ticketNumber}`}
                    description={`${latestTicket.category} · Saved for ${latestTicket.name} (${tickets.length} total)`}
                    endContent={
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={copiedTicket ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        label={copiedTicket ? 'Copied!' : 'Copy'}
                        onClick={() => void handleCopyTicket(latestTicket.ticketNumber)}
                      />
                    }
                  />
                </div>
              )}
            </form>
          </Card>
        </div>

        {/* FAQ Accordion */}
        <div className="max-w-3xl mx-auto space-y-4">
          <h3 className="pb-font-display text-2xl sm:text-3xl font-extrabold text-center">
            Frequently asked questions
          </h3>
          <Card padding={2}>
            <CollapsibleGroup type="single" hasDividers defaultValue="faq-0" density="balanced">
              {FAQ_ITEMS.map((item, idx) => (
                <Collapsible
                  key={item.q}
                  value={`faq-${idx}`}
                  trigger={<span className="font-bold text-sm text-[var(--pb-ink)]">{item.q}</span>}
                >
                  <p className="text-sm leading-relaxed text-[var(--pb-ink-muted)]">{item.a}</p>
                </Collapsible>
              ))}
            </CollapsibleGroup>
          </Card>
        </div>
      </div>

      {/* Leaf Message Box Success Popup */}
      <Dialog
        isOpen={popupOpen}
        onOpenChange={(next) => {
          if (!next) setPopupOpen(false);
        }}
        aria-label="Leaf message delivered"
        width="min(440px, calc(100vw - 16px))"
        padding={0}
      >
        <DialogHeader
          title="Leaf Note Ready to Go"
          subtitle={receipt ? `Receipt ${receipt.receiptCode}` : 'Dispatched to Sohan Jana'}
          onOpenChange={(next) => {
            if (!next) setPopupOpen(false);
          }}
          hasDivider
        />
        <div className="p-6 text-center space-y-4 pb-animate-simple-fade">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-lime-neon" />
          </div>
          <div className="flex items-center justify-center gap-2 text-xs font-extrabold text-emerald-700 dark:text-lime-neon">
            <Sparkles className="w-4 h-4" />
            <span>READY TO GO</span>
            <Leaf className="w-4 h-4" />
          </div>
          {receipt && (
            <div className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 text-left text-xs space-y-1">
              <p>
                <strong>From:</strong> {receipt.from} → <strong>To:</strong> {receipt.to}
              </p>
              <p className="italic">“{receipt.message}”</p>
              <p className="text-[11px] text-[var(--pb-ink-muted)]">
                {receipt.dateStr} · {receipt.timeStr}
              </p>
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
            <Button
              variant="primary"
              size="lg"
              label="Share another message"
              onClick={handleResetLeafBox}
            />
            <Button
              variant="secondary"
              size="lg"
              label="Close"
              onClick={() => setPopupOpen(false)}
            />
          </div>
        </div>
      </Dialog>
    </section>
  );
};
