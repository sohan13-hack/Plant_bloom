import React from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Download, Gift, Mail, Printer } from 'lucide-react';
import { Order } from '../types';
import { formatINR } from '../utils/storage';

interface InvoiceModalProps {
  order: Order | null;
  onClose: () => void;
  onEmailOrder?: (order: Order) => void;
}

const STAGE_LABELS = ['Seed Planted', 'Sprouting', 'Moss Packed', 'On The Way', 'Bloomed!'];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getGstSplit(order: Order) {
  const gstPot = Math.max(0, Number(order.gstPotAmount ?? 0));
  const placeOfSupply = (order.address.stateName || order.address.city || '').toLowerCase();
  const isWestBengal = placeOfSupply.includes('west bengal') || order.address.pincode.startsWith('7');
  const cgst = isWestBengal ? Math.round((gstPot / 2) * 100) / 100 : 0;
  const sgst = isWestBengal ? Math.round((gstPot - cgst) * 100) / 100 : 0;
  const igst = isWestBengal ? 0 : gstPot;
  return { gstPot, isWestBengal, cgst, sgst, igst };
}

function buildSafeInvoiceHtml(order: Order): string {
  const dateStr = escapeHtml(new Date(order.createdAt).toLocaleString('en-IN'));
  const summary = escapeHtml(order.itemsSummary || `${order.itemsCount ?? order.items.length} item(s)`);
  const addr = [
    order.address.fullName,
    order.address.street,
    `${order.address.city}${order.address.stateName ? `, ${order.address.stateName}` : ''} - ${order.address.pincode}`,
    `Phone: ${order.address.phone}`,
  ]
    .map(escapeHtml)
    .join('<br/>');
  const stage =
    order.status === 'Cancelled' || order.stage === 99
      ? 'Cancelled'
      : escapeHtml(STAGE_LABELS[order.stage] || 'Processing');
  const hidePrice = Boolean(order.hidePriceOnInvoice);
  const { gstPot, isWestBengal, cgst, sgst, igst } = getGstSplit(order);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>${hidePrice ? 'Gift Packing Slip' : 'Tax Invoice'} ${escapeHtml(order.id)} - Planet Bloom</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #2b3312; max-width: 740px; margin: 28px auto; padding: 24px; border: 1px solid #d5ddc4; border-radius: 14px; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  .muted { color: #5a6b2a; font-size: 12px; margin: 0; }
  .row { display: flex; justify-content: space-between; gap: 16px; margin-top: 16px; border-top: 1px solid #d5ddc4; padding-top: 14px; font-size: 13px; }
  .total { font-size: 17px; font-weight: 800; }
  .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; background: #e9f9bf; font-size: 11px; font-weight: 700; }
  table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 12px; }
  th, td { border-bottom: 1px solid #e4ead7; padding: 8px 6px; text-align: left; }
  th { color: #5a6b2a; font-weight: 700; text-transform: uppercase; font-size: 10px; }
</style>
</head>
<body>
  <h1>Planet Bloom · ${hidePrice ? 'Gift Packing Slip' : 'Tax Invoice & Order Bill'}</h1>
  <p class="muted">QQQP+78F Raghurampur, Paschim Medinipur, West Bengal 721101 · Country of Origin: India</p>
  <p class="muted">GST Registration Status: Verify Seller GSTIN (or Composition declaration) with CA before live commercial billing.</p>

  <div class="row">
    <div>
      <p><strong>Invoice #:</strong> ${escapeHtml(order.id)}</p>
      <p><strong>Date:</strong> ${dateStr}</p>
      <p><strong>Payment Method:</strong> ${escapeHtml(order.paymentMethod)}</p>
      <p><strong>Payment Status:</strong> ${escapeHtml(order.paymentStatus || 'confirmed')}</p>
      <p><strong>Status:</strong> <span class="badge">${stage}</span></p>
    </div>
    <div>
      <p><strong>Billed / Shipped To:</strong></p>
      <p>${addr}</p>
      <p><strong>Place of Supply:</strong> ${escapeHtml(order.address.stateName || order.address.city)}</p>
    </div>
  </div>

  ${
    order.giftWrap
      ? `<div class="row" style="display:block; background:#f6faec; padding:12px; border-radius:10px;">
          <p><strong>Gift Wrapping Included</strong></p>
          ${order.giftNote ? `<p>Message: “${escapeHtml(order.giftNote)}”</p>` : ''}
        </div>`
      : ''
  }

  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th>HSN</th>
        <th>GST Rate</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>${summary}</td>
        <td>0602 (Live Plants)</td>
        <td>0% (Exempt Agricultural)</td>
      </tr>
      ${
        gstPot > 0
          ? `<tr>
              <td>Decorative Planter Pot Upgrades</td>
              <td>6912</td>
              <td>18% (${isWestBengal ? `CGST 9% ₹${cgst} + SGST 9% ₹${sgst}` : `IGST 18% ₹${igst}`})</td>
            </tr>`
          : ''
      }
    </tbody>
  </table>

  ${
    hidePrice
      ? `<div class="row"><p><em>Prices hidden at sender's request (Gift Slip).</em></p></div>`
      : `<div class="row">
          <span>Discount (${order.couponCode ? escapeHtml(order.couponCode) : 'None'})</span>
          <span>−${escapeHtml(formatINR(order.discount))}</span>
        </div>
        ${
          order.deliveryFee !== undefined
            ? `<div class="row"><span>Moss Packing &amp; Courier</span><span>${order.deliveryFee === 0 ? 'FREE' : escapeHtml(formatINR(order.deliveryFee))}</span></div>`
            : ''
        }
        ${
          gstPot > 0
            ? `<div class="row"><span>Pot Upgrade GST (included in pot price)</span><span>${escapeHtml(formatINR(gstPot))}</span></div>`
            : ''
        }
        <div class="row total">
          <span>Grand Total (INR)</span>
          <span>${escapeHtml(formatINR(order.total))}</span>
        </div>`
  }

  <p class="muted" style="margin-top:24px;">Care Helpline: support via Planet Bloom Support &amp; Grievance Desk · Safe 48h live-plant arrival promise.</p>
</body>
</html>`;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ order, onClose, onEmailOrder }) => {
  const handleDownload = () => {
    if (!order) return;
    const html = buildSafeInvoiceHtml(order);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PlanetBloom-Invoice-${order.id}.html`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const gst = order ? getGstSplit(order) : null;

  return (
    <Dialog
      isOpen={Boolean(order)}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      width="min(560px, calc(100vw - 20px))"
      maxHeight="90dvh"
      padding={0}
      aria-label={order ? `Invoice ${order.id}` : 'Invoice'}
    >
      {order && gst && (
        <>
          <DialogHeader
            title={`${order.hidePriceOnInvoice ? 'Gift Slip' : 'Tax Invoice'} · ${order.id}`}
            subtitle="QQQP+78F Raghurampur, West Bengal · Country of Origin: India"
            onOpenChange={(next) => {
              if (!next) onClose();
            }}
            hasDivider
          />

          <div className="p-5 space-y-4 text-xs overflow-y-auto max-h-[75dvh]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5">
              <div className="space-y-1.5">
                <p className="font-bold text-[var(--pb-ink-muted)] uppercase text-[10px]">Order &amp; Supply Details</p>
                <p><strong>Date:</strong> {new Date(order.createdAt).toLocaleString('en-IN')}</p>
                <p><strong>Payment:</strong> {order.paymentMethod} ({order.paymentStatus || 'confirmed'})</p>
                <p><strong>Place of Supply:</strong> {order.address.stateName || order.address.city}</p>
                <div>
                  <Badge
                    variant={order.status === 'Cancelled' || order.stage === 99 ? 'error' : order.stage >= 4 ? 'success' : 'green'}
                    label={
                      order.status === 'Cancelled' || order.stage === 99
                        ? 'Cancelled'
                        : STAGE_LABELS[order.stage] || 'Processing'
                    }
                  />
                </div>
              </div>
              <div className="space-y-1">
                <p className="font-bold text-[var(--pb-ink-muted)] uppercase text-[10px]">Ship To</p>
                <p className="font-bold">{order.address.fullName}</p>
                <p>{order.address.street}</p>
                <p>{order.address.city} — {order.address.pincode}</p>
                <p>Phone: {order.address.phone}</p>
              </div>
            </div>

            {order.giftWrap && (
              <div className="rounded-2xl border border-[var(--color-border-green)] bg-[var(--color-background-green)] p-3 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5 text-[var(--color-text-success)]" aria-hidden="true" />
                  Gift Wrapped Order {order.hidePriceOnInvoice ? '· Prices Hidden' : ''}
                </p>
                {order.giftNote && <p className="italic">“{order.giftNote}”</p>}
              </div>
            )}

            <div className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 space-y-2">
              <p className="font-bold text-[var(--pb-ink-muted)] uppercase text-[10px]">HSN Breakdown &amp; Items</p>
              <p className="leading-relaxed">
                {order.itemsSummary || `${order.itemsCount ?? order.items.length} item(s)`}
              </p>
              <div className="text-[11px] text-[var(--pb-ink-muted)] space-y-0.5 pt-1 border-t border-[var(--pb-border)]">
                <p>Live Plants (HSN 0602): 0% GST (Exempt Agricultural)</p>
                {gst.gstPot > 0 && (
                  <p>
                    Planter Pot Upgrades (HSN 6912, 18% incl.):{' '}
                    {gst.isWestBengal
                      ? `CGST ₹${gst.cgst} + SGST ₹${gst.sgst}`
                      : `IGST ₹${gst.igst}`}
                  </p>
                )}
              </div>
              {order.couponCode && (
                <p className="font-bold text-[var(--color-text-success)]">
                  Coupon applied: {order.couponCode}
                </p>
              )}
            </div>

            {!order.hidePriceOnInvoice && (
              <div className="rounded-2xl bg-[var(--pb-surface-muted)]/60 p-3.5 space-y-1.5 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[var(--pb-ink-muted)]">Discount Saved</span>
                  <span>−{formatINR(order.discount)}</span>
                </div>
                {order.deliveryFee !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-[var(--pb-ink-muted)]">Moss Courier</span>
                    <span>{order.deliveryFee === 0 ? 'FREE' : formatINR(order.deliveryFee)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold pt-1 border-t border-[var(--pb-border)]">
                  <span>Grand Total</span>
                  <span>{formatINR(order.total)}</span>
                </div>
              </div>
            )}

            <p className="text-[10px] text-[var(--pb-ink-muted)] leading-relaxed">
              Seller GSTIN to be filled by Proprietor after CA registration check. Keep this invoice for any replacement/refund request.
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Button
                variant="primary"
                size="md"
                width="100%"
                icon={<Download className="w-4 h-4" aria-hidden="true" />}
                label="Download Invoice"
                onClick={handleDownload}
              />
              <Button
                variant="secondary"
                size="md"
                width="100%"
                icon={<Printer className="w-4 h-4" aria-hidden="true" />}
                label="Print"
                onClick={() => window.print()}
              />
              {onEmailOrder && (
                <Button
                  variant="secondary"
                  size="md"
                  width="100%"
                  icon={<Mail className="w-4 h-4" aria-hidden="true" />}
                  label="Email via Gmail"
                  onClick={() => onEmailOrder(order)}
                />
              )}
            </div>
          </div>
        </>
      )}
    </Dialog>
  );
};
