import React, { useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Spinner } from '@astryxdesign/core/Spinner';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  Check,
  Droplets,
  Heart,
  MapPin,
  PawPrint,
  ShoppingBag,
  Sparkles,
  Sprout,
  Star,
  Sun,
  Thermometer,
  Trash2,
  Truck,
} from 'lucide-react';
import { POT_OPTIONS, PLANTS } from '../data/plants';
import { Plant, PlantReview, PotStyle } from '../types';
import { formatINR } from '../utils/storage';
import { checkPincodeApi, reportClientError } from '../utils/api';
import {
  createPlantReviewCloud,
  deletePlantReviewCloud,
  generateShortCode,
  loadPlantReviews,
} from '../utils/cloudSync';
import { PlantMedia } from './BotanicalArt';

interface ProductModalProps {
  plant: Plant;
  isNight: boolean;
  wishlisted: boolean;
  currentUid?: string | null;
  userName?: string;
  userCity?: string;
  isCloudSignedIn?: boolean;
  isEmailVerified?: boolean;
  isAdmin?: boolean;
  onOpenAuth?: (tab?: 'login' | 'signup' | 'reset') => void;
  onFlash?: (msg: string) => void;
  onClose: () => void;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (plant: Plant, e: React.MouseEvent<HTMLElement>, potStyle: PotStyle, extra: number) => void;
  onBuyNow: (plant: Plant, potStyle: PotStyle, extra: number) => void;
  onAddToGarden: (plant: Plant) => void;
  onInspectPlant: (plant: Plant) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  plant,
  isNight,
  wishlisted,
  currentUid = null,
  userName = '',
  userCity = '',
  isCloudSignedIn = false,
  isEmailVerified = false,
  isAdmin = false,
  onOpenAuth,
  onFlash,
  onClose,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  onAddToGarden,
  onInspectPlant,
}) => {
  const [selectedPot, setSelectedPot] = useState(POT_OPTIONS[0]);
  const [preferPhoto, setPreferPhoto] = useState(Boolean(plant.imageUrl));
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number } | null>(null);
  const [pincode, setPincode] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const [pinStatus, setPinStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [remoteReviews, setRemoteReviews] = useState<PlantReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [revName, setRevName] = useState(userName);
  const [revText, setRevText] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [addedGarden, setAddedGarden] = useState(false);

  const localReviews = [...remoteReviews, ...plant.reviews];

  useEffect(() => {
    setSelectedPot(POT_OPTIONS[0]);
    setPreferPhoto(Boolean(plant.imageUrl));
    setAddedGarden(false);
    setReviewError(null);
    if (userName) setRevName(userName);
    let active = true;
    setReviewsLoading(true);
    loadPlantReviews(plant.id)
      .then((rows) => {
        if (active) setRemoteReviews(rows);
      })
      .catch((err) => {
        reportClientError('reviews_load', err instanceof Error ? err.message : 'Failed to load reviews');
        if (active) setRemoteReviews([]);
      })
      .finally(() => {
        if (active) setReviewsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [plant.id, plant.imageUrl, userName]);

  const totalPrice = plant.price + selectedPot.extra;
  const related = PLANTS.filter(
    (p) => p.id !== plant.id && (p.category === plant.category || p.regionId === plant.regionId),
  ).slice(0, 4);

  const handleCheckPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pincode.trim();
    if (!/^[1-9]\d{5}$/.test(cleaned)) {
      setPinStatus({ ok: false, msg: 'Enter a valid 6-digit Indian pincode (e.g. 721101).' });
      return;
    }
    setPinBusy(true);
    setPinStatus(null);
    const res = await checkPincodeApi(cleaned);
    setPinBusy(false);
    if (!res.ok) {
      setPinStatus({ ok: false, msg: res.error });
      return;
    }
    setPinStatus({
      ok: res.data.serviceable,
      msg: `${res.data.message} (${res.data.zone})`,
    });
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    const trimmedComment = revText.trim();
    if (!trimmedComment) {
      setReviewError('Please write a short comment before posting.');
      return;
    }
    if (!isCloudSignedIn || !currentUid) {
      setReviewError('Please sign in to post a verified review.');
      return;
    }
    if (!isEmailVerified) {
      setReviewError('Please verify your email address before posting a review.');
      return;
    }
    const id = generateShortCode('REV', 10);
    const author = (revName.trim() || userName || 'Plant Parent').slice(0, 60);
    const city = (userCity.trim() || 'India').slice(0, 60);
    const comment = trimmedComment.slice(0, 500);

    setReviewSubmitting(true);
    try {
      await createPlantReviewCloud(currentUid, plant.id, {
        id,
        author,
        city,
        rating: revRating,
        comment,
      });
      setRemoteReviews((prev) => [
        {
          id,
          authorId: currentUid,
          author,
          city,
          rating: revRating,
          date: 'Just now',
          comment,
          isRemote: true,
        },
        ...prev,
      ]);
      setRevText('');
      setRevRating(5);
      onFlash?.('Review posted!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save review right now.';
      reportClientError('review_create', msg);
      setReviewError('Could not save your review right now. Please try again.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    try {
      await deletePlantReviewCloud(plant.id, reviewId);
      setRemoteReviews((prev) => prev.filter((r) => r.id !== reviewId));
      onFlash?.('Review removed.');
    } catch (err) {
      reportClientError('review_delete', err instanceof Error ? err.message : 'Delete failed');
      onFlash?.('Could not delete review.');
    }
  };

  const handleZoomMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setZoomOrigin({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  };

  return (
    <Dialog
      isOpen
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      width="min(1060px, calc(100vw - 24px))"
      maxHeight="90dvh"
      padding={0}
      aria-label={plant.name}
    >
      <DialogHeader
        title={plant.name}
        subtitle={`${plant.category} · Native to ${plant.origin} · ${plant.difficulty}`}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        hasDivider
      />

      <div className="p-4 sm:p-8 text-[var(--pb-ink)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Gallery with hover zoom */}
          <div className="lg:col-span-6 space-y-3">
            <div
              onMouseMove={handleZoomMove}
              onMouseLeave={() => setZoomOrigin(null)}
              className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[var(--pb-border)] cursor-zoom-in"
            >
              <div
                className="w-full h-full transition-transform duration-150"
                style={
                  zoomOrigin
                    ? { transform: 'scale(1.85)', transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%` }
                    : undefined
                }
              >
                <PlantMedia plant={plant} isNight={isNight} preferPhoto={preferPhoto} />
              </div>
              <span className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-black/65 text-cream text-[11px] font-medium">
                Hover to zoom
              </span>
            </div>

            {plant.imageUrl && (
              <div className="flex items-center gap-2">
                <Button
                  variant={preferPhoto ? 'primary' : 'secondary'}
                  size="sm"
                  label="Studio Photo"
                  onClick={() => setPreferPhoto(true)}
                />
                <Button
                  variant={!preferPhoto ? 'primary' : 'secondary'}
                  size="sm"
                  label="Botanical Card"
                  onClick={() => setPreferPhoto(false)}
                />
              </div>
            )}

            {/* Fun fact strip */}
            <div className="rounded-xl bg-[var(--pb-surface-muted)]/60 p-3.5 text-xs leading-relaxed text-[var(--pb-ink)] flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-sunset shrink-0 mt-0.5" />
              <span>
                <strong>Fun fact:</strong> {plant.funFact}
              </span>
            </div>
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-1.5">
              <p className="text-sm italic text-[var(--pb-ink-muted)]">{plant.scientificName}</p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-semibold">
                <span className="flex items-center gap-1 tabular-nums">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  {plant.rating.toFixed(1)}
                </span>
                <span className="text-[var(--pb-ink-muted)]">· {plant.reviewsCount + localReviews.length - plant.reviews.length} ratings</span>
                <Badge
                  variant={plant.stock <= 8 ? 'warning' : 'success'}
                  label={plant.stock <= 8 ? `Only ${plant.stock} left` : 'In stock'}
                />
              </div>
            </div>

            <div className="flex items-baseline gap-3 tabular-nums">
              <span className="pb-font-display text-3xl font-extrabold">{formatINR(totalPrice)}</span>
              <span className="text-sm line-through text-[var(--pb-ink-muted)]">
                {formatINR(plant.originalPrice + selectedPot.extra)}
              </span>
              <span className="text-xs font-bold text-sunset-deep dark:text-sunset">
                Save {plant.discountPct}%
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[var(--pb-ink-muted)]">{plant.description}</p>

            {/* Pot selector */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--pb-ink)]">
                Planter finish: <span className="font-normal text-[var(--pb-ink-muted)]">{selectedPot.style} ({selectedPot.note})</span>
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {POT_OPTIONS.map((pot) => {
                  const active = pot.style === selectedPot.style;
                  return (
                    <button
                      key={pot.style}
                      type="button"
                      onClick={() => setSelectedPot(pot)}
                      className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                        active
                          ? 'border-[var(--color-accent)] bg-[var(--pb-surface-muted)]'
                          : 'border-[var(--pb-border)] hover:border-[var(--color-border-emphasized)]'
                      }`}
                    >
                      <span
                        className="block w-5 h-5 rounded-full border border-black/15 mb-1.5"
                        style={{ backgroundColor: pot.swatch }}
                      />
                      <span className="block text-[11px] font-bold leading-tight">{pot.style}</span>
                      <span className="block text-[10px] text-[var(--pb-ink-muted)] tabular-nums">
                        {pot.extra === 0 ? 'Included' : `+${formatINR(pot.extra)}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action buttons — Primary Add to Cart + Secondary Buy Now + Wishlist */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex-1 min-w-[140px]">
                <Button
                  variant="primary"
                  size="lg"
                  width="100%"
                  icon={<ShoppingBag className="w-4 h-4" />}
                  label="Add to Cart"
                  onClick={(e) => onAddToCart(plant, e, selectedPot.style, selectedPot.extra)}
                />
              </div>
              <div className="flex-1 min-w-[130px]">
                <Button
                  variant="secondary"
                  size="lg"
                  width="100%"
                  label="Buy Now"
                  onClick={() => onBuyNow(plant, selectedPot.style, selectedPot.extra)}
                />
              </div>
              <Button
                variant="secondary"
                size="lg"
                isIconOnly
                icon={<Heart className={`w-5 h-5 ${wishlisted ? 'fill-sunset text-sunset' : ''}`} />}
                label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                onClick={() => onToggleWishlist(plant.id)}
              />
            </div>

            <Button
              variant="secondary"
              size="md"
              width="100%"
              icon={addedGarden ? <Check className="w-4 h-4 text-[var(--color-text-success)]" /> : <Sprout className="w-4 h-4" />}
              label={addedGarden ? 'Added to My Garden Tracker!' : 'Add to My Garden Tracker'}
              onClick={() => {
                onAddToGarden(plant);
                setAddedGarden(true);
              }}
            />

            {/* Care Spec Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[var(--pb-border)] text-xs">
              <div className="space-y-0.5">
                <span className="flex items-center gap-1 text-[var(--pb-ink-muted)]">
                  <Sun className="w-3.5 h-3.5" /> Light
                </span>
                <p className="font-bold">{plant.sunlight}</p>
              </div>
              <div className="space-y-0.5">
                <span className="flex items-center gap-1 text-[var(--pb-ink-muted)]">
                  <Droplets className="w-3.5 h-3.5" /> Water
                </span>
                <p className="font-bold">Every {plant.waterEveryDays}d</p>
              </div>
              <div className="space-y-0.5">
                <span className="flex items-center gap-1 text-[var(--pb-ink-muted)]">
                  <Thermometer className="w-3.5 h-3.5" /> Temp
                </span>
                <p className="font-bold">{plant.tempRange}</p>
              </div>
              <div className="space-y-0.5">
                <span className="flex items-center gap-1 text-[var(--pb-ink-muted)]">
                  <PawPrint className="w-3.5 h-3.5" /> Pets
                </span>
                <p className="font-bold">{plant.petSafe ? 'Pet Safe' : 'Keep High'}</p>
              </div>
            </div>

            {/* Pincode Delivery Check */}
            <form onSubmit={handleCheckPin} className="rounded-xl bg-[var(--pb-surface-muted)]/55 p-3.5 space-y-2">
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <TextInput
                    label="Check delivery date by pincode"
                    startIcon={<Truck className="w-3.5 h-3.5" />}
                    inputMode="numeric"
                    value={pincode}
                    onChange={(val) => setPincode(val.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit pincode (e.g. 560001)"
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  size="md"
                  isLoading={pinBusy}
                  label="Check"
                />
              </div>
              {pinStatus && (
                <p className={`text-[11px] font-medium flex items-center gap-1.5 ${pinStatus.ok ? 'text-[var(--color-text-success)]' : 'text-[var(--color-text-error)]'}`}>
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  {pinStatus.msg}
                </p>
              )}
            </form>
          </div>
        </div>

        {/* Reviews Section */}
        <div className="mt-10 pt-6 border-t border-[var(--pb-border)] grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="pb-font-display text-xl font-bold">Community Reviews ({localReviews.length})</h3>
              {reviewsLoading && <Spinner size="sm" label="Loading cloud reviews…" />}
            </div>
            {localReviews.map((rev) => {
              const canDelete = Boolean(
                rev.isRemote && (isAdmin || (currentUid && rev.authorId === currentUid)),
              );
              return (
                <div key={rev.id} className="rounded-xl bg-[var(--pb-bg)] border border-[var(--pb-border)] p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold inline-flex items-center gap-1.5 flex-wrap">
                      {rev.author} <span className="font-normal text-[var(--pb-ink-muted)]">· {rev.city}</span>
                      {rev.isRemote && <Badge variant="green" label="Verified" />}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[var(--pb-ink-muted)]">{rev.date}</span>
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="sm"
                          isIconOnly
                          icon={<Trash2 className="w-3.5 h-3.5" />}
                          label={`Delete review by ${rev.author}`}
                          onClick={() => void handleDeleteReview(rev.id)}
                        />
                      )}
                    </div>
                  </div>
                  <div className="flex gap-0.5">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-sm text-[var(--pb-ink-muted)]">{rev.comment}</p>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleReviewSubmit} className="lg:col-span-5 space-y-3">
            <h4 className="pb-font-display text-lg font-bold">Leave a verified review</h4>
            {!isCloudSignedIn ? (
              <Banner
                status="info"
                title="Sign in to review"
                description="Sign in with a verified email to publish a review saved across devices."
                endContent={
                  onOpenAuth ? (
                    <Button
                      variant="primary"
                      size="sm"
                      label="Sign in"
                      onClick={() => onOpenAuth('login')}
                    />
                  ) : undefined
                }
              />
            ) : !isEmailVerified ? (
              <Banner
                status="warning"
                title="Verify your email address"
                description="Please verify your email address in your Account menu before posting a review."
              />
            ) : (
              <>
                <TextInput
                  label="Display name"
                  isLabelHidden
                  value={revName}
                  onChange={(val) => setRevName(val.slice(0, 60))}
                  placeholder="Your display name"
                />
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRevRating(n)}
                      aria-label={`Rate ${n} stars`}
                      className="p-1.5 cursor-pointer"
                    >
                      <Star className={`w-5 h-5 ${n <= revRating ? 'fill-amber-400 text-amber-400' : 'text-[var(--pb-ink-muted)]'}`} />
                    </button>
                  ))}
                </div>
                <TextArea
                  label="Your review"
                  isLabelHidden
                  rows={3}
                  maxLength={500}
                  value={revText}
                  onChange={(val) => setRevText(val)}
                  placeholder="How is your plant doing?"
                  status={reviewError ? { type: 'error', message: reviewError } : undefined}
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={reviewSubmitting}
                  label={reviewSubmitting ? 'Posting…' : 'Post Review'}
                />
              </>
            )}
          </form>
        </div>

        {/* Related Plants */}
        {related.length > 0 && (
          <div className="mt-10 pt-6 border-t border-[var(--pb-border)]">
            <h3 className="pb-font-display text-xl font-bold mb-4">Pairs well with</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {related.map((rp) => (
                <button
                  key={rp.id}
                  type="button"
                  onClick={() => onInspectPlant(rp)}
                  className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] overflow-hidden text-left hover:border-[var(--color-accent)] cursor-pointer transition-colors"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <PlantMedia plant={rp} isNight={isNight} preferPhoto={Boolean(rp.imageUrl)} />
                  </div>
                  <div className="p-2.5">
                    <p className="text-xs font-bold truncate">{rp.name}</p>
                    <p className="text-[11px] text-[var(--pb-ink-muted)] tabular-nums">{formatINR(rp.price)}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
};
