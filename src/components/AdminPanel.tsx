import React, { useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Drawer } from '@astryxdesign/core/Drawer';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  FileText,
  MessageSquare,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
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
    <Drawer
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      side="end"
      width={680}
      padding={0}
      label="Planet Bloom Admin Console"
    >
      <div className="min-h-full bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] flex flex-col">
        <div className="px-5 py-4 border-b border-[var(--pb-border)] flex items-center justify-between gap-3 sticky top-0 z-10 bg-[var(--pb-surface-solid)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-accent)] text-[var(--color-on-accent)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="pb-font-display text-base font-extrabold truncate">Admin Console</h2>
              <p className="text-[11px] text-[var(--pb-ink-muted)] truncate">
                Nursery fulfillment, live stock overrides &amp; moderation
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              isIconOnly
              isLoading={loading}
              icon={<RefreshCw className="w-4 h-4" />}
              label="Refresh admin queues"
              onClick={() => void refreshQueues()}
            />
            <Button
              variant="ghost"
              size="sm"
              isIconOnly
              icon={<X className="w-4 h-4" />}
              label="Close admin panel"
              onClick={onClose}
            />
          </div>
        </div>

        <div className="px-4 pt-2 border-b border-[var(--pb-border)] overflow-x-auto pb-no-scrollbar">
          <TabList value={tab} onChange={(val) => setTab(val as AdminTab)} size="sm" overflow="auto">
            <Tab value="orders" label={`Orders (${orders.length})`} icon={<Package className="w-3.5 h-3.5" />} />
            <Tab value="inventory" label={`Stock (${PLANTS.length})`} icon={<Sprout className="w-3.5 h-3.5" />} />
            <Tab value="returns" label={`Returns (${returnsList.length})`} icon={<RotateCcw className="w-3.5 h-3.5" />} />
            <Tab value="tickets" label={`Tickets (${tickets.length})`} icon={<MessageSquare className="w-3.5 h-3.5" />} />
            <Tab value="feedback" label={`Feedback (${feedbacks.length})`} icon={<FileText className="w-3.5 h-3.5" />} />
            <Tab value="coupons" label={`Coupons (${COUPONS.length})`} icon={<Tag className="w-3.5 h-3.5" />} />
          </TabList>
        </div>

        <div className="flex-1 p-5 space-y-3">
          {loadErr && (
            <div role="alert">
              <Banner status="error" title={loadErr} />
            </div>
          )}

          {tab === 'orders' && (
            orders.length === 0 ? (
              <EmptyState isCompact title="No customer orders found yet" />
            ) : (
              orders.map((o) => (
                <div key={`${o.userId}-${o.id}`} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="green" label={o.id} />
                    <span className="font-extrabold tabular-nums">{formatINR(o.total)} · {o.paymentMethod}</span>
                  </div>
                  <p className="text-[var(--pb-ink-muted)]">{o.itemsSummary || `${o.itemsCount ?? o.items.length} item(s)`}</p>
                  <p className="text-[11px]">{o.address.fullName} ({o.address.phone}) · {o.address.city} — {o.address.pincode}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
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
                      className="rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs font-bold"
                    >
                      {STAGE_LABELS.map((lbl, idx) => (
                        <option key={lbl} value={idx} disabled={idx < o.stage}>
                          {idx + 1}. {lbl}
                        </option>
                      ))}
                    </select>
                    <Button variant="ghost" size="sm" label="Invoice" onClick={() => onViewInvoice(o)} />
                  </div>
                </div>
              ))
            )
          )}

          {tab === 'inventory' && (
            <div className="space-y-3">
              <TextInput
                type="search"
                label="Filter inventory"
                isLabelHidden
                hasClear
                startIcon={<Search className="w-4 h-4" />}
                value={invSearch}
                onChange={(val) => setInvSearch(val)}
                placeholder="Filter plants by name or category…"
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
                        className="w-16 rounded-lg border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2 py-1 text-xs tabular-nums"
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
                        className="w-20 rounded-lg border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2 py-1 text-xs tabular-nums"
                      />
                    </label>
                    <Button
                      variant="primary"
                      size="sm"
                      label="Save"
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
                    />
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'returns' && (
            returnsList.length === 0 ? (
              <EmptyState isCompact title="No return/refund requests yet" />
            ) : (
              returnsList.map((r) => (
                <div key={r.id} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="info" label={r.orderCode} />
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
                    className="rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs font-bold"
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
              <EmptyState isCompact title="No support tickets yet" />
            ) : (
              tickets.map((t) => (
                <div key={`${t.userId}-${t.ticketNumber}`} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="green" label={t.ticketNumber} />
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
                    className="rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs font-bold"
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
              <EmptyState isCompact title="No community feedback entries" />
            ) : (
              feedbacks.map((f) => (
                <div key={f.id} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <p className="font-bold">{'★'.repeat(f.rating)} · {f.reaction}</p>
                    <p className="text-[var(--pb-ink-muted)]">{f.comment}</p>
                    <p className="text-[10px] text-[var(--pb-ink-muted)]">{f.createdAt}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    isIconOnly
                    icon={<Trash2 className="w-4 h-4 text-[var(--color-text-error)]" />}
                    label="Delete feedback entry"
                    onClick={async () => {
                      try {
                        await adminDeleteFeedback(f.id);
                        onFeedbackDeleted(f.id);
                        onFlash('Feedback note removed.');
                      } catch {
                        onFlash('Could not delete feedback note.');
                      }
                    }}
                  />
                </div>
              ))
            )
          )}

          {tab === 'coupons' && (
            <div className="space-y-2.5">
              {COUPONS.map((c) => (
                <div key={c.code} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <Badge variant="green" label={c.code} />
                    <p className="text-[var(--pb-ink-muted)] mt-1">{c.desc}</p>
                  </div>
                  <span className="font-bold tabular-nums">Min {formatINR(c.minCart)}</span>
                </div>
              ))}
              <p className="text-[11px] text-[var(--pb-ink-muted)] leading-relaxed pt-1">
                Coupons are validated authoritatively on the server in <code>server/catalog.ts</code>.
              </p>
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
};
