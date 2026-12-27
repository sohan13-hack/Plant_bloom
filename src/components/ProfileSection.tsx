import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  LogOut,
  MailCheck,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  ShieldAlert,
  Star,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { DemoUser, Order, ReturnRequest, SavedAddress, UserNotification } from '../types';
import { formatINR } from '../utils/storage';
import { isValidHttpsUrl, useFirebase } from './FirebaseProvider';

type ProfileTab = 'profile' | 'addresses' | 'orders' | 'notifications' | 'security';

interface ProfileSectionProps {
  open: boolean;
  initialTab?: ProfileTab;
  userProfile: DemoUser | null;
  addresses: SavedAddress[];
  orders: Order[];
  notifications: UserNotification[];
  wishlistCount: number;
  gardenCount: number;
  onClose: () => void;
  onSaveProfile: (next: { name: string; city: string; photoUrl: string }) => Promise<{ ok: boolean; error?: string }>;
  onSaveAddress: (addr: Omit<SavedAddress, 'id' | 'updatedAt'>, editId?: string) => Promise<void>;
  onDeleteAddress: (id: string) => Promise<void>;
  onSetDefaultAddress: (id: string) => Promise<void>;
  onMarkNotificationRead: (id: string) => Promise<void>;
  onClearNotifications: () => Promise<void>;
  onOpenCartTracker: () => void;
  onOpenWishlist: () => void;
  onJumpToGarden: () => void;
  onDeleteAccountFlow: (currentPassword?: string) => Promise<{ ok: boolean; error?: string }>;
  onSignedOut: () => void;
  onFlash: (msg: string) => void;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  returns?: ReturnRequest[];
  onRequestReturn?: (
    orderCode: string,
    reason: ReturnRequest['reason'],
    details: string,
  ) => Promise<void>;
  onViewInvoice?: (order: Order) => void;
}

const STAGE_LABELS = ['Seed Planted', 'Sprouting', 'Moss Packed', 'On The Way', 'Bloomed!'];

const EMPTY_ADDR: Omit<SavedAddress, 'id' | 'updatedAt'> = {
  label: 'Home',
  fullName: '',
  phone: '',
  pincode: '',
  city: '',
  street: '',
  isDefault: false,
};

export const ProfileSection: React.FC<ProfileSectionProps> = ({
  open,
  initialTab = 'profile',
  userProfile,
  addresses,
  orders,
  notifications,
  wishlistCount,
  gardenCount,
  onClose,
  onSaveProfile,
  onSaveAddress,
  onDeleteAddress,
  onSetDefaultAddress,
  onMarkNotificationRead,
  onClearNotifications,
  onOpenCartTracker,
  onOpenWishlist,
  onJumpToGarden,
  onDeleteAccountFlow,
  onSignedOut,
  onFlash,
  isAdmin = false,
  onOpenAdmin,
  returns = [],
  onRequestReturn,
  onViewInvoice,
}) => {
  const {
    firebaseUser,
    authBusy,
    isEmailPasswordUser,
    resendVerificationEmail,
    refreshAuthUser,
    changeUserPassword,
    signOutUser,
  } = useFirebase();

  const [tab, setTab] = useState<ProfileTab>(initialTab);

  // Profile form
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  // Address form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [editingAddrId, setEditingAddrId] = useState<string | null>(null);
  const [addrForm, setAddrForm] = useState(EMPTY_ADDR);
  const [addrErr, setAddrErr] = useState<string | null>(null);

  // Security form
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [secMsg, setSecMsg] = useState<string | null>(null);
  const [secErr, setSecErr] = useState<string | null>(null);
  const [delConfirm, setDelConfirm] = useState('');
  const [delPass, setDelPass] = useState('');
  const [delErr, setDelErr] = useState<string | null>(null);
  const [returnOrderCode, setReturnOrderCode] = useState<string | null>(null);
  const [returnReason, setReturnReason] = useState<ReturnRequest['reason']>('Damaged Plant');
  const [returnDetails, setReturnDetails] = useState('');

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setDisplayName(userProfile?.name || firebaseUser?.displayName || '');
      setCity(userProfile?.city || 'Raghurampur, West Bengal');
      setPhotoUrl(userProfile?.photoUrl || firebaseUser?.photoURL || '');
      setProfileMsg(null);
      setProfileErr(null);
      setSecMsg(null);
      setSecErr(null);
      setDelErr(null);
      setDelConfirm('');
      setDelPass('');
    }
  }, [open, initialTab, userProfile, firebaseUser]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !firebaseUser) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;
  const safeAvatar = isValidHttpsUrl(photoUrl) && photoUrl.trim() ? photoUrl.trim() : '';

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    if (!displayName.trim()) {
      setProfileErr('Display name is required.');
      return;
    }
    if (!isValidHttpsUrl(photoUrl)) {
      setProfileErr('Photo URL must start with https:// (or leave blank).');
      return;
    }
    const res = await onSaveProfile({
      name: displayName.trim().slice(0, 80),
      city: city.trim().slice(0, 120) || 'Raghurampur, West Bengal',
      photoUrl: photoUrl.trim(),
    });
    if (res.ok) setProfileMsg('Profile saved.');
    else setProfileErr(res.error || 'Could not save profile.');
  };

  const handleAddressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrErr(null);
    if (!/^[0-9]{6}$/.test(addrForm.pincode.trim())) {
      setAddrErr('Enter a valid 6-digit Indian pincode.');
      return;
    }
    await onSaveAddress(
      {
        label: addrForm.label,
        fullName: addrForm.fullName.trim().slice(0, 80),
        phone: addrForm.phone.trim().slice(0, 20),
        pincode: addrForm.pincode.trim(),
        city: addrForm.city.trim().slice(0, 100),
        street: addrForm.street.trim().slice(0, 200),
        isDefault: addrForm.isDefault || addresses.length === 0,
      },
      editingAddrId ?? undefined,
    );
    setShowAddrForm(false);
    setEditingAddrId(null);
    setAddrForm(EMPTY_ADDR);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecMsg(null);
    setSecErr(null);
    const res = await changeUserPassword(curPass, newPass);
    if (res.ok) {
      setSecMsg('Password updated successfully.');
      setCurPass('');
      setNewPass('');
    } else {
      setSecErr(res.error || 'Could not update password.');
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDelErr(null);
    if (delConfirm.trim().toUpperCase() !== 'DELETE') {
      setDelErr('Please type DELETE to confirm account deletion.');
      return;
    }
    const res = await onDeleteAccountFlow(isEmailPasswordUser ? delPass : undefined);
    if (!res.ok) {
      setDelErr(res.error || 'Could not delete account.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[125] flex justify-end bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Account and Profile"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[520px] h-full bg-[var(--pb-surface-solid)] border-l border-[var(--pb-border)] text-[var(--pb-ink)] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--pb-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {safeAvatar ? (
              <img
                src={safeAvatar}
                alt={displayName || 'User avatar'}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-cover border border-[var(--pb-border)] shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-lime-neon text-forest-950 font-extrabold flex items-center justify-center shrink-0">
                {(displayName || firebaseUser.email || 'P').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="pb-font-display text-base font-extrabold truncate">
                {userProfile?.name || firebaseUser.displayName || 'Plant Lover'}
              </h2>
              <p className="text-[11px] text-[var(--pb-ink-muted)] truncate flex items-center gap-1.5">
                {firebaseUser.email}
                {firebaseUser.emailVerified ? (
                  <span className="inline-flex items-center gap-0.5 text-forest-700 dark:text-lime-neon font-bold">
                    <CheckCircle2 className="w-3 h-3" /> Verified
                  </span>
                ) : (
                  <span className="text-amber-600 dark:text-amber-300 font-bold">Unverified</span>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account panel"
            className="p-2 rounded-xl hover:bg-[var(--pb-surface-muted)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unverified email banner */}
        {!firebaseUser.emailVerified && (
          <div className="px-5 py-3 bg-amber-400/15 border-b border-amber-400/30 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-200 font-medium">
              <MailCheck className="w-4 h-4 shrink-0" />
              Verify your email to enable cloud sync & orders.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={authBusy}
                onClick={async () => {
                  const r = await resendVerificationEmail();
                  onFlash(r.ok ? 'Verification email sent!' : r.error || 'Could not resend.');
                }}
                className="underline font-bold cursor-pointer"
              >
                Resend
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={async () => {
                  const u = await refreshAuthUser();
                  onFlash(u?.emailVerified ? 'Email verified! Syncing now.' : 'Still unverified — check your inbox.');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500 text-black font-bold cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" /> Refresh
              </button>
            </div>
          </div>
        )}

        {/* Quick tabs */}
        <div className="px-4 py-2 border-b border-[var(--pb-border)] flex items-center gap-1 overflow-x-auto pb-no-scrollbar">
          {([
            ['profile', 'Profile', UserIcon],
            ['addresses', `Addresses (${addresses.length})`, MapPin],
            ['orders', `Orders (${orders.length})`, Package],
            ['notifications', unreadCount > 0 ? `Alerts (${unreadCount})` : 'Alerts', Bell],
            ['security', 'Security', ShieldAlert],
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === key
                  ? 'bg-lime-neon text-forest-950'
                  : 'text-[var(--pb-ink-muted)] hover:bg-[var(--pb-surface-muted)] hover:text-[var(--pb-ink)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {label}
            </button>
          ))}
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={() => { onClose(); onOpenAdmin(); }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer bg-forest-900 text-lime-neon dark:bg-lime-neon/20 dark:text-lime-neon border border-lime-neon/40"
            >
              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
              Admin
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'profile' && (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <button
                  type="button"
                  onClick={() => { onClose(); onOpenWishlist(); }}
                  className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 hover:border-lime-neon cursor-pointer"
                >
                  <p className="pb-font-display text-xl font-extrabold">{wishlistCount}</p>
                  <p className="text-[11px] text-[var(--pb-ink-muted)]">Wishlist</p>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 hover:border-lime-neon cursor-pointer"
                >
                  <p className="pb-font-display text-xl font-extrabold">{orders.length}</p>
                  <p className="text-[11px] text-[var(--pb-ink-muted)]">Orders</p>
                </button>
                <button
                  type="button"
                  onClick={() => { onClose(); onJumpToGarden(); }}
                  className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 hover:border-lime-neon cursor-pointer"
                >
                  <p className="pb-font-display text-xl font-extrabold">{gardenCount}</p>
                  <p className="text-[11px] text-[var(--pb-ink-muted)]">My Garden</p>
                </button>
              </div>

              <form onSubmit={handleProfileSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="prof-name" className="block text-[11px] font-bold mb-1">Display name</label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-city" className="block text-[11px] font-bold mb-1">City / Region</label>
                  <input
                    id="prof-city"
                    type="text"
                    required
                    maxLength={120}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-photo" className="block text-[11px] font-bold mb-1">
                    Photo URL <span className="font-normal text-[var(--pb-ink-muted)]">(optional, https:// only)</span>
                  </label>
                  <input
                    id="prof-photo"
                    type="url"
                    maxLength={500}
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="https://example.com/avatar.jpg"
                    className="w-full rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3.5 py-2.5 text-sm"
                  />
                </div>

                {profileErr && (
                  <p role="alert" className="text-xs rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-200 px-3 py-2">{profileErr}</p>
                )}
                {profileMsg && (
                  <p className="text-xs rounded-xl bg-lime-neon/20 border border-lime-neon/40 px-3 py-2">{profileMsg}</p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-2.5 rounded-xl bg-lime-neon text-forest-950 font-extrabold text-sm hover:brightness-95 cursor-pointer disabled:opacity-60"
                >
                  Save Profile Changes
                </button>
              </form>
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[var(--pb-ink-muted)]">
                  Saved delivery addresses auto-fill during checkout.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingAddrId(null);
                    setAddrForm({ ...EMPTY_ADDR, fullName: userProfile?.name || '' });
                    setAddrErr(null);
                    setShowAddrForm((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-lime-neon text-forest-950 text-xs font-extrabold cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>

              {showAddrForm && (
                <form onSubmit={handleAddressSubmit} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    {(['Home', 'Work', 'Other'] as const).map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setAddrForm({ ...addrForm, label: lbl })}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          addrForm.label === lbl
                            ? 'border-lime-neon bg-lime-neon/25 text-[var(--pb-ink)]'
                            : 'border-[var(--pb-border)] text-[var(--pb-ink-muted)]'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      required
                      maxLength={80}
                      placeholder="Full name"
                      value={addrForm.fullName}
                      onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
                      className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-3 py-2 text-xs"
                    />
                    <input
                      required
                      maxLength={20}
                      placeholder="Phone number"
                      value={addrForm.phone}
                      onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                      className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-3 py-2 text-xs"
                    />
                    <input
                      required
                      maxLength={6}
                      placeholder="6-digit pincode"
                      value={addrForm.pincode}
                      onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value.replace(/\D/g, '') })}
                      className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-3 py-2 text-xs"
                    />
                    <input
                      required
                      maxLength={100}
                      placeholder="City / District"
                      value={addrForm.city}
                      onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                      className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-3 py-2 text-xs"
                    />
                  </div>
                  <input
                    required
                    maxLength={200}
                    placeholder="Street address, landmark, house no."
                    value={addrForm.street}
                    onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })}
                    className="w-full rounded-xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-3 py-2 text-xs"
                  />
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addrForm.isDefault}
                      onChange={(e) => setAddrForm({ ...addrForm, isDefault: e.target.checked })}
                    />
                    Set as default checkout address
                  </label>
                  {addrErr && (
                    <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">{addrErr}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <button type="submit" className="px-4 py-2 rounded-xl bg-lime-neon text-forest-950 font-extrabold text-xs cursor-pointer">
                      {editingAddrId ? 'Update Address' : 'Save Address'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowAddrForm(false); setEditingAddrId(null); }}
                      className="px-3 py-2 rounded-xl border border-[var(--pb-border)] text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {addresses.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--pb-border)] p-6 text-center text-xs text-[var(--pb-ink-muted)]">
                  No saved addresses yet. Add one to speed up checkout!
                </div>
              ) : (
                <div className="space-y-2.5">
                  {addresses.map((a) => (
                    <div key={a.id} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="pb-font-pixel text-[9px] px-2 py-0.5 rounded bg-[var(--pb-surface-solid)] border border-[var(--pb-border)]">
                            {a.label}
                          </span>
                          {a.isDefault && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-forest-700 dark:text-lime-neon">
                              <Star className="w-3 h-3 fill-current" /> Default
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px]">
                          {!a.isDefault && (
                            <button type="button" onClick={() => void onSetDefaultAddress(a.id)} className="underline cursor-pointer">
                              Make Default
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAddrId(a.id);
                              setAddrForm({
                                label: a.label,
                                fullName: a.fullName,
                                phone: a.phone,
                                pincode: a.pincode,
                                city: a.city,
                                street: a.street,
                                isDefault: a.isDefault,
                              });
                              setShowAddrForm(true);
                            }}
                            className="underline cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${a.label} address`}
                            onClick={() => void onDeleteAddress(a.id)}
                            className="text-rose-600 dark:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm font-bold">{a.fullName} · {a.phone}</p>
                      <p className="text-xs text-[var(--pb-ink-muted)]">{a.street}, {a.city} — {a.pincode}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-3">
              {orders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--pb-border)] p-6 text-center text-xs text-[var(--pb-ink-muted)]">
                  No orders yet. Your botanical deliveries will appear here!
                </div>
              ) : (
                orders.map((o) => {
                  const existingReturn = returns.find((r) => r.orderCode === o.id);
                  return (
                    <div key={o.id} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="pb-font-pixel text-[10px] text-forest-700 dark:text-lime-neon">{o.id}</span>
                        <span className="text-xs font-extrabold">{formatINR(o.total)}</span>
                      </div>
                      <p className="text-xs text-[var(--pb-ink-muted)] line-clamp-2">
                        {o.itemsSummary || `${o.itemsCount ?? o.items.length} item(s)`}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                        <span className="font-bold">{STAGE_LABELS[o.stage] || 'Processing'} · {o.paymentMethod}</span>
                        <div className="flex items-center gap-3">
                          {onViewInvoice && (
                            <button
                              type="button"
                              onClick={() => onViewInvoice(o)}
                              className="underline font-bold cursor-pointer"
                            >
                              Invoice
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => { onClose(); onOpenCartTracker(); }}
                            className="underline font-bold cursor-pointer"
                          >
                            Track
                          </button>
                          {onRequestReturn && !existingReturn && (
                            <button
                              type="button"
                              onClick={() => {
                                setReturnOrderCode(returnOrderCode === o.id ? null : o.id);
                                setReturnDetails('');
                              }}
                              className="underline font-bold text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)] cursor-pointer"
                            >
                              Return
                            </button>
                          )}
                        </div>
                      </div>

                      {existingReturn && (
                        <p className="text-[11px] rounded-xl bg-[var(--pb-surface-muted)] px-3 py-1.5 font-medium">
                          Return status: <strong>{existingReturn.status}</strong> ({existingReturn.reason})
                        </p>
                      )}

                      {onRequestReturn && returnOrderCode === o.id && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            await onRequestReturn(o.id, returnReason, returnDetails.trim());
                            setReturnOrderCode(null);
                            setReturnDetails('');
                          }}
                          className="pt-2 border-t border-[var(--pb-border)] space-y-2 text-xs"
                        >
                          <select
                            value={returnReason}
                            onChange={(e) => setReturnReason(e.target.value as ReturnRequest['reason'])}
                            className="w-full rounded-lg border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-2.5 py-2 text-xs"
                          >
                            <option value="Damaged Plant">Damaged Plant</option>
                            <option value="Wrong Item">Wrong Item</option>
                            <option value="Delayed Delivery">Delayed Delivery</option>
                            <option value="Changed Mind">Changed Mind</option>
                            <option value="Other">Other</option>
                          </select>
                          <textarea
                            rows={2}
                            maxLength={500}
                            value={returnDetails}
                            onChange={(e) => setReturnDetails(e.target.value)}
                            placeholder="Share a quick note about the issue (optional)"
                            className="w-full rounded-lg border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-2.5 py-2 text-xs"
                          />
                          <div className="flex items-center gap-2">
                            <button type="submit" className="px-3 py-1.5 rounded-lg bg-lime-neon text-forest-950 font-extrabold cursor-pointer">
                              Submit Request
                            </button>
                            <button type="button" onClick={() => setReturnOrderCode(null)} className="px-3 py-1.5 rounded-lg border border-[var(--pb-border)] font-bold cursor-pointer">
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })
              )}
              <p className="text-[11px] text-[var(--pb-ink-muted)] leading-relaxed">
                Order fulfillment stages are updated by Planet Bloom nursery staff.
              </p>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-3">
              {notifications.length > 0 && (
                <div className="flex justify-end">
                  <button type="button" onClick={() => void onClearNotifications()} className="text-xs underline text-[var(--pb-ink-muted)] cursor-pointer">
                    Clear all
                  </button>
                </div>
              )}
              {notifications.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--pb-border)] p-6 text-center text-xs text-[var(--pb-ink-muted)]">
                  All caught up! Order updates and account alerts will show here.
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-2xl border p-3.5 space-y-1 ${
                      n.read
                        ? 'border-[var(--pb-border)] bg-[var(--pb-bg)] opacity-75'
                        : 'border-lime-neon/60 bg-lime-neon/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-extrabold">{n.title}</p>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => void onMarkNotificationRead(n.id)}
                          className="inline-flex items-center gap-0.5 text-[10px] font-bold underline cursor-pointer shrink-0"
                        >
                          <Check className="w-3 h-3" /> Read
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-[var(--pb-ink-muted)] leading-relaxed">{n.body}</p>
                    <p className="text-[10px] text-[var(--pb-ink-muted)]">
                      {new Date(n.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-6">
              {isEmailPasswordUser ? (
                <form onSubmit={handlePasswordChange} className="space-y-3">
                  <h3 className="text-sm font-extrabold">Change Password</h3>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={curPass}
                    onChange={(e) => setCurPass(e.target.value)}
                    placeholder="Current password"
                    className="w-full rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="New password (min. 8 characters)"
                    className="w-full rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3.5 py-2.5 text-sm"
                  />
                  {secErr && <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">{secErr}</p>}
                  {secMsg && <p className="text-xs text-forest-700 dark:text-lime-neon font-bold">{secMsg}</p>}
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full py-2.5 rounded-xl bg-forest-900 text-cream font-bold text-xs cursor-pointer disabled:opacity-60"
                  >
                    Update Password
                  </button>
                </form>
              ) : (
                <div className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 text-xs text-[var(--pb-ink-muted)]">
                  Your account signs in with Google. Password management is handled securely inside your Google Account settings.
                </div>
              )}

              <button
                type="button"
                disabled={authBusy}
                onClick={async () => {
                  await signOutUser();
                  onSignedOut();
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] text-xs font-bold inline-flex items-center justify-center gap-2 hover:border-lime-neon cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>

              <form onSubmit={handleDeleteAccount} className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 space-y-3">
                <h3 className="text-sm font-extrabold text-rose-700 dark:text-rose-300">Danger Zone · Delete Account</h3>
                <p className="text-xs text-[var(--pb-ink-muted)] leading-relaxed">
                  Permanently deletes your Planet Bloom profile, saved addresses, cart, wishlist, garden tracker, notifications, and login account. Type <strong>DELETE</strong> to confirm.
                </p>
                {isEmailPasswordUser && (
                  <input
                    type="password"
                    required
                    value={delPass}
                    onChange={(e) => setDelPass(e.target.value)}
                    placeholder="Current password to confirm"
                    className="w-full rounded-xl border border-rose-500/30 bg-[var(--pb-surface-solid)] px-3 py-2 text-xs"
                  />
                )}
                <input
                  type="text"
                  required
                  value={delConfirm}
                  onChange={(e) => setDelConfirm(e.target.value)}
                  placeholder='Type DELETE to confirm'
                  className="w-full rounded-xl border border-rose-500/30 bg-[var(--pb-surface-solid)] px-3 py-2 text-xs"
                />
                {delErr && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300 font-bold">{delErr}</p>}
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-2.5 rounded-xl bg-rose-600 text-white font-extrabold text-xs hover:bg-rose-700 cursor-pointer disabled:opacity-60"
                >
                  Permanently Delete My Account
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
