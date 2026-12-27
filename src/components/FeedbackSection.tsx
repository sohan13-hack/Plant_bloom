import React, { useState } from 'react';
import { ChevronDown, Mail, Send, Star, TicketCheck } from 'lucide-react';
import { FAQ_ITEMS } from '../data/plantDoctorDb';
import { FeedbackEntry, QueryTicket } from '../types';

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
  const [latestTicket, setLatestTicket] = useState<QueryTicket | null>(null);

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleFeedback = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    onSubmitFeedback(
      {
        id: `fb-${Date.now()}`,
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
    if (!qName.trim() || !qEmail.trim() || !qMsg.trim()) return;
    const t: QueryTicket = {
      ticketNumber: `PB-2026-${Math.floor(1000 + Math.random() * 8999)}`,
      name: qName.trim(),
      email: qEmail.trim(),
      category: qCat,
      message: qMsg.trim(),
      createdAt: new Date().toLocaleDateString('en-IN'),
      status: isCloudSignedIn ? 'Open' : 'Logged locally',
    };
    onSubmitTicket(t);
    setLatestTicket(t);
    setQName('');
    setQEmail('');
    setQMsg('');
  };

  return (
    <section id="feedback" className="py-20 px-4 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1380px] space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <p className="pb-font-pixel text-[10px] tracking-widest text-forest-700 dark:text-lime-neon">
            COMMUNITY & SUPPORT
          </p>
          <h2 className="pb-font-display text-[clamp(2rem,4vw,3.25rem)] font-extrabold leading-tight text-[var(--pb-ink)] [text-wrap:balance]">
            Tell us how your jungle is growing
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Feedback Form */}
          <form
            onSubmit={handleFeedback}
            className="rounded-3xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] p-6 sm:p-7 flex flex-col gap-5 shadow-lg"
          >
            <div>
              <h3 className="pb-font-display text-2xl font-extrabold">Vibe Check Feedback</h3>
              <p className="text-xs text-[var(--pb-ink-muted)] mt-0.5">
                Tap a star and a bloom reaction — expect leaf confetti!
              </p>
            </div>

            {thankYou ? (
              <div className="flex-1 rounded-2xl bg-lime-neon/20 border border-lime-neon/60 p-8 flex flex-col items-center justify-center text-center gap-2">
                <span className="text-4xl" aria-hidden="true">🌺</span>
                <p className="pb-font-display text-2xl font-extrabold">Thank you for blooming with us!</p>
                <p className="text-xs text-[var(--pb-ink-muted)]">
                  Your note has been saved to our community board.
                </p>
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
                        className="p-1.5 rounded-lg hover:bg-[var(--pb-surface-muted)] cursor-pointer transition-transform active:scale-90"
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
                  <div className="grid grid-cols-5 gap-2">
                    {REACTIONS.map((item) => {
                      const active = reaction === item.label;
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => setReaction(item.label)}
                          className={`py-2.5 px-1 rounded-xl border text-center transition-all cursor-pointer ${
                            active
                              ? 'bg-forest-900 text-lime-neon border-forest-900 dark:bg-lime-neon dark:text-forest-950 scale-105'
                              : 'border-[var(--pb-border)] bg-[var(--pb-bg)] hover:border-lime-neon'
                          }`}
                        >
                          <span className="block text-xl leading-none mb-1">{item.emoji}</span>
                          <span className="text-[10px] font-bold block">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 flex-1">
                  <label className="text-xs font-bold block">Your comment</label>
                  <textarea
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="What did you love about Planet Bloom?"
                    className="w-full rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 text-sm focus:outline-none focus:border-lime-neon"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-lime-neon text-forest-950 font-extrabold text-sm flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.99] cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  Send Feedback
                </button>
              </>
            )}

            {feedbacks.length > 0 && (
              <div className="pt-3 border-t border-[var(--pb-border)] space-y-1.5">
                <p className="text-[11px] font-bold text-[var(--pb-ink-muted)]">
                  Recent notes ({feedbacks.length})
                </p>
                <div className="text-xs text-[var(--pb-ink)] bg-[var(--pb-bg)] rounded-xl p-2.5 flex items-center justify-between gap-2">
                  <span className="truncate">“{feedbacks[0].comment}”</span>
                  <span className="shrink-0 font-bold tabular-nums">{feedbacks[0].rating}★ · {feedbacks[0].reaction}</span>
                </div>
              </div>
            )}
          </form>

          {/* Query / Ticket Form */}
          <form
            onSubmit={handleTicket}
            className="rounded-3xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] p-6 sm:p-7 flex flex-col gap-4 shadow-lg"
          >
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={qName}
                onChange={(e) => setQName(e.target.value)}
                placeholder="Full name"
                className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3.5 py-2.5 text-sm focus:outline-none focus:border-lime-neon"
              />
              <input
                required
                type="email"
                value={qEmail}
                onChange={(e) => setQEmail(e.target.value)}
                placeholder="Email address"
                className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3.5 py-2.5 text-sm focus:outline-none focus:border-lime-neon"
              />
            </div>

            <select
              value={qCat}
              onChange={(e) => setQCat(e.target.value)}
              aria-label="Query category"
              className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3.5 py-2.5 text-sm focus:outline-none"
            >
              <option>Order & Delivery</option>
              <option>Plant Care Help</option>
              <option>Bulk / Office Gifting</option>
              <option>Pots & Accessories</option>
              <option>Feedback & Ideas</option>
            </select>

            <textarea
              required
              rows={4}
              value={qMsg}
              onChange={(e) => setQMsg(e.target.value)}
              placeholder="Write your question here…"
              className="w-full rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 text-sm focus:outline-none focus:border-lime-neon flex-1"
            />

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-forest-900 text-lime-neon dark:bg-lavender dark:text-forest-950 font-extrabold text-sm cursor-pointer hover:opacity-92"
            >
              Generate Support Ticket
            </button>

            {latestTicket && (
              <div className="rounded-xl bg-[var(--pb-surface-muted)]/70 p-3 flex items-center gap-2.5 text-xs">
                <TicketCheck className="w-5 h-5 text-forest-700 dark:text-lime-neon shrink-0" />
                <div>
                  <p className="font-bold pb-font-pixel text-[10px]">
                    TICKET {latestTicket.ticketNumber}
                  </p>
                  <p className="text-[var(--pb-ink-muted)]">
                    {latestTicket.category} · Saved for {latestTicket.name} ({tickets.length} total)
                  </p>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* FAQ Accordion */}
        <div className="max-w-3xl mx-auto space-y-4">
          <h3 className="pb-font-display text-2xl sm:text-3xl font-extrabold text-center">
            Frequently asked questions
          </h3>
          <div className="divide-y divide-[var(--pb-border)] rounded-3xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] overflow-hidden">
            {FAQ_ITEMS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    aria-expanded={open}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-bold text-sm hover:bg-[var(--pb-surface-muted)]/40 cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {open && (
                    <div className="px-5 pb-4 text-sm leading-relaxed text-[var(--pb-ink-muted)]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
