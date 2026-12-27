import React, { useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { CHAT_QUICK_REPLIES } from '../data/plantDoctorDb';

interface Msg {
  id: number;
  from: 'bot' | 'user';
  text: string;
}

export const ChatHelper: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      id: 1,
      from: 'bot',
      text: 'Hey plant parent! Pick a quick question below or type a keyword like "coupon", "pet", or "game".',
    },
  ]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const replyFor = (text: string): string => {
    const q = text.toLowerCase();
    if (q.includes('coupon') || q.includes('discount') || q.includes('offer')) {
      return 'Active codes: FIRSTLEAF (10% off), BLOOM15 (15% off above ₹799), JUNGLE200 (₹200 off above ₹1,299).';
    }
    if (q.includes('pet') || q.includes('cat') || q.includes('dog')) {
      return 'Pet-safe icons include Calathea Peacock Leaf, Boston Fern, Ghost Echeveria Duo, Sunset Orchid, and English Lavender!';
    }
    if (q.includes('game') || q.includes('secret') || q.includes('hidden')) {
      return 'Tap START 🌱 on the bottom taskbar and click "Dewdrop Mini-Game" to play!';
    }
    if (q.includes('deliver') || q.includes('ship') || q.includes('pincode')) {
      return 'Free moss-wrapped delivery over ₹999! Open any plant card to check your 6-digit Indian pincode ETA.';
    }
    if (q.includes('yellow') || q.includes('bug') || q.includes('droop') || q.includes('doctor')) {
      return 'Scroll to the Plant Doctor section and tap a quick symptom chip for step-by-step general guidance.';
    }
    if (q.includes('founder') || q.includes('sohan') || q.includes('owner') || q.includes('about')) {
      return 'Planet Bloom was founded by Sohan Jana in Raghurampur, West Bengal — blending heritage palms (Supari, Coconut, Mango, Lemon) with indoor plants!';
    }
    if (q.includes('supari') || q.includes('coconut') || q.includes('mango') || q.includes('lemon') || q.includes('guava')) {
      return 'Check our "Orchard & Palms" tab in the Shop for Supari, Assam Supari, Coconut, Mango, Lemon, Guava & Mosambi.';
    }
    if (q.includes('sim') || q.includes('water') || q.includes('sun') || q.includes('insect')) {
      return 'Scroll to the top 3D Plant Care Simulator to water your tree, raise/lower the sun, add fertiliser, and spray neem insecticide on bugs!';
    }
    if (q.includes('address') || q.includes('location') || q.includes('where') || q.includes('visit') || q.includes('raghurampur')) {
      return 'You can find Planet Bloom at: QQQP+78F Raghurampur, West Bengal.';
    }
    return 'Try asking about Sohan Jana, Supari/Coconut/Mango trees, coupons, our address, or the 3D simulator!';
  };

  const pushMessage = (text: string, presetReply?: string) => {
    const clean = text.trim();
    if (!clean) return;
    setMsgs((prev) => [
      ...prev,
      { id: Date.now(), from: 'user', text: clean },
      { id: Date.now() + 1, from: 'bot', text: presetReply ?? replyFor(clean) },
    ]);
    setInput('');
  };

  return (
    <div className="fixed bottom-[calc(64px+var(--pb-cookie-offset,0px)+env(safe-area-inset-bottom,0px))] right-3 sm:right-5 z-[85] flex flex-col items-end gap-2">
      {open && (
        <div
          role="dialog"
          aria-label="Planet Bloom quick helper"
          className="w-[min(320px,calc(100vw-24px))] max-h-[65dvh] rounded-2xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] shadow-2xl overflow-hidden flex flex-col text-[var(--pb-ink)]"
        >
          <div className="px-4 py-2.5 bg-forest-900 text-cream flex items-center justify-between shrink-0">
            <span className="pb-font-display font-bold text-sm">Planet Bloom Helper</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close help chat"
              className="p-2 rounded hover:bg-white/15 cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 flex-1 overflow-y-auto space-y-2 text-xs">
            {msgs.map((m) => (
              <div
                key={m.id}
                className={`p-2.5 rounded-xl leading-relaxed ${
                  m.from === 'bot'
                    ? 'bg-[var(--pb-surface-muted)]/70 mr-6'
                    : 'bg-lime-neon text-forest-950 font-medium ml-6'
                }`}
              >
                {m.text}
              </div>
            ))}
          </div>

          <div className="px-3 pb-2 flex flex-wrap gap-1.5 shrink-0">
            {CHAT_QUICK_REPLIES.map((qr) => (
              <button
                key={qr.label}
                type="button"
                onClick={() => pushMessage(qr.label, qr.reply)}
                className="px-2 py-1.5 rounded-md border border-[var(--pb-border)] text-[10px] font-semibold hover:border-lime-neon cursor-pointer"
              >
                {qr.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              pushMessage(input);
            }}
            className="p-2 border-t border-[var(--pb-border)] flex gap-1.5 shrink-0"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask quick help…"
              className="flex-1 min-w-0 rounded-lg bg-[var(--pb-bg)] border border-[var(--pb-border)] px-2.5 py-2 text-xs focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="p-2.5 rounded-lg bg-lime-neon text-forest-950 cursor-pointer min-w-[38px] min-h-[38px] flex items-center justify-center"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Hide help chat' : 'Open help chat'}
        aria-expanded={open}
        className="w-11 h-11 rounded-full bg-forest-900 text-lime-neon dark:bg-lime-neon dark:text-forest-950 shadow-xl flex items-center justify-center border border-lime-neon/40 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
      >
        {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
      </button>
    </div>
  );
};
