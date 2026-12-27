import React, { useEffect, useState } from 'react';
import {
  FileText,
  MessageSquare,
  Package,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sprout,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { COUPONS, PLANTS } from '../data/plants';
import { CatalogOverride, FeedbackEntry, Order, QueryTicket, ReturnRequest } from '../types';
import {
  adminDeleteFeedback,
  adminLoadAllOrders,
  adminLoadAllReturns,
  adminLoadAllTickets,
  adminUpdateOrderStage,
  adminUpdateReturnStatus,
  adminUpdateTicketStatus,
  saveCatalogOverride,
} from '../utils/cloudSync';
import { formatINR } from '../utils/storage';

type AdminTab = 'orders' | 'inventory' | 'returns' | 'tickets' | 'feedback' | 'coupons';

interface AdminPanelProps {
  open: boolean;
  overrides: Record<string, CatalogOverride>;
  feedbacks: FeedbackEntry[];
  onClose: () => void;
  onOverrideSaved: (override: CatalogOverride) => void;
  onFeedbackDeleted: (id: string) => void;
  onViewInvoice: (order: Order) => void;
  onFlash: (msg: string) => void;
}

const STAGE_LABELS = ['Seed Planted', 'Sprouting', 'Moss Packed', 'On The Way', 'Bloomed!'];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  open,
  overrides,
  feedbacks,
  onClose,
  onOverrideSaved,
  onFeedbackDeleted,
  onViewInvoice,
  onFlash,
}) => {
  const [tab, setTab] = useState<AdminTab>('orders');
  const [loading, setLoading] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [returnsList, setReturnsList] = useState<ReturnRequest[]>([]);
  const [tickets, setTickets] = useState<QueryTicket[]>([]);
  const [invSearch, setInvSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { stock: number; price: number; active: boolean }>>({});

  const refreshQueues = async () => {
    setLoading(true);
    setLoadErr(null);
    try {
      const [ord, ret, tkt] = await Promise.all([
        adminLoadAllOrders(),
        adminLoadAllReturns(),
        adminLoadAllTickets(),
      ]);
      setOrders(ord);
      setReturnsList(ret);
      setTickets(tkt);
    } catch {
      setLoadErr('Could not load admin queues. Make sure your admin email is verified and rules are deployed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      void refreshQueues();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const filteredPlants = PLANTS.filter((p) => {
    const q = invSearch.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
  });

  const getDraft = (plantId: string) => {
    if (drafts[plantId]) return drafts[plantId];
    const ov = overrides[plantId];
    const base = PLANTS.find((p) => p.id === plantId);
    return {
      stock: ov?.stock ?? base?.stock ?? 10,
      price: ov?.price ?? base?.price ?? 399,
      active: ov?.active ?? true,
    };
  };

  return (
    <div
      className="fixed inset-0 z-[132] flex justify-end bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Planet Bloom Admin Console"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[680px] h-full bg-[var(--pb-surface-solid)] border-l border-[var(--pb-border)] text-[var(--pb-ink)] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--pb-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-lime-neon text-forest-950 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="pb-font-display text-base font-extrabold">Admin Console</h2>
              <p className="text-[11px] text-[var(--pb-ink-muted)]">
                Nursery fulfillment, live stock overrides & moderation
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshQueues()}
              disabled={loading}
              aria-label="Refresh admin queues"
              className="p-2 rounded-xl border border-[var(--pb-border)] hover:border-lime-neon cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin panel"
              className="p-2 rounded-xl hover:bg-[var(--pb-surface-muted)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-4 py-2 border-b border-[var(--pb-border)] flex items-center gap-1 overflow-x-auto pb-no-scrollbar">
          {([
            ['orders', `Orders (${orders.length})`, Package],
            ['inventory', `Stock (${PLANTS.length})`, Sprout],
            ['returns', `Returns (${returnsList.length})`, RotateCcw],
            ['tickets', `Tickets (${tickets.length})`, MessageSquare],
            ['feedback', `Feedback (${feedbacks.length})`, FileText],
            ['coupons', `Coupons (${COUPONS.length})`, Tag],
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                tab === key
                  ? 'bg-lime-neon text-forest-950'
                  : 'text-[var(--pb-ink-muted)] hover:bg-[var(--pb-surface-muted)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {loadErr && (
            <p role="alert" className="text-xs rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-200 px-3 py-2">
              {loadErr}
            </p>
          )}

          {tab === 'orders' && (
            orders.length === 0 ? (
              <p className="text-xs text-[var(--pb-ink-muted)] text-center py-8">No customer orders found yet.</p>
            ) : (
              orders.map((o) => (
                <div key={`${o.userId}-${o.id}`} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="pb-font-pixel text-[10px] text-forest-700 dark:text-lime-neon">{o.id}</span>
                    <span className="font-extrabold">{formatINR(o.total)} · {o.paymentMethod}</span>
                  </div>
                  <p className="text-[var(--pb-ink-muted)]">{o.itemsSummary || `${o.itemsCount ?? o.items.length} item(s)`}</p>
                  <p className="text-[11px]">{o.address.fullName} ({o.address.phone}) · {o.address.city} — {o.address.pincode}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Order stage for ${o.id}`}
                        value={o.stage}
                        disabled={o.stage >= 4 || !o.userId}
                        onChange={async (e) => {
                          const nextStage = Number(e.target.value);
                          if (!o.userId || nextStage < o.stage) return;
                          try {
                            await adminUpdateOrderStage(o.userId, o.id, nextStage);
                            setOrders((prev) => prev.map((x) => (x.id === o.id && x.userId === o.userId ? { ...x, stage: nextStage } : x)));
                            onFlash(`Order ${o.id} updated to ${STAGE_LABELS[nextStage]}.`);
                          } catch {
                            onFlash('Could not update order stage.');
                          }
                        }}
                        className="rounded-lg border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs font-bold"
                      >
                        {STAGE_LABELS.map((lbl, idx) => (
                          <option key={lbl} value={idx} disabled={idx < o.stage}>
                            {idx + 1}. {lbl}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button type="button" onClick={() => onViewInvoice(o)} className="underline font-bold cursor-pointer">
                      Invoice
                    </button>
                  </div>
                </div>
              ))
            )
          )}

          {tab === 'inventory' && (
            <div className="space-y-3">
              <input
                type="search"
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                placeholder="Filter plants by name or category…"
                className="w-full rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3.5 py-2.5 text-xs"
              />
              {filteredPlants.map((p) => {
                const d = getDraft(p.id);
                return (
                  <div key={p.id} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 flex flex-wrap items-center gap-3 text-xs">
                    <div className="flex-1 min-w-[160px]">
                      <p className="font-bold">{p.name}</p>
                      <p className="text-[11px] text-[var(--pb-ink-muted)]">{p.category} · Base ₹{p.price}</p>
                    </div>
                    <label className="flex items-center gap-1">
                      <span className="text-[10px] text-[var(--pb-ink-muted)]">Stock</span>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={d.stock}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [p.id]: { ...d, stock: Math.max(0, Math.min(500, Number(e.target.value) || 0)) },
                          }))
                        }
                        className="w-16 rounded-lg border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-2 py-1 text-xs tabular-nums"
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      <span className="text-[10px] text-[var(--pb-ink-muted)]">₹</span>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        value={d.price}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [p.id]: { ...d, price: Math.max(1, Math.min(100000, Number(e.target.value) || 1)) },
                          }))
                        }
                        className="w-20 rounded-lg border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-2 py-1 text-xs tabular-nums"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const saved: CatalogOverride = { plantId: p.id, ...d, updatedAt: new Date().toISOString() };
                          await saveCatalogOverride(saved);
                          onOverrideSaved(saved);
                          onFlash(`Saved override for ${p.name}.`);
                        } catch {
                          onFlash('Could not save inventory override.');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-lime-neon text-forest-950 font-extrabold cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'returns' && (
            returnsList.length === 0 ? (
              <p className="text-xs text-[var(--pb-ink-muted)] text-center py-8">No return/refund requests yet.</p>
            ) : (
              returnsList.map((r) => (
                <div key={r.id} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="pb-font-pixel text-[10px] text-forest-700 dark:text-lime-neon">{r.orderCode}</span>
                    <span className="font-bold">{r.reason}</span>
                  </div>
                  <p className="text-[var(--pb-ink-muted)]">{r.details || 'No additional notes.'}</p>
                  <select
                    aria-label={`Return status for ${r.orderCode}`}
                    value={r.status}
                    disabled={!r.userId}
                    onChange={async (e) => {
                      const nextStatus = e.target.value as ReturnRequest['status'];
                      if (!r.userId) return;
                      try {
                        await adminUpdateReturnStatus(r.userId, r.id, nextStatus);
                        setReturnsList((prev) => prev.map((x) => (x.id === r.id ? { ...x, status: nextStatus } : x)));
                        onFlash(`Return ${r.orderCode} marked ${nextStatus}.`);
                      } catch {
                        onFlash('Could not update return status.');
                      }
                    }}
                    className="rounded-lg border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs font-bold"
                  >
                    {(['Requested', 'Approved', 'Refunded', 'Rejected'] as const).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              ))
            )
          )}

          {tab === 'tickets' && (
            tickets.length === 0 ? (
              <p className="text-xs text-[var(--pb-ink-muted)] text-center py-8">No support tickets yet.</p>
            ) : (
              tickets.map((t) => (
                <div key={`${t.userId}-${t.ticketNumber}`} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="pb-font-pixel text-[10px] text-forest-700 dark:text-lime-neon">{t.ticketNumber}</span>
                    <span className="text-[var(--pb-ink-muted)]">{t.category}</span>
                  </div>
                  <p className="font-bold">{t.name} · {t.email}</p>
                  <p className="text-[var(--pb-ink-muted)]">{t.message}</p>
                  <select
                    aria-label={`Ticket status for ${t.ticketNumber}`}
                    value={t.status}
                    disabled={!t.userId || !t.id}
                    onChange={async (e) => {
                      const nextStatus = e.target.value as 'Open' | 'In Review' | 'Resolved';
                      if (!t.userId || !t.id) return;
                      try {
                        await adminUpdateTicketStatus(t.userId, t.id, nextStatus);
                        setTickets((prev) => prev.map((x) => (x.id === t.id && x.userId === t.userId ? { ...x, status: nextStatus } : x)));
                        onFlash(`Ticket ${t.ticketNumber} marked ${nextStatus}.`);
                      } catch {
                        onFlash('Could not update ticket status.');
                      }
                    }}
                    className="rounded-lg border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs font-bold"
                  >
                    <option value="Open">Open</option>
                    <option value="In Review">In Review</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </div>
              ))
            )
          )}

          {tab === 'feedback' && (
            feedbacks.length === 0 ? (
              <p className="text-xs text-[var(--pb-ink-muted)] text-center py-8">No community feedback entries.</p>
            ) : (
              feedbacks.map((f) => (
                <div key={f.id} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <p className="font-bold">{'★'.repeat(f.rating)} · {f.reaction}</p>
                    <p className="text-[var(--pb-ink-muted)]">{f.comment}</p>
                    <p className="text-[10px] text-[var(--pb-ink-muted)]">{f.createdAt}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete feedback entry"
                    onClick={async () => {
                      try {
                        await adminDeleteFeedback(f.id);
                        onFeedbackDeleted(f.id);
                        onFlash('Feedback note removed.');
                      } catch {
                        onFlash('Could not delete feedback note.');
                      }
                    }}
                    className="p-2 rounded-lg text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )
          )}

          {tab === 'coupons' && (
            <div className="space-y-2.5">
              {COUPONS.map((c) => (
                <div key={c.code} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="pb-font-pixel text-[11px] text-forest-700 dark:text-lime-neon">{c.code}</p>
                    <p className="text-[var(--pb-ink-muted)] mt-0.5">{c.desc}</p>
                  </div>
                  <span className="font-bold">Min {formatINR(c.minCart)}</span>
                </div>
              ))}
              <p className="text-[11px] text-[var(--pb-ink-muted)] leading-relaxed pt-1">
                Coupons are validated authoritatively on the server in <code>server/catalog.ts</code>.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
