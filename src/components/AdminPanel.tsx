import React, { useCallback, useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Drawer } from '@astryxdesign/core/Drawer';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  Activity,
  BarChart3,
  Download,
  FileText,
  HelpCircle,
  Megaphone,
  MessageSquare,
  Package,
  Printer,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Sprout,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { PLANTS } from '../data/plants';
import { CatalogOverride, FeedbackEntry, Order } from '../types';
import {
  adminMutateApi,
  AdminOverviewPayload,
  fetchAdminOverviewApi,
} from '../utils/api';
import {
  adminDeleteFeedback,
  adminLoadAllTickets,
  adminUpdateTicketStatus,
  saveCatalogOverride,
} from '../utils/cloudSync';
import { formatINR } from '../utils/storage';
import { useFirebase } from './FirebaseProvider';

type AdminTab =
  | 'orders'
  | 'inventory'
  | 'returns'
  | 'questions'
  | 'grievances'
  | 'coupons'
  | 'banners'
  | 'reports'
  | 'staff'
  | 'feedback'
  | 'tickets';

interface AdminPanelProps {
  open: boolean;
  overrides: Record<string, CatalogOverride>;
  feedbacks: FeedbackEntry[];
  onClose: () => void;
  onOverrideSaved: (override: CatalogOverride) => void;
  onFeedbackDeleted: (id: string) => void;
  onViewInvoice: (order: Order) => void;
  onCatalogChanged?: () => void;
  onFlash: (msg: string) => void;
}

const STAGE_LABELS = ['Seed Planted', 'Sprouting', 'Moss Packed', 'On The Way', 'Bloomed!'];

function downloadCsvFile(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = rows.map((r) => r.map(esc).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildShippingLabelHtml(o: AdminOverviewPayload['orders'][number]): string {
  const itemsText = o.items
    .map((it) => `${it.plantName} (${it.plantSize}, ${it.potStyle}) x${it.quantity}`)
    .join(', ');
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!doctype html>
<html><head><meta charset="utf-8"/><title>Shipping Label ${esc(o.orderCode)}</title>
<style>
  body { font-family: system-ui, sans-serif; width: 380px; margin: 20px auto; border: 2px solid #12140e; padding: 16px; color: #12140e; }
  .head { display:flex; justify-content:space-between; border-bottom:2px solid #12140e; padding-bottom:8px; margin-bottom:10px; font-weight:800; }
  .badge { background:#c6ff3d; padding:2px 8px; border:1px solid #12140e; font-size:12px; }
  .box { border:1px dashed #555; padding:10px; margin:10px 0; font-size:13px; line-height:1.45; }
  .warn { background:#12140e; color:#c6ff3d; text-align:center; padding:6px; font-size:11px; font-weight:700; margin-top:12px; letter-spacing:0.06em; }
</style></head><body>
  <div class="head"><span>PLANET BLOOM NURSERY</span><span class="badge">${esc(o.paymentMethod === 'COD' ? `COD ₹${o.total}` : 'PREPAID')}</span></div>
  <div style="font-size:12px"><strong>Order ID:</strong> ${esc(o.orderCode)}<br/><strong>Date:</strong> ${esc(new Date(o.createdAt).toLocaleDateString('en-IN'))}${o.trackingNumber ? `<br/><strong>Tracking:</strong> ${esc(o.trackingNumber)}` : ''}</div>
  <div class="box"><strong>SHIP TO:</strong><br/>${esc(o.fullName)}<br/>${esc(o.street)}<br/>${esc(o.city)}, ${esc(o.stateName)} - <strong>${esc(o.pincode)}</strong><br/>Phone: ${esc(o.phone)}</div>
  <div style="font-size:11px"><strong>FROM:</strong> Planet Bloom (Sohan Jana), QQQP+78F Raghurampur, Paschim Medinipur, WB 721101<br/><strong>Contents:</strong> ${esc(itemsText)}</div>
  <div class="warn">LIVE PLANTS — KEEP UPRIGHT · AVOID HEAT &amp; WATERLOGGING</div>
</body></html>`;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  open,
  overrides,
  feedbacks,
  onClose,
  onOverrideSaved,
  onFeedbackDeleted,
  onViewInvoice,
  onCatalogChanged,
  onFlash,
}) => {
  const { firebaseUser } = useFirebase();
  const [tab, setTab] = useState<AdminTab>('orders');
  const [loading, setLoading] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [tickets, setTickets] = useState<Awaited<ReturnType<typeof adminLoadAllTickets>>>([]);
  const [invSearch, setInvSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { stock: number; price: number; originalPrice: number; active: boolean }>>({});
  const [csvInput, setCsvInput] = useState('plantId,name,price,stock,active\nmonstera-deliciosa,Monstera Deliciosa,899,18,true');
  const [bulkBusy, setBulkBusy] = useState(false);

  // Coupon form
  const [cpCode, setCpCode] = useState('');
  const [cpDesc, setCpDesc] = useState('');
  const [cpType, setCpType] = useState<'percent' | 'flat'>('percent');
  const [cpVal, setCpVal] = useState('10');
  const [cpMin, setCpMin] = useState('0');

  // Banner form
  const [bnSlug, setBnSlug] = useState('monsoon-pack');
  const [bnTitle, setBnTitle] = useState('');
  const [bnSub, setBnSub] = useState('');

  // Return moderation note + Q&A draft answer + Staff input
  const [retNotes, setRetNotes] = useState<Record<string, string>>({});
  const [qaAnswers, setQaAnswers] = useState<Record<number, string>>({});
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<'manager' | 'support' | 'owner'>('support');
  const [labelOrder, setLabelOrder] = useState<AdminOverviewPayload['orders'][number] | null>(null);

  const getToken = useCallback(async () => {
    if (!firebaseUser) return null;
    return firebaseUser.getIdToken();
  }, [firebaseUser]);

  const refreshQueues = useCallback(async () => {
    setLoading(true);
    setLoadErr(null);
    try {
      const token = await getToken();
      if (!token) {
        setLoadErr('Please sign in with your verified admin Google account.');
        return;
      }
      const [ovRes, tktRes] = await Promise.all([
        fetchAdminOverviewApi(token),
        adminLoadAllTickets().catch(() => []),
      ]);
      if (!ovRes.ok) {
        setLoadErr(ovRes.error);
      } else {
        setOverview(ovRes.data);
      }
      setTickets(tktRes);
    } catch {
      setLoadErr('Could not load admin overview.');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    if (open) {
      void refreshQueues();
    }
  }, [open, refreshQueues]);

  const productList = overview?.products ?? PLANTS.map((p) => ({
    plantId: p.id,
    name: p.name,
    scientificName: p.scientificName,
    category: p.category,
    price: overrides[p.id]?.price ?? p.price,
    originalPrice: p.originalPrice,
    stock: overrides[p.id]?.stock ?? p.stock,
    active: overrides[p.id]?.active ?? true,
    sunlight: p.sunlight,
    watering: p.watering,
    waterEveryDays: p.waterEveryDays,
    petSafe: p.petSafe,
    difficulty: p.difficulty,
    soil: p.soil,
    fertilizer: p.fertilizer,
    tempRange: p.tempRange,
    origin: p.origin,
    description: p.description,
    funFact: p.funFact,
    imageUrl: p.imageUrl ?? null,
    artKey: p.artKey,
    isCombo: Boolean(p.isCombo),
    hsnCode: p.hsnCode ?? '0602',
    gstRatePct: p.gstRatePct ?? 0,
  }));

  const filteredProducts = productList.filter((p) => {
    const q = invSearch.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || p.plantId.includes(q);
  });

  const getDraft = (p: typeof productList[number]) => {
    if (drafts[p.plantId]) return drafts[p.plantId];
    return {
      stock: p.stock,
      price: p.price,
      originalPrice: p.originalPrice || p.price,
      active: p.active,
    };
  };

  const toOrderModalShape = (o: AdminOverviewPayload['orders'][number]): Order => ({
    id: o.orderCode,
    createdAt: o.createdAt,
    items: o.items.map((it) => ({
      plantId: it.plantId,
      potStyle: it.potStyle as Order['items'][number]['potStyle'],
      plantSize: it.plantSize as Order['items'][number]['plantSize'],
      quantity: it.quantity,
      unitPrice: it.unitPrice,
    })),
    itemsCount: o.items.reduce((s, it) => s + it.quantity, 0),
    itemsSummary: o.items.map((it) => `${it.plantName} (${it.plantSize}) ×${it.quantity}`).join(', '),
    subtotal: Math.max(0, o.total - o.deliveryFee + o.discount),
    deliveryFee: o.deliveryFee,
    gstPotAmount: o.gstPotAmount,
    total: o.total,
    discount: o.discount,
    couponCode: null,
    address: {
      fullName: o.fullName,
      phone: o.phone,
      pincode: o.pincode,
      city: o.city,
      stateName: o.stateName,
      street: o.street,
    },
    customerEmail: o.customerEmail || undefined,
    paymentMethod: o.paymentMethod as Order['paymentMethod'],
    paymentStatus: o.paymentStatus as Order['paymentStatus'],
    status: o.status === 'Cancelled' ? 'Cancelled' : o.status === 'Refunded' ? 'Refunded' : 'Confirmed',
    stage: o.stage,
  });

  const orders = overview?.orders ?? [];
  const returnsList = overview?.returns ?? [];
  const questionsList = overview?.questions ?? [];
  const grievancesList = overview?.grievances ?? [];
  const couponsList = overview?.coupons ?? [];
  const bannersList = overview?.banners ?? [];
  const staffList = overview?.staff ?? [];
  const logsList = overview?.activityLogs ?? [];

  return (
    <>
      <Drawer
        isOpen={open}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        side="end"
        width="min(820px, 100vw)"
        padding={0}
        label="Planet Bloom Nursery Admin Console"
      >
        <div className="min-h-full bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] flex flex-col">
          <div className="px-5 py-4 border-b border-[var(--pb-border)] flex items-center justify-between gap-3 sticky top-0 z-10 bg-[var(--pb-surface-solid)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[var(--color-accent)] text-[var(--color-on-accent)] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="pb-font-display text-base font-extrabold truncate">Nursery Admin Console</h2>
                  {overview?.staffRole && <Badge variant="green" label={overview.staffRole.toUpperCase()} />}
                </div>
                <p className="text-[11px] text-[var(--pb-ink-muted)] truncate">
                  Cloud SQL Orders, Refunds, Stock CSV, Coupons, Banners, Q&amp;A &amp; Grievances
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
                label="Refresh admin overview"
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
              <Tab value="inventory" label={`Stock (${productList.length})`} icon={<Sprout className="w-3.5 h-3.5" />} />
              <Tab value="returns" label={`Returns (${returnsList.length})`} icon={<RotateCcw className="w-3.5 h-3.5" />} />
              <Tab value="questions" label={`Q&A (${questionsList.length})`} icon={<HelpCircle className="w-3.5 h-3.5" />} />
              <Tab value="grievances" label={`Grievances (${grievancesList.length})`} icon={<Scale className="w-3.5 h-3.5" />} />
              <Tab value="coupons" label={`Coupons (${couponsList.length})`} icon={<Tag className="w-3.5 h-3.5" />} />
              <Tab value="banners" label={`Banners (${bannersList.length})`} icon={<Megaphone className="w-3.5 h-3.5" />} />
              <Tab value="reports" label="Reports" icon={<BarChart3 className="w-3.5 h-3.5" />} />
              <Tab value="staff" label={`Staff (${staffList.length})`} icon={<Users className="w-3.5 h-3.5" />} />
              <Tab value="tickets" label={`Tickets (${tickets.length})`} icon={<MessageSquare className="w-3.5 h-3.5" />} />
              <Tab value="feedback" label={`Notes (${feedbacks.length})`} icon={<FileText className="w-3.5 h-3.5" />} />
            </TabList>
          </div>

          <div className="flex-1 p-4 sm:p-5 space-y-4">
            {loadErr && (
              <div role="alert">
                <Banner status="error" title={loadErr} />
              </div>
            )}

            {/* ORDERS + LABELS + REFUNDS */}
            {tab === 'orders' && (
              orders.length === 0 ? (
                <EmptyState isCompact title="No orders recorded in Cloud SQL yet" />
              ) : (
                orders.map((o) => {
                  const isCancelled = o.stage === 99 || o.status === 'Cancelled' || o.status === 'Refunded';
                  return (
                    <div key={o.orderCode} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant={isCancelled ? 'error' : 'green'} label={o.orderCode} />
                          <Badge variant="info" label={o.paymentStatus} />
                          <span className="text-[11px] text-[var(--pb-ink-muted)]">
                            {new Date(o.createdAt).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <span className="font-extrabold tabular-nums">
                          {formatINR(o.total)} · {o.paymentMethod}
                        </span>
                      </div>

                      <p className="text-[var(--pb-ink-muted)]">
                        {o.items.map((it) => `${it.plantName} (${it.plantSize}, ${it.potStyle}) ×${it.quantity}`).join(', ')}
                      </p>
                      <p className="text-[11px]">
                        {o.fullName} ({o.phone}) · {o.street}, {o.city}, {o.stateName} - {o.pincode}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {!isCancelled ? (
                          <select
                            aria-label={`Order stage for ${o.orderCode}`}
                            value={o.stage}
                            onChange={async (e) => {
                              const nextStage = Number(e.target.value);
                              const token = await getToken();
                              if (!token) return;
                              const res = await adminMutateApi(
                                `/api/admin/orders/${encodeURIComponent(o.orderCode)}/stage`,
                                'PATCH',
                                token,
                                { stage: nextStage },
                              );
                              if (!res.ok) {
                                onFlash(res.error);
                                return;
                              }
                              onFlash(`Order ${o.orderCode} updated to ${STAGE_LABELS[nextStage]}.`);
                              void refreshQueues();
                            }}
                            className="rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs font-bold"
                          >
                            {STAGE_LABELS.map((lbl, idx) => (
                              <option key={lbl} value={idx} disabled={idx < o.stage}>
                                {idx + 1}. {lbl}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="font-bold text-sunset-deep dark:text-sunset">Status: {o.status}</span>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<Printer className="w-3.5 h-3.5" />}
                            label="Label"
                            onClick={() => setLabelOrder(o)}
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            label="GST Invoice"
                            onClick={() => onViewInvoice(toOrderModalShape(o))}
                          />
                          {!isCancelled && (
                            <Button
                              variant="secondary"
                              size="sm"
                              label="Refund / Cancel"
                              onClick={async () => {
                                const token = await getToken();
                                if (!token) return;
                                const res = await adminMutateApi(
                                  `/api/admin/orders/${encodeURIComponent(o.orderCode)}/refund`,
                                  'POST',
                                  token,
                                  { reason: 'Processed from Admin Console' },
                                );
                                if (!res.ok) {
                                  onFlash(res.error);
                                  return;
                                }
                                onFlash(`Order ${o.orderCode} refunded/cancelled & stock restored.`);
                                onCatalogChanged?.();
                                void refreshQueues();
                              }}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )
            )}

            {/* INVENTORY + BULK CSV */}
            {tab === 'inventory' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-xs font-extrabold flex items-center gap-1.5">
                      <Upload className="w-4 h-4 text-[var(--color-text-green)]" />
                      Bulk CSV Stock &amp; Price Import
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Download className="w-3.5 h-3.5" />}
                      label="Export Stock CSV"
                      onClick={() =>
                        downloadCsvFile('planet-bloom-inventory.csv', [
                          ['plantId', 'name', 'category', 'price', 'originalPrice', 'stock', 'active'],
                          ...productList.map((p) => [p.plantId, p.name, p.category, p.price, p.originalPrice, p.stock, String(p.active)]),
                        ])
                      }
                    />
                  </div>
                  <TextArea
                    label="CSV rows (plantId,name,price,stock,active)"
                    rows={3}
                    value={csvInput}
                    onChange={setCsvInput}
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={bulkBusy}
                    label="Apply Bulk CSV Update"
                    onClick={async () => {
                      const token = await getToken();
                      if (!token) return;
                      const lines = csvInput.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                      const dataLines = lines[0]?.toLowerCase().startsWith('plantid') ? lines.slice(1) : lines;
                      const rows = dataLines.map((line) => {
                        const [plantId, name, price, stock, active] = line.split(',').map((s) => s?.trim());
                        return { plantId, name: name || plantId, price: Number(price), stock: Number(stock), active: active !== 'false' };
                      });
                      setBulkBusy(true);
                      const res = await adminMutateApi<{ updated: number }>(
                        '/api/admin/products/bulk-csv',
                        'POST',
                        token,
                        { rows },
                      );
                      setBulkBusy(false);
                      if (!res.ok) {
                        onFlash(res.error);
                        return;
                      }
                      onFlash(`Bulk updated ${res.data.updated} product(s).`);
                      onCatalogChanged?.();
                      void refreshQueues();
                    }}
                  />
                </div>

                <TextInput
                  type="search"
                  label="Filter inventory"
                  isLabelHidden
                  hasClear
                  startIcon={<Search className="w-4 h-4" />}
                  value={invSearch}
                  onChange={(val) => setInvSearch(val)}
                  placeholder="Filter plants by name, ID or category…"
                />

                {filteredProducts.map((p) => {
                  const d = getDraft(p);
                  return (
                    <div key={p.plantId} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 flex flex-wrap items-center gap-3 text-xs">
                      <div className="flex-1 min-w-[160px]">
                        <p className="font-bold">{p.name}</p>
                        <p className="text-[11px] text-[var(--pb-ink-muted)]">
                          {p.category} · HSN {p.hsnCode}
                        </p>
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
                              [p.plantId]: { ...d, stock: Math.max(0, Math.min(500, Number(e.target.value) || 0)) },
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
                              [p.plantId]: { ...d, price: Math.max(1, Math.min(100000, Number(e.target.value) || 1)) },
                            }))
                          }
                          className="w-20 rounded-lg border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2 py-1 text-xs tabular-nums"
                        />
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={d.active}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [p.plantId]: { ...d, active: e.target.checked },
                            }))
                          }
                        />
                        <span className="text-[11px]">Active</span>
                      </label>
                      <Button
                        variant="primary"
                        size="sm"
                        label="Save"
                        onClick={async () => {
                          const token = await getToken();
                          if (!token) return;
                          const res = await adminMutateApi('/api/admin/products', 'POST', token, {
                            plantId: p.plantId,
                            name: p.name,
                            scientificName: p.scientificName,
                            category: p.category,
                            price: d.price,
                            originalPrice: Math.max(d.price, d.originalPrice),
                            stock: d.stock,
                            active: d.active,
                            sunlight: p.sunlight,
                            watering: p.watering,
                            petSafe: p.petSafe,
                            description: p.description,
                          });
                          if (!res.ok) {
                            onFlash(res.error);
                            return;
                          }
                          const ov: CatalogOverride = {
                            plantId: p.plantId,
                            stock: d.stock,
                            price: d.price,
                            active: d.active,
                            updatedAt: new Date().toISOString(),
                          };
                          void saveCatalogOverride(ov).catch(() => {});
                          onOverrideSaved(ov);
                          onCatalogChanged?.();
                          onFlash(`Updated ${p.name}.`);
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {/* RETURNS & DAMAGED-PLANT PHOTOS */}
            {tab === 'returns' && (
              returnsList.length === 0 ? (
                <EmptyState isCompact title="No return or damaged-plant claims yet" />
              ) : (
                returnsList.map((r) => (
                  <div key={r.claimCode} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="info" label={r.claimCode} />
                        <Badge variant="green" label={r.orderCode} />
                        <span className="font-bold">{r.resolutionType} · {r.reason}</span>
                      </div>
                      <Badge variant={r.status === 'Rejected' ? 'error' : 'warning'} label={r.status} />
                    </div>
                    <p className="text-[var(--pb-ink-muted)]">{r.details || 'No additional notes.'}</p>
                    {r.photoUrl && (
                      <a href={r.photoUrl} target="_blank" rel="noopener noreferrer" className="inline-block">
                        <img src={r.photoUrl} alt="Damaged plant claim proof" className="w-24 h-24 object-cover rounded-xl border border-[var(--pb-border)]" />
                      </a>
                    )}
                    <div className="flex flex-wrap gap-2 items-center">
                      <input
                        type="text"
                        value={retNotes[r.claimCode] ?? r.adminNote ?? ''}
                        onChange={(e) => setRetNotes((p) => ({ ...p, [r.claimCode]: e.target.value }))}
                        placeholder="Resolution note for customer..."
                        className="flex-1 min-w-[160px] rounded-lg border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs"
                      />
                      <select
                        aria-label={`Moderate claim ${r.claimCode}`}
                        value={r.status}
                        onChange={async (e) => {
                          const nextStatus = e.target.value;
                          const token = await getToken();
                          if (!token) return;
                          const res = await adminMutateApi(
                            `/api/admin/returns/${encodeURIComponent(r.claimCode)}`,
                            'PATCH',
                            token,
                            { status: nextStatus, adminNote: retNotes[r.claimCode] || '' },
                          );
                          if (!res.ok) {
                            onFlash(res.error);
                            return;
                          }
                          onFlash(`Claim ${r.claimCode} marked ${nextStatus}.`);
                          void refreshQueues();
                        }}
                        className="rounded-lg border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs font-bold"
                      >
                        {(['Requested', 'Approved', 'Replaced', 'Refunded', 'Rejected'] as const).map((s) => (
                          <option key={s} value={s} disabled={s === 'Requested'}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))
              )
            )}

            {/* PRODUCT Q&A */}
            {tab === 'questions' && (
              questionsList.length === 0 ? (
                <EmptyState isCompact title="No customer plant questions yet" />
              ) : (
                questionsList.map((q) => (
                  <div key={q.id} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="green" label={q.plantId} />
                      <span className="text-[var(--pb-ink-muted)]">{q.authorName}</span>
                    </div>
                    <p className="font-bold">Q: {q.question}</p>
                    {q.answer ? (
                      <p className="text-[var(--color-text-green)] font-medium">Answered ({q.answeredBy}): {q.answer}</p>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={qaAnswers[q.id] || ''}
                          onChange={(e) => setQaAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                          placeholder="Write official nursery answer..."
                          className="flex-1 rounded-lg border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs"
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          label="Reply"
                          onClick={async () => {
                            const token = await getToken();
                            if (!token) return;
                            const ans = (qaAnswers[q.id] || '').trim();
                            if (ans.length < 3) return;
                            const res = await adminMutateApi(`/api/admin/questions/${q.id}/answer`, 'POST', token, { answer: ans });
                            if (!res.ok) {
                              onFlash(res.error);
                              return;
                            }
                            onFlash('Answer published on product page.');
                            void refreshQueues();
                          }}
                        />
                      </div>
                    )}
                  </div>
                ))
              )
            )}

            {/* GRIEVANCES & DPDP REQUESTS */}
            {tab === 'grievances' && (
              grievancesList.length === 0 ? (
                <EmptyState isCompact title="No formal grievance or deletion requests yet" />
              ) : (
                grievancesList.map((g) => (
                  <div key={g.ticketNumber} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="warning" label={g.ticketNumber} />
                      <span className="font-bold">{g.category}</span>
                    </div>
                    <p className="font-semibold">{g.name} ({g.email}) {g.orderCode ? `· Order ${g.orderCode}` : ''}</p>
                    <p className="text-[var(--pb-ink-muted)]">{g.message}</p>
                    <select
                      aria-label={`Status for grievance ${g.ticketNumber}`}
                      value={g.status}
                      onChange={async (e) => {
                        const token = await getToken();
                        if (!token) return;
                        const res = await adminMutateApi(
                          `/api/admin/grievances/${encodeURIComponent(g.ticketNumber)}`,
                          'PATCH',
                          token,
                          { status: e.target.value },
                        );
                        if (!res.ok) {
                          onFlash(res.error);
                          return;
                        }
                        onFlash(`Grievance ${g.ticketNumber} updated.`);
                        void refreshQueues();
                      }}
                      className="rounded-lg border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs font-bold"
                    >
                      <option value="Open">Open</option>
                      <option value="Acknowledged">Acknowledged</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                ))
              )
            )}

            {/* COUPONS CRUD */}
            {tab === 'coupons' && (
              <div className="space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const token = await getToken();
                    if (!token) return;
                    const res = await adminMutateApi('/api/admin/coupons', 'POST', token, {
                      code: cpCode,
                      description: cpDesc || `${cpCode.toUpperCase()} discount`,
                      discountType: cpType,
                      value: Number(cpVal),
                      minCart: Number(cpMin),
                      active: true,
                    });
                    if (!res.ok) {
                      onFlash(res.error);
                      return;
                    }
                    setCpCode('');
                    setCpDesc('');
                    onFlash('Coupon saved.');
                    onCatalogChanged?.();
                    void refreshQueues();
                  }}
                  className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"
                >
                  <TextInput label="Coupon Code" isRequired value={cpCode} onChange={setCpCode} placeholder="WELCOME10" />
                  <TextInput label="Description" value={cpDesc} onChange={setCpDesc} placeholder="10% off orders above ₹499" />
                  <select
                    value={cpType}
                    onChange={(e) => setCpType(e.target.value as 'percent' | 'flat')}
                    aria-label="Discount type"
                    className="min-h-[40px] rounded-xl border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-3 text-xs font-bold"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="flat">Flat (₹)</option>
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <TextInput label="Value" isRequired value={cpVal} onChange={setCpVal} />
                    <TextInput label="Min Cart ₹" value={cpMin} onChange={setCpMin} />
                  </div>
                  <div className="sm:col-span-2">
                    <Button type="submit" variant="primary" size="sm" label="Create / Update Coupon" />
                  </div>
                </form>

                {couponsList.map((c) => (
                  <div key={c.code} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant={c.active ? 'green' : 'warning'} label={c.code} />
                        <span className="font-bold">
                          {c.discountType === 'percent' ? `${c.value}% off` : `₹${c.value} off`} · Min ₹{c.minCart}
                        </span>
                      </div>
                      <p className="text-[var(--pb-ink-muted)] mt-1">{c.description}</p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      label={c.active ? 'Disable' : 'Enable'}
                      onClick={async () => {
                        const token = await getToken();
                        if (!token) return;
                        const res = await adminMutateApi('/api/admin/coupons', 'POST', token, {
                          ...c,
                          active: !c.active,
                        });
                        if (res.ok) {
                          onCatalogChanged?.();
                          void refreshQueues();
                        }
                      }}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* BANNERS CMS */}
            {tab === 'banners' && (
              <div className="space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const token = await getToken();
                    if (!token) return;
                    const res = await adminMutateApi('/api/admin/banners', 'POST', token, {
                      slug: bnSlug,
                      title: bnTitle,
                      subtitle: bnSub,
                      ctaLabel: 'Browse Nursery',
                      ctaHref: '#shop',
                      accentHex: '#C6FF3D',
                      active: true,
                    });
                    if (!res.ok) {
                      onFlash(res.error);
                      return;
                    }
                    setBnTitle('');
                    setBnSub('');
                    onFlash('Banner saved.');
                    onCatalogChanged?.();
                    void refreshQueues();
                  }}
                  className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2.5 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <TextInput label="Banner Slug" isRequired value={bnSlug} onChange={setBnSlug} placeholder="free-shipping" />
                    <TextInput label="Headline" isRequired value={bnTitle} onChange={setBnTitle} placeholder="Fresh Raghurampur Nursery Stock" />
                  </div>
                  <TextInput label="Subtitle" value={bnSub} onChange={setBnSub} placeholder="Free coco-moss delivery on orders above ₹999" />
                  <Button type="submit" variant="primary" size="sm" label="Publish Storefront Banner" />
                </form>

                {bannersList.map((b) => (
                  <div key={b.slug} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold">{b.title}</p>
                      <p className="text-[var(--pb-ink-muted)]">{b.subtitle}</p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      label={b.active ? 'Hide' : 'Show'}
                      onClick={async () => {
                        const token = await getToken();
                        if (!token) return;
                        const res = await adminMutateApi('/api/admin/banners', 'POST', token, {
                          ...b,
                          active: !b.active,
                        });
                        if (res.ok) {
                          onCatalogChanged?.();
                          void refreshQueues();
                        }
                      }}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* REPORTS + CSV EXPORT */}
            {tab === 'reports' && overview?.analytics && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  {[
                    { label: 'Total Revenue', val: formatINR(overview.analytics.totalRevenue) },
                    { label: 'Active Orders', val: String(overview.analytics.activeOrdersCount) },
                    { label: 'Cancelled / Refunded', val: String(overview.analytics.cancelledOrdersCount) },
                    { label: 'GST (HSN 6912)', val: formatINR(overview.analytics.totalGstPot) },
                    { label: 'Low Stock SKUs', val: String(overview.analytics.lowStockCount) },
                    { label: 'Open Returns', val: String(overview.analytics.openReturnsCount) },
                  ].map((m) => (
                    <div key={m.label} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5">
                      <p className="text-[11px] text-[var(--pb-ink-muted)]">{m.label}</p>
                      <p className="pb-font-display text-lg font-extrabold tabular-nums mt-0.5">{m.val}</p>
                    </div>
                  ))}
                </div>

                <Button
                  variant="primary"
                  size="md"
                  icon={<Download className="w-4 h-4" />}
                  label="Download Orders & GST Report (CSV)"
                  onClick={() =>
                    downloadCsvFile('planet-bloom-orders-gst.csv', [
                      ['orderCode', 'date', 'customer', 'phone', 'city', 'state', 'pincode', 'paymentMethod', 'paymentStatus', 'status', 'gstPotAmount', 'deliveryFee', 'discount', 'total'],
                      ...orders.map((o) => [
                        o.orderCode,
                        o.createdAt,
                        o.fullName,
                        o.phone,
                        o.city,
                        o.stateName,
                        o.pincode,
                        o.paymentMethod,
                        o.paymentStatus,
                        o.status,
                        o.gstPotAmount,
                        o.deliveryFee,
                        o.discount,
                        o.total,
                      ]),
                    ])
                  }
                />
              </div>
            )}

            {/* STAFF ROLES & ACTIVITY LOG */}
            {tab === 'staff' && (
              <div className="space-y-4 text-xs">
                {overview?.staffRole === 'owner' && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const token = await getToken();
                      if (!token) return;
                      const res = await adminMutateApi('/api/admin/staff', 'POST', token, {
                        email: staffEmail,
                        role: staffRole,
                        active: true,
                      });
                      if (!res.ok) {
                        onFlash(res.error);
                        return;
                      }
                      setStaffEmail('');
                      onFlash('Staff role saved.');
                      void refreshQueues();
                    }}
                    className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 flex flex-wrap gap-2 items-end"
                  >
                    <div className="flex-1 min-w-[180px]">
                      <TextInput label="Staff Google Email" type="email" isRequired value={staffEmail} onChange={setStaffEmail} placeholder="teammate@gmail.com" />
                    </div>
                    <select
                      value={staffRole}
                      onChange={(e) => setStaffRole(e.target.value as 'manager' | 'support' | 'owner')}
                      aria-label="Staff role"
                      className="min-h-[40px] rounded-xl border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-3 text-xs font-bold"
                    >
                      <option value="support">Support</option>
                      <option value="manager">Manager</option>
                      <option value="owner">Owner</option>
                    </select>
                    <Button type="submit" variant="primary" size="md" label="Assign Role" />
                  </form>
                )}

                <div className="space-y-2">
                  <p className="font-bold">Nursery Staff Directory</p>
                  {staffList.map((s) => (
                    <div key={s.email} className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3 py-2 flex items-center justify-between">
                      <span>{s.email}</span>
                      <Badge variant="green" label={s.role} />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <p className="font-bold flex items-center gap-1.5">
                    <Activity className="w-4 h-4" />
                    Recent Audit Log ({logsList.length})
                  </p>
                  {logsList.slice(0, 20).map((l) => (
                    <div key={l.id} className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-2.5 text-[11px] space-y-0.5">
                      <p className="font-bold">{l.action} · {l.targetId}</p>
                      <p className="text-[var(--pb-ink-muted)]">{l.actorEmail} — {l.details}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* LEGACY FIRESTORE SUPPORT TICKETS */}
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

            {/* COMMUNITY NOTES */}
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
          </div>
        </div>
      </Drawer>

      {/* Safe In-App 4x6 Shipping Label Modal (No window.open) */}
      <Dialog
        isOpen={Boolean(labelOrder)}
        onOpenChange={(next) => {
          if (!next) setLabelOrder(null);
        }}
        width="min(440px, calc(100vw - 24px))"
        padding={0}
        aria-label="Shipping Label Preview"
      >
        {labelOrder && (
          <>
            <DialogHeader
              title={`Shipping Label · ${labelOrder.orderCode}`}
              subtitle="4×6 Raghurampur Dispatch Slip"
              onOpenChange={(next) => {
                if (!next) setLabelOrder(null);
              }}
              hasDivider
            />
            <div className="p-4 space-y-3 text-xs text-[var(--pb-ink)]">
              <div className="border-2 border-[var(--pb-border)] rounded-xl p-3 space-y-2 bg-[var(--pb-bg)]">
                <div className="flex justify-between font-extrabold border-b border-[var(--pb-border)] pb-1.5">
                  <span>PLANET BLOOM NURSERY</span>
                  <Badge
                    variant={labelOrder.paymentMethod === 'COD' ? 'warning' : 'green'}
                    label={labelOrder.paymentMethod === 'COD' ? `COD ₹${labelOrder.total}` : 'PREPAID'}
                  />
                </div>
                <p><strong>TO:</strong> {labelOrder.fullName} ({labelOrder.phone})</p>
                <p>{labelOrder.street}, {labelOrder.city}, {labelOrder.stateName} - <strong>{labelOrder.pincode}</strong></p>
                <p className="text-[11px] text-[var(--pb-ink-muted)]">
                  Items: {labelOrder.items.map((it) => `${it.plantName} (${it.plantSize}) ×${it.quantity}`).join(', ')}
                </p>
                <p className="text-[10px] font-bold bg-forest-900 text-lime-neon text-center py-1 rounded">
                  LIVE PLANTS · HANDLE UPRIGHT · DELIVER PROMPTLY
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  width="100%"
                  icon={<Download className="w-3.5 h-3.5" />}
                  label="Download Label HTML"
                  onClick={() => {
                    const html = buildShippingLabelHtml(labelOrder);
                    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `label-${labelOrder.orderCode}.html`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Printer className="w-3.5 h-3.5" />}
                  label="Print"
                  onClick={() => window.print()}
                />
              </div>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
};
