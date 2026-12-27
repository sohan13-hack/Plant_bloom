import React, { useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Drawer } from '@astryxdesign/core/Drawer';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  Bell,
  Camera,
  Check,
  Eye,
  EyeOff,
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
import { cancelOrderApi, lookupOrderApi, submitReturnClaimApi, uploadClaimPhotoApi } from '../utils/api';
import { formatINR } from '../utils/storage';
import { isValidHttpsUrl, useFirebase } from './FirebaseProvider';
import { ConfirmModal } from './SiteChromeExtras';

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
    photoUrl?: string,
    resolutionType?: 'Replacement' | 'Refund',
  ) => Promise<void>;
  onCancelOrder?: (orderId: string, reason: string) => void;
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
  onCancelOrder,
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
  const [showCurPass, setShowCurPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showDelPass, setShowDelPass] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  // Return & Damage Claim state
  const [returnOrderCode, setReturnOrderCode] = useState<string | null>(null);
  const [returnReason, setReturnReason] = useState<ReturnRequest['reason']>('Damaged Plant');
  const [returnResolution, setReturnResolution] = useState<'Replacement' | 'Refund'>('Replacement');
  const [returnDetails, setReturnDetails] = useState('');
  const [returnPhotoUrl, setReturnPhotoUrl] = useState('');
  const [returnPhotoBusy, setReturnPhotoBusy] = useState(false);
  const [returnErr, setReturnErr] = useState<string | null>(null);
  const [cancelBusyId, setCancelBusyId] = useState<string | null>(null);

  // Track any order by code
  const [lookupCode, setLookupCode] = useState('');
  const [lookupRes, setLookupRes] = useState<{ status: string; stageLabel: string; total: number } | null>(null);
  const [lookupErr, setLookupErr] = useState<string | null>(null);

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
      setReturnErr(null);
    }
  }, [open, initialTab, userProfile, firebaseUser]);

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
    if (!/^[1-9][0-9]{5}$/.test(addrForm.pincode.trim())) {
      setAddrErr('Enter a valid 6-digit Indian pincode.');
      return;
    }
    const digits = addrForm.phone.replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setAddrErr('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    await onSaveAddress(
      {
        label: addrForm.label,
        fullName: addrForm.fullName.trim().slice(0, 80),
        phone: digits,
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

  const handleClaimPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReturnPhotoBusy(true);
    setReturnErr(null);
    const res = await uploadClaimPhotoApi(file);
    setReturnPhotoBusy(false);
    if (!res.ok) {
      setReturnErr(res.error);
      return;
    }
    setReturnPhotoUrl(res.url);
  };

  const handleCancelOrder = async (order: Order) => {
    setCancelBusyId(order.id);
    const idToken = firebaseUser ? await firebaseUser.getIdToken().catch(() => null) : null;
    const res = await cancelOrderApi(order.id, 'Cancelled by customer before dispatch', {
      idToken,
      guestToken: order.guestTrackingToken,
    });
    setCancelBusyId(null);
    if (!res.ok) {
      onFlash(res.error);
      return;
    }
    onCancelOrder?.(order.id, 'Cancelled by customer before dispatch');
    onFlash(`Order ${order.id} cancelled.`);
  };

  const handleOrderLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupErr(null);
    setLookupRes(null);
    const idToken = firebaseUser ? await firebaseUser.getIdToken().catch(() => null) : null;
    const res = await lookupOrderApi(lookupCode.trim().toUpperCase(), { idToken });
    if (!res.ok) {
      setLookupErr(res.error);
      return;
    }
    const orderStatus = String(res.order.status || 'Processing');
    const orderStage = Number(res.order.stage ?? 0);
    setLookupRes({
      status: orderStatus,
      stageLabel: orderStatus === 'Cancelled' ? 'Cancelled' : STAGE_LABELS[orderStage] || 'Processing',
      total: Number(res.order.total ?? 0),
    });
  };

  return (
    <>
      <Drawer
        isOpen={open && Boolean(firebaseUser)}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        side="end"
        width={520}
        padding={0}
        label="Account and Profile"
      >
        {firebaseUser && (
          <div className="min-h-full bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] flex flex-col">
            {/* Header */}
            <div className="px-5 py-4 border-b border-[var(--pb-border)] flex items-center justify-between gap-3 sticky top-0 z-10 bg-[var(--pb-surface-solid)]">
              <div className="flex items-center gap-3 min-w-0">
                {safeAvatar ? (
                  <img
                    src={safeAvatar}
                    alt={displayName || 'User avatar'}
                    width={40}
                    height={40}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-xl object-cover border border-[var(--pb-border)] shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-accent)] text-[var(--color-on-accent)] font-extrabold flex items-center justify-center shrink-0">
                    {(displayName || firebaseUser.email || firebaseUser.phoneNumber || 'P').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="pb-font-display text-base font-extrabold truncate">
                    {userProfile?.name || firebaseUser.displayName || 'Plant Lover'}
                  </h2>
                  <p className="text-[11px] text-[var(--pb-ink-muted)] truncate flex items-center gap-1.5">
                    <span className="truncate">{firebaseUser.email || firebaseUser.phoneNumber}</span>
                    <Badge
                      variant={firebaseUser.emailVerified || firebaseUser.phoneNumber ? 'success' : 'warning'}
                      label={firebaseUser.emailVerified || firebaseUser.phoneNumber ? 'Verified' : 'Unverified'}
                    />
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                isIconOnly
                icon={<X className="w-4 h-4" />}
                label="Close account panel"
                onClick={onClose}
              />
            </div>

            {/* Unverified email banner */}
            {firebaseUser.email && !firebaseUser.emailVerified && (
              <div className="px-4 pt-3">
                <Banner
                  status="warning"
                  icon={<MailCheck className="w-4 h-4 shrink-0" />}
                  title="Verify your email to enable cloud sync & orders."
                  endContent={
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        isDisabled={authBusy}
                        label="Resend"
                        onClick={async () => {
                          const r = await resendVerificationEmail();
                          onFlash(r.ok ? 'Verification email sent!' : r.error || 'Could not resend.');
                        }}
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        isDisabled={authBusy}
                        icon={<RefreshCw className="w-3 h-3" />}
                        label="Refresh"
                        onClick={async () => {
                          const u = await refreshAuthUser();
                          onFlash(u?.emailVerified ? 'Email verified! Syncing now.' : 'Still unverified — check your inbox.');
                        }}
                      />
                    </div>
                  }
                />
              </div>
            )}

            {/* Quick tabs */}
            <div className="px-3 pt-2 flex items-center gap-2 border-b border-[var(--pb-border)] overflow-x-auto pb-no-scrollbar">
              <TabList
                value={tab}
                onChange={(val) => setTab(val as ProfileTab)}
                size="sm"
                overflow="auto"
              >
                <Tab value="profile" label="Profile" icon={<UserIcon className="w-3.5 h-3.5" />} />
                <Tab value="addresses" label={`Addresses (${addresses.length})`} icon={<MapPin className="w-3.5 h-3.5" />} />
                <Tab value="orders" label={`Orders (${orders.length})`} icon={<Package className="w-3.5 h-3.5" />} />
                <Tab value="notifications" label={unreadCount > 0 ? `Alerts (${unreadCount})` : 'Alerts'} icon={<Bell className="w-3.5 h-3.5" />} />
                <Tab value="security" label="Security" icon={<ShieldAlert className="w-3.5 h-3.5" />} />
              </TabList>
              {isAdmin && onOpenAdmin && (
                <div className="shrink-0 pb-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<ShieldAlert className="w-3.5 h-3.5" />}
                    label="Admin"
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                  />
                </div>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 p-5 space-y-5">
              {tab === 'profile' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenWishlist();
                      }}
                      className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 hover:border-[var(--color-accent)] cursor-pointer transition-colors"
                    >
                      <p className="pb-font-display text-xl font-extrabold">{wishlistCount}</p>
                      <p className="text-[11px] text-[var(--pb-ink-muted)]">Wishlist</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('orders')}
                      className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 hover:border-[var(--color-accent)] cursor-pointer transition-colors"
                    >
                      <p className="pb-font-display text-xl font-extrabold">{orders.length}</p>
                      <p className="text-[11px] text-[var(--pb-ink-muted)]">Orders</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onJumpToGarden();
                      }}
                      className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 hover:border-[var(--color-accent)] cursor-pointer transition-colors"
                    >
                      <p className="pb-font-display text-xl font-extrabold">{gardenCount}</p>
                      <p className="text-[11px] text-[var(--pb-ink-muted)]">My Garden</p>
                    </button>
                  </div>

                  <form onSubmit={handleProfileSubmit} className="space-y-3.5">
                    <TextInput
                      label="Display name"
                      isRequired
                      value={displayName}
                      onChange={(val) => setDisplayName(val.slice(0, 80))}
                    />
                    <TextInput
                      label="City / Region"
                      isRequired
                      value={city}
                      onChange={(val) => setCity(val.slice(0, 120))}
                    />
                    <TextInput
                      label="Photo URL"
                      type="url"
                      isOptional
                      description="Must start with https:// (or leave blank)"
                      value={photoUrl}
                      onChange={(val) => setPhotoUrl(val.slice(0, 500))}
                      placeholder="https://example.com/avatar.jpg"
                    />

                    {profileErr && (
                      <div role="alert">
                        <Banner status="error" title={profileErr} />
                      </div>
                    )}
                    {profileMsg && (
                      <div role="status">
                        <Banner status="success" title={profileMsg} />
                      </div>
                    )}

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      width="100%"
                      isLoading={authBusy}
                      label="Save Profile Changes"
                    />
                  </form>
                </div>
              )}

              {tab === 'addresses' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-[var(--pb-ink-muted)]">
                      Saved delivery addresses auto-fill during checkout.
                    </p>
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<Plus className="w-3.5 h-3.5" />}
                      label="Add"
                      onClick={() => {
                        setEditingAddrId(null);
                        setAddrForm({ ...EMPTY_ADDR, fullName: userProfile?.name || '' });
                        setAddrErr(null);
                        setShowAddrForm((v) => !v);
                      }}
                    />
                  </div>

                  {showAddrForm && (
                    <form onSubmit={handleAddressSubmit} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        {(['Home', 'Work', 'Other'] as const).map((lbl) => (
                          <Button
                            key={lbl}
                            variant={addrForm.label === lbl ? 'primary' : 'secondary'}
                            size="sm"
                            label={lbl}
                            onClick={() => setAddrForm({ ...addrForm, label: lbl })}
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <TextInput
                          label="Full name"
                          isLabelHidden
                          isRequired
                          placeholder="Full name"
                          value={addrForm.fullName}
                          onChange={(val) => setAddrForm({ ...addrForm, fullName: val.slice(0, 80) })}
                        />
                        <TextInput
                          label="10-digit mobile number"
                          isLabelHidden
                          type="tel"
                          inputMode="numeric"
                          isRequired
                          placeholder="10-digit mobile (6-9...)"
                          value={addrForm.phone}
                          onChange={(val) => setAddrForm({ ...addrForm, phone: val.replace(/\D/g, '').slice(0, 10) })}
                        />
                        <TextInput
                          label="6-digit pincode"
                          isLabelHidden
                          inputMode="numeric"
                          isRequired
                          placeholder="6-digit pincode"
                          value={addrForm.pincode}
                          onChange={(val) => setAddrForm({ ...addrForm, pincode: val.replace(/\D/g, '').slice(0, 6) })}
                        />
                        <TextInput
                          label="City / District"
                          isLabelHidden
                          isRequired
                          placeholder="City / District"
                          value={addrForm.city}
                          onChange={(val) => setAddrForm({ ...addrForm, city: val.slice(0, 100) })}
                        />
                      </div>
                      <TextInput
                        label="Street address"
                        isLabelHidden
                        isRequired
                        placeholder="Street address, landmark, house no."
                        value={addrForm.street}
                        onChange={(val) => setAddrForm({ ...addrForm, street: val.slice(0, 200) })}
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
                        <div role="alert">
                          <Banner status="error" title={addrErr} />
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          label={editingAddrId ? 'Update Address' : 'Save Address'}
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          label="Cancel"
                          onClick={() => {
                            setShowAddrForm(false);
                            setEditingAddrId(null);
                          }}
                        />
                      </div>
                    </form>
                  )}

                  {addresses.length === 0 ? (
                    <EmptyState
                      isCompact
                      title="No saved addresses yet"
                      description="Add one to speed up checkout!"
                    />
                  ) : (
                    <div className="space-y-2.5">
                      {addresses.map((a) => (
                        <div key={a.id} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Badge variant="neutral" label={a.label} />
                              {a.isDefault && (
                                <Badge variant="green" icon={<Star className="w-3 h-3 fill-current" />} label="Default" />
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
                              <Button
                                variant="ghost"
                                size="sm"
                                isIconOnly
                                icon={<Trash2 className="w-3.5 h-3.5 text-[var(--color-text-error)]" />}
                                label={`Delete ${a.label} address`}
                                onClick={() => void onDeleteAddress(a.id)}
                              />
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
                <div className="space-y-4">
                  {/* Quick Order Status Lookup */}
                  <form onSubmit={handleOrderLookup} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 flex gap-2 items-end">
                    <div className="flex-1">
                      <TextInput
                        label="Look up live status by Order ID"
                        value={lookupCode}
                        onChange={(val) => setLookupCode(val.toUpperCase())}
                        placeholder="e.g. PB-2026..."
                      />
                    </div>
                    <Button type="submit" variant="secondary" size="md" label="Check" />
                  </form>
                  {lookupErr && <p className="text-xs text-[var(--color-text-error)]">{lookupErr}</p>}
                  {lookupRes && (
                    <Banner
                      status="info"
                      title={`Status: ${lookupRes.stageLabel}`}
                      description={`Order total: ${formatINR(lookupRes.total)}`}
                    />
                  )}

                  {orders.length === 0 ? (
                    <EmptyState
                      isCompact
                      title="No orders yet"
                      description="Your botanical deliveries will appear here!"
                    />
                  ) : (
                    orders.map((o) => {
                      const existingReturn = returns.find((r) => r.orderCode === o.id);
                      const isCancelled = o.status === 'Cancelled' || o.stage === 99;
                      const canCancel = !isCancelled && o.stage <= 1;
                      return (
                        <div key={o.id} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="pb-font-pixel text-[10px] text-[var(--color-text-success)]">{o.id}</span>
                            <span className="text-xs font-extrabold tabular-nums">{formatINR(o.total)}</span>
                          </div>
                          <p className="text-xs text-[var(--pb-ink-muted)] line-clamp-2">
                            {o.itemsSummary || `${o.itemsCount ?? o.items.length} item(s)`}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                            <span className="font-bold">
                              {isCancelled ? 'Cancelled' : STAGE_LABELS[o.stage] || 'Processing'} · {o.paymentMethod}
                            </span>
                            <div className="flex flex-wrap items-center gap-3">
                              {onViewInvoice && (
                                <button type="button" onClick={() => onViewInvoice(o)} className="underline font-bold cursor-pointer">
                                  Invoice
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onOpenCartTracker();
                                }}
                                className="underline font-bold cursor-pointer"
                              >
                                Track
                              </button>
                              {canCancel && onCancelOrder && (
                                <button
                                  type="button"
                                  disabled={cancelBusyId === o.id}
                                  onClick={() => void handleCancelOrder(o)}
                                  className="underline font-bold text-[var(--color-text-error)] cursor-pointer disabled:opacity-50"
                                >
                                  {cancelBusyId === o.id ? 'Cancelling…' : 'Cancel'}
                                </button>
                              )}
                              {onRequestReturn && !existingReturn && !isCancelled && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReturnOrderCode(returnOrderCode === o.id ? null : o.id);
                                    setReturnDetails('');
                                    setReturnPhotoUrl('');
                                    setReturnErr(null);
                                  }}
                                  className="underline font-bold text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)] cursor-pointer"
                                >
                                  Claim / Return
                                </button>
                              )}
                            </div>
                          </div>

                          {existingReturn && (
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <Badge variant="info" label={`${existingReturn.resolutionType || 'Claim'}: ${existingReturn.status}`} />
                              <span className="text-[var(--pb-ink-muted)]">({existingReturn.reason})</span>
                            </div>
                          )}

                          {onRequestReturn && returnOrderCode === o.id && (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                setReturnErr(null);
                                const idToken = firebaseUser ? await firebaseUser.getIdToken().catch(() => null) : null;
                                const serverRes = await submitReturnClaimApi(
                                  {
                                    orderCode: o.id,
                                    reason: returnReason,
                                    resolutionType: returnResolution,
                                    details: returnDetails.trim(),
                                    photoUrl: returnPhotoUrl || undefined,
                                    guestToken: o.guestTrackingToken,
                                  },
                                  idToken,
                                );
                                if (!serverRes.ok) {
                                  setReturnErr(serverRes.error);
                                  return;
                                }
                                await onRequestReturn(
                                  o.id,
                                  returnReason,
                                  returnDetails.trim(),
                                  returnPhotoUrl || undefined,
                                  returnResolution,
                                );
                                setReturnOrderCode(null);
                                setReturnDetails('');
                                setReturnPhotoUrl('');
                              }}
                              className="pt-2 border-t border-[var(--pb-border)] space-y-2.5 text-xs"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <select
                                  value={returnReason}
                                  onChange={(e) => setReturnReason(e.target.value as ReturnRequest['reason'])}
                                  aria-label="Issue reason"
                                  className="w-full min-h-[38px] rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs"
                                >
                                  <option value="Damaged Plant">Damaged Plant in Transit</option>
                                  <option value="Wrong Item">Wrong Plant / Pot</option>
                                  <option value="Delayed Delivery">Delayed Delivery</option>
                                  <option value="Changed Mind">Changed Mind</option>
                                  <option value="Other">Other</option>
                                </select>
                                <select
                                  value={returnResolution}
                                  onChange={(e) => setReturnResolution(e.target.value as 'Replacement' | 'Refund')}
                                  aria-label="Preferred resolution"
                                  className="w-full min-h-[38px] rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2.5 py-1.5 text-xs"
                                >
                                  <option value="Replacement">Free Replacement Plant</option>
                                  <option value="Refund">Refund to Payment Method</option>
                                </select>
                              </div>

                              <textarea
                                rows={2}
                                maxLength={500}
                                value={returnDetails}
                                onChange={(e) => setReturnDetails(e.target.value)}
                                placeholder="Describe leaf/stem damage or delivery issue"
                                className="w-full rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-2.5 py-2 text-xs"
                              />

                              <div className="flex flex-wrap items-center gap-2">
                                <label className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-[var(--radius-element)] border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] font-semibold cursor-pointer">
                                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{returnPhotoBusy ? 'Uploading…' : 'Upload Plant Photo (JPG/PNG ≤3MB)'}</span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleClaimPhotoChange}
                                    className="sr-only"
                                  />
                                </label>
                                {returnPhotoUrl && (
                                  <img
                                    src={returnPhotoUrl}
                                    alt="Claim plant evidence preview"
                                    width={48}
                                    height={48}
                                    className="w-10 h-10 rounded-lg object-cover border border-[var(--pb-border)]"
                                  />
                                )}
                              </div>

                              {returnErr && <p className="text-[var(--color-text-error)] font-semibold">{returnErr}</p>}

                              <div className="flex items-center gap-2">
                                <Button type="submit" variant="primary" size="sm" isLoading={returnPhotoBusy} label="Submit Claim" />
                                <Button variant="secondary" size="sm" label="Cancel" onClick={() => setReturnOrderCode(null)} />
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })
                  )}
                  <p className="text-[11px] text-[var(--pb-ink-muted)] leading-relaxed">
                    Damaged-in-transit live plants qualify for replacement or refund when reported with a photo within 48 hours of delivery.
                  </p>
                </div>
              )}

              {tab === 'notifications' && (
                <div className="space-y-3">
                  <p className="text-[11px] text-[var(--pb-ink-muted)] leading-relaxed">
                    Under India&apos;s DPDP Act 2023, optional Email/SMS/WhatsApp delivery alerts are opt-in only at checkout. You can revoke messaging consent anytime via our Grievance &amp; Privacy Desk.
                  </p>
                  {notifications.length > 0 && (
                    <div className="flex justify-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        label="Clear all"
                        onClick={() => void onClearNotifications()}
                      />
                    </div>
                  )}
                  {notifications.length === 0 ? (
                    <EmptyState
                      isCompact
                      title="All caught up!"
                      description="Order updates and account alerts will show here."
                    />
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`rounded-2xl border p-3.5 space-y-1 ${
                          n.read
                            ? 'border-[var(--pb-border)] bg-[var(--pb-bg)] opacity-75'
                            : 'border-[var(--color-border-green)] bg-[var(--color-background-green)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-extrabold">{n.title}</p>
                          {!n.read && (
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={<Check className="w-3 h-3" />}
                              label="Read"
                              onClick={() => void onMarkNotificationRead(n.id)}
                            />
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
                      <div className="relative">
                        <label htmlFor="prof-cur-pass" className="sr-only">
                          Current password
                        </label>
                        <input
                          id="prof-cur-pass"
                          type={showCurPass ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={curPass}
                          onChange={(e) => setCurPass(e.target.value)}
                          placeholder="Current password"
                          className="w-full min-h-[40px] rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-3.5 pr-11 py-2 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurPass((v) => !v)}
                          aria-label={showCurPass ? 'Hide current password' : 'Show current password'}
                          aria-pressed={showCurPass}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)] cursor-pointer"
                        >
                          {showCurPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      <div className="relative">
                        <label htmlFor="prof-new-pass" className="sr-only">
                          New password
                        </label>
                        <input
                          id="prof-new-pass"
                          type={showNewPass ? 'text' : 'password'}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={newPass}
                          onChange={(e) => setNewPass(e.target.value)}
                          placeholder="New password (min. 8 characters)"
                          className="w-full min-h-[40px] rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-3.5 pr-11 py-2 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPass((v) => !v)}
                          aria-label={showNewPass ? 'Hide new password' : 'Show new password'}
                          aria-pressed={showNewPass}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)] cursor-pointer"
                        >
                          {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {secErr && (
                        <div role="alert">
                          <Banner status="error" title={secErr} />
                        </div>
                      )}
                      {secMsg && (
                        <div role="status">
                          <Banner status="success" title={secMsg} />
                        </div>
                      )}
                      <Button
                        type="submit"
                        variant="secondary"
                        size="lg"
                        width="100%"
                        isLoading={authBusy}
                        label="Update Password"
                      />
                    </form>
                  ) : (
                    <Banner
                      status="info"
                      title="Signed in with Google / Mobile OTP"
                      description="Credential management is handled securely inside your sign-in provider."
                    />
                  )}

                  <Button
                    variant="secondary"
                    size="lg"
                    width="100%"
                    isDisabled={authBusy}
                    icon={<LogOut className="w-4 h-4" />}
                    label="Sign Out"
                    onClick={() => setConfirmSignOut(true)}
                  />

                  <form onSubmit={handleDeleteAccount} className="rounded-2xl border border-[var(--color-border-error)] bg-[var(--color-error-muted)] p-4 space-y-3">
                    <h3 className="text-sm font-extrabold text-[var(--color-text-error)]">Danger Zone · Delete Account</h3>
                    <p className="text-xs text-[var(--pb-ink-muted)] leading-relaxed">
                      Permanently deletes your Planet Bloom profile, saved addresses, cart, wishlist, garden tracker, notifications, and login account. Type <strong>DELETE</strong> to confirm.
                    </p>
                    {isEmailPasswordUser && (
                      <div className="relative">
                        <label htmlFor="prof-del-pass" className="sr-only">
                          Current password to confirm deletion
                        </label>
                        <input
                          id="prof-del-pass"
                          type={showDelPass ? 'text' : 'password'}
                          required
                          value={delPass}
                          onChange={(e) => setDelPass(e.target.value)}
                          placeholder="Current password to confirm"
                          className="w-full min-h-[38px] rounded-[var(--radius-element)] border border-[var(--color-border-error)] bg-[var(--pb-surface-solid)] px-3 py-2 pr-10 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowDelPass((v) => !v)}
                          aria-label={showDelPass ? 'Hide password' : 'Show password'}
                          aria-pressed={showDelPass}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)] cursor-pointer"
                        >
                          {showDelPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    )}
                    <TextInput
                      label="Type DELETE to confirm"
                      isLabelHidden
                      isRequired
                      value={delConfirm}
                      onChange={(val) => setDelConfirm(val)}
                      placeholder="Type DELETE to confirm"
                    />
                    {delErr && (
                      <div role="alert">
                        <Banner status="error" title={delErr} />
                      </div>
                    )}
                    <Button
                      type="submit"
                      variant="destructive"
                      size="lg"
                      width="100%"
                      isLoading={authBusy}
                      label="Permanently Delete My Account"
                    />
                  </form>
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmModal
        open={confirmSignOut}
        title="Sign out of Planet Bloom?"
        description="Your cloud-synced cart, orders, and garden stay safely saved in your account when you sign back in."
        confirmLabel="Sign Out"
        cancelLabel="Stay Signed In"
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={async () => {
          setConfirmSignOut(false);
          await signOutUser();
          onSignedOut();
          onClose();
        }}
      />
    </>
  );
};
