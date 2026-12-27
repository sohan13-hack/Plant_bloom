import React, { useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Spinner } from '@astryxdesign/core/Spinner';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  Camera,
  Check,
  Droplets,
  Heart,
  HelpCircle,
  MapPin,
  PackageCheck,
  PawPrint,
  ShoppingBag,
  Sparkles,
  Sprout,
  Star,
  Sun,
  Thermometer,
  Trash2,
  Truck,
  ZoomIn,
} from 'lucide-react';
import { POT_OPTIONS, PLANTS } from '../data/plants';
import { Plant, PlantQuestion, PlantReview, PlantSize, PotStyle } from '../types';
import { formatINR } from '../utils/storage';
import {
  askProductQuestionApi,
  checkPincodeApi,
  fetchProductQuestionsApi,
  reportClientError,
  uploadClaimPhotoApi,
} from '../utils/api';
import {
  createPlantReviewCloud,
  deletePlantReviewCloud,
  generateShortCode,
  loadPlantReviews,
} from '../utils/cloudSync';
import { PlantMedia } from './BotanicalArt';

const SIZE_OPTIONS: { size: PlantSize; label: string; height: string; mult: number }[] = [
  { size: 'Small', label: 'Small · Desk', height: '15–22 cm', mult: 0.85 },
  { size: 'Medium', label: 'Medium · Nursery Pick', height: '28–38 cm', mult: 1.0 },
  { size: 'Large', label: 'Large · Mature', height: '48–65 cm', mult: 1.35 },
];

interface ProductModalProps {
  plant: Plant;
  allPlants?: Plant[];
  isNight: boolean;
  wishlisted: boolean;
  currentUid?: string | null;
  userName?: string;
  userCity?: string;
  isCloudSignedIn?: boolean;
  isEmailVerified?: boolean;
  isAdmin?: boolean;
  onOpenAuth?: (tab?: 'login' | 'signup' | 'phone' | 'reset') => void;
  onFlash?: (msg: string) => void;
  onClose: () => void;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (
    plant: Plant,
    e: React.MouseEvent<HTMLElement>,
    potStyle: PotStyle,
    extra: number,
    plantSize?: PlantSize,
    overrideUnitPrice?: number,
  ) => void;
  onBuyNow: (
    plant: Plant,
    potStyle: PotStyle,
    extra: number,
    plantSize?: PlantSize,
    overrideUnitPrice?: number,
  ) => void;
  onAddToGarden: (plant: Plant) => void;
  onInspectPlant: (plant: Plant) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  plant,
  allPlants,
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
  const [selectedSize, setSelectedSize] = useState<PlantSize>('Medium');
  const [preferPhoto, setPreferPhoto] = useState(Boolean(plant.imageUrl));
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number } | null>(null);
  const [tapZoomed, setTapZoomed] = useState(false);

  const [pincode, setPincode] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const [pinStatus, setPinStatus] = useState<{
    ok: boolean;
    msg: string;
    seasonalNote?: string;
    codAvailable?: boolean;
  } | null>(null);

  const [remoteReviews, setRemoteReviews] = useState<PlantReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [revName, setRevName] = useState(userName);
  const [revText, setRevText] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revPhotoUrl, setRevPhotoUrl] = useState('');
  const [photoUploading, setPhotoUploading] = useState(false);

  const [questions, setQuestions] = useState<PlantQuestion[]>([]);
  const [qLoading, setQLoading] = useState(false);
  const [qName, setQName] = useState(userName);
  const [qText, setQText] = useState('');
  const [qBusy, setQBusy] = useState(false);
  const [qFeedback, setQFeedback] = useState<string | null>(null);

  const [addedGarden, setAddedGarden] = useState(false);

  const localReviews = [...remoteReviews, ...plant.reviews];
  const catalogSource = allPlants && allPlants.length > 0 ? allPlants : PLANTS;

  useEffect(() => {
    setSelectedPot(POT_OPTIONS[0]);
    setSelectedSize('Medium');
    setPreferPhoto(Boolean(plant.imageUrl));
    setAddedGarden(false);
    setTapZoomed(false);
    setZoomOrigin(null);
    setReviewError(null);
    setRevPhotoUrl('');
    setQFeedback(null);
    if (userName) {
      setRevName(userName);
      setQName(userName);
    }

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

    setQLoading(true);
    fetchProductQuestionsApi(plant.id)
      .then((rows) => {
        if (active) setQuestions(rows);
      })
      .finally(() => {
        if (active) setQLoading(false);
      });

    return () => {
      active = false;
    };
  }, [plant.id, plant.imageUrl, userName]);

  const sizeMultiplier = SIZE_OPTIONS.find((s) => s.size === selectedSize)?.mult ?? 1.0;
  const sizedPlantPrice = Math.max(1, Math.round(plant.price * sizeMultiplier));
  const sizedOrigPrice = Math.max(sizedPlantPrice, Math.round(plant.originalPrice * sizeMultiplier));
  const totalPrice = sizedPlantPrice + selectedPot.extra;
  const outOfStock = plant.stock <= 0;

  const related = catalogSource
    .filter((p) => p.id !== plant.id && (p.category === plant.category || p.regionId === plant.regionId))
    .slice(0, 4);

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
      msg: `${res.data.message} (${res.data.zone}${res.data.stateName ? ` · ${res.data.stateName}` : ''})`,
      seasonalNote: res.data.seasonalAdvisory || undefined,
      codAvailable: res.data.codAvailable,
    });
  };

  const handleReviewPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUploading(true);
    setReviewError(null);
    const up = await uploadClaimPhotoApi(file);
    setPhotoUploading(false);
    if (!up.ok) {
      setReviewError(up.error);
      return;
    }
    setRevPhotoUrl(up.url);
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
        photoUrl: revPhotoUrl || undefined,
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
          photoUrl: revPhotoUrl || undefined,
          isRemote: true,
        },
        ...prev,
      ]);
      setRevText('');
      setRevPhotoUrl('');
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

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setQFeedback(null);
    if (qText.trim().length < 5) {
      setQFeedback('Please enter at least 5 characters for your question.');
      return;
    }
    setQBusy(true);
    const res = await askProductQuestionApi({
      plantId: plant.id,
      authorName: (qName.trim() || 'Plant Shopper').slice(0, 60),
      question: qText.trim(),
    });
    setQBusy(false);
    if (!res.ok) {
      setQFeedback(res.error);
      return;
    }
    setQuestions((prev) => [res.question, ...prev]);
    setQText('');
    setQFeedback('Question posted! Our nursery horticulturists reply within 24 hours.');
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

  const isZoomActive = tapZoomed || Boolean(zoomOrigin);

  return (
    <Dialog
      isOpen
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      width="min(1060px, calc(100vw - 20px))"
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
          {/* Left Gallery with tap & hover zoom */}
          <div className="lg:col-span-6 space-y-3">
            <div
              onMouseMove={handleZoomMove}
              onMouseLeave={() => setZoomOrigin(null)}
              onClick={() => setTapZoomed((z) => !z)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setTapZoomed((z) => !z);
                }
              }}
              aria-label={isZoomActive ? 'Reset zoom on plant photo' : 'Zoom in on plant photo'}
              className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[var(--pb-border)] cursor-zoom-in"
            >
              <div
                className="w-full h-full transition-transform duration-150"
                style={
                  zoomOrigin
                    ? { transform: 'scale(1.85)', transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%` }
                    : tapZoomed
                      ? { transform: 'scale(1.75)', transformOrigin: '50% 50%' }
                      : undefined
                }
              >
                <PlantMedia plant={plant} isNight={isNight} preferPhoto={preferPhoto} />
              </div>
              <span className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-black/70 text-cream text-[11px] font-medium inline-flex items-center gap-1">
                <ZoomIn className="w-3 h-3" aria-hidden="true" />
                {isZoomActive ? 'Tap to reset' : 'Hover or tap to zoom'}
              </span>
            </div>

            {plant.imageUrl && (
              <div className="flex items-center gap-2 flex-wrap">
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

            {/* Live Plant Packing & Fun Fact */}
            <div className="rounded-xl bg-[var(--color-background-green)] border border-[var(--color-border-green)] p-3.5 text-xs leading-relaxed flex items-start gap-2.5">
              <PackageCheck className="w-4 h-4 text-[var(--color-text-success)] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-bold text-[var(--pb-ink)]">Safe Coco-Moss Packing Guarantee</p>
                <p className="text-[var(--pb-ink-muted)]">
                  Root ball hydrated with sterile damp coco-moss inside a breathable kraft sleeve. Covered by our 48-hour transit health guarantee.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[var(--pb-surface-muted)]/60 p-3.5 text-xs leading-relaxed text-[var(--pb-ink)] flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-sunset shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Botanical note:</strong> {plant.funFact}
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
                <span className="text-[var(--pb-ink-muted)]">
                  · {localReviews.length} {localReviews.length === 1 ? 'review' : 'reviews'}
                </span>
                <Badge
                  variant={outOfStock ? 'error' : plant.stock <= 5 ? 'warning' : 'success'}
                  label={outOfStock ? 'Out of stock' : plant.stock <= 5 ? `${plant.stock} left` : 'In stock'}
                />
                {plant.isCombo && <Badge variant="green" label="Plant & Pot Combo" />}
              </div>
            </div>

            <div className="flex items-baseline gap-3 tabular-nums flex-wrap">
              <span className="pb-font-display text-3xl font-extrabold">{formatINR(totalPrice)}</span>
              {sizedOrigPrice + selectedPot.extra > totalPrice && (
                <span className="text-sm line-through text-[var(--pb-ink-muted)]">
                  {formatINR(sizedOrigPrice + selectedPot.extra)}
                </span>
              )}
              <span className="text-[11px] text-[var(--pb-ink-muted)]">
                (Live plant HSN 0602 · 0% GST{selectedPot.extra > 0 ? ' · Pot upgrade 18% GST incl.' : ''})
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[var(--pb-ink-muted)]">{plant.description}</p>

            {/* Plant Size Selector */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--pb-ink)]">Plant size</p>
              <div className="grid grid-cols-3 gap-2">
                {SIZE_OPTIONS.map((opt) => {
                  const active = selectedSize === opt.size;
                  const priceForSize = Math.max(1, Math.round(plant.price * opt.mult));
                  return (
                    <button
                      key={opt.size}
                      type="button"
                      onClick={() => setSelectedSize(opt.size)}
                      className={`p-2 rounded-xl border text-left cursor-pointer transition-all min-h-[54px] ${
                        active
                          ? 'border-[var(--color-accent)] bg-[var(--pb-surface-muted)]'
                          : 'border-[var(--pb-border)] hover:border-[var(--color-border-emphasized)]'
                      }`}
                    >
                      <span className="block text-[11px] font-bold leading-tight">{opt.size}</span>
                      <span className="block text-[10px] text-[var(--pb-ink-muted)]">{opt.height}</span>
                      <span className="block text-[11px] font-bold tabular-nums mt-0.5">{formatINR(priceForSize)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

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
                      className={`p-2 rounded-xl border text-left cursor-pointer transition-all min-h-[56px] ${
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

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex-1 min-w-[140px]">
                <Button
                  variant="primary"
                  size="lg"
                  width="100%"
                  isDisabled={outOfStock}
                  icon={<ShoppingBag className="w-4 h-4" />}
                  label={outOfStock ? 'Out of Stock' : 'Add to Cart'}
                  onClick={(e) => onAddToCart(plant, e, selectedPot.style, selectedPot.extra, selectedSize, totalPrice)}
                />
              </div>
              <div className="flex-1 min-w-[130px]">
                <Button
                  variant="secondary"
                  size="lg"
                  width="100%"
                  isDisabled={outOfStock}
                  label="Buy Now"
                  onClick={() => onBuyNow(plant, selectedPot.style, selectedPot.extra, selectedSize, totalPrice)}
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

            <div className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 space-y-1 text-xs">
              <p><strong>Soil:</strong> {plant.soil}</p>
              <p><strong>Fertilizer:</strong> {plant.fertilizer}</p>
              <p><strong>Best spots:</strong> {plant.roomTypes.join(', ')}</p>
            </div>

            {/* Pincode Delivery Check */}
            <form onSubmit={handleCheckPin} className="rounded-xl bg-[var(--pb-surface-muted)]/55 p-3.5 space-y-2">
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <TextInput
                    label="Check delivery & seasonal weather notice by pincode"
                    startIcon={<Truck className="w-3.5 h-3.5" />}
                    inputMode="numeric"
                    value={pincode}
                    onChange={(val) => setPincode(val.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit pincode (e.g. 721101)"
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
                <div className="space-y-1">
                  <p className={`text-[11px] font-medium flex items-center gap-1.5 ${pinStatus.ok ? 'text-[var(--color-text-success)]' : 'text-[var(--color-text-error)]'}`}>
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {pinStatus.msg}
                  </p>
                  {pinStatus.seasonalNote && (
                    <p className="text-[11px] text-[var(--pb-ink-muted)] pl-5">{pinStatus.seasonalNote}</p>
                  )}
                </div>
              )}
            </form>
          </div>
        </div>

        {/* Customer Questions & Answers */}
        <div className="mt-10 pt-6 border-t border-[var(--pb-border)] grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="pb-font-display text-xl font-bold flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-[var(--color-text-accent)]" aria-hidden="true" />
                Plant Q&amp;A ({questions.length})
              </h3>
              {qLoading && <Spinner size="sm" label="Loading questions…" />}
            </div>
            {questions.length === 0 ? (
              <p className="text-xs text-[var(--pb-ink-muted)]">
                No questions yet for {plant.name}. Ask our nursery botanists about soil, sunlight, or transit care!
              </p>
            ) : (
              <div className="space-y-2.5">
                {questions.map((q) => (
                  <div key={q.id} className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 space-y-1.5 text-xs">
                    <p className="font-bold">Q: {q.question}</p>
                    <p className="text-[10px] text-[var(--pb-ink-muted)]">
                      Asked by {q.authorName} · {new Date(q.createdAt).toLocaleDateString('en-IN')}
                    </p>
                    {q.answer ? (
                      <p className="pt-1 border-t border-[var(--pb-border)] text-[var(--pb-ink)]">
                        <strong className="text-[var(--color-text-success)]">Nursery Answer:</strong> {q.answer}
                      </p>
                    ) : (
                      <p className="text-[11px] italic text-[var(--pb-ink-muted)]">Awaiting botanist reply…</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleAskQuestion} className="lg:col-span-5 space-y-3">
            <h4 className="pb-font-display text-lg font-bold">Ask a question</h4>
            <TextInput
              label="Your name"
              isLabelHidden
              value={qName}
              onChange={(val) => setQName(val.slice(0, 60))}
              placeholder="Your name"
            />
            <TextArea
              label="Your question"
              isLabelHidden
              rows={2}
              maxLength={350}
              value={qText}
              onChange={(val) => setQText(val)}
              placeholder={`Ask about ${plant.name} lighting, pet safety, or repotting…`}
            />
            {qFeedback && (
              <p className="text-xs font-medium text-[var(--color-text-success)]">{qFeedback}</p>
            )}
            <Button
              type="submit"
              variant="secondary"
              size="md"
              isLoading={qBusy}
              label="Submit Question"
            />
          </form>
        </div>

        {/* Reviews Section with Photo Upload */}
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
                  {rev.photoUrl && (
                    <img
                      src={rev.photoUrl}
                      alt={`Customer photo for ${plant.name}`}
                      width={160}
                      height={120}
                      loading="lazy"
                      className="mt-2 w-28 h-20 object-cover rounded-lg border border-[var(--pb-border)]"
                    />
                  )}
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

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-[var(--radius-element)] border border-[var(--pb-border)] bg-[var(--pb-bg)] text-xs font-semibold cursor-pointer hover:border-[var(--color-accent)]">
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{photoUploading ? 'Uploading photo…' : 'Attach leaf photo (optional)'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleReviewPhotoChange}
                      className="sr-only"
                    />
                  </label>
                  {revPhotoUrl && (
                    <img
                      src={revPhotoUrl}
                      alt="Uploaded review preview"
                      width={48}
                      height={48}
                      className="w-10 h-10 rounded-lg object-cover border border-[var(--pb-border)]"
                    />
                  )}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={reviewSubmitting || photoUploading}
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
