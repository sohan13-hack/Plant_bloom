import React, { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Check, Copy, Mail, Send, Star, TicketCheck } from 'lucide-react';
import { FAQ_ITEMS } from '../data/plantDoctorDb';
import { FeedbackEntry, QueryTicket } from '../types';
import { generateShortCode } from '../utils/cloudSync';
import { copyTextWithFallback } from '../utils/siteEnhancements';
import { UtmHiddenInputs } from './SiteChromeExtras';

interface FeedbackSectionProps {
  feedbacks: FeedbackEntry[];
  tickets: QueryTicket[];
  isCloudSignedIn?: boolean;
  onSubmitFeedback: (entry: FeedbackEntry, x: number, y: number) => void;
  onSubmitTicket: (ticket: QueryTicket) => void;
}

const REACTIONS = [
  { emoji: '🥀', label: 'Wilted' },
  { emoji: '🌱', label: 'Sprouting' },
  { emoji: '🌿', label: 'Leafy' },
  { emoji: '🌷', label: 'Budding' },
  { emoji: '🌺', label: 'Blooming' },
];

export const FeedbackSection: React.FC<FeedbackSectionProps> = ({
  feedbacks,
  tickets,
  isCloudSignedIn,
  onSubmitFeedback,
  onSubmitTicket,
}) => {
  const [rating, setRating] = useState(5);
  const [reaction, setReaction] = useState('Blooming');
  const [comment, setComment] = useState('');
  const [thankYou, setThankYou] = useState(false);

  const [qName, setQName] = useState('');
  const [qEmail, setQEmail] = useState('');
  const [qCat, setQCat] = useState('Order & Delivery');
  const [qMsg, setQMsg] = useState('');
  const [qErrors, setQErrors] = useState<{ name?: string; email?: string; msg?: string }>({});
  const [latestTicket, setLatestTicket] = useState<QueryTicket | null>(null);
  const [copiedTicket, setCopiedTicket] = useState(false);

  const handleFeedback = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    onSubmitFeedback(
      {
        id: generateShortCode('FB', 10),
        rating,
        reaction,
        comment: comment.trim() || 'Loved exploring Planet Bloom!',
        createdAt: new Date().toLocaleDateString('en-IN'),
      },
      rect.left + rect.width / 2,
      rect.top + 80,
    );
    setComment('');
    setThankYou(true);
    window.setTimeout(() => setThankYou(false), 5000);
  };

  const handleTicket = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: { name?: string; email?: string; msg?: string } = {};
    if (qName.trim().length < 2) errs.name = 'Please enter your full name (at least 2 characters).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(qEmail.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if (qMsg.trim().length < 8) errs.msg = 'Please share a bit more detail (at least 8 characters).';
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
  };

  const handleCopyTicket = async (code: string) => {
    const ok = await copyTextWithFallback(code);
    if (ok) {
      setCopiedTicket(true);
      window.setTimeout(() => setCopiedTicket(false), 2000);
    }
  };

  return (
    <section id="feedback" className="py-20 px-4 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1380px] space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <p className="pb-font-pixel text-[10px] tracking-widest text-[var(--pb-ink-muted)]">
            COMMUNITY &amp; SUPPORT
          </p>
          <h2 className="pb-font-display text-[clamp(2rem,4vw,3.25rem)] font-extrabold leading-tight text-[var(--pb-ink)] [text-wrap:balance]">
            Tell us how your jungle is growing
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Feedback Form */}
          <Card elevation="low" padding={6} className="flex flex-col">
            <form onSubmit={handleFeedback} className="flex flex-col gap-5 flex-1">
              <div>
                <h3 className="pb-font-display text-2xl font-extrabold">Vibe Check Feedback</h3>
                <p className="text-xs text-[var(--pb-ink-muted)] mt-0.5">
                  Tap a star and a bloom reaction — expect leaf confetti!
                </p>
              </div>

              {thankYou ? (
                <div role="status" className="flex-1 flex flex-col justify-center">
                  <Banner
                    status="success"
                    title="Thank you for blooming with us!"
                    description="Your note has been saved to our community board."
                  />
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <span className="text-xs font-bold block">Star rating</span>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          aria-label={`Rate ${n} stars`}
                          className="p-2 rounded-lg hover:bg-[var(--pb-surface-muted)] cursor-pointer transition-transform active:scale-90"
                        >
                          <Star
                            className={`w-6 h-6 ${
                              n <= rating ? 'fill-amber-400 text-amber-400' : 'text-[var(--pb-ink-muted)]'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold block">Mood reaction (wilted → blooming)</span>
                    <div className="grid grid-cols-5 gap-1 sm:gap-2">
                      {REACTIONS.map((item) => {
                        const active = reaction === item.label;
                        return (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => setReaction(item.label)}
                            className={`py-2 px-0.5 sm:py-2.5 sm:px-1 rounded-xl border text-center transition-all cursor-pointer min-w-0 ${
                              active
                                ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)] border-[var(--color-accent)] scale-105'
                                : 'border-[var(--pb-border)] bg-[var(--pb-bg)] hover:border-[var(--color-border-emphasized)]'
                            }`}
                          >
                            <span className="block text-lg sm:text-xl leading-none mb-1">{item.emoji}</span>
                            <span className="text-[9px] sm:text-[10px] font-bold block truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex-1">
                    <TextArea
                      label="Your comment"
                      rows={3}
                      value={comment}
                      onChange={(val) => setComment(val)}
                      placeholder="What did you love about Planet Bloom?"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    width="100%"
                    icon={<Send className="w-4 h-4" aria-hidden="true" />}
                    label="Send Feedback"
                  />
                </>
              )}

              {feedbacks.length > 0 && (
                <div className="pt-3 border-t border-[var(--pb-border)] space-y-2">
                  <p className="text-[11px] font-bold text-[var(--pb-ink-muted)]">
                    Community notes ({feedbacks.length})
                  </p>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {feedbacks.map((fb) => (
                      <div
                        key={fb.id}
                        className="text-xs text-[var(--pb-ink)] bg-[var(--pb-bg)] border border-[var(--pb-border)] rounded-xl p-2.5 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="leading-snug break-words">“{fb.comment}”</p>
                          <p className="text-[10px] text-[var(--pb-ink-muted)]">{fb.createdAt}</p>
                        </div>
                        <span className="shrink-0 font-bold tabular-nums whitespace-nowrap">
                          {fb.rating}★ · {fb.reaction}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>
          </Card>

          {/* Query / Ticket Form */}
          <Card elevation="low" padding={6} className="flex flex-col">
            <form noValidate onSubmit={handleTicket} className="flex flex-col gap-4 flex-1">
              <UtmHiddenInputs />
              <div>
                <h3 className="pb-font-display text-2xl font-extrabold flex items-center gap-2">
                  <Mail className="w-5 h-5 text-sunset" />
                  Ask a Plant Query
                </h3>
                <p className="text-xs text-[var(--pb-ink-muted)] mt-0.5">
                  {isCloudSignedIn
                    ? 'Submit a question — saved securely to your account.'
                    : 'Submit a question and get an instant support ticket number.'}
                </p>
                <p className="text-xs font-semibold text-[var(--pb-ink)] mt-2">
                  Address: QQQP+78F Raghurampur, West Bengal
                </p>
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

        {/* FAQ Accordion built on Astryx CollapsibleGroup & Collapsible */}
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
    </section>
  );
};
